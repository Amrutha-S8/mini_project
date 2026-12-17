/**
 * Sends the button alert over a connected Baileys socket and turns incoming button replies into decisions.
 * The socket and the Baileys helpers are passed in, so tests can use a stand-in socket (that proves the logic only,
 * not that WhatsApp shows the buttons).
 */
import { buttonNodes, digits, interactiveContent, alertText, parseButtonReply, senderNumber } from "./approval-buttons.js";

export const mask = (n) => (n ? `••••${String(n).slice(-4)}` : "unknown");

export class ButtonAlerts {
  /**
   * sock: Baileys socket (user, relayMessage, waUploadToServer, onWhatsApp?, signalRepository?)
   * helpers: { prepareWAMessageMedia, generateWAMessageFromContent, generateMessageIDV2 } from "baileys"
   * book: RequestBook. onEvent(record) receives every alert sent and every reply seen (numbers masked).
   */
  constructor({ sock, helpers, book, onEvent = () => {} }) {
    Object.assign(this, { sock, helpers, book, onEvent });
    this.sentIds = new Set();
  }

  meNumber() {
    const id = this.sock.user && this.sock.user.id;
    return id ? digits(id.split("@")[0].split(":")[0]) : null;
  }

  async sendAlert({ to, requestId, photo, ttlSeconds, when }) {
    const number = digits(to);
    let jid = `${number}@s.whatsapp.net`;
    if (this.sock.onWhatsApp) {
      const [hit] = (await this.sock.onWhatsApp(jid)) || [];
      if (!hit || !hit.exists) throw new Error(`${mask(number)} is not a WhatsApp number`);
      jid = hit.jid || jid;
    }
    const r = this.book.create({ requestId, ttlSeconds });
    let imageMessage = null;
    if (photo) {
      ({ imageMessage } = await this.helpers.prepareWAMessageMedia({ image: photo }, { upload: this.sock.waUploadToServer }));
    }
    const content = interactiveContent({ imageMessage, text: alertText({ requestId, when, expiresSeconds: ttlSeconds }), approveId: r.approveId, denyId: r.denyId });
    const userJid = this.sock.user.id;
    const msg = this.helpers.generateWAMessageFromContent(jid, content, { userJid, messageId: this.helpers.generateMessageIDV2(userJid) });
    await this.sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: buttonNodes(jid.endsWith("@g.us")) });
    this.sentIds.add(msg.key.id);
    this.book.sentAs(requestId, msg.key.id);
    const self = number === this.meNumber();
    this.onEvent({ type: "alert_sent", requestId, to: mask(number), selfChat: self, messageId: msg.key.id, expiresAt: r.exp, photo: Boolean(imageMessage) });
    return { messageId: msg.key.id, requestId, exp: r.exp };
  }

  /** Handler for Baileys' "messages.upsert". Returns the decisions made (accepted or not) for the button replies seen. */
  async handleUpsert({ messages = [], type } = {}) {
    const out = [];
    for (const m of messages) {
      if (!m || !m.key || !m.message || this.sentIds.has(m.key.id)) continue; // our own alert echoed back
      const reply = parseButtonReply(m.message);
      if (!reply) continue;
      const me = this.meNumber();
      let sender = null;
      if (m.key.fromMe) {
        // typed on the linked account's own phone: only counts inside the "message yourself" chat
        const chat = await senderNumber({ ...m.key, fromMe: false }, me, this.lidToPn());
        sender = chat && chat === me ? me : null;
      } else {
        sender = await senderNumber(m.key, me, this.lidToPn());
      }
      const d = this.book.decide({ sender, reply });
      const rec = { type: "button_reply", upsert: type, from: mask(sender), fromMe: Boolean(m.key.fromMe), kind: reply.kind, label: reply.text,
                    quotedId: reply.quotedId, ...d };
      this.onEvent(rec);
      out.push(rec);
    }
    return out;
  }

  lidToPn() {
    const lm = this.sock.signalRepository && this.sock.signalRepository.lidMapping;
    return lm && lm.getPNForLID ? (lid) => lm.getPNForLID(lid) : null;
  }
}
