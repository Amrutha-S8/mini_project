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

## Inspected, not used

[Easy-SMS-MSG91](https://github.com/mohd-baquir-qureshi/Easy-SMS-MSG91) has no licence file, so none of its code
may be copied. It also uses MSG91's older `sendhttp.php` API with the auth key in the URL. The MSG91 code here
(`backend/app/providers.py`) is written from MSG91's public API description (Flow API, `authkey` header).

## Installed on your computer, not included in this repository

`backend/whatsapp_bridge` is installed with `npm install` (start-windows.bat) and is not copied into the project:

| Package | Licence | Used for |
|---|---|---|
| [whatsapp-web.js](https://github.com/wwebjs/whatsapp-web.js) | Apache-2.0 | WhatsApp Web as a linked device (unofficial; not affiliated with WhatsApp) |
| [qrcode](https://github.com/soldair/node-qrcode) | MIT | The QR code image shown in Settings |
| [cloudflared](https://github.com/cloudflare/cloudflared) (separate program, installed with winget) | Apache-2.0 | The optional quick tunnel for approval links |
