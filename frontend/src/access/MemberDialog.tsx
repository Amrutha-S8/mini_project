/** Add Member / Edit Member form: details, photo upload, webcam capture or guided face scan, preview, register. */
import { AuthedImg } from "../components/AuthedImg";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { MemberAvatar } from "../components/Avatar";
import { api, ApiError } from "../api/client";
import type { MemberDto, MemberPhotoResult } from "../api/types";
import { useCamera } from "../live/useCamera";
import { RELATIONSHIPS } from "./logic";
import { ACCEPT_ATTR, photoFromFile, photoFromVideo, releasePhoto, type SelectedPhoto } from "./photo";
import { Modal, type ToastMsg } from "./ui";
import { FaceScan } from "./FaceScan";
import type { FaceScanAngles } from "../api/types";

export interface MemberDialogResult {
  tone: ToastMsg["tone"];
  text: string;
}

function enrollmentMessage(name: string, r: MemberPhotoResult, hadPhoto: boolean, verb: string): MemberDialogResult {
  if (r.enrollment.enrolled && r.enrollment.angles)
    return { tone: "ok", text: `${name} ${verb} and enrolled from ${r.enrollment.angles.length} angles (${r.enrollment.angles.join(", ")}). Face recognition can now recognize them.` };
  if (r.enrollment.enrolled) return { tone: "ok", text: `${name} ${verb} and enrolled. Face recognition can now recognize them.` };
  if (!hadPhoto) return { tone: "warn", text: `${name} ${verb} without a photo, so they are not enrolled. Add a photo from the card's three-dot menu to enroll them.` };
  return { tone: "warn", text: `${name} ${verb}. The photo is saved but NOT enrolled: ${r.enrollment.reason}. Use "Retry enrollment" once face recognition is running.` };
}

function splitRelation(rel: string): { choice: string; other: string } {
  if (RELATIONSHIPS.includes(rel)) return { choice: rel, other: "" };
  if (!rel || rel === "family") return { choice: "", other: "" };
  return { choice: "Other", other: rel };
}

export function MemberDialog({ member, onClose, onSaved }: { member: MemberDto | null; onClose: () => void; onSaved: (r: MemberDialogResult) => void }) {
  const editing = member !== null;
  const init = splitRelation(member?.relation ?? "");
  const [name, setName] = useState(member?.name ?? "");
  const [relChoice, setRelChoice] = useState(init.choice);
  const [relOther, setRelOther] = useState(init.other);
  const [photo, setPhoto] = useState<SelectedPhoto | null>(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanAngles, setScanAngles] = useState<FaceScanAngles | null>(null); // with `photo` as the front view
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => releasePhoto(photo), [photo]);

  const relation = relChoice === "Other" ? relOther.trim() : relChoice;
  const showExisting = editing && member.has_photo && !photo && !removeExisting;
  const nameOk = name.trim().length > 0 && name.trim().length <= 80;
  const relOk = relation.length > 0 && relation.length <= 40;

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    try {
      const p = await photoFromFile(file);
      setPhoto(p);
      setScanAngles(null);
      setRemoveExisting(false);
    } catch (e) {
      setPhotoError((e as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!nameOk || !relOk || busy) return;
    setBusy(true);
    setError(null);
    try {
      const n = name.trim();
      if (!editing) {
        const r = await api.registerMember(n, relation, photo?.blob ?? null, scanAngles);
        onSaved(enrollmentMessage(r.member.name, r, photo !== null, "registered"));
      } else {
        if (n !== member.name || relation !== member.relation) await api.updateMember(member.id, { name: n, relation });
        if (photo && scanAngles) {
          const r = await api.setFaceScan(member.id, photo.blob, scanAngles);
          onSaved(enrollmentMessage(n, r, true, "updated"));
        } else if (photo) {
          const r = await api.setMemberPhoto(member.id, photo.blob);
          onSaved(enrollmentMessage(n, r, true, "updated"));
        } else if (removeExisting && member.has_photo) {
          await api.removeMemberPhoto(member.id);
          onSaved({ tone: "warn", text: `${n}'s photo and face data were removed. They are no longer recognized until a new photo is enrolled.` });
        } else onSaved({ tone: "ok", text: `${n}'s details were updated.` });
      }
      onClose();
    } catch (err) {
      const msg = (err as Error).message;
      setError(err instanceof ApiError && err.status === 422 && photo ? `${msg}` : msg);
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? `Edit ${member.name}` : "Add Family Member"} icon={editing ? "pencil" : "userPlus"} onClose={onClose} busy={busy} wide>
      <form onSubmit={submit} class="am-form grid gap-16" noValidate>
        <div class="grid gap-12">
          <div>
            <label class="am-label" for="am-name">Full Name</label>
            <input id="am-name" class="am-input" maxLength={80} autoComplete="off" value={name} placeholder="e.g. Amrutha S"
              onInput={(e) => setName((e.target as HTMLInputElement).value)} aria-invalid={!nameOk && name.length > 0} />
          </div>
          <div>
            <label class="am-label" for="am-rel">Relationship with Homeowner</label>
            <select id="am-rel" class="am-input" value={relChoice} onChange={(e) => setRelChoice((e.target as HTMLSelectElement).value)}>
              <option value="" disabled>Select a relationship</option>
              {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            {relChoice === "Other" && (
              <input class="am-input mt-6" maxLength={40} placeholder="Describe the relationship" aria-label="Relationship (other)" value={relOther}
                onInput={(e) => setRelOther((e.target as HTMLInputElement).value)} />
            )}
          </div>
        </div>

        <div class="am-photo-panel grid gap-14 rounded-12 p-12">
          <div class="flex flex-wrap items-center gap-14">
            <div class="am-preview relative h-112 w-112 shrink-0 overflow-hidden rounded-full" data-testid="photo-preview">
              {photo ? (
                <img src={photo.url} alt="Selected photo preview" class="h-full w-full object-cover" />
              ) : showExisting ? (
                <AuthedImg src={api.memberPhotoUrl(member.id, member.photo_updated_at)} alt={`Current photo of ${member.name}`} class="h-full w-full object-cover" />
              ) : (
                <MemberAvatar seed={member?.id ?? 0} class="h-full w-full" />
              )}
            </div>
            <div class="min-w-0 flex-1 text-12 leading-relaxed">
              {photo ? (
                <>
                  <div class="font-semibold" data-testid="photo-kind">
                    {photo.source === "scan" ? `Face scan: ${["front", "left", "right", ...(scanAngles?.up ? ["up"] : []), ...(scanAngles?.down ? ["down"] : [])].join(", ")} captured` : photo.source === "webcam" ? "Photo captured from webcam" : "Photo selected"} · {photo.width} × {photo.height}
                  </div>
                  <div class="text-(color:--text-muted)">
                    {photo.source === "scan"
                      ? `All views are checked again and enrolled when you ${editing ? "save" : "register"}. The front view becomes the profile photo.`
                      : `This exact photo is sent for face enrollment when you ${editing ? "save" : "register"}.`}
                  </div>
                  {photo.warning && <div class="am-warn-text mt-2">{photo.warning}</div>}
                </>
              ) : showExisting ? (
                <>
                  <div class="font-semibold">Current photo</div>
                  <div class="text-(color:--text-muted)">Upload or capture a new photo to replace it.</div>
                </>
              ) : (
                <>
                  <div class="font-semibold">Default avatar</div>
                  <div class="text-(color:--text-muted)">A placeholder only. It is never used for face recognition. Add a real photo to enroll this member.</div>
                </>
              )}
              <div class="mt-4 text-11 text-(color:--text-muted)">Tips: one face, good light, no sunglasses. <strong>Scan Face</strong> guides you through front, left and right (up and down optional) for the most reliable recognition. Uploads: JPEG, PNG or WebP, up to 10 MB.</div>
            </div>
          </div>

          {scanOpen ? (
            <FaceScan
              onDone={(r) => {
                setPhoto(r.front);
                setScanAngles(r.angles);
                setRemoveExisting(false);
                setScanOpen(false);
              }}
              onCancel={() => setScanOpen(false)}
            />
          ) : camOpen ? (
            <WebcamCapture
              onCapture={(p) => {
                setPhoto(p);
                setScanAngles(null);
                setRemoveExisting(false);
                setCamOpen(false);
              }}
              onCancel={() => setCamOpen(false)}
            />
          ) : (
            <div class="flex flex-wrap gap-8">
              <input ref={fileRef} type="file" accept={ACCEPT_ATTR} class="hidden" data-testid="photo-input" onChange={(e) => pickFile((e.target as HTMLInputElement).files?.[0])} />
              <button type="button" class="am-btn" disabled={busy} onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size="0.95rem" /> {photo || showExisting ? "Change Photo" : "Upload Photo"}
              </button>
              <button type="button" class="am-btn" disabled={busy} onClick={() => { setPhotoError(null); setCamOpen(true); }}>
                <Icon name="camera" size="0.95rem" /> Capture Photo
              </button>
              <button type="button" class="am-btn am-btn-primary" disabled={busy} onClick={() => { setPhotoError(null); setScanOpen(true); }}
                title="Recommended: captures front, left, right, up and down for more reliable recognition">
                <Icon name="scanFace" size="0.95rem" /> Scan Face
              </button>
              {(photo || showExisting) && (
                <button type="button" class="am-btn am-btn-quiet" disabled={busy}
                  onClick={() => { if (photo) { setPhoto(null); setScanAngles(null); } else setRemoveExisting(true); }}>
                  <Icon name="trash" size="0.95rem" /> {photo ? "Remove Selected Photo" : "Remove Current Photo"}
                </button>
              )}
              {removeExisting && <span class="am-warn-text self-center text-11">The current photo and its face data will be removed when you save.</span>}
            </div>
          )}
          {photoError && <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert">{photoError}</p>}
        </div>

        {error && <p class="am-error m-0 rounded-8 px-10 py-8 text-12" role="alert">{error}</p>}

        <div class="flex justify-end gap-10">
          <button type="button" class="am-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" class="am-btn am-btn-primary" disabled={busy || !nameOk || !relOk || camOpen || scanOpen}>
            {busy ? (photo ? "Enrolling face…" : "Saving…") : editing ? "Save Changes" : "Register Member"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function WebcamCapture({ onCapture, onCancel }: { onCapture: (p: SelectedPhoto) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cam = useCamera(videoRef);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    cam.start();
    return cam.stop;
  }, []);
  const live = cam.state.status === "live";
  return (
    <div class="grid gap-8">
      <div class="am-cam relative overflow-hidden rounded-10 bg-[#01040f]">
        {/* mirrored like a mirror while framing; the captured photo is not mirrored */}
        <video ref={videoRef} class={`am-cam-video h-full w-full object-cover ${live ? "" : "invisible"}`} muted playsInline autoplay aria-label="Webcam preview" />
        {live && <div class="am-face-guide pointer-events-none absolute top-1/2 left-1/2 h-[72%] -translate-x-1/2 -translate-y-1/2 rounded-[50%]" aria-hidden="true" />}
        {!live && (
          <div class="absolute inset-0 grid place-items-center p-12 text-center text-12">
            {cam.state.status === "error" ? <span class="text-bad">{cam.state.error?.message}</span> : "Waiting for camera permission…"}
          </div>
        )}
      </div>
      {err && <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
      <div class="flex flex-wrap gap-8">
        <button type="button" class="am-btn am-btn-primary" disabled={!live}
          onClick={async () => {
            try {
              onCapture(await photoFromVideo(videoRef.current!));
            } catch (e) {
              setErr((e as Error).message);
            }
          }}>
          <Icon name="camera" size="0.95rem" /> Take Photo
        </button>
        {cam.state.status === "error" && <button type="button" class="am-btn" onClick={cam.start}><Icon name="refreshCw" size="0.95rem" /> Try again</button>}
        <button type="button" class="am-btn" onClick={onCancel}>Cancel</button>
        <span class="self-center text-11 text-(color:--text-muted)">Fit your face inside the oval.</span>
      </div>
    </div>
  );
}
