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

function drawWheelCanvas(canvas) {
  const size = 2048;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.478;
  const innerR = size * 0.185;
  const count = WHEEL_SECTORS.length;
  const step = (Math.PI * 2) / count;

  ctx.clearRect(0, 0, size, size);

  WHEEL_SECTORS.forEach((sec, i) => {
    const startPhi = i * step;
    const endPhi = (i + 1) * step;
    const startAngle = startPhi - Math.PI / 2;
    const endAngle = endPhi - Math.PI / 2;
    const midAngle = (startAngle + endAngle) / 2;

    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, '#070914');
    grad.addColorStop(0.22, sec.color);
    grad.addColorStop(0.68, sec.color);
    grad.addColorStop(0.92, '#10162B');
    grad.addColorStop(1, '#05070E');

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Accent outer bevel band & subtle inner metallic arc
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 18, startAngle + 0.012, endAngle - 0.012);
    ctx.strokeStyle = sec.accent;
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 148, startAngle + 0.018, endAngle - 0.018);
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Crisp dark border + gold divider spoke
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#05070e';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#FFB800';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Crisp white sector text with thick black contour + drop shadow BEFORE fillText
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midAngle);
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'right';
    ctx.font = '900 66px "Exo 2", "Unbounded", sans-serif';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;
    ctx.strokeStyle = '#05070e';
    ctx.lineWidth = 11;
    const labelMaxWidth = outerR - innerR - 196;
    ctx.strokeText(sec.shortLabel, outerR - 52, 0, labelMaxWidth);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(sec.shortLabel, outerR - 52, 0, labelMaxWidth);

    // Icon strictly inside inner dedicated track outside center medallion
    ctx.textAlign = 'center';
    ctx.font = '52px sans-serif';
    ctx.fillText(sec.icon, innerR + 82, 2);
    ctx.restore();
  });

  // Outer & inner luxury gold collar lines
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 16;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 6, 0, Math.PI * 2);
  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 12;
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

    ctx.strokeStyle = 'rgba(255, 184, 0, 0.25)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size / 2, 118);
    ctx.lineTo(size - 118, size / 2);
    ctx.lineTo(size / 2, size - 118);
    ctx.lineTo(118, size / 2);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 184, 0, 0.48)';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, size - 36, size - 36);
  } else {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.7);
    if (goldMode) {
      grad.addColorStop(0, '#3D2502');
      grad.addColorStop(1, '#120B02');
    } else {
      grad.addColorStop(0, '#141E3C');
      grad.addColorStop(1, '#060A16');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = goldMode ? '#FFE07D' : '#FFB800';
    ctx.lineWidth = 18;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(36, 36, size - 72, size - 72);

    // Razor-sharp off-white ivory (#E6ECF5 keeps linear luminance < 0.92 bloom threshold!)
    ctx.font = '400 278px "Dela Gothic One", "Unbounded", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#04060E';
    ctx.lineWidth = 22;
    ctx.strokeText(letter || '', size / 2, size / 2 + 6);
    ctx.fillStyle = '#E6ECF5';
    ctx.fillText(letter || '', size / 2, size / 2 + 6);
  }
}

function createFloorGlowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
  grad.addColorStop(0, 'rgba(255, 184, 0, 0.28)');
  grad.addColorStop(0.45, 'rgba(123, 44, 191, 0.14)');
  grad.addColorStop(1, 'rgba(5, 7, 17, 0)');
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

    const BASE_CAM_Y = 0.15;
    const BASE_CAM_Z = 14.2;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050711');
    scene.fog = new THREE.FogExp2('#050711', 0.024);

    const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 80);
    camera.position.set(0, BASE_CAM_Y, BASE_CAM_Z);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    container.appendChild(renderer.domElement);

    // Real Metallic Studio Reflections via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.62;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Surgical Bloom (0.32, 0.30, 0.92): ONLY specular LEDs & crystals bloom, text stays razor-sharp
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || 360, container.clientHeight || 640),
      0.32,
      0.30,
      0.92
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    // Balanced Studio Lighting
    const ambient = new THREE.AmbientLight('#9CB3DE', 0.24);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFF3D6', 0.9);
    keyLight.position.set(3.5, 6.5, 9);
    scene.add(keyLight);

    const leftSpot = new THREE.PointLight('#FFB800', 10, 26, 1.7);
    leftSpot.position.set(-5.2, 4.8, 4.5);
    scene.add(leftSpot);

    const rightSpot = new THREE.PointLight('#7B2CBF', 9, 26, 1.7);
    rightSpot.position.set(5.2, 4.8, 4.5);
    scene.add(rightSpot);

    // 2 Volumetric Scanning Spotlight Cones (NO glaring yellow ring!)
    const beamAlphaTex = createBeamAlphaTexture();
    const beamGeo = new THREE.ConeGeometry(2.8, 16, 28, 1, true);
    const leftBeamMat = new THREE.MeshBasicMaterial({
      color: '#FFB800',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.036,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const leftBeam = new THREE.Mesh(beamGeo, leftBeamMat);
    leftBeam.position.set(-3.4, 2.8, -5.8);
    leftBeam.rotation.z = -0.30;
    scene.add(leftBeam);

    const rightBeamMat = new THREE.MeshBasicMaterial({
      color: '#7B2CBF',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.032,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const rightBeam = new THREE.Mesh(beamGeo, rightBeamMat);
    rightBeam.position.set(3.4, 2.8, -5.8);
    rightBeam.rotation.z = 0.30;
    scene.add(rightBeam);

    // Glossy Obsidian Floor with Subtle Studio Reflection
    const floorGroup = new THREE.Group();
    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        color: '#050710',
        roughness: 0.14,
        metalness: 0.92,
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
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, -5.06, -0.5);
    floorGroup.add(floorGlow);
    scene.add(floorGroup);

    // Delicate Rising Bokeh Gold Particles
    const emberCount = 115;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 11;
      emberPos[i * 3 + 1] = (Math.random() - 0.5) * 13;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 7 - 2;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: '#FFE07D',
      size: 0.055,
      transparent: true,
      opacity: 0.6,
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
      roughness: 0.2,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    });
    const openGoldBevelMat = new THREE.MeshPhysicalMaterial({
      color: '#FFB800',
      emissive: '#FFB800',
      emissiveIntensity: 0.42,
      metalness: 0.94,
      roughness: 0.15,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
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
    wheelTex.anisotropy = 8;

    const wheelRadius = 2.16;

    const wheelFace = new THREE.Mesh(
      new THREE.CircleGeometry(wheelRadius, 72),
      new THREE.MeshStandardMaterial({
        map: wheelTex,
        color: '#FFFFFF',
        roughness: 0.85,
        metalness: 0.0,
        envMapIntensity: 0.08,
        toneMapped: true,
      })
    );
    wheelFace.position.z = 0.36;
    wheelSpinner.add(wheelFace);

    const wheelDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius + 0.09, wheelRadius + 0.27, 0.94, 72),
      new THREE.MeshStandardMaterial({
        color: '#131B33',
        roughness: 0.18,
        metalness: 0.94,
      })
    );
    wheelDrum.rotation.x = Math.PI / 2;
    wheelDrum.position.z = -0.18;
    wheelSpinner.add(wheelDrum);

    const goldRimMat = new THREE.MeshStandardMaterial({
      color: '#FFB800',
      emissive: '#FFB800',
      emissiveIntensity: 0.14,
      roughness: 0.18,
      metalness: 0.96,
    });
    const wheelOuterBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.1, 0.088, 20, 72),
      goldRimMat
    );
    wheelOuterBezel.position.z = 0.31;
    wheelSpinner.add(wheelOuterBezel);

    // Second stepped inner gold lip for richer depth
    const wheelStepBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.015, 0.045, 16, 72),
      goldRimMat
    );
    wheelStepBezel.position.z = 0.37;
    wheelSpinner.add(wheelStepBezel);

    const wheelMidBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.19, 0.045, 14, 72),
      goldRimMat
    );
    wheelMidBezel.position.z = -0.14;
    wheelSpinner.add(wheelMidBezel);

    const wheelBackBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.25, 0.065, 14, 72),
      goldRimMat
    );
    wheelBackBezel.position.z = -0.56;
    wheelSpinner.add(wheelBackBezel);

    // 12 Volumetric Metallic Sector Spoke Dividers
    const spokeLen = wheelRadius - 0.62;
    const spokeGeo = new THREE.BoxGeometry(0.028, spokeLen, 0.032);
    const spokeMidR = 0.60 + spokeLen / 2;
    for (let i = 0; i < WHEEL_SECTORS.length; i++) {
      const phi = (i * Math.PI * 2) / WHEEL_SECTORS.length;
      const spoke = new THREE.Mesh(spokeGeo, goldRimMat);
      spoke.position.set(Math.sin(phi) * spokeMidR, Math.cos(phi) * spokeMidR, 0.375);
      spoke.rotation.z = -phi;
      wheelSpinner.add(spoke);
    }

    // 24 Volumetric Gold LED Bulbs around outer bezel
    const bulbCount = 24;
    const bulbGeo = new THREE.SphereGeometry(0.048, 12, 12);
    const bulbMeshes = [];
    for (let i = 0; i < bulbCount; i++) {
      const phi = (i * Math.PI * 2) / bulbCount;
      const bMat = new THREE.MeshStandardMaterial({
        color: '#FFE07D',
        emissive: '#FFB800',
        emissiveIntensity: 1.75,
        roughness: 0.15,
        metalness: 0.4,
      });
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.set(
        Math.sin(phi) * (wheelRadius + 0.1),
        Math.cos(phi) * (wheelRadius + 0.1),
        0.398
      );
      wheelSpinner.add(bulb);
      bulbMeshes.push(bulb);
    }

    // 24 Metallic Gold Pegs
    const pegCount = 24;
    const pegGeo = new THREE.CylinderGeometry(0.034, 0.044, 0.24, 12);
    const pegMat = new THREE.MeshStandardMaterial({
      color: '#FFE07D',
      emissive: '#FFB800',
      emissiveIntensity: 0.24,
      roughness: 0.14,
      metalness: 0.98,
    });
    for (let i = 0; i < pegCount; i++) {
      const phi = (i * Math.PI * 2) / pegCount;
      const peg = new THREE.Mesh(pegGeo, pegMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(
        Math.sin(phi) * (wheelRadius - 0.02),
        Math.cos(phi) * (wheelRadius - 0.02),
        0.398
      );
      wheelSpinner.add(peg);
    }

    // Enlarged (+25%) Bloom-Proof Center 3D Medallion + Voice-Reactive Ring + King 3D Crown
    const medallionGroup = new THREE.Group();
    medallionGroup.position.z = 0.41;
    wheelAnchor.add(medallionGroup);

    const medallionHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.61, 0.65, 0.18, 48),
      goldRimMat
    );
    medallionHousing.rotation.x = Math.PI / 2;
    medallionGroup.add(medallionHousing);

    const avatarContrastRing = new THREE.Mesh(
      new THREE.RingGeometry(0.525, 0.575, 56),
      new THREE.MeshBasicMaterial({ color: '#04060E', toneMapped: true })
    );
    avatarContrastRing.position.z = 0.102;
    medallionGroup.add(avatarContrastRing);

    const avatarGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.024, 16, 56),
      goldRimMat
    );
    avatarGoldRing.position.z = 0.102;
    medallionGroup.add(avatarGoldRing);

    const avatarFallbackTex = createFallbackAvatarTexture('3D');
    const avatarMat = new THREE.MeshStandardMaterial({
      map: avatarFallbackTex,
      color: '#E6ECF5',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.05,
      toneMapped: true,
    });
    const avatarDisc = new THREE.Mesh(new THREE.CircleGeometry(0.53, 56), avatarMat);
    avatarDisc.position.z = 0.1;
    medallionGroup.add(avatarDisc);

    const voiceRingMat = new THREE.MeshStandardMaterial({
      color: '#FFE07D',
      emissive: '#FFB800',
      emissiveIntensity: 1.25,
      roughness: 0.15,
      metalness: 0.8,
    });
    const voiceRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 16, 56), voiceRingMat);
    voiceRing.position.z = 0.092;
    medallionGroup.add(voiceRing);

    const voiceGlowHaloMat = new THREE.MeshBasicMaterial({
      color: '#FFB800',
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const voiceGlowHalo = new THREE.Mesh(new THREE.RingGeometry(0.63, 0.80, 48), voiceGlowHaloMat);
    voiceGlowHalo.position.z = 0.06;
    medallionGroup.add(voiceGlowHalo);

    // Floating Rotating 3D Golden Crown over center medallion during King of Stream!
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
        color: '#FFE07D',
        emissive: '#FFB800',
        emissiveIntensity: 0.95,
        metalness: 0.98,
        roughness: 0.12,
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
      color: '#FFB800',
      roughness: 0.15,
      metalness: 0.96,
    });
    const pointerMesh = new THREE.Mesh(pointerGeo, pointerGoldMat);
    pointerMesh.position.z = -0.05;
    pointerPivot.add(pointerMesh);

    const pointerRuby = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: '#FF2A54',
        emissive: '#FF2A54',
        emissiveIntensity: 3.2,
        roughness: 0.1,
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

      const safeW = Math.max(1.5, availBoardW * 0.92);
      const safeH = Math.max(0.8, availBoardH * 0.85);
      const gap = 0.085;
      const tileSizeByW = (safeW - gap * (maxCols - 1)) / maxCols;
      const tileSizeByH = twoRows ? (safeH - gap * 1.15) / 2 : safeH;
      const tileSize = Math.max(0.24, Math.min(0.82, tileSizeByW, tileSizeByH));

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
      wheelAnchor.position.set(0, wheelWorldY, 0);

      // Total wheel + top pointer crystal height in local units ~4.95
      const wheelDiameterH = 4.95;
      const wheelDiameterW = wheelRadius * 2 + 0.42;
      const wheelScale = Math.min(
        (wheelSlot.maxH * 0.99) / wheelDiameterH,
        (wheelSlot.maxW * 0.97) / wheelDiameterW
      );
      wheelAnchor.scale.setScalar(Math.max(0.32, wheelScale));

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

    // Explicitly wait for Exo 2 + Dela Gothic One before re-rendering canvas textures!
    if (document.fonts?.load) {
      Promise.all([
        document.fonts.load('900 64px "Exo 2"').catch(() => {}),
        document.fonts.load('400 260px "Dela Gothic One"').catch(() => {}),
        document.fonts.ready,
      ]).then(() => {
        drawWheelCanvas(wheelCanvas);
        wheelTex.needsUpdate = true;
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
      startRz: 0,
      deltaRz: 0,
      elapsed: 0,
      duration: 4.5,
      lastPegIndex: 0,
      currentOmega: 0,
    };

    let pointerAngle = 0;
    let pointerVelocity = 0;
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
      const jitter = (Math.random() - 0.5) * sectorSpan * 0.52;
      const targetLocalAngle = (sectorIndex + 0.5) * sectorSpan + jitter;

      const currentRz = wheelSpinner.rotation.z;
      const currentMod = ((currentRz % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let diff = targetLocalAngle - currentMod;
      if (diff > 0) diff -= Math.PI * 2;
      const extraTurns = (5 + Math.floor(Math.random() * 2)) * Math.PI * 2;

      spinAnim.active = true;
      spinAnim.eventId = event.id;
      spinAnim.startRz = currentRz;
      spinAnim.deltaRz = diff - extraTurns;
      spinAnim.elapsed = 0;
      spinAnim.duration = Math.max(3.6, ((event.durationMs || 5200) - 900) / 1000);
      spinAnim.lastPegIndex = Math.floor((-currentRz / (Math.PI * 2)) * pegCount);
      spinAnim.currentOmega = 14;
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
      const isHype = Boolean(stateRef.current.hypeActive);
      const isReduced = stateRef.current.reducedMotion;

      if (goldFlashTimer > 0) goldFlashTimer = Math.max(0, goldFlashTimer - dt);
      if (sirenTimer > 0) sirenTimer = Math.max(0, sirenTimer - dt);
      if (bankruptTimer > 0) bankruptTimer = Math.max(0, bankruptTimer - dt);

      // Show 3D Golden Crown over center medallion in God Mode!
      kingCrownMesh.visible = Boolean(
        stateRef.current.godMode || stateRef.current.activeEvent?.type === 'GOD_MODE'
      );
      if (kingCrownMesh.visible && !isReduced) {
        kingCrownMesh.rotation.y += dt * 1.6;
        kingCrownMesh.position.y = 1.04 + Math.sin(tSec * 3.0) * 0.05;
      }

      // 1. Voice-reactive Medallion & Volumetric Scanning Spotlights
      voiceRing.scale.setScalar(1 + smoothedVoice * 0.22);
      voiceGlowHalo.scale.setScalar(1 + smoothedVoice * 0.55);
      voiceGlowHaloMat.opacity = 0.1 + smoothedVoice * 0.45;
      voiceRingMat.emissiveIntensity = 1.2 + smoothedVoice * 2.1;

      if (!isReduced) {
        leftBeam.rotation.z = -0.3 + Math.sin(tSec * 0.42) * 0.09;
        rightBeam.rotation.z = 0.3 - Math.sin(tSec * 0.42) * 0.09;
      }

      if (sirenTimer > 0) {
        const redPhase = Math.floor(sirenTimer * 4) % 2 === 0;
        leftSpot.color.set(redPhase ? '#FF2A54' : '#3B82F6');
        rightSpot.color.set(redPhase ? '#3B82F6' : '#FF2A54');
        leftSpot.intensity = 22;
        rightSpot.intensity = 22;
        leftBeamMat.color.set(redPhase ? '#FF2A54' : '#3B82F6');
        rightBeamMat.color.set(redPhase ? '#3B82F6' : '#FF2A54');
        leftBeamMat.opacity = 0.065;
        rightBeamMat.opacity = 0.065;
      } else if (bankruptTimer > 0) {
        leftSpot.color.set('#FF2A54');
        rightSpot.color.set('#DC2626');
        leftSpot.intensity = 18 + Math.sin(tSec * 10) * 4;
        rightSpot.intensity = 18 + Math.cos(tSec * 10) * 4;
        leftBeamMat.color.set('#FF2A54');
        rightBeamMat.color.set('#DC2626');
        leftBeamMat.opacity = 0.06;
        rightBeamMat.opacity = 0.06;
      } else if (isGold) {
        leftSpot.color.set('#FFB800');
        rightSpot.color.set('#FFE07D');
        leftSpot.intensity = 15 + smoothedVoice * 16;
        rightSpot.intensity = 15 + smoothedVoice * 16;
        leftBeamMat.color.set('#FFB800');
        rightBeamMat.color.set('#FFE07D');
        leftBeamMat.opacity = 0.048 + smoothedVoice * 0.04;
        rightBeamMat.opacity = 0.048 + smoothedVoice * 0.04;
      } else if (isBlitz) {
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 8.5);
        leftSpot.color.set('#FF2A54');
        rightSpot.color.set('#FFB800');
        leftSpot.intensity = 12 + pulse * 8 + smoothedVoice * 10;
        rightSpot.intensity = 12 + (1 - pulse) * 8 + smoothedVoice * 10;
        leftBeamMat.color.set('#FF2A54');
        rightBeamMat.color.set('#FFB800');
        leftBeamMat.opacity = 0.04 + pulse * 0.03;
        rightBeamMat.opacity = 0.04 + (1 - pulse) * 0.03;
      } else if (isHype) {
        leftSpot.color.set('#00F5A0');
        rightSpot.color.set('#FFB800');
        leftSpot.intensity = 11.5 + smoothedVoice * 14;
        rightSpot.intensity = 11.5 + smoothedVoice * 14;
        leftBeamMat.color.set('#00F5A0');
        rightBeamMat.color.set('#FFB800');
        leftBeamMat.opacity = 0.038 + smoothedVoice * 0.04;
        rightBeamMat.opacity = 0.038 + smoothedVoice * 0.04;
      } else {
        leftSpot.color.set('#FFB800');
        rightSpot.color.set('#7B2CBF');
        leftSpot.intensity = 9.5 + smoothedVoice * 14;
        rightSpot.intensity = 8.5 + smoothedVoice * 14;
        leftBeamMat.color.set('#FFB800');
        rightBeamMat.color.set('#7B2CBF');
        leftBeamMat.opacity = 0.032 + smoothedVoice * 0.035;
        rightBeamMat.opacity = 0.028 + smoothedVoice * 0.035;
      }

      // 2. Dynamic 24 Gold LED Bulbs Marquee Chase
      const chaseSpeed = spinAnim.active
        ? 4 + spinAnim.currentOmega * 1.2
        : isGold
          ? 10
          : 2.8;
      bulbPhase += dt * chaseSpeed;
      for (let i = 0; i < bulbMeshes.length; i++) {
        const wave = Math.sin(bulbPhase - i * 0.65);
        const active = wave > 0.15 || isGold;
        bulbMeshes[i].material.emissiveIntensity = active ? 2.15 : 0.25;
      }

      if (!isReduced) {
        emberPoints.rotation.y += dt * 0.025;
        const posArr = emberGeo.attributes.position.array;
        for (let i = 1; i < posArr.length; i += 3) {
          posArr[i] += dt * 0.22;
          if (posArr[i] > 6.5) posArr[i] = -6.5;
        }
        emberGeo.attributes.position.needsUpdate = true;
      }

      // 3. Wheel Spin Physics, Sparks & Pointer Clicks
      if (spinAnim.active) {
        spinAnim.elapsed += dt;
        const tNorm = Math.min(1, spinAnim.elapsed / spinAnim.duration);
        const power = 3.2;
        const eased = 1 - Math.pow(1 - tNorm, power);
        const newRz = spinAnim.startRz + spinAnim.deltaRz * eased;
        const omega = Math.abs(
          (spinAnim.deltaRz * power * Math.pow(1 - tNorm, power - 1)) / spinAnim.duration
        );
        spinAnim.currentOmega = omega;
        wheelSpinner.rotation.z = newRz;
        wheelAnchor.rotation.y = 0.09;

        const pegIdx = Math.floor((-newRz / (Math.PI * 2)) * pegCount);
        if (pegIdx !== spinAnim.lastPegIndex) {
          spinAnim.lastPegIndex = pegIdx;
          pointerAngle = Math.min(0.68, 0.25 + omega * 0.025);
          pointerVelocity = -4.6;
          soundEngine.playTick(omega);
          if (omega > 2.2) {
            const topWorld = new THREE.Vector3(0, wheelWorldY + wheelRadius * wheelAnchor.scale.y * 0.85, 0.65);
            spawnSparks(topWorld, '#FFE07D', omega > 8 ? 5 : 2);
          }
        }

        if (tNorm >= 1) {
          spinAnim.active = false;
          spinAnim.currentOmega = 0;
          cameraShake = 0.14;
          stateRef.current.onWheelSpinComplete?.(spinAnim.eventId);
        }
      } else if (!isReduced) {
        wheelAnchor.rotation.y = 0.09 + Math.sin(tSec * 0.75) * 0.045;
      }

      const accel = -145 * pointerAngle - 14 * pointerVelocity;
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

      // 8. Dynamic Camera Choreography (Spin Push-In + Crane Breath + Impact Punch + Shake)
      const camTargetZ = spinAnim.active ? BASE_CAM_Z - 1.35 : BASE_CAM_Z;
      const camTargetY = spinAnim.active
        ? BASE_CAM_Y + (wheelWorldY - BASE_CAM_Y) * 0.34
        : BASE_CAM_Y;
      const lookTargetY = spinAnim.active ? wheelWorldY * 0.38 : 0.04;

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
