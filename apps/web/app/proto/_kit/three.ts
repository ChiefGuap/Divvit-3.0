/* Shared 3D pieces for the homepage prototypes (/proto/*): renderer and light,
   a lidded paper cup with the hero film's proportions, the sleeve artwork, and
   a sleeve that really unrolls.

   Units: 1 = the cup's rim width. Prototype code: delete with app/proto. */

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import QRCode from "qrcode";

export const CUP = { h: 1.4, rb: 0.37, rt: 0.5 };
export const rAt = (y: number) => CUP.rb + ((CUP.rt - CUP.rb) * y) / CUP.h;
/** Where the sleeve sits on the cup, bottom and top. */
export const SLV = { y0: 0.27, y1: 1.2, off: 0.014 };
export const LILAC = "#ddcffa", INK = "#4a2a9c";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function seeded(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type SceneHandle = {
  /** story position: 0 = first step, 1 = second, fractions in between */
  setT(t: number): void;
  resize(w: number, h: number): void;
  /** draws a frame; returns true while something is still moving */
  render(now: number): boolean;
  dispose(): void;
};

/** Everything created through `own` is freed on dispose. */
export function studio(canvas: HTMLCanvasElement, o: { key?: number; keyColor?: number; env?: number; exposure?: number; shadow?: number; area?: number; keyPos?: [number, number, number]; fov?: number } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => (owned.push(x), x);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = own(pm.fromScene(new RoomEnvironment(), 0.04).texture);
  scene.environmentIntensity = o.env ?? 0.55;
  pm.dispose();

  const camera = new THREE.PerspectiveCamera(o.fov ?? 30, 1, 0.1, 80);
  const key = new THREE.DirectionalLight(o.keyColor ?? 0xfff4e6, o.key ?? 2.2);
  key.position.set(...(o.keyPos ?? [-3, 5, 4]));
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const a = o.area ?? 3;
  Object.assign(key.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 0.5, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = o.shadow ?? 5;
  scene.add(key, key.target);

  return {
    renderer, scene, camera, key, own,
    aniso: renderer.capabilities.getMaxAnisotropy(),
    size(w: number, h: number) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); },
    /** slide the picture inside the frame: x, y are fractions of the frame (+x right, +y up) */
    shift(x: number, y: number) {
      const s = renderer.getSize(new THREE.Vector2());
      camera.setViewOffset(s.x, s.y, -x * s.x, y * s.y, s.x, s.y);
    },
    dispose() { owned.forEach((x) => x.dispose()); renderer.dispose(); },
  };
}
export type Studio = ReturnType<typeof studio>;

/* ------------------------------------------------------------------ artwork */

export const ART_W = 3000, ART_H = 1020;
export type Art = { name: string; line: string; base?: string; ink?: string; font?: string; qr?: boolean; sides?: boolean; /** 0: not printed yet, 1: everything but the code */ stage?: 0 | 1 };

export async function loadFonts() {
  await Promise.all(["700 100px Outfit", "600 60px Outfit", "italic 400 100px 'Instrument Serif'", "400 100px 'Archivo Black'", "800 100px 'Bricolage Grotesque'", "800 100px 'JetBrains Mono'"]
    .map((f) => document.fonts.load(f, "Divvit").catch(() => [])));
}

function wrapTwo(x: CanvasRenderingContext2D, text: string, max: number) {
  if (x.measureText(text).width <= max) return [text];
  const words = text.split(/\s+/);
  let best = [text], gap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    const d = Math.abs(x.measureText(a).width - x.measureText(b).width);
    if (d < gap) { gap = d; best = [a, b]; }
  }
  return best;
}

/** A printed sleeve, laid out like the one in the hero film. The middle third
    faces the customer; the two ends meet at the back of the cup. */
export function drawArt(art: Art, c = document.createElement("canvas")) {
  const W = ART_W, H = ART_H;
  c.width = W; c.height = H;
  const x = c.getContext("2d")!, r = seeded(4);
  x.fillStyle = art.base ?? LILAC; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 5200; i++) {
    x.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.1})` : `rgba(50,25,90,${0.015 + r() * 0.045})`;
    x.lineWidth = 0.8 + r() * 1.2;
    const px = r() * W, py = r() * H, l = 5 + r() * 20, a = (r() - 0.5) * 0.9;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  if (art.stage === 0) return c;
  const ink = art.ink ?? INK, font = art.font ?? "700 {}px Outfit";
  x.fillStyle = x.strokeStyle = ink;
  x.textAlign = "center"; x.textBaseline = "middle";
  const name = art.name.trim() || "Your startup", line = art.line.trim();
  const qr = art.qr !== false;

  let px = 270;
  const set = () => { x.font = font.replace("{}", String(px)); };
  set();
  while (x.measureText(name).width > 820 && px > 70) { px -= 6; set(); }
  x.fillText(name, W / 2, qr ? 200 : 400);

  let ls = 66;
  x.font = `600 ${ls}px Outfit`;
  let lines = wrapTwo(x, line, 560);
  while (Math.max(...lines.map((l) => x.measureText(l).width)) > 800 && ls > 34) { ls -= 3; x.font = `600 ${ls}px Outfit`; lines = wrapTwo(x, line, 560); }
  lines.forEach((l, i) => x.fillText(l, W / 2, (qr ? 420 : 640) + (i - (lines.length - 1) / 2) * ls * 1.18));

  if (qr && art.stage !== 1) {
    const m = QRCode.create("https://divvit.app", { errorCorrectionLevel: "M" }).modules, s = 320 / m.size;
    const ox = W / 2 - 160, oy = 545;
    for (let i = 0; i < m.size; i++) for (let j = 0; j < m.size; j++) if (m.get(i, j)) x.fillRect(ox + j * s, oy + i * s, s + 0.6, s + 0.6);
    x.font = "600 46px Outfit";
    x.fillText("Scan me", W / 2, 915);
  }

  if (art.sides !== false) {
    // the barista's tick boxes on one side, the warning on the other
    x.font = "600 46px Outfit"; x.textAlign = "left"; x.lineWidth = 5;
    ["Decaf", "Extra shot", "Oat milk", "To stay"].forEach((t, i) => { x.strokeRect(470, 250 + i * 145, 70, 70); x.fillText(t, 575, 288 + i * 145); });
    x.textAlign = "center"; x.font = "700 92px Outfit";
    ["Careful.", "It's hot."].forEach((t, i) => x.fillText(t, 2300, 460 + i * 104));
  }
  x.textAlign = "left";
  return c;
}

export function artTexture(st: Studio, c: HTMLCanvasElement) {
  const t = st.own(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = st.aniso;
  return t;
}

/* --------------------------------------------------------------- the sleeve

   A paper cone cut down the back is a flat arc, and every stage between the two
   is another cone. So the sheet never stretches: `open` 0 is wrapped on the cup,
   1 is flat. The origin is the middle of the front, so that's the part that
   stays put while the rest lets go. */

const ALPHA = Math.atan((CUP.rt - CUP.rb) / CUP.h);
const FULL = Math.PI * 2 * 0.992;                       // a hair short of meeting, so there's a seam
export const ARC = FULL * Math.sin(ALPHA);              // the flat sheet's angle
const R0 = (rAt(SLV.y0) + SLV.off) / Math.sin(ALPHA), R1 = (rAt(SLV.y1) + SLV.off) / Math.sin(ALPHA), RM = (R0 + R1) / 2;
export const FLAT_W = 2 * R1 * Math.sin(ARC / 2);
/** The front-centre of the wrapped sleeve, in cup coordinates. */
export const FRONT = new THREE.Vector3(0, (SLV.y0 + SLV.y1) / 2, rAt((SLV.y0 + SLV.y1) / 2) + SLV.off);
export { ALPHA };

export function sleeveGeometry(nx = 120, ny = 8) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((nx + 1) * (ny + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array((nx + 1) * (ny + 1) * 2), idx: number[] = [];
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) {
    uv[k * 2] = i / nx; uv[k * 2 + 1] = j / ny;
    if (i < nx && j < ny) { const a = k, b = k + 1, c = k + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);

  const setOpen = (open: number, push = 0) => {
    const wrap = lerp(FULL, ARC, clamp(open, 0, 0.99999)), beta = Math.asin(Math.min(1, ARC / wrap)), tilt = beta - ALPHA;
    const sb = Math.sin(beta), cb = Math.cos(beta), ct = Math.cos(tilt), st = Math.sin(tilt);
    const my = RM * Math.cos(ALPHA), mz = RM * Math.sin(ALPHA);
    for (let j = 0, k = 0; j <= ny; j++) {
      const R = lerp(R0, R1, j / ny);
      for (let i = 0; i <= nx; i++, k += 3) {
        const psi = (i / nx - 0.5) * wrap, s = Math.sin(psi), c = Math.cos(psi);
        // on the cone, then tipped back so the front line keeps its place
        const nX = cb === 0 ? 0 : s * cb, nY = -sb, nZ = c * cb;                       // outward normal
        const X = R * sb * s + nX * push, Y = R * cb + nY * push, Z = R * sb * c + nZ * push;
        pos[k] = X; pos[k + 1] = Y * ct + Z * st - my; pos[k + 2] = -Y * st + Z * ct - mz;
        nor[k] = nX; nor[k + 1] = nY * ct + nZ * st; nor[k + 2] = -nY * st + nZ * ct;
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
  };
  setOpen(0);
  return { geometry: g, setOpen };
}

/** A sleeve with a printed outside and a bare inside. */
export function makeSleeve(st: Studio, map: THREE.Texture, inner: THREE.ColorRepresentation = "#cdbfe6") {
  const out = sleeveGeometry(), inn = sleeveGeometry();
  st.own(out.geometry); st.own(inn.geometry);
  const mat = st.own(new THREE.MeshStandardMaterial({ map, roughness: 0.82 }));
  const back = st.own(new THREE.MeshStandardMaterial({ color: inner, roughness: 0.95, side: THREE.BackSide }));
  const a = new THREE.Mesh(out.geometry, mat), b = new THREE.Mesh(inn.geometry, back);
  a.castShadow = a.receiveShadow = b.receiveShadow = true;
  const group = new THREE.Group(); group.add(a, b);
  const setOpen = (o: number) => { out.setOpen(o); inn.setOpen(o, -0.011); };
  setOpen(0);
  return { group, mat, setOpen };
}

/* ------------------------------------------------------------------ the cup */

const V = (x: number, y: number) => new THREE.Vector2(x, y);
export const cupProfile = () => [V(0, 0.03), V(CUP.rb - 0.03, 0.03), V(CUP.rb - 0.022, 0.002), V(CUP.rb - 0.004, 0.002), V(CUP.rb, 0.012), V(CUP.rt, CUP.h)];
export const lidProfile = () => [
  V(CUP.rt - 0.004, CUP.h - 0.02), V(CUP.rt + 0.04, CUP.h - 0.016), V(CUP.rt + 0.052, CUP.h + 0.004), V(CUP.rt + 0.046, CUP.h + 0.03),
  V(CUP.rt + 0.03, CUP.h + 0.05), V(CUP.rt + 0.026, CUP.h + 0.085), V(CUP.rt + 0.008, CUP.h + 0.104), V(CUP.rt - 0.035, CUP.h + 0.112),
  V(CUP.rt - 0.055, CUP.h + 0.235), V(CUP.rt - 0.066, CUP.h + 0.25), V(CUP.rt - 0.085, CUP.h + 0.25), V(CUP.rt - 0.1, CUP.h + 0.225), V(0, CUP.h + 0.22),
];

export function cupMaterials(st: Studio) {
  return {
    paper: st.own(new THREE.MeshStandardMaterial({ color: "#f6f1ea", roughness: 0.72 })),
    lid: st.own(new THREE.MeshPhysicalMaterial({ color: "#f7f4ef", roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 })),
  };
}

export function makeCup(st: Studio, mats = cupMaterials(st)) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(st.own(new THREE.LatheGeometry(cupProfile(), 96)), mats.paper);
  const lid = new THREE.Mesh(st.own(new THREE.LatheGeometry(lidProfile(), 96)), mats.lid);
  for (const m of [body, lid]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
