import * as THREE from "three";
import { createParticles } from "./face.js";

const params = new URLSearchParams(location.search);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

const group = new THREE.Group();
scene.add(group);

const data = createParticles(34000);
const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
geometry.setAttribute("aTarget", new THREE.BufferAttribute(data.targets, 3));
geometry.setAttribute("aNormal", new THREE.BufferAttribute(data.normals, 3));
geometry.setAttribute("aColor", new THREE.BufferAttribute(data.colors, 3));
geometry.setAttribute("aSeed", new THREE.BufferAttribute(data.seeds, 4));

const uniforms = {
  uTime: { value: reduceMotion ? 20 : Number(params.get("t")) || 0 },
  uMouse: { value: new THREE.Vector2(0, 0) },
  uAspect: { value: 1 },
  uRepel: { value: 0 },
  uSize: { value: 64 },
  uIdle: { value: reduceMotion ? 0 : 1 },
};

const material = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms,
  transparent: false,
  depthTest: true,
  depthWrite: true,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uMouse;
    uniform float uAspect;
    uniform float uRepel;
    uniform float uSize;
    uniform float uIdle;

    in vec3 aTarget;
    in vec3 aNormal;
    in vec3 aColor;
    in vec4 aSeed;

    out vec3 vColor;
    out vec3 vNormal;
    out float vSeed;

    void main() {
      float delay = aSeed.x;
      float dur = aSeed.y;
      float phase = aSeed.z;
      float sz = aSeed.w;

      float t = clamp((uTime - delay) / dur, 0.0, 1.0);
      float e = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);

      vec3 pos = mix(position, aTarget, e);
      float arc = sin(e * 3.14159265);
      pos.y += arc * (0.16 + 0.38 * fract(phase));
      pos.x += arc * sin(phase) * 0.07;
      pos.z += arc * cos(phase) * 0.05;

      float idle = smoothstep(0.82, 1.0, e) * uIdle;
      vec3 nrm = normalize(aNormal);
      float breathe = sin(uTime * 0.45) * 0.008;
      pos += nrm * (sin(uTime * 0.55 + phase) * 0.012 + breathe) * idle;
      pos += vec3(
        sin(uTime * 0.31 + phase),
        cos(uTime * 0.24 + phase * 1.4),
        sin(uTime * 0.19 + phase * 0.8)
      ) * 0.006 * idle;

      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mv;

      vec2 ndc = gl_Position.xy / max(gl_Position.w, 0.0001);
      vec2 delta = ndc - uMouse;
      float d = length(delta * vec2(uAspect, 1.0));
      float force = smoothstep(0.12, 0.0, d) * uRepel;
      vec2 dir = delta / max(length(delta), 0.0001);
      ndc += dir * force * 0.055;
      gl_Position.xy = ndc * gl_Position.w;

      gl_PointSize = clamp(sz * uSize / max(0.35, -mv.z), 1.0, 15.0);

      vColor = aColor;
      vNormal = normalize(normalMatrix * mix(vec3(0.0, 1.0, 0.0), nrm, e));
      vSeed = phase;
    }
  `,
  fragmentShader: /* glsl */ `
    in vec3 vColor;
    in vec3 vNormal;
    in float vSeed;
    out vec4 outColor;

    void main() {
      vec2 p = gl_PointCoord - vec2(0.5);
      float ang = atan(p.y, p.x);
      float wobble = 0.47 + 0.035 * sin(ang * 5.0 + vSeed);
      float r = length(p);
      if (r > wobble) discard;

      vec3 n = normalize(vNormal);
      vec3 key = normalize(vec3(0.34, 0.74, 0.58));
      float ndl = clamp(dot(n, key), 0.0, 1.0);
      float wrap = ndl * 0.72 + 0.28;
      vec3 fillDir = normalize(vec3(-0.25, -0.15, 0.55));
      float fill = clamp(dot(n, fillDir), 0.0, 1.0) * 0.16;
      float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.1) * 0.16;

      vec3 grainN = normalize(vec3(p.x, -p.y, 0.72));
      float bead = clamp(dot(grainN, normalize(vec3(0.3, 0.55, 0.75))), 0.0, 1.0);

      vec3 col = vColor * (wrap + fill);
      col += vec3(0.42, 0.3, 0.18) * rim;
      col *= 0.78 + 0.22 * bead;
      col += vec3(0.16, 0.12, 0.07) * smoothstep(0.16, 0.0, r) * 0.12;

      outColor = vec4(col, 1.0);
    }
  `,
});

const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
group.add(points);

const shadowCanvas = document.createElement("canvas");
shadowCanvas.width = 128;
shadowCanvas.height = 128;
const sg = shadowCanvas.getContext("2d");
const gradient = sg.createRadialGradient(64, 64, 10, 64, 64, 64);
gradient.addColorStop(0, "rgba(0,0,0,0.5)");
gradient.addColorStop(1, "rgba(0,0,0,0)");
sg.fillStyle = gradient;
sg.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(1.65, 48),
  new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
  }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -1.24;
group.add(shadow);

const mouse = new THREE.Vector2(0, 0);
let pointerInside = false;
let repel = 0;
const freeze = params.has("freeze") || reduceMotion;
let timeOrigin = performance.now() - uniforms.uTime.value * 1000;

function frameCamera() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const portrait = aspect < 0.9;
  camera.aspect = aspect;
  camera.fov = portrait ? 40 : 30;
  camera.position.set(portrait ? 0.12 : 0.36, portrait ? 0.02 : 0.05, portrait ? 6.35 : 5.05);
  camera.lookAt(0, -0.06, 0);
  camera.updateProjectionMatrix();
  uniforms.uAspect.value = aspect;
  uniforms.uSize.value = (portrait ? 78 : 70) * Math.min(window.devicePixelRatio || 1, 1.75);
}

function resetPlay() {
  timeOrigin = performance.now();
}

window.addEventListener("keydown", (event) => {
  if (event.key === "r" || event.key === "R") resetPlay();
});

window.addEventListener("pointermove", (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -((event.clientY / window.innerHeight) * 2 - 1);
  pointerInside = true;
});
window.addEventListener("pointerleave", () => {
  pointerInside = false;
});

window.addEventListener("resize", () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  frameCamera();
});

frameCamera();

function tick(now) {
  const time = freeze ? uniforms.uTime.value : (now - timeOrigin) / 1000;
  uniforms.uTime.value = time;
  uniforms.uMouse.value.copy(mouse);
  repel += ((pointerInside ? 1 : 0) - repel) * 0.08;
  uniforms.uRepel.value = repel;

  const formed = THREE.MathUtils.smoothstep(time, 5.1, 6.4);
  group.rotation.y = Math.sin((time - 6.2) * 0.28) * 0.2 * formed;
  group.rotation.x = Math.sin((time - 6.2) * 0.17) * 0.025 * formed;
  shadow.material.opacity = 0.85 * (1 - THREE.MathUtils.smoothstep(time, 1.1, 4.6));

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
