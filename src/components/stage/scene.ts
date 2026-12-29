import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FLOOR_FRAG, FLOOR_VERT, SPRAY_FRAG, SPRAY_VERT, foamy, washable } from "./shaders";

/** Всё, чем управляет прокрутка. GSAP меняет эти числа, сцена только рисует */
export const REST = {
  dirt: 0, foam: 3, rinse: 3, dry: 3, // фронты по длине машины: 3 — ещё не начиналось, −3 — прошло целиком
  arch: -8, power: 0, soft: 0, glow: 0.35,
  az: 0.62, el: 0.09, dist: 6.4, tx: 0, ty: 0.62, tz: 0, // камера: угол, высота, расстояние, точка взгляда
  env: 0, light: 1, lift: 0, // поворот отражений, яркость, сдвиг кадра
};
export type StageState = typeof REST;

type Kind = "paint" | "dark" | "glass" | "rim" | "tire" | "trim" | "inside" | "red" | "head" | "tail" | "brake";
function kindOf(name: string): Kind {
  if (/^Paint 1/.test(name)) return "paint";
  if (/^Paint 2/.test(name)) return "dark";
  if (/^Glass/.test(name)) return "glass";
  if (/^Rim/.test(name)) return "rim";
  if (/^Tire/.test(name)) return "tire";
  if (/^(Hardware|Mirror|Disc)/.test(name)) return "trim";
  if (/^Interior 3/.test(name)) return "red";
  if (/^Headlight/.test(name)) return "head";
  if (/^(Brakelight|Signallight)/.test(name)) return "tail";
  if (/^Brake/.test(name)) return "brake";
  return "inside";
}

/** Студия из длинных ламп: на лаке видны именно их отражения */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x06080a);
  const lamp = (w: number, h: number, power: number, pos: [number, number, number], color = 0xe9f5fa) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  for (const x of [-3.4, 0, 3.4]) lamp(x ? 0.34 : 0.7, 15, x ? 17 : 11, [x, 5.2, 0]);
  lamp(0.5, 5, 8, [-9, 1.7, 3]); lamp(0.5, 5, 8, [9, 1.7, -3]);
  lamp(9, 1.4, 1.2, [0, 1.6, 11]); lamp(9, 1.4, 1.2, [0, 1.6, -11]);
  lamp(16, 1, 0.9, [11, 0.6, 0]); lamp(16, 1, 0.9, [-11, 0.6, 0]);
  // лампы у потолка вытянуты вдоль машины
  s.children.slice(0, 3).forEach((m) => { m.rotation.set(Math.PI / 2, 0, 0); });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x0b0e10 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1; s.add(floor);
  const gen = new THREE.PMREMGenerator(renderer);
  const tex = gen.fromScene(s, 0.004).texture;
  gen.dispose();
  return tex;
}

/** Арка-лампа: перевёрнутая U */
function archGeometry(half = 1.62, top = 1.78, r = 0.02) {
  const p = new THREE.CurvePath<THREE.Vector3>();
  const c = 0.42, v = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  p.add(new THREE.LineCurve3(v(-half, 0.02), v(-half, top - c)));
  p.add(new THREE.QuadraticBezierCurve3(v(-half, top - c), v(-half, top), v(-half + c, top)));
  p.add(new THREE.LineCurve3(v(-half + c, top), v(half - c, top)));
  p.add(new THREE.QuadraticBezierCurve3(v(half - c, top), v(half, top), v(half, top - c)));
  p.add(new THREE.LineCurve3(v(half, top - c), v(half, 0.02)));
  return new THREE.TubeGeometry(p as unknown as THREE.Curve<THREE.Vector3>, 140, r, 8);
}

export async function createStage(canvas: HTMLCanvasElement, small: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  let ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75);
  renderer.setPixelRatio(ratio);

  const scene = new THREE.Scene();
  const env = studio(renderer);
  scene.environment = env;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const state: StageState = { ...REST };
  const u = { uTime: { value: 0 }, uDirt: { value: 0 }, uFoam: { value: 3 }, uRinse: { value: 3 }, uDry: { value: 3 } };

  const draco = new DRACOLoader().setDecoderPath("/3d/draco/");
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync("/3d/car.glb");
  draco.dispose();
  gltf.scene.updateMatrixWorld(true);

  // сто деталей складываются в десяток сеток: по одной на материал
  const parts = new Map<Kind, THREE.BufferGeometry[]>();
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.geometry as THREE.BufferGeometry;
    const g = new THREE.BufferGeometry();
    for (const k of ["position", "normal"] as const) {
      const a = src.attributes[k], f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
      g.setAttribute(k, new THREE.BufferAttribute(f, 3));
    }
    g.setIndex(src.index);
    g.applyMatrix4(m.matrixWorld);
    const kind = kindOf((m.material as THREE.Material).name);
    parts.set(kind, [...(parts.get(kind) ?? []), g]);
    src.dispose();
  });

  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  const materials: Record<Kind, THREE.MeshStandardMaterial> = {
    paint: phys({ color: 0x8c0a24, metalness: 0.62, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.15 }),
    dark: phys({ color: 0x0b0d0f, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }),
    glass: phys({ color: 0x07090b, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.72, envMapIntensity: 1.3 }),
    rim: std({ color: 0x9aa3a8, metalness: 0.95, roughness: 0.28 }),
    tire: std({ color: 0x0c0d0e, metalness: 0, roughness: 0.82 }),
    trim: std({ color: 0x8d979c, metalness: 0.9, roughness: 0.3 }),
    inside: std({ color: 0x0d0f11, metalness: 0.1, roughness: 0.75 }),
    red: std({ color: 0x3c0a14, metalness: 0, roughness: 0.6 }),
    head: std({ color: 0xffffff, emissive: 0xe8f6ff, emissiveIntensity: 3.2 }),
    tail: std({ color: 0x5a0410, emissive: 0xff1b2f, emissiveIntensity: 1.6 }),
    brake: std({ color: 0x8c0a24, metalness: 0.3, roughness: 0.5 }),
  };
  for (const k of ["paint", "dark", "glass", "rim", "tire", "trim", "head", "tail"] as Kind[]) {
    const coat = k === "paint" || k === "dark";
    materials[k].onBeforeCompile = washable(u, coat) as never;
    materials[k].customProgramCacheKey = () => (coat ? "wash-coat" : "wash");
  }

  const car = new THREE.Group();
  const merged = new Map<Kind, THREE.BufferGeometry>();
  for (const [k, list] of parts) {
    const g = mergeGeometries(list)!;
    list.forEach((x) => x.dispose());
    merged.set(k, g);
    car.add(new THREE.Mesh(g, materials[k]));
  }
  // ставим машину на пол по центру
  const box = new THREE.Box3().setFromObject(car);
  const mid = box.getCenter(new THREE.Vector3());
  for (const g of merged.values()) g.translate(-mid.x, -box.min.y, -mid.z);

  const foamMat = std({ color: 0xffffff, roughness: 0.92, metalness: 0, envMapIntensity: 1.25 });
  foamMat.onBeforeCompile = foamy(u) as never;
  const foamGeo = mergeGeometries((["paint", "dark", "glass"] as Kind[]).map((k) => merged.get(k)!).filter(Boolean))!;
  const foam = new THREE.Mesh(foamGeo, foamMat);
  car.add(foam);
  scene.add(car);

  // отражение в мокром полу: та же машина вниз головой под полупрозрачным бетоном
  const mirror = car.clone();
  mirror.scale.y = -1;
  scene.add(mirror);
  const floorU = { ...u, uBase: { value: new THREE.Color(0x0c0f11) }, uGlow: { value: 0 }, uZ: { value: 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShaderMaterial({ vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, uniforms: floorU, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);
  car.children.forEach((c) => (c.renderOrder = 2));

  // три арки: по одной на бокс. Работает ближняя
  const tube = archGeometry(), halo = archGeometry(1.62, 1.78, 0.2);
  const arches = [0, 1, 2].map(() => {
    const g = new THREE.Group();
    const core = new THREE.MeshBasicMaterial({ color: 0xf4fbfd, transparent: true, toneMapped: false });
    const air = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec3 n, v; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); gl_Position = projectionMatrix*p; }",
      fragmentShader: "varying vec3 n, v; uniform float uA; void main(){ gl_FragColor = vec4(.75,.9,.97, pow(max(dot(normalize(n),normalize(v)),0.),5.)*uA); }",
    });
    const a = new THREE.Mesh(tube, core), b = new THREE.Mesh(halo, air);
    a.renderOrder = b.renderOrder = 3;
    g.add(a, b); scene.add(g);
    return { g, core, air };
  });
  const archLight = new THREE.PointLight(0xdcf1fa, 0, 7, 1.6);
  scene.add(archLight);
  const key = new THREE.DirectionalLight(0xe6f3f8, 0.9);
  key.position.set(3, 6, 4);
  scene.add(key);

  const count = small ? 1600 : 4200;
  const quad = new THREE.PlaneGeometry(1, 1);
  const sprayGeo = new THREE.InstancedBufferGeometry();
  sprayGeo.index = quad.index; sprayGeo.attributes.position = quad.attributes.position;
  for (const n of ["seed", "seed2"]) sprayGeo.setAttribute(n, new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  sprayGeo.instanceCount = count;
  const sprayU = { uTime: u.uTime, uZ: { value: 0 }, uPower: { value: 0 }, uSoft: { value: 0 }, uSize: { value: small ? 1.25 : 1 }, uTint: { value: new THREE.Color(0xdcf0f8) } };
  const spray = new THREE.Mesh(sprayGeo, new THREE.ShaderMaterial({ vertexShader: SPRAY_VERT, fragmentShader: SPRAY_FRAG, uniforms: sprayU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  spray.frustumCulled = false; spray.renderOrder = 4;
  scene.add(spray);

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function draw(time: number) {
    const s = state;
    u.uTime.value = time; u.uDirt.value = s.dirt; u.uFoam.value = s.foam; u.uRinse.value = s.rinse; u.uDry.value = s.dry;
    foam.visible = mirror.children[mirror.children.length - 1].visible = s.foam < 2.9 && s.rinse > -2.9;
    pointer.sx += (pointer.x - pointer.sx) * 0.05; pointer.sy += (pointer.y - pointer.sy) * 0.05;

    // на вертикальном экране смотрим больше спереди и отходим дальше, чтобы машина поместилась по ширине
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, tall = w < h;
    const fit = tall ? 1.17 / Math.max(w / h, 0.42) : Math.max(1, 1.6 / (w / h));
    const az = s.az * (tall ? 0.66 : 1) + pointer.sx * 0.05, el = s.el + (tall ? 0.07 : 0) + pointer.sy * 0.02, d = s.dist * fit;
    camera.position.set(s.tx + Math.sin(az) * Math.cos(el) * d, s.ty + Math.sin(el) * d, s.tz + Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(s.tx, s.ty, s.tz);
    // сдвиг кадра по высоте, чтобы рядом поместился текст
    camera.setViewOffset(w, h, 0, s.lift * h, w, h);

    scene.environmentRotation.set(0, 0, s.env);
    scene.environmentIntensity = 0.95 * s.light;
    key.intensity = 0.9 * s.light;
    [s.arch, -2.3, -5.2].forEach((z, i) => {
      const lit = i ? [0, 0.4, 0.22][i] : s.glow;
      arches[i].g.position.z = z;
      arches[i].core.opacity = Math.min(1, lit) * s.light;
      arches[i].air.uniforms.uA.value = 0.3 * lit * s.light;
    });
    archLight.position.set(0, 1.5, s.arch); archLight.intensity = 16 * s.glow * s.light;
    floorU.uGlow.value = s.glow * s.light; floorU.uZ.value = s.arch;
    sprayU.uZ.value = s.arch; sprayU.uPower.value = s.power; sprayU.uSoft.value = s.soft;
    spray.visible = s.power > 0.01;
    renderer.render(scene, camera);
  }

  // если устройство не тянет, снижаем чёткость, а не частоту кадров
  let raf = 0, last = 0, slow = 0;
  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    const dt = t - last; last = t;
    if (dt > 26 && dt < 200) { if (++slow > 40 && ratio > 0.8) { slow = 0; ratio = Math.max(0.8, ratio * 0.8); renderer.setPixelRatio(ratio); resize(); } } else if (slow) slow--;
    draw(t / 1000);
  };
  const ro = new ResizeObserver(() => { resize(); if (!raf) draw(u.uTime.value); });
  ro.observe(canvas);
  resize();

  return {
    state, draw,
    point(x: number, y: number) { pointer.x = x; pointer.y = y; },
    play() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    pause() { cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); env.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      renderer.dispose();
    },
  };
}
export type Stage = Awaited<ReturnType<typeof createStage>>;
