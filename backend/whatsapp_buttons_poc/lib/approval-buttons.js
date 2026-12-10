/**
 * Smart Home Security - WhatsApp APPROVE / DENY quick-reply buttons (PROOF OF CONCEPT, UNOFFICIAL).
 *
 * Pure logic, no network: builds the interactive message, signs and checks button ids, reads button replies and
 * decides whether a reply is accepted. Nothing here opens a door.
 *
 * The native-flow message shape and the extra binary nodes (biz > interactive > native_flow, and bot biz_bot=1 for
 * one-to-one chats) follow what these projects send, re-written here rather than copied:
 *   - BaileysHelper (sb3awis/BaileysHelper, "baileys_helper", ISC licence)
 *   - Baileys-buttons (Geolavor/Baileys-buttons, "@itsukichan/baileys", MIT licence)
 * WhatsApp does not document or support this. It can stop working after any WhatsApp update.
 */
import crypto from "node:crypto";

export const ACTIONS = { APPROVE: "a", DENY: "d" };
const ACTION_BY_CODE = { a: "APPROVE", d: "DENY" };
const ID_RE = /^shs1\.([A-Za-z0-9-]{1,24})\.(\d{10})\.([A-Za-z0-9_-]{8,32})\.([ad])\.([0-9a-f]{32})$/;

export const digits = (s) => String(s || "").replace(/\D/g, "");

/** "shs1.<request>.<expiry unix s>.<nonce>.<a|d>.<HMAC-SHA256, 32 hex>": one request, one action, one expiry. */
export function signButtonId(key, { requestId, action, exp, nonce }) {
  if (!ACTION_BY_CODE[action]) throw new Error("action must be 'a' or 'd'");
  const body = `shs1.${requestId}.${exp}.${nonce}.${action}`;
  if (!ID_RE.test(`${body}.${"0".repeat(32)}`)) throw new Error("bad request id, expiry or nonce");
  return `${body}.${crypto.createHmac("sha256", key).update(body).digest("hex").slice(0, 32)}`;
}

/** Checks the format and signature only. Expiry, request mapping and reuse are checked by RequestBook. */
export function verifyButtonId(key, id) {
  const m = ID_RE.exec(String(id || ""));
  if (!m) return { ok: false, reason: "malformed button id" };
  const [, requestId, exp, nonce, code, mac] = m;
  const want = crypto.createHmac("sha256", key).update(`shs1.${requestId}.${exp}.${nonce}.${code}`).digest("hex").slice(0, 32);
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return { ok: false, reason: "bad signature" };
  return { ok: true, requestId, exp: Number(exp), nonce, action: ACTION_BY_CODE[code] };
}

export function alertText({ requestId, when, expiresSeconds, visitor = "Unknown" }) {
  const mins = expiresSeconds % 60 === 0 ? `${expiresSeconds / 60} minute${expiresSeconds === 60 ? "" : "s"}` : `${expiresSeconds} seconds`;
  return [
    "🚨 *SMART HOME SECURITY ALERT*",
    "",
    `Visitor: ${visitor}`,
    `Request ID: #${requestId}`,
    `Date & Time: ${when}`,
    `This request expires in ${mins}.`,
    "",
    "Status: WAITING FOR ADMIN APPROVAL",
  ].join("\n");
}

/**
 * proto Message content: interactiveMessage with the photo as header and two quick_reply buttons.
 * imageMessage comes from Baileys' prepareWAMessageMedia({ image }, { upload }) (the uploaded, encrypted photo).
 */
export function interactiveContent({ imageMessage, text, footer, approveId, denyId }) {
  const header = imageMessage ? { title: "", subtitle: "", hasMediaAttachment: true, imageMessage } : { title: "SMART HOME SECURITY", hasMediaAttachment: false };
  return {
    interactiveMessage: {
      header,
      body: { text },
      footer: { text: footer || "Tap a button. Only the administrator's reply counts." },
      nativeFlowMessage: {
        buttons: [
          { name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "🟢 APPROVE", id: approveId }) },
          { name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "🔴 DENY", id: denyId }) },
        ],
        messageParamsJson: "",
      },
    },
  };
}

/** Extra stanza nodes WhatsApp expects for native-flow buttons (observed traffic; see the header comment). */
export function buttonNodes(isGroup) {
  const nodes = [{
    tag: "biz",
    attrs: {},
    content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }],
  }];
  if (!isGroup) nodes.push({ tag: "bot", attrs: { biz_bot: "1" } });
  return nodes;
}

function unwrap(m) {
  for (let i = 0; i < 6 && m; i++) {
    const inner = m.ephemeralMessage || m.viewOnceMessage || m.viewOnceMessageV2 || m.viewOnceMessageV2Extension || m.deviceSentMessage || m.documentWithCaptionMessage;
    if (!inner || !inner.message) break;
    m = inner.message;
  }
  return m;
}

/**
 * A button reply in any of the shapes WhatsApp has used, or null when the message is not a button reply.
 * Edited, deleted or protocol messages are never treated as replies.
 */
export function parseButtonReply(message) {
  const m = unwrap(message);
  if (!m || m.editedMessage || m.protocolMessage) return null;
  const nf = m.interactiveResponseMessage && m.interactiveResponseMessage.nativeFlowResponseMessage;
  if (nf) {
    let params = null;
    try { params = JSON.parse(nf.paramsJson || "null"); } catch { params = null; }
    return {
      kind: "native_flow",
      buttonId: params && typeof params.id === "string" ? params.id : null,
      text: (m.interactiveResponseMessage.body && m.interactiveResponseMessage.body.text) || null,
      quotedId: (m.interactiveResponseMessage.contextInfo && m.interactiveResponseMessage.contextInfo.stanzaId) || null,
    };
  }
  if (m.buttonsResponseMessage) {
    const b = m.buttonsResponseMessage;
    return { kind: "buttons", buttonId: b.selectedButtonId || null, text: b.selectedDisplayText || null, quotedId: (b.contextInfo && b.contextInfo.stanzaId) || null };
  }
  if (m.templateButtonReplyMessage) {
    const t = m.templateButtonReplyMessage;
    return { kind: "template", buttonId: t.selectedId || null, text: t.selectedDisplayText || null, quotedId: (t.contextInfo && t.contextInfo.stanzaId) || null };
  }
  return null;
}

/**
 * Phone number (digits) of whoever sent a message, or null when it cannot be told (fail closed).
 * fromMe = typed on one of the linked account's own devices (only possible when the admin is that account).
 * lidToPn: optional resolver for "@lid" addresses (Baileys: sock.signalRepository.lidMapping.getPNForLID).
 */
export async function senderNumber(key, meNumber, lidToPn) {
  if (!key) return null;
  if (key.fromMe) return meNumber ? digits(meNumber) : null;
  const pn = [key.participantAlt, key.remoteJidAlt, key.participant, key.remoteJid].find((j) => j && /@s\.whatsapp\.net$/.test(j));
  if (pn) return digits(pn.split("@")[0].split(":")[0]);
  const lid = [key.participant, key.remoteJid].find((j) => j && /@lid$/.test(j));
  if (lid && lidToPn) {
    try {
      const got = await lidToPn(lid);
      if (got && /@s\.whatsapp\.net$/.test(got)) return digits(got.split("@")[0].split(":")[0]);
    } catch { /* unknown */ }
  }
  return null;
}

/**
 * Pending requests and the decision rules. Every reply is checked in this order and the first failure wins:
 * sender is the administrator, button id signature, request known, quoted alert matches, not expired, not yet answered.
 * A request is answered at most once (the first valid reply claims it; later replies are "already answered").
 */
export class RequestBook {
  constructor({ key, adminNumber, now = () => Math.floor(Date.now() / 1000) }) {
    if (!key || key.length < 32) throw new Error("a 32-byte key is required");
    if (digits(adminNumber).length < 8) throw new Error("administrator number with country code is required");
    this.key = key;
    this.admin = digits(adminNumber);
    this.now = now;
    this.requests = new Map();
  }

  create({ requestId, ttlSeconds }) {
    if (this.requests.has(requestId)) throw new Error("request id already used");
    const exp = this.now() + ttlSeconds;
    const nonce = crypto.randomBytes(9).toString("base64url");
    const r = {
      requestId, exp, nonce, messageIds: new Set(), decided: null,
      approveId: signButtonId(this.key, { requestId, action: "a", exp, nonce }),
      denyId: signButtonId(this.key, { requestId, action: "d", exp, nonce }),
    };
    this.requests.set(requestId, r);
    return r;
  }

  /** The WhatsApp message id(s) the buttons were sent in (a reply quoting another message is refused). */
  sentAs(requestId, messageId) {
    const r = this.requests.get(requestId);
    if (r && messageId) r.messageIds.add(messageId);
  }

  decide({ sender, reply }) {
    const out = (accepted, reason, extra = {}) => ({ accepted, reason, ...extra });
    if (!reply || !reply.buttonId) return out(false, "not a button reply");
    if (!sender) return out(false, "sender unknown (fail closed)");
    if (sender !== this.admin) return out(false, "unauthorized sender");
    const v = verifyButtonId(this.key, reply.buttonId);
    if (!v.ok) return out(false, v.reason);
    const r = this.requests.get(v.requestId);
    if (!r || r.nonce !== v.nonce || r.exp !== v.exp) return out(false, "unknown request", { requestId: v.requestId });
    if (reply.quotedId && r.messageIds.size && !r.messageIds.has(reply.quotedId)) return out(false, "reply is not to this request's alert", { requestId: r.requestId });
    if (this.now() > r.exp) return out(false, "request expired", { requestId: r.requestId, action: v.action });
    if (r.decided) return out(false, "already answered (duplicate or replay)", { requestId: r.requestId, action: v.action, first: r.decided.action });
    r.decided = { action: v.action, at: this.now() };
    return out(true, "ok", { requestId: r.requestId, action: v.action, quotedIdPresent: Boolean(reply.quotedId) });
  }
}
