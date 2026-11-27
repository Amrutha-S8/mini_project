/**
 * Which webcam Live Monitoring opens. Browser device IDs are specific to this browser and site, so the choice
 * is saved in this browser (localStorage), not in the backend. Empty = the browser's default camera.
 */
const KEY = "shs-camera-device";

export function getCameraDevice(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setCameraDevice(id: string) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
