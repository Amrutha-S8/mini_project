# WhatsApp APPROVE / DENY buttons (Baileys, UNOFFICIAL)

The visitor alert as ONE WhatsApp message: the camera's photo of the visitor, the request details and two real
quick-reply buttons, **🟢 APPROVE** and **🔴 DENY**. Off by default.

**Unofficial.** Baileys talks to WhatsApp the way WhatsApp Web does, and the buttons use undocumented message parts.
WhatsApp does not support this: the buttons may not show on some phones or accounts, or stop showing after an update.
The signed APPROVE / REJECT links stay in the message and keep working either way.

## How it works

- A **separate linked device** with its own session (`backend\data\baileys-session`). The whatsapp-web.js session
  (`backend\data\whatsapp-session`) is never read or changed.
- Each button carries the backend's **signed one-time approval** for that request and that action (the same as the
  links). A tap is used only if it comes from the administrator's number (Settings > profile phone), the signature is
  genuine, the request has not expired and has not been answered. Then AccessEngine decides, exactly as for the link.
  APPROVE opens the door only through AccessEngine (normal auto relock). DENY keeps it locked.
- Every tap, used or refused, is in Security Events and the audit log. The administrator gets a confirmation.
- If this device is not connected, the alert goes by whatsapp-web.js with the links, as before.

## Turn it on (Windows)

1. Install once:
   ```bat
   cd backend\baileys_bridge
   npm install
   ```
2. Add this line to `backend\.env`:
   ```
   SHS_WHATSAPP_BUTTONS=1
   ```
3. Restart (`stop-windows.bat`, then `start-windows.bat`).
4. Open `backend\data\baileys-qr.png` and scan it on the phone of the account that SENDS the alerts:
   WhatsApp > Settings > Linked devices > Link a device. ("Smart Home Security buttons" appears there.)

To turn it off: remove the line from `backend\.env` and restart. To unlink: remove the device in Linked devices on the
phone and delete `backend\data\baileys-session`.
