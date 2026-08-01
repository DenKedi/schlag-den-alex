<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { FontLoader, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import fontData from "three/examples/fonts/helvetiker_bold.typeface.json";

const props = withDefaults(defineProps<{
  gameTitle?: string;
  audioSrc?: string;
  photoSources?: string[];
  autoStart?: boolean;
}>(), {
  gameTitle: "Der Buzzer",
  audioSrc: "/Audio/Game%20Sounds/intro.wav",
  photoSources: () => [
    "/Images/Alex/alex1.png",
    "/Images/Alex/alex2.png",
    "/Images/Alex/alex3.png",
    "/Images/Alex/alex4.png",
  ],
  autoStart: false,
});

const emit = defineEmits<{
  complete: [];
  audioBlocked: [];
}>();

const canvas = ref<HTMLCanvasElement | null>(null);
const running = ref(false);
const finished = ref(false);
const soundBlocked = ref(false);
const elapsed = ref(0);
const duration = ref(6.756871);
const activePhoto = ref(-1);
const failedPhotos = ref(new Set<number>());
const lockupVisible = computed(() => elapsed.value >= 4.45);
const progress = computed(() => Math.min(1, elapsed.value / duration.value));
const activePhotoSource = computed(() =>
  activePhoto.value >= 0 ? props.photoSources?.[activePhoto.value] ?? "" : "");

const photoCues = [
  { time: 0.64, duration: 2.34, position: "center" },
  { time: 2.98, duration: 0.56, position: "right" },
  { time: 3.54, duration: 0.41, position: "left" },
  { time: 3.95, duration: Number.POSITIVE_INFINITY, position: "center" },
] as const;

let renderer: THREE.WebGLRenderer | null = null;
let composer: EffectComposer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let titleGroup: THREE.Group | null = null;
let ringGroup: THREE.Group | null = null;
let particles: THREE.Points | null = null;
let backgroundMaterial: THREE.ShaderMaterial | null = null;
let resizeObserver: ResizeObserver | null = null;
let animationFrame = 0;
let startTime = 0;
let audioStarted = false;
const audio = new Audio(props.audioSrc);
audio.preload = "auto";

const orangeMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xff5a1f, emissive: 0x641400, emissiveIntensity: 0.72,
  metalness: 0.72, roughness: 0.24, clearcoat: 1,
});
const whiteMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xf4f5f8, emissive: 0x111526, emissiveIntensity: 0.24,
  metalness: 0.66, roughness: 0.2, clearcoat: 1,
});
const blueMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x5ca9ff, emissive: 0x071f58, emissiveIntensity: 0.78,
  metalness: 0.7, roughness: 0.22, clearcoat: 1,
});

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform float uTime;
  uniform float uImpact;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = vUv - 0.5;
    float radius = length(p);
    float angle = atan(p.y, p.x);
    float rays = pow(max(0.0, sin(angle * 15.0 + uTime * 1.7)), 18.0);
    float ring = smoothstep(0.018, 0.0, abs(radius - (0.30 + sin(uTime * 1.4) * 0.018)));
    float vignette = smoothstep(0.78, 0.12, radius);
    float leftGlow = max(0.0, -p.x) * (1.0 - radius);
    float rightGlow = max(0.0, p.x) * (1.0 - radius);
    vec3 color = vec3(0.008, 0.012, 0.032);
    color += vec3(1.0, 0.16, 0.015) * leftGlow * 0.75;
    color += vec3(0.02, 0.24, 1.0) * rightGlow * 0.72;
    color += mix(vec3(1.0, 0.17, 0.01), vec3(0.02, 0.32, 1.0), step(0.0, p.x)) * (rays * 0.16 + ring * 0.42);
    color += vec3(1.0, 0.82, 0.24) * uImpact * (1.0 - radius) * 0.55;
    color += (hash(vUv * 900.0 + uTime) - 0.5) * 0.028;
    color *= vignette;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const easeOutBack = (value: number) => {
  const x = Math.min(1, Math.max(0, value));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const impactAt = (time: number, cue: number, width = 0.12) =>
  Math.max(0, 1 - Math.abs(time - cue) / width);

const createCenteredText = (
  text: string,
  size: number,
  material: THREE.Material,
  y: number,
) => {
  const font = new FontLoader().parse(fontData as FontData);
  const geometry = new TextGeometry(text, {
    font, size, depth: 0.42, curveSegments: 8,
    bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.045, bevelSegments: 4,
  });
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  geometry.translate(-(bounds.max.x - bounds.min.x) / 2, -(bounds.max.y - bounds.min.y) / 2, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  mesh.castShadow = true;
  return mesh;
};

const setupScene = () => {
  if (!canvas.value) return;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(43, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, 12);

  renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = true;

  backgroundMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uImpact: { value: 0 } },
    vertexShader,
    fragmentShader,
    depthWrite: false,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), backgroundMaterial);
  backdrop.position.z = -8;
  scene.add(backdrop);

  titleGroup = new THREE.Group();
  const schlag = createCenteredText("SCHLAG", 2.05, orangeMaterial, 2.05);
  const den = createCenteredText("DEN", 1.15, whiteMaterial, 0.12);
  const alex = createCenteredText("ALEX", 2.75, blueMaterial, -2.0);
  schlag.userData.delay = 0.08;
  den.userData.delay = 0.48;
  alex.userData.delay = 0.86;
  titleGroup.add(schlag, den, alex);
  scene.add(titleGroup);

  ringGroup = new THREE.Group();
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xffb21f, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending,
  });
  for (let index = 0; index < 3; index += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.9 + index * 0.65, 0.025, 8, 160), ringMaterial.clone());
    ring.rotation.x = Math.PI / 2.45;
    ring.rotation.z = index * 0.34;
    ringGroup.add(ring);
  }
  ringGroup.position.z = -0.8;
  scene.add(ringGroup);

  const particleCount = 520;
  const positions = new Float32Array(particleCount * 3);
  for (let index = 0; index < particleCount; index += 1) {
    positions[index * 3] = (Math.random() - 0.5) * 22;
    positions[index * 3 + 1] = (Math.random() - 0.5) * 12;
    positions[index * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({
    color: 0xffd66b, size: 0.045, transparent: true, opacity: 0.65,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(particles);

  scene.add(new THREE.AmbientLight(0x3d4668, 1.8));
  const orange = new THREE.PointLight(0xff4a0a, 38, 22);
  orange.position.set(-6, 3, 5);
  const blue = new THREE.PointLight(0x287dff, 42, 22);
  blue.position.set(6, -2, 5);
  const front = new THREE.SpotLight(0xffffff, 28, 30, Math.PI / 5, 0.65, 1);
  front.position.set(0, 5, 10);
  scene.add(orange, blue, front);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.66, 0.52, 0.48));

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.value);
  resize();
  updateScene(0);
  composer.render();
};

const resize = () => {
  if (!canvas.value || !renderer || !composer || !camera) return;
  const width = Math.max(1, canvas.value.clientWidth);
  const height = Math.max(1, canvas.value.clientHeight);
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
};

const updateScene = (time: number) => {
  if (!titleGroup || !ringGroup || !particles || !backgroundMaterial || !camera) return;
  elapsed.value = time;
  const globalImpact = Math.max(
    impactAt(time, 0.64), impactAt(time, 2.98),
    impactAt(time, 3.54), impactAt(time, 3.95, 0.2), impactAt(time, 5.72, 0.18),
  );
  backgroundMaterial.uniforms.uTime!.value = time;
  backgroundMaterial.uniforms.uImpact!.value = globalImpact;

  const intro = clamp01(time / 1.25);
  camera.position.z = 15.5 - easeOutBack(intro) * 4.1 - clamp01((time - 4.2) / 1.8) * 1.4;
  camera.position.x = Math.sin(time * 0.7) * 0.16;
  camera.lookAt(0, 0, 0);

  titleGroup.rotation.y = (1 - intro) * -1.65 + Math.sin(time * 0.75) * 0.045;
  titleGroup.rotation.x = Math.sin(time * 0.52) * 0.025;
  titleGroup.scale.setScalar(0.52 + easeOutBack(intro) * 0.48 + globalImpact * 0.025);

  titleGroup.children.forEach((child, index) => {
    const mesh = child as THREE.Mesh;
    const local = clamp01((time - Number(mesh.userData.delay)) / 0.72);
    mesh.position.x = (index % 2 === 0 ? -1 : 1) * (1 - easeOutBack(local)) * 9;
    mesh.rotation.y = (1 - local) * (index % 2 === 0 ? -2.4 : 2.4);
    mesh.rotation.z = (1 - local) * (index === 1 ? -0.6 : 0.35);
  });

  ringGroup.rotation.z = time * 0.34;
  ringGroup.rotation.y = Math.sin(time * 0.45) * 0.22;
  ringGroup.scale.setScalar(0.78 + intro * 0.28 + globalImpact * 0.08);
  particles.rotation.z = time * 0.025;
  particles.position.z = ((time * 1.4) % 5) - 2.5;

  activePhoto.value = photoCues.findIndex((cue) =>
    time >= cue.time && time < cue.time + cue.duration);
};

const finish = () => {
  running.value = false;
  finished.value = true;
  activePhoto.value = -1;
  audio.pause();
  emit("complete");
};

const frame = (now: number) => {
  if (!running.value || !composer) return;
  const visualTime = (now - startTime) / 1000;
  const time = audioStarted && !audio.paused ? audio.currentTime : visualTime;
  updateScene(Math.min(time, duration.value));
  composer.render();
  if (time >= duration.value) finish();
  else animationFrame = requestAnimationFrame(frame);
};

const start = async () => {
  cancelAnimationFrame(animationFrame);
  running.value = true;
  finished.value = false;
  soundBlocked.value = false;
  elapsed.value = 0;
  activePhoto.value = -1;
  audio.currentTime = 0;
  startTime = performance.now();
  audioStarted = false;
  try {
    await audio.play();
    audioStarted = true;
  } catch {
    soundBlocked.value = true;
    emit("audioBlocked");
  }
  animationFrame = requestAnimationFrame(frame);
};

const enableAudio = async () => {
  audio.currentTime = elapsed.value;
  await audio.play();
  audioStarted = true;
  soundBlocked.value = false;
};

const skip = () => {
  cancelAnimationFrame(animationFrame);
  updateScene(duration.value);
  composer?.render();
  finish();
};

const markPhotoFailed = (index: number) => {
  const next = new Set(failedPhotos.value);
  next.add(index);
  failedPhotos.value = next;
};

audio.addEventListener("loadedmetadata", () => {
  if (Number.isFinite(audio.duration) && audio.duration > 0) duration.value = audio.duration;
});
audio.addEventListener("ended", () => {
  if (running.value) finish();
});

onMounted(() => {
  setupScene();
  if (props.autoStart) void start();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrame);
  audio.pause();
  resizeObserver?.disconnect();
  scene?.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    }
  });
  composer?.dispose();
  renderer?.dispose();
});

defineExpose({ start, skip, running, progress });
</script>

<template>
  <section class="title-intro" :class="{ running, finished }" aria-label="Schlag den Alex Spielintro">
    <svg class="intro-filter-defs" aria-hidden="true">
      <defs>
        <filter id="alex-visible-outline" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="9" result="expanded-alpha" />
          <feFlood flood-color="#020309" flood-opacity="0.98" result="outline-color" />
          <feComposite in="outline-color" in2="expanded-alpha" operator="in" result="expanded-color" />
          <feComposite in="expanded-color" in2="SourceAlpha" operator="out" result="outline-only" />
          <feGaussianBlur in="outline-only" stdDeviation="0.7" result="soft-outline" />
          <feMerge>
            <feMergeNode in="soft-outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
    <canvas ref="canvas" aria-hidden="true" />
    <div class="intro-vignette" aria-hidden="true" />
    <div class="intro-scanlines" aria-hidden="true" />

    <div
      v-if="activePhoto >= 0"
      :key="activePhoto"
      class="alex-photo-cue"
      :class="[photoCues[activePhoto]?.position, { playful: activePhoto === 0 }]"
    >
      <img
        v-if="!failedPhotos.has(activePhoto)"
        :src="activePhotoSource"
        :alt="'Alex Foto ' + (activePhoto + 1)"
        @error="markPhotoFailed(activePhoto)"
      />
      <div v-else class="photo-placeholder">
        <span>Alex</span>
        <strong>Foto {{ String(activePhoto + 1).padStart(2, "0") }}</strong>
      </div>
    </div>

    <div v-if="activePhoto >= 0" :key="'impact-' + activePhoto" class="impact-flash" aria-hidden="true" />

    <div v-if="lockupVisible" class="final-lockup">
      <div class="lockup-title"><span>Schlag</span><small>den</small><strong>Alex</strong></div>
    </div>

    <button v-if="soundBlocked && running" class="enable-sound" type="button" @click="enableAudio">
      Ton aktivieren
    </button>

    <div class="intro-progress" aria-hidden="true"><i :style="{ transform: 'scaleX(' + progress + ')' }" /></div>
    <span class="sr-only">Schlag den Alex.</span>
  </section>
</template>

<style scoped>
.title-intro {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 420px;
  overflow: hidden;
  isolation: isolate;
  color: white;
  background: #03050c;
}
.intro-filter-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.intro-vignette {
  position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(circle, transparent 42%, rgba(0,0,0,.72) 100%);
}
.intro-scanlines {
  position: absolute; inset: 0; pointer-events: none; opacity: .12;
  background: repeating-linear-gradient(to bottom, transparent 0 3px, rgba(255,255,255,.12) 4px);
  mix-blend-mode: soft-light;
}
.alex-photo-cue {
  position: absolute;
  z-index: 4;
  bottom: -5%;
  width: min(42vw, 520px);
  height: 88%;
  filter: drop-shadow(0 20px 35px rgba(0,0,0,.85));
  animation: photo-hit .38s cubic-bezier(.15,.82,.22,1) both;
}
.alex-photo-cue.left { left: 1.5%; transform-origin: bottom left; }
.alex-photo-cue.right { right: 1.5%; transform-origin: bottom right; --direction: -1; }
.alex-photo-cue.center {
  left: 50%;
  bottom: -7%;
  width: min(58vw, 760px);
  height: 98%;
  translate: -50% 0;
  transform-origin: bottom center;
  --direction: 0;
}
.alex-photo-cue img {
  width: 100%; height: 100%; object-fit: contain; object-position: bottom;
  filter: url("#alex-visible-outline") drop-shadow(0 16px 15px rgba(0,0,0,.72));
}
.alex-photo-cue.playful img {
  transform-origin: 50% 68%;
  animation: playful-orbit 1.09s cubic-bezier(.42,0,.3,1) 1.25s both;
}
.alex-photo-cue.playful { animation-duration: .28s; }
@keyframes playful-orbit {
  0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
  18% { transform: translate3d(-38vw, -10vh, 0) rotate(-80deg) scale(.9); }
  32% { transform: translate3d(-32vw, -44vh, 0) rotate(-190deg) scale(1.05); }
  48% { transform: translate3d(0, -52vh, 0) rotate(-330deg) scale(1.18); }
  64% { transform: translate3d(34vw, -40vh, 0) rotate(-470deg) scale(.94); }
  80% { transform: translate3d(40vw, -7vh, 0) rotate(-590deg) scale(1.08); }
  91% { transform: translate3d(8vw, 11vh, 0) rotate(-680deg) scale(.88); }
  100% { transform: translate3d(0, 0, 0) rotate(-720deg) scale(1); }
}
.photo-placeholder {
  width: 100%; height: 100%; display: grid; place-content: center; text-align: center;
  clip-path: polygon(15% 0, 88% 4%, 100% 80%, 76% 100%, 8% 92%, 0 19%);
  color: rgba(255,255,255,.88);
  background:
    linear-gradient(140deg, rgba(255,255,255,.14), transparent 42%),
    linear-gradient(145deg, #ff5a1f, #271018 58%, #1558b9);
  border: 2px solid rgba(255,255,255,.32);
}
.photo-placeholder span { font: 900 clamp(3rem, 8vw, 7rem)/.8 Impact, sans-serif; text-transform: uppercase; }
.photo-placeholder strong { margin-top: .9rem; font-size: clamp(.8rem, 1.4vw, 1.1rem); letter-spacing: .22em; text-transform: uppercase; }
@keyframes photo-hit {
  0% { opacity: 0; transform: translateX(calc(var(--direction, 1) * -45%)) rotate(calc(var(--direction, 1) * -8deg)) scale(.68); filter: blur(10px) drop-shadow(0 20px 35px rgba(0,0,0,.85)); }
  72% { opacity: 1; transform: translateX(0) rotate(calc(var(--direction, 1) * 2deg)) scale(1.08); filter: blur(0) drop-shadow(0 20px 35px rgba(0,0,0,.85)); }
  100% { opacity: 1; transform: translateX(0) rotate(0) scale(1); filter: blur(0) drop-shadow(0 20px 35px rgba(0,0,0,.85)); }
}
.impact-flash {
  position: absolute; inset: -30%; z-index: 3; pointer-events: none;
  background: conic-gradient(from 90deg, transparent, rgba(255,255,255,.9), transparent 16%, rgba(255,90,31,.75), transparent 43%, rgba(40,125,255,.8), transparent 71%);
  mix-blend-mode: screen;
  animation: impact-spin .48s ease-out both;
}
@keyframes impact-spin { from { transform: rotate(-24deg) scale(.65); } to { transform: rotate(18deg) scale(1.25); opacity: 0; } }
.final-lockup {
  position: absolute; inset: 0; z-index: 6; display: grid; place-content: center; justify-items: center;
  padding: 4vw; text-align: center; pointer-events: none;
  animation: lockup-in .85s cubic-bezier(.17,.88,.24,1.18) both;
}
.lockup-title {
  display: flex; align-items: center; gap: clamp(.45rem, 1vw, 1rem);
  transform: perspective(800px) rotateX(-7deg);
  text-transform: uppercase;
  filter: drop-shadow(0 18px 28px rgba(0,0,0,.8));
}
.lockup-title span, .lockup-title strong {
  font: 900 clamp(3.2rem, 9vw, 9rem)/.78 Impact, Haettenschweiler, sans-serif;
  letter-spacing: .015em;
  -webkit-text-stroke: clamp(1px, .16vw, 3px) white;
  color: #ff5a1f;
}
.lockup-title strong { color: #5ca9ff; }
.lockup-title small { font: 900 clamp(1.2rem, 3vw, 3rem)/1 Impact, sans-serif; }
@keyframes lockup-in {
  from { opacity: 0; transform: translateZ(-500px) scale(.32) rotate(-8deg); filter: blur(16px); }
  62% { opacity: 1; transform: scale(1.08) rotate(1deg); filter: blur(0); }
  to { transform: scale(1); }
}
.enable-sound {
  position: absolute; z-index: 10; right: 1rem; top: 1rem;
  border: 1px solid rgba(255,255,255,.28); border-radius: 999px; padding: .65rem .9rem;
  color: white; background: rgba(8,11,19,.75); font-weight: 850;
}
.intro-progress { position: absolute; z-index: 8; left: 0; right: 0; bottom: 0; height: 4px; background: rgba(255,255,255,.12); }
.intro-progress i { display: block; width: 100%; height: 100%; transform-origin: left; background: linear-gradient(90deg, #ff5a1f, #ffd21f, #5ca9ff); }
.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
}
@media (max-width: 700px) {
  .title-intro { min-height: 360px; }
  .alex-photo-cue { width: 58vw; height: 78%; }
  .alex-photo-cue.center { width: 82vw; height: 90%; }
  .lockup-title { flex-wrap: wrap; justify-content: center; max-width: 92vw; }
}
@media (prefers-reduced-motion: reduce) {
  .alex-photo-cue, .impact-flash, .final-lockup { animation-duration: .01ms !important; }
}
</style>
