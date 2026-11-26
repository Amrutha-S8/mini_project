/**
 * Illustrated default avatars for family members who have no photo yet.
 *
 * These are drawings only. They are never uploaded, never converted to an image file and never used for
 * face enrolment: only a photo the homeowner uploads or captures is sent to the backend.
 */
import { useMemo } from "preact/hooks";

let uid = 0;

type Variant = 0 | 1 | 2 | 3;

const SKIN = ["#f2c4a0", "#e9b48d", "#d99b74", "#c98d66"];
const HAIR = ["#2a1a12", "#1c1410", "#3a2416", "#151515"];
const SHIRT = ["#f4f6fb", "#2d6fd8", "#7c4ddb", "#e8eef8"];

export function avatarVariant(seed: number): Variant {
  return (Math.abs(Math.floor(seed)) % 4) as Variant;
}

export function MemberAvatar({ seed, class: cls = "" }: { seed: number; class?: string }) {
  const id = useMemo(() => `av-${++uid}`, []);
  const v = avatarVariant(seed);
  const skin = SKIN[(seed + 1) % SKIN.length];
  const hair = HAIR[seed % HAIR.length];
  const shirt = SHIRT[v];
  return (
    <svg viewBox="0 0 100 100" class={cls} role="img" aria-label="Default illustrated avatar (not a photo)">
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="75%">
          <stop offset="0" stop-color="#a9d4ff" />
          <stop offset="1" stop-color="#4f86e8" />
        </radialGradient>
        <clipPath id={`${id}-c`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clip-path={`url(#${id}-c)`}>
        <rect width="100" height="100" fill={`url(#${id}-bg)`} />
        {/* long hair behind the head */}
        {(v === 0 || v === 2) && <path d={v === 0 ? "M24 46c0-22 12-32 26-32s26 10 26 32v40H24z" : "M27 44c0-19 10-29 23-29s23 10 23 29v22H27z"} fill={hair} />}
        {/* shoulders */}
        <path d="M14 100c2-17 16-25 36-25s34 8 36 25z" fill={shirt} />
        {v === 1 && <path d="M43 76l7 9 7-9" fill="none" stroke="#1b4fa8" stroke-width="2.2" stroke-linejoin="round" />}
        {v === 3 && <path d="M40 77q10 8 20 0" fill="none" stroke="#b9c6dc" stroke-width="2" />}
        {/* neck */}
        <path d="M43 60h14v14c-4 3.5-10 3.5-14 0z" fill={skin} />
        <path d="M43 66q7 4 14 0v-4H43z" fill="#000" opacity=".08" />
        {/* ears */}
        <ellipse cx="34" cy="47" rx="3.6" ry="5" fill={skin} />
        <ellipse cx="66" cy="47" rx="3.6" ry="5" fill={skin} />
        {/* face */}
        <ellipse cx="50" cy="45" rx="16" ry="18.5" fill={skin} />
        {/* hair on top */}
        {v === 0 && <path d="M33 44c0-15 8-23 18-23 11 0 17 8 17 21-6-8-14-11-22-10-5 1-9 5-13 12z" fill={hair} />}
        {v === 1 && <path d="M33 42c-1-14 7-21 17-21 11 0 18 6 17 20-3-5-6-8-10-9-6 3-14 4-24 10z" fill={hair} />}
        {v === 2 && <path d="M33 44c1-15 8-22 17-22s16 7 17 22c-4-7-9-11-17-11-7 0-13 4-17 11z" fill={hair} />}
        {v === 3 && <path d="M34 40c0-12 7-18 16-18 10 0 16 6 16 17-3-4-7-6-11-6-7 0-13 2-21 7z" fill={hair} />}
        {v === 2 && <circle cx="50" cy="20" r="6" fill={hair} />}
        {/* eyebrows */}
        <path d="M40.5 40.5q3.5-2 7 0M52.5 40.5q3.5-2 7 0" stroke={hair} stroke-width="1.6" fill="none" stroke-linecap="round" />
        {/* eyes */}
        <ellipse cx="44" cy="46" rx="2.1" ry="2.4" fill="#2a1a12" />
        <ellipse cx="56" cy="46" rx="2.1" ry="2.4" fill="#2a1a12" />
        <circle cx="44.7" cy="45.2" r=".7" fill="#fff" />
        <circle cx="56.7" cy="45.2" r=".7" fill="#fff" />
        {/* glasses */}
        {v === 3 && (
          <g fill="none" stroke="#1c2a44" stroke-width="1.5">
            <rect x="38" y="41.5" width="11" height="9" rx="3" />
            <rect x="51" y="41.5" width="11" height="9" rx="3" />
            <path d="M49 45.5h2" />
          </g>
        )}
        {/* nose, cheeks, smile */}
        <path d="M50 48.5q-1.4 3 0 4" stroke="#000" stroke-opacity=".18" stroke-width="1.2" fill="none" stroke-linecap="round" />
        <ellipse cx="40.5" cy="53" rx="3" ry="1.8" fill="#ff8a8a" opacity=".35" />
        <ellipse cx="59.5" cy="53" rx="3" ry="1.8" fill="#ff8a8a" opacity=".35" />
        <path d="M44.5 55.5q5.5 4.5 11 0" stroke="#8a3b2c" stroke-width="1.6" fill="#fff" stroke-linecap="round" />
      </g>
    </svg>
  );
}
