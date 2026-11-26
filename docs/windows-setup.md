# Running the backend on Windows (Command Prompt)

These steps start the real backend on your laptop: FastAPI, SQLite, OpenCV and the InsightFace
`buffalo_l` models through ONNX Runtime. The backend also serves the frontend, so Live Monitoring
opens at `http://127.0.0.1:8000/#/live-monitoring`.

Status: the startup output below was captured from the real entry point in the Linux development
sandbox, where OpenCV and ONNX Runtime could not be installed. **The full vision stack has not run on
Windows yet.** Your first run is that test.

## What the project needs

| Item | Value |
|---|---|
| Python | 3.11 or 3.12, 64-bit (3.10 works with an older ONNX Runtime; 3.13/3.14 untested) |
| Disk | about 1 GB (packages ~500 MB, models ~280 MB download, 190 MB kept) |
| Windows component | Microsoft Visual C++ Redistributable 2015–2022 (x64), needed by ONNX Runtime |
| Entry point | `app.main:app` in `backend\app\main.py`, started with `python -m uvicorn` from `backend\` |
| Models | `backend\models\buffalo_l\det_10g.onnx` (SCRFD detector), `w600k_r50.onnx` (ArcFace) |
| Frontend | served from `frontend\dist\` (already built in the zip) |
| Settings | `backend\.env` (copy of `.env.example`); never commit it |

The project does **not** use the `insightface` pip package. It loads the two ONNX model files directly.
This avoids the C++ build tools that `pip install insightface` needs on Windows.

## Steps

Use a short path without spaces. The examples use `C:\shs`, extracted from
`smart-home-security-backend-page2.zip` so that `C:\shs\smart-home-security\backend` exists.

### 1. Check Python and the folder

```bat
cd /d C:\shs\smart-home-security\backend
py -0p
python --version
dir /b
```

`py -0p` lists the installed Pythons; one marked `-V:3.12` or `-V:3.11` is what you want. `dir /b`
should list `app`, `scripts`, `tests`, `requirements.txt` and `.env.example`.

### 2. Create and activate a virtual environment (once)

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate
python --version
```

The prompt then starts with `(.venv)`. Skip `py -3.12 -m venv .venv` if `.venv` already exists. In every
new Command Prompt window, only run `cd /d ...` and `.venv\Scripts\activate`.

### 3. Install the packages (once)

```bat
python -m pip install --upgrade pip
pip install -r requirements.txt
```

The last line should be `Successfully installed ...`. Check that the vision packages import:

```bat
python -c "import cv2, numpy, onnxruntime; print('cv2', cv2.__version__, 'numpy', numpy.__version__, 'onnxruntime', onnxruntime.__version__)"
```

### 4. Download the face models (once)

```bat
python scripts\download_models.py
```

Expected (file sizes approximate; this script could not reach GitHub from the sandbox):

```
downloading https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip ...
  100%
  extracted det_10g.onnx (16.9 MB)
  extracted w600k_r50.onnx (174.4 MB)
done: C:\shs\smart-home-security\backend\models\buffalo_l
```

Running it again prints `models already present in ...` and downloads nothing.

### 5. Settings (once)

```bat
copy .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(32))"
notepad .env
```

Paste the printed value after `SHS_ADMIN_TOKEN=` and save. Leave the `TWILIO_*` lines empty for now.

### 6. Run the vision test on real models

```bat
python -m pytest -q tests\test_vision_runtime.py
```

Without your own photos, expect `2 passed, 1 skipped`: the two model-loading tests run, and the
same-person/different-person test waits for photos in `tests\faces\` (we do that later, with real faces).
`3 skipped` means a package or the models are still missing.

### 7. Start the backend

```bat
python -m uvicorn app.main:app --reload
```

Expected output (paths will be your Windows paths). Every line except the last was seen in the
sandbox run; the last line is what the code prints when the models load, which could not happen there.

```
INFO:     Will watch for changes in these directories: ['C:\\shs\\smart-home-security\\backend']
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process [....] using StatReload
INFO:     Started server process [....]
INFO:     Waiting for application startup.
INFO:     [shs] database: C:\shs\smart-home-security\backend\data\shs.db
INFO:     [shs] frontend: serving C:\shs\smart-home-security\frontend\dist
INFO:     [shs] admin token: set
INFO:     [shs] notifications: not configured
INFO:     [shs] loading face recognition models...
INFO:     Application startup complete.
INFO:     [shs] face recognition ready (models: C:\shs\smart-home-security\backend\models\buffalo_l), 0 enrolled face(s)
```

Keep this window open; closing it or pressing Ctrl+C stops the backend.

### 8. Open Live Monitoring

In Chrome or Edge, open **http://127.0.0.1:8000/#/live-monitoring**. Do not open an `.html` file
from disk for this: a file opened from disk cannot connect to the backend. Press **Start** and allow
the camera.

## Common errors

| Message | Cause | Fix |
|---|---|---|
| `'python' is not recognized` / opens Microsoft Store | Python not on PATH | Use `py` instead of `python` before activating, or reinstall Python with "Add python.exe to PATH" ticked |
| `No suitable Python runtime found` from `py -3.12` | 3.12 not installed | Install Python 3.12 (64-bit) from python.org, or use `py -3.11` |
| `.venv\Scripts\activate` is not recognized | Wrong folder, or venv not created | `cd /d C:\shs\smart-home-security\backend`, then step 2 |
| `ERROR: Could not find a version that satisfies the requirement onnxruntime` | 32-bit Python, or an unsupported version | `python -c "import struct; print(struct.calcsize('P')*8)"` must print 64; use 3.11/3.12 |
| `ImportError: DLL load failed while importing onnxruntime_pybind11_state` | Visual C++ Redistributable missing | Install "Microsoft Visual C++ Redistributable x64" (vc_redist.x64.exe) from Microsoft, then open a new Command Prompt |
| `ImportError: DLL load failed` for `cv2` | Same, or a second OpenCV package | Install the redistributable; if `pip list` shows both `opencv-python` and `opencv-python-headless`, run `pip uninstall opencv-python` |
| `urllib.error.URLError` / `SSL: CERTIFICATE_VERIFY_FAILED` in step 4 | Network, proxy or antivirus blocks GitHub | Download `buffalo_l.zip` in the browser from the URL above, then copy `det_10g.onnx` and `w600k_r50.onnx` into `backend\models\buffalo_l\` |
| `ModuleNotFoundError: No module named 'app'` | Started from the wrong folder | Run uvicorn from `backend\` |
| `[Errno 10048] ... only one usage of each socket address` | Port 8000 in use (for example your old project) | Stop the other server, or `python -m uvicorn app.main:app --reload --port 8001` and open port 8001 (also add it to `SHS_ALLOWED_ORIGINS`) |
| `WARNING: [shs] face recognition unavailable: vision dependency not installed: cv2` | Packages installed outside the venv | Activate `.venv` and repeat step 3 |
| `WARNING: [shs] face recognition unavailable: face models could not be loaded: model file missing` | Step 4 not done | Run step 4 |
| `frontend: NOT FOUND` | `frontend\dist` missing | Re-extract the zip, or build it: `cd ..\frontend`, `bun install`, `bun run build` |
| Page shows "This file was opened from disk" | You opened the `.html` file | Open http://127.0.0.1:8000/#/live-monitoring |
| Camera "permission was denied" | Browser blocked the camera | Click the camera icon in the address bar, Allow, then press Start |
| Camera "in use by another application" | Zoom/Teams/Camera app holds it | Close that app, press Start |
