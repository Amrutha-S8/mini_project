# WhatsApp and SMS notification troubleshooting

## How alerts are sent

Alerts go by WhatsApp first, from the homeowner's own WhatsApp account linked to the laptop like WhatsApp Web (Settings > WhatsApp and SMS > Connect, then scan the QR code). The SMS backup goes through TextBee: an Android phone with the TextBee app sends the SMS from its own SIM. The SMS is sent only when WhatsApp cannot carry the alert: WhatsApp is switched off, not linked, not connected right now, refused the message, or reported a failure. When both are queued, the first one that gets the message out wins and the other is not sent. Each channel can be switched off in Settings > Notifications.

## Without internet

Recognition, AccessEngine decisions, the virtual door and voice announcements work without internet. Visitor requests are answered only with the WhatsApp APPROVE / REJECT links, so without internet (or with WhatsApp disconnected) an unknown visitor waits with the door closed until the request expires. Alerts wait in the notification queue (stored in the database, kept across restarts) and are retried after 30 s, 1, 2, 5, 10 and then every 15 minutes for up to 24 hours. A visitor request that expired while its alert waited is sent as information only, without an approval link; an expired request is never approved.

## Submitted is not delivered

Submitted means WhatsApp Web or TextBee accepted the message. Sent means WhatsApp's server has it (one tick), or the Android phone sent the SMS. Delivered is shown only when WhatsApp reports two ticks or TextBee reports the SMS delivered.

## Needs to be set up

"WhatsApp linked (scan the QR code)" means WhatsApp is not linked: connect it in Settings. "TextBee API key" means the SMS backup has no API key: create one in the TextBee dashboard and save it in Settings > SMS backup. "your phone number" means the receiving phone number is missing in Notification details.

## TextBee errors

"TextBee rejected the API key" means the key is wrong or was deleted; create a new one in the TextBee dashboard. "No TextBee device is available" or "device not available" means the Android phone is not registered, the TextBee app is signed out or disabled, or a wrong TEXTBEE_DEVICE_ID is saved. TextBee refuses SMS until the account's email address is verified. "Too many requests" is TextBee's rate limit; the alert is retried later. If an SMS stays Submitted, the Android phone is probably offline or the TextBee app is not allowed to run in the background.

## WhatsApp errors

"Node.js is not installed" or "bridge packages are not installed" means the WhatsApp bridge is not installed: install Node.js and run npm install in backend\whatsapp_bridge. "WhatsApp disconnected this device" means WhatsApp ended the link: Disconnect, Connect and scan a new QR code. "not a WhatsApp number" means the receiving number has no WhatsApp or lacks the country code.
