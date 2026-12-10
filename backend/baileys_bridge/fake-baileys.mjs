/**
 * TEST DOUBLE for the "baileys" package (BRIDGE_FAKE=1). Not WhatsApp: it never connects anywhere. It lets the real
 * bridge.mjs run end to end in tests: it records what would have been relayed and can inject button taps.
 */
import { EventEmitter } from "node:events";

const ME = "919999000001";
const relayed = [];
let n = 0;

function makeWASocket() {
  const ev = new EventEmitter();
  const sock = {
    ev,
    user: { id: `${ME}:7@s.whatsapp.net` },
    waUploadToServer: async () => ({}),
    onWhatsApp: async (jid) => [{ exists: !jid.startsWith("000"), jid }],
    relayMessage: async (jid, message, opts) => { relayed.push({ jid, message, nodes: (opts.additionalNodes || []).map((x) => x.tag), id: opts.messageId }); },
    sendMessage: async (jid, content) => { const id = `3EB0P${++n}`; relayed.push({ jid, message: content, nodes: [], id }); return { key: { id } }; },
    logout: async () => {},
    end: () => {},
    signalRepository: { lidMapping: { getPNForLID: async () => null } },
  };
  setTimeout(() => ev.emit("connection.update", { connection: "open" }), 50);
  return sock;
}

export default {
  default: makeWASocket,
  makeWASocket,
  DisconnectReason: { loggedOut: 401 },
  Browsers: { windows: (b) => ["Windows", b, "10"] },
  useMultiFileAuthState: async () => ({ state: {}, saveCreds: () => {} }),
  prepareWAMessageMedia: async ({ image }) => ({ imageMessage: { mimetype: "image/jpeg", fileLength: image.length } }),
  generateMessageIDV2: () => `3EB0F${++n}`,
  generateWAMessageFromContent: (jid, content, o) => ({ key: { remoteJid: jid, fromMe: true, id: o.messageId }, message: content }),
  /** {relayed: true} -> what was sent; {tap: {button_id, from, fromMe, quoted, plainText}} -> a reply arrives */
  async control(sock, body) {
    if (body.relayed) return { relayed };
    if (body.tap) {
      const t = body.tap;
      const message = t.plainText ? { conversation: t.plainText } : {
        interactiveResponseMessage: { body: { text: t.label || "APPROVE" }, contextInfo: t.quoted ? { stanzaId: t.quoted } : undefined,
          nativeFlowResponseMessage: { name: "quick_reply", paramsJson: JSON.stringify({ id: t.button_id }), version: 3 } } };
      sock.ev.emit("messages.upsert", { type: "notify", messages: [{ key: { remoteJid: `${t.from}@s.whatsapp.net`, fromMe: Boolean(t.fromMe), id: `IN${++n}` }, message }] });
      return { ok: true };
    }
    return { error: "unknown control" };
  },
};
