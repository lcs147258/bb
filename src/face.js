const PALETTE = [
  [0.8, 0.66, 0.46],
  [0.88, 0.75, 0.54],
  [0.7, 0.55, 0.37],
  [0.93, 0.84, 0.66],
  [0.62, 0.48, 0.32],
  [0.76, 0.61, 0.42],
  [0.84, 0.69, 0.48],
  [0.74, 0.58, 0.39],
];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
}

function smax(a, b, k) {
  return -smin(-a, -b, k);
}

function sdSphere(x, y, z, r) {
  return Math.hypot(x, y, z) - r;
}

function sdEllipsoid(x, y, z, rx, ry, rz) {
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return (k0 * (k0 - 1)) / (k1 || 1e-6);
}

function sdCapsule(ax, ay, az, bx, by, bz, r, x, y, z) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const ab2 = abx * abx + aby * aby + abz * abz || 1e-6;
  let t = ((x - ax) * abx + (y - ay) * aby + (z - az) * abz) / ab2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - ax - abx * t, y - ay - aby * t, z - az - abz * t) - r;
}

function ear(x, y, z, side) {
  const px = x - side * 0.86;
  const py = y + 0.04;
  const pz = z + 0.01;
  const q = Math.hypot(py * 0.92, pz) - 0.125;
  let helix = Math.hypot(q, px) - 0.042;
  const lobe = sdSphere(px - side * 0.01, py + 0.13, pz + 0.01, 0.05);
  helix = smin(helix, lobe, 0.04);
  const bowl = sdSphere(px - side * 0.015, py - 0.005, pz, 0.062);
  return smax(helix, -bowl, 0.02);
}

function brow(x, y, z, side) {
  const inner = sdCapsule(side * 0.1, 0.34, 0.66, side * 0.28, 0.4, 0.58, 0.032, x, y, z);
  const outer = sdCapsule(side * 0.26, 0.4, 0.58, side * 0.5, 0.3, 0.42, 0.026, x, y, z);
  return smin(inner, outer, 0.04);
}

export function sdf(x, y, z) {
  let d = sdEllipsoid(x, y - 0.08, z + 0.04, 0.8, 0.96, 0.86);

  const jaw = sdEllipsoid(x, y + 0.48, z - 0.02, 0.62, 0.58, 0.66);
  d = smin(d, jaw, 0.2);

  const chin = sdSphere(x, y + 0.9, z - 0.1, 0.28);
  d = smin(d, chin, 0.14);

  d = smin(d, sdSphere(x + 0.4, y + 0.02, z - 0.28, 0.34), 0.18);
  d = smin(d, sdSphere(x - 0.38, y + 0.04, z - 0.26, 0.32), 0.18);

  d = smin(d, sdEllipsoid(x, y - 0.34, z - 0.48, 0.5, 0.09, 0.16), 0.08);

  d = smin(d, sdCapsule(0, 0.32, 0.52, 0, -0.02, 0.78, 0.07, x, y, z), 0.07);
  d = smin(d, sdSphere(x, y + 0.1, z - 0.86, 0.11), 0.07);
  d = smin(d, sdSphere(x + 0.1, y + 0.14, z - 0.74, 0.075), 0.045);
  d = smin(d, sdSphere(x - 0.1, y + 0.14, z - 0.74, 0.075), 0.045);
  d = smax(d, -sdSphere(x + 0.055, y + 0.17, z - 0.8, 0.04), 0.02);
  d = smax(d, -sdSphere(x - 0.055, y + 0.17, z - 0.8, 0.04), 0.02);
  d = smax(d, -sdCapsule(0, 0.05, 0.7, 0, -0.22, 0.78, 0.018, x, y, z), 0.02);

  d = smax(d, -sdSphere(x + 0.31, y - 0.1, z - 0.62, 0.125), 0.04);
  d = smax(d, -sdSphere(x - 0.3, y - 0.09, z - 0.6, 0.12), 0.04);
  d = smin(d, sdCapsule(-0.46, 0.2, 0.52, -0.16, 0.16, 0.66, 0.028, x, y, z), 0.03);
  d = smin(d, sdCapsule(0.16, 0.155, 0.64, 0.46, 0.185, 0.5, 0.026, x, y, z), 0.03);
  d = smin(d, sdCapsule(-0.44, 0.02, 0.48, -0.18, -0.01, 0.62, 0.02, x, y, z), 0.025);
  d = smin(d, sdCapsule(0.18, 0.0, 0.6, 0.44, 0.015, 0.46, 0.018, x, y, z), 0.025);

  d = smin(d, brow(x, y, z, -1), 0.035);
  d = smin(d, brow(x, y, z, 1), 0.035);

  const upper = sdEllipsoid(x, y + 0.4, z - 0.7, 0.2, 0.045, 0.07);
  const lower = sdEllipsoid(x, y + 0.5, z - 0.66, 0.18, 0.055, 0.08);
  d = smin(d, upper, 0.035);
  d = smin(d, lower, 0.035);
  d = smax(d, -sdEllipsoid(x, y + 0.445, z - 0.76, 0.13, 0.016, 0.05), 0.012);

  d = smin(d, ear(x, y, z, 1), 0.055);
  d = smin(d, ear(x, y, z, -1), 0.055);

  const neck = sdCapsule(0, -0.85, -0.02, 0, -1.38, -0.04, 0.2, x, y, z);
  d = smin(d, neck, 0.14);

  return d;
}

function normalAt(x, y, z) {
  const e = 0.0035;
  const dx = sdf(x + e, y, z) - sdf(x - e, y, z);
  const dy = sdf(x, y + e, z) - sdf(x, y - e, z);
  const dz = sdf(x, y, z + e) - sdf(x, y, z - e);
  const len = Math.hypot(dx, dy, dz) || 1;
  return [dx / len, dy / len, dz / len];
}

function project(x, y, z) {
  for (let i = 0; i < 5; i += 1) {
    const dist = sdf(x, y, z);
    if (Math.abs(dist) < 0.0012) break;
    const n = normalAt(x, y, z);
    x -= n[0] * dist;
    y -= n[1] * dist;
    z -= n[2] * dist;
  }
  return [x, y, z];
}

function scatterPosition() {
  const roll = Math.random();
  if (roll < 0.68) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 1.35;
    const hump = (1 - r / 1.35) ** 1.25;
    return [Math.cos(a) * r, -1.22 + hump * (0.04 + Math.random() * 0.62), Math.sin(a) * r * 0.72];
  }
  if (roll < 0.88) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.2 + Math.random() * 1.35;
    return [Math.cos(a) * r, -1.15 + Math.random() * 0.9, Math.sin(a) * r * 0.62];
  }
  const a = Math.random() * Math.PI * 2;
  return [Math.cos(a) * Math.random() * 1.4, -0.2 + Math.random() * 1.35, (Math.random() - 0.45) * 1.1];
}

function sandColor(x, y, z) {
  const base = PALETTE[(Math.random() * PALETTE.length) | 0];
  let gain = 0.9 + Math.random() * 0.18;
  const socket = Math.max(
    Math.exp(-(((x + 0.31) / 0.1) ** 2) - (((y - 0.1) / 0.08) ** 2)),
    Math.exp(-(((x - 0.3) / 0.1) ** 2) - (((y - 0.09) / 0.08) ** 2)),
  );
  if (z > 0.35) gain *= 1 - socket * (z > 0.55 ? 0.62 : 0.28);
  const browBand = Math.max(
    Math.exp(-(((x + 0.3) / 0.16) ** 2) - (((y - 0.36) / 0.045) ** 2)),
    Math.exp(-(((x - 0.3) / 0.16) ** 2) - (((y - 0.34) / 0.045) ** 2)),
  );
  gain *= 1 - browBand * 0.22;
  const lip = Math.exp(-((x / 0.16) ** 2) - (((y + 0.45) / 0.07) ** 2));
  if (lip > 0.2 && z > 0.45) {
    gain *= 0.9;
    return [
      clamp(base[0] * gain * 1.05, 0, 1),
      clamp(base[1] * gain * 0.97, 0, 1),
      clamp(base[2] * gain * 0.9, 0, 1),
    ];
  }
  const nostril = Math.max(
    Math.exp(-(((x + 0.055) / 0.035) ** 2) - (((y + 0.17) / 0.03) ** 2)),
    Math.exp(-(((x - 0.055) / 0.035) ** 2) - (((y + 0.17) / 0.03) ** 2)),
  );
  gain *= 1 - nostril * 0.45;
  return [clamp(base[0] * gain, 0, 1), clamp(base[1] * gain, 0, 1), clamp(base[2] * gain, 0, 1)];
}

function collectSurface() {
  const n = 70;
  const x0 = -1.2;
  const x1 = 1.2;
  const y0 = -1.5;
  const y1 = 1.18;
  const z0 = -1.08;
  const z1 = 1.15;
  const field = new Float32Array(n * n * n);
  const sx = (x1 - x0) / (n - 1);
  const sy = (y1 - y0) / (n - 1);
  const sz = (z1 - z0) / (n - 1);
  for (let k = 0; k < n; k += 1) {
    const z = z0 + sz * k;
    for (let j = 0; j < n; j += 1) {
      const y = y0 + sy * j;
      const row = (k * n + j) * n;
      for (let i = 0; i < n; i += 1) {
        field[row + i] = sdf(x0 + sx * i, y, z);
      }
    }
  }

  const found = [];
  for (let k = 0; k < n - 1; k += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      for (let i = 0; i < n - 1; i += 1) {
        const i000 = field[(k * n + j) * n + i];
        const i100 = field[(k * n + j) * n + i + 1];
        const i010 = field[(k * n + (j + 1)) * n + i];
        const i001 = field[((k + 1) * n + j) * n + i];
        const cross = i000 * i100 < 0 || i000 * i010 < 0 || i000 * i001 < 0;
        if (!cross) continue;
        const px = x0 + sx * (i + 0.5);
        const py = y0 + sy * (j + 0.5);
        const pz = z0 + sz * (k + 0.5);
        const probe = normalAt(px, py, pz);
        const copies = probe[2] > 0.25 ? 8 : Math.abs(probe[0]) > 0.62 ? 6 : probe[2] > -0.05 ? 3 : 1;
        for (let c = 0; c < copies; c += 1) {
          const p = project(
            px + (Math.random() - 0.5) * sx,
            py + (Math.random() - 0.5) * sy,
            pz + (Math.random() - 0.5) * sz,
          );
          if (Math.abs(sdf(p[0], p[1], p[2])) > 0.018) continue;
          const normal = normalAt(p[0], p[1], p[2]);
          found.push(p[0], p[1], p[2], normal[0], normal[1], normal[2]);
        }
      }
    }
  }
  return found;
}

export function createParticles(count = 78000) {
  const raw = collectSurface();
  const positions = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);
  const available = Math.floor(raw.length / 6);

  for (let i = 0; i < count; i += 1) {
    const pick = available ? (Math.random() * available) | 0 : 0;
    const o6 = pick * 6;
    let x = raw[o6] || 0;
    let y = raw[o6 + 1] || 0;
    let z = raw[o6 + 2] || 0;
    let nx = raw[o6 + 3] || 0;
    let ny = raw[o6 + 4] || 1;
    let nz = raw[o6 + 5] || 0;
    const crust = (Math.random() - 0.35) * 0.012;
    x += nx * crust;
    y += ny * crust;
    z += nz * crust;

    const start = scatterPosition();
    const o = i * 3;
    positions[o] = start[0];
    positions[o + 1] = start[1];
    positions[o + 2] = start[2];
    targets[o] = x;
    targets[o + 1] = y;
    targets[o + 2] = z;
    normals[o] = nx;
    normals[o + 1] = ny;
    normals[o + 2] = nz;
    const color = sandColor(x, y, z);
    colors[o] = color[0];
    colors[o + 1] = color[1];
    colors[o + 2] = color[2];

    const s = i * 4;
    const rank = i / count;
    seeds[s] = 0.45 + rank * 0.35 + Math.random() * 0.28;
    seeds[s + 1] = 3.15 + Math.random() * 0.55;
    seeds[s + 2] = Math.random() * Math.PI * 2;
    seeds[s + 3] = 0.55 + Math.random() ** 1.4 * 0.7;
  }

  return { positions, targets, normals, colors, seeds, count };
}
