/**
 * TEST DOUBLE for whatsapp-web.js (BRIDGE_FAKE=1). NOT WhatsApp: nothing leaves this computer.
 * Same events and methods the bridge uses. A session file in dataPath stands for a linked device, so a restart with
 * the same session skips the QR code like the real LocalAuth does. Sent messages are appended to
 * <dataPath>/fake-outbox.jsonl. Controlled through the bridge's POST /__fake:
 *   {"scan": true}            the phone scanned the QR code
 *   {"ack": [id, n]}          WhatsApp reports ack n for a message
 *   {"disconnect": "reason"}  WhatsApp unlinked the device
 *   {"fail_send": "message"}  the next send throws
 */
"use strict";
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");

class LocalAuth {
  constructor({ dataPath }) { this.dataPath = dataPath; }
  get file() { return path.join(this.dataPath, "fake-session.json"); }
}

class Client extends EventEmitter {
  constructor({ authStrategy }) {
    super();
    this.auth = authStrategy;
    this.info = null;
    this.n = 0;
    this.failNext = null;
  }
  async initialize() {
    fs.mkdirSync(this.auth.dataPath, { recursive: true });
    if (fs.existsSync(this.auth.file)) return setTimeout(() => this._ready(), 200);
    setTimeout(() => this.emit("qr", "FAKE-QR-" + Date.now()), 200);
  }
  _ready() {
    const s = JSON.parse(fs.readFileSync(this.auth.file, "utf8"));
    this.info = { wid: { user: s.me } };
    this.emit("authenticated");
    this.emit("ready");
  }
  async getNumberId(digits) {
    return digits.startsWith("999") ? null : { _serialized: `${digits}@c.us` };
  }
  async sendMessage(chatId, content, options = {}) {
    if (this.failNext) { const m = this.failNext; this.failNext = null; throw new Error(m); }
    const id = `true_${chatId}_FAKE${String(++this.n).padStart(6, "0")}`;
    const rec = { at: Date.now() / 1000, id, to: chatId };
    if (typeof content === "string") rec.text = content;
    else Object.assign(rec, { media: { mime: content.mimetype, bytes: Buffer.from(content.data, "base64").length, filename: content.filename }, caption: options.caption });
    fs.appendFileSync(path.join(this.auth.dataPath, "fake-outbox.jsonl"), JSON.stringify(rec) + "\n");
    return { id: { _serialized: id }, ack: 0 };
  }
  async logout() { fs.rmSync(this.auth.file, { force: true }); this.emit("disconnected", "LOGOUT"); }
  async destroy() { this.removeAllListeners(); }
}

class MessageMedia {
  constructor(mimetype, data, filename) { Object.assign(this, { mimetype, data, filename }); }
}

function control(client, cmd) {
  if (cmd.scan) {
    fs.writeFileSync(client.auth.file, JSON.stringify({ me: cmd.me || "919800000099" }));
    client._ready();
  }
  if (cmd.ack) client.emit("message_ack", { id: { _serialized: cmd.ack[0] } }, cmd.ack[1]);
  if (cmd.disconnect) client.emit("disconnected", cmd.disconnect);
  if (cmd.fail_send) client.failNext = cmd.fail_send;
  return { ok: true };
}

module.exports = { Client, LocalAuth, MessageMedia, control };
