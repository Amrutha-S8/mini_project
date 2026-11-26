/**
 * GLSL for the holographic scanner.
 *
 * Every hologram shader writes through `holoOut()`, which returns additive-friendly colour in the
 * dark theme and a translucent deep-blue colour (normal blending) in the light theme.
 */

const holoOut = /* glsl */ `
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }
`;

const gridLine = /* glsl */ `
  float gridLine(float v, float width) {
    float d = abs(fract(v - 0.5) - 0.5);
    float fw = max(fwidth(v), 1e-4);
    return 1.0 - smoothstep(width * fw, (width + 1.25) * fw, d);
  }
`;

/* ------------------------------------------------------------------ head (real GLB geometry) */

export const headVertex = /* glsl */ `
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vObj = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const headCommon = /* glsl */ `
  uniform float uTime;
  uniform float uScanY;      // object-space height of the scanning beam
  uniform float uScanAlpha;
  uniform float uClipY;      // object-space height of the platform top
  uniform float uIntro;      // 0..1 boot-up
  uniform vec3 uEyeL;
  uniform vec3 uEyeR;
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vV;
  ${holoOut}
  ${gridLine}

  float scanBand(float y) {
    float dy = y - uScanY;
    return exp(-dy * dy / 0.0022) * uScanAlpha;
  }
  float scanTrail(float y) {
    float dy = y - uScanY;
    return (dy > 0.0 ? exp(-dy * 3.0) : exp(dy * 16.0)) * uScanAlpha;
  }
  float eyeMask(out float ring) {
    float d = min(length(vObj - uEyeL), length(vObj - uEyeR));
    ring = 1.0 - smoothstep(0.0, 0.035, abs(d - 0.2));
    return smoothstep(0.17, 0.045, d);
  }
  float introMask() {
    // boot-up reveal sweeps from the shoulders to the crown
    float h = mix(uClipY - 0.2, 4.2, uIntro);
    return smoothstep(h + 0.25, h - 0.25, vObj.y);
  }
`;

export const headShellFragment = /* glsl */ `
  ${headCommon}
  void main() {
    if (vObj.y < uClipY) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(vV);
    float facing = abs(dot(n, v));
    float fres = pow(1.0 - facing, 2.2);
    float key = max(dot(n, normalize(vec3(0.35, 0.55, 0.75))), 0.0);   // fake key light to read the features

    // Contour grid that follows the real surface: latitude rings + meridians around the neck axis
    float lat = gridLine(vObj.y * 9.0, 0.4);
    float lon = gridLine(atan(vObj.x, vObj.z) * 10.0, 0.4);
    float grid = max(lat, lon);

    float pulse = 0.62 + 0.38 * sin(uTime * 2.1 - vObj.y * 1.7);
    float band = scanBand(vObj.y);
    float trail = scanTrail(vObj.y);
    float ring;
    float iris = eyeMask(ring);
    float eyePulse = 0.75 + 0.25 * sin(uTime * 3.2);

    vec3 deep = vec3(0.03, 0.16, 0.62);
    vec3 cyan = vec3(0.22, 0.72, 1.0);
    vec3 white = vec3(0.72, 0.94, 1.0);

    vec3 col = deep * (0.06 + 0.30 * key) + cyan * fres * 0.6;
    col += cyan * grid * (0.16 + 0.30 * key + 0.35 * fres) * pulse;
    vec3 beam = vec3(0.18, 0.62, 1.0);
    col += beam * band * (0.16 + 0.55 * grid) + white * band * grid * 0.18 + cyan * trail * (0.02 + 0.22 * grid);
    col += white * (iris * 2.4 + ring * 0.9) * eyePulse;

    float baseGlow = 1.0 - smoothstep(uClipY, uClipY + 0.9, vObj.y);
    col += cyan * baseGlow * 0.35;

    // keep the crown from blowing out (grazing fresnel + scan start)
    col *= mix(1.0, 0.55, smoothstep(2.6, 3.9, vObj.y));
    col *= introMask();
    gl_FragColor = holoOut(col);
  }
`;

export const headWireFragment = /* glsl */ `
  ${headCommon}
  void main() {
    if (vObj.y < uClipY) discard;
    vec3 n = normalize(vN);
    float facing = abs(dot(n, normalize(vV)));
    float fres = pow(1.0 - facing, 1.6);
    float key = max(dot(n, normalize(vec3(0.35, 0.55, 0.75))), 0.0);
    float pulse = 0.55 + 0.45 * sin(uTime * 1.6 + vObj.y * 2.4 - vObj.x * 1.3);
    float band = scanBand(vObj.y);
    float trail = scanTrail(vObj.y);
    vec3 cyan = vec3(0.18, 0.62, 1.0);
    vec3 col = cyan * (0.02 + 0.05 * key + 0.11 * fres) * pulse;
    col += vec3(0.25, 0.7, 1.0) * (band * 0.32 + trail * 0.06);
    col *= mix(1.0, 0.55, smoothstep(2.6, 3.9, vObj.y));
    col *= introMask();
    gl_FragColor = holoOut(col);
  }
`;

/* ------------------------------------------------------------- surface particles on the mesh */

export const surfacePointsVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScanY;
  uniform float uScanAlpha;
  uniform float uIntro;
  uniform float uClipY;
  attribute float aRandom;
  varying float vAlpha;
  varying float vScan;
  void main() {
    vec3 pos = position;
    // Particle wobble + scatter-in technique adapted from keldevca/Particle-face-webgl (MIT)
    float f = 0.7 + aRandom * 0.4;
    float amp = 0.006 + aRandom * 0.008;
    pos.x += sin(uTime * f + aRandom * 6.28) * amp;
    pos.y += cos(uTime * f * 0.8 + aRandom * 3.14) * amp;
    pos.z += sin(uTime * f * 0.6 + aRandom * 1.57) * amp;

    float p = clamp((uIntro - aRandom * 0.45) / 0.55, 0.0, 1.0);
    p = p * p * (3.0 - 2.0 * p);
    vec3 scatter = vec3(sin(aRandom * 123.0) * 9.0, -6.0 - aRandom * 6.0, cos(aRandom * 321.0) * 9.0);
    pos = mix(scatter, pos, p);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float dy = position.y - uScanY;
    vScan = exp(-dy * dy / 0.006) * uScanAlpha * 0.5;
    vAlpha = (0.35 + 0.65 * fract(aRandom * 17.0 + uTime * 0.35)) * step(uClipY, position.y);
    gl_PointSize = clamp((1.2 + aRandom * 1.3 + vScan * 1.0) * uPixelRatio * (11.0 / -mv.z), 1.0, 7.0);
    gl_Position = projectionMatrix * mv;
  }
`;

export const pointsFragment = /* glsl */ `
  varying float vAlpha;
  varying float vScan;
  ${holoOut}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    vec3 col = mix(vec3(0.3, 0.75, 1.0), vec3(0.85, 0.97, 1.0), vScan) * a * vAlpha * (0.38 + vScan * 0.6);
    gl_FragColor = holoOut(col);
  }
`;

/* -------------------------------------------------------------- floating ambient particles */

export const ambientVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute vec4 aSeed;   // radius, angle, height, speed
  varying float vAlpha;
  varying float vScan;
  void main() {
    float ang = aSeed.y + uTime * (0.08 + aSeed.w * 0.12);
    float h = mod(aSeed.z + uTime * (0.05 + aSeed.w * 0.12), 3.8);
    vec3 pos = vec3(cos(ang) * aSeed.x, h - 0.2, sin(ang) * aSeed.x * 0.75);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vAlpha = smoothstep(0.0, 0.6, h) * smoothstep(3.8, 2.6, h) * (0.4 + 0.6 * sin(uTime * (1.0 + aSeed.w * 2.0) + aSeed.y * 9.0) * 0.5 + 0.3);
    vScan = 0.0;
    gl_PointSize = clamp((1.4 + aSeed.w * 2.6) * uPixelRatio * (11.0 / -mv.z), 1.0, 8.0);
    gl_Position = projectionMatrix * mv;
  }
`;

/* ----------------------------------------------------------------------- generic UV shaders */

export const uvVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

/** Rotating HUD ring drawn on a square plane (polar coordinates). */
export const ringFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uRadius;
  uniform float uWidth;
  uniform float uSegments;
  uniform float uDuty;
  uniform float uArcs;
  uniform float uArcLen;
  uniform float uOpacity;
  uniform float uTicks;
  varying vec2 vUv;
  ${holoOut}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float an = atan(p.y, p.x) / 6.2831853 + 0.5;
    float aa = fwidth(r) * 1.5;
    float ring = 1.0 - smoothstep(uWidth, uWidth + aa, abs(r - uRadius));
    float seg = uSegments > 0.0 ? step(fract(an * uSegments), uDuty) : 1.0;
    float arcs = uArcs > 0.0 ? step(fract(an * uArcs), uArcLen) : 1.0;
    float ticks = uTicks > 0.0
      ? step(fract(an * uTicks), 0.25) * (1.0 - smoothstep(0.0, aa + 0.012, abs(r - (uRadius - uWidth - 0.03)))) * 0.7
      : 0.0;
    float glow = exp(-abs(r - uRadius) * 30.0) * 0.4;
    float v = (ring * seg + glow) * arcs + ticks * arcs;
    gl_FragColor = holoOut(uColor * v * uOpacity);
  }
`;

/** Rectangular HUD frame with corner brackets and side indicator bars. */
export const frameFragment = /* glsl */ `
  uniform vec2 uSize;
  uniform float uTime;
  varying vec2 vUv;
  ${holoOut}
  void main() {
    vec2 p = vUv * uSize;
    float dx = min(p.x, uSize.x - p.x);
    float dy = min(p.y, uSize.y - p.y);
    float d = min(dx, dy);
    float aa = fwidth(d) * 1.5;
    float line = 1.0 - smoothstep(0.012, 0.012 + aa, d);
    float L = 0.34;
    float corner = step(dx, L) * step(dy, L);
    float bracket = (1.0 - smoothstep(0.022, 0.022 + aa, d)) * corner;
    // side bars (left / right, centred)
    float side = step(abs(p.y - uSize.y * 0.5), 0.32) * step(abs(dx - 0.06), 0.018);
    float sideDash = step(fract(p.y * 9.0 - uTime * 0.8), 0.6);
    // faint inner tint
    float inner = 0.03 * (1.0 - smoothstep(0.0, 1.2, d));
    vec3 c = vec3(0.25, 0.7, 1.0);
    vec3 col = c * (line * 0.22 + bracket * 1.3 + side * sideDash * 0.9 + inner);
    gl_FragColor = holoOut(col);
  }
`;

/** Platform top surface: concentric rings, ticks, outward light pulses, comet runners. */
export const platformTopFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAccent;     // 0 = cyan, 1 = add purple accent ring
  uniform float uBright;
  varying vec2 vUv;
  ${holoOut}
  ${gridLine}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    vec3 cyan = vec3(0.25, 0.78, 1.0);
    vec3 blue = vec3(0.12, 0.38, 1.0);
    vec3 purple = vec3(0.55, 0.3, 1.0);
    float rings = gridLine(r * 7.0, 0.3) * 0.22;
    float ticks = step(fract(a / 6.2831853 * 72.0), 0.4) * step(0.84, r) * step(r, 0.92) * 0.4;
    float edge = smoothstep(0.93, 1.0, r) * 0.9;
    float center = exp(-r * r * 9.0) * 0.7;
    float wave = (1.0 - smoothstep(0.0, 0.035, abs(r - fract(uTime * 0.32)))) * (1.0 - r) * 0.8;
    float comet = pow(max(0.0, cos(a - uTime * 1.4)), 60.0) * (1.0 - smoothstep(0.0, 0.04, abs(r - 0.72))) * 1.6;
    float accent = uAccent * (1.0 - smoothstep(0.0, 0.025, abs(r - 0.6))) * (0.6 + 0.4 * sin(uTime * 2.0 + a * 3.0));
    vec3 col = vec3(0.01, 0.03, 0.10);
    col += cyan * (rings + ticks + edge) * uBright + blue * center + cyan * (wave + comet) + purple * accent;
    gl_FragColor = holoOut(col);
    if (uLight < 0.5) gl_FragColor.a = 1.0;
  }
`;

/** Platform sides: glowing top/bottom edges, segment stripes and a running light pulse. */
export const platformSideFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform vec3 uEdge;
  uniform vec3 uEdge2;
  varying vec2 vUv;
  ${holoOut}
  void main() {
    float y = vUv.y;
    float a = vUv.x * 6.2831853;
    float top = smoothstep(0.8, 1.0, y);
    float bottom = smoothstep(0.3, 0.0, y);
    float stripes = step(fract(vUv.x * 64.0), 0.45) * step(0.38, y) * step(y, 0.62) * 0.22;
    float comet = pow(max(0.0, cos(a - uTime * uSpeed)), 24.0);
    vec3 col = vec3(0.012, 0.035, 0.11);
    col += uEdge * (top * 0.75 + stripes) + uEdge2 * bottom * 0.5 + uEdge * comet * (0.5 + top);
    gl_FragColor = holoOut(col);
    if (uLight < 0.5) gl_FragColor.a = 1.0;
  }
`;

/** Soft upward light from the platform centre. */
export const beamFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  ${holoOut}
  void main() {
    float y = vUv.y;
    float fall = pow(1.0 - y, 2.2);
    float stripes = 0.65 + 0.35 * step(fract(y * 7.0 - uTime * 0.5), 0.5);
    float seams = 0.6 + 0.4 * pow(abs(sin(vUv.x * 3.14159 * 24.0)), 8.0);
    vec3 col = vec3(0.16, 0.5, 1.0) * fall * stripes * seams * 0.07;
    gl_FragColor = holoOut(col);
  }
`;

/** Horizontal scanning beam disc that follows the scan height. */
export const scanDiscFragment = /* glsl */ `
  uniform float uAlpha;
  varying vec2 vUv;
  ${holoOut}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float rim = exp(-pow((r - 0.62) / 0.05, 2.0));
    float fill = exp(-r * r * 3.5) * 0.18;
    float outer = exp(-pow((r - 0.86) / 0.015, 2.0)) * 0.5;
    vec3 col = vec3(0.4, 0.85, 1.0) * (rim * 0.9 + fill + outer) * uAlpha;
    gl_FragColor = holoOut(col);
  }
`;

/** Backdrop: radial glow, light shafts and twinkling specks. */
export const backdropFragment = /* glsl */ `
  uniform float uTime;
  uniform vec2 uCenter;
  uniform vec3 uBase;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${holoOut}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 p = vWorld.xy - uCenter;
    float glow = exp(-dot(p * vec2(0.22, 0.3), p * vec2(0.22, 0.3)) * 2.0);
    float shafts = pow(abs(sin(vWorld.x * 2.3 + sin(vWorld.x * 0.6 + uTime * 0.15) * 2.0)), 60.0)
                 * exp(-abs(p.y) * 0.35) * exp(-abs(p.x) * 0.16);
    vec2 cell = floor(vWorld.xy * 3.0);
    float h = hash(cell);
    vec2 f = fract(vWorld.xy * 3.0) - 0.5;
    float speck = step(0.965, h) * smoothstep(0.12, 0.0, length(f)) * (0.5 + 0.5 * sin(uTime * (1.0 + h * 3.0) + h * 40.0));
    float beams = pow(abs(sin(vWorld.x * 0.9 + 0.4)), 140.0) * exp(-abs(p.x) * 0.22) * (0.7 + 0.3 * sin(uTime * 0.8 + vWorld.x));
    // keep streaks out from behind the head so they don't read as a line through the face
    float clearCenter = smoothstep(1.3, 2.4, abs(vWorld.x));
    shafts *= clearCenter;
    beams *= clearCenter;
    float flare = exp(-abs(p.y) * 3.0) * exp(-abs(p.x) * 0.35) * 0.08;
    vec3 col = uBase + vec3(0.02, 0.06, 0.2) * glow * 0.12 + vec3(0.12, 0.42, 1.0) * (shafts * 0.9 + beams * 1.1) * (0.4 + glow)
             + vec3(0.1, 0.35, 0.95) * flare + vec3(0.4, 0.7, 1.0) * speck * 0.8 * glow;
    if (uLight > 0.5) {
      gl_FragColor = vec4(mix(vec3(0.78, 0.85, 0.97), vec3(0.92, 0.95, 1.0), glow) - vec3(0.15, 0.1, 0.0) * shafts, 1.0);
      return;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Reflective floor: Reflector texture + perspective grid + travelling light pulses. */
export const floorVertex = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vUvProj;
  varying vec3 vWorld;
  void main() {
    vUvProj = textureMatrix * vec4(position, 1.0);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const floorFragment = /* glsl */ `
  uniform vec3 color;
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uLight;
  uniform vec3 uFloorBase;
  uniform vec3 uBase;
  varying vec4 vUvProj;
  varying vec3 vWorld;
  ${gridLine}
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vec2 p = vWorld.xz;
    float r = length(p);
    vec3 refl = texture2DProj(tDiffuse, vUvProj).rgb;
    float fade = exp(-r * 0.2);
    float gx = gridLine(p.x * 1.4, 0.3);
    float gz = gridLine(p.y * 1.4, 0.3);
    float grid = max(gx, gz);
    // light pulses travelling outward along the grid lines
    float lane = floor(p.x * 1.4 + 0.5);
    float runner = smoothstep(0.92, 1.0, fract(p.y * 0.18 - uTime * 0.35 + hash(lane) * 7.0)) * gx;
    float laneZ = floor(p.y * 1.4 + 0.5);
    float runnerX = smoothstep(0.94, 1.0, fract(abs(p.x) * 0.2 - uTime * 0.3 + hash(laneZ + 31.0) * 5.0)) * gz;
    float halo = exp(-pow(max(r - 1.45, 0.0), 2.0) * 1.5) * smoothstep(1.2, 1.5, r) * 0.35;
    float underGlow = exp(-r * r * 0.35) * 0.14;
    vec3 blue = vec3(0.12, 0.42, 1.0);
    // #000A26 floor fading into the #000410 main background towards the horizon
    vec3 col = mix(uFloorBase, uBase, smoothstep(1.2, 3.5, r)) + refl * 0.04 * smoothstep(5.0, 1.0, r);
    col += blue * grid * 0.2 * fade + vec3(0.35, 0.8, 1.0) * (runner + runnerX) * 0.9 * fade;
    col += vec3(0.3, 0.75, 1.0) * halo + blue * underGlow;
    if (uLight > 0.5) {
      vec3 base = vec3(0.80, 0.86, 0.97);
      float ink = clamp(grid * 0.35 * fade + (runner + runnerX) * 0.6 * fade + halo * 0.6, 0.0, 1.0);
      vec3 c = mix(base, vec3(0.1, 0.35, 0.9), ink) - vec3(0.25) * (1.0 - clamp(dot(refl, vec3(0.33)) * 2.0, 0.0, 1.0)) * 0.0;
      gl_FragColor = vec4(mix(c, refl, 0.25 * smoothstep(5.0, 1.0, r)), 1.0);
      return;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;
