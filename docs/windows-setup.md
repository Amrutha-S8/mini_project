# Windows setup guide (Command Prompt, Python 3.11, D: drive)

This guide installs and starts the complete system on a Windows 10/11 laptop: the FastAPI backend with SQLite,
OpenCV and the InsightFace `buffalo_l` models through ONNX Runtime, and the frontend, which the backend serves.

**Fast way:** double-click `start-windows.bat` (it does A2–D3 for you: Python check, packages, `.env`, models,
configuration check, start, browser) and `stop-windows.bat` to stop. The sections below are the manual way and the
tests to run.

**Status:** these commands match the project as delivered, but the full vision stack (OpenCV, ONNX Runtime, the
real models and a real webcam) has **not run on Windows yet**: the development sandbox could not install those
packages. The real model files were run on sample photos with ONNX Runtime for Node (`docs/recognition.md`).
Your laptop run is that test. Do the sections in this order: A1, B, A2–A4, C, D1, D2, E, D3, F, G, H, I, J, then K–Q when you are ready. Do them one at a time and send me the output of any step that does not
match "Expected".

Everything goes on the **D: drive** (project, virtual environment, packages, models, database). Nothing is
deleted and no system setting is changed. Only the Python installer (A1, if needed) and the Visual C++
Redistributable (only if A4 reports a DLL error) install anything outside D:.

## Sections

| | Section | Needs |
|---|---|---|
| A | Install Python 3.11 and the packages (A1–A4) | internet |
| B | Extract the final ZIP | the ZIP |
| C | Download the ONNX face models | internet |
| D | Settings file, configuration check, start the backend (D1–D3) | |
| E | Automated tests | |
| F | Open the application | Chrome or Edge |
| G | Laptop webcam | webcam |
| H | Enrol a family member | webcam or a photo |
| I | Recognition and ALLOW / DENY / HOLD (I1–I3) | a second person or a phone photo |
| J | Virtual door and automatic relock | |
| K, L, M | WhatsApp (QR link) and SMS backup set-up, visitor photo, approve / reject links | Node.js, cloudflared, a (second) WhatsApp number, a TextBee account and an Android phone with a SIM, your phone |
| N, O | AI provider (Ollama or cloud) and the Settings test | Ollama or an API key |
| P | Liveness with a printed photo and a phone screen | printer, phone |
| Q | HTTPS and a phone on the same Wi-Fi | phone |

Nothing below has been run on Windows yet. Each "Expected" is what the code does in the development sandbox or
what it should do on real hardware. **Send me the result of every section, matching or not.**

## What you need

| Item | Value |
|---|---|
| Windows | 10 or 11, 64-bit |
| Python | **3.11**, 64-bit, from python.org (any 3.11.x) |
| Disk on D: | about 1.2 GB (packages ~600 MB, models 190 MB, the zip and your data) |
| Browser | Chrome or Edge |
| Webcam | built-in or USB |
| Internet | for `pip install` and the one-time model download (~280 MB) |

## The project folders

The zip `smart-home-security-final.zip` contains one top folder, `smart-home-security`:

```
smart-home-security\
  README.md
  docs\               windows-setup.md (this guide), api.md, architecture.md
  backend\
    app\              the backend code (entry point app\main.py)
    scripts\          download_models.py
    tests\            backend tests
    requirements.txt  exact package versions
    .env.example      settings template (no secrets)
  frontend\
    dist\             the built web app, served by the backend (already built)
    src\  scripts\  tests\
```

Created by the steps below: `backend\.venv\` (Python packages), `backend\models\buffalo_l\` (face models),
`backend\.env` (your settings) and, on the first start, `backend\data\` (database `shs.db`, member photos,
unknown-person snapshots).

---

## A1. Check for Python 3.11

Open **Command Prompt** (Start, type `cmd`, Enter) and run:

```bat
py -0p
```

**Expected:** a line containing `-V:3.11` (for example `-V:3.11 *  C:\...\Python311\python.exe`).

If there is no 3.11 line, or `py` is not recognized: download **Python 3.11 (64-bit) Windows installer** from
https://www.python.org/downloads/windows/, run it, keep **"Use admin privileges when installing py.exe"** and
**"py launcher"** ticked, click **Install Now**, then open a **new** Command Prompt and run `py -0p` again.
You do not need to tick "Add python.exe to PATH"; this guide always uses `py -3.11`.

## B. Extract the final ZIP to D:

1. Copy `smart-home-security-final.zip` to `D:\`.
2. Right-click it, **Extract All…**, set the destination to `D:\` (exactly `D:\`, so Windows does not add another folder), **Extract**.

Then check:

```bat
dir /b D:\smart-home-security
dir /b D:\smart-home-security\backend
dir /b D:\smart-home-security\frontend\dist
```

**Expected:**
- first command: `backend`, `docs`, `frontend`, `README.md`
- second: `.env.example`, `app`, `requirements.txt`, `scripts`, `tests` (and `.gitignore`)
- third: `assets`, `fonts`, `index.html`, `models` (and the standalone HTML file)

If you see `D:\smart-home-security-final\smart-home-security\...` instead, Windows added a folder. Either move
the inner `smart-home-security` folder to `D:\`, or replace `D:\smart-home-security` in every command below with
the path that `dir` shows. Do not continue until these three commands show the expected lists.

## A2. Create the virtual environment (once)

```bat
cd /d D:\smart-home-security\backend
py -3.11 -m venv .venv
.venv\Scripts\activate
python --version
python -c "import struct; print(struct.calcsize('P') * 8, 'bit')"
```

**Expected:** the prompt now starts with `(.venv)`, then `Python 3.11.x` and `64 bit`.

In every new Command Prompt window later, you only need:

```bat
cd /d D:\smart-home-security\backend
.venv\Scripts\activate
```

## A3. Install the packages (once)

```bat
python -m pip install --no-cache-dir --upgrade pip
pip install --no-cache-dir -r requirements.txt
```

`--no-cache-dir` keeps pip from storing a copy of every download on C:. This installs, into `backend\.venv` on D::

| Package | Version | Used for |
|---|---|---|
| fastapi / starlette / pydantic | 0.115.12 / 0.46.2 / 1.10.21 | the API |
| uvicorn, websockets, python-multipart | 0.34.2, 15.0.1, 0.0.20 | web server, live camera socket, photo uploads |
| numpy | 1.26.4 | arrays for the face models |
| opencv-python-headless | 4.10.0.84 | image decoding, face alignment |
| onnxruntime | 1.20.1 | runs the two face models (CPU) |
| pytest, httpx | | tests |

**Expected:** the last line starts with `Successfully installed`.

## A4. Check OpenCV and ONNX Runtime

```bat
python -c "import cv2, numpy, onnxruntime as ort; print('cv2', cv2.__version__, '| numpy', numpy.__version__, '| onnxruntime', ort.__version__, ort.get_available_providers())"
```

**Expected:** `cv2 4.10.0 | numpy 1.26.4 | onnxruntime 1.20.1 ['CPUExecutionProvider']` (the list may contain more providers).

If it says `DLL load failed`: install **Microsoft Visual C++ Redistributable 2015–2022 (x64)** (`vc_redist.x64.exe`)
from https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist, open a new Command Prompt, activate
the venv again (A2, last box) and repeat this step.

## C. Download the ONNX face models (once)

```bat
python scripts\download_models.py
```

**Expected:**

```
downloading https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip ...
  100% (... MB)
  extracted det_10g.onnx (16.9 MB)
  extracted w600k_r50.onnx (174.4 MB)
done: D:\smart-home-security\backend\models\buffalo_l
```

(Sizes are from the InsightFace release; the download could not be run from the sandbox.) Check:

```bat
dir D:\smart-home-security\backend\models\buffalo_l
```

It must list exactly the two files `det_10g.onnx` and `w600k_r50.onnx`. The backend uses only these two; it does
not use the `insightface` pip package (that one needs C++ build tools on Windows).

If the download fails (proxy, antivirus): open the URL above in the browser, save `buffalo_l.zip`, then run
`python scripts\download_models.py --zip "%USERPROFILE%\Downloads\buffalo_l.zip"`.

## D1. Create your settings file (once)

```bat
copy .env.example .env
notepad .env
```

Leave the `TEXTBEE_*` lines empty for now (they are filled in from the Settings page in K), save and close. `SHS_ADMIN_TOKEN` can stay empty:
the browser on this laptop (`http://127.0.0.1:8000`) changes members, settings and HOLD decisions without a token.
Set one only if you will use a phone or another computer (section on phone access): run
`python -c "import secrets; print(secrets.token_urlsafe(32))"` and paste the value after `SHS_ADMIN_TOKEN=`
(no spaces, no quotes). Those devices ask for it; keep it private.

`backend\.env` is never shown by the app, never sent to the browser and is not in the zip.

## D2. Check the configuration

```bat
python scripts\check_config.py
```

**Expected** now: `INFO SHS_ADMIN_TOKEN: not set: changes work only from this laptop's browser` (or `OK ... set` if you
made one), `OK det_10g.onnx: found (16 MB)`,
`OK w600k_r50.onnx: found (174 MB)`, the rest `INFO` (not configured yet), and a last line like `0 ERROR, ...`.
It prints names and problems only, never your values. Run it again after every change to `.env`.

| Output | Fix |
|---|---|
| `ERROR SHS_ADMIN_TOKEN: not set, and SHS_LOOPBACK_TRUSTED=0` | Strict mode needs a token: D1, or remove `SHS_LOOPBACK_TRUSTED=0` |
| `WARN SHS_ADMIN_TOKEN: set but weak` | Use the printed 43-character value, not your own word |
| `ERROR det_10g.onnx: missing` | C |
| `backend/.env cannot be loaded: ...` | The message names the wrong line (for example `SHS_LIVENESS must be off or hold`) |

## E. Run the automated tests

```bat
python -m pytest -q tests
```

**Expected:** the last line is `234 passed, 1 skipped` with no `failed`. Compared with the development
sandbox (232 passed, 1 skipped, where the whole vision file is skipped), two more tests run here: `tests\test_vision_runtime.py` loads the real models and
checks a blank frame and a broken image. The one skipped test needs your own photos (I3).

Also run the vision tests on their own, so you can see they really ran:

```bat
python -m pytest -v tests\test_vision_runtime.py
```

**Expected:** `test_blank_frame_has_no_faces PASSED`, `test_garbage_is_rejected PASSED`,
`test_same_person_scores_higher_than_different_person SKIPPED`. If you see `1 skipped` for the whole file,
a package or a model is missing: repeat A4 and C.

## D3. Start the backend

```bat
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Expected** (your paths):

```
INFO:     Started server process [....]
INFO:     Waiting for application startup.
INFO:     [shs] database: D:\smart-home-security\backend\data\shs.db
INFO:     [shs] frontend: serving D:\smart-home-security\frontend\dist
INFO:     [shs] admin token: not set (changes only from this laptop; other devices are refused)
INFO:     [shs] allowed hosts: 127.0.0.1, localhost, ::1
INFO:     [shs] notifications: not configured
INFO:     [shs] loading face recognition models...
INFO:     [shs.intel] knowledge base: 6 documents, 42 chunks (hashed-tfidf-2048)
INFO:     [shs.intel] AI investigations: rule-based summaries only (not configured (...))
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     [shs.vision] face models loaded from D:\smart-home-security\backend\models\buffalo_l
INFO:     [shs] face recognition ready (models: D:\smart-home-security\backend\models\buffalo_l), 0 enrolled face(s)
```

(`python scripts\serve.py` starts the same backend with the host, port and HTTPS settings from `.env`; use it
once you set up HTTPS, see "Later: phone or tablet".)

The **database is created automatically** on this first start (`backend\data\shs.db`); there is no separate
initialisation step. The last two lines appear a few seconds later, when the models have loaded. If you see
`face recognition unavailable: ...` instead, send me that line.

Keep this window open. Ctrl+C stops the backend (or double-click `stop-windows.bat` in the project folder, which
stops only this app's server). To start it again later: new Command Prompt, the two lines
from A2, then this command.

## F. Open the application

In Chrome or Edge open **http://127.0.0.1:8000** (type it; do not open an `.html` file from disk, which
cannot connect to the backend).

**Expected:**
- the header says **System Online** (green dot);
- the Dashboard shows `0` total events and "No activity in 24 h";
- **Settings → Camera** shows **Recognition ready · 0 enrolled faces**;
- **Settings → Notifications** says *Notification service needs to be connected.* (correct until K).

The frontend needs no separate start: the backend serves `frontend\dist`. (Rebuilding it is only needed if you
change the frontend code; that needs Bun and `bun install`, `bun run build` in `frontend\`.)

## G. Test the laptop webcam

1. Open **Live Monitoring** and press **Start**. Allow the camera when the browser asks.
2. **Expected:** your camera picture, and the status cards say the camera is working and recognition is connected.
   There is no red "Test double" banner (that only appears with the test server).
3. Look into the camera. With nobody enrolled you are an unknown person: **Expected** a box, then red
   **Unknown Person**, and an **Access Denied** entry in the activity list and in **Security Events**, with a snapshot.

If the picture is black or "in use by another application", close Zoom/Teams/Camera and press Start again.
To choose a different webcam: **Settings → Camera → Camera device**, then Stop/Start on Live Monitoring.

## H. Enrol a family member

1. **Access Management → Add Member**: your name, relationship, then **Capture Photo** (look straight at the
   camera, good light, only your face) or **Upload Photo**.
2. **Register Member**. On this laptop no token is asked for.
3. **Expected:** the card shows **Enrolled**. If it says the photo was not enrolled, the reason is shown
   (for example no face, two faces, too blurry); try again with a clearer photo.

**Recommended: Scan Face (5 angles).** In step 1 click **Scan Face (5 angles)** instead. Sit about an arm's length
from the camera in good light and follow the text and arrow on the camera view: look straight, turn left, turn right,
tilt up, tilt down, slowly. Each step turns green by itself. Then **Register Member**.
**Expected:** the message says *enrolled from 5 angles (front, left, right, up, down)*. If one step does not turn
green within about 15 seconds, the dialog shows tips; **Start over** restarts the scan. Please note how easily each
angle is reached on your camera: the angle limits were set on a simulated head and may need tuning.

## I1. Test recognition: ALLOW, DENY, HOLD

1. **Live Monitoring → Start**, look at the camera.
2. **Expected:** a green box with your name, **Access Granted**, the virtual door **Unlocked**, then **Locked**
   again after the relock time (Settings → Access Control, default 5 s).
3. Ask someone who is not enrolled (or show a photo of another person on a phone) to look at the camera.
   **Expected:** red **Unknown Person**, **Access Denied**.
4. Turn your face partly away or cover part of it. **Expected:** sometimes yellow **Recognition Uncertain** →
   **Access On Hold**. Approve or deny it in **Security Events** (needs Manual Override on).

Send me the similarity numbers shown for you and for the other person (Security Events → click the entry).
We use them to check the thresholds (0.50 recognized / 0.35 unknown) for your camera.

## I2. Test the Face Recognition switch

1. **Settings → Access Control → Face Recognition** off.
2. Look at the camera. **Expected:** you are recognized, but the result is **Access On Hold** ("face recognition
   access is turned off"), and the door stays locked.
3. Turn the switch back on.

## I3. Optional: measure recognition with your own photos

Put three photos in `D:\smart-home-security\backend\tests\faces\` (this folder is never shared):
`person_a_1.jpg` and `person_a_2.jpg` (two different photos of you), `person_b_1.jpg` (someone else). Then:

```bat
python -m pytest -s tests\test_vision_runtime.py
```

**Expected:** `3 passed` and a line `same-person similarity 0.xx, different-person 0.xx`. Send me that line.

## J. Virtual door and automatic relocking

1. **Settings → Access Control**: Automatic Relock on, 5 s.
2. Live Monitoring → Start, look at the camera as the enrolled member.
   **Expected:** Access Granted; the door line says **Door unlocked (virtual)**, and after 5 s **Door locked (virtual)**.
   Security Events shows `Access Granted`, then `Door Unlocked`, then `Door Locked` ("auto-relock").
3. An unknown face: Access Denied, the door stays **locked** (no `Door Unlocked` event). Same for a HOLD.
4. Settings → Automatic Relock off, recognise yourself: the door stays unlocked; **Lock now** locks it. Turn relock on again.
5. Stop the backend (Ctrl+C) while the page is open: the header says **Backend Offline**; restart it (D3): the door
   is **locked** after every start.

| Problem | Cause / fix |
|---|---|
| Door never unlocks for you | You get HOLD, not ALLOW: see I1 similarity numbers, Face Recognition switch (I2), liveness (P) must be off |
| Door unlocks for an unknown face | Stop and send me the Security Events entry: this must never happen |

## K. Connect WhatsApp (main alerts) and the SMS backup (TextBee)

Alerts go out by **WhatsApp from your own WhatsApp account**, linked to the laptop like WhatsApp Web. When WhatsApp
cannot send an alert (switched off, not linked, not connected right now, or it failed), the alert goes as an **SMS
through TextBee**: an Android phone with the TextBee app sends it from its own SIM. You get one message per alert, not
two. No Facebook / Meta account, no MSG91 and no email. Both are optional: without them every alert is still recorded
in Security Events.

**Important:** the WhatsApp link is unofficial (the open-source whatsapp-web.js runs WhatsApp Web in a hidden Chrome).
WhatsApp does not support it and may log the laptop out or restrict a number that sends automated messages. Use a
**second WhatsApp number** as the sender if you can: a message you send to your own number does not ring your phone.
The alerts go **to** the phone number in Settings → Notifications.

### K1. Install Node.js and cloudflared (once)

In a Command Prompt:
```
winget install OpenJS.NodeJS.LTS
winget install --id Cloudflare.cloudflared
```
Close the window and open a new one. `node --version` must print v18 or newer. **start-windows.bat** then installs the
WhatsApp bridge packages (`npm install` in `backend\whatsapp_bridge`, a few minutes, once).

### K2. backend\.env

```
SHS_ADMIN_TOKEN=<a long random value>        python -c "import secrets; print(secrets.token_urlsafe(32))"
SHS_TUNNEL=quick
```
The admin token is needed: each approval link asks for it. `SHS_TUNNEL=quick` starts a Cloudflare quick tunnel (no
account); its `https://<words>.trycloudflare.com` address **changes on every start**, so links sent before a restart
stop working. Do not change the `TEXTBEE_*` lines by hand: Settings writes them (K4).

### K3. Link WhatsApp with the QR code

1. **Settings → Notifications:** your name and phone number (`+91 98123 45678`, the phone that **receives** the
   alerts), **WhatsApp (main)** on, **SMS backup (TextBee)** on, **Save**.
2. **More settings → WhatsApp and SMS → Connect (show QR code).** After 10–30 s a QR code appears.
3. On the phone that **sends** the alerts: WhatsApp → Settings (iPhone) or ⋮ (Android) → **Linked devices** →
   **Link a device**, and scan the code. **Expected:** *Connected as •••• NNNN*.
4. **Send WhatsApp test.** **Expected:** *accepted by WhatsApp Web … not confirmed as delivered yet*, and the message
   on the receiving phone.

### K4. SMS backup with TextBee (your Android phone)

1. On a computer, open https://textbee.dev, create an account and **verify your email address** (TextBee refuses SMS
   until then).
2. On the Android phone whose SIM will send the SMS: install the **TextBee** app (the APK from TextBee's download
   page), open it and connect it to your account: tap **Sign in with textbee** and approve the code in your browser (or
   scan the QR code shown in the dashboard). Grant the SMS permissions. Keep the phone on mobile data or Wi-Fi, and allow
   the app to run in the background (Android Settings → Apps → TextBee → Battery → Unrestricted). The phone then appears
   under **Devices** in the TextBee dashboard, with its device ID.
3. TextBee dashboard → **API keys** → create a key and copy it. Optional: copy the phone's **device ID** from Devices
   (needed only when several phones are registered).
4. In the app: **More settings → WhatsApp and SMS → SMS backup (TextBee)**: paste the API key (and the device ID), **Save SMS
   service**. The fields are empty again afterwards; the values are only in `backend\.env`.
5. **Check TextBee.** **Expected:** *Device: OK: Connected: <phone model>*. Nothing is sent by this check.
6. **Send SMS test** (only after you agree to receive one). **Expected:** *accepted by TextBee … not confirmed as
   delivered yet*, then the SMS on the receiving phone. The message history shows *Sent* / *Delivered* only when TextBee
   reports it. Normal SMS charges of the Android phone's SIM apply; TextBee's free plan has a monthly message limit.

## L. Test a real visitor: photo, Approve, Reject, expiry

1. Live Monitoring, someone who is not registered looks at the camera. **Expected on the receiving phone:** one
   WhatsApp message with the photo and the text *SMART HOME SECURITY ALERT … Visitor: Unknown … Status: Waiting for
   administrator approval* with **APPROVE ACCESS** and **REJECT ACCESS** links. No SMS while WhatsApp works.
2. Tap **APPROVE ACCESS**. The page asks for the admin token (once per browser tab), shows the photo and the details,
   and asks *Open the door for this visitor?* → **Yes, approve**. **Expected:** *Approved: the door was unlocked*.
3. A new visitor, tap **REJECT ACCESS** → **Yes, reject**. **Expected:** *Rejected: the door stayed closed*.
4. A new visitor, wait more than 2 minutes, then tap a link. **Expected:** *This link has expired*, door closed.
5. Tap the link from step 2 again. **Expected:** it shows what happened, without buttons (a link works once).

| Settings shows | Meaning / fix |
|---|---|
| `Node.js is not installed` / `bridge packages are not installed` | K1, then `npm install` in `backend\whatsapp_bridge` |
| `WhatsApp Web did not start: …` | Set `SHS_WHATSAPP_CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe` |
| `WhatsApp disconnected this device` | Disconnect, then Connect and scan a new QR code |
| `TextBee rejected the API key` | Create a new key in the TextBee dashboard and save it again |
| `TextBee device not available` / `No TextBee device is available` | Open the TextBee app on the Android phone: signed in, enabled, online; or clear the device ID |
| `verify the email address of your TextBee account` | Verify your TextBee email address |
| `too many requests` / `SMS limit is reached` | TextBee's rate or plan limit; the alert is retried later |
| SMS stays *Submitted* | The Android phone is offline or the TextBee app is not allowed to run in the background |

## M. Test WhatsApp → SMS backup and working without internet

1. **Disconnect** WhatsApp, trigger an unknown visitor. **Expected:** one SMS (with one approval link) instead of the
   WhatsApp message; the history shows WhatsApp *Not sent: already sent by SMS* or *not configured*. Connect WhatsApp again.
2. Turn the laptop's Wi-Fi off. Let a registered person and an unknown visitor come to the camera. **Expected:** the
   registered person gets DOOR OPEN as usual; the visitor gets DOOR CLOSED – WAITING FOR APPROVAL and *WAITING FOR ADMIN
   APPROVAL VIA WHATSAPP*. There is no Approve button on the laptop, so the request expires after 2 minutes and the door
   stays closed. Settings shows the alert(s) as *Pending … retrying automatically*.
3. Turn Wi-Fi on again. **Expected:** within about 15 minutes (usually sooner) **one** message about the visitor. If the
   request was already answered or expired, it only says what happened and has **no** approval link.
4. Restart the backend while an alert is pending. **Expected:** it is still sent once afterwards.

## M2. Recognition in low light

Test with an enrolled person, one condition at a time: normal light, reduced light, dim light, lights off (only
ambient light), and infrared only if your camera has it. For each one note what Live Monitoring shows: the face box label,
the similarity (in Recent Camera Activity / Security Events), the door, and *Camera Status → Exposure*. Then repeat
with a person who is not enrolled: they must never be shown as a member.

* Faces with a brightness of about 22–35/255 now get a low-light correction before recognition (thresholds unchanged).
* Darker faces show **LOW LIGHT – FACE NOT CLEARLY VISIBLE**: nothing is decided until a usable frame arrives.
* *Exposure: Auto* means the app switched the camera's automatic exposure on; *Not reported* means the browser cannot
  control this camera. Most laptop webcams have no infrared light: in a really dark room add a small light at the door.
* Faces are never registered from a dark frame: register in normal light.

## N. Configure the AI provider (optional)

Without this, Security Events still shows every finding and a rule-based summary.

**Ollama (offline, on the laptop):** install from https://ollama.com, then in a new Command Prompt:
`ollama pull llama3.1:8b` and, for neural search, `ollama pull nomic-embed-text`. In `.env`:
```
SHS_LLM_BASE_URL=http://127.0.0.1:11434/v1
SHS_LLM_MODEL=llama3.1:8b
SHS_EMBED_MODEL=nomic-embed-text
```
**Cloud:** `SHS_LLM_BASE_URL=https://api.openai.com/v1`, `SHS_LLM_MODEL=gpt-4o-mini`, `SHS_LLM_API_KEY=sk-...`
(only event text is sent; names become `Member-1` labels). Then `python scripts\check_config.py` (all `AI` lines OK)
and restart. **Expected** in the log: `AI investigations: llama3.1:8b via 127.0.0.1` and
`knowledge base: ... (hashed-tfidf-2048 + nomic-embed-text)`.

## O. Test the AI provider from Settings

1. Settings → System & Appearance → **AI model → Test**. **Expected:** "answered in N ms" (and "embeddings OK (768 dims)").
2. Security Events → View Details → **Re-run** on a finding. **Expected:** status "Explained by llama3.1:8b via 127.0.0.1",
   a summary that cites real `#event` numbers, and knowledge sources.
3. Open `http://127.0.0.1:8000/api/intel/kb/eval` and send me `hit_at_1`, `hit_at_3`, `mrr` (word-based index alone: 0.733 / 1.0 / 0.867).

| Result | Fix |
|---|---|
| `model "..." not found, try pulling it first` | `ollama pull <model>` |
| `cannot reach the provider` | Ollama not running (start the Ollama app) |
| `HTTP 401` | Wrong API key |
| `no answer within 25 s` | Model too slow on CPU: a smaller model, or `SHS_LLM_TIMEOUT_S=60` |

## P. Liveness with a printed photo and a phone screen

Off by default. It can only change an ALLOW into HOLD. It does not stop a video of the member turning their head,
a mask or a bent photo.

1. Print a clear photo of an enrolled member; have the same face on a phone.
2. `python scripts\liveness_probe.py` (backend may be stopped; close Live Monitoring so the camera is free) and follow
   the four prompts. **Expected:** four lines with scores and either `Separated. Suggested SHS_LIVENESS_MIN_RANGE=...`
   or `NOT separated`.
3. Only if separated: in `.env` set `SHS_LIVENESS=hold` and the suggested value, restart.
4. Live Monitoring: **Expected** you (turning your head a little) get ALLOW after about 3 s; standing perfectly still,
   the photo and the phone get **HOLD** "liveness not confirmed". Send me the probe output and these results.
   If any photo or screen gets ALLOW, set `SHS_LIVENESS=off` again and tell me.

## Q. HTTPS and a phone on the same Wi-Fi

1. `ipconfig` → "Wireless LAN adapter Wi-Fi" → **IPv4 Address**, e.g. `192.168.1.20`.
2. `python scripts\make_cert.py 192.168.1.20`. **Expected:** `valid for: localhost, 127.0.0.1, 192.168.1.20`.
3. In `.env`:
   ```
   SHS_BIND_HOST=0.0.0.0
   SHS_SSL_CERTFILE=certs/shs-cert.pem
   SHS_SSL_KEYFILE=certs/shs-key.pem
   SHS_ALLOWED_HOSTS=127.0.0.1,localhost,192.168.1.20
   SHS_ALLOWED_ORIGINS=https://127.0.0.1:8000,https://localhost:8000,https://192.168.1.20:8000
   ```
   `python scripts\check_config.py`: the `HTTPS` and `Network` lines must be OK.
4. Start with `python scripts\serve.py`. **Expected:** `Smart Home Security on https://0.0.0.0:8000`. Allow Python
   in the Windows Firewall prompt for **Private networks**.
5. On the laptop open `https://localhost:8000` (accept the certificate warning once). Webcam use needs this or
   `http://127.0.0.1:8000`.
6. On the phone (same Wi-Fi) open `https://192.168.1.20:8000`, accept the warning ("Advanced → Proceed").
   **Expected:** the token dialog; after the token, the Dashboard with the same numbers as on the laptop, live
   updates when something happens at the camera, snapshots in Security Events.
7. Settings → Network on the phone: **HTTPS**, "LAN access on: 192.168.1.20".

| Problem | Fix |
|---|---|
| Phone: "site can't be reached" | Firewall: Windows Security → Firewall → Allow an app → Python (Private); laptop and phone on the same Wi-Fi (not guest) |
| `Invalid host header` | The address is missing from `SHS_ALLOWED_HOSTS` |
| Page loads but never updates / changes fail | The address is missing from `SHS_ALLOWED_ORIGINS` (must be `https://<IP>:8000` exactly) |
| Address changed after a router restart | Repeat 1–3, or reserve the address in the router |

## Starting over without losing anything

To start with an empty database, stop the backend and **rename** `backend\data` (for example to `data-old`).
The next start creates a new empty database. Nothing needs to be deleted.

## Common errors

| Message | Cause | Fix |
|---|---|---|
| `'py' is not recognized` | Python launcher not installed | A1: install Python 3.11 with "py launcher" ticked |
| `No suitable Python runtime found` | 3.11 not installed | A1 |
| `.venv\Scripts\activate` is not recognized | Wrong folder or A2 not done | `cd /d D:\smart-home-security\backend`, then A2 |
| `Could not find a version that satisfies the requirement onnxruntime==1.20.1` | 32-bit Python or not 3.11 | A2 must print `Python 3.11` and `64 bit` |
| `DLL load failed while importing onnxruntime_pybind11_state` or `cv2` | Visual C++ Redistributable missing | A4 fix |
| Both `opencv-python` and `opencv-python-headless` in `pip list` | Another package pulled in OpenCV | `pip uninstall opencv-python` |
| `SSL: CERTIFICATE_VERIFY_FAILED` / `URLError` in C | Proxy or antivirus | C, browser download with `--zip` |
| `face models could not be loaded: model file missing` | C not done or wrong folder | C, then check `dir` there |
| `ModuleNotFoundError: No module named 'app'` | Started from the wrong folder | Run from `D:\smart-home-security\backend` |
| `[Errno 10048] ... only one usage of each socket address` | Port 8000 in use (often a backend window that is still open) | Close the other backend window, or start with `--port 8001` and open `http://127.0.0.1:8001` (no other setting needed) |
| `Invalid host header` in the browser | Opened by IP address or a different name | Use `http://127.0.0.1:8000` or `http://localhost:8000` |
| Header says **Backend Offline** | Backend window closed or crashed | Look at the backend window; start it again (D3). Settings shows the address it tried; hover over the status for details |
| **Backend Offline** although the backend window runs | Page not opened from the backend: a double-clicked `index.html` (`file:///`), or the `frontend` files served by another program (for example VS Code Live Server on port 5500) | Open the address the backend prints, `http://127.0.0.1:8000` |
| Header says **System Online · live updates off** | The `websockets` package is missing (the backend window shows `no WebSocket support`, and `check_config.py` an ERROR) | `pip install -r requirements.txt`, then restart the backend |
| **Admin token required** on this laptop | Page not opened as `http://127.0.0.1:8000` (for example a `file:///` page or another port), or `SHS_LOOPBACK_TRUSTED=0` in `.env` | Open `http://127.0.0.1:8000`; remove `SHS_LOOPBACK_TRUSTED=0` |
| **Admin token required** on a phone | Expected: other devices need it | Copy `SHS_ADMIN_TOKEN` from `backend\.env` exactly |
| "too many wrong admin tokens" | 10 wrong tokens in 5 minutes | Wait 5 minutes, then use the right token |
| Camera "permission was denied" | Browser blocked the camera | Camera icon in the address bar → Allow → Start |
| Live Monitoring says "This file was opened from disk" | `.html` opened directly | Open http://127.0.0.1:8000 |
