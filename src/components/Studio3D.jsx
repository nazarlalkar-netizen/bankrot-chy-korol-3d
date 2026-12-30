import { useEffect, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { WHEEL_SECTORS } from '../data/gameConstants.js';
import { soundEngine } from '../audio/soundEngine.js';

function createRoundedSquareShape(size, radius) {
  const shape = new THREE.Shape();
  const h = size / 2;
  const r = Math.min(radius, h * 0.45);
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  return shape;
}

function createCrownShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.42, -0.22);
  s.lineTo(0.42, -0.22);
  s.lineTo(0.52, 0.24);
  s.lineTo(0.24, 0.04);
  s.lineTo(0, 0.34);
  s.lineTo(-0.24, 0.04);
  s.lineTo(-0.52, 0.24);
  s.closePath();
  return s;
}

function drawSectorLabelCanvas(canvas, sec) {
  const w = 640;
  const h = 200;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Montserrat", "Unbounded", sans-serif';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = '#04060d';
  ctx.lineWidth = 15;
  ctx.strokeText(sec.shortLabel, w / 2, h / 2 + 2, w - 56);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = sec.textColor || '#F8FAFC';
  ctx.fillText(sec.shortLabel, w / 2, h / 2 + 2, w - 56);
}

function drawSectorIconCanvas(canvas, sec) {
  const size = 180;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '106px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(4, 6, 13, 0.92)';
  ctx.lineWidth = 10;
  ctx.strokeText(sec.icon, size / 2, size / 2 + 6);
  ctx.fillText(sec.icon, size / 2, size / 2 + 6);
}

function drawWheelCanvas(canvas) {
  const size = 2048;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.478;
  const innerR = size * 0.156;
  const count = WHEEL_SECTORS.length;
  const step = (Math.PI * 2) / count;

  ctx.clearRect(0, 0, size, size);

  WHEEL_SECTORS.forEach((sec, i) => {
    const startPhi = i * step;
    const endPhi = (i + 1) * step;
    const startAngle = startPhi - Math.PI / 2;
    const endAngle = endPhi - Math.PI / 2;

    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, '#070A16');
    grad.addColorStop(0.24, sec.color);
    grad.addColorStop(0.76, sec.color);
    grad.addColorStop(0.94, '#0C1226');
    grad.addColorStop(1, '#04060E');

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Accent outer bevel band & subtle inner metallic ring arc
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 18, startAngle + 0.014, endAngle - 0.014);
    ctx.strokeStyle = sec.accent;
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 148, startAngle + 0.02, endAngle - 0.02);
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.16)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Crisp dark border + gold divider spoke
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#05070e';
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#D8B46A';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  });

  // Outer & inner satin gold collar lines
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = '#D8B46A';
  ctx.lineWidth = 13;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 6, 0, Math.PI * 2);
  ctx.strokeStyle = '#D8B46A';
  ctx.lineWidth = 9;
  ctx.stroke();
}

function drawTileCanvas(canvas, letter, revealed, goldMode = false) {
  const size = 512;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!revealed) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#10172F');
    grad.addColorStop(0.5, '#090D1D');
    grad.addColorStop(1, '#050711');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(216, 180, 106, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size / 2, 118);
    ctx.lineTo(size - 118, size / 2);
    ctx.lineTo(size / 2, size - 118);
    ctx.lineTo(118, size / 2);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(216, 180, 106, 0.42)';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, size - 36, size - 36);
  } else {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.7);
    if (goldMode) {
      grad.addColorStop(0, '#332207');
      grad.addColorStop(1, '#100A03');
    } else {
      grad.addColorStop(0, '#101830');
      grad.addColorStop(1, '#04060d');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = goldMode ? '#E8CFA0' : '#D8B46A';
    ctx.lineWidth = 18;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(36, 36, size - 72, size - 72);

    // Crisp geometric Unbounded 800 off-white letter (stays below bloom threshold)
    ctx.font = '800 256px "Unbounded", "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#04060d';
    ctx.lineWidth = 22;
    ctx.strokeText(letter || '', size / 2, size / 2 + 8);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(letter || '', size / 2, size / 2 + 8);
  }
}

function createFloorGlowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
  grad.addColorStop(0, 'rgba(182, 138, 62, 0.16)');
  grad.addColorStop(0.45, 'rgba(109, 40, 217, 0.10)');
  grad.addColorStop(1, 'rgba(4, 6, 13, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeamAlphaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradY = ctx.createLinearGradient(0, 0, 0, 256);
  gradY.addColorStop(0, 'rgba(255,255,255,0.52)');
  gradY.addColorStop(0.55, 'rgba(255,255,255,0.16)');
  gradY.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const gradX = ctx.createLinearGradient(0, 0, 128, 0);
  gradX.addColorStop(0, 'rgba(255,255,255,0)');
  gradX.addColorStop(0.5, 'rgba(255,255,255,1)');
  gradX.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  return new THREE.CanvasTexture(canvas);
}

function createFallbackAvatarTexture(label = '3D') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, '#1B254B');
  grad.addColorStop(1, '#090E1E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFE07D';
  ctx.font = '900 80px "Unbounded", "Exo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function Studio3D({
  revealedLetters = [],
  activeEvent = null,
  activeMemeTrigger = null,
  hostVoiceLevelRef,
  boardSlotRef,
  wheelSlotRef,
  layoutKey = '',
  spinnerAvatarUrl = '',
  spinnerNickname = '',
  godMode = false,
  blitzActive = false,
  feverActive = false,
  hypeActive = false,
  likeExplosionTs = 0,
  reducedMotion = false,
  onWheelSpinComplete,
}) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    revealedLetters,
    activeEvent,
    activeMemeTrigger,
    godMode,
    blitzActive,
    feverActive,
    hypeActive,
    reducedMotion,
    spinnerAvatarUrl,
    spinnerNickname,
    onWheelSpinComplete,
  });

  useEffect(() => {
    stateRef.current = {
      revealedLetters,
      activeEvent,
      activeMemeTrigger,
      godMode,
      blitzActive,
      feverActive,
      hypeActive,
      reducedMotion,
      spinnerAvatarUrl,
      spinnerNickname,
      onWheelSpinComplete,
    };
  }, [
    revealedLetters,
    activeEvent,
    activeMemeTrigger,
    godMode,
    blitzActive,
    feverActive,
    hypeActive,
    reducedMotion,
    spinnerAvatarUrl,
    spinnerNickname,
    onWheelSpinComplete,
  ]);

  const apiRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const BASE_CAM_Y = 0;
    const BASE_CAM_Z = 14.2;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#04060d');
    scene.fog = new THREE.FogExp2('#04060d', 0.028);

    const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 80);
    camera.position.set(0, BASE_CAM_Y, BASE_CAM_Z);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.84;
    container.appendChild(renderer.domElement);

    // Real Metallic Studio Reflections via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.48;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Ultra-delicate Surgical Bloom (0.18, 0.22, 0.96): crisp glints only, zero halo
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || 360, container.clientHeight || 640),
      0.18,
      0.22,
      0.96
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    // Muted Luxury Dark Studio Lighting
    const ambient = new THREE.AmbientLight('#94A3B8', 0.18);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#F3E8D0', 0.7);
    keyLight.position.set(3.5, 6.5, 9);
    scene.add(keyLight);

    const leftSpot = new THREE.PointLight('#D8B46A', 7, 24, 1.8);
    leftSpot.position.set(-5.2, 4.8, 4.5);
    scene.add(leftSpot);

    const rightSpot = new THREE.PointLight('#6D28D9', 6.5, 24, 1.8);
    rightSpot.position.set(5.2, 4.8, 4.5);
    scene.add(rightSpot);

    // 2 Muted Volumetric Scanning Spotlight Cones (-50% opacity for deep cinema feel)
    const beamAlphaTex = createBeamAlphaTexture();
    const beamGeo = new THREE.ConeGeometry(2.8, 16, 28, 1, true);
    const leftBeamMat = new THREE.MeshBasicMaterial({
      color: '#D8B46A',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.016,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const leftBeam = new THREE.Mesh(beamGeo, leftBeamMat);
    leftBeam.position.set(-3.4, 2.8, -5.8);
    leftBeam.rotation.z = -0.30;
    scene.add(leftBeam);

    const rightBeamMat = new THREE.MeshBasicMaterial({
      color: '#6D28D9',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.014,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const rightBeam = new THREE.Mesh(beamGeo, rightBeamMat);
    rightBeam.position.set(3.4, 2.8, -5.8);
    rightBeam.rotation.z = 0.30;
    scene.add(rightBeam);

    // Deep Velvet Obsidian Floor
    const floorGroup = new THREE.Group();
    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        color: '#04060d',
        roughness: 0.2,
        metalness: 0.88,
      })
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -5.1;
    floorGroup.add(floorPlane);

    const floorGlowTex = createFloorGlowTexture();
    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({
        map: floorGlowTex,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, -5.06, -0.5);
    floorGroup.add(floorGlow);
    scene.add(floorGroup);

    // Delicate Subtle Bokeh Gold Embers
    const emberCount = 100;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 11;
      emberPos[i * 3 + 1] = (Math.random() - 0.5) * 13;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 7 - 2;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: '#D8B46A',
      size: 0.048,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    scene.add(emberPoints);

    // =========================================================
    // 3D WORD BOARD GROUP (Bound strictly to #slot-3d-board)
    // =========================================================
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);
    const tileMeshes = [];
    const tileCanvasMap = new Map();

    function getCachedTileTexture(letter, revealed, isGold) {
      const key = `${revealed ? letter : '?'}|${revealed ? 1 : 0}|${isGold ? 1 : 0}`;
      if (!tileCanvasMap.has(key)) {
        const c = document.createElement('canvas');
        drawTileCanvas(c, letter, revealed, isGold);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tileCanvasMap.set(key, { tex, canvas: c, letter, revealed, isGold });
      }
      return tileCanvasMap.get(key).tex;
    }

    const closedBevelMat = new THREE.MeshPhysicalMaterial({
      color: '#151E38',
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
    });
    const openGoldBevelMat = new THREE.MeshPhysicalMaterial({
      color: '#D8B46A',
      emissive: '#5C4316',
      emissiveIntensity: 0.2,
      metalness: 0.88,
      roughness: 0.22,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
    });

    const sparks = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.068, 0);

    function spawnSparks(worldPos, colorHex = '#FFE07D', count = 20) {
      if (stateRef.current.reducedMotion) return;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
        });
        const m = new THREE.Mesh(sparkGeo, mat);
        m.position.copy(worldPos);
        const theta = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 3.8;
        scene.add(m);
        sparks.push({
          mesh: m,
          vx: Math.cos(theta) * speed,
          vy: Math.sin(theta) * speed + 1.4,
          vz: (Math.random() - 0.5) * 2.8,
          life: 0.95 + Math.random() * 0.45,
          maxLife: 1.4,
        });
      }
    }

    // Dynamic 3D Expanding Shockwave Rings
    const shockwaves = [];
    const shockGeo = new THREE.RingGeometry(0.45, 0.62, 56);
    function spawnShockwave(worldPos, colorHex = '#FFB800', maxScale = 6.2) {
      if (stateRef.current.reducedMotion) return;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(shockGeo, mat);
      ring.position.copy(worldPos);
      ring.scale.setScalar(0.35);
      scene.add(ring);
      shockwaves.push({ mesh: ring, life: 0.95, maxLife: 0.95, maxScale });
    }

    const confetti = [];
    const confettiGeo = new THREE.PlaneGeometry(0.11, 0.06);
    function spawnConfetti(count = 140, goldOnly = false) {
      if (stateRef.current.reducedMotion) return;
      const palette = goldOnly
        ? ['#FFB800', '#FFE07D', '#FFF7CC', '#F59E0B']
        : ['#FFB800', '#FFE07D', '#00F5A0', '#C084FC', '#FF2A54'];
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: palette[i % palette.length],
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 1,
        });
        const m = new THREE.Mesh(confettiGeo, mat);
        m.position.set(
          (Math.random() - 0.5) * 4.5,
          4.5 + Math.random() * 2.5,
          1.5 + (Math.random() - 0.5) * 2
        );
        scene.add(m);
        confetti.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 2.8,
          vy: -1.8 - Math.random() * 2.4,
          vz: (Math.random() - 0.5) * 1.4,
          rx: Math.random() * 6,
          ry: Math.random() * 6,
          life: 4.5,
        });
      }
    }

    // =========================================================
    // 3D WHEEL OF CHAOS (Bound strictly to #slot-3d-wheel)
    // =========================================================
    const wheelAnchor = new THREE.Group();
    wheelAnchor.rotation.x = -0.43; // ~24.5 deg depth perspective
    wheelAnchor.rotation.y = 0.09;
    scene.add(wheelAnchor);

    const wheelSpinner = new THREE.Group();
    wheelAnchor.add(wheelSpinner);

    const wheelCanvas = document.createElement('canvas');
    drawWheelCanvas(wheelCanvas);
    const wheelTex = new THREE.CanvasTexture(wheelCanvas);
    wheelTex.colorSpace = THREE.SRGBColorSpace;
    wheelTex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy?.() || 8);

    const wheelRadius = 2.18;

    const wheelFace = new THREE.Mesh(
      new THREE.CircleGeometry(wheelRadius, 72),
      new THREE.MeshPhysicalMaterial({
        map: wheelTex,
        color: '#FFFFFF',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.44,
        metalness: 0.08,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25,
        envMapIntensity: 0.22,
        toneMapped: true,
      })
    );
    wheelFace.position.z = 0.36;
    wheelSpinner.add(wheelFace);

    // 12 Crisp Dynamic Upright Sector Decals (never upside-down regardless of wheel rotation!)
    const sectorStep = (Math.PI * 2) / WHEEL_SECTORS.length;
    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy?.() || 8);
    const labelDecalGeo = new THREE.PlaneGeometry(1.06, 0.33);
    const iconDecalGeo = new THREE.PlaneGeometry(0.30, 0.30);
    const sectorDecals = WHEEL_SECTORS.map((sec, i) => {
      const localTheta = Math.PI / 2 - (i + 0.5) * sectorStep;

      const labelCanvas = document.createElement('canvas');
      drawSectorLabelCanvas(labelCanvas, sec);
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      labelTex.anisotropy = maxAniso;
      const labelMesh = new THREE.Mesh(
        labelDecalGeo,
        new THREE.MeshBasicMaterial({
          map: labelTex,
          transparent: true,
          alphaTest: 0.02,
          depthWrite: false,
          toneMapped: true,
        })
      );
      const rLabel = 1.56;
      labelMesh.position.set(Math.cos(localTheta) * rLabel, Math.sin(localTheta) * rLabel, 0.372);
      labelMesh.rotation.z = localTheta;
      wheelSpinner.add(labelMesh);

      const iconCanvas = document.createElement('canvas');
      drawSectorIconCanvas(iconCanvas, sec);
      const iconTex = new THREE.CanvasTexture(iconCanvas);
      iconTex.colorSpace = THREE.SRGBColorSpace;
      iconTex.anisotropy = maxAniso;
      const iconMesh = new THREE.Mesh(
        iconDecalGeo,
        new THREE.MeshBasicMaterial({
          map: iconTex,
          transparent: true,
          alphaTest: 0.02,
          depthWrite: false,
          toneMapped: true,
        })
      );
      const rIcon = 0.89;
      iconMesh.position.set(Math.cos(localTheta) * rIcon, Math.sin(localTheta) * rIcon, 0.373);
      wheelSpinner.add(iconMesh);

      return { sec, localTheta, labelCanvas, labelTex, labelMesh, iconTex, iconMesh };
    });

    function updateSectorDecalOrientations(rz) {
      for (let i = 0; i < sectorDecals.length; i++) {
        const d = sectorDecals[i];
        const worldTheta = d.localTheta + rz;
        const shouldFlip = Math.cos(worldTheta) < -0.001;
        d.labelMesh.rotation.z = shouldFlip ? d.localTheta + Math.PI : d.localTheta;
        d.iconMesh.rotation.z = -rz;
      }
    }
    updateSectorDecalOrientations(0);

    // Winning sector pulse overlay wedge (aligned 1-to-1 with Clockwise Canvas2D sector 0)
    const sectorHighlightMat = new THREE.MeshBasicMaterial({
      color: '#FFE07D',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sectorHighlightMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.68, wheelRadius - 0.02, 24, 1, Math.PI / 2 - sectorStep, sectorStep),
      sectorHighlightMat
    );
    sectorHighlightMesh.position.z = 0.368;
    sectorHighlightMesh.visible = false;
    wheelSpinner.add(sectorHighlightMesh);

    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: '#141C32',
      roughness: 0.25,
      metalness: 0.92,
    });

    const wheelDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius + 0.16, wheelRadius + 0.34, 0.96, 72),
      darkTitaniumMat
    );
    wheelDrum.rotation.x = Math.PI / 2;
    wheelDrum.position.z = -0.18;
    wheelSpinner.add(wheelDrum);

    // Outer dark-titanium structural ring for multi-layer depth
    const wheelTitaniumFrame = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.22, 0.085, 20, 72),
      darkTitaniumMat
    );
    wheelTitaniumFrame.position.z = 0.27;
    wheelSpinner.add(wheelTitaniumFrame);

    const goldRimMat = new THREE.MeshStandardMaterial({
      color: '#D8B46A',
      emissive: '#261C0A',
      emissiveIntensity: 0.02,
      roughness: 0.26,
      metalness: 0.88,
    });
    const wheelOuterBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.1, 0.088, 20, 72),
      goldRimMat
    );
    wheelOuterBezel.position.z = 0.31;
    wheelSpinner.add(wheelOuterBezel);

    // Second stepped inner gold bevel lip for crisp metallic framing
    const wheelStepBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.012, 0.044, 16, 72),
      goldRimMat
    );
    wheelStepBezel.position.z = 0.37;
    wheelSpinner.add(wheelStepBezel);

    const wheelMidBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.21, 0.044, 14, 72),
      goldRimMat
    );
    wheelMidBezel.position.z = -0.14;
    wheelSpinner.add(wheelMidBezel);

    const wheelBackBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.31, 0.064, 14, 72),
      goldRimMat
    );
    wheelBackBezel.position.z = -0.58;
    wheelSpinner.add(wheelBackBezel);

    // 12 Volumetric Metallic Sector Spoke Dividers
    const spokeLen = wheelRadius - 0.65;
    const spokeGeo = new THREE.BoxGeometry(0.028, spokeLen, 0.034);
    const spokeMidR = 0.64 + spokeLen / 2;
    for (let i = 0; i < WHEEL_SECTORS.length; i++) {
      const phi = (i * Math.PI * 2) / WHEEL_SECTORS.length;
      const spoke = new THREE.Mesh(spokeGeo, goldRimMat);
      spoke.position.set(Math.sin(phi) * spokeMidR, Math.cos(phi) * spokeMidR, 0.375);
      spoke.rotation.z = -phi;
      wheelSpinner.add(spoke);
    }

    // 24 Volumetric LED Bulbs inside Dark Sockets (Restrained warm satin glow)
    const bulbCount = 24;
    const socketGeo = new THREE.CylinderGeometry(0.058, 0.066, 0.044, 12);
    const bulbGeo = new THREE.SphereGeometry(0.038, 12, 12);
    const bulbMeshes = [];
    for (let i = 0; i < bulbCount; i++) {
      const phi = (i * Math.PI * 2) / bulbCount;
      const bx = Math.sin(phi) * (wheelRadius + 0.105);
      const by = Math.cos(phi) * (wheelRadius + 0.105);

      const socket = new THREE.Mesh(socketGeo, darkTitaniumMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(bx, by, 0.382);
      wheelSpinner.add(socket);

      const bMat = new THREE.MeshStandardMaterial({
        color: '#EBD399',
        emissive: '#C9A254',
        emissiveIntensity: 0.78,
        roughness: 0.22,
        metalness: 0.3,
      });
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.set(bx, by, 0.408);
      wheelSpinner.add(bulb);
      bulbMeshes.push(bulb);
    }

    // 12 Satin Chrome-Gold Metallic Pegs strictly on the 12 sector borders
    const pegCount = 12;
    const pegGeo = new THREE.CylinderGeometry(0.038, 0.05, 0.25, 14);
    const pegMat = new THREE.MeshStandardMaterial({
      color: '#E7CFA0',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.18,
      metalness: 0.94,
    });
    for (let i = 0; i < pegCount; i++) {
      const phi = (i * Math.PI * 2) / pegCount;
      const peg = new THREE.Mesh(pegGeo, pegMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(
        Math.sin(phi) * (wheelRadius - 0.025),
        Math.cos(phi) * (wheelRadius - 0.025),
        0.41
      );
      wheelSpinner.add(peg);
    }

    // Crystal-Clear Bloom-Proof Center 3D Medallion (ZERO glare on face!)
    const medallionGroup = new THREE.Group();
    medallionGroup.position.z = 0.415;
    wheelAnchor.add(medallionGroup);

    const medallionHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.68, 0.18, 48),
      darkTitaniumMat
    );
    medallionHousing.rotation.x = Math.PI / 2;
    medallionGroup.add(medallionHousing);

    const avatarContrastRing = new THREE.Mesh(
      new THREE.RingGeometry(0.555, 0.612, 56),
      new THREE.MeshBasicMaterial({ color: '#04060d', toneMapped: true })
    );
    avatarContrastRing.position.z = 0.102;
    medallionGroup.add(avatarContrastRing);

    const avatarGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.615, 0.024, 16, 56),
      goldRimMat
    );
    avatarGoldRing.position.z = 0.104;
    medallionGroup.add(avatarGoldRing);

    const avatarFallbackTex = createFallbackAvatarTexture('3D');
    const avatarMat = new THREE.MeshStandardMaterial({
      map: avatarFallbackTex,
      color: '#FFFFFF',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.04,
      toneMapped: true,
    });
    const avatarDisc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 56), avatarMat);
    avatarDisc.position.z = 0.1;
    medallionGroup.add(avatarDisc);

    const voiceRingMat = new THREE.MeshStandardMaterial({
      color: '#D8B46A',
      emissive: '#B68A3E',
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.88,
    });
    const voiceRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.028, 16, 56), voiceRingMat);
    voiceRing.position.z = 0.092;
    medallionGroup.add(voiceRing);

    // Floating Rotating 3D Satin-Gold Crown over center medallion during King of Stream!
    const crownGeo = new THREE.ExtrudeGeometry(createCrownShape(), {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    crownGeo.center();
    const kingCrownMesh = new THREE.Mesh(
      crownGeo,
      new THREE.MeshStandardMaterial({
        color: '#E5C687',
        emissive: '#8C6826',
        emissiveIntensity: 0.55,
        metalness: 0.92,
        roughness: 0.2,
      })
    );
    kingCrownMesh.position.set(0, 1.04, 0.25);
    kingCrownMesh.visible = false;
    medallionGroup.add(kingCrownMesh);

    // Volumetric 3D Ruby-Lit Top Flapper Pointer
    const pointerPivot = new THREE.Group();
    pointerPivot.position.set(0, wheelRadius + 0.22, 0.47);
    wheelAnchor.add(pointerPivot);

    const pointerShape = new THREE.Shape();
    pointerShape.moveTo(-0.16, 0.2);
    pointerShape.lineTo(0.16, 0.2);
    pointerShape.lineTo(0, -0.38);
    pointerShape.closePath();
    const pointerGeo = new THREE.ExtrudeGeometry(pointerShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    const pointerGoldMat = new THREE.MeshStandardMaterial({
      color: '#D8B46A',
      roughness: 0.22,
      metalness: 0.9,
    });
    const pointerMesh = new THREE.Mesh(pointerGeo, pointerGoldMat);
    pointerMesh.position.z = -0.05;
    pointerPivot.add(pointerMesh);

    const pointerRuby = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: '#E11D48',
        emissive: '#E11D48',
        emissiveIntensity: 2.1,
        roughness: 0.12,
        metalness: 0.2,
      })
    );
    pointerRuby.position.set(0, -0.04, 0.06);
    pointerPivot.add(pointerRuby);

    // =========================================================
    // 3D BLACK BOX NEON CUBE WITH INNER CORE CRYSTAL
    // =========================================================
    const blackBoxGroup = new THREE.Group();
    blackBoxGroup.visible = false;
    scene.add(blackBoxGroup);

    const boxBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 1.05, 1.36),
      new THREE.MeshPhysicalMaterial({
        color: '#0B1022',
        roughness: 0.15,
        metalness: 0.9,
        clearcoat: 0.85,
        transparent: true,
        opacity: 0.92,
      })
    );
    blackBoxGroup.add(boxBody);

    const boxCoreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: '#FFE07D',
        emissive: '#FFB800',
        emissiveIntensity: 2.6,
        roughness: 0.1,
      })
    );
    blackBoxGroup.add(boxCoreCrystal);

    const boxWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.42, 1.1, 1.42)),
      new THREE.LineBasicMaterial({ color: '#00F5A0' })
    );
    blackBoxGroup.add(boxWire);

    const boxLidGroup = new THREE.Group();
    boxLidGroup.position.set(0, 0.54, -0.68);
    const boxLid = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 0.22, 1.46),
      new THREE.MeshStandardMaterial({
        color: '#FFB800',
        emissive: '#FFB800',
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.95,
      })
    );
    boxLid.position.set(0, 0.08, 0.68);
    boxLidGroup.add(boxLid);
    blackBoxGroup.add(boxLidGroup);

    // =========================================================
    // MATHEMATICAL DOM-TO-THREE.JS SLOT BINDING
    // =========================================================
    let viewWidth = 6;
    let viewHeight = 10.6;
    let boardWorldY = 1.3;
    let wheelWorldY = -1.0;
    let availBoardW = 5.0;
    let availBoardH = 1.9;

    function projectSlotMetrics(slotRef, fallbackCenterY, fallbackHeightFrac) {
      const cRect = container.getBoundingClientRect();
      const cw = cRect.width || container.clientWidth || 360;
      const ch = cRect.height || container.clientHeight || 640;

      const el = slotRef?.current;
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 12 && r.height > 12 && ch > 0 && cw > 0) {
          const normCenterY = (r.top + r.height / 2 - cRect.top) / ch;
          const normH = r.height / ch;
          const normW = r.width / cw;
          return {
            centerY: BASE_CAM_Y + (0.5 - normCenterY) * viewHeight,
            maxH: normH * viewHeight,
            maxW: normW * viewWidth,
          };
        }
      }
      return {
        centerY: BASE_CAM_Y + (0.5 - fallbackCenterY) * viewHeight,
        maxH: fallbackHeightFrac * viewHeight,
        maxW: viewWidth * 0.94,
      };
    }

    let lastWordSig = '';
    function rebuildBoardGeometry() {
      const letters = stateRef.current.revealedLetters || [];
      const len = letters.length;
      if (!len) return;

      const sig = `${len}|${availBoardW.toFixed(2)}|${availBoardH.toFixed(2)}`;
      if (sig === lastWordSig && tileMeshes.length === len) return;
      lastWordSig = sig;

      while (boardGroup.children.length > 0) {
        boardGroup.remove(boardGroup.children[0]);
      }
      tileMeshes.length = 0;

      const twoRows = len > 8;
      const row1Count = twoRows ? Math.ceil(len / 2) : len;
      const row2Count = twoRows ? len - row1Count : 0;
      const maxCols = Math.max(row1Count, row2Count);

      const safeW = Math.max(1.5, availBoardW * 0.90);
      const safeH = Math.max(0.45, availBoardH * 0.78);
      const gap = 0.085;
      const tileSizeByW = (safeW - gap * (maxCols - 1)) / maxCols;
      const tileSizeByH = twoRows ? (safeH - gap * 1.15) / 2 : safeH;
      const tileSize = Math.max(0.24, Math.min(0.80, tileSizeByW, tileSizeByH));

      const frameShape = createRoundedSquareShape(tileSize, tileSize * 0.14);
      const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
        depth: tileSize * 0.22,
        bevelEnabled: true,
        bevelThickness: tileSize * 0.04,
        bevelSize: tileSize * 0.035,
        bevelSegments: 2,
      });
      frameGeo.center();

      const plateSize = tileSize * 0.88;
      const plateGeo = new THREE.PlaneGeometry(plateSize, plateSize);
      const zOffset = tileSize * 0.155;

      for (let i = 0; i < len; i++) {
        const inRow2 = twoRows && i >= row1Count;
        const rowCols = inRow2 ? row2Count : row1Count;
        const colIdx = inRow2 ? i - row1Count : i;

        const rowW = rowCols * tileSize + (rowCols - 1) * gap;
        const x = -rowW / 2 + tileSize / 2 + colIdx * (tileSize + gap);
        const y = twoRows
          ? inRow2
            ? -(tileSize * 0.5 + gap * 0.56)
            : tileSize * 0.5 + gap * 0.56
          : 0;

        const isOpen = letters[i] !== null;
        const isGold = stateRef.current.godMode;
        const tileGroup = new THREE.Group();
        tileGroup.position.set(x, y, 0);
        tileGroup.rotation.y = isOpen ? Math.PI : 0;

        const frameMesh = new THREE.Mesh(frameGeo, isOpen ? openGoldBevelMat : closedBevelMat);
        tileGroup.add(frameMesh);

        const frontPlate = new THREE.Mesh(
          plateGeo,
          new THREE.MeshBasicMaterial({
            map: getCachedTileTexture('', false, isGold),
          })
        );
        frontPlate.position.z = zOffset;
        tileGroup.add(frontPlate);

        const backPlate = new THREE.Mesh(
          plateGeo,
          new THREE.MeshBasicMaterial({
            map: getCachedTileTexture(letters[i] || '', true, isGold),
          })
        );
        backPlate.position.z = -zOffset;
        backPlate.rotation.y = Math.PI;
        tileGroup.add(backPlate);

        boardGroup.add(tileGroup);
        tileMeshes.push({
          group: tileGroup,
          frameMesh,
          frontPlate,
          backPlate,
          revealed: isOpen,
          letter: letters[i],
          targetRotY: isOpen ? Math.PI : 0,
          currentRotY: isOpen ? Math.PI : 0,
          rotVel: 0,
          popZ: 0,
        });
      }
    }

    function updateLayout() {
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 640;
      if (w < 10 || h < 10) return;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);

      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      viewHeight = 2 * BASE_CAM_Z * Math.tan(fovRad / 2);
      viewWidth = viewHeight * camera.aspect;

      const boardSlot = projectSlotMetrics(boardSlotRef, 0.34, 0.19);
      const wheelSlot = projectSlotMetrics(wheelSlotRef, 0.57, 0.32);

      boardWorldY = boardSlot.centerY;
      wheelWorldY = wheelSlot.centerY;
      availBoardW = boardSlot.maxW;
      availBoardH = boardSlot.maxH;

      boardGroup.position.set(0, boardWorldY, 0);

      // Total wheel + outer titanium bezel + top pointer crystal height in local units (~5.20 with perspective)
      const wheelDiameterH = 5.20;
      const wheelDiameterW = wheelRadius * 2 + 0.52;
      const wheelScale = Math.max(
        0.34,
        Math.min(
          (wheelSlot.maxH * 0.96) / wheelDiameterH,
          (wheelSlot.maxW * 0.97) / wheelDiameterW
        )
      );
      wheelAnchor.position.set(0, wheelWorldY - 0.08 * wheelScale, 0);
      wheelAnchor.scale.setScalar(wheelScale);

      rebuildBoardGeometry();
    }

    function syncBoardState() {
      const letters = stateRef.current.revealedLetters || [];
      if (letters.length !== tileMeshes.length) {
        lastWordSig = '';
        rebuildBoardGeometry();
        return;
      }
      const isGold = stateRef.current.godMode;
      letters.forEach((ch, idx) => {
        const tile = tileMeshes[idx];
        if (!tile) return;
        const shouldOpen = ch !== null;
        if (!shouldOpen && tile.revealed) {
          tile.revealed = false;
          tile.letter = null;
          tile.targetRotY = 0;
          tile.currentRotY = 0;
          tile.rotVel = 0;
          tile.popZ = 0;
          tile.group.rotation.y = 0;
          tile.frameMesh.material = closedBevelMat;
          tile.frontPlate.material.map = getCachedTileTexture('', false, isGold);
          tile.frontPlate.material.needsUpdate = true;
        } else if (shouldOpen && (!tile.revealed || tile.letter !== ch)) {
          tile.revealed = true;
          tile.letter = ch;
          tile.targetRotY = Math.PI;
          tile.popZ = 0.54;
          tile.frameMesh.material = openGoldBevelMat;
          tile.backPlate.material.map = getCachedTileTexture(ch, true, isGold);
          tile.backPlate.material.needsUpdate = true;

          const worldPos = new THREE.Vector3();
          tile.group.getWorldPosition(worldPos);
          spawnSparks(worldPos, '#FFE07D', 18);
        } else if (shouldOpen && isGold) {
          tile.backPlate.material.map = getCachedTileTexture(ch, true, true);
          tile.backPlate.material.needsUpdate = true;
        }
      });
    }

    // Explicitly wait for Montserrat + Unbounded + Manrope before re-rendering canvas textures!
    if (document.fonts?.load) {
      Promise.all([
        document.fonts.load('900 72px "Montserrat"').catch(() => {}),
        document.fonts.load('800 264px "Unbounded"').catch(() => {}),
        document.fonts.load('600 18px "Manrope"').catch(() => {}),
        document.fonts.ready,
      ]).then(() => {
        drawWheelCanvas(wheelCanvas);
        wheelTex.needsUpdate = true;
        sectorDecals.forEach((d) => {
          drawSectorLabelCanvas(d.labelCanvas, d.sec);
          d.labelTex.needsUpdate = true;
        });
        tileCanvasMap.forEach((entry) => {
          drawTileCanvas(entry.canvas, entry.letter, entry.revealed, entry.isGold);
          entry.tex.needsUpdate = true;
        });
      });
    }

    // Avatar loader
    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');
    let loadedAvatarUrl = '';
    function updateSpinnerAvatar(url, nick) {
      if (url === loadedAvatarUrl) return;
      loadedAvatarUrl = url;
      if (!url) {
        avatarMat.map = createFallbackAvatarTexture((nick || '3D').slice(0, 2).toUpperCase());
        avatarMat.needsUpdate = true;
        return;
      }
      texLoader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          avatarMat.map = tex;
          avatarMat.needsUpdate = true;
        },
        undefined,
        () => {
          avatarMat.map = createFallbackAvatarTexture((nick || '3D').slice(0, 2).toUpperCase());
          avatarMat.needsUpdate = true;
        }
      );
    }

    const spinAnim = {
      active: false,
      eventId: null,
      sectorIndex: 0,
      startRz: 0,
      deltaRz: 0,
      elapsed: 0,
      duration: 4.9,
      windupDur: 0.28,
      lastPegIndex: 0,
      prevRz: 0,
      currentOmega: 0,
    };

    let idleBaseRz = 0;
    let idleTime = 0;
    let pointerAngle = 0;
    let pointerVelocity = 0;
    let sectorGlowTimer = 0;
    let winningSectorIdx = 0;
    let cameraShake = 0;
    let camPunchZ = 0;
    let boxTimer = 0;
    let boxBurstDone = false;
    let goldFlashTimer = 0;
    let sirenTimer = 0;
    let bankruptTimer = 0;
    let handledEventId = null;
    let handledOutcomeSig = '';
    let handledMemeTs = 0;

    function startWheelSpin(event) {
      const sectorIndex = Math.max(0, Math.min(11, event.payload?.sectorIndex ?? 0));
      const sectorSpan = (Math.PI * 2) / WHEEL_SECTORS.length;
      const jitter = (Math.random() - 0.5) * sectorSpan * 0.44;
      const targetLocalAngle = (sectorIndex + 0.5) * sectorSpan + jitter;

      const currentRz = wheelSpinner.rotation.z;
      const currentMod = ((currentRz % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let diff = targetLocalAngle - currentMod;
      if (diff > 0) diff -= Math.PI * 2;
      const extraTurns = (5 + Math.floor(Math.random() * 2)) * Math.PI * 2;

      spinAnim.active = true;
      spinAnim.eventId = event.id;
      spinAnim.sectorIndex = sectorIndex;
      spinAnim.startRz = currentRz;
      spinAnim.deltaRz = diff - extraTurns;
      spinAnim.elapsed = 0;
      spinAnim.windupDur = 0.28;
      spinAnim.duration = Math.max(4.1, ((event.durationMs || 5200) - 620) / 1000);
      spinAnim.prevRz = currentRz;
      spinAnim.lastPegIndex = Math.floor((-currentRz + 0.015) / sectorSpan);
      spinAnim.currentOmega = 0;
      sectorGlowTimer = 0;
      sectorHighlightMesh.visible = false;
      soundEngine.playWheelWindup();
    }

    function triggerEventVisuals(event) {
      if (!event) return;

      // Outcome punch triggered after wheel stops (bankrupt / jackpot)
      const outcomeSig = `${event.id}|${event.payload?.outcomeVisual || ''}`;
      if (event.payload?.outcomeVisual && outcomeSig !== handledOutcomeSig) {
        handledOutcomeSig = outcomeSig;
        if (event.payload.outcomeVisual === 'bankrupt') {
          bankruptTimer = 2.0;
          cameraShake = 0.34;
          camPunchZ = 0.55;
          spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 7.0);
          spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 34);
        } else if (event.payload.outcomeVisual === 'jackpot') {
          goldFlashTimer = 2.4;
          cameraShake = 0.25;
          camPunchZ = 0.45;
          spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 7.4);
          spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 38);
          spawnConfetti(90, true);
        }
      }

      if (event.id === handledEventId) return;
      handledEventId = event.id;

      if (event.type === 'SPIN') {
        startWheelSpin(event);
      } else if (event.type === 'BLACK_BOX') {
        boxTimer = 2.6;
        boxBurstDone = false;
        blackBoxGroup.visible = true;
        blackBoxGroup.position.set(0, 0, 5.5);
        blackBoxGroup.scale.setScalar(0.1);
        boxLidGroup.rotation.x = 0;
        cameraShake = 0.24;
        camPunchZ = 0.35;
        soundEngine.playBoxOpen();
      } else if (event.type === 'SNIPER' || event.type === 'BOSS_RAID') {
        cameraShake = 0.28;
        camPunchZ = 0.45;
        spawnShockwave(new THREE.Vector3(0, boardWorldY, 0.6), '#C084FC', 6.8);
        spawnSparks(new THREE.Vector3(0, boardWorldY, 0.4), '#C084FC', 36);
        soundEngine.playAirhorn();
      } else if (event.type === 'GOD_MODE') {
        cameraShake = 0.34;
        camPunchZ = 0.55;
        goldFlashTimer = 3.2;
        spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 8.0);
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.6), '#FFE07D', 44);
        spawnConfetti(140, true);
        soundEngine.playGodMode();
      } else if (event.type === 'ROUND_WIN') {
        cameraShake = 0.24;
        camPunchZ = 0.4;
        goldFlashTimer = 2.5;
        spawnShockwave(new THREE.Vector3(0, boardWorldY, 0.5), '#00F5A0', 6.8);
        spawnConfetti(180, false);
        soundEngine.playWinFanfare();
      } else if (event.type === 'HOST_CHALLENGE') {
        cameraShake = 0.16;
        soundEngine.playDrumroll();
      }
    }

    function triggerMemeVisuals(memePayload) {
      if (!memePayload || memePayload.ts === handledMemeTs) return;
      handledMemeTs = memePayload.ts;
      const eff = memePayload.meme?.effect;
      if (eff === 'siren_lights') {
        sirenTimer = 2.2;
      } else if (eff === 'gold_flash') {
        goldFlashTimer = 1.6;
        spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.6), '#FFE07D', 5.2);
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.5), '#FFE07D', 24);
      } else if (eff === 'boom') {
        cameraShake = 0.26;
        camPunchZ = 0.38;
        spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.6), '#FF2A54', 5.4);
        spawnSparks(new THREE.Vector3(0, 0, 1.5), '#FF2A54', 22);
      }
    }

    function triggerLikeExplosion() {
      cameraShake = 0.22;
      camPunchZ = 0.42;
      goldFlashTimer = 1.8;
      spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 6.8);
      spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 28);
      spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 16);
    }

    apiRef.current = {
      updateLayout,
      syncBoardState,
      updateSpinnerAvatar,
      triggerEventVisuals,
      triggerMemeVisuals,
      triggerLikeExplosion,
    };

    updateLayout();
    const rafLayout = requestAnimationFrame(() => updateLayout());
    const ro = new ResizeObserver(() => updateLayout());
    ro.observe(container);
    if (boardSlotRef?.current) ro.observe(boardSlotRef.current);
    if (wheelSlotRef?.current) ro.observe(wheelSlotRef.current);

    let rafId = 0;
    let lastTime = performance.now();
    let smoothedVoice = 0;
    let bulbPhase = 0;
    let camPosY = BASE_CAM_Y;
    let camPosZ = BASE_CAM_Z;
    let camLookY = 0.05;

    function animate(now) {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now * 0.001;

      const rawVoice = hostVoiceLevelRef?.current ?? 0;
      smoothedVoice += (rawVoice - smoothedVoice) * Math.min(1, dt * 16);

      const isGold =
        stateRef.current.godMode ||
        stateRef.current.activeEvent?.type === 'GOD_MODE' ||
        goldFlashTimer > 0;
      const isBlitz = Boolean(stateRef.current.blitzActive);
      const isFever = Boolean(stateRef.current.feverActive);
      const isHype = Boolean(stateRef.current.hypeActive);
      const isReduced = stateRef.current.reducedMotion;

      if (goldFlashTimer > 0) goldFlashTimer = Math.max(0, goldFlashTimer - dt);
      if (sirenTimer > 0) sirenTimer = Math.max(0, sirenTimer - dt);
      if (bankruptTimer > 0) bankruptTimer = Math.max(0, bankruptTimer - dt);
      if (sectorGlowTimer > 0) sectorGlowTimer = Math.max(0, sectorGlowTimer - dt);

      // Show 3D Golden Crown over center medallion in God Mode!
      kingCrownMesh.visible = Boolean(
        stateRef.current.godMode || stateRef.current.activeEvent?.type === 'GOD_MODE'
      );
      if (kingCrownMesh.visible && !isReduced) {
        kingCrownMesh.rotation.y += dt * 1.6;
        kingCrownMesh.position.y = 1.04 + Math.sin(tSec * 3.0) * 0.05;
      }

      // 1. Voice-reactive Medallion (zero glare on avatar) & Muted Volumetric Spotlights
      voiceRing.scale.setScalar(1 + smoothedVoice * 0.14);
      voiceRingMat.emissiveIntensity = 0.28 + smoothedVoice * 0.45;

      if (!isReduced) {
        leftBeam.rotation.z = -0.3 + Math.sin(tSec * 0.42) * 0.095;
        rightBeam.rotation.z = 0.3 - Math.sin(tSec * 0.42) * 0.095;
        leftSpot.position.x = -5.2 + Math.sin(tSec * 0.55) * 1.35;
        rightSpot.position.x = 5.2 - Math.cos(tSec * 0.48) * 1.25;
      }

      if (sirenTimer > 0) {
        const redPhase = Math.floor(sirenTimer * 4) % 2 === 0;
        leftSpot.color.set(redPhase ? '#E11D48' : '#3B82F6');
        rightSpot.color.set(redPhase ? '#3B82F6' : '#E11D48');
        leftSpot.intensity = 14;
        rightSpot.intensity = 14;
        leftBeamMat.color.set(redPhase ? '#E11D48' : '#3B82F6');
        rightBeamMat.color.set(redPhase ? '#3B82F6' : '#E11D48');
        leftBeamMat.opacity = 0.032;
        rightBeamMat.opacity = 0.032;
      } else if (bankruptTimer > 0) {
        leftSpot.color.set('#E11D48');
        rightSpot.color.set('#9F1239');
        leftSpot.intensity = 12 + Math.sin(tSec * 10) * 3;
        rightSpot.intensity = 12 + Math.cos(tSec * 10) * 3;
        leftBeamMat.color.set('#E11D48');
        rightBeamMat.color.set('#9F1239');
        leftBeamMat.opacity = 0.03;
        rightBeamMat.opacity = 0.03;
      } else if (isGold) {
        leftSpot.color.set('#D8B46A');
        rightSpot.color.set('#B68A3E');
        leftSpot.intensity = 10 + smoothedVoice * 8;
        rightSpot.intensity = 10 + smoothedVoice * 8;
        leftBeamMat.color.set('#D8B46A');
        rightBeamMat.color.set('#B68A3E');
        leftBeamMat.opacity = 0.022 + smoothedVoice * 0.018;
        rightBeamMat.opacity = 0.022 + smoothedVoice * 0.018;
      } else if (isFever) {
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 6.5);
        leftSpot.color.set('#F59E0B');
        rightSpot.color.set('#EC4899');
        leftSpot.intensity = 9.5 + pulse * 4 + smoothedVoice * 7;
        rightSpot.intensity = 9.5 + (1 - pulse) * 4 + smoothedVoice * 7;
        leftBeamMat.color.set('#F59E0B');
        rightBeamMat.color.set('#EC4899');
        leftBeamMat.opacity = 0.022 + pulse * 0.015;
        rightBeamMat.opacity = 0.022 + (1 - pulse) * 0.015;
      } else if (isBlitz) {
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 8.5);
        leftSpot.color.set('#E11D48');
        rightSpot.color.set('#D8B46A');
        leftSpot.intensity = 8.5 + pulse * 5 + smoothedVoice * 6;
        rightSpot.intensity = 8.5 + (1 - pulse) * 5 + smoothedVoice * 6;
        leftBeamMat.color.set('#E11D48');
        rightBeamMat.color.set('#D8B46A');
        leftBeamMat.opacity = 0.02 + pulse * 0.015;
        rightBeamMat.opacity = 0.02 + (1 - pulse) * 0.015;
      } else if (isHype) {
        leftSpot.color.set('#10B981');
        rightSpot.color.set('#D8B46A');
        leftSpot.intensity = 8 + smoothedVoice * 7;
        rightSpot.intensity = 8 + smoothedVoice * 7;
        leftBeamMat.color.set('#10B981');
        rightBeamMat.color.set('#D8B46A');
        leftBeamMat.opacity = 0.018 + smoothedVoice * 0.016;
        rightBeamMat.opacity = 0.018 + smoothedVoice * 0.016;
      } else {
        leftSpot.color.set('#D8B46A');
        rightSpot.color.set('#6D28D9');
        leftSpot.intensity = 7.4 + smoothedVoice * 7;
        rightSpot.intensity = 6.8 + smoothedVoice * 7;
        leftBeamMat.color.set('#D8B46A');
        rightBeamMat.color.set('#6D28D9');
        leftBeamMat.opacity = 0.015 + smoothedVoice * 0.015;
        rightBeamMat.opacity = 0.013 + smoothedVoice * 0.015;
      }

      // 2. Dynamic 24 Socketed LED Bulbs Chase + Subtle Winning Sector Pulse
      const chaseSpeed = spinAnim.active
        ? 6 + Math.min(20, spinAnim.currentOmega * 1.45)
        : sectorGlowTimer > 0
          ? 14
          : isFever || isGold
            ? 9
            : 3.1;
      bulbPhase += dt * chaseSpeed;
      for (let i = 0; i < bulbMeshes.length; i++) {
        const wave = Math.sin(bulbPhase - i * 0.65);
        const isWinBulb =
          sectorGlowTimer > 0 &&
          (i === winningSectorIdx * 2 || i === winningSectorIdx * 2 + 1 || i === ((winningSectorIdx * 2 + 2) % 24));
        const active = wave > 0.14 || isGold || isWinBulb;
        bulbMeshes[i].material.emissiveIntensity = isWinBulb ? 1.15 : active ? 0.85 : 0.08;
      }

      if (sectorGlowTimer > 0) {
        sectorHighlightMesh.visible = true;
        const winSec = WHEEL_SECTORS[winningSectorIdx] || WHEEL_SECTORS[0];
        sectorHighlightMat.color.set(winSec.accent);
        sectorHighlightMat.opacity = 0.13 + Math.abs(Math.sin(tSec * 9.5)) * 0.22;
      } else {
        sectorHighlightMesh.visible = false;
      }

      if (!isReduced) {
        emberPoints.rotation.y += dt * (isFever || spinAnim.active ? 0.05 : 0.025);
        const posArr = emberGeo.attributes.position.array;
        const riseRate = isFever || isBlitz ? 0.42 : 0.22;
        for (let i = 1; i < posArr.length; i += 3) {
          posArr[i] += dt * riseRate;
          if (posArr[i] > 6.5) posArr[i] = -6.5;
        }
        emberGeo.attributes.position.needsUpdate = true;
      }

      // 3. Cinematic 4-Phase Wheel Physics (Windup -> Turbo -> 1.8s Suspense Crawl + Rebound -> Impact)
      if (spinAnim.active) {
        spinAnim.elapsed += dt;
        const wT = spinAnim.windupDur;
        let newRz = spinAnim.startRz;
        let done = false;

        if (spinAnim.elapsed < wT) {
          // Phase 1: Pull back ~12 deg (+0.21 rad) over 0.28s, then whip forward to zero
          const t = spinAnim.elapsed;
          if (t < 0.2) {
            const p = t / 0.2;
            newRz = spinAnim.startRz + 0.21 * (0.5 - 0.5 * Math.cos(Math.PI * p));
          } else {
            const p = (t - 0.2) / (wT - 0.2);
            newRz = spinAnim.startRz + 0.21 * (1 - p * p);
          }
        } else {
          // Phase 2 + 3: Turbo deceleration with extended 1.8s crawl + ~1.5 deg final spring rebound
          const spinElapsed = spinAnim.elapsed - wT;
          const spinDur = Math.max(3.6, spinAnim.duration - wT);
          const u = Math.min(1, spinElapsed / spinDur);
          const ease = 1 - Math.pow(1 - u, 3.6);
          const rebound = u > 0.87 && u < 1 ? 0.0265 * Math.sin(((u - 0.87) / 0.13) * Math.PI) * u : 0;
          newRz = spinAnim.startRz + spinAnim.deltaRz * ease - rebound;
          if (u >= 1) {
            newRz = spinAnim.startRz + spinAnim.deltaRz;
            done = true;
          }
        }

        const safeDt = Math.max(0.001, dt);
        const signedOmega = (newRz - spinAnim.prevRz) / safeDt;
        const omega = Math.abs(signedOmega);
        spinAnim.prevRz = newRz;
        spinAnim.currentOmega = omega;
        wheelSpinner.rotation.z = newRz;
        idleBaseRz = newRz;
        idleTime = 0;
        updateSectorDecalOrientations(newRz);

        // Smooth camera dynamic tilt during active spin
        wheelAnchor.rotation.y += (0.04 - wheelAnchor.rotation.y) * Math.min(1, dt * 4);
        wheelAnchor.rotation.x += (-0.48 - wheelAnchor.rotation.x) * Math.min(1, dt * 4);

        const pegIdx = Math.floor((-newRz + 0.015) / sectorStep);
        if (pegIdx !== spinAnim.lastPegIndex) {
          spinAnim.lastPegIndex = pegIdx;
          if (signedOmega <= 0) {
            // Forward CW peg impact: flapper bends right (+angle) proportional to velocity
            pointerAngle = Math.min(0.68, 0.26 + omega * 0.024);
            pointerVelocity = -4.2;
          } else {
            // Reverse CCW windup/rebound peg graze: flapper bends left (-angle)
            pointerAngle = -0.22;
            pointerVelocity = 2.8;
          }
          soundEngine.playTick(omega);
          if (omega > 2.4 && !isReduced) {
            const topWorld = new THREE.Vector3(0, wheelWorldY + wheelRadius * wheelAnchor.scale.y * 0.86, 0.65);
            spawnSparks(topWorld, '#FFE07D', omega > 9 ? 5 : 2);
          }
        }

        if (done) {
          // Phase 4: Impact winning sector highlight + accent burst + camera punch
          spinAnim.active = false;
          spinAnim.currentOmega = 0;
          idleBaseRz = newRz;
          idleTime = 0;
          winningSectorIdx = spinAnim.sectorIndex;
          const winSec = WHEEL_SECTORS[winningSectorIdx] || WHEEL_SECTORS[0];
          sectorHighlightMesh.rotation.z = -winningSectorIdx * sectorStep;
          sectorHighlightMat.color.set(winSec.accent);
          sectorGlowTimer = 2.1;
          cameraShake = 0.22;
          camPunchZ = 0.44;
          const impactOrigin = new THREE.Vector3(0, wheelWorldY, 0.72);
          spawnShockwave(impactOrigin, winSec.accent, 6.8);
          spawnSparks(impactOrigin, winSec.accent, 34);
          stateRef.current.onWheelSpinComplete?.(spinAnim.eventId);
        }
      } else {
        wheelAnchor.rotation.x += (-0.43 - wheelAnchor.rotation.x) * Math.min(1, dt * 4);
        if (!isReduced) {
          idleTime += dt;
          wheelAnchor.rotation.y = 0.09 + Math.sin(tSec * 0.75) * 0.045;
          const swayRz = idleBaseRz + Math.sin(idleTime * 0.85) * 0.042;
          wheelSpinner.rotation.z = swayRz;
          updateSectorDecalOrientations(swayRz);
        } else {
          updateSectorDecalOrientations(wheelSpinner.rotation.z);
        }
      }

      // Spring-damper physics on hinged top flapper needle
      const accel = -155 * pointerAngle - 13.5 * pointerVelocity;
      pointerVelocity += accel * dt;
      pointerAngle += pointerVelocity * dt;
      pointerPivot.rotation.z = pointerAngle;

      // 4. Spring Overshoot 3D Beveled Tile Flip Physics
      for (const tile of tileMeshes) {
        const springF = (tile.targetRotY - tile.currentRotY) * 85 - tile.rotVel * 11;
        tile.rotVel += springF * dt;
        tile.currentRotY += tile.rotVel * dt;
        tile.popZ += (0 - tile.popZ) * Math.min(1, dt * 8);
        tile.group.rotation.y = tile.currentRotY;
        tile.group.position.z = tile.popZ;
      }

      // 5. Spinning 3D Neon Black Box Cube & Inner Core Burst
      if (boxTimer > 0) {
        boxTimer -= dt;
        const progress = 1 - Math.max(0, boxTimer) / 2.6;
        boxCoreCrystal.rotation.y += dt * 4.2;
        boxCoreCrystal.rotation.x += dt * 2.5;
        if (progress < 0.28) {
          const p = progress / 0.28;
          blackBoxGroup.scale.setScalar(0.1 + p * 1.05);
          blackBoxGroup.position.z = 5.5 - p * 3.0;
          blackBoxGroup.rotation.y = p * Math.PI * 2;
        } else if (progress < 0.78) {
          const p = (progress - 0.28) / 0.5;
          blackBoxGroup.position.z = 2.5;
          blackBoxGroup.rotation.y += dt * 1.8;
          const openAmt = Math.min(1, p * 2.2);
          boxLidGroup.rotation.x = -openAmt * 1.48;
          if (!boxBurstDone && p >= 0.14) {
            boxBurstDone = true;
            spawnShockwave(new THREE.Vector3(0, 0.1, 2.5), '#00F5A0', 5.8);
            spawnSparks(new THREE.Vector3(0, 0.2, 2.5), '#FFE07D', 34);
          }
        } else {
          const p = (progress - 0.78) / 0.22;
          blackBoxGroup.scale.setScalar(Math.max(0.001, 1.15 * (1 - p)));
        }
        if (boxTimer <= 0) blackBoxGroup.visible = false;
      }

      // 6. Expanding 3D Shockwave Rings
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        const p = 1 - Math.max(0, sw.life) / sw.maxLife;
        sw.mesh.scale.setScalar(0.35 + p * sw.maxScale);
        sw.mesh.material.opacity = Math.max(0, (1 - p) * 0.9);
        if (sw.life <= 0) {
          scene.remove(sw.mesh);
          sw.mesh.material.dispose();
          shockwaves.splice(i, 1);
        }
      }

      // 7. Sparks & Confetti
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        s.vy -= 5.4 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.rotation.x += dt * 8;
        s.mesh.material.opacity = Math.max(0, s.life / s.maxLife);
        if (s.life <= 0) {
          scene.remove(s.mesh);
          s.mesh.material.dispose();
          sparks.splice(i, 1);
        }
      }

      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.life -= dt;
        c.mesh.position.x += c.vx * dt + Math.sin(tSec * 4 + i) * dt * 0.6;
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += c.rx * dt;
        c.mesh.rotation.y += c.ry * dt;
        if (c.life < 1) c.mesh.material.opacity = Math.max(0, c.life);
        if (c.life <= 0 || c.mesh.position.y < -6) {
          scene.remove(c.mesh);
          c.mesh.material.dispose();
          confetti.splice(i, 1);
        }
      }

      // 8. Dynamic Camera Choreography (~+10% spin zoom-in + Crane Breath + Impact Punch + Shake)
      const camTargetZ = spinAnim.active ? BASE_CAM_Z * 0.895 : BASE_CAM_Z;
      const camTargetY = spinAnim.active
        ? BASE_CAM_Y + (wheelWorldY - BASE_CAM_Y) * 0.36
        : BASE_CAM_Y;
      const lookTargetY = spinAnim.active ? wheelWorldY * 0.40 : 0.0;

      camPosZ += (camTargetZ - camPosZ) * Math.min(1, dt * 4.5);
      camPosY += (camTargetY - camPosY) * Math.min(1, dt * 4.5);
      camLookY += (lookTargetY - camLookY) * Math.min(1, dt * 4.5);
      camPunchZ *= Math.exp(-dt * 7);

      const breathX = !isReduced && !spinAnim.active ? Math.sin(tSec * 0.42) * 0.1 : 0;
      const breathY = !isReduced && !spinAnim.active ? Math.cos(tSec * 0.31) * 0.05 : 0;

      let shakeX = 0;
      let shakeY = 0;
      if (cameraShake > 0.002 && !isReduced) {
        shakeX = (Math.random() - 0.5) * cameraShake;
        shakeY = (Math.random() - 0.5) * cameraShake;
        cameraShake *= Math.exp(-dt * 8);
      }

      camera.position.set(breathX + shakeX, camPosY + breathY + shakeY, camPosZ - camPunchZ);
      camera.lookAt(0, camLookY, 0);

      composer.render();
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(rafLayout);
      ro.disconnect();
      tileCanvasMap.forEach((v) => v.tex.dispose());
      sectorDecals.forEach((d) => {
        d.labelTex.dispose();
        d.iconTex.dispose();
      });
      wheelTex.dispose();
      floorGlowTex.dispose();
      beamAlphaTex.dispose();
      avatarFallbackTex.dispose();
      crownGeo.dispose();
      envRT.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [hostVoiceLevelRef, boardSlotRef, wheelSlotRef]);

  useLayoutEffect(() => {
    apiRef.current?.updateLayout();
    const raf = requestAnimationFrame(() => apiRef.current?.updateLayout());
    const tid = setTimeout(() => apiRef.current?.updateLayout(), 80);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(tid);
    };
  }, [layoutKey]);

  useEffect(() => {
    apiRef.current?.syncBoardState();
  }, [revealedLetters, godMode]);

  useEffect(() => {
    apiRef.current?.updateSpinnerAvatar(spinnerAvatarUrl, spinnerNickname);
  }, [spinnerAvatarUrl, spinnerNickname]);

  useEffect(() => {
    if (activeEvent) {
      apiRef.current?.triggerEventVisuals(activeEvent);
    }
  }, [activeEvent]);

  useEffect(() => {
    if (activeMemeTrigger) {
      apiRef.current?.triggerMemeVisuals(activeMemeTrigger);
    }
  }, [activeMemeTrigger]);

  useEffect(() => {
    if (likeExplosionTs > 0) {
      apiRef.current?.triggerLikeExplosion();
    }
  }, [likeExplosionTs]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 z-0 pointer-events-none select-none"
      aria-hidden="true"
    />
  );
}
