const RX = 0.78;
const RY = 1.0;
const RZ = 0.8;

const EYE_X = 0.285;
const EYE_Y = 0.1;
const NOSE_TIP_Y = -0.1;
const MOUTH_Y = -0.34;

const PALETTE = [
  [0.8, 0.66, 0.46],
  [0.88, 0.76, 0.56],
  [0.69, 0.54, 0.36],
  [0.93, 0.85, 0.68],
  [0.6, 0.46, 0.31],
  [0.76, 0.61, 0.42],
  [0.84, 0.7, 0.5],
  [0.73, 0.57, 0.38],
  [0.86, 0.72, 0.52],
];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gauss(x, mean, sigma) {
  const d = (x - mean) / sigma;
  return Math.exp(-(d * d));
}

function gaussRandom() {
  let u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
}

function length3(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

function eyeOne(x, y, cx, cy) {
  const socket = gauss(x, cx, 0.085) * gauss(y, cy, 0.05);
  const upperLid = gauss(x, cx, 0.1) * gauss(y, cy + 0.058, 0.012);
  const lowerLid = gauss(x, cx, 0.08) * gauss(y, cy - 0.052, 0.01);
  const brow = gauss(x, cx - Math.sign(cx || 1) * 0.02, 0.12) * gauss(y, cy + 0.17, 0.022);
  return -socket * 0.012 + upperLid * 0.02 + lowerLid * 0.012 + brow * 0.035;
}

function noseDisp(x, y) {
  const bridge = gauss(x, 0, 0.045) * gauss(y, 0.16, 0.14);
  const dorsum = gauss(x, 0, 0.038) * gauss(y, 0.04, 0.1);
  const tip = gauss(x, 0, 0.055) * gauss(y, NOSE_TIP_Y, 0.05);
  const ala = gauss(Math.abs(x), 0.07, 0.026) * gauss(y, NOSE_TIP_Y - 0.01, 0.032);
  const nostril = gauss(Math.abs(x), 0.055, 0.016) * gauss(y, NOSE_TIP_Y - 0.03, 0.018);
  return bridge * 0.06 + dorsum * 0.065 + tip * 0.072 + ala * 0.028 - nostril * 0.02;
}

function lipDisp(x, y) {
  const upper = gauss(y, MOUTH_Y + 0.02, 0.012) * gauss(x, 0, 0.11);
  const lower = gauss(y, MOUTH_Y - 0.02, 0.014) * gauss(x, 0, 0.1);
  const seam = gauss(y, MOUTH_Y, 0.005) * gauss(x, 0, 0.08);
  const philtrum = gauss(x, 0, 0.014) * gauss(y, MOUTH_Y + 0.08, 0.04);
  const corner = gauss(Math.abs(x), 0.12, 0.016) * gauss(y, MOUTH_Y, 0.014);
  return upper * 0.028 + lower * 0.034 - seam * 0.02 - philtrum * 0.02 - corner * 0.015;
}

function chinDisp(x, y) {
  const button = gauss(x, 0, 0.08) * gauss(y, -0.68, 0.06);
  return button * 0.02;
}

function cheekDisp(x, y) {
  const cheek = gauss(Math.abs(x), 0.34, 0.12) * gauss(y, -0.02, 0.15);
  const hollow = gauss(x, 0.32, 0.07) * gauss(y, -0.1, 0.055);
  return cheek * 0.055 - hollow * 0.022;
}

function foreheadDisp(x, y) {
  return gauss(x, 0, 0.2) * gauss(y, 0.46, 0.14) * 0.04;
}

function featureDisp(x, y) {
  return (
    noseDisp(x, y) +
    eyeOne(x, y, -EYE_X, EYE_Y + 0.012) +
    eyeOne(x, y, EYE_X, EYE_Y - 0.008) +
    lipDisp(x, y) +
    chinDisp(x, y) +
    cheekDisp(x, y) +
    foreheadDisp(x, y)
  );
}

function basePoint(theta, phi, shell) {
  const sinT = Math.sin(theta);
  const y0 = Math.cos(theta) * RY;
  const jaw = smoothstep(0.0, -0.98, y0 / RY);
  const sideScale = 1 - jaw * 0.36;

  let x = sinT * Math.sin(phi) * RX * sideScale;
  let y = y0;
  let z = sinT * Math.cos(phi) * RZ;
  z *= 1 - jaw * 0.04;
  z += jaw * jaw * 0.015;

  x *= shell;
  y *= shell;
  z *= shell;
  return { x, y, z, sinT, phi };
}

export function headPoint(theta, phi, shell) {
  const b = basePoint(theta, phi, shell);
  const front = smoothstep(0.02, 0.72, Math.cos(phi)) * smoothstep(0.18, 0.85, b.sinT);
  const weight = front * (shell > 0.95 ? 1 : 0.4);
  let { x, y, z } = b;
  z += featureDisp(x, y) * weight;
  const push = gauss(Math.abs(x), 0.38, 0.12) * gauss(y, 0.0, 0.16) * 0.03 * weight;
  x += Math.sign(x || 1) * push;
  return [x, y, z];
}

export function placeOnFace(x, y) {
  const yn = clamp(y / RY, -0.82, 0.96);
  const theta = Math.acos(yn);
  const sinT = Math.max(0.16, Math.sin(theta));
  const jaw = smoothstep(0.0, -0.98, yn);
  const sideScale = 1 - jaw * 0.36;
  const maxX = sinT * RX * sideScale * 0.98;
  const xc = clamp(x, -maxX, maxX);
  const sinPhi = clamp(xc / (sinT * RX * sideScale), -0.999, 0.999);
  const phi = Math.asin(sinPhi);
  return headPoint(theta, phi, 1);
}

function outwardNormal(p, pu, pv) {
  const ax = pu[0] - p[0];
  const ay = pu[1] - p[1];
  const az = pu[2] - p[2];
  const bx = pv[0] - p[0];
  const by = pv[1] - p[1];
  const bz = pv[2] - p[2];
  let nx = ay * bz - az * by;
  let ny = az * bx - ax * bz;
  let nz = ax * by - ay * bx;
  const facing = nx * p[0] + ny * p[1] + nz * p[2];
  if (facing < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function normalFor(theta, phi, shell) {
  const e = 0.018;
  const p = headPoint(theta, phi, shell);
  const pu = headPoint(Math.min(Math.PI - 0.06, theta + e), phi, shell);
  const pv = headPoint(theta, phi + e, shell);
  return outwardNormal(p, pu, pv);
}

function normalAt(x, y) {
  const e = 0.02;
  const p = placeOnFace(x, y);
  const pu = placeOnFace(x + e, y);
  const pv = placeOnFace(x, y + e);
  if (length3([pu[0] - p[0], pu[1] - p[1], pu[2] - p[2]]) < 1e-4) {
    return [0, 0, 1];
  }
  return outwardNormal(p, pu, pv);
}

function sampleTheta() {
  for (let i = 0; i < 7; i += 1) {
    const cosT = 0.97 - Math.random() * 1.77;
    const y = cosT * RY;
    const bias =
      0.4 +
      gauss(y, EYE_Y, 0.16) * 0.75 +
      gauss(y, NOSE_TIP_Y, 0.14) * 0.4 +
      gauss(y, MOUTH_Y, 0.1) * 0.55 +
      gauss(y, -0.66, 0.12) * 0.28;
    if (Math.random() < Math.min(1, bias)) return Math.acos(clamp(cosT, -1, 1));
  }
  return Math.acos(clamp(0.97 - Math.random() * 1.77, -1, 1));
}

function samplePhi() {
  if (Math.random() < 0.84) return clamp(gaussRandom() * 0.82, -2.2, 2.2);
  return (Math.random() * 2 - 1) * Math.PI;
}

function sampleShell() {
  return Math.random() < 0.82 ? 0.972 + Math.random() * 0.028 : 0.94 + Math.random() * 0.032;
}

function scatterPosition() {
  const roll = Math.random();
  if (roll < 0.6) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 1.5;
    const hump = Math.pow(Math.max(0, 1 - r / 1.5), 1.2);
    const y = -1.18 + hump * (0.05 + Math.random() * 0.78);
    return [Math.cos(a) * r * 1.02, y, Math.sin(a) * r * 0.76];
  }
  if (roll < 0.84) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.35 + Math.random() * 1.55;
    const y = -1.1 + Math.random() * 1.15;
    return [Math.cos(a) * r, y, Math.sin(a) * r * 0.68];
  }
  const a = Math.random() * Math.PI * 2;
  const r = Math.random() * 1.65;
  return [Math.cos(a) * r, -0.15 + Math.random() * 1.45, (Math.random() - 0.5) * 1.35];
}

function pickColor(kind, x, y) {
  const base = PALETTE[(Math.random() * PALETTE.length) | 0].slice();
  let gain = 0.9 + Math.random() * 0.18;
  if (kind === "sclera") gain *= 1.16;
  if (kind === "iris") gain *= 0.22;
  if (kind === "pupil") gain *= 0.07;
  if (kind === "lip") gain *= 0.82;
  if (kind === "brow") gain *= 0.72;
  if (kind === "nostril") gain *= 0.7;
  if (kind === "seam") gain *= 0.55;
  if (kind === "neck") gain *= 0.9;
  return base.map((c) => clamp(c * gain, 0, 1));
}

function browPoint(side) {
  const t = Math.random();
  const x = side * (0.12 + t * 0.34) + (Math.random() - 0.5) * 0.016;
  const arch = Math.sin(t * Math.PI) * 0.042;
  const y = EYE_Y + 0.145 + arch + (side < 0 ? 0.012 : 0) + (Math.random() - 0.5) * 0.012;
  const p = placeOnFace(x, y);
  p[2] += 0.012;
  return { p, x, y };
}

function eyeCenter(side) {
  return [side * EYE_X, side < 0 ? EYE_Y + 0.01 : EYE_Y - 0.006];
}

function scleraPoint(side) {
  const [cx, cy] = eyeCenter(side);
  for (let i = 0; i < 14; i += 1) {
    const x = cx + (Math.random() - 0.5) * 0.26;
    const y = cy + (Math.random() - 0.5) * 0.15;
    const nx = (x - cx) / 0.13;
    const ny = (y - cy) / 0.062;
    if (nx * nx + ny * ny > 1) continue;
    if (Math.hypot(x - cx, y - cy) < 0.044) continue;
    const p = placeOnFace(x, y);
    p[2] += 0.02;
    return { p, x, y };
  }
  const p = placeOnFace(cx + 0.09, cy);
  p[2] += 0.02;
  return { p, x: cx + 0.09, y: cy };
}

function lidPoint(side, upper) {
  const t = Math.random();
  const [cx, cy] = eyeCenter(side);
  const x = cx + (t - 0.5) * 0.26 + (Math.random() - 0.5) * 0.006;
  const edge = Math.sin(t * Math.PI);
  const y = upper
    ? cy + 0.07 + edge * 0.008 + (Math.random() - 0.5) * 0.003
    : cy - 0.068 - edge * 0.006 + (Math.random() - 0.5) * 0.003;
  const p = placeOnFace(x, y);
  p[2] += 0.01;
  return { p, x, y };
}

function irisPoint(side, pupil) {
  const [cx, cy] = eyeCenter(side);
  const ang = Math.random() * Math.PI * 2;
  const rad = pupil ? Math.sqrt(Math.random()) * 0.016 : Math.sqrt(Math.random()) * 0.04;
  const x = cx + Math.cos(ang) * rad;
  const y = cy + Math.sin(ang) * rad;
  const p = placeOnFace(x, y);
  p[2] += pupil ? 0.03 : 0.024;
  return { p, x, y };
}

function lipPoint(upper) {
  const t = Math.random();
  const x = (t - 0.5) * 0.34 + (Math.random() - 0.5) * 0.006;
  const arch = Math.sin(t * Math.PI);
  const dip = Math.exp(-(((t - 0.5) / 0.1) ** 2));
  const y = upper
    ? MOUTH_Y + 0.006 + arch * 0.006 - dip * 0.005
    : MOUTH_Y - 0.008 - arch * 0.007;
  const droop = x > 0.12 ? -0.004 : 0;
  return shiftLip(x, y + droop + (Math.random() - 0.5) * 0.004);
}

function shiftLip(x, y) {
  const p = placeOnFace(x, y);
  return { p, x, y };
}

function seamPoint() {
  const t = Math.random();
  const x = (t - 0.5) * 0.3;
  const y = MOUTH_Y + (Math.random() - 0.5) * 0.006;
  const p = placeOnFace(x, y);
  p[2] -= 0.008;
  return { p, x, y };
}

function nosePoint() {
  const t = Math.random() ** 1.25;
  const y = 0.28 + (NOSE_TIP_Y - 0.02 - 0.28) * t + (Math.random() - 0.5) * 0.01;
  const width = 0.016 + t * 0.03;
  const x = (Math.random() - 0.5) * width;
  const p = placeOnFace(x, y);
  return { p, x, y };
}

function nostrilPoint(side) {
  const ang = Math.random() * Math.PI;
  const x = side * (0.042 + Math.cos(ang) * 0.016);
  const y = NOSE_TIP_Y - 0.028 + Math.sin(ang) * 0.01;
  const p = placeOnFace(x, y);
  p[2] -= 0.008;
  return { p, x, y };
}

function jawPoint(side) {
  const t = Math.random();
  const y = 0.02 - t * 0.78;
  const yn = clamp(y / RY, -0.82, 0.96);
  const theta = Math.acos(yn);
  const jaw = smoothstep(0.0, -0.98, yn);
  const sideScale = 1 - jaw * 0.36;
  const x = side * Math.sin(theta) * RX * sideScale * (0.92 + Math.random() * 0.06);
  const p = placeOnFace(x, y);
  return { p, x, y };
}

function earPoint(side) {
  const outer = Math.random() < 0.58;
  const t = Math.random();
  const bow = Math.sin(t * Math.PI);
  const y = 0.2 - t * 0.4 + (Math.random() - 0.5) * 0.012;
  const stick = (outer ? 0.09 : 0.03 + Math.random() * 0.035) * (0.35 + 0.65 * bow);
  const x = side * (0.78 + stick);
  const z = -0.03 + (outer ? 0.03 : 0.01) * Math.cos((t - 0.5) * Math.PI);
  const n = [side, 0, 0.25];
  const len = Math.hypot(n[0], n[1], n[2]) || 1;
  return { p: [x, y, z], n: [n[0] / len, n[1] / len, n[2] / len], x, y };
}

function neckPoint() {
  const t = Math.random();
  const y = -0.8 - t * 0.46;
  const a = Math.random() * Math.PI * 2;
  const r = (0.22 - t * 0.04) * (0.92 + Math.random() * 0.1);
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r * 0.78 - 0.02;
  const n = [Math.cos(a), 0, Math.sin(a)];
  const len = Math.hypot(n[0], n[1], n[2]) || 1;
  return { p: [x, y, z], n: [n[0] / len, n[1] / len, n[2] / len], x, y };
}

function sampleKind(kind) {
  if (kind === "shell") {
    const theta = sampleTheta();
    const phi = samplePhi();
    const shell = sampleShell();
    const p = headPoint(theta, phi, shell);
    return { p, n: normalFor(theta, phi, shell), x: p[0], y: p[1] };
  }
  if (kind === "ear") return earPoint(Math.random() < 0.5 ? -1 : 1);
  if (kind === "neck") return neckPoint();
  if (kind === "brow") {
    const s = browPoint(Math.random() < 0.5 ? -1 : 1);
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "sclera") {
    const s = scleraPoint(Math.random() < 0.5 ? -1 : 1);
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "lid") {
    const s = lidPoint(Math.random() < 0.5 ? -1 : 1, Math.random() < 0.62);
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "iris" || kind === "pupil") {
    const s = irisPoint(Math.random() < 0.5 ? -1 : 1, kind === "pupil");
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "lip") {
    const s = lipPoint(Math.random() < 0.46);
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "nose") {
    const s = nosePoint();
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "seam") {
    const s = seamPoint();
    return { ...s, n: normalAt(s.x, s.y) };
  }
  if (kind === "nostril") {
    const s = nostrilPoint(Math.random() < 0.5 ? -1 : 1);
    return { ...s, n: normalAt(s.x, s.y) };
  }
  const s = jawPoint(Math.random() < 0.5 ? -1 : 1);
  return { ...s, n: normalAt(s.x, s.y) };
}

const MIX = [
  ["shell", 0.658],
  ["neck", 0.04],
  ["ear", 0.06],
  ["brow", 0.034],
  ["sclera", 0.036],
  ["lid", 0.02],
  ["iris", 0.044],
  ["pupil", 0.016],
  ["lip", 0.032],
  ["seam", 0.014],
  ["nose", 0.016],
  ["nostril", 0.008],
  ["jaw", 0.022],
];

function kindAt(t) {
  let acc = 0;
  for (const [kind, w] of MIX) {
    acc += w;
    if (t <= acc) return kind;
  }
  return "shell";
}

export function createParticles(count = 34000) {
  const positions = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);

  for (let i = 0; i < count; i += 1) {
    const kind = kindAt(i / count);
    let sample = sampleKind(kind);
    if (!sample.p.every(Number.isFinite) || !sample.n.every(Number.isFinite)) {
      sample = sampleKind("shell");
    }
    const start = scatterPosition();
    const o = i * 3;
    positions[o] = start[0];
    positions[o + 1] = start[1];
    positions[o + 2] = start[2];
    targets[o] = sample.p[0];
    targets[o + 1] = sample.p[1];
    targets[o + 2] = sample.p[2];
    normals[o] = sample.n[0];
    normals[o + 1] = sample.n[1];
    normals[o + 2] = sample.n[2];
    const color = pickColor(kind, sample.x, sample.y);
    colors[o] = color[0];
    colors[o + 1] = color[1];
    colors[o + 2] = color[2];

    const s = i * 4;
    seeds[s] = 0.65 + Math.random() * 1.05;
    seeds[s + 1] = 2.35 + Math.random() * 1.55;
    seeds[s + 2] = Math.random() * Math.PI * 2;
    const baseSize =
      kind === "pupil" ? 1.15 : kind === "iris" ? 1.05 : kind === "sclera" ? 0.95 : kind === "brow" || kind === "lid" ? 0.8 : 0.55;
    seeds[s + 3] = baseSize + Math.random() ** 1.35 * (kind === "shell" ? 1.15 : 0.55);
  }

  return { positions, targets, normals, colors, seeds, count };
}
