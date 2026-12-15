/* A's scene: one cup, one sleeve. t: 0 on the cup, 1 flat and full width, 2 back on. */

import * as THREE from "three";
import { ALPHA, FLAT_W, FRONT, artTexture, clamp, drawArt, lerp, loadFonts, makeCup, makeSleeve, smooth, studio, type SceneHandle } from "../_kit/three";

export type SleeveScene = SceneHandle & { print(name: string, line: string): void; reset(): void };

const HOUSE = { name: "Divvit", line: "Be the startup people talk about over coffee." };

export async function mountSleeve(canvas: HTMLCanvasElement): Promise<SleeveScene> {
  await loadFonts();
  const st = studio(canvas, { key: 2.3, env: 0.62, area: 3.4, keyPos: [-3.2, 4.6, 4.2] });
  const { scene, camera } = st;

  const floor = new THREE.Mesh(st.own(new THREE.PlaneGeometry(30, 30)), st.own(new THREE.ShadowMaterial({ color: 0x1d0a52, opacity: 0.34 })));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  const cup = makeCup(st);
  scene.add(cup);
  const art = drawArt(HOUSE), map = artTexture(st, art);
  const sleeve = makeSleeve(st, map);
  scene.add(sleeve.group);

  let t = 0, phone = false, W = 1, H = 1;
  const ptr = { x: 0, cur: 0 };
  const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") ptr.x = e.clientX / innerWidth - 0.5; canvas.closest(".st-track")?.dispatchEvent(new Event("proto:wake")); };
  window.addEventListener("pointermove", onMove, { passive: true });

  const flatPos = new THREE.Vector3(), onPos = new THREE.Vector3(), flatQ = new THREE.Quaternion(), onQ = new THREE.Quaternion();
  const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -ALPHA);
  const dir = new THREE.Vector3(), up = new THREE.Vector3();

  const pose = () => {
    // how far through the flat step we are: 0 wrapped, 1 flat
    const f = t <= 1 ? t : 2 - t, second = clamp(t - 1);
    const loosen = smooth(0.08, 0.86, f), travel = smooth(0.2, 1, f), leave = smooth(0.3, 0.95, f);
    const near = smooth(0.4, 1, second);

    const d = phone ? lerp(6.5, 5.9, near) : lerp(5.1, 4.1, near), y = phone ? 0.85 : lerp(1.12, 1.02, near);
    camera.position.set(0, y + 0.5, d);
    camera.lookAt(0, phone ? 0.95 : lerp(0.82, 0.86, near), 0);
    if (phone) st.shift(0, -0.16); else camera.clearViewOffset();
    camera.updateMatrixWorld();

    const x = phone ? 0 : lerp(1.02, 0.92, near);
    cup.position.set(x + leave * (phone ? 2.4 : 4.2), 0, 0);
    cup.rotation.y = lerp(-0.42, 0.16, smooth(0, 1, second)) * (1 - leave) + ptr.cur * 0.5 * (1 - leave);

    // on the cup: the front of the sleeve, turned with it
    onQ.setFromAxisAngle(up.set(0, 1, 0), cup.rotation.y);
    onPos.copy(FRONT).applyQuaternion(onQ); onPos.x += x;
    // flat: square to the camera, sized to the frame
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 2, share = phone ? 1.62 : Math.min(0.84, (0.52 * 2.75 * H) / W);
    const dist = FLAT_W / (share * tan * camera.aspect);
    camera.getWorldDirection(dir);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    flatPos.copy(camera.position).addScaledVector(dir, dist).addScaledVector(up, dist * tan * (phone ? 0.17 : 0.02));
    flatQ.copy(camera.quaternion).multiply(upright);

    sleeve.group.position.lerpVectors(onPos, flatPos, travel);
    sleeve.group.quaternion.slerpQuaternions(onQ, flatQ, travel);
    sleeve.setOpen(loosen);
  };

  const redraw = (a: { name: string; line: string }) => { drawArt(a, art); map.needsUpdate = true; };

  return {
    setT(v) { t = v; },
    print(name, line) { redraw({ name, line }); },
    reset() { redraw(HOUSE); },
    resize(w, h) { W = w; H = h; phone = w < 800; st.size(w, h); },
    render() {
      const gap = ptr.x - ptr.cur;
      ptr.cur += gap * 0.06;
      pose();
      st.renderer.render(scene, camera);
      return Math.abs(gap) > 0.002;
    },
    dispose() { window.removeEventListener("pointermove", onMove); st.dispose(); },
  };
}
