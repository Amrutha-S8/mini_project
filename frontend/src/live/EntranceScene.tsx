/**
 * The empty front entrance drawn on Live Monitoring (presentation only, no person in it).
 * The two door leaves follow the door state the backend reports (`open` = UNLOCKED); this component decides nothing.
 */
export type EntranceTone = "open" | "closed" | "waiting" | "unknown";

const TILE_ROWS = [452, 472, 497, 528, 565];

export function EntranceScene({ open, tone }: { open: boolean; tone: EntranceTone }) {
  const led = tone === "open" ? "#22e07a" : tone === "waiting" ? "#ffb020" : tone === "closed" ? "#ff4d5e" : "#6b7a90";
  return (
    <div class={`entrance-scene ${open ? "is-open" : "is-closed"}`} data-testid="entrance-scene" data-door={open ? "open" : "closed"} aria-hidden="true">
      <svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" class="h-full w-full">
        <defs>
          <linearGradient id="es-wall" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#8a90a6" />
            <stop offset="0.35" stop-color="#b9bed0" />
            <stop offset="0.7" stop-color="#a9afc3" />
            <stop offset="1" stop-color="#7f869c" />
          </linearGradient>
          <linearGradient id="es-wallshade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#000" stop-opacity="0.35" />
            <stop offset="0.25" stop-color="#000" stop-opacity="0" />
            <stop offset="0.85" stop-color="#000" stop-opacity="0.05" />
            <stop offset="1" stop-color="#000" stop-opacity="0.3" />
          </linearGradient>
          <linearGradient id="es-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#5d6476" />
            <stop offset="1" stop-color="#2d3240" />
          </linearGradient>
          <linearGradient id="es-hall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f4f1ea" />
            <stop offset="1" stop-color="#d9d4c9" />
          </linearGradient>
          <linearGradient id="es-hallfloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#cfc9bd" />
            <stop offset="1" stop-color="#ece7dd" />
          </linearGradient>
          <linearGradient id="es-wood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#4a2414" />
            <stop offset="0.5" stop-color="#6e3820" />
            <stop offset="1" stop-color="#4f2716" />
          </linearGradient>
          <radialGradient id="es-glow" cx="0.5" cy="0" r="0.9">
            <stop offset="0" stop-color="#fff3d6" stop-opacity="0.85" />
            <stop offset="1" stop-color="#fff3d6" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="es-screen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#1b3550" />
            <stop offset="1" stop-color="#0a1626" />
          </linearGradient>
          <radialGradient id="es-shadow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#000" stop-opacity="0.45" />
            <stop offset="1" stop-color="#000" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="es-leaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#5fd35a" />
            <stop offset="1" stop-color="#1f7a2c" />
          </linearGradient>
        </defs>

        {/* wall with vertical panels */}
        <rect x="0" y="0" width="1000" height="440" fill="url(#es-wall)" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={i * 30} y="0" width="2" height="440" fill="#000" opacity="0.12" />
        ))}
        <rect x="0" y="0" width="1000" height="440" fill="url(#es-wallshade)" />
        <rect x="0" y="0" width="1000" height="22" fill="#5b6075" />

        {/* tiled floor in perspective */}
        <rect x="0" y="440" width="1000" height="120" fill="url(#es-floor)" />
        {TILE_ROWS.map((y) => <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="#1d212b" stroke-width="2" opacity="0.7" />)}
        {Array.from({ length: 15 }, (_, i) => {
          const x = -400 + i * 130;
          return <line key={i} x1={475 + (x - 475) * 0.25} y1="440" x2={x} y2="560" stroke="#1d212b" stroke-width="2" opacity="0.7" />;
        })}
        <rect x="0" y="436" width="1000" height="8" fill="#3a3f4e" />

        <g transform="translate(-120 0)">
        {/* ceiling light above the door */}
        <polygon points="430,84 520,84 640,330 310,330" fill="url(#es-glow)" opacity="0.55" />
        <rect x="440" y="66" width="70" height="20" rx="3" fill="#1c2029" />
        <ellipse cx="475" cy="88" rx="22" ry="5" fill="#fff6dc" />

        {/* door frame and the hallway behind it */}
        <rect x="325" y="98" width="300" height="346" fill="#e8e6e1" />
        <rect x="340" y="112" width="270" height="328" fill="url(#es-hall)" />
        <polygon points="340,112 610,112 540,175 410,175" fill="#ffffff" opacity="0.6" />
        <polygon points="340,440 610,440 540,350 410,350" fill="url(#es-hallfloor)" />
        <rect x="410" y="175" width="130" height="175" fill="#ebe6dc" />
        <rect x="470" y="185" width="55" height="165" fill="#f7f4ee" />
        <polygon points="340,112 410,175 410,350 340,440" fill="#d6d1c6" />
        <polygon points="610,112 540,175 540,350 610,440" fill="#cbc5b9" />
        <rect x="335" y="106" width="280" height="6" fill="#c9c4ba" />

        {/* the two door leaves (scaleX around their hinge: closed = flat, open = swung in) */}
        <g class="entrance-leaf entrance-leaf-l">
          <rect x="340" y="112" width="135" height="328" fill="url(#es-wood)" stroke="#2b1309" stroke-width="2" />
          <rect x="356" y="132" width="103" height="128" rx="3" fill="none" stroke="#3a1b0e" stroke-width="3" opacity="0.6" />
          <rect x="356" y="285" width="103" height="135" rx="3" fill="none" stroke="#3a1b0e" stroke-width="3" opacity="0.6" />
          <rect x="452" y="272" width="16" height="5" rx="2" fill="#d9b25c" />
        </g>
        <g class="entrance-leaf entrance-leaf-r">
          <rect x="475" y="112" width="135" height="328" fill="url(#es-wood)" stroke="#2b1309" stroke-width="2" />
          <rect x="491" y="132" width="103" height="128" rx="3" fill="none" stroke="#3a1b0e" stroke-width="3" opacity="0.6" />
          <rect x="491" y="285" width="103" height="135" rx="3" fill="none" stroke="#3a1b0e" stroke-width="3" opacity="0.6" />
          <rect x="482" y="272" width="16" height="5" rx="2" fill="#d9b25c" />
        </g>
        <ellipse cx="475" cy="446" rx="190" ry="10" fill="url(#es-shadow)" />

        {/* access-control panel beside the door: its light shows the door state from the backend */}
        <ellipse cx="672" cy="352" rx="30" ry="6" fill="url(#es-shadow)" opacity="0.5" />
        <rect x="648" y="190" width="50" height="128" rx="6" fill="#141922" stroke="#05070b" stroke-width="2" />
        <rect x="655" y="198" width="36" height="56" rx="3" fill="url(#es-screen)" />
        <circle cx="673" cy="214" r="7" fill="none" stroke="#4fd8ff" stroke-width="1.5" opacity="0.9" />
        <rect x="661" y="230" width="24" height="3" rx="1" fill="#4fd8ff" opacity="0.6" />
        <rect x="661" y="238" width="18" height="3" rx="1" fill="#4fd8ff" opacity="0.4" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={657 + (i % 3) * 12} y={262 + Math.floor(i / 3) * 11} width="8" height="7" rx="1.5" fill="#2a3242" />
        ))}
        <circle cx="673" cy="306" r="4" fill={led} class="entrance-led" data-testid="entrance-led" />

        {/* wall screen */}
        <rect x="708" y="120" width="82" height="100" rx="3" fill="#0d1017" stroke="#05070b" stroke-width="2" />
        <rect x="712" y="124" width="74" height="92" fill="#121722" />

        {/* plant in a pot */}
        <ellipse cx="200" cy="452" rx="70" ry="10" fill="url(#es-shadow)" />
        <path d="M155 375 L245 375 L232 448 L168 448 Z" fill="#6e7380" />
        <path d="M155 375 L245 375 L243 386 L157 386 Z" fill="#848a97" />
        <g fill="url(#es-leaf)">
          {[-62, -44, -28, -14, 0, 14, 28, 44, 62].map((a, i) => (
            <path key={a} transform={`rotate(${a} 200 372)`} d={`M200 372 C ${188 - i % 2 * 6} ${300 - i % 3 * 18}, ${196} ${250 - i % 2 * 25}, 200 ${232 - (i % 3) * 14} C ${206} ${250 - i % 2 * 25}, ${212 + i % 2 * 6} ${300 - i % 3 * 18}, 200 372 Z`} opacity="0.95" />
          ))}
        </g>
        </g>
      </svg>
    </div>
  );
}
