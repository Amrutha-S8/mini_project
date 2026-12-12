/**
 * Smart Home Security: Baileys WhatsApp Bridge
 * 
 * Sends visitor alerts with native interactive buttons (APPROVE/DENY) + photo.
 * Uses Baileys library for direct WhatsApp protocol connection (not Web).
 * 
 * Features:
 * - Interactive message with photo header, body, footer, and 2 native buttons
 * - Button responses routed to backend for validation and AccessEngine integration
 * - Session stored separately from whatsapp-web.js (no competing bridges)
 * - Behind SHS_WHATSAPP_BUTTONS env var until tested
 * - HMAC-SHA256 button ID signing for security
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, prepareWAMessageMedia } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');

// Logger
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      singleLine: true,
      translateTime: 'HH:MM:ss Z',
      ignore: 'pid,hostname'
    }
  }
});

// Configuration
const CONFIG = {
  BAILEYS_AUTH_DIR: path.join(__dirname, '..', 'data', 'baileys_auth'),
  BACKEND_URL: process.env.BACKEND_URL || 'http://127.0.0.1:8000',
  BRIDGE_PORT: parseInt(process.env.BRIDGE_PORT || '3001'),
  BUTTON_TIMEOUT_SECONDS: parseInt(process.env.BUTTON_TIMEOUT_SECONDS || '120'),
  ENABLED: process.env.SHS_WHATSAPP_BUTTONS === '1',
  HMAC_SECRET: process.env.BUTTON_SECRET_KEY || 'default-dev-secret'
};

let sock = null;
let isConnected = false;
let currentQR = null;  // Store current QR code

/**
 * Initialize Baileys socket with multi-file authentication
 */
async function initializeBaileys() {
  try {
    logger.info('Initializing Baileys...');

    // Ensure auth directory exists
    if (!fs.existsSync(CONFIG.BAILEYS_AUTH_DIR)) {
      fs.mkdirSync(CONFIG.BAILEYS_AUTH_DIR, { recursive: true });
      logger.info(`Created auth directory: ${CONFIG.BAILEYS_AUTH_DIR}`);
    }

    const { state, saveCreds } = await useMultiFileAuthState(CONFIG.BAILEYS_AUTH_DIR);
    const { version, isLatest } = await fetchLatestBaileysVersion();
    logger.info(`Using Baileys version ${version.join('.')} (latest: ${isLatest})`);

    sock = makeWASocket({
      version,
      logger: pino({ level: 'silent' }), // Suppress Baileys internal logs
      printQRInTerminal: true,
      auth: state,
      syncFullHistory: false,
      markOnlineOnConnect: true,
      generateHighQualityLinkPreview: true
    });

    // Save credentials when they change
    sock.ev.on('creds.update', saveCreds);

    // Connection updates
    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        logger.info('📱 Scan QR code with WhatsApp to authenticate');
        currentQR = qr;
        
        // Generate ASCII version and save to file
        try {
          const qrAscii = await qrcode.toString(qr, { type: 'terminal', width: 10 });
          const qrFile = path.join(CONFIG.BAILEYS_AUTH_DIR, 'qr.txt');
          fs.writeFileSync(qrFile, qrAscii);
          logger.info(`QR code saved to: ${qrFile}`);
          
          // Also try terminal display
          console.log('\n' + '='.repeat(50));
          console.log('📱 SCAN THIS QR CODE WITH WHATSAPP 📱');
          console.log('='.repeat(50));
          console.log(qrAscii);
          console.log('='.repeat(50) + '\n');
        } catch (err) {
          logger.warn(`Could not generate QR ASCII: ${err.message}`);
        }
      }

      if (connection === 'connecting') {
        logger.info('🔄 Connecting to WhatsApp...');
      }

      if (connection === 'open') {
        isConnected = true;
        const user = sock.user || {};
        logger.info(`✅ Connected as ${user.name || user.id || 'Unknown'}`);
        currentQR = null;  // Clear QR once connected
      }

      if (connection === 'close') {
        const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        if (shouldReconnect) {
          logger.warn('⚠️  Connection closed. Reconnecting...');
          setTimeout(() => initializeBaileys(), 3000);
        } else {
          logger.error('❌ Logged out. Please authenticate again.');
          isConnected = false;
        }
      }
    });

    // Message receipt acknowledgments
    sock.ev.on('messages.upsert', (m) => {
      const msg = m.messages[0];
      if (msg.key.fromMe) return; // Ignore our own messages

      logger.debug(`Received message from ${msg.key.remoteJid}: ${msg.message?.conversation || '[media]'}`);

      // Handle interactive button responses
      if (msg.message?.interactiveResponseMessage) {
        handleButtonResponse(msg);
      }
    });

    logger.info('✅ Baileys initialized');
    return sock;
  } catch (err) {
    logger.error(`Failed to initialize Baileys: ${err.message}`);
    throw err;
  }
}

/**
 * Handle incoming interactive button responses
 */
async function handleButtonResponse(message) {
  try {
    const response = message.message.interactiveResponseMessage;
    const buttonId = response.nativeFlowResponseMessage?.buttons?.[0]?.buttonId;
    const adminJid = message.key.remoteJid;
    const whatsappTimestamp = message.messageTimestamp;

    if (!buttonId) {
      logger.warn('Received interactive response without button ID');
      return;
    }

    logger.info(`Button pressed: ${buttonId} by ${adminJid}`);

    // POST to backend for validation and processing
    const payload = {
      button_id: buttonId,
      admin_jid: adminJid,
      whatsapp_timestamp: whatsappTimestamp ? parseInt(whatsappTimestamp) : Math.floor(Date.now() / 1000)
    };

    const response_obj = await fetch(`${CONFIG.BACKEND_URL}/api/button-response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await response_obj.json();
    if (response_obj.ok) {
      logger.info(`✅ Button response processed: ${result.status || 'success'}`);
    } else {
      logger.error(`❌ Backend rejected button response: ${result.detail || result.error}`);
    }
  } catch (err) {
    logger.error(`Error handling button response: ${err.message}`);
  }
}

/**
 * Send interactive message with buttons and photo
 * 
 * Called by /send-button-message endpoint
 * Constructs native WhatsApp interactive message with:
 * - Photo header (visitor image)
 * - Body (visitor info)
 * - Footer (request details)
 * - Two native buttons: APPROVE (🟢), DENY (🔴)
 */
async function sendButtonMessage(toJid, messageData) {
  try {
    if (!sock || !isConnected) {
      throw new Error('WhatsApp not connected');
    }

    const { visitor_name, visitor_photo, request_id, button_approve_id, button_deny_id, timeout_seconds } = messageData;

    logger.info(`Preparing button message for ${visitor_name} (request: ${request_id}) to ${toJid}`);

    // Load photo
    let photoBuffer = null;
    if (visitor_photo && fs.existsSync(visitor_photo)) {
      photoBuffer = fs.readFileSync(visitor_photo);
      logger.debug(`Loaded photo: ${visitor_photo} (${photoBuffer.length} bytes)`);
    } else {
      logger.warn(`Photo not found: ${visitor_photo}`);
    }

    // Build message text
    const nowStr = new Date().toLocaleString('en-IN', { hour12: true });
    const bodyText = [
      '🚨 HOME ACCESS REQUEST',
      'SMART HOME SECURITY ALERT',
      '',
      'Visitor information:',
      `- Request ID: ${request_id}`,
      `- Date and time: ${nowStr}`,
      `- Recognition status: ${visitor_name}`,
      '- Access decision: HOLD',
      '- WAITING FOR ADMIN APPROVAL'
    ].join('\n');
    const footerText = `Expires in ${timeout_seconds}s`;

    // Build interactive message with native quick-reply buttons
    const message = {
      interactiveMessage: {
        body: { text: bodyText },
        footer: { text: footerText },
        nativeFlowMessage: {
          buttons: [
            {
              name: 'quick_reply_button',
              buttonParamsJson: JSON.stringify({
                display_text: '🟢 APPROVE',
                id: button_approve_id
              })
            },
            {
              name: 'quick_reply_button',
              buttonParamsJson: JSON.stringify({
                display_text: '🔴 DENY',
                id: button_deny_id
              })
            }
          ],
          templateId: 'visitor_approval'
        }
      }
    };

    // Add photo header if available using Baileys media upload
    if (photoBuffer) {
      try {
        const media = await prepareWAMessageMedia(
          { image: photoBuffer },
          { upload: sock.waUploadToServer }
        );
        message.interactiveMessage.header = {
          hasMediaAttachment: true,
          imageMessage: media.imageMessage
        };
      } catch (mediaErr) {
        logger.warn(`Failed to upload photo for interactive header: ${mediaErr.message}`);
      }
    }

    // Send message
    const result = await sock.sendMessage(toJid, message);
    logger.info(`✅ Button message sent: ${result.key.id}`);

    return {
      success: true,
      message_id: result.key.id,
      timestamp: result.messageTimestamp
    };
  } catch (err) {
    logger.error(`Error sending button message: ${err.message}`);
    throw err;
  }
}

/**
 * HTTP Server for receiving requests from backend
 * 
 * Endpoints:
 * - POST /send-button-message  : Send interactive message with buttons
 * - GET  /status              : Bridge health check
 * - GET  /qr                  : Get current QR code as ASCII or PNG
 * - POST /pair-code           : Pair new WhatsApp account with code (instead of QR)
 */
function startHttpServer() {
  const server = http.createServer(async (req, res) => {
    // Add CORS headers to allow frontend on 5173 to fetch from bridge on 3001
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');

    // Handle preflight OPTIONS requests
    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    const setJsonHeader = () => res.setHeader('Content-Type', 'application/json');

    // Health check
    if (req.method === 'GET' && req.url === '/status') {
      setJsonHeader();
      res.writeHead(200);
      res.end(JSON.stringify({
        ok: true,
        connected: isConnected,
        user: sock?.user || null,
        auth_dir: CONFIG.BAILEYS_AUTH_DIR,
        bridge_version: '1.0.0'
      }));
      return;
    }

    // Get current QR code
    if (req.method === 'GET' && req.url === '/qr') {
      if (!currentQR) {
        setJsonHeader();
        res.writeHead(isConnected ? 410 : 404);
        res.end(JSON.stringify({
          error: isConnected ? 'Already connected, no QR needed' : 'No QR code available yet'
        }));
        return;
      }

      // Try to serve as PNG if requested
      if (req.headers['accept']?.includes('image')) {
        try {
          const qrcode_lib = require('qrcode');
          const pngBuffer = await qrcode_lib.toBuffer(currentQR, { type: 'image/png', width: 10 });
          res.setHeader('Content-Type', 'image/png');
          res.writeHead(200);
          res.end(pngBuffer);
          return;
        } catch (err) {
          // Fall through to ASCII
        }
      }

      // Serve as ASCII text
      try {
        const qrcode_lib = require('qrcode');
        const qrAscii = await qrcode_lib.toString(currentQR, { type: 'terminal', width: 10 });
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.writeHead(200);
        res.end('SCAN THIS QR CODE WITH WHATSAPP:\n\n' + qrAscii);
        return;
      } catch (err) {
        setJsonHeader();
        res.writeHead(500);
        res.end(JSON.stringify({ error: 'Could not generate QR: ' + err.message }));
        return;
      }
    }

    // Send button message
    if (req.method === 'POST' && req.url === '/send-button-message') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', async () => {
        try {
          const data = JSON.parse(body);
          const { to_jid, visitor_name, visitor_photo, request_id, button_approve_id, button_deny_id, timeout_seconds } = data;

          if (!to_jid || !visitor_name || !request_id || !button_approve_id || !button_deny_id) {
            setJsonHeader();
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Missing required fields' }));
            return;
          }

          const result = await sendButtonMessage(to_jid, {
            visitor_name,
            visitor_photo,
            request_id,
            button_approve_id,
            button_deny_id,
            timeout_seconds: timeout_seconds || CONFIG.BUTTON_TIMEOUT_SECONDS
          });

          setJsonHeader();
          res.writeHead(200);
          res.end(JSON.stringify(result));
        } catch (err) {
          logger.error(`Error in /send-button-message: ${err.message}`);
          setJsonHeader();
          res.writeHead(500);
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    // Pairing code endpoint (alternative to QR)
    if (req.method === 'POST' && req.url === '/pair-code') {
      setJsonHeader();
      try {
        const pairingCode = await sock?.requestPairingCode(null);
        res.writeHead(200);
        res.end(JSON.stringify({
          ok: true,
          pairing_code: pairingCode,
          message: 'Enter this code in WhatsApp Settings > Linked Devices'
        }));
      } catch (err) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    // 404
    setJsonHeader();
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.listen(CONFIG.BRIDGE_PORT, () => {
    logger.info(`🌐 Bridge HTTP server listening on port ${CONFIG.BRIDGE_PORT}`);
  });

  return server;
}

/**
 * Main entry point
 */
async function main() {
  if (!CONFIG.ENABLED) {
    logger.warn('🔒 Bridge disabled (SHS_WHATSAPP_BUTTONS not set to "1")');
    return;
  }

  logger.info('🚀 Starting Smart Home Security Baileys Bridge...');
  logger.info(`   Auth dir: ${CONFIG.BAILEYS_AUTH_DIR}`);
  logger.info(`   Backend: ${CONFIG.BACKEND_URL}`);
  logger.info(`   Port: ${CONFIG.BRIDGE_PORT}`);

  try {
    await initializeBaileys();
    startHttpServer();
    logger.info('✅ Bridge ready');
  } catch (err) {
    logger.error(`Fatal error: ${err.message}`);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down...');
  sock?.end();
  process.exit(0);
});

main().catch((err) => {
  logger.error(`Startup failed: ${err.message}`);
  process.exit(1);
});

module.exports = { sendButtonMessage, sock };
