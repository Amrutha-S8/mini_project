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
| K, L, M | SMS (MSG91) and email set-up, delivery, fallback | MSG91 account with a DLT-approved template, an email account, your phone |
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

Leave the `MSG91_*` and `SMTP_*` lines empty for now (they are filled in from the Settings page in K), save and close. `SHS_ADMIN_TOKEN` can stay empty:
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

## K. Connect SMS (MSG91) and email

Alerts go out as SMS through MSG91 and/or as email through any SMTP mail server. Both are optional; without them
every alert is still recorded in Security Events and the Settings page says *Notification service needs to be connected.*

What you need (the values are typed into the app once and saved only in `backend\.env`):

| Value | Where to get it |
|---|---|
| MSG91 auth key | Your MSG91 account, in its Authkey / API keys section |
| MSG91 alert template ID | A Flow / SMS template in MSG91, **DLT-approved** for India, whose text uses the variables `##name##`, `##alert##` and `##time##`, e.g. `Hi ##name##, Smart Home Security: ##alert## at ##time##`. Each variable carries at most 30 characters (a DLT limit), so the SMS is short; the email carries the full text |
| Visitor code template ID (optional) | A second DLT-approved template with `##otp##`, for the one-time codes sent to visitors. Without it the alert template is used with "Visitor code 123456" in `##alert##` |
| Sender ID (optional) | Your approved 6-letter DLT sender (header), if the template does not already fix it |
| SMTP server, port, user, password, sender email | From your mail provider. Gmail: `smtp.gmail.com`, port 587 (STARTTLS), your Gmail address, an **App password** (Google account → Security → 2-Step Verification → App passwords; your normal password does not work), sender = the same address |

1. **Settings → Notifications:** type your name, phone (`+91 98123 45678`) and email, choose **SMS**, **Email** or
   **SMS + Email**, then **Save & Connect**.
2. Click **Connect Service** (or open **Advanced Settings → Notification service**). Fill in the MSG91 and SMTP
   values, then **Save service**. **Expected:** *SMS (MSG91): Saved, not tested yet · Email: Saved, not tested yet*,
   and the auth key / password boxes are empty again (they are never shown back).
3. **Check email server** logs in to the mail server without sending anything. **Expected:** *Email server OK*.
4. `python scripts\check_config.py` prints `OK` for the MSG91 and SMTP lines (names only, never values).

Optional, delivery reports from MSG91: without them an SMS stays *Submitted* (MSG91 accepted it) and is never
shown as *Delivered*. MSG91 can only report to an https address that reaches the laptop from the internet, e.g. a
Cloudflare tunnel (`cloudflared tunnel --url http://127.0.0.1:8000` prints `https://<name>.trycloudflare.com`). Put
it in `SHS_PUBLIC_BASE_URL` in `backend\.env`, add its host name to `SHS_ALLOWED_HOSTS`, restart, and save the MSG91
values again if they were saved before. **Advanced Settings → Notification service** then shows the webhook URL
(`.../api/notifications/msg91-dlr/<long secret>`); add it as the delivery-report webhook in your MSG91 account. MSG91
does not sign its webhooks, so the long secret in the URL is what keeps other people out: do not share it.
Email has no delivery reports: an email accepted by the mail server stays *Submitted*.

## L. Test real SMS and email

1. **Settings → Notifications → Send Test Message.** One message per chosen method.
2. **Expected** on the phone / in the mailbox within a minute: "this is a test message from Smart Home Security".
   **Expected** toasts: *Test SMS submitted to MSG91* and/or *Test Email submitted to the mail server*.
3. **Advanced Settings → Notification service** history: *Submitted*, and for SMS *Delivered* once MSG91 sends the
   delivery report (only with the webhook from K).
4. Real alert: look at the camera with nobody enrolled. **Expected:** one alert "Unknown face denied" (not two; the repeat
   limit is 2 minutes). The text comes from AccessEngine's DENY decision.

| Settings shows | Meaning / fix |
|---|---|
| `MSG91 rejected the auth key` | Wrong or disabled auth key; if MSG91 has IP security on, allow your internet IP |
| `the MSG91 template ID is wrong or the template is not approved (DLT)` | Check the template ID and its DLT approval |
| `the phone number was refused` | Use the country code: `+91 98123 45678` |
| `the MSG91 account has no SMS balance` | Add balance in MSG91 |
| `the mail server rejected the SMTP user name or password` | For Gmail use an App password, not your normal password |
| `the mail server could not be reached` | Wrong server / port, or no internet |
| `Pending ...: retrying automatically` | An alert could not reach the provider (no internet); it retries after 30 s, 2 min, 5 min. Test messages are not retried |

## M. Test the method choice and the fallback

1. Choose **SMS + Email**, Save & Connect, Send Test Message. **Expected:** one SMS **and** one email.
2. Choose **SMS** only. Make SMS fail on purpose: Advanced Settings → type a wrong MSG91 auth key → Save service.
   Trigger a real alert (unknown face). **Expected:** the SMS shows *Failed (MSG91 rejected the auth key)*, then the
   same alert is sent **once** by email (Security Events shows "sending it by Email instead"). Test messages never
   fall back.
3. Put the correct auth key back and Save service.
4. Retry: turn Wi-Fi off, trigger an alert (history shows *Pending ... retrying*), turn Wi-Fi on within 30 s.
   **Expected:** exactly one message about 30 s later. Restarting the backend in between does not lose it and
   does not send it twice.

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
