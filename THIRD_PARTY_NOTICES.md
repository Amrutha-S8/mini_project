# Third-party notices

## admin-one-react-tailwind (MIT)

`frontend/src/settings/Field.tsx` (the labelled form field used on the Settings page) is adapted from the
`FormField` component of [admin-one-react-tailwind](https://github.com/justboil/admin-one-react-tailwind)
(`app/_components/FormField/index.tsx`). Changes: Preact instead of React, this project's icon set and input
styling, an error line, no Formik. No other code from that project is included.

```
The MIT License (MIT)

Copyright (c) 2019-current JustBoil.me (https://justboil.me)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Installed on your computer, not included in this repository

`backend/whatsapp_bridge` is installed with `npm install` (start-windows.bat) and is not copied into the project:

| Package | Licence | Used for |
|---|---|---|
| [whatsapp-web.js](https://github.com/wwebjs/whatsapp-web.js) | Apache-2.0 | WhatsApp Web as a linked device (unofficial; not affiliated with WhatsApp) |
| [qrcode](https://github.com/soldair/node-qrcode) | MIT | The QR code image shown in Settings |
| [TextBee Android app](https://textbee.dev) (installed on your phone, not part of this project) | see TextBee | Sends the backup SMS from the phone's SIM; the backend only calls TextBee's REST API (`backend/app/providers.py`, written from TextBee's public API documentation) |
| [cloudflared](https://github.com/cloudflare/cloudflared) (separate program, installed with winget) | Apache-2.0 | The optional quick tunnel for approval links |

## WhatsApp buttons proof of concept (`backend/whatsapp_buttons_poc`, not used by the app)

Installed with `npm install` in that folder only:

| Package | Licence | Used for |
|---|---|---|
| [baileys](https://github.com/WhiskeySockets/Baileys) 7.1.1 | MIT | Linked-device login, sending the alert, receiving button replies (unofficial; not affiliated with WhatsApp) |
| [pino](https://github.com/pinojs/pino) | MIT | The logger Baileys needs (kept silent) |
| [qrcode](https://github.com/soldair/node-qrcode) | MIT | The QR code shown in the terminal |

The interactive message shape and its extra stanza nodes in `lib/approval-buttons.js` were re-written (not copied)
after studying [BaileysHelper](https://github.com/sb3awis/BaileysHelper) (package `baileys_helper`, ISC, by
mehebub648) and [Baileys-buttons](https://github.com/Geolavor/Baileys-buttons) (`@itsukichan/baileys`, MIT,
Copyright (c) 2024 Itsukichann).

`backend/baileys_bridge` (the optional WhatsApp buttons device, SHS_WHATSAPP_BUTTONS=1) installs the same three packages
(`baileys`, `pino`, `qrcode`) with `npm install` in that folder, and reuses `backend/whatsapp_buttons_poc/lib/approval-buttons.js`.
