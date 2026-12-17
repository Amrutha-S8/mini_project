/**
 * HoloScene - the animated holographic face scanner (Three.js r187, WebGL2).
 *
 * The head is a real scanned 3D model: "Infinite, 3D Head Scan" by Lee Perry-Smith
 * (CC BY 3.0, distributed with the three.js examples). It has 9,279 vertices / 17,684 triangles,
 * including forehead, eye sockets, brows, nose with nostrils, lips, chin, jaw, ears, neck and shoulders.
 * All holographic effects are shaders applied to that geometry.
 *
 * Framework-agnostic on purpose: React/R3F, Preact or plain DOM can mount it with `new HoloScene(el)`.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import * as S from "./shaders";

export type HoloTheme = "dark" | "light";
export type HoloStatus =
  | { state: "loading" }
  | { state: "ready"; vertices: number; triangles: number }
  | { state: "error"; message: string };

export interface HoloDebug {
  frame: number;
  webgl2: boolean;
  modelLoaded: boolean;
  vertices: number;
  triangles: number;
  boundingBox: { x: number; y: number; z: number };
  headRotationY: number;
  scanY: number;
  ringAngles: number[];
  platformAngles: number[];
}

/* Layout in world units (platform top = y 0). */
const HEAD_SCALE = 0.35;
const CHIN_Y_OBJ = -0.6; // object-space chin height of the scan
const CHIN_Y_WORLD = 0.86;
const HEAD_TOP_OBJ = 3.97;
const CLIP_Y_OBJ = -(CHIN_Y_WORLD - CHIN_Y_OBJ * HEAD_SCALE) / HEAD_SCALE; // platform top in object space
const EYE_L = new THREE.Vector3(-0.7, 1.45, 1.86);
const EYE_R = new THREE.Vector3(0.62, 1.45, 1.86);
const FLOOR_Y = -0.74;
/* platform proportions relative to the reference image */
const PK = 0.76;
const PKY = 0.78;
const TARGET = new THREE.Vector3(0, 0.45, 0);
const BASE_DISTANCE = 10.8;
const ELEVATION = THREE.MathUtils.degToRad(6.5);

type U = Record<string, THREE.IUniform>;

export class HoloScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private timer = new THREE.Timer();
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private active = true;
  private visible = true;
  private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  private theme: HoloTheme;
  private holoMaterials: THREE.ShaderMaterial[] = [];
  private solidMaterials: THREE.ShaderMaterial[] = [];
  private timeUniforms: THREE.IUniform[] = [];

  private headGroup = new THREE.Group();
  private headUniforms: U = {};
  private scanDisc!: THREE.Mesh;
  private scanning = false;
  private scanDiscMat!: THREE.ShaderMaterial;
  private rings: { mesh: THREE.Mesh; speed: number }[] = [];
  private platformLayers: { mesh: THREE.Object3D; speed: number }[] = [];
  private floorHalo?: THREE.Mesh;
  private floor!: Reflector;
  private pointsUniforms: THREE.IUniform[] = [];

  private elapsed = 0;
  private frame = 0;
  private stats = { vertices: 0, triangles: 0, box: new THREE.Vector3() };
  private intro = 0;

  constructor(container: HTMLElement, opts: { modelUrl: string; theme: HoloTheme; onStatus?: (s: HoloStatus) => void }) {
    this.container = container;
    this.theme = opts.theme;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.domElement.className = "block h-full w-full";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x000410);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.7, 0.15, 0.42);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.buildBackdrop();
    this.buildFloor();
    this.buildPlatform();
    this.buildHud();
    this.buildAmbientParticles();
    this.scene.add(this.headGroup);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    document.addEventListener("visibilitychange", this.onVisibility);

    this.applyTheme();
    opts.onStatus?.({ state: "loading" });
    this.loadHead(opts.modelUrl)
      .then(() => opts.onStatus?.({ state: "ready", vertices: this.stats.vertices, triangles: this.stats.triangles }))
      .catch((err: unknown) => {
        console.error(err);
        opts.onStatus?.({ state: "error", message: err instanceof Error ? err.message : String(err) });
      });

    this.timer.connect(document);
    this.renderer.setAnimationLoop(this.tick);
    (window as unknown as { __holoDebug?: () => HoloDebug }).__holoDebug = () => this.debug();
  }

  /* ------------------------------------------------------------------------ public API */

  setTheme(theme: HoloTheme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this.applyTheme();
  }

  /** Pause rendering while the dashboard is hidden (e.g. on a placeholder route). */
  setActive(active: boolean) {
    this.active = active;
  }

  /** The scanning beam is drawn only while face recognition really runs on a streaming camera (set by the Dashboard). */
  setScanning(scanning: boolean) {
    this.scanning = scanning;
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.timer.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose());
    });
    this.floor?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    delete (window as unknown as { __holoDebug?: unknown }).__holoDebug;
  }

  /* --------------------------------------------------------------------------- helpers */

  private holoMaterial(params: THREE.ShaderMaterialParameters & { uniforms: U }) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      ...params,
      uniforms: { uLight: { value: 0 }, ...params.uniforms },
    });
    if (mat.uniforms.uTime) this.timeUniforms.push(mat.uniforms.uTime);
    this.holoMaterials.push(mat);
    return mat;
  }

  private solidMaterial(params: THREE.ShaderMaterialParameters & { uniforms: U }) {
    const mat = new THREE.ShaderMaterial({ ...params, uniforms: { uLight: { value: 0 }, ...params.uniforms } });
    if (mat.uniforms.uTime) this.timeUniforms.push(mat.uniforms.uTime);
    this.solidMaterials.push(mat);
    return mat;
  }

  private applyTheme() {
    const light = this.theme === "light" ? 1 : 0;
    for (const m of this.holoMaterials) {
      m.uniforms.uLight.value = light;
      m.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      m.needsUpdate = true;
    }
    for (const m of this.solidMaterials) {
      m.uniforms.uLight.value = light;
      m.transparent = !!light;
      m.needsUpdate = true;
    }
    if (this.floor) (this.floor.material as THREE.ShaderMaterial).uniforms.uLight.value = light;
    (this.scene.background as THREE.Color).set(light ? 0xd6e2f7 : 0x000410);
    this.bloom.strength = light ? 0.18 : 0.7;
    this.bloom.threshold = light ? 0.85 : 0.42;
  }

  private onVisibility = () => {
    this.visible = document.visibilityState === "visible";
  };

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep the whole platform in view on narrow (mobile) stages.
    const halfV = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const halfH = Math.atan(Math.tan(halfV) * aspect);
    const needed = 2.35 / Math.tan(halfH);
    const dist = Math.max(BASE_DISTANCE, needed);
    this.camera.position.set(0, TARGET.y + Math.sin(ELEVATION) * dist, Math.cos(ELEVATION) * dist);
    this.camera.lookAt(TARGET);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    this.floor?.getRenderTarget().setSize(Math.round(w * pr * 0.5), Math.round(h * pr * 0.5));
    for (const u of this.pointsUniforms) u.value = pr;
  }

  /* ---------------------------------------------------------------------------- build */

  private buildBackdrop() {
    const mat = this.solidMaterial({
      vertexShader: S.uvVertex,
      fragmentShader: S.backdropFragment,
      uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector2(0, 1.6) }, uBase: { value: new THREE.Color(0x000410) } },
      depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(70, 34), mat);
    plane.position.set(0, 2, -9);
    plane.renderOrder = -10;
    this.scene.add(plane);
  }

  private buildFloor() {
    const floor = new Reflector(new THREE.PlaneGeometry(40, 40), {
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.003,
      multisample: 0,
      shader: {
        name: "HoloFloor",
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null },
          uTime: { value: 0 },
          uLight: { value: 0 },
          uFloorBase: { value: new THREE.Color(0x000a26) },
          uBase: { value: new THREE.Color(0x000410) },
        },
        vertexShader: S.floorVertex,
        fragmentShader: S.floorFragment,
      },
    });
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    // Reflect the platform and lights only: hide the head bust while the mirror view renders.
    const reflect = floor.onBeforeRender.bind(floor);
    floor.onBeforeRender = (...args: Parameters<typeof reflect>) => {
      const head = this.headGroup.visible;
      const disc = this.scanDisc?.visible ?? false;
      this.headGroup.visible = false;
      if (this.scanDisc) this.scanDisc.visible = false;
      reflect(...args);
      this.headGroup.visible = head;
      if (this.scanDisc) this.scanDisc.visible = disc;
    };
    this.timeUniforms.push((floor.material as THREE.ShaderMaterial).uniforms.uTime);
    this.floor = floor;
    this.scene.add(floor);
  }

  private buildPlatform() {
    const group = new THREE.Group();
    // [radius, top y, height, rotation speed, edge colour, bottom colour, purple accent]
    const layers: [number, number, number, number, number, number, number][] = [
      [1.2, 0.0, 0.12, 0.22, 0x5fd8ff, 0x2a6bff, 1],
      [1.42, -0.14, 0.17, -0.15, 0x47b6ff, 0x7b5cff, 0],
      [1.62, -0.33, 0.2, 0.1, 0x3d9bff, 0x2f7dff, 1],
      [1.86, -0.55, 0.4, -0.07, 0x6fe6ff, 0x7b5cff, 0],
    ].map(([r, top, h, ...rest]) => [r * PK, top * PKY, h * PKY, ...rest] as [number, number, number, number, number, number, number]);
    layers.forEach(([r, top, h, speed, edge, edge2, accent], i) => {
      const layer = new THREE.Group();
      const side = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.01, h, 128, 1, true),
        this.solidMaterial({
          vertexShader: S.uvVertex,
          fragmentShader: S.platformSideFragment,
          uniforms: {
            uTime: { value: 0 },
            uSpeed: { value: 0.9 + i * 0.35 },
            uEdge: { value: new THREE.Color(edge) },
            uEdge2: { value: new THREE.Color(edge2) },
          },
        }),
      );
      side.position.y = top - h / 2;
      const cap = new THREE.Mesh(
        new THREE.CircleGeometry(r, 128),
        this.solidMaterial({
          vertexShader: S.uvVertex,
          fragmentShader: S.platformTopFragment,
          uniforms: { uTime: { value: 0 }, uAccent: { value: accent }, uBright: { value: i === 0 ? 1.2 : 0.8 } },
        }),
      );
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = top;
      layer.add(side, cap);
      group.add(layer);
      this.platformLayers.push({ mesh: layer, speed });
    });

    // Glowing, slowly rotating floor ring around the base
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(4.9 * PK, 4.9 * PK),
      this.holoMaterial({
        vertexShader: S.uvVertex,
        fragmentShader: S.ringFragment,
        uniforms: {
          uColor: { value: new THREE.Color(0x45c8ff) },
          uRadius: { value: 0.92 },
          uWidth: { value: 0.012 },
          uSegments: { value: 120 },
          uDuty: { value: 0.55 },
          uArcs: { value: 0 },
          uArcLen: { value: 1 },
          uOpacity: { value: 1 },
          uTicks: { value: 0 },
        },
      }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = FLOOR_Y + 0.01;
    group.add(halo);
    this.floorHalo = halo;

    // Upward light from the platform centre
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.85, 1.3, 64, 1, true),
      this.holoMaterial({ vertexShader: S.uvVertex, fragmentShader: S.beamFragment, uniforms: { uTime: { value: 0 } }, side: THREE.DoubleSide }),
    );
    beam.position.y = 0.65;
    group.add(beam);

    this.scene.add(group);
  }

  private ringMaterial(color: number, radius: number, width: number, extra: Partial<Record<string, number>> = {}) {
    return this.holoMaterial({
      vertexShader: S.uvVertex,
      fragmentShader: S.ringFragment,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uRadius: { value: radius },
        uWidth: { value: width },
        uSegments: { value: extra.segments ?? 0 },
        uDuty: { value: extra.duty ?? 1 },
        uArcs: { value: extra.arcs ?? 0 },
        uArcLen: { value: extra.arcLen ?? 1 },
        uOpacity: { value: extra.opacity ?? 1 },
        uTicks: { value: extra.ticks ?? 0 },
      },
    });
  }

  private buildHud() {
    const center = new THREE.Vector3(0, 1.55, -1.3);
    const defs: { color: number; r: number; w: number; speed: number; extra?: Partial<Record<string, number>> }[] = [
      { color: 0x3f9dff, r: 0.92, w: 0.004, speed: 0.12, extra: { opacity: 0.9, ticks: 120 } },
      { color: 0x5fd8ff, r: 0.86, w: 0.007, speed: -0.32, extra: { arcs: 3, arcLen: 0.2, opacity: 1.2 } },
      { color: 0x7b5cff, r: 0.97, w: 0.004, speed: 0.22, extra: { segments: 90, duty: 0.5, opacity: 0.9 } },
      { color: 0x5fd8ff, r: 0.78, w: 0.003, speed: -0.08, extra: { segments: 36, duty: 0.7, opacity: 0.6 } },
      { color: 0x9fe8ff, r: 0.995, w: 0.006, speed: 0.45, extra: { arcs: 2, arcLen: 0.06, opacity: 1.4 } },
      { color: 0x2f7dff, r: 0.7, w: 0.0025, speed: 0.18, extra: { ticks: 72, opacity: 0.55 } },
      { color: 0x7b5cff, r: 0.9, w: 0.005, speed: -0.55, extra: { arcs: 4, arcLen: 0.08, opacity: 1.0 } },
    ];
    for (const d of defs) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), this.ringMaterial(d.color, d.r, d.w, d.extra));
      mesh.position.copy(center);
      mesh.renderOrder = -2;
      this.scene.add(mesh);
      this.rings.push({ mesh, speed: d.speed });
    }

    const size = new THREE.Vector2(3.9, 3.05);
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(size.x, size.y),
      this.holoMaterial({ vertexShader: S.uvVertex, fragmentShader: S.frameFragment, uniforms: { uSize: { value: size }, uTime: { value: 0 } } }),
    );
    frame.position.set(0, 1.42, -1.6);
    frame.renderOrder = -3;
    this.scene.add(frame);

    // Scanning beam disc (horizontal) - follows the scan height
    this.scanDiscMat = this.holoMaterial({ vertexShader: S.uvVertex, fragmentShader: S.scanDiscFragment, uniforms: { uAlpha: { value: 1 } } });
    this.scanDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), this.scanDiscMat);
    this.scanDisc.rotation.x = -Math.PI / 2;
    this.scanDisc.renderOrder = 6;
    this.scanDisc.visible = false; // shown once the head has loaded
    this.scene.add(this.scanDisc);
  }

  private buildAmbientParticles() {
    const count = 520;
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      seeds[i * 4] = 0.9 + Math.random() * 1.9;
      seeds[i * 4 + 1] = Math.random() * Math.PI * 2;
      seeds[i * 4 + 2] = Math.random() * 3.8;
      seeds[i * 4 + 3] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
    const pr = { value: this.renderer.getPixelRatio() };
    this.pointsUniforms.push(pr);
    const pts = new THREE.Points(geo, this.holoMaterial({ vertexShader: S.ambientVertex, fragmentShader: S.pointsFragment, uniforms: { uTime: { value: 0 }, uPixelRatio: pr } }));
    pts.frustumCulled = false;
    pts.renderOrder = 7;
    this.scene.add(pts);
  }

  private async loadHead(url: string) {
    const gltf = await new GLTFLoader().loadAsync(url);
    if (this.disposed) return;
    let source: THREE.Mesh | undefined;
    gltf.scene.traverse((o) => {
      if (!source && (o as THREE.Mesh).isMesh) source = o as THREE.Mesh;
    });
    if (!source) throw new Error("Head model contains no mesh");

    const raw = source.geometry.clone();
    raw.deleteAttribute("uv");
    raw.deleteAttribute("normal");
    // The scan has duplicated vertices along its texture seam; weld them so normals (and the fresnel glow) are smooth.
    const geometry = mergeVertices(raw, 1e-4);
    raw.dispose();
    // Narrow the shoulders a little so the bust sits on the platform like the reference.
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.smoothstep(-y, 0.9, 2.3);
      // slightly slimmer face/skull, narrower shoulders
      pos.setX(i, pos.getX(i) * 0.95 * (1 - 0.52 * t));
      pos.setZ(i, pos.getZ(i) * (1 - 0.18 * t));
      // shorten the neck: compress everything below the chin
      if (y < CHIN_Y_OBJ) pos.setY(i, CHIN_Y_OBJ + (y - CHIN_Y_OBJ) * 0.8);
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();

    this.stats.vertices = pos.count;
    this.stats.triangles = (geometry.index ? geometry.index.count : pos.count) / 3;
    geometry.boundingBox!.getSize(this.stats.box);

    this.headUniforms = {
      uTime: { value: 0 },
      uScanY: { value: 3 },
      uScanAlpha: { value: 1 },
      uClipY: { value: CLIP_Y_OBJ },
      uIntro: { value: 0 },
      uEyeL: { value: EYE_L },
      uEyeR: { value: EYE_R },
    };
    const shared = this.headUniforms;

    // 1. depth-only occluder so the far side of the hologram does not show through
    const occluder = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    );
    occluder.renderOrder = 1;

    // 2. translucent shell with fresnel rim, surface contour grid, scan band and glowing eyes
    const shell = new THREE.Mesh(geometry, this.holoMaterial({ vertexShader: S.headVertex, fragmentShader: S.headShellFragment, uniforms: shared }));
    shell.renderOrder = 2;

    // 3. dense wireframe of the real triangle mesh
    const wire = new THREE.Mesh(
      geometry,
      this.holoMaterial({ vertexShader: S.headVertex, fragmentShader: S.headWireFragment, uniforms: shared, wireframe: true }),
    );
    wire.renderOrder = 3;

    // 4. glowing particles sampled on the surface
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
    const n = 9000;
    const ptsPos = new Float32Array(n * 3);
    const rnd = new Float32Array(n);
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      sampler.sample(p);
      ptsPos.set([p.x, p.y, p.z], i * 3);
      rnd[i] = Math.random();
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(ptsPos, 3));
    pg.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1));
    const pr = { value: this.renderer.getPixelRatio() };
    this.pointsUniforms.push(pr);
    const pts = new THREE.Points(
      pg,
      this.holoMaterial({
        vertexShader: S.surfacePointsVertex,
        fragmentShader: S.pointsFragment,
        uniforms: { ...shared, uPixelRatio: pr },
      }),
    );
    pts.renderOrder = 4;
    pts.frustumCulled = false;

    // 5. eye glints (sprites slightly in front of the modelled eyes)
    const glint = this.makeGlowTexture();
    for (const e of [EYE_L, EYE_R]) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glint, color: 0x9be8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
      );
      s.position.set(e.x, e.y, e.z + 0.12);
      s.scale.setScalar(0.42);
      s.renderOrder = 5;
      s.name = "eye-glint";
      this.headGroup.add(s);
    }

    const holder = new THREE.Group();
    holder.add(occluder, shell, wire, pts);
    this.headGroup.add(holder);
    this.headGroup.scale.setScalar(HEAD_SCALE);
    this.headGroup.position.set(0.04, CHIN_Y_WORLD - CHIN_Y_OBJ * HEAD_SCALE, 0);
    this.scanDisc.visible = true;
    this.applyTheme();
  }

  private makeGlowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.25, "rgba(140,220,255,0.65)");
    grd.addColorStop(1, "rgba(0,80,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ----------------------------------------------------------------------------- loop */

  private tick = (time?: number) => {
    this.timer.update(time);
    if (!this.active || !this.visible) return;
    const dt = Math.min(this.timer.getDelta(), 0.1) * (this.reducedMotion ? 0.35 : 1);
    this.elapsed += dt;
    const t = this.elapsed;
    this.frame++;

    for (const u of this.timeUniforms) u.value = t;

    // Head: slow left/right turn with a slight nod
    if (this.headUniforms.uIntro) {
      this.intro = Math.min(1, this.intro + dt / 2.4);
      this.headUniforms.uIntro.value = this.intro;
      this.headGroup.rotation.y = Math.sin(t * 0.42) * 0.52;
      this.headGroup.rotation.x = Math.sin(t * 0.31) * 0.035;

      // Scanning beam: forehead -> chin, then fades and restarts
      const cycle = 4.2;
      const ph = (t % cycle) / cycle;
      const move = Math.min(ph / 0.82, 1);
      const eased = move < 0.5 ? 2 * move * move : 1 - Math.pow(-2 * move + 2, 2) / 2;
      const scanY = THREE.MathUtils.lerp(HEAD_TOP_OBJ - 0.35, CHIN_Y_OBJ - 0.15, eased);
      const alpha = ph < 0.06 ? ph / 0.06 : ph > 0.82 ? Math.max(0, 1 - (ph - 0.82) / 0.12) : 1;
      this.headUniforms.uScanY.value = scanY;
      this.headUniforms.uScanAlpha.value = this.scanning ? alpha : 0;
      this.scanDisc.visible = this.scanning;
      this.scanDisc.position.set(this.headGroup.position.x, this.headGroup.position.y + scanY * HEAD_SCALE, 0.15);
      this.scanDisc.scale.setScalar(scanY < 0.3 ? 0.8 : 1);
      this.scanDiscMat.uniforms.uAlpha.value = alpha * 0.45;

      const glow = 0.36 + Math.sin(t * 3.2) * 0.06;
      this.headGroup.children.forEach((c) => {
        if (c.name === "eye-glint") c.scale.setScalar(glow * this.intro);
      });
    }

    for (const r of this.rings) r.mesh.rotation.z += r.speed * dt;
    for (const l of this.platformLayers) l.mesh.rotation.y += l.speed * dt;
    // the floor halo is a flat plane rotated -90deg on X, so it spins around its local Z (the floor normal)
    if (this.floorHalo) this.floorHalo.rotation.z += 0.05 * dt;

    this.composer.render();
  };

  private debug(): HoloDebug {
    const gl = this.renderer.getContext();
    return {
      frame: this.frame,
      webgl2: typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext,
      modelLoaded: this.stats.vertices > 0,
      vertices: this.stats.vertices,
      triangles: this.stats.triangles,
      boundingBox: { x: +this.stats.box.x.toFixed(2), y: +this.stats.box.y.toFixed(2), z: +this.stats.box.z.toFixed(2) },
      headRotationY: +this.headGroup.rotation.y.toFixed(4),
      scanY: +(this.headUniforms.uScanY?.value ?? 0).toFixed(4),
      ringAngles: this.rings.map((r) => +r.mesh.rotation.z.toFixed(4)),
      platformAngles: this.platformLayers.map((l) => +(l.mesh.rotation.y || l.mesh.rotation.z).toFixed(4)),
    };
  }
}
