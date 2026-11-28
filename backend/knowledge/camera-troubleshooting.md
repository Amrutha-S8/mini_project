# Camera and recognition troubleshooting

## Camera permission denied

The browser blocked the webcam. Allow camera access for the site in the browser settings (the camera icon in the address bar), then press Start in Live Monitoring. On Windows also check Settings, Privacy and security, Camera, and allow desktop apps and the browser to use the camera.

## Camera in use or not found

Another application (Teams, Zoom, the Windows Camera app) may hold the webcam. Close it and press Start again. If several cameras exist, choose the right one in Settings, Camera device.

## Camera disconnected repeatedly

Frequent "camera disconnected" events mean the browser tab was closed, the laptop slept, the network dropped, or the backend restarted. Many disconnections at unusual times can also mean someone is covering or unplugging the camera.

## Face recognition unavailable

The backend could not load the face models. Common reasons: numpy, OpenCV or ONNX Runtime not installed (pip install -r requirements.txt), the model files det_10g.onnx and w600k_r50.onnx missing from backend/models/buffalo_l (run python scripts/download_models.py), or the Microsoft Visual C++ Redistributable missing on Windows.

## Faces detected but not recognised

The face must be at least 60 pixels wide, sharp (blur score at least 40), and detected with confidence at least 0.60. Face the camera with even light on the face; avoid strong light behind the person. Move closer if the face box is small.

## Member often receives HOLD

Similarity between 0.35 and 0.50 gives HOLD. Re-enrol the member with a clear, front-facing photograph taken in similar light to the door. Thresholds can be calibrated with SHS_MATCH_THRESHOLD and SHS_UNCERTAIN_THRESHOLD after measuring real similarities.

## Low frame rate

Recognition runs on the laptop CPU. Use one Live Monitoring tab, lower the frame rate in Settings, Camera, and close other heavy applications.
