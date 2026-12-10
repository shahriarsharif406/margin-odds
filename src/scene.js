// Margin — 3D station scene. Each figure is one simulated future; the pile is the distribution.
// X axis = minutes relative to the doors closing (left of the door = made it, right = missed).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

export const N_TOKENS = 150;
const BIN = 0.9;            // minutes per column
const TOKEN_R = 0.4;
const MINT = new THREE.Color('#22e58f');
const CORAL = new THREE.Color('#ff4f7b');

export function createScene(host, tags, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    if (!renderer.getContext()) throw new Error('no gl');
  } catch (e) { return null; }

  const small = Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color('#ffd7a0');
  scene.fog = new THREE.Fog(HORIZON, 70, 230);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.45;
  controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1;
  controls.minDistance = 10; controls.maxDistance = 90;
  controls.enablePan = false;

  // ---------- sky ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#14aee6') }, mid: { value: new THREE.Color('#6fe0f0') }, hor: { value: HORIZON } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vP;uniform vec3 top,mid,hor;void main(){float h=clamp(vP.y,0.,1.);vec3 c=mix(hor,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.2,.8,h));gl_FragColor=vec4(c,1.);}',
    }));
  scene.add(sky);

  const sunDir = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
  const sunTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.18, 'rgba(255,236,170,.95)'); gr.addColorStop(.4, 'rgba(255,200,110,.35)'); gr.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  sun.position.copy(sunDir).multiplyScalar(300); sun.scale.set(150, 150, 1); scene.add(sun);

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight('#c5f3ff', '#f6c88b', 1.05));
  const key = new THREE.DirectionalLight('#fff0d2', 2.6);
  key.position.set(-20, 26, 16); key.target.position.set(0, 0, 2);
  key.castShadow = !small;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -36, right: 36, top: 22, bottom: -16, near: 1, far: 90 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
  scene.add(key, key.target);

  // ---------- ground, hills, trees ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color: '#86d95c', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);

  const hillCols = ['#5fcf73', '#49b97c', '#6fd36b', '#3fae8a'];
  for (let i = 0; i < 9; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), new THREE.MeshStandardMaterial({ color: hillCols[i % 4], roughness: 1 }));
    const s = 34 + Math.random() * 26;
    h.scale.set(s * 1.6, s * (0.28 + Math.random() * 0.14), s);
    h.position.set(-170 + i * 42 + Math.random() * 12, -2, -95 - Math.random() * 45);
    scene.add(h);
  }

  const rng = (() => { let a = 99; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const pineGeo = new THREE.ConeGeometry(1.5, 5.2, 8); pineGeo.translate(0, 3.4, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 1.2, 6); trunkGeo.translate(0, 0.6, 0);
  const roundGeo = new THREE.SphereGeometry(1.7, 14, 10); roundGeo.translate(0, 3.1, 0);
  const NP = 95, NR = 45;
  const pines = new THREE.InstancedMesh(pineGeo, new THREE.MeshStandardMaterial({ roughness: .9 }), NP);
  const trunksP = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#7a4a2b', roughness: 1 }), NP + NR);
  const rounds = new THREE.InstancedMesh(roundGeo, new THREE.MeshStandardMaterial({ roughness: .9 }), NR);
  const dummy = new THREE.Object3D(); const col = new THREE.Color();
  const pineCols = ['#1fa86a', '#2dbd6e', '#17995f', '#38c26f'];
  const roundCols = ['#8fdc4a', '#ffb02e', '#ff7a3c', '#b6e13c', '#ffd23f'];
  for (let i = 0; i < NP; i++) {
    const x = (rng() - 0.5) * 150, z = -12 - rng() * 38, s = 0.8 + rng() * 0.9;
    dummy.position.set(x, 0, z); dummy.scale.setScalar(s); dummy.rotation.y = rng() * 6; dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix); trunksP.setMatrixAt(i, dummy.matrix);
    pines.setColorAt(i, col.set(pineCols[i % 4]));
  }
  for (let i = 0; i < NR; i++) {
    const x = (rng() - 0.5) * 150, z = -10 - rng() * 30, s = 0.8 + rng() * 0.8;
    dummy.position.set(x, 0, z); dummy.scale.setScalar(s); dummy.updateMatrix();
    rounds.setMatrixAt(i, dummy.matrix); trunksP.setMatrixAt(NP + i, dummy.matrix);
    rounds.setColorAt(i, col.set(roundCols[i % 5]));
  }
  [pines, rounds, trunksP].forEach((m) => { m.castShadow = true; m.receiveShadow = false; scene.add(m); });

  // clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#fff4e0', roughness: 1, emissive: '#ffe7c4', emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const parts = 4 + (i % 3);
    for (let p = 0; p < parts; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(3 + rng() * 3, 14, 10), cloudMat);
      s.position.set(p * 4 - parts * 2, rng() * 2, rng() * 3); s.scale.y = 0.62; g.add(s);
    }
    g.position.set(-120 + i * 42, 36 + rng() * 22, -90 - rng() * 60); g.userData.v = 0.4 + rng() * 0.5;
    scene.add(g); clouds.push(g);
  }

  // ---------- station ----------
  const stone = new THREE.MeshStandardMaterial({ color: '#f2c690', roughness: 0.85 });
  const platform = new THREE.Mesh(new THREE.BoxGeometry(48, 0.5, 8), stone);
  platform.position.set(0, 0.25, 4.5); platform.receiveShadow = true; platform.castShadow = true; scene.add(platform);
  const line = new THREE.Mesh(new THREE.BoxGeometry(48, 0.03, 0.22), new THREE.MeshStandardMaterial({ color: '#ffc43d', roughness: .6 }));
  line.position.set(0, 0.51, 1.0); scene.add(line);
  const tiles = new THREE.Mesh(new THREE.BoxGeometry(48, 0.02, 1.2), new THREE.MeshStandardMaterial({ color: '#e6a96b', roughness: .9 }));
  tiles.position.set(0, 0.51, 1.75); scene.add(tiles);

  const ballast = new THREE.Mesh(new THREE.BoxGeometry(80, 0.12, 5.2), new THREE.MeshStandardMaterial({ color: '#b39a80', roughness: 1 }));
  ballast.position.set(0, 0.06, -1.9); ballast.receiveShadow = true; scene.add(ballast);
  const railMat = new THREE.MeshStandardMaterial({ color: '#9aa3b2', metalness: 0.8, roughness: 0.35 });
  [-0.7, 0.7].forEach((dz) => { const r = new THREE.Mesh(new THREE.BoxGeometry(80, 0.14, 0.12), railMat); r.position.set(0, 0.2, -1.4 + dz); scene.add(r); });
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.1, 2.2), new THREE.MeshStandardMaterial({ color: '#7a5a43', roughness: 1 }), 90);
  for (let i = 0; i < 90; i++) { dummy.position.set(-40 + i * 0.9, 0.15, -1.4); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); sleepers.setMatrixAt(i, dummy.matrix); }
  scene.add(sleepers);

  // train: 5 carriages, door of the middle one sits exactly at x = 0
  const train = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#ff6b2c', roughness: 0.38, metalness: 0.15 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: '#3d1a4f', roughness: 0.6 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#ffc43d', roughness: 0.4 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#efe3d0', roughness: 0.7 });
  const winMat = new THREE.MeshStandardMaterial({ color: '#9fe9ff', emissive: '#6fdcff', emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.3 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffd070', emissiveIntensity: 0.9, roughness: 0.4 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#fff4e0', roughness: 0.5 });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#22e58f', emissive: '#22e58f', emissiveIntensity: 2.2 });
  let lamp;
  for (let c = -2; c <= 2; c++) {
    const g = new THREE.Group(); g.position.x = c * 10;
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.6, 3.0), bodyMat); body.position.y = 2.1; g.add(body);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.8, 2.8), skirtMat); skirt.position.y = 0.72; g.add(skirt);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.62, 0.28, 3.02), stripeMat); stripe.position.y = 1.12; g.add(stripe);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.34, 2.7), roofMat); roof.position.y = 3.55; g.add(roof);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.2, 2.1), roofMat); roofCap.position.y = 3.8; g.add(roofCap);
    [-3.7, -2.1, 2.1, 3.7].forEach((x) => { const w = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 0.05), winMat); w.position.set(x, 2.55, 1.51); g.add(w); });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.2, 0.06), frameMat); frame.position.set(0, 2.0, 1.505); g.add(frame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 0.08), doorMat); door.position.set(0, 2.0, 1.52); g.add(door);
    if (c === 0) { lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), lampMat); lamp.position.set(0, 3.25, 1.55); g.add(lamp); }
    g.children.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
    train.add(g);
  }
  train.position.set(0, 0.35, -1.4);
  scene.add(train);

  // gate curtain + floor tints (green = made it, coral = missed)
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshBasicMaterial({ color: '#fff4e0', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  curtain.rotation.y = Math.PI / 2; curtain.position.set(0, 3.9, 4.5); scene.add(curtain);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 8), new THREE.MeshBasicMaterial({ color: '#fff4e0' }));
  edge.position.set(0, 0.53, 4.5); scene.add(edge);
  function tint(hex, dir) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 4;
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 256, 0);
    const [r, gg, b] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    gr.addColorStop(dir > 0 ? 0 : 1, `rgba(${r},${gg},${b},.72)`); gr.addColorStop(dir > 0 ? 1 : 0, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 7.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(dir * 12, 0.525, 4.5); scene.add(m);
  }
  tint('#22e58f', -1); tint('#ff4f7b', 1);

  // lamp posts + benches
  const postMat = new THREE.MeshStandardMaterial({ color: '#3d1a4f', roughness: .6 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#ffe0a0', emissiveIntensity: 1.5 });
  for (const x of [-20.5, -14, 14, 20.5]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5, 8), postMat); p.position.set(x, 3, 8.2); p.castShadow = true; scene.add(p);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), bulbMat); b.position.set(x, 5.6, 8.2); scene.add(b);
  }
  const benchMat = new THREE.MeshStandardMaterial({ color: '#ff9e3d', roughness: .7 });
  [-13, 13].forEach((x) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.7), benchMat); seat.position.set(x, 1.05, 7.7);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 0.1), benchMat); back.position.set(x, 1.4, 8.0);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.6), postMat); l1.position.set(x - 1.1, 0.78, 7.7);
    const l2 = l1.clone(); l2.position.x = x + 1.1;
    [seat, back, l1, l2].forEach((m) => { m.castShadow = true; scene.add(m); });
  });

  // ---------- tokens ----------
  const tokenGeo = new THREE.SphereGeometry(TOKEN_R, 28, 18);
  const tokenMat = new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, metalness: 0 });
  const tokens = new THREE.InstancedMesh(tokenGeo, tokenMat, N_TOKENS);
  tokens.castShadow = true; tokens.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tokens.frustumCulled = false;
  scene.add(tokens);
  const cur = new Float32Array(N_TOKENS * 3), tgt = new Float32Array(N_TOKENS * 3), scl = new Float32Array(N_TOKENS);
  const curC = Array.from({ length: N_TOKENS }, () => new THREE.Color('#fff4e0'));
  const tgtMade = new Uint8Array(N_TOKENS);
  const spawn = new Float32Array(N_TOKENS);
  let t0 = 0, clock = 0;
  for (let j = 0; j < N_TOKENS; j++) tokens.setColorAt(j, curC[j]);

  function replay() {
    t0 = clock;
    for (let j = 0; j < N_TOKENS; j++) {
      spawn[j] = reduce ? 0 : j * 0.014 + Math.random() * 0.2; scl[j] = 0;
      cur[j * 3 + 1] = tgt[j * 3 + 1] + 12 + Math.random() * 6; cur[j * 3] = tgt[j * 3]; cur[j * 3 + 2] = tgt[j * 3 + 2];
    }
  }

  // rs: array of N_TOKENS values (minutes relative to doors closing; <=0 made it)
  let first = true;
  function setData(rs) {
    const counts = new Map();
    for (let j = 0; j < N_TOKENS; j++) {
      const r = rs[j];
      const k = Math.max(-18, Math.min(17, Math.floor(r / BIN)));
      const idx = counts.get(k) || 0; counts.set(k, idx + 1);
      tgt[j * 3] = (k + 0.5) * BIN;
      tgt[j * 3 + 1] = 0.5 + TOKEN_R + Math.floor(idx / 4) * (TOKEN_R * 1.86);
      tgt[j * 3 + 2] = 3.2 + (idx % 4) * 0.84;
      tgtMade[j] = r <= 0 ? 1 : 0;
    }
    if (first) { first = false; for (let j = 0; j < N_TOKENS; j++) curC[j].copy(tgtMade[j] ? MINT : CORAL); replay(); }
    else if (reduce) { for (let j = 0; j < N_TOKENS; j++) { cur[j * 3] = tgt[j * 3]; cur[j * 3 + 1] = tgt[j * 3 + 1]; cur[j * 3 + 2] = tgt[j * 3 + 2]; } }
  }

  function setVerdictColor(hex) { lampMat.color.set(hex); lampMat.emissive.set(hex); }

  // ---------- camera fitting ----------
  let introT = reduce ? 1 : 0;
  const finalPos = new THREE.Vector3(), startPos = new THREE.Vector3();
  const target = new THREE.Vector3(0, 3.6, 4.6);
  let panelW = 0;
  function fit() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const portrait = w < 700;
    camera.fov = portrait ? 58 : 40;
    const eff = Math.max(0.5, (w - panelW) / h);
    const half = portrait ? 14 : 15;
    const d = Math.max(24, Math.min(80, half / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * eff)));
    finalPos.set(0.12 * d, 0.2 * d + 2.4, 0.92 * d + 4);
    startPos.set(1.0 * d, 0.7 * d, 1.0 * d);
    camera.setViewOffset(w, h, panelW / 2, portrait ? h * 0.14 : h * 0.12, w, h);
    camera.updateProjectionMatrix();
    if (introT >= 1) camera.position.copy(finalPos);
    controls.target.copy(target);
  }
  function setPanelWidth(px) { panelW = px; fit(); }
  new ResizeObserver(fit).observe(host);
  fit();
  controls.enabled = introT >= 1;

  // ---------- loop ----------
  const v = new THREE.Vector3();
  function place(el, x, y, z) {
    v.set(x, y, z).project(camera);
    const w = host.clientWidth, h = host.clientHeight;
    // project() already accounts for view offset
    el.style.left = ((v.x * 0.5 + 0.5) * w) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
    el.style.opacity = v.z < 1 ? 1 : 0;
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  let last = performance.now(), running = true, frameHook = null;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function step(dt) {
    clock += dt;
    if (introT < 1) {
      introT = Math.min(1, introT + dt / 2.6);
      const e = 1 - Math.pow(1 - introT, 3);
      camera.position.lerpVectors(startPos, finalPos, e);
      camera.lookAt(target);
      if (introT >= 1) controls.enabled = true;
    } else controls.update();

    const kx = 1 - Math.exp(-dt * 7), ky = 1 - Math.exp(-dt * 6), kc = 1 - Math.exp(-dt * 10);
    for (let j = 0; j < N_TOKENS; j++) {
      const live = clock - t0 >= spawn[j];
      scl[j] += ((live ? 1 : 0) - scl[j]) * (1 - Math.exp(-dt * 12));
      if (live || reduce) {
        cur[j * 3] += (tgt[j * 3] - cur[j * 3]) * kx;
        cur[j * 3 + 1] += (tgt[j * 3 + 1] - cur[j * 3 + 1]) * ky;
        cur[j * 3 + 2] += (tgt[j * 3 + 2] - cur[j * 3 + 2]) * kx;
      }
      const c = curC[j]; const to = tgtMade[j] ? MINT : CORAL;
      c.r += (to.r - c.r) * kc; c.g += (to.g - c.g) * kc; c.b += (to.b - c.b) * kc;
      pos.set(cur[j * 3], cur[j * 3 + 1], cur[j * 3 + 2]);
      const s = Math.max(0.0001, scl[j]);
      sc.set(s, s, s);
      m4.compose(pos, q, sc);
      tokens.setMatrixAt(j, m4); tokens.setColorAt(j, c);
    }
    tokens.instanceMatrix.needsUpdate = true; tokens.instanceColor.needsUpdate = true;

    if (!reduce) {
      clouds.forEach((c) => { c.position.x += c.userData.v * dt; if (c.position.x > 190) c.position.x = -190; });
      train.position.y = 0.35 + Math.sin(clock * 1.6) * 0.012;
      lampMat.emissiveIntensity = 1.8 + Math.sin(clock * 4) * 0.7;
      curtain.material.opacity = 0.09 + Math.sin(clock * 2.2) * 0.03;
      sun.material.opacity = 0.92 + Math.sin(clock * 0.7) * 0.08;
    }
    place(tags.door, 0, 4.9, 1.6);
    place(tags.ok, -6.2, 1.6, 8.3);
    place(tags.no, 6.2, 1.6, 8.3);
    if (frameHook) frameHook();
  }
  requestAnimationFrame(frame);

  return {
    setData, replay, setVerdictColor, setPanelWidth,
    // test helpers: render deterministically with the loop stopped
    freeze() { running = false; },
    renderAt(seconds) {
      introT = 1; controls.enabled = true; camera.position.copy(finalPos); camera.lookAt(target);
      const n = Math.max(1, Math.round(seconds / 0.05));
      for (let i = 0; i < n; i++) step(0.05);
      renderer.render(scene, camera);
    },
    debug() { return { cur: Array.from(cur.slice(0, 30)), tgt: Array.from(tgt.slice(0, 30)), scl: Array.from(scl.slice(0, 10)), spawn: Array.from(spawn.slice(0, 10)), clock, t0 }; },
    dispose() { running = false; renderer.dispose(); },
  };
}
