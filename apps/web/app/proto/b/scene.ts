/* B's scene: an architect's paper model of a neighborhood.
   t = 0 plan view, 1 counter, 2 sidewalk, 3 desk, 4 shared table. */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { artTexture, clamp, cupMaterials, cupProfile, drawArt, lerp, lidProfile, loadFonts, makeCup, makeSleeve, seeded, sleeveGeometry, smooth, studio, FRONT, type SceneHandle } from "../_kit/three";

export type Area = "campus" | "downtown" | "beach";
export type TownScene = SceneHandle & { plan(area: Area, cafes: number, sleeves: number): void };

const P = 1.3, B = 1.04, TOP = 0.05;                     // block pitch, block size, kerb height
const AREA_X: Record<Area, number> = { campus: -8, downtown: 0, beach: 8 };
const SPOTS: [number, number][] = [[0, 0], [-2, 1], [1, -2], [-1, -2], [2, 2], [-3, -1], [-1, 3], [3, -1]];
const MAX_CAFES = 8, MAX_CUPS = 36;
/* the blocks the follow-one-cup story plays on */
const CAFE: [number, number] = [1, 1], OFFICE: [number, number] = [4, 1], PARK: [number, number] = [4, -1];
const AZ = 0.5;                                          // the map is seen from this angle

export async function mountTown(canvas: HTMLCanvasElement): Promise<TownScene> {
  await loadFonts();
  const st = studio(canvas, { key: 2.1, env: 0.28, area: 8, fov: 26, keyPos: [-4, 8, 3], shadow: 4, keyColor: 0xfff7ee });
  const { scene, camera, own } = st;
  const r = seeded(21);

  // distance fades to the page colour, so the words have somewhere quiet to sit
  const fog = new THREE.Fog(0xe9e0fb, 30, 60); scene.fog = fog;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa886f7, 1.15));

  const paper = own(new THREE.MeshStandardMaterial({ color: "#fffdf9", roughness: 0.95 }));
  const lilac = own(new THREE.MeshStandardMaterial({ color: "#d3c0fb", roughness: 0.95 }));
  const deep = own(new THREE.MeshStandardMaterial({ color: "#8c52ff", roughness: 0.9 }));
  const card = own(new THREE.MeshStandardMaterial({ color: "#e9e1f7", roughness: 0.95 }));
  const unit = own(new THREE.BoxGeometry(1, 1, 1));

  const road = new THREE.Mesh(own(new THREE.PlaneGeometry(80, 60)), own(new THREE.MeshStandardMaterial({ color: "#e4daf7", roughness: 1 })));
  road.rotation.x = -Math.PI / 2; road.receiveShadow = true;
  scene.add(road);

  /* ---------- blocks and buildings */
  const isSpot = new Set<string>();
  (Object.keys(AREA_X) as Area[]).forEach((a) => SPOTS.forEach(([x, z]) => isSpot.add(`${x + AREA_X[a]},${z}`)));
  const stations = [CAFE, OFFICE, PARK].map((s) => s.join());
  const slabs: THREE.Matrix4[] = [], lawns: THREE.Matrix4[] = [], plazas: THREE.Matrix4[] = [], builds: THREE.Matrix4[] = [], trees: THREE.Matrix4[] = [];
  const M = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  const tree = (x: number, z: number, s: number) => trees.push(M(x, TOP + 0.05 * s + 0.06 * s, z, s, s * 1.15, s));
  const COAST = 12;
  for (let i = -16; i <= COAST; i++) for (let j = -10; j <= 8; j++) {
    const x = i * P, z = j * P, k = `${i},${j}`;
    if (stations.includes(k)) { (k === PARK.join() ? lawns : slabs).push(M(x, TOP / 2, z, 1, 1, 1)); continue; }
    if (isSpot.has(k)) { plazas.push(M(x, TOP / 2, z, 1, 1, 1)); continue; }
    const campus = i < -4, beach = i > 5, down = !campus && !beach;
    // keep whatever stands between the camera and a story block low
    const inFront = [CAFE, OFFICE, PARK].some(([a, b]) => i - a >= 0 && i - a <= 2 && j - b >= 0 && j - b <= 3) || SPOTS.some(([a, b]) => ((i - a + 8 * 3) % 8 <= 1 && j - b === 1));
    const lawn = r() < (campus ? 0.4 : beach ? 0.16 : 0.07);
    (lawn ? lawns : slabs).push(M(x, TOP / 2, z, 1, 1, 1));
    if (lawn) { for (let n = 0; n < 7; n++) tree(x + (r() - 0.5) * 0.8, z + (r() - 0.5) * 0.8, 0.8 + r() * 0.7); if (campus && r() < 0.4) builds.push(M(x, TOP + 0.13, z - 0.2, 0.7, 0.26, 0.28)); continue; }
    const tall = down ? 0.2 + r() ** 2 * 0.95 : campus ? 0.16 + r() * 0.28 : 0.1 + r() * 0.16;
    const n = down ? 2 : 3;
    for (let a = 0; a < n; a++) for (let b = 0; b < 2; b++) {
      if (r() < 0.12) continue;
      const w = (B - 0.14) / n, d = (B - 0.14) / 2, h = Math.min(inFront ? 0.15 : 9, tall * (0.55 + r() * 0.7));
      const bx = x - B / 2 + 0.07 + w * (a + 0.5), bz = z - B / 2 + 0.07 + d * (b + 0.5);
      builds.push(M(bx, TOP + h / 2, bz, w * (0.84 + r() * 0.12), h, d * (0.84 + r() * 0.12)));
      if (h > 0.45) builds.push(M(bx, TOP + h + 0.035, bz, w * 0.45, 0.07, d * 0.4));
    }
  }
  const instanced = (g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[]) => {
    const im = own(new THREE.InstancedMesh(g, m, list.length));
    list.forEach((x, i) => im.setMatrixAt(i, x));
    im.castShadow = im.receiveShadow = true; scene.add(im); return im;
  };
  const slab = own(new RoundedBoxGeometry(B, TOP, B, 2, 0.02));
  instanced(slab, paper, slabs); instanced(slab, lilac, lawns); instanced(slab, lilac, plazas);
  instanced(unit, paper, builds);
  instanced(own(new THREE.IcosahedronGeometry(0.075, 2)), card, trees);
  // the sea, past the last beach block
  const sea = new THREE.Mesh(own(new THREE.PlaneGeometry(30, 60)), own(new THREE.MeshStandardMaterial({ color: "#b99af8", roughness: 0.7 })));
  sea.rotation.x = -Math.PI / 2; sea.position.set(COAST * P + 0.95 + 15, 0.006, 0); sea.receiveShadow = true;
  scene.add(sea);

  /* ---------- people: die-cut card, like an architect's scale figures */
  const shape = new THREE.Shape();
  shape.moveTo(-0.045, 0); shape.lineTo(-0.065, 0.2); shape.quadraticCurveTo(-0.08, 0.31, -0.03, 0.325);
  shape.absarc(0, 0.375, 0.05, Math.PI * 1.3, -Math.PI * 0.3, true);
  shape.lineTo(0.03, 0.325); shape.quadraticCurveTo(0.08, 0.31, 0.065, 0.2); shape.lineTo(0.045, 0); shape.lineTo(0.008, 0); shape.lineTo(0, 0.14); shape.lineTo(-0.008, 0); shape.closePath();
  const figure = own(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }));
  const set = new THREE.Group(); scene.add(set);
  const person = (x: number, z: number, s = 1, m: THREE.Material = paper, ry = AZ, y = TOP) => {
    const f = new THREE.Mesh(figure, m); f.position.set(x, y, z); f.rotation.y = ry; f.scale.setScalar(s); f.castShadow = f.receiveShadow = true; set.add(f);
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material = paper, rx = 0, ry = 0) => {
    const b = new THREE.Mesh(unit, m); b.position.set(x, y + h / 2, z); b.scale.set(w, h, d); b.rotation.set(rx, ry, 0); b.castShadow = b.receiveShadow = true; set.add(b); return b;
  };

  // the café
  const [cx, cz] = [CAFE[0] * P, CAFE[1] * P];
  box(cx, TOP, cz - 0.48, 1.0, 0.62, 0.03); box(cx - 0.49, TOP, cz - 0.16, 0.03, 0.62, 0.64);
  box(cx + 0.02, TOP, cz - 0.02, 0.8, 0.2, 0.24); box(cx + 0.02, TOP + 0.2, cz - 0.02, 0.86, 0.018, 0.3, card);
  box(cx - 0.24, TOP + 0.218, cz - 0.04, 0.2, 0.14, 0.15, card); box(cx - 0.24, TOP + 0.358, cz - 0.04, 0.16, 0.03, 0.12);
  box(cx + 0.12, TOP + 0.36, cz - 0.462, 0.5, 0.17, 0.012, deep);
  for (let i = 0; i < 8; i++) box(cx - 0.44 + i * 0.126, TOP + 0.6, cz - 0.39, 0.126, 0.012, 0.24, i % 2 ? paper : deep, 0.5);
  person(cx + 0.06, cz - 0.28, 1.02); person(cx + 0.44, cz + 0.36, 1, card);
  // the sidewalk
  const wx = 2.45 * P, wz = 1.5 * P;
  for (let i = 0; i < 6; i++) box(wx + 0.33, 0.004, wz - 0.13 + i * 0.052, 0.2, 0.003, 0.028);
  person(wx - 0.42, wz + 0.02, 1, paper, AZ, 0); person(wx + 0.42, wz - 0.32, 0.98, paper, AZ - 0.2, TOP); person(wx - 0.14, wz - 0.34, 1.03, card, AZ + 0.2, TOP); person(wx - 0.75, wz - 0.3, 0.96, paper, AZ, TOP);
  // the office
  const [ox, oz] = [OFFICE[0] * P, OFFICE[1] * P];
  box(ox, TOP, oz - 0.48, 1.0, 0.72, 0.03); box(ox - 0.49, TOP, oz - 0.12, 0.03, 0.72, 0.72);
  for (let i = 0; i < 3; i++) box(ox - 0.3 + i * 0.3, TOP + 0.3, oz - 0.462, 0.22, 0.3, 0.01, lilac);
  box(ox, TOP + 0.2, oz + 0.04, 0.82, 0.022, 0.4);
  for (const [a, b] of [[-0.38, -0.13], [0.38, -0.13], [-0.38, 0.21], [0.38, 0.21]]) box(ox + a, TOP, oz + b, 0.025, 0.2, 0.025);
  box(ox - 0.2, TOP + 0.222, oz + 0.06, 0.2, 0.01, 0.14, card); box(ox - 0.2, TOP + 0.228, oz - 0.02, 0.2, 0.14, 0.008, card, -0.28);
  person(ox - 0.2, oz - 0.26, 1.02); person(ox + 0.28, oz - 0.27, 1, card); person(ox + 0.02, oz - 0.36, 0.98);
  // the shared table
  const [px, pz] = [PARK[0] * P, PARK[1] * P];
  const disc = new THREE.Mesh(own(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 48)), paper); disc.position.set(px, TOP + 0.21, pz); disc.castShadow = disc.receiveShadow = true; set.add(disc);
  const leg = new THREE.Mesh(own(new THREE.CylinderGeometry(0.02, 0.05, 0.2, 20)), paper); leg.position.set(px, TOP + 0.1, pz); leg.castShadow = true; set.add(leg);
  person(px - 0.36, pz + 0.04, 1); person(px - 0.14, pz - 0.36, 1.02, card); person(px + 0.2, pz - 0.34, 0.98); person(px + 0.42, pz - 0.02, 1.01, card);

  /* ---------- one cup = 100 sleeves */
  const mats = cupMaterials(st);
  const sleeveG = own(sleeveGeometry(40, 1).geometry); sleeveG.translate(FRONT.x, FRONT.y, FRONT.z);
  const N = 3 * MAX_CAFES * MAX_CUPS;
  const parts = [[own(new THREE.LatheGeometry(cupProfile(), 28)), mats.paper], [own(new THREE.LatheGeometry(lidProfile(), 28)), mats.lid], [sleeveG, deep]] as const;
  const cups = parts.map(([g, m]) => { const im = own(new THREE.InstancedMesh(g, m, N)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; });
  const areas = Object.keys(AREA_X) as Area[];
  const want = areas.map(() => new Array<number>(MAX_CAFES).fill(0)), have = areas.map(() => new Array<number>(MAX_CAFES).fill(0)), side = areas.map(() => new Array<number>(MAX_CAFES).fill(4));
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
  let hide = 0;
  const placeCups = () => {
    let n = 0;
    areas.forEach((a, ai) => SPOTS.forEach(([sx, sz], c) => {
      const s = side[ai][c], GAP = Math.min(0.25, 0.98 / s), S = GAP * 0.93, ox = (sx + AREA_X[a]) * P, oz = sz * P;
      for (let k = 0; k < MAX_CUPS; k++, n++) {
        const g = clamp(have[ai][c] - k) * (1 - hide), e = g * g * (3 - 2 * g);
        v.set(ox + ((k % s) - (s - 1) / 2) * GAP, TOP + (1 - e) * 0.5, oz + (Math.floor(k / s) - (s - 1) / 2) * GAP);
        mm.compose(v, q.setFromAxisAngle(yAxis, AZ + (((k * 37) % 11) - 5) * 0.05), sc.setScalar(Math.max(1e-4, e * S)));
        cups.forEach((im) => im.setMatrixAt(n, mm));
      }
    }));
    cups.forEach((im) => { im.instanceMatrix.needsUpdate = true; });
  };

  /* ---------- the cup we follow, and the street behind it */
  const hero = new THREE.Group(), heroCup = makeCup(st, mats);
  const sleeve = makeSleeve(st, artTexture(st, drawArt({ name: "Divvit", line: "Be the startup people talk about over coffee." })));
  sleeve.group.position.copy(FRONT);
  hero.add(heroCup, sleeve.group); scene.add(hero);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const STREET = 1.5 * P;
  const legs: THREE.Vector3[][] = [
    [V(cx + 0.2, TOP + 0.218, cz + 0.0)],
    [V(cx + 0.2, TOP + 0.218, cz), V(cx + 0.2, 0.012, STREET), V(wx, 0.012, STREET)],
    [V(wx, 0.012, STREET), V(ox + 0.12, 0.012, STREET), V(ox + 0.12, TOP + 0.222, oz + 0.1)],
    [V(ox + 0.12, TOP + 0.222, oz + 0.1), V(ox + 0.12, 0.012, STREET), V(4.5 * P, 0.012, STREET), V(4.5 * P, 0.012, -0.5 * P), V(px, 0.012, -0.5 * P), V(px, TOP + 0.22, pz)],
  ];
  const along = (pts: THREE.Vector3[], f: number, out: THREE.Vector3) => {
    if (pts.length === 1) return out.copy(pts[0]);
    const ds = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), total = ds.reduce((a, b) => a + b, 0);
    let d = f * total;
    for (let i = 0; i < ds.length; i++) { if (d <= ds[i] || i === ds.length - 1) return out.lerpVectors(pts[i], pts[i + 1], clamp(d / ds[i])); d -= ds[i]; }
    return out;
  };
  // a painted line down the street, laid as the cup goes
  const trail: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; leg: number; from: number; to: number }[] = [];
  legs.forEach((pts, leg) => {
    const ds = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), total = ds.reduce((a, b) => a + b, 0);
    let acc = 0;
    ds.forEach((d, i) => {
      const from = acc / total; acc += d;
      const a = pts[i], b = pts[i + 1];
      if (Math.abs(a.y - b.y) > 0.01) return;             // only where it's on the ground
      const m = new THREE.Mesh(unit, deep); m.receiveShadow = true; scene.add(m);
      trail.push({ m, a, b, leg, from, to: acc / total });
    });
  });

  /* ---------- camera */
  type Shot = { p: THREE.Vector3; d: number; el: number; az: number };
  let t = 0, phone = false, area: Area = "downtown", areaX = 0, last = 0;
  const spot = new THREE.Vector3(), a = new THREE.Vector3(), tgt = new THREE.Vector3(), shotP = new THREE.Vector3();
  const shots = (i: number): Shot => i === 0
    ? { p: V(areaX * P, 0, 0.2), d: phone ? 25 : 14.5, el: 0.82, az: AZ }
    : [{ p: V(cx + 0.06, 0.27, cz - 0.04), d: 2.9, el: 0.3, az: AZ * 0.75 }, { p: V(wx, 0.2, STREET - 0.05), d: 2.6, el: 0.3, az: AZ }, { p: V(ox + 0.02, 0.31, oz), d: 3.1, el: 0.36, az: AZ * 0.8 }, { p: V(px, 0.26, pz), d: 3.1, el: 0.4, az: AZ }][i - 1];

  return {
    setT(x) { t = x; },
    plan(a2, cafes, sleeves) {
      area = a2;
      areas.forEach((k, ai) => {
        const total = Math.round(sleeves / 100);
        for (let c = 0; c < MAX_CAFES; c++) {
          want[ai][c] = k === a2 && c < cafes ? Math.min(MAX_CUPS, Math.floor(total / cafes) + (c < total % cafes ? 1 : 0)) : 0;
          if (want[ai][c]) side[ai][c] = Math.max(3, Math.ceil(Math.sqrt(want[ai][c])));
        }
      });
    },
    resize(w, h) { phone = w < 800; st.size(w, h); },
    render(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      let busy = false;
      want.forEach((row, ai) => row.forEach((w, c) => {
        const d = w - have[ai][c];
        if (Math.abs(d) > 0.01) { have[ai][c] += Math.sign(d) * Math.min(Math.abs(d), dt * (8 + Math.abs(d) * 4)); busy = true; } else have[ai][c] = w;
      }));
      const gap = AREA_X[area] - areaX;
      if (Math.abs(gap) > 0.004) { areaX += gap * (1 - Math.exp(-dt * 4.2)); busy = true; }
      hide = smooth(0.25, 0.7, t);
      placeCups();

      // the followed cup
      const i = Math.min(3, Math.max(0, Math.ceil(t) - 1)), f = clamp(t - i);
      along(legs[i], t <= 1 ? 1 : smooth(0, 1, f), spot);
      hero.position.copy(spot);
      hero.scale.setScalar(0.17 * Math.max(0.0001, smooth(0.45, 0.8, t)));
      hero.rotation.y = AZ * 0.8 + Math.sin(clamp(f) * Math.PI) * (t > 1 ? 0.7 : 0);
      trail.forEach(({ m, a: s, b: e, leg, from, to }) => {
        const done = i > leg ? 1 : i === leg && t > 1 ? clamp((smooth(0, 1, f) - from) / (to - from)) : 0;
        m.visible = done > 0.002;
        const len = s.distanceTo(e) * done + 0.045;
        a.subVectors(e, s).normalize();
        m.position.copy(s).addScaledVector(a, (len - 0.045) / 2); m.position.y = 0.003;
        m.scale.set(Math.abs(a.x) > 0.5 ? len : 0.045, 0.005, Math.abs(a.x) > 0.5 ? 0.045 : len);
      });

      const k = Math.min(3, Math.floor(t)), u = clamp(t - k), A = shots(k), C = shots(Math.min(4, k + 1));
      // ease distance in log space so the dive doesn't slam
      const d = Math.exp(lerp(Math.log(A.d), Math.log(C.d), u)) * (k > 0 ? 1 + Math.sin(u * Math.PI) * 0.55 : 1) * (phone && t > 0.5 ? 1.45 : 1);
      const el = lerp(A.el, C.el, u), az = lerp(A.az, C.az, u), w = k === 0 ? 1 - (1 - u) ** 2.2 : u;
      shotP.lerpVectors(A.p, C.p, w); tgt.copy(shotP);
      camera.position.set(tgt.x + Math.sin(az) * Math.cos(el) * d, tgt.y + Math.sin(el) * d, tgt.z + Math.cos(az) * Math.cos(el) * d);
      camera.lookAt(tgt);
      if (phone) st.shift(0, t < 0.5 ? 0.2 : -0.17); else st.shift(lerp(0.2, 0.17, clamp(t)), lerp(0, -0.06, clamp(t)));
      const close = smooth(0.3, 1, t);
      fog.near = lerp(30, d + 0.25, close); fog.far = lerp(60, d + 2.5 - 0.95 * clamp(1 - Math.abs(t - 2)), close);
      // the light follows, with a tighter, sharper shadow up close
      st.key.position.set(tgt.x - 4, 8, tgt.z + 3); st.key.target.position.copy(tgt);
      const span = lerp(9, 2.6, smooth(0.4, 1, t)), sh = st.key.shadow.camera;
      if (Math.abs(sh.right - span) > 0.01) { sh.left = sh.bottom = -span; sh.right = sh.top = span; sh.updateProjectionMatrix(); }
      st.renderer.render(scene, camera);
      return busy;
    },
    dispose() { st.dispose(); },
  };
}
