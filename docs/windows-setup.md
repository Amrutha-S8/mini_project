# Windows setup guide (Command Prompt, Python 3.11, D: drive)

This guide installs and starts the complete system on a Windows 10/11 laptop: the FastAPI backend with SQLite,
OpenCV and the InsightFace `buffalo_l` models through ONNX Runtime, and the frontend, which the backend serves.

**Status:** these commands match the project as delivered, but the full vision stack (OpenCV, ONNX Runtime, the
real models and a real webcam) has **not run yet**: the development sandbox could not install those packages.
Your laptop run is that test. Do the steps one at a time and send me the output of any step that does not
match "Expected".

Everything goes on the **D: drive** (project, virtual environment, packages, models, database). Nothing is
deleted and no system setting is changed. Only the Python installer (step 1, if needed) and the Visual C++
Redistributable (only if step 5 reports a DLL error) install anything outside D:.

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

## Step 1. Check for Python 3.11

Open **Command Prompt** (Start, type `cmd`, Enter) and run:

```bat
py -0p
```

**Expected:** a line containing `-V:3.11` (for example `-V:3.11 *  C:\...\Python311\python.exe`).

If there is no 3.11 line, or `py` is not recognized: download **Python 3.11 (64-bit) Windows installer** from
https://www.python.org/downloads/windows/, run it, keep **"Use admin privileges when installing py.exe"** and
**"py launcher"** ticked, click **Install Now**, then open a **new** Command Prompt and run `py -0p` again.
You do not need to tick "Add python.exe to PATH"; this guide always uses `py -3.11`.

## Step 2. Extract the project to D:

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

## Step 3. Create the virtual environment (once)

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

## Step 4. Install the packages (once)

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

## Step 5. Check OpenCV and ONNX Runtime

```bat
python -c "import cv2, numpy, onnxruntime as ort; print('cv2', cv2.__version__, '| numpy', numpy.__version__, '| onnxruntime', ort.__version__, ort.get_available_providers())"
```

**Expected:** `cv2 4.10.0 | numpy 1.26.4 | onnxruntime 1.20.1 ['CPUExecutionProvider']` (the list may contain more providers).

If it says `DLL load failed`: install **Microsoft Visual C++ Redistributable 2015–2022 (x64)** (`vc_redist.x64.exe`)
from https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist, open a new Command Prompt, activate
the venv again (step 3, last box) and repeat this step.

## Step 6. Download the face models (once)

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

## Step 7. Create your settings file (once)

```bat
copy .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(32))"
notepad .env
```

In Notepad, paste the printed value after `SHS_ADMIN_TOKEN=` (no spaces, no quotes), leave the `TWILIO_*` and
`HOMEOWNER_PHONE` lines empty for now, save and close. Keep the token private: it is the password for every change
(members, settings, manual override). The browser asks for it the first time you change something.

`backend\.env` is never shown by the app, never sent to the browser and is not in the zip.

## Step 8. Run the backend tests

```bat
python -m pytest -q tests
```

**Expected:** the last line is `207 passed, 1 skipped` with no `failed`. Compared with the development
sandbox (205 passed, 1 skipped, where the whole vision file is skipped), two more tests run here: `tests\test_vision_runtime.py` loads the real models and
checks a blank frame and a broken image. The one skipped test needs your own photos (step 15).

Also run the vision tests on their own, so you can see they really ran:

```bat
python -m pytest -v tests\test_vision_runtime.py
```

**Expected:** `test_blank_frame_has_no_faces PASSED`, `test_garbage_is_rejected PASSED`,
`test_same_person_scores_higher_than_different_person SKIPPED`. If you see `1 skipped` for the whole file,
a package or a model is missing: repeat steps 5 and 6.

## Step 9. Start the backend

```bat
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Expected** (your paths):

```
INFO:     Started server process [....]
INFO:     Waiting for application startup.
INFO:     [shs] database: D:\smart-home-security\backend\data\shs.db
INFO:     [shs] frontend: serving D:\smart-home-security\frontend\dist
INFO:     [shs] admin token: set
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

Keep this window open. Ctrl+C stops the backend. To start it again later: new Command Prompt, the two lines
from step 3, then this command.

## Step 10. Open the app

In Chrome or Edge open **http://127.0.0.1:8000** (type it; do not open an `.html` file from disk, which
cannot connect to the backend).

**Expected:**
- the header says **System Online** (green dot);
- the Dashboard shows `0` total events and "No activity in 24 h";
- **Settings → Camera** shows **Recognition ready · 0 enrolled faces**;
- **Settings → WhatsApp / SMS** shows **Not set** (correct until you add Twilio).

The frontend needs no separate start: the backend serves `frontend\dist`. (Rebuilding it is only needed if you
change the frontend code; that needs Bun and `bun install`, `bun run build` in `frontend\`.)

## Step 11. Test the webcam

1. Open **Live Monitoring** and press **Start**. Allow the camera when the browser asks.
2. **Expected:** your camera picture, and the status cards say the camera is working and recognition is connected.
   There is no red "Test double" banner (that only appears with the test server).
3. Look into the camera. With nobody enrolled you are an unknown person: **Expected** a box, then red
   **Unknown Person**, and an **Access Denied** entry in the activity list and in **Security Events**, with a snapshot.

If the picture is black or "in use by another application", close Zoom/Teams/Camera and press Start again.
To choose a different webcam: **Settings → Camera → Camera device**, then Stop/Start on Live Monitoring.

## Step 12. Enrol yourself

1. **Access Management → Add Member**: your name, relationship, then **Capture Photo** (look straight at the
   camera, good light, only your face) or **Upload Photo**.
2. **Register Member**. Enter the admin token from step 7 when asked.
3. **Expected:** the card shows **Enrolled**. If it says the photo was not enrolled, the reason is shown
   (for example no face, two faces, too blurry); try again with a clearer photo.

## Step 13. Test recognition

1. **Live Monitoring → Start**, look at the camera.
2. **Expected:** a green box with your name, **Access Granted**, the virtual door **Unlocked**, then **Locked**
   again after the relock time (Settings → Access Control, default 5 s).
3. Ask someone who is not enrolled (or show a photo of another person on a phone) to look at the camera.
   **Expected:** red **Unknown Person**, **Access Denied**.
4. Turn your face partly away or cover part of it. **Expected:** sometimes yellow **Recognition Uncertain** →
   **Access On Hold**. Approve or deny it in **Security Events** (needs Manual Override on).

Send me the similarity numbers shown for you and for the other person (Security Events → click the entry).
We use them to check the thresholds (0.50 recognized / 0.35 unknown) for your camera.

## Step 14. Test the Face Recognition switch

1. **Settings → Access Control → Face Recognition** off (admin token).
2. Look at the camera. **Expected:** you are recognized, but the result is **Access On Hold** ("face recognition
   access is turned off"), and the door stays locked.
3. Turn the switch back on.

## Step 15. Optional: measure recognition with your own photos

Put three photos in `D:\smart-home-security\backend\tests\faces\` (this folder is never shared):
`person_a_1.jpg` and `person_a_2.jpg` (two different photos of you), `person_b_1.jpg` (someone else). Then:

```bat
python -m pytest -s tests\test_vision_runtime.py
```

**Expected:** `3 passed` and a line `same-person similarity 0.xx, different-person 0.xx`. Send me that line.

## Later: WhatsApp / SMS

When you have a Twilio account, fill `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` and/or
`TWILIO_SMS_FROM`, and `HOMEOWNER_PHONE` in `backend\.env`, restart the backend (Ctrl+C, step 9), then
**Settings → WhatsApp / SMS → Send test**. The app reports what Twilio confirms: *Queued at Twilio* first, then
*Delivered* (confirmed), *Sent, delivery not confirmed*, or *Failed* with Twilio's error code. If WhatsApp fails,
SMS is tried. A Twilio WhatsApp sandbox only delivers to numbers that joined it.

WhatsApp rule that matters for alerts: Twilio delivers free text only within 24 hours after the homeowner's phone last
messaged your WhatsApp sender. Outside that window it reports **undelivered (error 63016)** and the app falls back to
SMS. For reliable WhatsApp alerts, create a template in Twilio's Content Template Builder with `{{1}}` in its body,
get it approved, and set `TWILIO_WHATSAPP_CONTENT_SID=HX...` in `.env`. With the sandbox, send the join code again
from the phone before testing.

Test checklist (send me the results; nothing here can be checked without your account and phone):
1. Settings → **Send test**: the phone receives the WhatsApp message; Settings shows *Delivered*.
2. Remove `TWILIO_WHATSAPP_FROM` (or use a number that has not joined the sandbox), restart, Send test: SMS arrives,
   Security Events shows the WhatsApp failure and the SMS delivery.
3. Look at the camera with nobody enrolled: one "unknown person" alert arrives, not two (repeat limit).
4. Turn Wi-Fi off, Send test, turn it on within 30 s: one message arrives after the automatic retry.

## Later: liveness check (photo / screen spoofing)

Off by default. Turn it on only after this test shows it works on your camera.

1. Print a clear photo of an enrolled member, and have the same face ready on a phone.
2. `python scripts\liveness_probe.py` and follow the four prompts (turn head, keep still, photo, phone).
3. It prints the scores and either "Separated. Suggested SHS_LIVENESS_MIN_RANGE=…" or "NOT separated".
4. Only if separated: in `backend\.env` set `SHS_LIVENESS=hold` and the suggested `SHS_LIVENESS_MIN_RANGE`, restart.
5. Check in Live Monitoring: the member turning their head gets ALLOW; standing still, the photo and the phone get
   HOLD with "liveness not confirmed". Send me the probe output and these four results.

It cannot stop a video of the member turning their head, a 3D mask, or a curved photo. Keep the door virtual.

## Later: phone or tablet on the home network (HTTPS)

1. Find the laptop's address: `ipconfig` → "IPv4 Address", e.g. `192.168.1.20`.
2. Make a certificate: `python scripts\make_cert.py 192.168.1.20` (writes `backend\certs\`; keep `shs-key.pem` private).
3. In `backend\.env` add:
   ```
   SHS_BIND_HOST=0.0.0.0
   SHS_SSL_CERTFILE=certs/shs-cert.pem
   SHS_SSL_KEYFILE=certs/shs-key.pem
   SHS_ALLOWED_HOSTS=127.0.0.1,localhost,192.168.1.20
   SHS_ALLOWED_ORIGINS=https://127.0.0.1:8000,https://localhost:8000,https://192.168.1.20:8000
   ```
4. Start with `python scripts\serve.py` (instead of the uvicorn command). It prints `https://0.0.0.0:8000`.
5. Allow it through Windows Firewall when asked (Private networks only).
6. On the phone open `https://192.168.1.20:8000`. The browser warns about the self-signed certificate; accept it for
   this site (or install `certs\shs-cert.pem` as a trusted certificate). For no warning, use mkcert instead:
   `mkcert -install` then `mkcert 192.168.1.20 localhost 127.0.0.1` and point the two `.env` lines at its files.
7. The phone asks for the admin token on the first page that needs it. Every request from the phone needs it.
8. Check Settings → System & Appearance → Network: it should say **HTTPS** and "LAN access on: 192.168.1.20".

The phone cannot use its own camera for recognition here: the laptop's Live Monitoring tab runs the webcam. To watch
the entrance camera from the phone, an app or the 3D scene asks `POST /api/camera/stream-ticket` (admin token) and
shows the returned MJPEG URL in an `<img>`. The ticket is valid for 60 seconds; a stream lasts at most 10 minutes.

## Later: AI explanations (optional)

Without this, Security Events still shows every finding and a rule-based summary for each one.

1. Easiest offline option: install Ollama from https://ollama.com, then in a new terminal run `ollama pull llama3.1:8b`.
2. In `backend\.env` set `SHS_LLM_BASE_URL=http://127.0.0.1:11434/v1` and `SHS_LLM_MODEL=llama3.1:8b`, then restart the backend.
3. The start-up log should say `AI investigations: llama3.1:8b via 127.0.0.1`.
4. Settings → System & Appearance → AI model should say **Ready**.
5. In Security Events open **View Details** and press **Re-run** on a finding. The status line should read
   "Explained by llama3.1:8b via 127.0.0.1". If it says "Rule-based summary (...)", the text in brackets is the reason.

A cloud provider works the same way with its https URL, model name and `SHS_LLM_API_KEY`. Only event text is sent.

6. Optional neural search for the knowledge base: `ollama pull nomic-embed-text`, set `SHS_EMBED_MODEL=nomic-embed-text`,
   restart. Settings → Knowledge base should show `hashed-tfidf-2048 + nomic-embed-text`. Then open
   `http://127.0.0.1:8000/api/intel/kb/eval` and send me the `hit_at_1`, `hit_at_3` and `mrr` numbers.
7. Settings → AI model → **Test** sends one fixed sentence (no recorded data) and shows the answer time, or the
   provider's error (for Ollama, "model not found, try pulling it first" means step 1 was skipped).

Tested here only against MOCK servers shaped like Ollama and OpenAI responses. No real provider has been called.

## Starting over without losing anything

To start with an empty database, stop the backend and **rename** `backend\data` (for example to `data-old`).
The next start creates a new empty database. Nothing needs to be deleted.

## Common errors

| Message | Cause | Fix |
|---|---|---|
| `'py' is not recognized` | Python launcher not installed | Step 1: install Python 3.11 with "py launcher" ticked |
| `No suitable Python runtime found` | 3.11 not installed | Step 1 |
| `.venv\Scripts\activate` is not recognized | Wrong folder or step 3 not done | `cd /d D:\smart-home-security\backend`, then step 3 |
| `Could not find a version that satisfies the requirement onnxruntime==1.20.1` | 32-bit Python or not 3.11 | Step 3 must print `Python 3.11` and `64 bit` |
| `DLL load failed while importing onnxruntime_pybind11_state` or `cv2` | Visual C++ Redistributable missing | Step 5 fix |
| Both `opencv-python` and `opencv-python-headless` in `pip list` | Another package pulled in OpenCV | `pip uninstall opencv-python` |
| `SSL: CERTIFICATE_VERIFY_FAILED` / `URLError` in step 6 | Proxy or antivirus | Step 6, browser download with `--zip` |
| `face models could not be loaded: model file missing` | Step 6 not done or wrong folder | Step 6, then check `dir` there |
| `ModuleNotFoundError: No module named 'app'` | Started from the wrong folder | Run from `D:\smart-home-security\backend` |
| `[Errno 10048] ... only one usage of each socket address` | Port 8000 in use | Stop the other server, or use `--port 8001` and add `http://127.0.0.1:8001` to `SHS_ALLOWED_ORIGINS` in `.env` |
| `Invalid host header` in the browser | Opened by IP address or a different name | Use `http://127.0.0.1:8000` or `http://localhost:8000` |
| Header says **Backend Offline** | Backend window closed or crashed | Look at the backend window; start it again (step 9) |
| Every change says **Admin token required** | Token not entered or wrong | Copy `SHS_ADMIN_TOKEN` from `backend\.env` exactly |
| "too many wrong admin tokens" | 10 wrong tokens in 5 minutes | Wait 5 minutes, then use the right token |
| Camera "permission was denied" | Browser blocked the camera | Camera icon in the address bar → Allow → Start |
| Live Monitoring says "This file was opened from disk" | `.html` opened directly | Open http://127.0.0.1:8000 |
