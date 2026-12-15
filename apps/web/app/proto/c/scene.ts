/* C's scene: a long wooden counter in the hero film's light. The wall behind is
   the film's own last frame, blurred (public/proto/counter-wall.webp).
   t = 0 the line-up, 1 one turns, 2 the order slip, 3 packs, 4 cup into sleeve. */

import * as THREE from "three";
import { ARC, CUP, FRONT, SLV, artTexture, clamp, cupMaterials, drawArt, lerp, loadFonts, makeCup, makeSleeve, seeded, smooth, studio, type Art, type SceneHandle } from "../_kit/three";

const DIVVIT: Art = { name: "Divvit", line: "Be the startup people talk about over coffee." };
// made-up brands, the same ones the old showcase used
const LINE: (Art & { back: string })[] = [
  { name: "Lumen", line: "Meeting notes that write themselves", base: "#c79a6b", ink: "#2a170c", font: "italic 400 {}px 'Instrument Serif'", back: "#b08458" },
  { name: "Fernhouse", line: "Rare houseplants, delivered alive", base: "#a9b998", ink: "#183324", font: "800 {}px 'Bricolage Grotesque'", back: "#93a383" },
  { ...DIVVIT, back: "#cdbfe6" },
  { name: "Orbit Pay", line: "Payouts that land in seconds", base: "#26262a", ink: "#c6ff3d", font: "400 {}px 'Archivo Black'", back: "#3a3a3e" },
  { name: "Kilnworks", line: "Builds that never flake", base: "#efe5d3", ink: "#c93c25", font: "800 {}px 'JetBrains Mono'", back: "#dccfb8" },
];
const STOP = [0, 0, 8.6, 15.4, 22];                     // where along the counter each step happens

function woodTexture() {
  const W = 2048, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!, r = seeded(9), n = 6;
  for (let p = 0; p < n; p++) {
    const y0 = (p * H) / n, h = H / n; let px = -r() * 700;
    while (px < W) {
      const w = 700 + r() * 700, v = (r() - 0.5) * 16;
      x.save(); x.beginPath(); x.rect(px, y0, w, h); x.clip();
      x.fillStyle = `rgb(${198 + v},${160 + v},${116 + v * 0.8})`; x.fillRect(px, y0, w, h);
      for (let i = 0; i < 90; i++) {
        const y = y0 + r() * h, a = 2 + r() * 5, f = 0.002 + r() * 0.004, ph = r() * 6;
        x.strokeStyle = r() > 0.35 ? `rgba(110,66,28,${0.04 + r() * 0.13})` : `rgba(255,226,180,${0.04 + r() * 0.12})`; x.lineWidth = 0.6 + r() * 2.2;
        x.beginPath(); for (let s = 0; s <= w; s += 40) x.lineTo(px + s, y + Math.sin(s * f + ph) * a); x.stroke();
      }
      x.fillStyle = "rgba(70,38,14,.4)"; x.fillRect(px, y0, 1.6, h);
      x.restore(); px += w;
    }
    x.fillStyle = "rgba(70,38,14,.34)"; x.fillRect(0, y0, W, 1.6);
  }
  return c;
}

function slipTexture() {
  const W = 720, H = 1200, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fffdf8"; x.fillRect(0, 0, W, H);
  x.fillStyle = x.strokeStyle = "#2b1466"; x.textBaseline = "top";
  x.font = "700 104px Outfit"; x.fillText("Order in.", 56, 60);
  x.font = "600 34px Outfit"; x.fillText("Example campaign", 60, 190);
  x.lineWidth = 5; x.beginPath(); x.moveTo(56, 262); x.lineTo(W - 56, 262); x.stroke();
  const row = (y: number, a: string, b: string) => { x.font = "600 46px Outfit"; x.fillText(a, 56, y); x.font = "700 46px Outfit"; x.textAlign = "right"; x.fillText(b, W - 56, y); x.textAlign = "left"; };
  row(306, "Cafés", "5"); row(392, "Sleeves", "2,000"); row(478, "Design", "Uploaded"); row(564, "Team check", "Done"); row(650, "Price", "Confirmed");
  x.setLineDash([14, 10]); x.beginPath(); x.moveTo(56, 744); x.lineTo(W - 56, 744); x.stroke(); x.setLineDash([]);
  x.font = "700 64px Outfit"; x.fillText("Print it.", 56, 780);
  return c;
}

export async function mountCounter(canvas: HTMLCanvasElement): Promise<SceneHandle> {
  const wall = new Image(); wall.src = "/proto/counter-wall.webp";
  await Promise.all([loadFonts(), wall.decode().catch(() => {})]);
  const st = studio(canvas, { key: 2.2, keyColor: 0xfff0dc, env: 0.62, area: 4.2, keyPos: [-4, 4.4, 2.4], shadow: 7, fov: 28 });
  const { scene, camera, own } = st;
  scene.add(new THREE.HemisphereLight(0xfff8f0, 0xc09a70, 0.75));

  /* ---------- counter and wall */
  const wt = own(new THREE.CanvasTexture(woodTexture())); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.MirroredRepeatWrapping; wt.repeat.set(7, 1.65); wt.anisotropy = st.aniso;
  const wood = own(new THREE.MeshPhysicalMaterial({ map: wt, roughness: 0.46, clearcoat: 0.18, clearcoatRoughness: 0.4 }));
  const top = new THREE.Mesh(own(new THREE.PlaneGeometry(48, 7.6)), wood); top.rotation.x = -Math.PI / 2; top.position.set(10, 0, 2.25); top.receiveShadow = true;
  scene.add(top);
  const wm = own(new THREE.Texture(wall)); wm.colorSpace = THREE.SRGBColorSpace; wm.wrapS = THREE.MirroredRepeatWrapping; wm.needsUpdate = true; wm.repeat.set(4, 1);
  const back = new THREE.Mesh(own(new THREE.PlaneGeometry(64, 8.6)), own(new THREE.MeshBasicMaterial({ map: wm, color: 0xfff8f0, toneMapped: false }))); back.position.set(10, 2.1, -5.4);
  scene.add(back);

  const mats = cupMaterials(st);
  const dressed = (a: Art, inner?: string) => {
    const g = new THREE.Group(), s = makeSleeve(st, artTexture(st, drawArt(a)), inner);
    s.group.position.copy(FRONT); g.add(makeCup(st, mats), s.group); scene.add(g); return g;
  };

  /* ---------- the line-up */
  const cups = LINE.map((a) => dressed(a, a.back));
  const turns = [0.5, -0.35, -1.5, 0.3, -0.45];

  /* ---------- the order slip: paper that comes out of the printer as you arrive */
  const printer = new THREE.Group(); printer.position.set(STOP[2], 0, -0.1); printer.rotation.y = -0.16; scene.add(printer);
  const dark = own(new THREE.MeshStandardMaterial({ color: "#2b1466", roughness: 0.5 })), slot = own(new THREE.MeshStandardMaterial({ color: "#12072e", roughness: 0.8 }));
  const shell = new THREE.Shape(); const pw = 0.62, pd = 0.36, rr = 0.09;
  shell.moveTo(-pw + rr, -pd); shell.lineTo(pw - rr, -pd); shell.quadraticCurveTo(pw, -pd, pw, -pd + rr); shell.lineTo(pw, pd - rr); shell.quadraticCurveTo(pw, pd, pw - rr, pd); shell.lineTo(-pw + rr, pd); shell.quadraticCurveTo(-pw, pd, -pw, pd - rr); shell.lineTo(-pw, -pd + rr); shell.quadraticCurveTo(-pw, -pd, -pw + rr, -pd);
  const bodyG = own(new THREE.ExtrudeGeometry(shell, { depth: 0.3, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 5, curveSegments: 12 })); bodyG.rotateX(-Math.PI / 2);
  const pb = new THREE.Mesh(bodyG, dark); pb.position.y = 0.03; pb.castShadow = pb.receiveShadow = true; printer.add(pb);
  const sl = new THREE.Mesh(own(new THREE.BoxGeometry(1.0, 0.012, 0.05)), slot); sl.position.set(0, 0.362, 0.02); printer.add(sl);
  const PW = 0.9, PL = 1.5, NR = 40;
  const pg = own(new THREE.PlaneGeometry(PW, 1, 1, NR)), slipT = artTexture(st, slipTexture());
  const slip = new THREE.Mesh(pg, own(new THREE.MeshStandardMaterial({ map: slipT, roughness: 0.9, side: THREE.DoubleSide }))); slip.castShadow = slip.receiveShadow = true; slip.position.set(0, 0.36, 0.02); printer.add(slip);
  const feed = (k: number) => {
    const L = Math.max(0.02, PL * k), p = pg.attributes.position as THREE.BufferAttribute, uv = pg.attributes.uv as THREE.BufferAttribute;
    let y = 0, z = 0; const ys: number[] = [0], zs: number[] = [0];
    for (let i = 1; i <= NR; i++) { const s = (i / NR) * L, a = 0.04 + 0.34 * (s / PL) ** 2 * k; y += Math.cos(a) * (L / NR); z -= Math.sin(a) * (L / NR); ys.push(y); zs.push(z); }
    for (let i = 0; i <= NR; i++) for (let j = 0; j < 2; j++) { const n = i * 2 + j, up = NR - i; p.setXYZ(n, (j - 0.5) * PW, ys[up], zs[up]); uv.setXY(n, j, 1 - ((i / NR) * L) / PL); }
    p.needsUpdate = uv.needsUpdate = true; pg.computeVertexNormals();
  };

  /* ---------- packs: sleeves ship folded flat, so each is half the arc */
  const R0 = 4.25, half = ARC / 4, h = 0.94;
  const fs = new THREE.Shape(); fs.absarc(0, 0, R0 + h, Math.PI / 2 + half, Math.PI / 2 - half, true); fs.absarc(0, 0, R0, Math.PI / 2 - half, Math.PI / 2 + half, false); fs.closePath();
  const leaf = own(new THREE.ExtrudeGeometry(fs, { depth: 0.017, bevelEnabled: false, curveSegments: 24 })); leaf.translate(0, -(R0 + h / 2), 0); leaf.rotateX(-Math.PI / 2);
  const cardTop = own(new THREE.MeshStandardMaterial({ color: "#ddcffa", roughness: 0.85 })), cardEdge = own(new THREE.MeshStandardMaterial({ color: "#b79fe6", roughness: 0.95 }));
  const r = seeded(5), PER = 26, stacks: [number, number, number][] = [[-0.86, -0.55, 0.1], [0.78, -0.62, -0.14], [0.0, 0.52, 0.03]];
  const packs = stacks.map(([sx, sz, ry]) => {
    const g = new THREE.Group(); g.position.set(STOP[3] + sx, 0, sz); g.rotation.y = ry; scene.add(g);
    const im = own(new THREE.InstancedMesh(leaf, [cardTop, cardEdge] as unknown as THREE.Material, PER)); const m = new THREE.Matrix4();
    for (let i = 0; i < PER; i++) im.setMatrixAt(i, m.makeRotationY((r() - 0.5) * 0.012).setPosition((r() - 0.5) * 0.02, 0.004 + i * 0.0195, (r() - 0.5) * 0.02));
    im.castShadow = im.receiveShadow = true; g.add(im);
    const H = PER * 0.0195;
    // the print on the top sleeve: the front third of the same artwork
    const face = own(new THREE.PlaneGeometry(0.86, 0.86)), ft = artTexture(st, drawArt({ ...DIVVIT, sides: false })); ft.repeat.set(0.34, 1); ft.offset.set(0.33, 0);
    face.rotateX(-Math.PI / 2);
    const f = new THREE.Mesh(face, own(new THREE.MeshStandardMaterial({ map: ft, roughness: 0.85 }))); f.position.y = H + 0.006; f.receiveShadow = true; g.add(f);
    const band = new THREE.Mesh(own(new THREE.BoxGeometry(0.2, H + 0.03, h + 0.12)), own(new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.9 }))); band.position.set(0.56, H / 2 + 0.008, 0.04); band.castShadow = band.receiveShadow = true; g.add(band);
    return g;
  });

  /* ---------- the last one: the cup drops into its sleeve */
  const ring = makeSleeve(st, artTexture(st, drawArt(DIVVIT))), bare = makeCup(st, mats);
  ring.group.position.set(STOP[4], FRONT.y - SLV.y0, FRONT.z); scene.add(ring.group, bare);

  let t = 0, phone = false, intro = 0, last = 0;
  return {
    setT(x) { t = x; },
    resize(w, hh) { phone = w < 800; st.size(w, hh); },
    render(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      // the cups slide in when the counter comes into view
      const seen = canvas.getBoundingClientRect().top < innerHeight * 0.75 || t > 0;
      if (seen && intro < 1) intro = Math.min(1, intro + dt / 1.7);
      const turn = smooth(0.1, 1, t);
      cups.forEach((c, i) => {
        const k = 1 - (1 - clamp(intro * 1.5 - (4 - i) * 0.11)) ** 4, me = i === 2;
        c.position.set((i - 2) * 1.34 - (1 - k) * 9 + (me ? 0 : turn * (i < 2 ? -3.4 : 0.5)), 0, me ? turn * 1.25 : (i % 2 ? -0.12 : 0.1) - turn * 0.55);
        c.rotation.y = me ? lerp(turns[i], 0.06, turn) + (1 - k) * 2 : turns[i] + (1 - k) * 2;
      });
      feed(smooth(1.4, 2, t) * 0.78);
      packs.forEach((g, i) => { const k = 1 - (1 - clamp((t - 2.15) / 0.8 * 1.35 - i * 0.16)) ** 3; g.position.x = STOP[3] + stacks[i][0] + (1 - k) * 3.2; });
      // lowered in, then the two lift together a touch and settle
      const drop = smooth(3.55, 3.95, t);
      bare.position.set(STOP[4], lerp(1.75, 0, drop), 0);
      ring.group.position.y = lerp(FRONT.y - SLV.y0, FRONT.y, smooth(3.86, 4, t));
      ring.group.position.x = STOP[4]; ring.group.position.z = FRONT.z;

      // on the last move the camera gets there first, so the drop happens in front of you
      const k = Math.min(3, Math.floor(t)), raw = clamp(t - k), u = k === 3 ? smooth(0, 0.68, raw) : raw, x = lerp(STOP[k], STOP[k + 1], u);
      const D = phone ? [10.5, 7.6, 7.4, 8.4, 7.6] : [8.4, 6.5, 5.0, 5.4, 5.2], Y = [1.6, 1.3, 1.35, 2.5, 1.35], LY = [0.72, 0.8, 0.95, 0.2, 0.86];
      const d = lerp(D[k], D[k + 1], u), y = lerp(Y[k], Y[k + 1], u), ly = lerp(LY[k], LY[k + 1], u);
      camera.position.set(x + (phone ? 0 : 0.15), y, d); camera.lookAt(x, ly, 0);
      if (phone) st.shift(0, -0.17); else st.shift(lerp(0.12, 0.2, clamp(t)), lerp(-0.22, -0.09, clamp(t)));
      st.key.position.set(x - 4, 4.4, 2.8); st.key.target.position.set(x, 0, 0);
      st.renderer.render(scene, camera);
      return intro < 1;
    },
    dispose() { st.dispose(); },
  };
}
