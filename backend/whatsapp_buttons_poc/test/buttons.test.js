// Unit tests and SIMULATED WhatsApp tests (stand-in socket). They prove the logic only. They do NOT prove that
// WhatsApp shows the buttons or delivers the taps: only a test on a real phone can show that.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { RequestBook, signButtonId, verifyButtonId, parseButtonReply, senderNumber, alertText, buttonNodes } from "../lib/approval-buttons.js";
import { ButtonAlerts } from "../lib/session.js";

const ADMIN = "919876543210";
const KEY = crypto.randomBytes(32);

function rig({ me = "919999000001", admin = ADMIN, lid = {} } = {}) {
  let clock = 1_800_000_000;
  const sent = [];
  const sock = {
    user: { id: `${me}:7@s.whatsapp.net` },
    onWhatsApp: async (jid) => [{ exists: !jid.startsWith("000"), jid }],
    waUploadToServer: async () => ({}),
    relayMessage: async (jid, message, opts) => { sent.push({ jid, message, opts }); },
    signalRepository: { lidMapping: { getPNForLID: async (l) => lid[l] || null } },
  };
  let n = 0;
  const helpers = {
    prepareWAMessageMedia: async ({ image }) => ({ imageMessage: { mimetype: "image/jpeg", fileLength: image.length } }),
    generateWAMessageFromContent: (jid, content, o) => ({ key: { remoteJid: jid, fromMe: true, id: o.messageId }, message: content }),
    generateMessageIDV2: () => `3EB0${(++n).toString().padStart(8, "0")}`,
  };
  const events = [];
  const book = new RequestBook({ key: KEY, adminNumber: admin, now: () => clock });
  const alerts = new ButtonAlerts({ sock, helpers, book, onEvent: (e) => events.push(e) });
  return { sock, sent, alerts, book, events, tick: (s) => { clock += s; } };
}

const buttonsOf = (sentMsg) => sentMsg.message.interactiveMessage.nativeFlowMessage.buttons.map((b) => ({ name: b.name, ...JSON.parse(b.buttonParamsJson) }));
const tap = (buttonId, { from = `${ADMIN}@s.whatsapp.net`, quoted, fromMe = false, id = crypto.randomUUID(), shape = "native" } = {}) => ({
  key: { remoteJid: from, fromMe, id },
  message: shape === "native"
    ? { interactiveResponseMessage: { body: { text: "APPROVE" }, contextInfo: quoted ? { stanzaId: quoted } : undefined,
        nativeFlowResponseMessage: { name: "quick_reply", paramsJson: JSON.stringify({ id: buttonId }), version: 1 } } }
    : { buttonsResponseMessage: { selectedButtonId: buttonId, selectedDisplayText: "APPROVE", contextInfo: quoted ? { stanzaId: quoted } : undefined } },
});

test("unit: button ids are bound to one request, one action and one expiry", () => {
  const id = signButtonId(KEY, { requestId: "105", action: "a", exp: 1800000120, nonce: "abcdefgh1234" });
  assert.deepEqual(verifyButtonId(KEY, id), { ok: true, requestId: "105", exp: 1800000120, nonce: "abcdefgh1234", action: "APPROVE" });
  assert.equal(verifyButtonId(KEY, id.replace(".a.", ".d.")).reason, "bad signature");
  assert.equal(verifyButtonId(KEY, id.replace("shs1.105.", "shs1.106.")).reason, "bad signature");
  assert.equal(verifyButtonId(KEY, id.replace(".1800000120.", ".1900000120.")).reason, "bad signature");
  assert.equal(verifyButtonId(crypto.randomBytes(32), id).reason, "bad signature");
  assert.equal(verifyButtonId(KEY, "APPROVE").reason, "malformed button id");
  assert.equal(verifyButtonId(KEY, `${id}x`).reason, "malformed button id");
});

test("unit: alert text has every required line with the real values", () => {
  const t = alertText({ requestId: "4711", when: "24 Nov 2026, 10:15:02", expiresSeconds: 120 });
  for (const line of ["🚨 *SMART HOME SECURITY ALERT*", "Visitor: Unknown", "Request ID: #4711", "Date & Time: 24 Nov 2026, 10:15:02",
    "This request expires in 2 minutes.", "Status: WAITING FOR ADMIN APPROVAL"]) assert.ok(t.includes(line), line);
  assert.ok(!t.includes("#105"));
});

test("unit: one-to-one chats get the biz and bot nodes, groups only biz", () => {
  assert.deepEqual(buttonNodes(false).map((n) => n.tag), ["biz", "bot"]);
  assert.deepEqual(buttonNodes(true).map((n) => n.tag), ["biz"]);
  assert.equal(buttonNodes(false)[0].content[0].content[0].attrs.name, "mixed");
});

test("unit: reply parsing ignores ordinary text, edits and protocol messages", () => {
  assert.equal(parseButtonReply({ conversation: "APPROVE" }), null);
  assert.equal(parseButtonReply({ extendedTextMessage: { text: "approve 105" } }), null);
  assert.equal(parseButtonReply({ protocolMessage: { type: 0 } }), null);
  assert.equal(parseButtonReply({ ephemeralMessage: { message: { editedMessage: { message: {} } } } }), null);
  const wrapped = parseButtonReply({ ephemeralMessage: { message: tap("x", { quoted: "Q" }).message } });
  assert.deepEqual([wrapped.kind, wrapped.buttonId, wrapped.quotedId], ["native_flow", "x", "Q"]);
  assert.equal(parseButtonReply({ interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: "{bad" } } }).buttonId, null);
});

test("unit: sender number from phone, LID (resolved) or unknown (fail closed)", async () => {
  assert.equal(await senderNumber({ remoteJid: `${ADMIN}@s.whatsapp.net` }), ADMIN);
  assert.equal(await senderNumber({ remoteJid: "123@lid", remoteJidAlt: `${ADMIN}@s.whatsapp.net` }), ADMIN);
  assert.equal(await senderNumber({ remoteJid: "123@lid" }, null, async () => `${ADMIN}:3@s.whatsapp.net`), ADMIN);
  assert.equal(await senderNumber({ remoteJid: "123@lid" }, null, async () => null), null);
  assert.equal(await senderNumber({ remoteJid: "123@lid" }), null);
});

test("simulated: alert is one message with the photo, the text and two quick-reply buttons", async () => {
  const r = rig();
  await r.alerts.sendAlert({ to: "+91 98765 43210", requestId: "4711", photo: Buffer.from("jpegbytes"), ttlSeconds: 120, when: "now" });
  assert.equal(r.sent.length, 1);
  const s = r.sent[0];
  assert.equal(s.jid, `${ADMIN}@s.whatsapp.net`);
  const im = s.message.interactiveMessage;
  assert.equal(im.header.hasMediaAttachment, true);
  assert.equal(im.header.imageMessage.fileLength, 9);
  assert.ok(im.body.text.includes("Request ID: #4711"));
  const b = buttonsOf(s);
  assert.deepEqual(b.map((x) => [x.name, x.display_text]), [["quick_reply", "🟢 APPROVE"], ["quick_reply", "🔴 DENY"]]);
  assert.equal(verifyButtonId(KEY, b[0].id).action, "APPROVE");
  assert.equal(verifyButtonId(KEY, b[1].id).action, "DENY");
  assert.deepEqual(s.opts.additionalNodes.map((n) => n.tag), ["biz", "bot"]);
  await assert.rejects(r.alerts.sendAlert({ to: "000111222333", requestId: "9", photo: null, ttlSeconds: 120, when: "now" }), /not a WhatsApp number/);
});

test("simulated: APPROVE and DENY select the right request; duplicates and the other button are refused", async () => {
  const r = rig();
  const a = await r.alerts.sendAlert({ to: ADMIN, requestId: "201", photo: Buffer.from("x"), ttlSeconds: 120, when: "now" });
  const d = await r.alerts.sendAlert({ to: ADMIN, requestId: "202", photo: Buffer.from("x"), ttlSeconds: 120, when: "now" });
  const [ba, bd] = [buttonsOf(r.sent[0]), buttonsOf(r.sent[1])];
  let [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(bd[1].id, { quoted: d.messageId })] });
  assert.deepEqual([x.accepted, x.action, x.requestId], [true, "DENY", "202"]);
  [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(ba[0].id, { quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.action, x.requestId], [true, "APPROVE", "201"]);
  [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(ba[0].id, { quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.reason], [false, "already answered (duplicate or replay)"]);
  [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(ba[1].id, { quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.first], [false, "APPROVE"]);
  // a button from request 201 quoted under request 202's alert
  const e = await r.alerts.sendAlert({ to: ADMIN, requestId: "203", photo: null, ttlSeconds: 120, when: "now" });
  [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(buttonsOf(r.sent[2])[0].id, { quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.reason], [false, "reply is not to this request's alert"]);
  [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(buttonsOf(r.sent[2])[0].id, { quoted: e.messageId, shape: "legacy" })] });
  assert.deepEqual([x.accepted, x.kind], [true, "buttons"]);
});

test("simulated: expired requests are refused even with a valid button", async () => {
  const r = rig();
  const a = await r.alerts.sendAlert({ to: ADMIN, requestId: "301", photo: null, ttlSeconds: 120, when: "now" });
  r.tick(121);
  const [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(buttonsOf(r.sent[0])[0].id, { quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.reason], [false, "request expired"]);
});

test("simulated: unknown senders, unresolved LIDs, forged and foreign ids are refused", async () => {
  const r = rig({ lid: { "555@lid": `${ADMIN}@s.whatsapp.net` } });
  const a = await r.alerts.sendAlert({ to: ADMIN, requestId: "401", photo: null, ttlSeconds: 120, when: "now" });
  const id = buttonsOf(r.sent[0])[0].id;
  const one = async (m) => (await r.alerts.handleUpsert({ type: "notify", messages: [m] }))[0];
  assert.equal((await one(tap(id, { from: "911111111111@s.whatsapp.net", quoted: a.messageId }))).reason, "unauthorized sender");
  assert.equal((await one(tap(id, { from: "777@lid", quoted: a.messageId }))).reason, "sender unknown (fail closed)");
  assert.equal((await one(tap(id.replace(".a.", ".d."), { quoted: a.messageId }))).reason, "bad signature");
  const other = new RequestBook({ key: crypto.randomBytes(32), adminNumber: ADMIN }).create({ requestId: "401", ttlSeconds: 120 });
  assert.equal((await one(tap(other.approveId, { quoted: a.messageId }))).reason, "bad signature");
  assert.equal((await one(tap("APPROVE"))).reason, "malformed button id");
  assert.equal(r.book.requests.get("401").decided, null, "nothing was decided by the refused replies");
  const ok = await one(tap(id, { from: "555@lid", quoted: a.messageId }));
  assert.deepEqual([ok.accepted, ok.action], [true, "APPROVE"]);
  assert.ok(r.events.every((e) => !JSON.stringify(e).includes(ADMIN)), "numbers are masked in the records");
});

test("simulated: self chat (admin = the linked account) and our own echo", async () => {
  const r = rig({ me: ADMIN });
  const a = await r.alerts.sendAlert({ to: ADMIN, requestId: "501", photo: null, ttlSeconds: 120, when: "now" });
  assert.equal(r.events[0].selfChat, true);
  // the alert itself comes back as fromMe: ignored
  assert.deepEqual(await r.alerts.handleUpsert({ type: "append", messages: [{ key: { id: a.messageId, fromMe: true, remoteJid: `${ADMIN}@s.whatsapp.net` }, message: r.sent[0].message }] }), []);
  const id = buttonsOf(r.sent[0])[1].id;
  // the owner tapping inside another chat (not the self chat) never counts
  let [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(id, { from: "911111111111@s.whatsapp.net", fromMe: true, quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.reason], [false, "sender unknown (fail closed)"]);
  [x] = await r.alerts.handleUpsert({ type: "notify", messages: [tap(id, { from: `${ADMIN}@s.whatsapp.net`, fromMe: true, quoted: a.messageId })] });
  assert.deepEqual([x.accepted, x.action], [true, "DENY"]);
});
