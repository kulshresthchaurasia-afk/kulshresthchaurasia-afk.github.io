/*
  Squish Face Hero · CrazyUI (crazyui.com/motion/squish-face-hero)
  Licensed to one CrazyUI account for use in your own and client projects.
  Reselling or redistributing this code as a template, kit or library is not allowed.
  Licence ID: e7e175e4ef41 · 2026-12-24
*/
/* Adapted for this site: plain JavaScript, my own character, live eyes behind glasses, touch scrolling. */
function startSquish(hero, canvas, opts) {
const cleanups = [];
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)); };

/* ===========================================================================
   The faces. One picture per expression, all lined up with the resting one
   (tools/faces.py cuts them from the sheet and aligns them).
   ======================================================================== */
const FACE_FILES = ["smile", "hovered", "held", "pulled", "dazed", "fedUp", "kiss"];
// What he does → which picture. Like rameerez.com:
//   hovered  a mouse resting on him          held    the moment he's grabbed
//   pulled   while he's being stretched      tapped  a quick poke
//   dazed    let go after a proper pull      fedUp   grabbed four times running
const REACT = {
  hovered: "hovered", held: "held", pulled: "pulled", tapped: "held",
  dazed: "dazed", fedUp: "fedUp", shock: "held", ouch: "pulled", kiss: "kiss",
};

/* Geometry of the resting face (assets/faces/smile.png, 1024², 0..1, y down). */
const PX = 1024;
const px = (x, y) => [x / PX, y / PX];
const EYES = [
  { c: px(428, 378), r: [41 / PX, 23 / PX], iris: px(433, 378), ir: 23 / PX },
  { c: px(595, 378), r: [41 / PX, 23 / PX], iris: px(590, 378), ir: 23 / PX },
];
const SPOT = {
  mouth: px(512, 523), nose: px(512, 444), earL: px(320, 444), earR: px(701, 444),
  cheekL: px(394, 495), cheekR: px(641, 495), pivot: px(512, 780),
};
const ZONES = [
  ["mouth", SPOT.mouth, 88 / PX, 34 / PX],
  ["eye",   EYES[0].c, 60 / PX, 40 / PX],
  ["eye",   EYES[1].c, 60 / PX, 40 / PX],
  ["nose",  SPOT.nose, 46 / PX, 46 / PX],
  ["ear",   SPOT.earL, 30 / PX, 60 / PX],
  ["ear",   SPOT.earR, 30 / PX, 60 / PX],
];
const NECK = [0.64, 0.79];     // head to body, in image heights

const HAIR_COLORS = [
  null,                    // his own brown
  [1.00, 0.20, 0.55],      // hot pink
  [0.13, 0.27, 1.00],      // electric blue
  [0.18, 0.95, 0.62],      // mint
  [0.92, 0.90, 0.86],      // platinum
  [1.00, 0.45, 0.10],      // tangerine
];

/* ===========================================================================
   Page layout
   ======================================================================== */

let VW = 0, VH = 0, DPR = 1;
const img = { x: 0, y: 0, s: 1 };   // where the image square sits, CSS px

function layout() {
  VW = Math.max(1, hero.clientWidth); VH = Math.max(1, hero.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(VW * DPR); canvas.height = Math.round(VH * DPR);
  aim(1);
}
// The camera: opts.scene = { face, zoom, x, y } and is changed by the page as it scrolls
function aim(k) {
  const c = opts.scene, phone = VW <= 820;
  const s = (phone ? Math.min(VW * 1.42, VH * 0.66) : Math.min(VH * 0.95, VW * 0.72)) * c.zoom;
  const x = VW * c.x - s / 2, y = phone && c.zoom === 1 ? 58 : Math.max(VH * c.y - s * 0.4, VH - s);
  img.s += (s - img.s) * k; img.x += (x - img.x) * k; img.y += (y - img.y) * k;
}

/* ===========================================================================
   WebGL
   ======================================================================== */
const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
if (!gl) return () => {};

const VS = `
attribute vec2 aPos;    // image space, deformed
attribute vec2 aUv;     // image space, at rest
attribute float aShade;
uniform vec4 uImg;      // x, y, size (CSS px)
uniform vec2 uView;
varying vec2 vUv;
varying float vShade;
void main() {
  vec2 p = uImg.xy + aPos * uImg.z;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  vUv = aUv; vShade = aShade;
}`;

const FS = `
precision highp float;
varying vec2 vUv;
varying float vShade;
uniform sampler2D uFaceA, uFaceB, uHair1, uShut, uClean, uRest;
uniform float uMix;                 // 0 = face A, 1 = face B
uniform float uLiveA, uLiveB;       // 1 if that face is the resting one (live eyes)
uniform vec4 uEyeA, uEyeB;
uniform vec3 uIrisA, uIrisB;
uniform vec2 uGazeA, uGazeB;
uniform vec2 uLidA, uLidB;
uniform vec3 uHair; uniform float uHairAmt;
uniform float uBlush;
uniform vec2 uCheekA, uCheekB;
uniform float uFade, uGlow, uLight;

// Live eyes: uClean holds the whites, with the eye opening in its alpha. The
// iris slides inside it, and a lid is the closed-eye picture wiped down over it.
vec3 eye(vec2 uv, vec3 base, vec4 E, vec3 I, vec2 gaze, float up) {
  vec2 l = (uv - E.xy) / E.zw;
  float zone = 1.0 - smoothstep(0.8, 1.0, length(l / vec2(1.42, 1.95)));
  if (zone <= 0.0) return base;
  vec3 c = base; vec4 w = texture2D(uClean, uv);
  if (w.a > 0.01) {
    vec2 q = (uv - gaze - I.xy) / I.z, p = I.xy + q * I.z;
    if (texture2D(uClean, p).a < 0.95) p.y = 2.0 * I.y - p.y;
    c = mix(base, mix(w.rgb, texture2D(uRest, p).rgb, 1.0 - smoothstep(0.92, 1.0, length(q))), w.a);
  }
  if (up > 0.001) {
    float edge = mix(-1.3, 1.35, up) - 0.22 * l.x * l.x * (1.0 - up);
    c = mix(c, texture2D(uShut, uv).rgb, zone * (1.0 - smoothstep(edge - 0.1, edge + 0.1, l.y)));
    c *= 1.0 - 0.6 * w.a * exp(-(l.y - edge) * (l.y - edge) / 0.02) * smoothstep(0.0, 0.1, up);
  }
  return c;
}
vec3 live(vec2 uv, vec3 c) {
  c = eye(uv, c, uEyeA, uIrisA, uGazeA, uLidA.x);
  return eye(uv, c, uEyeB, uIrisB, uGazeB, uLidB.x);
}

vec3 dye(vec3 c, float mask) {
  if (uHairAmt < 0.001) return c;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 dyed = uHair * (0.16 + 2.2 * lum) + vec3(pow(lum, 3.0) * 0.9);
  return mix(c, clamp(dyed, 0.0, 1.0), mask * uHairAmt);
}

void main() {
  vec2 uv = vUv;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
  vec4 a = texture2D(uFaceA, uv), b = texture2D(uFaceB, uv);
  vec3 ca = a.rgb, cb = b.rgb;
  if (uLiveA > 0.5 && uMix < 0.999) ca = live(uv, ca);
  if (uLiveB > 0.5 && uMix > 0.001) cb = live(uv, cb);
  float hm = texture2D(uHair1, uv).r; ca = dye(ca, hm);
  cb = dye(cb, hm);
  float alpha = mix(a.a, b.a, uMix);
  vec3 c = mix(ca * a.a, cb * b.a, uMix) / max(alpha, 0.001);
  alpha *= 1.0 - uFade * smoothstep(0.9, 0.995, uv.y);   // fade the crop only if it shows
  if (alpha < 0.003) discard;
  if (uBlush > 0.001) {
    float bl = exp(-dot(uv - uCheekA, uv - uCheekA) / 0.0026) + exp(-dot(uv - uCheekB, uv - uCheekB) / 0.0026);
    c = mix(c, vec3(1.0, 0.4, 0.44), clamp(bl, 0.0, 1.0) * uBlush * 0.32);
  }
  c *= vShade;
  // red room: darker skin tones, a hard red light on both edges
  c = pow(c, vec3(1.12)) * mix(1.0, 0.78, smoothstep(0.55, 1.0, uv.y));
  float l = texture2D(uRest, uv + vec2(-0.02, -0.008)).a, q = texture2D(uRest, uv + vec2(0.02, -0.008)).a;
  float l2 = texture2D(uRest, uv + vec2(-0.045, -0.015)).a, q2 = texture2D(uRest, uv + vec2(0.045, -0.015)).a;
  float rim = (1.0 - l) * 0.75 + (1.0 - q) + (1.0 - l2) * 0.22 + (1.0 - q2) * 0.32;
  rim *= 1.0 - smoothstep(0.47, 0.5, uv.y) * (1.0 - smoothstep(0.64, 0.68, uv.y)) * (1.0 - smoothstep(0.17, 0.21, abs(uv.x - 0.5)));   // not on the neck
  c *= uLight;   // the opening starts with only the red edge light
  c += vec3(0.95, 0.07, 0.06) * clamp(rim, 0.0, 1.0) * uGlow * (0.35 + 0.9 * dot(c, vec3(0.333)));
  c = mix(c, c * vec3(1.06, 0.9, 0.88), 0.7);
  gl_FragColor = vec4(c * alpha, alpha);
}`;

function shader(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = {};
for (const n of ["uImg","uView","uFaceA","uFaceB","uHair1","uShut","uClean","uRest","uMix","uLiveA","uLiveB","uEyeA","uEyeB","uIrisA","uIrisB","uGazeA","uGazeB","uLidA","uLidB","uHair","uHairAmt","uBlush","uCheekA","uCheekB","uFade","uGlow","uLight"])
  U[n] = gl.getUniformLocation(prog, n);

/* ===========================================================================
   The skin: a grid of nodes over the picture (plus a margin to stretch into).
   Each node has a displacement from rest; the sheet obeys a damped wave
   equation with a pull back to rest:   a = c²∇²d − ω²d − γv + ν∇²v
   ======================================================================== */
const N = 72, M = N + 1, PAD = 0.16;
const H = (1 + 2 * PAD) / N, INV_H2 = 1 / (H * H);
const COUNT = M * M;
const rx = new Float32Array(COUNT), ry = new Float32Array(COUNT);
const dx = new Float32Array(COUNT), dy = new Float32Array(COUNT);
const vx = new Float32Array(COUNT), vy = new Float32Array(COUNT);
const ax = new Float32Array(COUNT), ay = new Float32Array(COUNT);
const om2 = new Float32Array(COUNT);
const headW = new Float32Array(COUNT);
const grabW = new Float32Array(COUNT);
const grabOx = new Float32Array(COUNT), grabOy = new Float32Array(COUNT);
const pos = new Float32Array(COUNT * 2);
const shade = new Float32Array(COUNT);
const WOBBLE = 2.4 * Math.PI * 2;
const REACH = 0.1;
const C2 = (REACH * WOBBLE) ** 2;
const GAMMA = 2 * 0.15 * WOBBLE;
const NU = 0.009;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const headness = (v) => 1 - smooth(NECK[0], NECK[1], v);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const k = j * M + i;
  rx[k] = -PAD + i * H; ry[k] = -PAD + j * H;
  om2[k] = WOBBLE * WOBBLE * (1 + smooth(0.76, 0.9, ry[k]) * 2.5);
  headW[k] = headness(ry[k]);
}

const uvBuf = gl.createBuffer(), posBuf = gl.createBuffer(), shadeBuf = gl.createBuffer(), idxBuf = gl.createBuffer();
{
  const uv = new Float32Array(COUNT * 2);
  for (let k = 0; k < COUNT; k++) { uv[k * 2] = rx[k]; uv[k * 2 + 1] = ry[k]; }
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const idx = new Uint16Array(N * N * 6); let n = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * M + i, b = a + 1, c = a + M, d = c + 1;
    idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
}
gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER, shadeBuf); gl.bufferData(gl.ARRAY_BUFFER, shade, gl.DYNAMIC_DRAW);
const attr = (name, buf, size) => { const l = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
attr("aUv", uvBuf, 2); attr("aPos", posBuf, 2); attr("aShade", shadeBuf, 1);

/* ===========================================================================
   Textures
   ======================================================================== */
const load = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = src; });
function texture(image) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
const TEX = {};                  // name → { face, hair }
let cleanTex = null, hairTex = null, shutTex = null;
function bindFaces(a, b) {
  const unit = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
  unit(0, TEX[a].face); unit(1, TEX[b].face); unit(2, hairTex); unit(3, shutTex); unit(4, cleanTex); unit(5, TEX.smile.face);
}

let mapData = null, MAPW = 0;    // low-res copy of the resting face's alpha + hair, for hit-testing
function mapAt(u, v) {
  if (!mapData || u < 0 || v < 0 || u >= 1 || v >= 1) return [0, 0];
  const i = ((Math.floor(v * MAPW) * MAPW) + Math.floor(u * MAPW)) * 4;
  return [mapData[i] / 255, mapData[i + 3] / 255]; // hair, alpha
}

/* ===========================================================================
   State
   ======================================================================== */
const now = () => performance.now();
const pointer = { x: -1, y: -1, u: 0.5, v: 0.3, seen: false, inside: false, lastMove: now(), vu: 0, vv: 0, type: "mouse" };
const hand = { on: false, startU: 0, startV: 0, u: 0, v: 0, downAt: 0, moved: 0, zone: null, peak: 0 };
const hand2 = { on: false, id: -1, startU: 0, startV: 0, u: 0, v: 0 };   // a second finger, for pinching
const grab2W = new Float32Array(COUNT), grab2Ox = new Float32Array(COUNT), grab2Oy = new Float32Array(COUNT);
const reach = (h) => {
  const x = h.u - h.startU, y = h.v - h.startV, len = Math.hypot(x, y), L = 0.3, k = len > 1e-6 ? (L * Math.tanh(len / L)) / len : 0;
  return [x * k, y * k];
};
const head = { a: 0, av: 0, tx: 0, ty: 0, tvx: 0, tvy: 0 };
const W = { pucker: 0, squint: 0, blink: 0, wink: 0, doze: 0, blush: 0 };
const T = { ...W };
const gaze = [[0, 0], [0, 0]];
let gazeTarget = null;
let hairIdx = 0, hairAmt = 0, hairCol = [1, 0.2, 0.55], hairFrom = null, hairT = 1;
let mood = { face: null, until: 0 };
let grabs = [];
let overSince = 0;
let act = null;
let nextBlink = now() + 2000, blinkPhase = -1;
let lids = opts.scene.sleep ? 1 : 0, light = opts.scene.light ?? 1;   // the opening: eyes shut, in the dark
let lidTest = null;               // [upper, lower], for checking the lids by hand (window.__face.lids)
// the cross-fade between pictures
const show = { a: "smile", b: "smile", mix: 1, speed: 9 };
function setPicture(name, ms = 110) {
  if (name === show.b || !TEX[name]) return;   // not loaded yet: keep the face he has, try again next frame
  if (show.mix > 0.5) show.a = show.b;
  show.b = name; show.mix = 0; show.speed = 1000 / ms;
}

/* --------- coordinate helpers --------- */
function toImage(x, y) {
  let u = (x - img.x) / img.s, v = (y - img.y) / img.s;
  const hw = headness(v);
  if (hw > 0) {
    const px0 = SPOT.pivot[0] + head.tx, py0 = SPOT.pivot[1] + head.ty;
    const a = -head.a * hw, cs = Math.cos(a), sn = Math.sin(a);
    const ox = u - px0, oy = v - py0;
    u = px0 + ox * cs - oy * sn - head.tx * hw; v = py0 + ox * sn + oy * cs - head.ty * hw;
  }
  return [u, v];
}
function toScreen(u, v) {
  const hw = headness(v);
  const a = head.a * hw, cs = Math.cos(a), sn = Math.sin(a);
  const ox = u - SPOT.pivot[0], oy = v - SPOT.pivot[1];
  u = SPOT.pivot[0] + ox * cs - oy * sn + head.tx * hw; v = SPOT.pivot[1] + ox * sn + oy * cs + head.ty * hw;
  return [img.x + u * img.s, img.y + v * img.s];
}
function zoneAt(u, v) {
  const [hair, alpha] = mapAt(u, v);
  if (alpha < 0.5) return null;
  for (const [name, c, zx, zy] of ZONES) {
    const ex = (u - c[0]) / zx, ey = (v - c[1]) / zy;
    if (ex * ex + ey * ey < 1) return name;
  }
  if (hair > 0.35) return "hair";
  if (v < NECK[0] + 0.03) return "face";
  return "body";
}

/* --------- floating bits --------- */
const HEART = `<svg viewBox="0 0 24 24"><path fill="#ff3d7f" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.2 0 3.6 1.2 4.4 2.6.8-1.4 2.2-2.6 4.4-2.6 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg>`;
const STAR = `<svg viewBox="0 0 24 24"><path fill="#ffd23f" d="M12 2l2.7 6.6 7.1.6-5.4 4.6 1.7 7-6.1-3.8-6.1 3.8 1.7-7L2.2 9.2l7.1-.6z"/></svg>`;
const floats = new Set();
function float(html, u, v, opts = {}) {
  const [x, y] = toScreen(u, v);
  const el = document.createElement("span");
  el.className = "sqf-float"; el.innerHTML = html;
  el.style.left = x + "px"; el.style.top = y + "px";
  el.style.fontSize = (opts.size || img.s * 0.035) + "px";
  el.style.setProperty("--dx", (opts.dx ?? (Math.random() * 60 - 30)) + "px");
  el.style.setProperty("--rot", (Math.random() * 40 - 20) + "deg");
  el.addEventListener("animationend", () => el.remove());
  hero.appendChild(el);
  floats.add(el); el.addEventListener("animationend", () => floats.delete(el));
}

/* ===========================================================================
   Physics
   ======================================================================== */
function physics(dt) {
  const holding = hand.on;
  let pullX = 0, pullY = 0;
  if (holding) {
    const ddx = hand.u - hand.startU, ddy = hand.v - hand.startV;
    const len = Math.hypot(ddx, ddy), L = 0.3;
    const k = len > 1e-6 ? (L * Math.tanh(len / L)) / len : 0;
    pullX = ddx * k; pullY = ddy * k;
    hand.peak = Math.max(hand.peak, Math.hypot(pullX, pullY));
  }
  let pull2X = 0, pull2Y = 0;
  if (hand2.on) { [pull2X, pull2Y] = reach(hand2); hand.peak = Math.max(hand.peak, Math.hypot(pull2X, pull2Y)); }
  const rub = !holding && pointer.inside && pointer.type === "mouse";
  const rubR2 = 0.06 * 0.06;

  for (let j = 0; j < M; j++) {
    const jm = j > 0 ? j - 1 : j, jp = j < N ? j + 1 : j;
    for (let i = 0; i < M; i++) {
      const im = i > 0 ? i - 1 : i, ip = i < N ? i + 1 : i;
      const k = j * M + i, l = j * M + im, r = j * M + ip, u = jm * M + i, d = jp * M + i;
      const lapX = (dx[l] + dx[r] + dx[u] + dx[d] - 4 * dx[k]) * INV_H2;
      const lapY = (dy[l] + dy[r] + dy[u] + dy[d] - 4 * dy[k]) * INV_H2;
      const lvX = (vx[l] + vx[r] + vx[u] + vx[d] - 4 * vx[k]) * INV_H2;
      const lvY = (vy[l] + vy[r] + vy[u] + vy[d] - 4 * vy[k]) * INV_H2;
      let fx = C2 * lapX - om2[k] * dx[k] - GAMMA * vx[k] + NU * lvX;
      let fy = C2 * lapY - om2[k] * dy[k] - GAMMA * vy[k] + NU * lvY;
      const gw = grabW[k];
      if (holding && gw > 0) {
        const tx = hand.startU + pullX + grabOx[k] * (1 - 0.25 * gw), ty = hand.startV + pullY + grabOy[k] * (1 - 0.25 * gw);
        fx += gw * (4200 * (tx - rx[k] - dx[k]) - 90 * vx[k]);
        fy += gw * (4200 * (ty - ry[k] - dy[k]) - 90 * vy[k]);
      } else if (rub) {
        const ox = rx[k] + dx[k] - pointer.u, oy = ry[k] + dy[k] - pointer.v;
        const d2 = ox * ox + oy * oy;
        if (d2 < rubR2 * 4) {
          const w = Math.exp(-d2 / rubR2) * 26;
          fx += w * (pointer.vu * 0.22 - vx[k]);
          fy += w * (pointer.vv * 0.22 - vy[k]);
        }
      }
      const g2 = grab2W[k];
      if (hand2.on && g2 > 0) {
        fx += g2 * (4200 * (hand2.startU + pull2X + grab2Ox[k] * (1 - 0.25 * g2) - rx[k] - dx[k]) - 90 * vx[k]);
        fy += g2 * (4200 * (hand2.startV + pull2Y + grab2Oy[k] * (1 - 0.25 * g2) - ry[k] - dy[k]) - 90 * vy[k]);
      }
      ax[k] = fx; ay[k] = fy;
    }
  }
  for (let k = 0; k < COUNT; k++) {
    vx[k] += ax[k] * dt; vy[k] += ay[k] * dt;
    if (vx[k] > 8) vx[k] = 8; else if (vx[k] < -8) vx[k] = -8;
    if (vy[k] > 8) vy[k] = 8; else if (vy[k] < -8) vy[k] = -8;
    dx[k] += vx[k] * dt; dy[k] += vy[k] * dt;
    if (!(Math.abs(dx[k]) < 0.7 && Math.abs(dy[k]) < 0.7)) { dx[k] = dy[k] = vx[k] = vy[k] = 0; }
  }

  // the head leans into a pull, on a floppy neck
  let aT = 0, txT = 0, tyT = 0;
  if (holding && hand.startV < NECK[1]) { aT = Math.max(-0.22, Math.min(0.22, pullX * 0.8)); txT = pullX * 0.1; tyT = pullY * 0.08; }
  else if (pointer.seen) aT = Math.max(-0.04, Math.min(0.04, (pointer.u - 0.5) * 0.05));
  if (act && act.tilt) aT += act.tilt;
  head.av += ((aT - head.a) * 70 - head.av * 7) * dt; head.a += head.av * dt;
  head.tvx += ((txT - head.tx) * 60 - head.tvx * 9) * dt; head.tx += head.tvx * dt;
  head.tvy += ((tyT - head.ty) * 60 - head.tvy * 9) * dt; head.ty += head.tvy * dt;
}

function impulse(u, v, strength, radius = 0.08, inward = false) {
  for (let k = 0; k < COUNT; k++) {
    const ox = rx[k] + dx[k] - u, oy = ry[k] + dy[k] - v;
    const d = Math.hypot(ox, oy) + 1e-5;
    const w = Math.exp(-(d * d) / (radius * radius)) * strength * (inward ? -1 : 1);
    vx[k] += (ox / d) * w; vy[k] += (oy / d) * w;
  }
}
function jolt(vxAdd, vyAdd) {
  for (let k = 0; k < COUNT; k++) { vx[k] += vxAdd * headW[k]; vy[k] += vyAdd * headW[k]; }
}

/* ===========================================================================
   Pointer
   ======================================================================== */
function onMove(e) {
  const t = now();
  const r = hero.getBoundingClientRect();
  const lx = e.clientX - r.left, ly = e.clientY - r.top;
  const [u, v] = toImage(lx, ly);
  if (hand.on && e.pointerId !== hand.id) { if (hand2.on && e.pointerId === hand2.id) { hand2.u = u; hand2.v = v; } return; }
  const dtm = Math.max(8, t - pointer.lastMove) / 1000;
  if (pointer.seen) {
    pointer.vu = pointer.vu * 0.5 + ((u - pointer.u) / dtm) * 0.5;
    pointer.vv = pointer.vv * 0.5 + ((v - pointer.v) / dtm) * 0.5;
  }
  pointer.over = hand.on || (hero.contains(e.target) && !e.target.closest("button")); pointer.x = lx; pointer.y = ly; pointer.u = u; pointer.v = v;
  pointer.seen = true; pointer.lastMove = t; pointer.type = e.pointerType || "mouse";
  if (hand.on) {
    hand.u = u; hand.v = v;
    hand.moved = Math.max(hand.moved, Math.hypot(u - hand.startU, v - hand.startV) * img.s);
  }
  wake();
}
function onDown(e) {
  if (e.button && e.button !== 0) return;
  if (e.target.closest && e.target.closest("a, button")) return;
  const touch = e.pointerType === "touch";
  if (touch && !opts.scene.touch) return;
  if (hand.on) { if (touch && !hand2.on) pinch(e); return; }
  onMove(e);
  const zone = zoneAt(pointer.u, pointer.v);
  if (!zone) return;
  if (touch && (zone === "body" || (zone === "hair" && opts.scene.touch < 2))) return;   // these stay free for scrolling
  e.preventDefault();
  try { hero.setPointerCapture(e.pointerId); } catch (_) {}
  if (act) endAct();
  hand.on = true; hand.id = e.pointerId; hand.zone = zone; hand.downAt = now(); hand.moved = 0; hand.peak = 0;
  hand.startU = hand.u = pointer.u; hand.startV = hand.v = pointer.v;
  const R = zone === "body" ? 0.12 : 0.1;
  for (let k = 0; k < COUNT; k++) {
    const ox = rx[k] + dx[k] - pointer.u, oy = ry[k] + dy[k] - pointer.v;
    const d2 = ox * ox + oy * oy;
    grabW[k] = d2 < R * R * 4 ? Math.exp(-d2 / (R * R * 0.45)) : 0;
    grabOx[k] = ox; grabOy[k] = oy;
  }
  hero.style.cursor = "grabbing";
}
function pinch(e) {
  const r = hero.getBoundingClientRect(), [u, v] = toImage(e.clientX - r.left, e.clientY - r.top);
  if (!zoneAt(u, v)) return;
  try { hero.setPointerCapture(e.pointerId); } catch (_) {}
  hand2.on = true; hand2.id = e.pointerId; hand2.startU = hand2.u = u; hand2.startV = hand2.v = v;
  for (let k = 0; k < COUNT; k++) {
    const ox = rx[k] + dx[k] - u, oy = ry[k] + dy[k] - v, d2 = ox * ox + oy * oy;
    grab2W[k] = d2 < 0.04 ? Math.exp(-d2 / 0.0045) : 0; grab2Ox[k] = ox; grab2Oy[k] = oy;
  }
}
function onUp(e) {
  if (!hand.on) return;
  if (e.pointerId !== undefined && e.pointerId !== hand.id) { if (e.pointerId === hand2.id) { hand2.on = false; grab2W.fill(0); } return; }
  hand.on = hand2.on = false; grabW.fill(0); grab2W.fill(0);
  hero.style.cursor = "";
  const t = now();
  const quick = hand.peak < 0.03 || (t - hand.downAt < 320 && hand.moved < 7);
  if (quick) { tap(hand.zone, hand.startU, hand.startV); return; }
  grabs = grabs.filter((g) => t - g < 15000); grabs.push(t);
  if (grabs.length >= 4) { mood = { face: "fedUp", until: t + 2600 }; grabs = []; if (opts.onRelease) opts.onRelease(true); return; }
  const pulled = Math.min(1, hand.peak / 0.3);
  if (opts.onRelease) opts.onRelease(false);
  mood = { face: "dazed", until: t + 600 + pulled * 2000 };
  if (pulled > 0.35) for (let i = 0; i < 3; i++) setTimeout(() => float(STAR, 0.38 + Math.random() * 0.25, 0.1 + Math.random() * 0.05, { size: img.s * 0.028 }), i * 120);
}
function tap(zone, u, v) {
  if (zone === "hair" && opts.hairClick) {
    hairIdx = (hairIdx + 1) % HAIR_COLORS.length;
    const to = HAIR_COLORS[hairIdx];
    hairFrom = { col: hairAmt > 0.01 ? hairCol.slice() : (to || hairCol).slice(), amt: hairAmt };
    hairT = 0;
    mood = { face: "tapped", until: now() + 450 };
    jolt(0, -0.35);
    for (let i = 0; i < 4; i++) setTimeout(() => float(STAR, u + (Math.random() - 0.5) * 0.14, v, { size: img.s * 0.028 }), i * 70);
    return;
  }
  if (zone === "mouth") { mood = { face: "kiss", until: now() + 1300 }; return; }
  if (zone === "nose" || zone === "eye") { impulse(u, v, 0.8, 0.06, true); mood = { face: "ouch", until: now() + 520 }; return; }
  impulse(u, v, 0.7, 0.07, zone !== "ear");
  mood = { face: "tapped", until: now() + 380 };
}

on(window, "pointermove", onMove, { passive: true });
on(hero, "pointerdown", onDown);
// once he's held, the page must not scroll or zoom under the fingers (pointerdown always comes first)
for (const ev of ["touchstart", "touchmove", "gesturestart"]) on(hero, ev, (e) => { if ((hand.on || (opts.scene.touch && e.touches && e.touches.length > 1)) && e.cancelable) e.preventDefault(); }, { passive: false });
on(window, "pointerup", onUp);
on(window, "pointercancel", onUp);
on(window, "blur", onUp);

/* ===========================================================================
   Idle routines: when nobody's touched anything for a few seconds.
   ======================================================================== */
const ACTS = {
  shifty: [[650, () => { gazeTarget = [0.05, 0.5]; }], [700, () => { gazeTarget = [0.95, 0.48]; }], [500, () => { gazeTarget = [0.1, 0.52]; T.squint = 0.4; }], [400, () => { gazeTarget = null; }]],
  roll: [[300, () => { gazeTarget = [0.02, 0.5]; }], [900, (t) => { const a = Math.PI - t * Math.PI; gazeTarget = [0.5 + Math.cos(a) * 0.5, 0.5 - Math.sin(a) * 0.45]; T.squint = 0.3; }], [500, () => { gazeTarget = null; T.squint = 0.4; }]],
  wink: [[260, () => { gazeTarget = null; }], [380, () => { T.wink = 1; T.squint = 0.25; }], [500, () => { T.wink = 0; }]],
  kiss: [[400, () => { gazeTarget = null; }], [1400, () => { mood = { face: "kiss", until: now() + 60 }; }], [300, () => {}]],
  doze: [[900, () => { T.doze = 0.55; act.tilt = 0.03; }], [600, () => { T.doze = 1; act.tilt = 0.07; }], [400, () => { T.doze = 0.5; act.tilt = 0.03; }],
         [3200, () => { T.doze = 1; act.tilt = 0.12; }], [700, () => { T.doze = 0; act.tilt = 0; if (!act.woke) { mood = { face: "shock", until: now() + 600 }; jolt(0, -0.4); act.woke = true; } }]],
};
const ACT_NAMES = Object.keys(ACTS);
let idleNext = now() + 4500, lastAct = "";
function startAct(name) { act = { name, steps: ACTS[name], i: 0, t0: now(), tilt: 0 }; lastAct = name; }
function wake() {
  if (!act) { idleNext = now() + 4500; return; }
  if (act.name === "doze" && act.i < 4) { act.i = 4; act.t0 = now(); }
  else if (act.name !== "doze") endAct();
  idleNext = now() + 4500;
}
function endAct() {
  act = null; gazeTarget = null; T.doze = 0; T.wink = 0; T.squint = 0;
  idleNext = now() + 3000 + Math.random() * 2500;
}
function runAct(t) {
  if (!act) {
    if (opts.idle && opts.scene.face === "smile" && t > idleNext && !hand.on && mood.until < t && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const pool = ACT_NAMES.filter((n) => n !== lastAct);
      startAct(pool[Math.floor(Math.random() * pool.length)]);
    } else return;
  }
  let step = act.steps[act.i];
  while (step && t - act.t0 > step[0]) { act.t0 += step[0]; act.i++; step = act.steps[act.i]; }
  if (!step) { endAct(); return; }
  T.squint = 0;
  step[1]((t - act.t0) / step[0]);
}

/* ===========================================================================
   Frame
   ======================================================================== */
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let last = now(), lastKissHeart = 0, raf = 0, stopped = false;
function frame() {
  const t = now();
  const realDt = (t - last) / 1000;
  const dt = Math.min(0.05, realDt); last = t;

  aim(still ? 1 : 1 - Math.exp(-dt * 4.2));
  if (pointer.seen && !hand.on) [pointer.u, pointer.v] = toImage(pointer.x, pointer.y);
  const zone = pointer.seen && pointer.over ? zoneAt(pointer.u, pointer.v) : null;
  pointer.inside = !!zone && pointer.seen && t - pointer.lastMove < 4000;
  if (!hand.on) hero.style.cursor = !zone ? "" : zone === "hair" ? (opts.hairClick ? "pointer" : "grab") : "grab";
  if (t - pointer.lastMove > 60) { pointer.vu *= 0.8; pointer.vv *= 0.8; }

  // ---- which face ----
  for (const k in T) if (!act || !["doze", "wink", "squint"].includes(k)) T[k] = 0;
  runAct(t);
  const over = !hand.on && pointer.inside && pointer.type === "mouse";
  if (!over) overSince = 0; else if (!overSince) overSince = t;
  const hov = over && t - overSince > 120 ? zone : null;

  let face = null;
  if (hand.on) {
    const pull = Math.max(Math.hypot(hand.u - hand.startU, hand.v - hand.startV), hand2.on ? Math.hypot(hand2.u - hand2.startU, hand2.v - hand2.startV) : 0);
    face = pull > 0.045 ? "pulled" : "held";
  } else if (mood.until > t) face = mood.face;
  else if (hov === "mouth") face = "kiss";
  else if (hov === "ear") face = "shock";
  else if (hov === "face" || hov === "body" || hov === "nose" || hov === "eye") face = "hovered";
  if (face && act) endAct();
  setPicture(face ? REACT[face] : opts.scene.face, face === "dazed" || face === "fedUp" ? 160 : 110);

  if (face === "kiss") { T.pucker = 1; T.squint = 0.45; T.blush = 0.8; }
  if (face === "pulled") T.blush = 0.5;
  if (face === "kiss" && t - lastKissHeart > 420) { lastKissHeart = t; float(HEART, SPOT.mouth[0] + 0.07, SPOT.mouth[1] - 0.02); }
  if (face === "dazed" && Math.random() < 0.05) float(STAR, 0.4 + Math.random() * 0.2, 0.08, { size: img.s * 0.025 });

  const ease = (k, rate) => { W[k] += (T[k] - W[k]) * Math.min(1, dt * rate); };
  ease("pucker", 14); ease("squint", 14); ease("wink", 22); ease("doze", 4); ease("blush", 5);
  show.mix = Math.min(1, show.mix + realDt * show.speed);   // real time: a slow frame never leaves a half-blend

  // ---- blinks (only the resting face has live eyes) ----
  const calm = show.b === "smile" && show.mix >= 1;
  if (blinkPhase < 0 && t > nextBlink && calm) blinkPhase = 0;
  if (blinkPhase >= 0) {
    blinkPhase += dt * 1000;
    const b = blinkPhase < 75 ? blinkPhase / 75 : blinkPhase < 140 ? 1 : 1 - (blinkPhase - 140) / 110;
    W.blink = Math.max(0, Math.min(1, b));
    if (blinkPhase > 250) { blinkPhase = -1; W.blink = 0; nextBlink = t + 1800 + Math.random() * 3800; if (Math.random() < 0.18) nextBlink = t + 260; }
  }

  if (lids > 0 || opts.scene.sleep) {
    lids = opts.scene.sleep ? 1 : Math.max(0, lids - dt / 0.42);
    W.blink = lids * lids * (3 - 2 * lids); blinkPhase = -1; nextBlink = t + 2600;
  }
  light += ((opts.scene.light ?? 1) - light) * Math.min(1, dt * 5);

  // ---- gaze ----
  const look = gazeTarget ? gazeTarget : pointer.seen && t - pointer.lastMove < 5000 ? [pointer.u, pointer.v] : null;
  EYES.forEach((e, i) => {
    let tx = 0, ty = 0;
    if (look) {
      const ox = look[0] - e.c[0], oy = (look[1] - e.c[1]) * 1.15;
      const d = Math.hypot(ox, oy);
      const s = d / (d + 0.12);
      tx = (ox / (d || 1)) * s; ty = (oy / (d || 1)) * s;
    }
    const mx = 15 / PX, my = 5 / PX;
    const goalX = e.c[0] + tx * mx - e.iris[0], goalY = e.c[1] + ty * my - e.iris[1];
    gaze[i][0] += (goalX - gaze[i][0]) * Math.min(1, dt * 22);
    gaze[i][1] += (goalY - gaze[i][1]) * Math.min(1, dt * 22);
  });

  // ---- hair dye ----
  if (hairT < 1) {
    hairT = Math.min(1, hairT + dt * 3.2);
    const e = hairT * hairT * (3 - 2 * hairT);
    const to = HAIR_COLORS[hairIdx];
    const toCol = to || hairFrom.col, toAmt = to ? 1 : 0;
    for (let c = 0; c < 3; c++) hairCol[c] = hairFrom.col[c] + (toCol[c] - hairFrom.col[c]) * e;
    hairAmt = hairFrom.amt + (toAmt - hairFrom.amt) * e;
  }

  // ---- physics ----
  const SUB = 1 / 240;
  let steps = Math.min(12, Math.round(dt / SUB) || 1);
  while (steps--) physics(SUB);

  // ---- lids (needed for the squash and the shader) ----
  const upper = Math.min(1, Math.max(W.blink, W.squint * 0.42, W.doze * 0.55, W.pucker * 0.4));   // dozing = heavy, sleepy lids
  const lower = Math.min(1, Math.max(W.squint * 0.3, W.pucker * 0.25));
  const lidA = lidTest ? lidTest : [upper, lower];
  const lidB = lidTest ? lidTest : [Math.max(upper, W.wink), Math.max(lower, W.wink * 0.5)];

  // ---- positions ----
  const cs = Math.cos(head.a), sn = Math.sin(head.a);
  const breathe = Math.sin(t / 900) * 0.002;
  for (let k = 0; k < COUNT; k++) {
    let x = rx[k] + dx[k];
    let y = ry[k] + dy[k];
    const hw = headW[k];
    if (hw > 0) {
      const a = head.a * hw;
      const c = hw === 1 ? cs : Math.cos(a), s = hw === 1 ? sn : Math.sin(a);
      const ox = x - SPOT.pivot[0], oy = y - SPOT.pivot[1];
      x = SPOT.pivot[0] + ox * c - oy * s + head.tx * hw;
      y = SPOT.pivot[1] + ox * s + oy * c + head.ty * hw + breathe * hw;
    }
    pos[k * 2] = x; pos[k * 2 + 1] = y;
  }
  // fake light from the deformation: pulled skin lifts, bunched skin darkens
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = j * M + i;
    const l = i > 0 ? k - 1 : k, r = i < N ? k + 1 : k, u = j > 0 ? k - M : k, d = j < N ? k + M : k;
    const div = ((dx[r] - dx[l]) / ((r - l) || 1) + (dy[d] - dy[u]) / (((d - u) / M) || 1)) / H;
    const hgt = (n) => Math.hypot(dx[n], dy[n]);
    const gx = (hgt(r) - hgt(l)) / H, gy = (hgt(d) - hgt(u)) / H;
    shade[k] = Math.max(0.7, Math.min(1.18, 1 + div * 0.35 - gx * 0.25 - gy * 0.35));
  }

  // ---- draw ----
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
  gl.bindBuffer(gl.ARRAY_BUFFER, shadeBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, shade);
  bindFaces(show.a, show.b);
  gl.uniform1f(U.uMix, show.mix);
  gl.uniform1f(U.uLiveA, show.a === "smile" ? 1 : 0);
  gl.uniform1f(U.uLiveB, show.b === "smile" ? 1 : 0);
  gl.uniform4f(U.uImg, img.x, img.y, img.s, 0);
  gl.uniform2f(U.uView, VW, VH);
  const [A, B] = EYES;
  gl.uniform4f(U.uEyeA, A.c[0], A.c[1], A.r[0], A.r[1]);
  gl.uniform4f(U.uEyeB, B.c[0], B.c[1], B.r[0], B.r[1]);
  gl.uniform3f(U.uIrisA, A.iris[0], A.iris[1], A.ir);
  gl.uniform3f(U.uIrisB, B.iris[0], B.iris[1], B.ir);
  gl.uniform2f(U.uGazeA, gaze[0][0], gaze[0][1]);
  gl.uniform2f(U.uGazeB, gaze[1][0], gaze[1][1]);
  gl.uniform2f(U.uLidA, lidA[0], lidA[1]);
  gl.uniform2f(U.uLidB, lidB[0], lidB[1]);
  gl.uniform3f(U.uHair, hairCol[0], hairCol[1], hairCol[2]);
  gl.uniform1f(U.uHairAmt, hairAmt);
  gl.uniform1f(U.uBlush, W.blush);
  gl.uniform2f(U.uCheekA, SPOT.cheekL[0], SPOT.cheekL[1]);
  gl.uniform2f(U.uCheekB, SPOT.cheekR[0], SPOT.cheekR[1]);
  gl.uniform1f(U.uGlow, 0.95); gl.uniform1f(U.uLight, light);
  gl.uniform1f(U.uFade, img.y + img.s < VH - 2 ? 1 : 0);
  gl.drawElements(gl.TRIANGLES, N * N * 6, gl.UNSIGNED_SHORT, 0);
  if (opts.onReady) { opts.onReady(); opts.onReady = null; }   // first picture is on screen

  if (opts.debug) window.__face = { face, show, act: startAct, lids: (u) => { lidTest = u == null ? null : [u, 0]; } };
  if (!stopped) raf = requestAnimationFrame(frame);
}

/* ===========================================================================
   Boot
   ======================================================================== */
// first only what he needs to appear; the other expressions follow
Promise.all(["smile", "hair", "shut", "clean"].map((n) => load(`${opts.base}/${n}.webp`))).then((images) => {
  if (stopped) return;
  const n = 1;
  TEX.smile = { face: texture(images[0]) };
  Promise.allSettled(FACE_FILES.slice(1).map(async (f) => { const i = await load(`${opts.base}/${f}.webp`); if (stopped) return; gl.activeTexture(gl.TEXTURE7); TEX[f] = { face: texture(i) }; })).then(() => opts.onFaces?.());
  hairTex = texture(images[n]); shutTex = texture(images[n + 1]); cleanTex = texture(images[n + 2]);
  gl.uniform1i(U.uFaceA, 0); gl.uniform1i(U.uFaceB, 1); gl.uniform1i(U.uHair1, 2); gl.uniform1i(U.uShut, 3); gl.uniform1i(U.uClean, 4); gl.uniform1i(U.uRest, 5);
  // hit-testing map: the resting face's alpha, plus its hair mask
  MAPW = 256;
  const c2 = document.createElement("canvas"); c2.width = c2.height = MAPW;
  const x2 = c2.getContext("2d", { willReadFrequently: true });
  x2.drawImage(images[0], 0, 0, MAPW, MAPW);
  const face = x2.getImageData(0, 0, MAPW, MAPW).data;
  x2.clearRect(0, 0, MAPW, MAPW); x2.drawImage(images[n], 0, 0, MAPW, MAPW);
  const hair = x2.getImageData(0, 0, MAPW, MAPW).data;
  mapData = new Uint8ClampedArray(MAPW * MAPW * 4);
  for (let i = 0; i < MAPW * MAPW; i++) { mapData[i * 4] = hair[i * 4]; mapData[i * 4 + 3] = face[i * 4 + 3]; }
  layout();
  if (!still) jolt(0, 0.9);   // a little hello: drop in and wobble
  // only runs while the hero is on screen
  const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting && !stopped) { last = now(); raf = requestAnimationFrame(frame); } });
  io.observe(hero); cleanups.push(() => io.disconnect());
}).catch(() => {});
const ro = new ResizeObserver(() => layout());
ro.observe(hero);
layout();
return () => {
  stopped = true;
  cancelAnimationFrame(raf);
  ro.disconnect();
  cleanups.forEach((f) => f());
  floats.forEach((el) => el.remove());
  const lose = gl.getExtension("WEBGL_lose_context");
  if (lose) lose.loseContext();
};
}
