import { useEffect, useRef } from 'react';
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

function drawWheelCanvas(canvas) {
  const size = 2048;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.475;
  const innerR = size * 0.165;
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
    grad.addColorStop(0, '#070913');
    grad.addColorStop(0.28, sec.color);
    grad.addColorStop(0.88, sec.color);
    grad.addColorStop(1, '#080A14');

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Accent outer bevel band
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 18, startAngle + 0.012, endAngle - 0.012);
    ctx.strokeStyle = sec.accent;
    ctx.lineWidth = 14;
    ctx.stroke();

    // Crisp gold divider spoke
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#FFB800';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Crisp high-contrast radial typography (Russo One + dark stroke outline, keep ivory < 0.85 luminance)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midAngle);
    ctx.textBaseline = 'middle';

    // Label strictly in outer band with generous padding & dark outline stroke
    ctx.textAlign = 'right';
    ctx.font = '68px "Russo One", "Montserrat", sans-serif';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#05070F';
    ctx.lineWidth = 15;
    const labelMaxWidth = outerR - innerR - 205;
    ctx.strokeText(sec.shortLabel, outerR - 54, 0, labelMaxWidth);
    ctx.fillStyle = sec.textColor || '#E8EFFA';
    ctx.fillText(sec.shortLabel, outerR - 54, 0, labelMaxWidth);

    // Icon strictly in inner dedicated track (zero overlap with text!)
    ctx.textAlign = 'center';
    ctx.font = '54px sans-serif';
    ctx.fillText(sec.icon, innerR + 96, 2);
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
    grad.addColorStop(0, '#0F152A');
    grad.addColorStop(0.5, '#090D1C');
    grad.addColorStop(1, '#050710');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle geometric diamond emblem in closed obsidian face
    ctx.strokeStyle = 'rgba(255, 184, 0, 0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size / 2, 118);
    ctx.lineTo(size - 118, size / 2);
    ctx.lineTo(size / 2, size - 118);
    ctx.lineTo(118, size / 2);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 184, 0, 0.45)';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, size - 36, size - 36);
  } else {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.7);
    if (goldMode) {
      grad.addColorStop(0, '#3D2502');
      grad.addColorStop(1, '#120B02');
    } else {
      grad.addColorStop(0, '#121B36');
      grad.addColorStop(1, '#060A16');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Gold border framing dark plate
    ctx.strokeStyle = goldMode ? '#FFE07D' : '#FFB800';
    ctx.lineWidth = 18;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    // Subtle inner dark bevel shadow behind letter
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(36, 36, size - 72, size - 72);

    // Razor-sharp off-white ivory (#E6ECF5 keeps linear RGB < 0.85 bloom threshold!)
    ctx.font = '280px "Dela Gothic One", "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#04060E';
    ctx.lineWidth = 20;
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
  grad.addColorStop(0, 'rgba(255, 184, 0, 0.34)');
  grad.addColorStop(0.45, 'rgba(123, 44, 191, 0.14)');
  grad.addColorStop(1, 'rgba(5, 7, 15, 0)');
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
  gradY.addColorStop(0, 'rgba(255,255,255,0.45)');
  gradY.addColorStop(0.55, 'rgba(255,255,255,0.14)');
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
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, '#1B233D');
  grad.addColorStop(1, '#05070F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFE07D';
  ctx.font = '84px "Russo One", sans-serif';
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#05070F');
    scene.fog = new THREE.FogExp2('#05070F', 0.028);

    const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 80);
    camera.position.set(0, 0.15, 14);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    container.appendChild(renderer.domElement);

    // Real Metallic Studio Reflections via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.56;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // High-threshold Bloom so ONLY LED bulbs, sparks, and neon gold contours glow (zero text blur!)
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || 360, container.clientHeight || 640),
      0.36,
      0.35,
      0.90
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    // Luxury Studio Lighting (balanced so sectors & ivory text remain deep and crisp)
    const ambient = new THREE.AmbientLight('#9CB3DE', 0.22);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFF3D6', 0.85);
    keyLight.position.set(3.5, 6.5, 9);
    scene.add(keyLight);

    const leftSpot = new THREE.PointLight('#FFB800', 10, 26, 1.75);
    leftSpot.position.set(-5.2, 4.8, 4.5);
    scene.add(leftSpot);

    const rightSpot = new THREE.PointLight('#7B2CBF', 9, 26, 1.75);
    rightSpot.position.set(5.2, 4.8, 4.5);
    scene.add(rightSpot);

    // Subtle volumetric cone beams in background
    const beamAlphaTex = createBeamAlphaTexture();
    const beamGeo = new THREE.ConeGeometry(2.6, 15, 28, 1, true);
    const leftBeamMat = new THREE.MeshBasicMaterial({
      color: '#FFB800',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.028,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const leftBeam = new THREE.Mesh(beamGeo, leftBeamMat);
    leftBeam.position.set(-3.4, 2.6, -6.2);
    leftBeam.rotation.z = -0.32;
    scene.add(leftBeam);

    const rightBeamMat = new THREE.MeshBasicMaterial({
      color: '#7B2CBF',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.024,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const rightBeam = new THREE.Mesh(beamGeo, rightBeamMat);
    rightBeam.position.set(3.4, 2.6, -6.2);
    rightBeam.rotation.z = 0.32;
    scene.add(rightBeam);

    // Deep Recessed Illuminated Studio Arch behind the wheel
    const archGroup = new THREE.Group();
    archGroup.position.set(0, -0.85, -4.4);
    const archOuter = new THREE.Mesh(
      new THREE.TorusGeometry(3.85, 0.08, 16, 84),
      new THREE.MeshStandardMaterial({
        color: '#171E36',
        metalness: 0.92,
        roughness: 0.22,
      })
    );
    archGroup.add(archOuter);

    const archNeonMat = new THREE.MeshStandardMaterial({
      color: '#FFB800',
      emissive: '#FFB800',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.8,
    });
    const archNeon = new THREE.Mesh(new THREE.TorusGeometry(3.76, 0.012, 10, 84), archNeonMat);
    archNeon.position.z = 0.06;
    archGroup.add(archNeon);
    scene.add(archGroup);

    // Glossy Dark Studio Floor with Gold Radial Reflection (no cheap grid!)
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
    floorPlane.position.y = -4.95;
    floorGroup.add(floorPlane);

    const floorGlowTex = createFloorGlowTexture();
    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({
        map: floorGlowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, -4.92, -0.5);
    floorGroup.add(floorGlow);
    scene.add(floorGroup);

    // Slow rising Golden Ember Particles in studio air
    const emberCount = 110;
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
      size: 0.052,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    scene.add(emberPoints);

    // =========================================================
    // 3D WORD BOARD GROUP (Zone 19% - 44%, anchored around yPct = 0.372)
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

    const closedBevelMat = new THREE.MeshStandardMaterial({
      color: '#1A233D',
      metalness: 0.9,
      roughness: 0.2,
    });
    const openGoldBevelMat = new THREE.MeshStandardMaterial({
      color: '#FFB800',
      emissive: '#FFB800',
      emissiveIntensity: 0.55,
      metalness: 0.94,
      roughness: 0.16,
    });

    const sparks = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.065, 0);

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
        const speed = 1.8 + Math.random() * 3.6;
        scene.add(m);
        sparks.push({
          mesh: m,
          vx: Math.cos(theta) * speed,
          vy: Math.sin(theta) * speed + 1.4,
          vz: (Math.random() - 0.5) * 2.8,
          life: 0.78 + Math.random() * 0.35,
          maxLife: 1.05,
        });
      }
    }

    const confetti = [];
    const confettiGeo = new THREE.PlaneGeometry(0.15, 0.085);
    function spawnConfetti(count = 175) {
      if (stateRef.current.reducedMotion) return;
      const palette = ['#FFB800', '#FFE07D', '#00F5A0', '#7B2CBF', '#FF2A54'];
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
    // 3D WHEEL OF CHAOS (Zone 44% - 71%, ~25° tilt, 3/4 depth, 24 LED bulbs, gold PBR bezel)
    // =========================================================
    const wheelAnchor = new THREE.Group();
    wheelAnchor.rotation.x = -0.44; // ~25 deg perspective tilt showing thick 3D cylinder
    wheelAnchor.rotation.y = 0.11;
    scene.add(wheelAnchor);

    const wheelSpinner = new THREE.Group();
    wheelAnchor.add(wheelSpinner);

    const wheelCanvas = document.createElement('canvas');
    drawWheelCanvas(wheelCanvas);
    const wheelTex = new THREE.CanvasTexture(wheelCanvas);
    wheelTex.colorSpace = THREE.SRGBColorSpace;
    wheelTex.anisotropy = 8;

    const wheelRadius = 2.08;

    // Wheel front disc (separated safely ahead of wheelDrum to prevent z-fighting, low glare for sharp sector contrast)
    const wheelFace = new THREE.Mesh(
      new THREE.CircleGeometry(wheelRadius, 72),
      new THREE.MeshStandardMaterial({
        map: wheelTex,
        color: '#FFFFFF',
        roughness: 0.82,
        metalness: 0.0,
        envMapIntensity: 0.1,
      })
    );
    wheelFace.position.z = 0.36;
    wheelSpinner.add(wheelFace);

    // Thick Volumetric Stepped Titanium/Obsidian Drum Body
    const wheelDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius + 0.08, wheelRadius + 0.24, 0.86, 72),
      new THREE.MeshStandardMaterial({
        color: '#161F38',
        roughness: 0.2,
        metalness: 0.92,
      })
    );
    wheelDrum.rotation.x = Math.PI / 2;
    wheelDrum.position.z = -0.16;
    wheelSpinner.add(wheelDrum);

    // Sculpted Gold Metallic Outer Bezel + Mid-Drum Rib + Back Bezel
    const goldRimMat = new THREE.MeshStandardMaterial({
      color: '#FFB800',
      emissive: '#FFB800',
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.96,
    });
    const wheelOuterBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.09, 0.088, 20, 72),
      goldRimMat
    );
    wheelOuterBezel.position.z = 0.31;
    wheelSpinner.add(wheelOuterBezel);

    const wheelMidBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.17, 0.042, 14, 72),
      goldRimMat
    );
    wheelMidBezel.position.z = -0.12;
    wheelSpinner.add(wheelMidBezel);

    const wheelBackBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.23, 0.06, 14, 72),
      goldRimMat
    );
    wheelBackBezel.position.z = -0.52;
    wheelSpinner.add(wheelBackBezel);

    // 24 Volumetric Gold LED Bulbs around outer bezel (chase dynamically!)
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
        Math.sin(phi) * (wheelRadius + 0.09),
        Math.cos(phi) * (wheelRadius + 0.09),
        0.395
      );
      wheelSpinner.add(bulb);
      bulbMeshes.push(bulb);
    }

    // 24 Sculpted Metallic Gold Pegs on sector boundaries/midpoints
    const pegCount = 24;
    const pegGeo = new THREE.CylinderGeometry(0.032, 0.042, 0.22, 12);
    const pegMat = new THREE.MeshStandardMaterial({
      color: '#FFE07D',
      emissive: '#FFB800',
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.98,
    });
    for (let i = 0; i < pegCount; i++) {
      const phi = (i * Math.PI * 2) / pegCount;
      const peg = new THREE.Mesh(pegGeo, pegMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(
        Math.sin(phi) * (wheelRadius - 0.03),
        Math.cos(phi) * (wheelRadius - 0.03),
        0.39
      );
      wheelSpinner.add(peg);
    }

    // Massive Center 3D Medallion (Gold Housing + Glossy Glass + Voice-Reactive Ring)
    const medallionGroup = new THREE.Group();
    medallionGroup.position.z = 0.4;
    wheelAnchor.add(medallionGroup);

    const medallionHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.54, 0.18, 48),
      goldRimMat
    );
    medallionHousing.rotation.x = Math.PI / 2;
    medallionGroup.add(medallionHousing);

    const avatarFallbackTex = createFallbackAvatarTexture('3D');
    const avatarMat = new THREE.MeshBasicMaterial({ map: avatarFallbackTex, color: '#D8DFEA' });
    const avatarDisc = new THREE.Mesh(new THREE.CircleGeometry(0.41, 48), avatarMat);
    avatarDisc.position.z = 0.098;
    medallionGroup.add(avatarDisc);

    // Subtle specular glass cover over player avatar (never obscures portrait)
    const glassCover = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 48),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.04,
        roughness: 0.12,
        metalness: 0.05,
        clearcoat: 0.8,
        clearcoatRoughness: 0.1,
        envMapIntensity: 0.25,
      })
    );
    glassCover.position.z = 0.106;
    medallionGroup.add(glassCover);

    // Voice-reactive HDR Gold Ring around medallion
    const voiceRingMat = new THREE.MeshStandardMaterial({
      color: '#FFE07D',
      emissive: '#FFB800',
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.8,
    });
    const voiceRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.032, 16, 56), voiceRingMat);
    voiceRing.position.z = 0.092;
    medallionGroup.add(voiceRing);

    const voiceGlowHaloMat = new THREE.MeshBasicMaterial({
      color: '#FFB800',
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const voiceGlowHalo = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 48), voiceGlowHaloMat);
    voiceGlowHalo.position.z = 0.06;
    medallionGroup.add(voiceGlowHalo);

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

    // Ruby crystal core inside pointer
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
    // 3D BLACK BOX EVENT OBJECT (Luxury Gold-Trimmed Obsidian Chest)
    // =========================================================
    const blackBoxGroup = new THREE.Group();
    blackBoxGroup.visible = false;
    scene.add(blackBoxGroup);

    const boxBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 1.05, 1.38),
      new THREE.MeshStandardMaterial({
        color: '#0B1020',
        roughness: 0.18,
        metalness: 0.92,
      })
    );
    blackBoxGroup.add(boxBody);

    const boxWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.42, 1.08, 1.42)),
      new THREE.LineBasicMaterial({ color: '#FFB800' })
    );
    blackBoxGroup.add(boxWire);

    const boxLidGroup = new THREE.Group();
    boxLidGroup.position.set(0, 0.54, -0.69);
    const boxLid = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 0.22, 1.46),
      new THREE.MeshStandardMaterial({
        color: '#FFB800',
        emissive: '#FFB800',
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.95,
      })
    );
    boxLid.position.set(0, 0.08, 0.69);
    boxLidGroup.add(boxLid);
    blackBoxGroup.add(boxLidGroup);

    // Sniper violet shockwave ring
    const sniperRingMat = new THREE.MeshBasicMaterial({
      color: '#C084FC',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const sniperRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.72, 48), sniperRingMat);
    sniperRing.visible = false;
    scene.add(sniperRing);

    // =========================================================
    // LAYOUT & FRUSTUM PROJECTION MATH
    // =========================================================
    let viewWidth = 6;
    let viewHeight = 10.6;
    let boardWorldY = 1.4;
    let wheelWorldY = -1.0;

    function updateLayout() {
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);

      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      viewHeight = 2 * camera.position.z * Math.tan(fovRad / 2);
      viewWidth = viewHeight * camera.aspect;

      // Board strictly inside 19%-44% (centered ~37.6% below clue card)
      boardWorldY = (0.5 - 0.376) * viewHeight + 0.15;
      // Wheel strictly inside 44%-71% (centered ~57.8%)
      wheelWorldY = (0.5 - 0.578) * viewHeight + 0.15;

      boardGroup.position.set(0, boardWorldY, 0);
      wheelAnchor.position.set(0, wheelWorldY, 0);
      archGroup.position.set(0, wheelWorldY + 0.1, -3.4);

      const maxWheelH = viewHeight * 0.28;
      const maxWheelW = viewWidth * 0.90;
      const wheelDiameter = wheelRadius * 2 + 0.42;
      const wheelScale = Math.min(maxWheelH / wheelDiameter, maxWheelW / wheelDiameter);
      wheelAnchor.scale.setScalar(wheelScale);

      rebuildBoardGeometry();
    }

    let lastWordSig = '';
    function rebuildBoardGeometry() {
      const letters = stateRef.current.revealedLetters || [];
      const len = letters.length;
      if (!len) return;

      const sig = `${len}|${viewWidth.toFixed(2)}`;
      if (sig === lastWordSig && tileMeshes.length === len) return;
      lastWordSig = sig;

      while (boardGroup.children.length > 0) {
        const child = boardGroup.children[0];
        boardGroup.remove(child);
      }
      tileMeshes.length = 0;

      const twoRows = len > 8;
      const row1Count = twoRows ? Math.ceil(len / 2) : len;
      const row2Count = twoRows ? len - row1Count : 0;
      const maxCols = Math.max(row1Count, row2Count);

      const availW = viewWidth * 0.91;
      const availH = viewHeight * (twoRows ? 0.134 : 0.098);
      const gap = 0.085;
      const tileSizeByW = (availW - gap * (maxCols - 1)) / maxCols;
      const tileSizeByH = twoRows ? (availH - gap) / 2 : availH;
      const tileSize = Math.min(0.82, tileSizeByW, tileSizeByH);

      // Massive 3D beveled metallic housing + crisp front/back letter plates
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
            ? -(tileSize * 0.5 + gap * 0.72)
            : tileSize * 0.5 + gap * 0.72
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
          popZ: 0,
        });
      }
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
          tile.popZ = 0;
          tile.group.rotation.y = 0;
          tile.frameMesh.material = closedBevelMat;
          tile.frontPlate.material.map = getCachedTileTexture('', false, isGold);
          tile.frontPlate.material.needsUpdate = true;
        } else if (shouldOpen && (!tile.revealed || tile.letter !== ch)) {
          tile.revealed = true;
          tile.letter = ch;
          tile.targetRotY = Math.PI;
          tile.popZ = 0.52;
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

    // Re-draw canvas textures once Google Fonts ('Unbounded') finishes loading!
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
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
      duration: 4.8,
      lastPegIndex: 0,
      currentOmega: 0,
    };

    let pointerAngle = 0;
    let pointerVelocity = 0;
    let cameraShake = 0;
    let boxTimer = 0;
    let sniperTimer = 0;
    let sirenTimer = 0;
    let goldFlashTimer = 0;
    let handledEventId = null;
    let handledMemeTs = 0;

    function startWheelSpin(event) {
      const sectorIndex = Math.max(0, Math.min(11, event.payload?.sectorIndex ?? 0));
      const sectorSpan = (Math.PI * 2) / WHEEL_SECTORS.length;
      const jitter = (Math.random() - 0.5) * sectorSpan * 0.54;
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
      if (!event || event.id === handledEventId) return;
      handledEventId = event.id;

      if (event.type === 'SPIN') {
        startWheelSpin(event);
      } else if (event.type === 'BLACK_BOX') {
        boxTimer = 2.6;
        blackBoxGroup.visible = true;
        blackBoxGroup.position.set(0, 0, 5.5);
        blackBoxGroup.scale.setScalar(0.1);
        boxLidGroup.rotation.x = 0;
        cameraShake = 0.22;
        soundEngine.playBoxOpen();
      } else if (event.type === 'SNIPER') {
        sniperTimer = 1.4;
        sniperRing.visible = true;
        sniperRing.position.set(0, boardWorldY, 0.6);
        sniperRing.scale.setScalar(0.4);
        sniperRingMat.opacity = 1;
        cameraShake = 0.26;
        spawnSparks(new THREE.Vector3(0, boardWorldY, 0.4), '#C084FC', 32);
        soundEngine.playAirhorn();
      } else if (event.type === 'GOD_MODE') {
        cameraShake = 0.34;
        goldFlashTimer = 3.0;
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.6), '#FFE07D', 42);
        soundEngine.playGodMode();
      } else if (event.type === 'ROUND_WIN') {
        cameraShake = 0.24;
        goldFlashTimer = 2.5;
        spawnConfetti(180);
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
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.5), '#FFE07D', 24);
      } else if (eff === 'boom') {
        cameraShake = 0.26;
        spawnSparks(new THREE.Vector3(0, 0, 1.5), '#FF2A54', 20);
      }
    }

    function triggerLikeExplosion() {
      cameraShake = 0.22;
      goldFlashTimer = 1.6;
      spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 26);
      spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 14);
    }

    apiRef.current = {
      syncBoardState,
      updateSpinnerAvatar,
      triggerEventVisuals,
      triggerMemeVisuals,
      triggerLikeExplosion,
    };

    updateLayout();
    const ro = new ResizeObserver(() => updateLayout());
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let smoothedVoice = 0;
    let bulbPhase = 0;

    function animate(now) {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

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

      // 1. Voice-reactive Gold Medallion & Luxury Studio Lighting
      voiceRing.scale.setScalar(1 + smoothedVoice * 0.22);
      voiceGlowHalo.scale.setScalar(1 + smoothedVoice * 0.55);
      voiceGlowHaloMat.opacity = 0.1 + smoothedVoice * 0.45;
      voiceRingMat.emissiveIntensity = 1.2 + smoothedVoice * 2.1;

      if (sirenTimer > 0) {
        // Safe 2Hz red/blue police strobe (WCAG < 3Hz)
        const redPhase = Math.floor(sirenTimer * 4) % 2 === 0;
        leftSpot.color.set(redPhase ? '#FF2A54' : '#3B82F6');
        rightSpot.color.set(redPhase ? '#3B82F6' : '#FF2A54');
        leftSpot.intensity = 22;
        rightSpot.intensity = 22;
        leftBeamMat.color.set(redPhase ? '#FF2A54' : '#3B82F6');
        rightBeamMat.color.set(redPhase ? '#3B82F6' : '#FF2A54');
        leftBeamMat.opacity = 0.06;
        rightBeamMat.opacity = 0.06;
      } else if (isGold) {
        leftSpot.color.set('#FFB800');
        rightSpot.color.set('#FFE07D');
        leftSpot.intensity = 15 + smoothedVoice * 16;
        rightSpot.intensity = 15 + smoothedVoice * 16;
        leftBeamMat.color.set('#FFB800');
        rightBeamMat.color.set('#FFE07D');
        leftBeamMat.opacity = 0.04 + smoothedVoice * 0.045;
        rightBeamMat.opacity = 0.04 + smoothedVoice * 0.045;
        archNeonMat.emissive.set('#FFE07D');
        archNeonMat.emissiveIntensity = 1.05;
      } else if (isBlitz) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0085);
        leftSpot.color.set('#FF2A54');
        rightSpot.color.set('#FFB800');
        leftSpot.intensity = 12 + pulse * 8 + smoothedVoice * 10;
        rightSpot.intensity = 12 + (1 - pulse) * 8 + smoothedVoice * 10;
        leftBeamMat.color.set('#FF2A54');
        rightBeamMat.color.set('#FFB800');
        leftBeamMat.opacity = 0.036 + pulse * 0.03;
        rightBeamMat.opacity = 0.036 + (1 - pulse) * 0.03;
        archNeonMat.emissive.set('#FF2A54');
        archNeonMat.emissiveIntensity = 0.65 + pulse * 0.4;
      } else if (isHype) {
        leftSpot.color.set('#FF7A00');
        rightSpot.color.set('#00F5A0');
        leftSpot.intensity = 11.5 + smoothedVoice * 14;
        rightSpot.intensity = 11 + smoothedVoice * 14;
        leftBeamMat.color.set('#FF7A00');
        rightBeamMat.color.set('#00F5A0');
        leftBeamMat.opacity = 0.034 + smoothedVoice * 0.04;
        rightBeamMat.opacity = 0.034 + smoothedVoice * 0.04;
        archNeonMat.emissive.set('#00F5A0');
        archNeonMat.emissiveIntensity = 0.55 + smoothedVoice * 0.55;
      } else {
        leftSpot.color.set('#FFB800');
        rightSpot.color.set('#7B2CBF');
        leftSpot.intensity = 9.5 + smoothedVoice * 14;
        rightSpot.intensity = 8.5 + smoothedVoice * 14;
        leftBeamMat.color.set('#FFB800');
        rightBeamMat.color.set('#7B2CBF');
        leftBeamMat.opacity = 0.025 + smoothedVoice * 0.035;
        rightBeamMat.opacity = 0.022 + smoothedVoice * 0.035;
        archNeonMat.emissive.set('#FFB800');
        archNeonMat.emissiveIntensity = 0.42 + smoothedVoice * 0.55;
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

      // 3. Wheel Spin Physics & Top Pointer Flapper Clicks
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
        wheelAnchor.rotation.y = 0.11;

        const pegIdx = Math.floor((-newRz / (Math.PI * 2)) * pegCount);
        if (pegIdx !== spinAnim.lastPegIndex) {
          spinAnim.lastPegIndex = pegIdx;
          pointerAngle = Math.min(0.68, 0.25 + omega * 0.025);
          pointerVelocity = -4.6;
          soundEngine.playTick(omega);
        }

        if (tNorm >= 1) {
          spinAnim.active = false;
          spinAnim.currentOmega = 0;
          cameraShake = 0.14;
          stateRef.current.onWheelSpinComplete?.(spinAnim.eventId);
        }
      } else if (!isReduced) {
        wheelAnchor.rotation.y = 0.11 + Math.sin(now * 0.00075) * 0.045;
      }

      // Spring physics for top pointer
      const accel = -145 * pointerAngle - 14 * pointerVelocity;
      pointerVelocity += accel * dt;
      pointerAngle += pointerVelocity * dt;
      pointerPivot.rotation.z = pointerAngle;

      // 4. 3D Beveled Tile Flip Animations
      for (const tile of tileMeshes) {
        tile.currentRotY += (tile.targetRotY - tile.currentRotY) * Math.min(1, dt * 10);
        tile.popZ += (0 - tile.popZ) * Math.min(1, dt * 8);
        tile.group.rotation.y = tile.currentRotY;
        tile.group.position.z = tile.popZ;
      }

      // 5. 3D Black Box Animation
      if (boxTimer > 0) {
        boxTimer -= dt;
        const progress = 1 - Math.max(0, boxTimer) / 2.6;
        if (progress < 0.28) {
          const p = progress / 0.28;
          blackBoxGroup.scale.setScalar(0.1 + p * 1.05);
          blackBoxGroup.position.z = 5.5 - p * 3.0;
          blackBoxGroup.rotation.y = p * Math.PI * 2;
        } else if (progress < 0.78) {
          const p = (progress - 0.28) / 0.5;
          blackBoxGroup.position.z = 2.5;
          blackBoxGroup.rotation.y += dt * 1.5;
          const openAmt = Math.min(1, p * 2.2);
          boxLidGroup.rotation.x = -openAmt * 1.45;
          if (Math.abs(p - 0.15) < 0.03) {
            spawnSparks(new THREE.Vector3(0, 0.2, 2.5), '#FFE07D', 30);
          }
        } else {
          const p = (progress - 0.78) / 0.22;
          blackBoxGroup.scale.setScalar(Math.max(0.001, 1.15 * (1 - p)));
        }
        if (boxTimer <= 0) blackBoxGroup.visible = false;
      }

      // 6. Sniper Shockwave Ring
      if (sniperTimer > 0) {
        sniperTimer -= dt;
        const p = 1 - Math.max(0, sniperTimer) / 1.4;
        sniperRing.scale.setScalar(0.4 + p * 8.5);
        sniperRingMat.opacity = Math.max(0, 1 - p);
        if (sniperTimer <= 0) sniperRing.visible = false;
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
        c.mesh.position.x += c.vx * dt + Math.sin(now * 0.004 + i) * dt * 0.6;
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

      // 8. Camera Shake
      if (cameraShake > 0.002 && !isReduced) {
        camera.position.x = (Math.random() - 0.5) * cameraShake;
        camera.position.y = 0.15 + (Math.random() - 0.5) * cameraShake;
        cameraShake *= Math.exp(-dt * 8);
      } else {
        camera.position.x = 0;
        camera.position.y = 0.15;
      }

      composer.render();
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      tileCanvasMap.forEach((v) => v.tex.dispose());
      wheelTex.dispose();
      floorGlowTex.dispose();
      beamAlphaTex.dispose();
      avatarFallbackTex.dispose();
      envRT.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [hostVoiceLevelRef]);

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
