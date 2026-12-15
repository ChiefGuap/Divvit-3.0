/* The cup on /proto/d. It's the cup image Raq supplied, with a plain corrugated
   sleeve added and lit by the cup's own light. A cup is round, so when it turns
   only the print moves: the shader wraps the artwork around the sleeve. Needs
   public/proto/d-cup.webp (inside the sleeve it holds a grey shade to multiply by
   the sleeve's colour). Numbers below are that image's pixels. */

import { drawArt, loadFonts, type Art } from "../_kit/three";

export const CUP_RATIO = 1158 / 1598;

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D cup, from, to; uniform vec3 baseA, baseB, glow, light; uniform float turn, wipe;
vec3 print(sampler2D t, vec3 base, float a, float v){
  a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
  // the sleeve is longer than the artwork, so the spare paper meets at the back
  vec2 q = vec2(.5 + a / 6.2831853 * 1.46, v);
  // mip level by hand: the wrap at the back would blur the seam otherwise
  vec2 px = vec2(3000., 1020.); vec2 d = vec2(dFdx(uv.x)*1158./456./6.2831853*1.46, dFdy(uv.y)*1598./665.) * px;
  vec3 c = textureLod(t, q, max(0., log2(max(abs(d.x), abs(d.y))))).rgb;
  float in_ = step(.004, q.x) * step(q.x, .996);
  float seam = smoothstep(.012, .0, abs(abs(a) - 3.14159265));
  return mix(base, c, in_) * (1. - .35 * seam);
}
void main(){
  vec4 c = texture(cup, uv); if (c.a < .004) { o = vec4(0.); return; }
  float x = uv.x * 1158., y = uv.y * 1598.;
  float cx = 581.3, r = 513.5 - (y - 370.) * .1152;
  float e = clamp((x - cx) / r, -1., 1.); e = sqrt(1. - e * e);
  float top = 540. + 54. * e, bot = 1190. + 77. * e;
  float s = clamp(y - top + .5, 0., 1.) * clamp(bot - y + .5, 0., 1.);
  float n = clamp((x - cx) / r, -.9999, .9999), a = asin(n);
  float v = clamp((y - top) / (bot - top), .004, .996);
  vec3 A = print(from, baseA, a + turn, v), B = print(to, baseB, a + turn, v);
  float w = smoothstep(0., .06, wipe * 1.06 - (n * .5 + .5));
  vec3 rgb = mix(c.rgb, mix(A, B, w) * c.rgb * 1.05, s);
  // the room's colour catches the edges
  float half_ = y < 285. ? 560. : r; float f = pow(clamp(abs(x - cx) / half_, 0., 1.), 7.);
  rgb = mix(rgb, rgb * (.45 + glow * 1.1), f * .3 * smoothstep(.8, 1., light.b));
  o = vec4(rgb * light * c.a, c.a);
}`;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

export type RealCup = {
  /** turn in radians; wipe 0 shows the first print, 1 the second; light tints the cup to match the room */
  draw(turn: number, wipe: number, light: [number, number, number]): void;
  dispose(): void;
};

export async function mountRealCup(cv: HTMLCanvasElement, from: Art, to: Art): Promise<RealCup> {
  const img = new Image(); img.src = "/proto/d-cup.webp";
  await Promise.all([loadFonts(), img.decode()]);
  cv.width = 1158; cv.height = 1598;
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error("WebGL2 isn't available");
  const pr = gl.createProgram()!;
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader"); gl.attachShader(pr, s); }
  gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(pr, n), U = { turn: u("turn"), wipe: u("wipe"), baseA: u("baseA"), baseB: u("baseB"), glow: u("glow"), light: u("light") };
  ["cup", "from", "to"].forEach((n, i) => gl.uniform1i(u(n), i));
  const tex = [0, 1, 2].map(() => gl.createTexture());
  const load = (i: number, src: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  load(0, img);
  const sheet = document.createElement("canvas");
  const put = (slot: 1 | 2, a: Art) => { load(slot, drawArt(a, sheet)); gl.uniform3fv(slot === 1 ? U.baseA : U.baseB, rgb(a.base ?? "#ddcffa")); };
  put(1, from); put(2, to); gl.uniform3fv(U.glow, rgb("#8c52ff")); gl.viewport(0, 0, cv.width, cv.height);
  return {
    draw(turn, wipe, light) { gl.uniform1f(U.turn, turn); gl.uniform1f(U.wipe, wipe); gl.uniform3fv(U.light, light); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    dispose() { tex.forEach((t) => gl.deleteTexture(t)); gl.deleteBuffer(buf); gl.deleteProgram(pr); },
  };
}
