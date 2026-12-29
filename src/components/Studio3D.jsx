import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { WHEEL_SECTORS } from '../data/gameConstants.js';
import { soundEngine } from '../audio/soundEngine.js';

function createRoundedRectShape(w, h, r) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  shape.moveTo(-hw + rad, -hh);
  shape.lineTo(hw - rad, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  shape.lineTo(hw, hh - rad);
  shape.quadraticCurveTo(hw, hh, hw - rad, hh);
  shape.lineTo(-hw + rad, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  shape.lineTo(-hw, -hh + rad);
  shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return shape;
}

function createWheelTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.485;
  const innerR = size * 0.145;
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
    grad.addColorStop(0, '#070a1c');
    grad.addColorStop(0.32, sec.color);
    grad.addColorStop(1, sec.color);

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Accent outer arc strip
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 10, startAngle + 0.015, endAngle - 0.015);
    ctx.strokeStyle = sec.accent;
    ctx.lineWidth = 10;
    ctx.stroke();

    // Divider spoke
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Text label along radial axis
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midAngle);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sec.textColor;
    ctx.shadowColor = sec.accent;
    ctx.shadowBlur = 12;
    ctx.font = '900 34px "Unbounded", "Manrope", sans-serif';
    ctx.fillText(sec.shortLabel, outerR - 44, 0);
    ctx.font = '28px sans-serif';
    ctx.shadowBlur = 0;
    ctx.fillText(sec.icon, outerR - 235, 0);
    ctx.restore();
  });

  // Inner metallic ring
  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 4, 0, Math.PI * 2);
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBeamAlphaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createTileFaceTexture(letter, revealed, goldMode = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!revealed) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#0f1636');
    grad.addColorStop(1, '#070a1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(0, 240, 255, 0.52)';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
    ctx.font = '800 96px "Unbounded", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', size / 2, size / 2 + 4);
  } else {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    if (goldMode) {
      grad.addColorStop(0, '#452304');
      grad.addColorStop(1, '#1c0f02');
    } else {
      grad.addColorStop(0, '#0b2d48');
      grad.addColorStop(1, '#071128');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = goldMode ? '#fbbf24' : '#00f0ff';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = goldMode ? '#fbbf24' : '#00f0ff';
    ctx.shadowBlur = 20;
    ctx.font = '900 146px "Unbounded", "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter || '', size / 2, size / 2 + 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFallbackAvatarTexture(label = '👑') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#060918');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 84px "Unbounded", sans-serif';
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
  hostVoiceLevelRef,
  spinnerAvatarUrl = '',
  spinnerNickname = '',
  godMode = false,
  reducedMotion = false,
  onWheelSpinComplete,
}) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    revealedLetters,
    activeEvent,
    godMode,
    reducedMotion,
    spinnerAvatarUrl,
    spinnerNickname,
    onWheelSpinComplete,
  });

  useEffect(() => {
    stateRef.current = {
      revealedLetters,
      activeEvent,
      godMode,
      reducedMotion,
      spinnerAvatarUrl,
      spinnerNickname,
      onWheelSpinComplete,
    };
  }, [
    revealedLetters,
    activeEvent,
    godMode,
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
    scene.background = new THREE.Color('#050612');
    scene.fog = new THREE.FogExp2('#050612', 0.036);

    const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 80);
    camera.position.set(0, 0, 14);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || 360, container.clientHeight || 640),
      0.38,
      0.35,
      0.74
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    // Studio Lighting (no shadow maps for mobile 60 FPS)
    const ambient = new THREE.AmbientLight('#8fb3ff', 0.72);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
    keyLight.position.set(2, 6, 10);
    scene.add(keyLight);

    const cyanSpot = new THREE.PointLight('#00f0ff', 28, 30, 1.5);
    cyanSpot.position.set(-5.5, 4.5, 4);
    scene.add(cyanSpot);

    const magentaSpot = new THREE.PointLight('#ff2e93', 28, 30, 1.5);
    magentaSpot.position.set(5.5, 4.5, 4);
    scene.add(magentaSpot);

    // Subtle volumetric cone beams in background with soft vertical fade
    const beamAlphaTex = createBeamAlphaTexture();
    const beamGeo = new THREE.ConeGeometry(2.8, 15, 28, 1, true);
    const leftBeamMat = new THREE.MeshBasicMaterial({
      color: '#00f0ff',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const leftBeam = new THREE.Mesh(beamGeo, leftBeamMat);
    leftBeam.position.set(-3.4, 2.5, -5.8);
    leftBeam.rotation.z = -0.34;
    scene.add(leftBeam);

    const rightBeamMat = new THREE.MeshBasicMaterial({
      color: '#ff2e93',
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const rightBeam = new THREE.Mesh(beamGeo, rightBeamMat);
    rightBeam.position.set(3.4, 2.5, -5.8);
    rightBeam.rotation.z = 0.34;
    scene.add(rightBeam);

    // Neon Studio Floor Grid
    const floorGroup = new THREE.Group();
    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        color: '#050713',
        roughness: 0.22,
        metalness: 0.85,
      })
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -4.9;
    floorGroup.add(floorPlane);

    const gridHelper = new THREE.GridHelper(32, 32, '#00f0ff', '#162048');
    gridHelper.position.y = -4.88;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.32;
    floorGroup.add(gridHelper);
    scene.add(floorGroup);

    // Ambient Minimalist Floating Dust Particles
    const dustCount = 140;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 12;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#67e8f9',
      size: 0.055,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // =========================================================
    // 3D WORD BOARD GROUP (Zone 19% - 44%, anchored around yPct = 0.365)
    // =========================================================
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);
    const tileMeshes = [];
    const tileTextureCache = new Map();

    function getCachedTileTexture(letter, revealed, isGold) {
      const key = `${revealed ? letter : '?'}|${revealed ? 1 : 0}|${isGold ? 1 : 0}`;
      if (!tileTextureCache.has(key)) {
        tileTextureCache.set(key, createTileFaceTexture(letter, revealed, isGold));
      }
      return tileTextureCache.get(key);
    }

    const tileSideMat = new THREE.MeshStandardMaterial({
      color: '#111b3f',
      roughness: 0.25,
      metalness: 0.75,
    });

    // Spark particles pool for tile opens & box explosions
    const sparks = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);

    function spawnSparks(worldPos, colorHex = '#00f0ff', count = 18) {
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
        const speed = 1.6 + Math.random() * 3.2;
        scene.add(m);
        sparks.push({
          mesh: m,
          vx: Math.cos(theta) * speed,
          vy: Math.sin(theta) * speed + 1.2,
          vz: (Math.random() - 0.5) * 2.5,
          life: 0.75 + Math.random() * 0.35,
          maxLife: 1.0,
        });
      }
    }

    // Confetti pool for ROUND_WIN
    const confetti = [];
    const confettiGeo = new THREE.PlaneGeometry(0.14, 0.08);
    function spawnConfetti(count = 160) {
      if (stateRef.current.reducedMotion) return;
      const palette = ['#00f0ff', '#ff2e93', '#fbbf24', '#10b981', '#a855f7'];
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: palette[i % palette.length],
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 1,
        });
        const m = new THREE.Mesh(confettiGeo, mat);
        m.position.set((Math.random() - 0.5) * 4.5, 4.5 + Math.random() * 2.5, 1.5 + (Math.random() - 0.5) * 2);
        scene.add(m);
        confetti.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 2.6,
          vy: -1.8 - Math.random() * 2.4,
          vz: (Math.random() - 0.5) * 1.4,
          rx: Math.random() * 6,
          ry: Math.random() * 6,
          life: 4.5,
        });
      }
    }

    // =========================================================
    // 3D WHEEL OF CHAOS GROUP (Zone 44% - 71%, anchored around yPct = 0.585)
    // =========================================================
    const wheelAnchor = new THREE.Group();
    wheelAnchor.rotation.x = -0.22; // Crisp tilted studio perspective
    scene.add(wheelAnchor);

    const wheelSpinner = new THREE.Group();
    wheelAnchor.add(wheelSpinner);

    const wheelTex = createWheelTexture();
    const wheelRadius = 2.05;

    // Wheel front disc
    const wheelFace = new THREE.Mesh(
      new THREE.CircleGeometry(wheelRadius, 72),
      new THREE.MeshStandardMaterial({
        map: wheelTex,
        roughness: 0.25,
        metalness: 0.25,
      })
    );
    wheelFace.position.z = 0.17;
    wheelSpinner.add(wheelFace);

    // Wheel thick metallic body
    const wheelDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius + 0.04, wheelRadius + 0.08, 0.32, 64),
      new THREE.MeshStandardMaterial({
        color: '#0d1430',
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    wheelDrum.rotation.x = Math.PI / 2;
    wheelSpinner.add(wheelDrum);

    // Outer neon bezel ring
    const wheelRimMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#00f0ff',
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.9,
    });
    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.06, 0.065, 16, 72),
      wheelRimMat
    );
    wheelRim.position.z = 0.17;
    wheelSpinner.add(wheelRim);

    // 24 Metallic Rim Pegs
    const pegCount = 24;
    const pegGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10);
    const pegMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#fbbf24',
      emissiveIntensity: 0.4,
      roughness: 0.15,
      metalness: 0.95,
    });
    for (let i = 0; i < pegCount; i++) {
      const phi = (i * Math.PI * 2) / pegCount;
      const peg = new THREE.Mesh(pegGeo, pegMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(
        Math.sin(phi) * (wheelRadius - 0.02),
        Math.cos(phi) * (wheelRadius - 0.02),
        0.22
      );
      wheelSpinner.add(peg);
    }

    // Center Neon Medallion (does not spin with wheel — faces viewer!)
    const medallionGroup = new THREE.Group();
    medallionGroup.position.z = 0.24;
    wheelAnchor.add(medallionGroup);

    const avatarFallbackTex = createFallbackAvatarTexture('3D');
    const avatarMat = new THREE.MeshBasicMaterial({
      map: avatarFallbackTex,
    });
    const avatarDisc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), avatarMat);
    avatarDisc.position.z = 0.04;
    medallionGroup.add(avatarDisc);

    // Voice-reactive Neon Halo Ring around medallion
    const voiceRingMat = new THREE.MeshStandardMaterial({
      color: '#00f0ff',
      emissive: '#00f0ff',
      emissiveIntensity: 1.3,
      roughness: 0.15,
      metalness: 0.8,
    });
    const voiceRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.042, 16, 56), voiceRingMat);
    voiceRing.position.z = 0.04;
    medallionGroup.add(voiceRing);

    const voiceGlowHaloMat = new THREE.MeshBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const voiceGlowHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.47, 0.64, 48),
      voiceGlowHaloMat
    );
    voiceGlowHalo.position.z = 0.02;
    medallionGroup.add(voiceGlowHalo);

    // Physical Top Flapper Pointer at 12 o'clock
    const pointerPivot = new THREE.Group();
    pointerPivot.position.set(0, wheelRadius + 0.18, 0.26);
    wheelAnchor.add(pointerPivot);

    const pointerShape = new THREE.Shape();
    pointerShape.moveTo(-0.14, 0.18);
    pointerShape.lineTo(0.14, 0.18);
    pointerShape.lineTo(0, -0.34);
    pointerShape.closePath();
    const pointerGeo = new THREE.ExtrudeGeometry(pointerShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    const pointerMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.9,
    });
    const pointerMesh = new THREE.Mesh(pointerGeo, pointerMat);
    pointerMesh.position.z = -0.04;
    pointerPivot.add(pointerMesh);

    // =========================================================
    // 3D BLACK BOX EVENT OBJECT
    // =========================================================
    const blackBoxGroup = new THREE.Group();
    blackBoxGroup.visible = false;
    scene.add(blackBoxGroup);

    const boxBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 1.05, 1.35),
      new THREE.MeshStandardMaterial({
        color: '#090f24',
        emissive: '#00f0ff',
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    blackBoxGroup.add(boxBody);

    const boxWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.38, 1.08, 1.38)),
      new THREE.LineBasicMaterial({ color: '#00f0ff' })
    );
    blackBoxGroup.add(boxWire);

    const boxLidGroup = new THREE.Group();
    boxLidGroup.position.set(0, 0.54, -0.68);
    const boxLid = new THREE.Mesh(
      new THREE.BoxGeometry(1.44, 0.22, 1.44),
      new THREE.MeshStandardMaterial({
        color: '#131d42',
        emissive: '#ff2e93',
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    boxLid.position.set(0, 0.08, 0.68);
    boxLidGroup.add(boxLid);
    blackBoxGroup.add(boxLidGroup);

    // Sniper purple shockwave ring
    const sniperRingMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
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

      // Exact screen percentage anchors matching TikTok 9:16 Safe Zones
      // Word Board inside 19%-44% (specifically ~37.8% below clue card)
      boardWorldY = (0.5 - 0.378) * viewHeight;
      // Wheel inside 44%-71% (center ~57.8%)
      wheelWorldY = (0.5 - 0.578) * viewHeight;

      boardGroup.position.set(0, boardWorldY, 0);
      wheelAnchor.position.set(0, wheelWorldY, 0);

      // Scale wheel dynamically to fit 44%-71% height & viewport width
      const maxWheelH = viewHeight * 0.285;
      const maxWheelW = viewWidth * 0.88;
      const wheelDiameter = wheelRadius * 2 + 0.32;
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

      // Clear existing tiles cleanly
      while (boardGroup.children.length > 0) {
        const child = boardGroup.children[0];
        boardGroup.remove(child);
      }
      tileMeshes.length = 0;

      const twoRows = len > 8;
      const row1Count = twoRows ? Math.ceil(len / 2) : len;
      const row2Count = twoRows ? len - row1Count : 0;
      const maxCols = Math.max(row1Count, row2Count);

      const availW = viewWidth * 0.90;
      const availH = viewHeight * (twoRows ? 0.132 : 0.095);
      const gap = 0.09;
      const tileSizeByW = (availW - gap * (maxCols - 1)) / maxCols;
      const tileSizeByH = twoRows ? (availH - gap) / 2 : availH;
      const tileSize = Math.min(0.74, tileSizeByW, tileSizeByH);

      const boxGeo = new THREE.BoxGeometry(tileSize, tileSize, tileSize * 0.24);

      for (let i = 0; i < len; i++) {
        const inRow2 = twoRows && i >= row1Count;
        const rowCols = inRow2 ? row2Count : row1Count;
        const colIdx = inRow2 ? i - row1Count : i;

        const rowW = rowCols * tileSize + (rowCols - 1) * gap;
        const x = -rowW / 2 + tileSize / 2 + colIdx * (tileSize + gap);
        const y = twoRows
          ? inRow2
            ? -(tileSize * 0.5 + gap * 0.7)
            : tileSize * 0.5 + gap * 0.7
          : 0;

        const isOpen = letters[i] !== null;
        const frontTex = getCachedTileTexture('', false, stateRef.current.godMode);
        const backTex = getCachedTileTexture(letters[i] || '', true, stateRef.current.godMode);

        const frontMat = new THREE.MeshBasicMaterial({ map: frontTex });
        const backMat = new THREE.MeshBasicMaterial({ map: backTex });
        // BoxGeometry faces: +X, -X, +Y, -Y, +Z (front), -Z (back)
        const mats = [tileSideMat, tileSideMat, tileSideMat, tileSideMat, frontMat, backMat];

        const mesh = new THREE.Mesh(boxGeo, mats);
        mesh.position.set(x, y, 0);
        mesh.rotation.y = isOpen ? Math.PI : 0;
        boardGroup.add(mesh);

        tileMeshes.push({
          mesh,
          revealed: isOpen,
          letter: letters[i],
          targetRotY: isOpen ? Math.PI : 0,
          currentRotY: isOpen ? Math.PI : 0,
          popZ: 0,
        });
      }
    }

    // Sync tile flips whenever revealedLetters or godMode changes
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
          tile.mesh.rotation.y = 0;
          tile.mesh.material[4].map = getCachedTileTexture('', false, isGold);
          tile.mesh.material[4].needsUpdate = true;
        } else if (shouldOpen && (!tile.revealed || tile.letter !== ch)) {
          tile.revealed = true;
          tile.letter = ch;
          tile.targetRotY = Math.PI;
          tile.popZ = 0.42;
          tile.mesh.material[5].map = getCachedTileTexture(ch, true, isGold);
          tile.mesh.material[5].needsUpdate = true;

          const worldPos = new THREE.Vector3();
          tile.mesh.getWorldPosition(worldPos);
          spawnSparks(worldPos, isGold ? '#fbbf24' : '#00f0ff', 14);
        } else if (shouldOpen && isGold) {
          tile.mesh.material[5].map = getCachedTileTexture(ch, true, true);
          tile.mesh.material[5].needsUpdate = true;
        }
      });
    }

    // Avatar texture loader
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

    // =========================================================
    // WHEEL PHYSICS & EVENT ANIMATION CONTROLLERS
    // =========================================================
    const spinAnim = {
      active: false,
      eventId: null,
      startRz: 0,
      deltaRz: 0,
      elapsed: 0,
      duration: 4.8,
      lastPegIndex: 0,
    };

    let pointerAngle = 0;
    let pointerVelocity = 0;
    let cameraShake = 0;
    let boxTimer = 0;
    let sniperTimer = 0;
    let handledEventId = null;

    function startWheelSpin(event) {
      const sectorIndex = Math.max(0, Math.min(11, event.payload?.sectorIndex ?? 0));
      const sectorSpan = (Math.PI * 2) / WHEEL_SECTORS.length;
      const jitter = (Math.random() - 0.5) * sectorSpan * 0.58;
      const targetLocalAngle = (sectorIndex + 0.5) * sectorSpan + jitter;

      const currentRz = wheelSpinner.rotation.z;
      const currentMod = ((currentRz % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let diff = targetLocalAngle - currentMod;
      if (diff > 0) diff -= Math.PI * 2;
      const extraTurns = (5 + Math.floor(Math.random() * 2)) * Math.PI * 2;

      spinAnim.active = true;
      spinAnim.eventId = event.id;
      spinAnim.startRz = currentRz;
      spinAnim.deltaRz = diff - extraTurns; // Negative = clockwise rotation
      spinAnim.elapsed = 0;
      spinAnim.duration = Math.max(3.6, ((event.durationMs || 5200) - 900) / 1000);
      spinAnim.lastPegIndex = Math.floor((-currentRz / (Math.PI * 2)) * pegCount);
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
        cameraShake = 0.28;
        spawnSparks(new THREE.Vector3(0, boardWorldY, 0.4), '#c084fc', 32);
        soundEngine.playAirhorn();
      } else if (event.type === 'GOD_MODE') {
        cameraShake = 0.35;
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.6), '#fbbf24', 40);
        soundEngine.playGodMode();
      } else if (event.type === 'ROUND_WIN') {
        cameraShake = 0.25;
        spawnConfetti(170);
        soundEngine.playWinFanfare();
      } else if (event.type === 'HOST_CHALLENGE') {
        cameraShake = 0.16;
        soundEngine.playDrumroll();
      }
    }

    apiRef.current = { syncBoardState, updateSpinnerAvatar, triggerEventVisuals };

    updateLayout();
    const ro = new ResizeObserver(() => updateLayout());
    ro.observe(container);

    // =========================================================
    // 60 FPS RENDER LOOP
    // =========================================================
    let rafId = 0;
    let lastTime = performance.now();
    let smoothedVoice = 0;

    function animate(now) {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rawVoice = hostVoiceLevelRef?.current ?? 0;
      smoothedVoice += (rawVoice - smoothedVoice) * Math.min(1, dt * 16);

      const isGold = stateRef.current.godMode || stateRef.current.activeEvent?.type === 'GOD_MODE';
      const isReduced = stateRef.current.reducedMotion;

      // 1. Voice-reactive wheel medallion & studio spotlights
      const ringScale = 1 + smoothedVoice * 0.26;
      voiceRing.scale.setScalar(ringScale);
      voiceGlowHalo.scale.setScalar(1 + smoothedVoice * 0.65);
      voiceGlowHaloMat.opacity = 0.2 + smoothedVoice * 0.65;
      voiceRingMat.emissiveIntensity = 1.0 + smoothedVoice * 2.4;

      if (isGold) {
        cyanSpot.color.set('#fbbf24');
        magentaSpot.color.set('#f59e0b');
        leftBeamMat.color.set('#fbbf24');
        rightBeamMat.color.set('#fde047');
        wheelRimMat.emissive.set('#fbbf24');
        voiceRingMat.color.set('#fbbf24');
        voiceRingMat.emissive.set('#fbbf24');
      } else {
        cyanSpot.color.set('#00f0ff');
        magentaSpot.color.set('#ff2e93');
        leftBeamMat.color.set('#00f0ff');
        rightBeamMat.color.set('#ff2e93');
        wheelRimMat.emissive.set('#00f0ff');
        voiceRingMat.color.set('#00f0ff');
        voiceRingMat.emissive.set('#00f0ff');
      }

      const spotBase = isGold ? 40 : 26;
      cyanSpot.intensity = spotBase + smoothedVoice * 36;
      magentaSpot.intensity = spotBase + smoothedVoice * 36;
      leftBeamMat.opacity = 0.045 + smoothedVoice * 0.095;
      rightBeamMat.opacity = 0.045 + smoothedVoice * 0.095;

      if (!isReduced) {
        leftBeam.rotation.z = -0.34 + Math.sin(now * 0.0007) * 0.06;
        rightBeam.rotation.z = 0.34 - Math.sin(now * 0.0007) * 0.06;
        dustPoints.rotation.y += dt * 0.03;
      }

      // 2. Wheel Spin Physics & Peg Flapper Clicks
      if (spinAnim.active) {
        spinAnim.elapsed += dt;
        const tNorm = Math.min(1, spinAnim.elapsed / spinAnim.duration);
        const power = 3.2;
        const eased = 1 - Math.pow(1 - tNorm, power);
        const newRz = spinAnim.startRz + spinAnim.deltaRz * eased;
        const omega = Math.abs((spinAnim.deltaRz * power * Math.pow(1 - tNorm, power - 1)) / spinAnim.duration);
        wheelSpinner.rotation.z = newRz;

        const pegIdx = Math.floor((-newRz / (Math.PI * 2)) * pegCount);
        if (pegIdx !== spinAnim.lastPegIndex) {
          spinAnim.lastPegIndex = pegIdx;
          pointerAngle = Math.min(0.68, 0.24 + omega * 0.025);
          pointerVelocity = -4.5;
          soundEngine.playTick(omega);
        }

        if (tNorm >= 1) {
          spinAnim.active = false;
          cameraShake = 0.12;
          stateRef.current.onWheelSpinComplete?.(spinAnim.eventId);
        }
      } else if (!isReduced) {
        // Gentle idle studio shimmer
        wheelAnchor.rotation.y = Math.sin(now * 0.0008) * 0.04;
      }

      // Spring physics for top flapper pointer
      const springK = 140;
      const damping = 14;
      const accel = -springK * pointerAngle - damping * pointerVelocity;
      pointerVelocity += accel * dt;
      pointerAngle += pointerVelocity * dt;
      pointerPivot.rotation.z = pointerAngle;

      // 3. 3D Tile Flip Animations
      for (const tile of tileMeshes) {
        tile.currentRotY += (tile.targetRotY - tile.currentRotY) * Math.min(1, dt * 10);
        tile.popZ += (0 - tile.popZ) * Math.min(1, dt * 8);
        tile.mesh.rotation.y = tile.currentRotY;
        tile.mesh.position.z = tile.popZ;
      }

      // 4. 3D Black Box Animation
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
            spawnSparks(new THREE.Vector3(0, 0.2, 2.5), '#00f0ff', 28);
          }
        } else {
          const p = (progress - 0.78) / 0.22;
          blackBoxGroup.scale.setScalar(Math.max(0.001, 1.15 * (1 - p)));
        }
        if (boxTimer <= 0) {
          blackBoxGroup.visible = false;
        }
      }

      // 5. Sniper Shockwave Ring
      if (sniperTimer > 0) {
        sniperTimer -= dt;
        const p = 1 - Math.max(0, sniperTimer) / 1.4;
        sniperRing.scale.setScalar(0.4 + p * 8.5);
        sniperRingMat.opacity = Math.max(0, 1 - p);
        if (sniperTimer <= 0) sniperRing.visible = false;
      }

      // 6. Sparks & Confetti Updates
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        s.vy -= 5.2 * dt;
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

      // 7. Camera Screen Shake
      if (cameraShake > 0.002 && !isReduced) {
        camera.position.x = (Math.random() - 0.5) * cameraShake;
        camera.position.y = (Math.random() - 0.5) * cameraShake;
        cameraShake *= Math.exp(-dt * 8);
      } else {
        camera.position.x = 0;
        camera.position.y = 0;
      }

      composer.render();
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      tileTextureCache.forEach((t) => t.dispose());
      wheelTex.dispose();
      avatarFallbackTex.dispose();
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

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 z-0 pointer-events-none select-none"
      aria-hidden="true"
    />
  );
}
