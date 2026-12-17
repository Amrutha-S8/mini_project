# WhatsApp APPROVE / DENY buttons: proof of concept (Baileys, UNOFFICIAL)

This folder is a stand-alone test. It is **not connected to the app**: it never opens the door and never touches
the database. It answers one question: does WhatsApp show real APPROVE / DENY quick-reply buttons sent through
Baileys, and do the taps come back with the right request?

**Unofficial.** Baileys talks to WhatsApp's servers the way WhatsApp Web does. Buttons sent this way use
undocumented message parts (a `biz` / `native_flow` node and a `bot biz_bot=1` node). WhatsApp does not support
this. It can stop working after any WhatsApp update. Reports from 2026 disagree: some people see the buttons and
others get the message without buttons, or a server refusal. Automated use can also get a number restricted.

## What it uses

- `baileys` 7.1.1 (WhiskeySockets/Baileys, MIT). Used for the linked-device login, sending, the photo upload and
  receiving replies.
- The message shape and the two extra nodes are re-written from BaileysHelper (sb3awis/BaileysHelper, ISC) and
  Baileys-buttons (Geolavor/Baileys-buttons, MIT). No code from those repositories is installed or copied.
- `qrcode` (the QR code), `pino` (the Baileys logger, kept silent).

## Run it (Windows, Node.js 20 or newer)

```bat
cd backend\whatsapp_buttons_poc
npm install
node poc.js --admin +919876543210 --photo ..\data\snapshots\<a visitor snapshot>.jpg
```

- `--admin` is the administrator's WhatsApp number. Only taps from this number count.
- Without `--photo`, the newest snapshot in `backend\data\snapshots` is used.
- `--other +91...` also sends one alert to a second phone. A tap there must be refused (unauthorized test).
- `--pair` links with a pairing code instead of a QR code.

When it starts, it shows a QR code. Scan it on the phone of the account that **sends** the alerts: WhatsApp >
Settings > Linked devices > Link a device. This adds a new linked device called "Smart Home Security PoC". The app's
own WhatsApp session in `backend\data\whatsapp-session` is not read or changed. Afterwards, remove "Smart Home
Security PoC" from Linked devices on the phone and delete `backend\data\baileys-poc`.

If the administrator's number is the same account you link, the alerts go to your "Message yourself" chat.
It is not known whether buttons show there. If you can, also try with a second number as the sender.

## What to check on the phone

The run sends three alerts (four with `--other`), each with the snapshot, the text and the two buttons:

| Test | Alert | What to do | Expected in the terminal |
|---|---|---|---|
| 1, 2 | all | Look at the message on the phone | Photo, the text, and two real buttons APPROVE and DENY (not links, not text) |
| 3 | `#A…` | Tap APPROVE | `ACCEPTED APPROVE #A…` |
| 7 | `#A…` | Then tap DENY (or APPROVE again) on the same message | `REJECTED (already answered …)` |
| 4 | `#D…` | Tap DENY | `ACCEPTED DENY #D…` |
| 6 | `#E…` | Wait 30 s, then tap APPROVE | `REJECTED (request expired)` |
| 8 | `#U…` | Tap APPROVE on the second phone | `REJECTED (unauthorized sender)` |

Every line is also written to `backend\data\baileys-poc\results.jsonl`, with phone numbers masked. Please send me
that file and a screenshot of one alert on the phone. Tests 5, 9 and 10 (right request in the app, door opens only
after a valid approval, denial keeps it closed) need the app integration, which comes after this test passes.

## Tests here

`npm test` runs unit tests and **simulated** WhatsApp tests (a stand-in socket). They check the signing, the
request mapping, expiry, duplicates and senders. They do **not** show that WhatsApp displays the buttons.
