/** Hand-built SVG artwork for the logo, status shield, statistics icon and avatars. */
import { useMemo } from "preact/hooks";

let uid = 0;
/** Stable, unique id prefix for SVG gradient definitions. */
const useIds = (prefix: string) => useMemo(() => `${prefix}-${++uid}`, [prefix]);

export function LogoShield({ class: className }: { class?: string }) {
  const id = useIds("logo");
  return (
    <svg viewBox="0 0 48 54" class={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0b3b8f" />
          <stop offset="1" stop-color="#061a4a" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#7ff3ff" />
          <stop offset="1" stop-color="#1fb3ff" />
        </linearGradient>
      </defs>
      <path
        d="M24 2.5 6 9v15.5C6 37 13.8 46.6 24 51.5 34.2 46.6 42 37 42 24.5V9z"
        fill={`url(#${id}-fill)`}
        stroke={`url(#${id}-edge)`}
        stroke-width="3.2"
        stroke-linejoin="round"
      />
      <path
        d="M24 7.5 10.5 12.4v12.1c0 9.6 5.7 17.3 13.5 21.6 7.8-4.3 13.5-12 13.5-21.6V12.4z"
        fill="none"
        stroke="#5fe3ff"
        stroke-opacity=".35"
        stroke-width="1"
      />
      <path
        d="M15.5 26.5 24 19l8.5 7.5V35a1.5 1.5 0 0 1-1.5 1.5h-4.2V30h-5.6v6.5H17A1.5 1.5 0 0 1 15.5 35z"
        fill="#6ff0ff"
      />
    </svg>
  );
}

export function SecureShield({ class: className }: { class?: string }) {
  const id = useIds("shield");
  return (
    <svg viewBox="0 0 64 72" class={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stop-color="#8dffbf" />
          <stop offset="0.45" stop-color="#35e07f" />
          <stop offset="1" stop-color="#0a8f4a" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#d6ffe8" />
          <stop offset="1" stop-color="#2fd47a" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".55" />
          <stop offset="0.6" stop-color="#ffffff" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M32 3 7 11.5v19C7 47 17.5 60.5 32 68c14.5-7.5 25-21 25-37.5v-19z"
        fill={`url(#${id}-fill)`}
        stroke={`url(#${id}-edge)`}
        stroke-width="3"
        stroke-linejoin="round"
      />
      <path d="M32 8 12 14.8v15.7c0 6 1.6 11.4 4.4 16L32 8z" fill={`url(#${id}-shine)`} />
      <path
        d="m21 36.5 8 8 15.5-16"
        fill="none"
        stroke="#063b22"
        stroke-width="6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function StatsIcon({ class: className }: { class?: string }) {
  const id = useIds("stats");
  return (
    <svg viewBox="0 0 44 40" class={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bar`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fd8ff" />
          <stop offset="1" stop-color="#087BFF" />
        </linearGradient>
      </defs>
      <rect x="4" y="20" width="8" height="18" rx="2.5" fill={`url(#${id}-bar)`} />
      <rect x="18" y="14" width="8" height="24" rx="2.5" fill={`url(#${id}-bar)`} />
      <rect x="32" y="22" width="8" height="16" rx="2.5" fill={`url(#${id}-bar)`} />
      <circle cx="22" cy="6" r="3.6" fill="#9be4ff" />
    </svg>
  );
}

/**
 * Illustrated placeholder portrait. A real profile photo / camera snapshot should replace this
 * once user accounts and camera snapshots come from the backend.
 */
export function Portrait({ class: className, variant = "profile" }: { class?: string; variant?: "profile" | "snapshot" }) {
  const id = useIds("portrait");
  const bg = variant === "profile" ? ["#2b4f9e", "#0c1f52"] : ["#6c7f9a", "#2c3648"];
  return (
    <svg viewBox="0 0 64 64" class={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={bg[0]} />
          <stop offset="1" stop-color={bg[1]} />
        </linearGradient>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#c98d66" />
          <stop offset="1" stop-color="#a86d4b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#${id}-bg)`} />
      {/* hair back */}
      <path d="M14 30c0-14 8-22 18-22s18 8 18 22v26H14z" fill="#16100d" />
      {/* shoulders / top */}
      <path d="M8 64c2-11 11-16 24-16s22 5 24 16z" fill={variant === "profile" ? "#e9edf5" : "#3c4b66"} />
      {/* neck */}
      <path d="M27 40h10v9c-3 2.5-7 2.5-10 0z" fill="#a86d4b" />
      {/* face */}
      <ellipse cx="32" cy="29" rx="10.5" ry="12.5" fill={`url(#${id}-skin)`} />
      {/* fringe */}
      <path d="M21 26c1-9 6-13 11-13 6 0 10 4 11 12-4-5-10-7-15-6-3 .6-5 3-7 7z" fill="#16100d" />
      {/* eyes, brows, smile */}
      <ellipse cx="28" cy="29" rx="1.3" ry="1" fill="#24140c" />
      <ellipse cx="36" cy="29" rx="1.3" ry="1" fill="#24140c" />
      <path d="M25.8 26.2q2.2-1.2 4.4 0M33.8 26.2q2.2-1.2 4.4 0" stroke="#2a170e" stroke-width=".9" fill="none" stroke-linecap="round" />
      <path d="M28.5 35.3q3.5 2.6 7 0" stroke="#7b3b2a" stroke-width="1.3" fill="none" stroke-linecap="round" />
    </svg>
  );
}
