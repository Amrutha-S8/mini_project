"""
WhatsApp interactive button response handling.

When an admin taps APPROVE or DENY button on WhatsApp, the response arrives at:
  POST /api/button-response (from bridge)
  
This module validates, processes, and routes to AccessEngine.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import time
from typing import Optional
from dataclasses import dataclass

from .db import Database
from .config import Settings

log = logging.getLogger("shs.buttons")

BUTTON_ID_VERSION = 1
BUTTON_TIMEOUT_SECONDS = 120  # Default if not in config


@dataclass
class ButtonResponse:
    """Incoming button response from WhatsApp bridge"""
    button_id: str  # e.g., "button_approve_REQ-1024_signature"
    admin_jid: str  # e.g., "+919876543210@s.whatsapp.net"
    whatsapp_timestamp: int  # Message timestamp from WhatsApp
    remote_jid: Optional[str] = None  # Usually same as admin_jid


@dataclass
class ValidationResult:
    """Result of button validation"""
    valid: bool
    status: str  # "valid", "expired", "duplicate", "invalid_sig", "unauthorized", etc.
    detail: str
    request_id: Optional[int] = None
    action: Optional[str] = None  # "approve" or "deny"
    admin_phone: Optional[str] = None


class ButtonValidator:
    """Validates WhatsApp button responses"""

    def __init__(self, settings: Settings, db: Database):
        self.settings = settings
        self.db = db
        # Use button_secret_key if available, otherwise generate a temporary one
        button_secret = getattr(settings, 'button_secret_key', None)
        if not button_secret:
            # Fallback: use a part of data_dir path hash as secret (dev only)
            import hashlib
            fallback = hashlib.sha256(str(getattr(settings, 'data_dir', 'secret')).encode()).hexdigest()
            button_secret = fallback[:32]
        self.secret_key = button_secret
        self.timeout = getattr(settings, 'button_timeout_seconds', BUTTON_TIMEOUT_SECONDS)

    def parse_button_id(self, button_id: str) -> dict | None:
        """
        Parse button_id: "button_approve_REQ-1024_signature"
        
        Returns: {
            "action": "approve",  # or "deny"
            "request_id": "REQ-1024",
            "signature": "a7f9e2c1b5d3f8a2",
            "version": 1
        }
        """
        try:
            parts = button_id.split("_")
            if len(parts) < 4 or parts[0] != "button":
                return None
            
            action = parts[1]  # "approve" or "deny"
            if action not in ("approve", "deny"):
                return None
            
            # Request ID might contain dashes: REQ-1024
            # Signature is last part
            signature = parts[-1]
            request_id = "_".join(parts[2:-1])  # Everything between action and signature
            
            if not request_id or not signature:
                return None
            
            return {
                "action": action,
                "request_id": request_id,
                "signature": signature,
                "version": BUTTON_ID_VERSION
            }
        except Exception as e:
            log.warning(f"Failed to parse button_id: {e}")
            return None

    def verify_signature(self, button_id_base: str, provided_signature: str) -> bool:
        """
        Verify button signature using HMAC-SHA256
        
        button_id_base: "button_approve_REQ-1024" (without signature)
        provided_signature: "a7f9e2c1b5d3f8a2"
        """
        try:
            expected_sig = hmac.new(
                self.secret_key.encode(),
                button_id_base.encode(),
                hashlib.sha256
            ).hexdigest()[:16]
            
            return hmac.compare_digest(expected_sig, provided_signature)
        except Exception as e:
            log.error(f"Signature verification error: {e}")
            return False

    def validate(self, response: ButtonResponse) -> ValidationResult:
        """
        Comprehensive validation of button response.
        
        Checks (in order):
        1. Button ID format valid
        2. Signature matches
        3. Request exists in database
        4. Request not expired
        5. Request still pending (not already answered)
        6. Admin is authorized
        7. No duplicate press
        """
        
        # 1. Parse button ID
        parsed = self.parse_button_id(response.button_id)
        if parsed is None:
            return ValidationResult(
                valid=False,
                status="invalid_format",
                detail="Button ID format invalid"
            )
        
        action = parsed["action"]
        request_id = parsed["request_id"]
        signature = parsed["signature"]
        button_id_base = f"button_{action}_{request_id}"
        
        # 2. Verify signature
        if not self.verify_signature(button_id_base, signature):
            log.warning(f"Signature mismatch for button: {response.button_id}")
            return ValidationResult(
                valid=False,
                status="invalid_signature",
                detail="Button signature invalid or forged"
            )
        
        # 3. Find request in database
        try:
            # Try to find by request_id (could be "REQ-1024" or just "1024")
            request_id_num = request_id.replace("REQ-", "")
            request = self.db.one(
                "SELECT * FROM access_decisions WHERE id = ?",
                (int(request_id_num),)
            )
            
            if not request:
                return ValidationResult(
                    valid=False,
                    status="request_not_found",
                    detail="Request ID not found"
                )
            
            request_db_id = request["id"]
        except (ValueError, TypeError, Exception) as e:
            log.error(f"Database lookup error: {e}")
            return ValidationResult(
                valid=False,
                status="database_error",
                detail="Failed to look up request"
            )
        
        # 4. Check if request still pending
        if request.get("hold_state") != "pending" and request.get("outcome") != "HOLD":
            return ValidationResult(
                valid=False,
                status="already_answered",
                detail="Request already answered",
                request_id=request_db_id,
                action=action
            )
        
        # Check timeout
        created_at = request.get("created_at", 0)
        if time.time() > created_at + self.timeout:
            return ValidationResult(
                valid=False,
                status="expired",
                detail="Request expired",
                request_id=request_db_id,
                action=action
            )
        
        # 5. Verify admin authorization
        admin_phone = self._extract_phone_from_jid(response.admin_jid)
        if not self._is_admin(admin_phone):
            log.warning(f"Unauthorized button press from {response.admin_jid}")
            return ValidationResult(
                valid=False,
                status="unauthorized",
                detail="Not authorized to approve/deny requests"
            )
        
        # 6. Check for duplicate press
        try:
            existing = self.db.one(
                "SELECT id FROM button_responses WHERE button_id = ?",
                (response.button_id,)
            )
            if existing:
                return ValidationResult(
                    valid=False,
                    status="duplicate",
                    detail="This button was already pressed",
                    request_id=request_db_id,
                    action=action
                )
        except Exception as e:
            log.error(f"Duplicate check error: {e}")
            # Continue anyway - don't block on duplicate check failure
        
        # All checks passed
        return ValidationResult(
            valid=True,
            status="valid",
            detail="Button response validated",
            request_id=request_db_id,
            action=action,
            admin_phone=admin_phone
        )

    def _extract_phone_from_jid(self, jid: str) -> Optional[str]:
        """
        Extract phone number from WhatsApp JID.
        
        JID format: "919876543210@s.whatsapp.net" or "+919876543210@s.whatsapp.net"
        Returns: "+919876543210"
        """
        if not jid:
            return None
        try:
            phone_part = jid.split("@")[0]
            # Remove any existing + prefix
            phone_part = phone_part.lstrip("+")
            return "+" + phone_part if phone_part else None
        except Exception:
            return None

    def _is_admin(self, phone: Optional[str]) -> bool:
        """Check if phone number belongs to admin"""
        if not phone:
            return False
        
        # Get admin phone from settings
        admin_phone = getattr(self.settings, 'homeowner_phone', None)
        if not admin_phone:
            return False
        
        # Normalize both numbers for comparison (remove all non-digits)
        admin_normalized = "".join(c for c in str(admin_phone) if c.isdigit())
        phone_normalized = "".join(c for c in str(phone) if c.isdigit())
        
        return bool(admin_normalized) and admin_normalized == phone_normalized


class ButtonResponseProcessor:
    """Processes validated button responses"""

    def __init__(
        self,
        engine,  # AccessEngine instance
        db: Database,
        settings: Settings,
        clock
    ):
        self.engine = engine
        self.db = db
        self.settings = settings
        self.clock = clock
        self.validator = ButtonValidator(settings, db)

    def process(self, response: ButtonResponse, validation: ValidationResult) -> dict:
        """
        Process validated button response:
        1. Record in database
        2. Route to AccessEngine (resolve HOLD with decision)
        3. Return result
        """
        
        # If validation failed, record and return error
        if not validation.valid:
            try:
                with self.db.tx() as c:
                    c.execute(
                        """INSERT INTO button_responses 
                           (created_at, request_id, button_id, action, admin_jid,
                            button_signature, whatsapp_message_timestamp, validation_status, validation_detail)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            self.clock(),
                            validation.request_id,
                            response.button_id,
                            validation.action or "unknown",
                            response.admin_jid,
                            "",
                            response.whatsapp_timestamp,
                            validation.status,
                            validation.detail
                        )
                    )
            except Exception as e:
                log.error(f"Failed to record button response: {e}")
            
            return {
                "status": "rejected",
                "reason": validation.status,
                "detail": validation.detail
            }
        
        # Validation passed - process with AccessEngine
        try:
            # Map button action to AccessEngine decision
            if validation.action == "approve":
                outcome = "ALLOW"
                reason = "WHATSAPP_BUTTON_APPROVED"
            elif validation.action == "deny":
                outcome = "DENY"
                reason = "WHATSAPP_BUTTON_DENIED"
            else:
                return {
                    "status": "error",
                    "reason": "unknown_action",
                    "detail": f"Unknown action: {validation.action}"
                }
            
            # Record button response in database
            with self.db.tx() as c:
                c.execute(
                    """INSERT INTO button_responses 
                       (created_at, request_id, button_id, action, admin_jid,
                        button_signature, whatsapp_message_timestamp, validation_status, validation_detail, access_decision_id)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        self.clock(),
                        validation.request_id,
                        response.button_id,
                        validation.action,
                        response.admin_jid,
                        "",
                        response.whatsapp_timestamp,
                        "valid",
                        "Button response valid and processed",
                        validation.request_id
                    )
                )
            
            log.info(f"Button response recorded: action={validation.action} request_id={validation.request_id}")
            
            # Route to AccessEngine to resolve HOLD
            # AccessEngine will handle the door unlock logic based on the decision
            decision = self.engine.resolve_hold(
                validation.request_id,
                outcome,
                reason,
                validation.admin_phone or "whatsapp_button"
            )
            
            log.info(f"✅ AccessEngine decision: {outcome} for request {validation.request_id}")
            
            return {
                "status": "processed",
                "action": validation.action,
                "decision": decision.to_dict() if hasattr(decision, 'to_dict') else str(decision),
                "request_id": validation.request_id
            }
            
        except Exception as e:
            log.error(f"Error processing button response: {e}", exc_info=True)
            return {
                "status": "error",
                "reason": "processing_failed",
                "detail": str(e)
            }

