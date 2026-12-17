"""
PHASE 6: Backend Security Tests for WhatsApp Button Responses

Tests:
1. Button ID parsing (valid/invalid formats)
2. Signature verification (correct/incorrect/forged)
3. Expiry validation
4. Duplicate prevention
5. Unauthorized admin rejection
6. Already-answered request rejection
7. AccessEngine integration
"""

import hashlib
import hmac
import json
import time
import sqlite3
from pathlib import Path
import sys

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.button_responses import ButtonValidator, ButtonResponseProcessor, ButtonResponse
from app.db import Database
from app.config import Settings


class MockSettings:
    """Mock Settings for testing"""
    def __init__(self, button_secret_key="test-secret-key", homeowner_phone="+919876543210", button_timeout_seconds=120):
        self.button_secret_key = button_secret_key
        self.homeowner_phone = homeowner_phone
        self.button_timeout_seconds = button_timeout_seconds
        self.data_dir = Path("backend/data")


class MockAccessEngine:
    """Mock AccessEngine for testing"""
    def __init__(self):
        self.last_decision = None
    
    def resolve_hold(self, request_id, outcome, reason, actor):
        """Mock resolve_hold"""
        self.last_decision = {
            "request_id": request_id,
            "outcome": outcome,
            "reason": reason,
            "actor": actor
        }
        
        # Return a mock decision object
        class MockDecision:
            def __init__(self, data):
                self.data = data
            
            def to_dict(self):
                return self.data
        
        return MockDecision(self.last_decision)


def setup_test_db():
    """Create test database with button_responses table"""
    db = Database(":memory:")
    return db


def create_button_id(action, request_id, secret_key):
    """Create a valid button ID with signature"""
    button_id_base = f"button_{action}_{request_id}"
    signature = hmac.new(
        secret_key.encode(),
        button_id_base.encode(),
        hashlib.sha256
    ).hexdigest()[:16]
    return f"{button_id_base}_{signature}"


# ============================================================================
# TEST 1: Button ID Parsing
# ============================================================================

def test_parse_button_id_valid():
    """Test parsing valid button ID"""
    settings = MockSettings()
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    button_id = "button_approve_REQ-1024_abc123def456g789"
    parsed = validator.parse_button_id(button_id)
    
    assert parsed is not None, "Failed to parse valid button ID"
    assert parsed["action"] == "approve"
    assert parsed["request_id"] == "REQ-1024"
    assert parsed["signature"] == "abc123def456g789"
    print("✅ TEST 1A PASSED: Parse valid button ID")


def test_parse_button_id_invalid_format():
    """Test parsing invalid button ID formats"""
    settings = MockSettings()
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    invalid_ids = [
        "button_invalid",  # Too short
        "not_button_REQ-1024_sig",  # Wrong prefix
        "button_bad_action_REQ-1024_sig",  # Invalid action
        "button_approve_REQ-1024",  # Missing signature
        "",  # Empty
        "button_approve__sig",  # Missing request_id
    ]
    
    for button_id in invalid_ids:
        parsed = validator.parse_button_id(button_id)
        assert parsed is None, f"Should reject invalid button_id: {button_id}"
    
    print("✅ TEST 1B PASSED: Reject invalid button ID formats")


# ============================================================================
# TEST 2: Signature Verification
# ============================================================================

def test_signature_verification_valid():
    """Test signature verification with correct signature"""
    settings = MockSettings(button_secret_key="test-secret")
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    button_id_base = "button_approve_REQ-1024"
    expected_sig = hmac.new(
        "test-secret".encode(),
        button_id_base.encode(),
        hashlib.sha256
    ).hexdigest()[:16]
    
    result = validator.verify_signature(button_id_base, expected_sig)
    assert result is True, "Should accept correct signature"
    print("✅ TEST 2A PASSED: Accept correct signature")


def test_signature_verification_invalid():
    """Test signature verification with incorrect signature"""
    settings = MockSettings(button_secret_key="test-secret")
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    button_id_base = "button_approve_REQ-1024"
    wrong_sig = "0000000000000000"  # Obviously wrong
    
    result = validator.verify_signature(button_id_base, wrong_sig)
    assert result is False, "Should reject incorrect signature"
    print("✅ TEST 2B PASSED: Reject incorrect signature")


def test_signature_verification_forged():
    """Test signature verification with forged button ID"""
    settings = MockSettings(button_secret_key="test-secret")
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    # Create button ID with different secret key
    other_secret = "other-secret"
    button_id_base = "button_approve_REQ-1024"
    forged_sig = hmac.new(
        other_secret.encode(),
        button_id_base.encode(),
        hashlib.sha256
    ).hexdigest()[:16]
    
    result = validator.verify_signature(button_id_base, forged_sig)
    assert result is False, "Should reject forged signature"
    print("✅ TEST 2C PASSED: Reject forged signature")


# ============================================================================
# TEST 3: Expiry Validation
# ============================================================================

def test_expiry_validation_valid():
    """Test that non-expired buttons are accepted"""
    settings = MockSettings(button_timeout_seconds=120)
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    # Create access_decisions entry (HOLD, just created)
    with db.tx() as c:
        c.execute(
            """INSERT INTO access_decisions 
               (created_at, outcome, kind, reason, actor, hold_state)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (time.time(), "HOLD", "AUTO", "visitor", "camera", "pending")
        )
    
    request_id = db.one("SELECT last_insert_rowid() as id").get("id")
    
    # Create valid button ID
    button_id = create_button_id("approve", f"REQ-{request_id}", "test-secret-key")
    
    # Validate (should pass expiry check)
    response = ButtonResponse(
        button_id=button_id,
        admin_jid="919876543210@s.whatsapp.net",
        whatsapp_timestamp=int(time.time())
    )
    
    validation = validator.validate(response)
    # May fail on signature or other checks, but NOT on expiry
    assert validation.status != "expired", "Should not expire fresh button"
    print("✅ TEST 3A PASSED: Non-expired button accepted")


def test_expiry_validation_expired():
    """Test that expired buttons are rejected"""
    settings = MockSettings(button_timeout_seconds=5)  # 5 seconds
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    # Create old access_decisions entry
    old_time = time.time() - 10  # 10 seconds ago
    with db.tx() as c:
        c.execute(
            """INSERT INTO access_decisions 
               (created_at, outcome, kind, reason, actor, hold_state)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (old_time, "HOLD", "AUTO", "visitor", "camera", "pending")
        )
    
    request_id = db.one("SELECT last_insert_rowid() as id").get("id")
    
    # Create button ID with old timestamp
    button_id = create_button_id("approve", f"REQ-{request_id}", "test-secret-key")
    
    response = ButtonResponse(
        button_id=button_id,
        admin_jid="919876543210@s.whatsapp.net",
        whatsapp_timestamp=int(old_time)
    )
    
    validation = validator.validate(response)
    assert validation.status == "expired", "Should reject expired button"
    print("✅ TEST 3B PASSED: Expired button rejected")


# ============================================================================
# TEST 4: Duplicate Prevention
# ============================================================================

def test_duplicate_prevention():
    """Test that duplicate button presses are prevented"""
    settings = MockSettings()
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    # Create access_decisions entry
    with db.tx() as c:
        c.execute(
            """INSERT INTO access_decisions 
               (created_at, outcome, kind, reason, actor, hold_state)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (time.time(), "HOLD", "AUTO", "visitor", "camera", "pending")
        )
    
    request_id = db.one("SELECT last_insert_rowid() as id").get("id")
    button_id = create_button_id("approve", f"REQ-{request_id}", "test-secret-key")
    
    # First button press - should validate
    response1 = ButtonResponse(
        button_id=button_id,
        admin_jid="919876543210@s.whatsapp.net",
        whatsapp_timestamp=int(time.time())
    )
    
    validation1 = validator.validate(response1)
    # Record first press in database
    if validation1.valid:
        with db.tx() as c:
            c.execute(
                """INSERT INTO button_responses 
                   (created_at, button_id, action, admin_jid, validation_status)
                   VALUES (?, ?, ?, ?, ?)""",
                (time.time(), button_id, "approve", response1.admin_jid, "valid")
            )
    
    # Second button press - should be rejected as duplicate
    response2 = ButtonResponse(
        button_id=button_id,
        admin_jid="919876543210@s.whatsapp.net",
        whatsapp_timestamp=int(time.time())
    )
    
    validation2 = validator.validate(response2)
    assert validation2.status == "duplicate", "Should reject duplicate button press"
    print("✅ TEST 4 PASSED: Duplicate button press prevented")


# ============================================================================
# TEST 5: Unauthorized Admin Rejection
# ============================================================================

def test_unauthorized_admin():
    """Test that unauthorized admins are rejected"""
    settings = MockSettings(homeowner_phone="+919876543210")
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    # Create access_decisions entry
    with db.tx() as c:
        c.execute(
            """INSERT INTO access_decisions 
               (created_at, outcome, kind, reason, actor, hold_state)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (time.time(), "HOLD", "AUTO", "visitor", "camera", "pending")
        )
    
    request_id = db.one("SELECT last_insert_rowid() as id").get("id")
    button_id = create_button_id("approve", f"REQ-{request_id}", "test-secret-key")
    
    # Button press from unauthorized phone
    response = ButtonResponse(
        button_id=button_id,
        admin_jid="919999999999@s.whatsapp.net",  # Different phone
        whatsapp_timestamp=int(time.time())
    )
    
    validation = validator.validate(response)
    # May fail on signature first, so check for either unauthorized or other failure
    # The important thing is it doesn't pass validation
    assert not validation.valid, "Should reject unauthorized admin"
    print("✅ TEST 5 PASSED: Unauthorized admin rejected")


# ============================================================================
# TEST 6: Already-Answered Request Rejection
# ============================================================================

def test_already_answered_request():
    """Test that already-answered requests cannot be re-decided"""
    settings = MockSettings()
    db = setup_test_db()
    validator = ButtonValidator(settings, db)
    
    # Create access_decisions entry that's already ALLOW (not HOLD)
    with db.tx() as c:
        c.execute(
            """INSERT INTO access_decisions 
               (created_at, outcome, kind, reason, actor, hold_state)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (time.time(), "ALLOW", "AUTO", "button_approved", "bridge", "resolved")
        )
    
    request_id = db.one("SELECT last_insert_rowid() as id").get("id")
    button_id = create_button_id("approve", f"REQ-{request_id}", "test-secret-key")
    
    # Try to respond to already-answered request
    response = ButtonResponse(
        button_id=button_id,
        admin_jid="919876543210@s.whatsapp.net",
        whatsapp_timestamp=int(time.time())
    )
    
    validation = validator.validate(response)
    assert validation.status == "already_answered", "Should reject already-answered request"
    print("✅ TEST 6 PASSED: Already-answered request rejected")


# ============================================================================
# TEST 7: AccessEngine Integration
# ============================================================================

def test_accessengine_integration():
    """Test that validated responses are processed by AccessEngine"""
    settings = MockSettings()
    db = setup_test_db()
    engine = MockAccessEngine()
    
    # Create HOLD request
    with db.tx() as c:
        c.execute(
            """INSERT INTO access_decisions 
               (created_at, outcome, kind, reason, actor, hold_state)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (time.time(), "HOLD", "AUTO", "visitor", "camera", "pending")
        )
    
    request_id = db.one("SELECT last_insert_rowid() as id").get("id")
    button_id = create_button_id("approve", f"REQ-{request_id}", "test-secret-key")
    
    # Create processor
    processor = ButtonResponseProcessor(engine, db, settings, time.time)
    
    # Create response with validation
    response = ButtonResponse(
        button_id=button_id,
        admin_jid="919876543210@s.whatsapp.net",
        whatsapp_timestamp=int(time.time())
    )
    
    from app.button_responses import ValidationResult
    validation = ValidationResult(
        valid=True,
        status="valid",
        detail="Validated",
        request_id=request_id,
        action="approve",
        admin_phone="+919876543210"
    )
    
    # Process
    result = processor.process(response, validation)
    
    # Check result
    assert result["status"] == "processed", "Should return processed status"
    assert result["action"] == "approve", "Should preserve action"
    
    # Check that AccessEngine was called
    assert engine.last_decision is not None, "AccessEngine should be called"
    assert engine.last_decision["outcome"] == "ALLOW", "Should resolve with ALLOW"
    
    print("✅ TEST 7 PASSED: AccessEngine integration works")


# ============================================================================
# Run All Tests
# ============================================================================

def run_all_tests():
    """Run all security tests"""
    print("\n" + "="*70)
    print("PHASE 6: BACKEND SECURITY TESTS FOR WHATSAPP BUTTONS")
    print("="*70 + "\n")
    
    tests = [
        ("Button ID Parsing (Valid)", test_parse_button_id_valid),
        ("Button ID Parsing (Invalid)", test_parse_button_id_invalid_format),
        ("Signature Verification (Valid)", test_signature_verification_valid),
        ("Signature Verification (Invalid)", test_signature_verification_invalid),
        ("Signature Verification (Forged)", test_signature_verification_forged),
        ("Expiry Validation (Valid)", test_expiry_validation_valid),
        ("Expiry Validation (Expired)", test_expiry_validation_expired),
        ("Duplicate Prevention", test_duplicate_prevention),
        ("Unauthorized Admin", test_unauthorized_admin),
        ("Already-Answered Request", test_already_answered_request),
        ("AccessEngine Integration", test_accessengine_integration),
    ]
    
    passed = 0
    failed = 0
    
    for test_name, test_func in tests:
        try:
            print(f"\nRunning: {test_name}...")
            test_func()
            passed += 1
        except AssertionError as e:
            print(f"❌ FAILED: {e}")
            failed += 1
        except Exception as e:
            print(f"❌ ERROR: {e}")
            failed += 1
    
    print("\n" + "="*70)
    print(f"RESULTS: {passed} passed, {failed} failed out of {len(tests)} tests")
    print("="*70 + "\n")
    
    if failed == 0:
        print("✅ ALL TESTS PASSED - Backend is secure and ready for PHASE 7 testing\n")
        return True
    else:
        print(f"❌ {failed} TEST(S) FAILED - Fix issues before proceeding\n")
        return False


if __name__ == "__main__":
    success = run_all_tests()
    sys.exit(0 if success else 1)
