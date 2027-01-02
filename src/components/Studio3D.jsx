import { useEffect, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { WHEEL_SECTORS } from '../data/gameConstants.js';
import { soundEngine } from '../audio/soundEngine.js';
import { createHostAvatarController } from '../engine/HostAvatarController.js';
import {
  buildMascotRig as buildSculptedMascotRig,
  createBokehParticleTexture,
  createContactShadowTexture as createWheelContactShadowTexture,
  createPodiumAlphaTexture,
} from './studioMascot3d.js';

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
  const w = 1024;
  const h = 320;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 112px "Montserrat", "Unbounded", sans-serif';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const cx = w / 2;
  const cy = h / 2 + 4;
  const maxW = w - 84;

  // Layer 1: deep drop shadow + bold dark contour for maximum contrast in 480p live streams
  ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;
  ctx.strokeStyle = '#04060c';
  ctx.lineWidth = 28;
  ctx.strokeText(sec.shortLabel, cx, cy, maxW);

  // Layer 2: inner slate bevel contour
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#0c1326';
  ctx.lineWidth = 10;
  ctx.strokeText(sec.shortLabel, cx, cy, maxW);

  // Layer 3: razor-sharp top-highlighted fill
  const fillGrad = ctx.createLinearGradient(0, cy - 58, 0, cy + 58);
  const baseCol = sec.textColor || '#FFFFFF';
  fillGrad.addColorStop(0, '#FFFFFF');
  fillGrad.addColorStop(0.55, baseCol);
  fillGrad.addColorStop(1, '#E2E8F0');
  ctx.fillStyle = fillGrad;
  ctx.fillText(sec.shortLabel, cx, cy, maxW);
}

function drawSectorIconCanvas(canvas, sec) {
  const size = 256;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '146px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.strokeStyle = 'rgba(4, 6, 13, 0.95)';
  ctx.lineWidth = 16;
  ctx.strokeText(sec.icon, size / 2, size / 2 + 8);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillText(sec.icon, size / 2, size / 2 + 8);
}

function drawWheelCanvas(canvas, size = 4096) {
  canvas.width = size;
  canvas.height = size;
  const scale = size / 2048;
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
    grad.addColorStop(0, '#050712');
    grad.addColorStop(0.22, sec.color);
    grad.addColorStop(0.76, sec.color);
    grad.addColorStop(0.92, '#080D1F');
    grad.addColorStop(1, '#050712');

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Accent outer bevel band & fine satin inner divider arc
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 18 * scale, startAngle + 0.014, endAngle - 0.014);
    ctx.strokeStyle = sec.accent;
    ctx.lineWidth = 15 * scale;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 148 * scale, startAngle + 0.02, endAngle - 0.02);
    ctx.strokeStyle = 'rgba(245, 220, 160, 0.25)';
    ctx.lineWidth = 3.2 * scale;
    ctx.stroke();

    // Contact shadow along sector borders + crisp champagne gold line
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#04060D';
    ctx.lineWidth = 14 * scale;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAngle) * innerR, cy + Math.sin(startAngle) * innerR);
    ctx.lineTo(cx + Math.cos(startAngle) * outerR, cy + Math.sin(startAngle) * outerR);
    ctx.strokeStyle = '#D4A64A';
    ctx.lineWidth = 5 * scale;
    ctx.stroke();
  });

  // Outer & inner champagne gold collar lines
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = '#D4A64A';
  ctx.lineWidth = 14 * scale;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 6 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = '#D4A64A';
  ctx.lineWidth = 9 * scale;
  ctx.stroke();
}

function drawWheelRoughnessMap() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Low roughness (glossy lacquer ~0.18) except matte anti-glare ring over icons & labels (~0.82)
  const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  rad.addColorStop(0, '#2B2B2B');
  rad.addColorStop(0.28, '#2E2E2E');
  rad.addColorStop(0.36, '#B8B8B8');
  rad.addColorStop(0.86, '#D0D0D0');
  rad.addColorStop(0.93, '#333333');
  rad.addColorStop(1, '#262626');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createBrushedMetalMaps() {
  const size = 256;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');
  rCtx.fillStyle = '#505050';
  rCtx.fillRect(0, 0, size, size);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shadeR = 52 + ((y * 37) % 44);
    const shadeB = 114 + ((y * 29) % 28);
    rCtx.fillStyle = `rgb(${shadeR},${shadeR},${shadeR})`;
    rCtx.fillRect(0, y, size, 1);
    bCtx.fillStyle = `rgb(${shadeB},${shadeB},${shadeB})`;
    bCtx.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % size;
    const y = (i * 53) % size;
    const len = 18 + (i % 46);
    const val = i % 2 === 0 ? 156 : 96;
    bCtx.fillStyle = `rgba(${val},${val},${val},0.35)`;
    bCtx.fillRect(x, y, len, 1);
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);

  return { roughnessMap, bumpMap };
}

function createStudioEnvTexture(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#070B18');

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const addPanel = (color, intensity, pos, scale, lookAtCenter = true) => {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], 1);
    if (lookAtCenter) mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  // 3 Softboxes + Gold rim + Sapphire counter-rim
  addPanel('#FFF7E6', 3.4, [0, 8.5, 4.5], [14, 4.5]);
  addPanel('#FFE6B5', 2.8, [-8.5, 2.8, 5.5], [5.5, 9]);
  addPanel('#8EB4FF', 2.4, [8.5, 2.8, 5.5], [5.5, 9]);
  addPanel('#F2B84B', 3.0, [0, 1.5, -9.5], [12, 3.5]);
  addPanel('#38BDF8', 1.6, [0, -7.5, -4], [10, 4]);

  const rt = pmrem.fromScene(envScene, 0.035);
  panelGeo.dispose();
  envScene.traverse((obj) => {
    if (obj.material) obj.material.dispose();
  });
  pmrem.dispose();
  return rt;
}

function drawTileCanvas(canvas, letter, revealed, goldMode = false) {
  const size = 512;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!revealed) {
    // Closed Brushed Carbon / Obsidian Face w/ Subtle Weave + Milled Gold Inlay & Diamond Bevel
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#131C38');
    grad.addColorStop(0.5, '#090E20');
    grad.addColorStop(1, '#04060E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Micro carbon diagonal texture lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 4;
    for (let d = -size; d < size * 2; d += 24) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + size, size);
      ctx.stroke();
    }

    // Milled dark recess shadow + brushed gold inner border
    ctx.strokeStyle = 'rgba(216, 180, 106, 0.48)';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, size - 36, size - 36);

    ctx.strokeStyle = 'rgba(246, 226, 179, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 34, size - 68, size - 68);

    // 3D beveled diamond center emblem
    const dGrad = ctx.createLinearGradient(120, 120, size - 120, size - 120);
    dGrad.addColorStop(0, 'rgba(216, 180, 106, 0.24)');
    dGrad.addColorStop(1, 'rgba(12, 18, 38, 0.55)');
    ctx.fillStyle = dGrad;
    ctx.beginPath();
    ctx.moveTo(size / 2, 114);
    ctx.lineTo(size - 114, size / 2);
    ctx.lineTo(size / 2, size - 114);
    ctx.lineTo(114, size / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 180, 106, 0.42)';
    ctx.lineWidth = 7;
    ctx.stroke();
  } else {
    // Open Velvet Inner Recess + Milled Gold Inlay Frame
    const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.68);
    if (goldMode) {
      grad.addColorStop(0, '#362308');
      grad.addColorStop(0.7, '#1B1104');
      grad.addColorStop(1, '#0C0702');
    } else {
      grad.addColorStop(0, '#121C3A');
      grad.addColorStop(0.72, '#080D1D');
      grad.addColorStop(1, '#04060D');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Outer milled gold inlay
    ctx.strokeStyle = goldMode ? '#F6E2B3' : '#D8B46A';
    ctx.lineWidth = 18;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    // Recessed velvet interior cavity w/ top inner shadow
    ctx.fillStyle = 'rgba(2, 4, 10, 0.52)';
    ctx.fillRect(36, 36, size - 72, size - 72);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = 10;
    ctx.strokeRect(41, 41, size - 82, size - 82);

    // Crisp geometric Unbounded 800 glyph (recess shadow -> contour -> satin white-gold gradient)
    ctx.font = '800 256px "Unbounded", "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.strokeStyle = '#04060D';
    ctx.lineWidth = 24;
    ctx.strokeText(letter || '', size / 2, size / 2 + 8);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const glyphGrad = ctx.createLinearGradient(0, size * 0.24, 0, size * 0.78);
    if (goldMode) {
      glyphGrad.addColorStop(0, '#FFFDF4');
      glyphGrad.addColorStop(0.5, '#F5DCA0');
      glyphGrad.addColorStop(1, '#D4A64A');
    } else {
      glyphGrad.addColorStop(0, '#FFFFFF');
      glyphGrad.addColorStop(0.55, '#F8FAFC');
      glyphGrad.addColorStop(1, '#F5DCA0');
    }
    ctx.fillStyle = glyphGrad;
    ctx.fillText(letter || '', size / 2, size / 2 + 8);
  }
}

function createMoaiFaceShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.34, -0.26);
  s.lineTo(-0.44, 0.18);
  s.lineTo(-0.36, 0.56);
  s.lineTo(0.36, 0.56);
  s.lineTo(0.44, 0.18);
  s.lineTo(0.34, -0.26);
  s.closePath();
  return s;
}

function createContactShadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(2, 4, 10, 0.85)');
  grad.addColorStop(0.55, 'rgba(2, 4, 10, 0.42)');
  grad.addColorStop(1, 'rgba(2, 4, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMascotRig(brushedMetalMaps) {
  const root = new THREE.Group();

  const shadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 24),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.015, 0.04);
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const rightBrows = [];
  const leftBrows = [];
  const jaws = [];
  const shades = [];
  const crowns = [];
  const eyeMats = [];
  const eyes = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#5B6785',
    roughness: 0.86,
    metalness: 0.08,
    roughnessMap: brushedMetalMaps?.roughnessMap || null,
    bumpMap: brushedMetalMaps?.bumpMap || null,
    bumpScale: 0.036,
  });
  const stoneHighlightMat = new THREE.MeshStandardMaterial({
    color: '#7381A4',
    roughness: 0.80,
    metalness: 0.10,
    bumpMap: brushedMetalMaps?.bumpMap || null,
    bumpScale: 0.024,
  });
  const stoneDarkMat = new THREE.MeshStandardMaterial({
    color: '#111625',
    roughness: 0.9,
    metalness: 0.1,
  });
  const mouthCavityMat = new THREE.MeshBasicMaterial({
    color: '#04050B',
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: '#DCE2EE',
    roughness: 0.34,
    metalness: 0.18,
    bumpMap: brushedMetalMaps?.bumpMap || null,
    bumpScale: 0.014,
  });
  const cyberObsidianMat = new THREE.MeshPhysicalMaterial({
    color: '#161F38',
    roughness: 0.22,
    metalness: 0.86,
    clearcoat: 0.85,
  });
  const tuxedoMat = new THREE.MeshPhysicalMaterial({
    color: '#101526',
    roughness: 0.42,
    metalness: 0.45,
    clearcoat: 0.35,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.55,
    metalness: 0.15,
  });
  const goldCrownMat = new THREE.MeshStandardMaterial({
    color: '#E6BE6B',
    emissive: '#6E5019',
    emissiveIntensity: 0.35,
    metalness: 0.94,
    roughness: 0.2,
    roughnessMap: brushedMetalMaps?.roughnessMap || null,
  });
  const rubyGemMat = new THREE.MeshStandardMaterial({
    color: '#FF2A54',
    emissive: '#FF2A54',
    emissiveIntensity: 0.9,
    roughness: 0.18,
    metalness: 0.4,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#F1E3C2',
    roughness: 0.35,
    metalness: 0.2,
  });

  // ===== ARTICULATED LEGS & CHUNKY SHOWMAN SNEAKERS =====
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.21, 0.86, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.108, 0.42, 12), tuxedoMat);
    thigh.position.y = -0.21;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 10, 8), stoneMat);
    kneeCap.position.set(0, -0.41, 0.03);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.09, 0.33, 12), tuxedoMat);
    shin.position.y = -0.165;

    const foot = new THREE.Group();
    foot.position.set(0, -0.37, 0.065);
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.36), cyberObsidianMat);
    shoeUpper.position.set(0, 0.015, 0);
    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), cyberObsidianMat);
    shoeToe.scale.set(1.0, 0.56, 1.0);
    shoeToe.position.set(0, -0.005, 0.15);
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.42), soleMat);
    shoeSole.position.set(0, -0.055, 0.02);
    const shoeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.246, 0.026, 0.18), goldCrownMat);
    shoeStripe.position.set(0, 0.025, 0.04);
    foot.add(shoeUpper, shoeToe, shoeSole, shoeStripe);

    knee.add(shin, foot);
    hip.add(thigh, kneeCap, knee);
    bodyPivot.add(hip);
    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ===== TORSO, TUXEDO JACKET, GOLD BELT & SHOWMAN ARMS =====
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.86, 0);
  bodyPivot.add(torsoGroup);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.27, 0.18, 12), tuxedoMat);
  pelvis.scale.set(1.06, 1, 0.78);
  pelvis.position.y = 0.06;

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.30, 0.70, 14), tuxedoMat);
  chest.scale.set(1.06, 1, 0.78);
  chest.position.y = 0.47;

  const shirtVest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.12, 0.44, 10), shirtMat);
  shirtVest.scale.set(1.1, 1, 0.32);
  shirtVest.position.set(0, 0.56, 0.24);

  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.05), goldCrownMat);
  lapelL.position.set(-0.14, 0.58, 0.27);
  lapelL.rotation.z = 0.22;
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.05), goldCrownMat);
  lapelR.position.set(0.14, 0.58, 0.27);
  lapelR.rotation.z = -0.22;

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.08, 16), goldCrownMat);
  belt.scale.set(1.07, 1, 0.8);
  belt.position.y = 0.11;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.07), goldCrownMat);
  buckle.position.set(0, 0.11, 0.25);

  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 4), rubyGemMat);
  bowL.rotation.z = -Math.PI / 2;
  bowL.position.set(-0.06, 0.76, 0.29);
  const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 4), rubyGemMat);
  bowR.rotation.z = Math.PI / 2;
  bowR.position.set(0.06, 0.76, 0.29);

  torsoGroup.add(pelvis, chest, shirtVest, lapelL, lapelR, belt, buckle, bowL, bowR);

  const buildArm = (side, withMic = false) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.46, 0.74, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), tuxedoMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.086, 0.34, 10), tuxedoMat);
    upperArm.position.y = -0.17;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.34, 0);
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), tuxedoMat);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.29, 10), tuxedoMat);
    forearm.position.y = -0.145;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.055, 10), goldCrownMat);
    cuff.position.y = -0.27;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), stoneHighlightMat);
    hand.position.y = -0.33;

    elbow.add(elbowJoint, forearm, cuff, hand);

    if (withMic) {
      const micGroup = new THREE.Group();
      micGroup.position.set(0, -0.33, 0.08);
      micGroup.rotation.x = 0.55;
      const micShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.02, 0.19, 10),
        cyberObsidianMat
      );
      micShaft.position.y = 0.06;
      const micCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.028, 0.04, 10),
        goldCrownMat
      );
      micCollar.position.y = 0.16;
      const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), goldCrownMat);
      micHead.scale.set(0.88, 1.24, 0.88);
      micHead.position.y = 0.24;
      const micBand = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.013, 8, 16), stoneDarkMat);
      micBand.rotation.x = Math.PI / 2;
      micBand.position.y = 0.24;
      micGroup.add(micShaft, micCollar, micHead, micBand);
      elbow.add(micGroup);
    }

    shoulder.add(shoulderCap, upperArm, elbow);
    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1, false);
  const rightArm = buildArm(1, true);

  // ===== NECK & EXPRESSIVE SCULPTED HEAD RIG =====
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.90, 0.02);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.20, 12), stoneMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  const headInner = new THREE.Group();
  headInner.position.set(0, 0.44, 0.02);
  headGroup.add(headInner);

  const makeEyePair = (parent, xSpan, yPos, zPos, baseColor = '#00F5A0') => {
    const eMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 1.4,
      roughness: 0.12,
    });
    eyeMats.push({ mat: eMat, baseColor });
    const geo = new THREE.SphereGeometry(0.075, 12, 10);
    const lEye = new THREE.Mesh(geo, eMat);
    lEye.position.set(-xSpan, yPos, zPos);
    const rEye = new THREE.Mesh(geo, eMat);
    rEye.position.set(xSpan, yPos, zPos);
    parent.add(lEye, rEye);
    eyes.push({ lEye, rEye, baseLx: -xSpan, baseRx: xSpan, baseY: yPos });
  };

  const makeThugShades = (parent, yRest = 0.12, zPos = 0.56) => {
    const sg = new THREE.Group();
    sg.position.set(0, yRest + 0.52, zPos);
    sg.userData.restY = yRest;
    sg.visible = false;

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: '#07090F',
      roughness: 0.12,
      metalness: 0.65,
      clearcoat: 1.0,
    });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.15, 0.055), frameMat);
    lensL.position.set(-0.19, 0, 0);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.15, 0.055), frameMat);
    lensR.position.set(0.19, 0, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.048), frameMat);
    bridge.position.set(0, 0.032, 0);

    const glintMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
    const glint1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.062), glintMat);
    glint1.position.set(-0.22, 0, 0.005);
    glint1.rotation.z = -0.35;
    const glint2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.062), glintMat);
    glint2.position.set(0.16, 0, 0.005);
    glint2.rotation.z = -0.35;

    sg.add(lensL, lensR, bridge, glint1, glint2);
    parent.add(sg);
    shades.push(sg);
  };

  const makeMiniCrown = (parent, yPos = 0.80) => {
    const cg = new THREE.Group();
    cg.position.set(0, yPos, 0.04);
    cg.userData.baseY = yPos;
    const cGeo = new THREE.ExtrudeGeometry(createCrownShape(), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    cGeo.center();
    const cm = new THREE.Mesh(cGeo, goldCrownMat);
    cm.scale.setScalar(0.64);
    cg.add(cm);

    [-0.31, 0, 0.31].forEach((gx, idx) => {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), rubyGemMat);
      gem.position.set(gx, idx === 1 ? 0.22 : 0.16, 0.06);
      cg.add(gem);
    });

    parent.add(cg);
    crowns.push(cg);
  };

  // 1) SCULPTED SIGMA MOAI (🗿 Сігма-Моаї Король)
  const moaiGroup = new THREE.Group();
  const moaiCoreGeo = new THREE.ExtrudeGeometry(createMoaiFaceShape(), {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 3,
  });
  moaiCoreGeo.center();
  const moaiSkull = new THREE.Mesh(moaiCoreGeo, stoneMat);
  moaiSkull.position.set(0, 0.12, -0.02);
  moaiGroup.add(moaiSkull);

  // Sculpted angular cheekbones catching rim light
  const cheekFacetL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.28), stoneHighlightMat);
  cheekFacetL.position.set(-0.34, 0.0, 0.18);
  cheekFacetL.rotation.z = -0.18;
  cheekFacetL.rotation.y = -0.35;
  const cheekFacetR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.28), stoneHighlightMat);
  cheekFacetR.position.set(0.34, 0.0, 0.18);
  cheekFacetR.rotation.z = 0.18;
  cheekFacetR.rotation.y = 0.35;
  moaiGroup.add(cheekFacetL, cheekFacetR);

  // Heavy overhanging stone brow ridge + deep recessed sockets
  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.34), stoneHighlightMat);
  browRidge.position.set(0, 0.28, 0.32);
  const moaiSockets = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.19, 0.24), stoneDarkMat);
  moaiSockets.position.set(0, 0.14, 0.30);
  moaiGroup.add(browRidge, moaiSockets);

  // Classic chiseled Easter-Island nose wedge
  const moaiNose = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.50, 4), stoneHighlightMat);
  moaiNose.rotation.y = Math.PI / 4;
  moaiNose.rotation.x = -0.22;
  moaiNose.position.set(0, -0.02, 0.44);
  moaiGroup.add(moaiNose);

  // Dark mouth interior cavity revealed cleanly when jaw opens for lip-sync / Bankrupt
  const moaiMouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), mouthCavityMat);
  moaiMouthCavity.position.set(0, -0.28, 0.26);
  moaiGroup.add(moaiMouthCavity);

  const moaiLeftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.18), stoneHighlightMat);
  moaiLeftBrow.position.set(-0.20, 0.31, 0.46);
  moaiLeftBrow.userData.baseY = 0.31;
  const moaiRightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.18), stoneHighlightMat);
  moaiRightBrow.position.set(0.20, 0.31, 0.46);
  moaiRightBrow.userData.baseY = 0.31;
  moaiGroup.add(moaiLeftBrow, moaiRightBrow);
  leftBrows.push(moaiLeftBrow);
  rightBrows.push(moaiRightBrow);

  // Articulated lower jaw (lip-sync + shock)
  const moaiJaw = new THREE.Group();
  moaiJaw.position.set(0, -0.28, 0.08);
  const moaiChin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.58), stoneMat);
  moaiChin.position.set(0, -0.10, 0.16);
  const moaiLowerLip = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.14), stoneHighlightMat);
  moaiLowerLip.position.set(0, 0.03, 0.41);
  moaiJaw.add(moaiChin, moaiLowerLip);
  moaiGroup.add(moaiJaw);
  jaws.push(moaiJaw);

  makeEyePair(moaiGroup, 0.185, 0.14, 0.41, '#F6E2B3');
  makeThugShades(moaiGroup, 0.14, 0.54);
  makeMiniCrown(moaiGroup, 0.80);
  headInner.add(moaiGroup);

  // 2) MEME SKULL (💀 Мем-Череп)
  const skullGroup = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), boneMat);
  cranium.scale.set(0.92, 1.04, 0.94);
  cranium.position.y = 0.10;
  skullGroup.add(cranium);

  const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), boneMat);
  cheekL.position.set(-0.26, -0.12, 0.32);
  const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), boneMat);
  cheekR.position.set(0.26, -0.12, 0.32);
  skullGroup.add(cheekL, cheekR);

  const socketL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.16, 12), stoneDarkMat);
  socketL.rotation.x = Math.PI / 2;
  socketL.position.set(-0.19, 0.08, 0.42);
  const socketR = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.16, 12), stoneDarkMat);
  socketR.rotation.x = Math.PI / 2;
  socketR.position.set(0.19, 0.08, 0.42);
  const noseHole = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 3), stoneDarkMat);
  noseHole.position.set(0, -0.09, 0.47);
  const skullMouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.26), mouthCavityMat);
  skullMouthCavity.position.set(0, -0.26, 0.28);
  skullGroup.add(socketL, socketR, noseHole, skullMouthCavity);

  const sBrowL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.16), boneMat);
  sBrowL.position.set(-0.19, 0.24, 0.44);
  sBrowL.userData.baseY = 0.24;
  const sBrowR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.16), boneMat);
  sBrowR.position.set(0.19, 0.24, 0.44);
  sBrowR.userData.baseY = 0.24;
  skullGroup.add(sBrowL, sBrowR);
  leftBrows.push(sBrowL);
  rightBrows.push(sBrowR);

  const skullJaw = new THREE.Group();
  skullJaw.position.set(0, -0.28, 0.10);
  const sJawBox = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.22, 0.52), boneMat);
  sJawBox.position.set(0, -0.10, 0.14);
  const teeth = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.09, 0.08),
    new THREE.MeshBasicMaterial({ color: '#F8FAFC' })
  );
  teeth.position.set(0, 0.03, 0.39);
  skullJaw.add(sJawBox, teeth);
  skullGroup.add(skullJaw);
  jaws.push(skullJaw);

  makeEyePair(skullGroup, 0.19, 0.08, 0.47, '#00F5A0');
  makeThugShades(skullGroup, 0.09, 0.55);
  makeMiniCrown(skullGroup, 0.80);
  skullGroup.visible = false;
  headInner.add(skullGroup);

  // 3) NEON CAT DJ (👾 Неон-Кіт DJ)
  const catGroup = new THREE.Group();
  const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), cyberObsidianMat);
  catHead.scale.set(1.04, 0.96, 0.95);
  catGroup.add(catHead);

  const earGeo = new THREE.ConeGeometry(0.20, 0.42, 4);
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: '#00F5A0',
    emissive: '#00F5A0',
    emissiveIntensity: 1.4,
  });
  [-1, 1].forEach((dir) => {
    const ear = new THREE.Mesh(earGeo, cyberObsidianMat);
    ear.position.set(dir * 0.35, 0.52, 0.04);
    ear.rotation.z = -dir * 0.34;
    ear.rotation.y = Math.PI / 4;
    const earNeon = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.24, 3), earInnerMat);
    earNeon.position.set(dir * 0.34, 0.50, 0.11);
    earNeon.rotation.z = -dir * 0.34;
    catGroup.add(ear, earNeon);
  });

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 10, 24, Math.PI), goldCrownMat);
  band.position.y = 0.04;
  catGroup.add(band);
  [-1, 1].forEach((dir) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.13, 16), goldCrownMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(dir * 0.58, 0.02, 0.04);
    const cupGlow = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 18), earInnerMat);
    cupGlow.rotation.y = Math.PI / 2;
    cupGlow.position.set(dir * 0.65, 0.02, 0.04);
    catGroup.add(cup, cupGlow);
  });

  const cBrowL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.09), earInnerMat);
  cBrowL.position.set(-0.18, 0.20, 0.49);
  cBrowL.userData.baseY = 0.20;
  const cBrowR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.09), earInnerMat);
  cBrowR.position.set(0.18, 0.20, 0.49);
  cBrowR.userData.baseY = 0.20;
  const catMouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.24), mouthCavityMat);
  catMouthCavity.position.set(0, -0.22, 0.28);
  catGroup.add(cBrowL, cBrowR, catMouthCavity);
  leftBrows.push(cBrowL);
  rightBrows.push(cBrowR);

  const catJaw = new THREE.Group();
  catJaw.position.set(0, -0.22, 0.14);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.32), cyberObsidianMat);
  muzzle.position.set(0, -0.04, 0.24);
  const noseGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), earInnerMat);
  noseGem.position.set(0, 0.03, 0.40);
  catJaw.add(muzzle, noseGem);
  catGroup.add(catJaw);
  jaws.push(catJaw);

  makeEyePair(catGroup, 0.185, 0.05, 0.50, '#38BDF8');
  makeThugShades(catGroup, 0.05, 0.57);
  makeMiniCrown(catGroup, 0.78);
  catGroup.visible = false;
  headInner.add(catGroup);

  return {
    root,
    contactShadow,
    shadowTex,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    variants: { moai: moaiGroup, skull: skullGroup, cat: catGroup },
    rightBrows,
    leftBrows,
    jaws,
    shades,
    crowns,
    eyeMats,
    eyes,
  };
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
  mascotLipLevelRef,
  boardSlotRef,
  wheelSlotRef,
  layoutKey = '',
  spinnerAvatarUrl = '',
  spinnerNickname = '',
  mascotType = 'custom_glb',
  hostScale = 1.0,
  hostYawDeg = 0,
  hostOffsetY = 0,
  hostMicEnabled = true,
  activeHostAction = null,
  mascotSpeaking = false,
  mascotSpeechActive = false,
  lastMissTs = 0,
  wrongStreak = 0,
  lastGiftTs = 0,
  lastBankruptTs = 0,
  musicPlaying = false,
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
    mascotType,
    hostScale,
    hostYawDeg,
    hostOffsetY,
    hostMicEnabled,
    mascotSpeaking,
    mascotSpeechActive,
    lastMissTs,
    wrongStreak,
    lastGiftTs,
    lastBankruptTs,
    musicPlaying,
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
      mascotType,
      hostScale,
      hostYawDeg,
      hostOffsetY,
      hostMicEnabled,
      mascotSpeaking,
      mascotSpeechActive,
      lastMissTs,
      wrongStreak,
      lastGiftTs,
      lastBankruptTs,
      musicPlaying,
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
    mascotType,
    hostScale,
    hostYawDeg,
    hostOffsetY,
    hostMicEnabled,
    mascotSpeaking,
    mascotSpeechActive,
    lastMissTs,
    wrongStreak,
    lastGiftTs,
    lastBankruptTs,
    musicPlaying,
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
    scene.background = new THREE.Color('#050712');
    scene.fog = new THREE.FogExp2('#050712', 0.024);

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

    // Unreal-Style Studio HDR Lighting (3 softboxes + gold rim + sapphire fill)
    const envRT = createStudioEnvTexture(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;
    const brushedMetalMaps = createBrushedMetalMaps();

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
        color: '#03050c',
        roughness: 0.88,
        metalness: 0.05,
        envMapIntensity: 0.04,
      })
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -5.1;
    floorGroup.add(floorPlane);

    const floorGlowTex = createFloorGlowTexture();
    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.MeshBasicMaterial({
        map: floorGlowTex,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, -5.06, -0.5);
    floorGroup.add(floorGlow);
    floorGroup.visible = false;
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
      color: '#11182E',
      metalness: 0.90,
      roughness: 0.25,
      roughnessMap: brushedMetalMaps.roughnessMap,
      bumpMap: brushedMetalMaps.bumpMap,
      bumpScale: 0.01,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    });
    const openGoldBevelMat = new THREE.MeshPhysicalMaterial({
      color: '#DFB664',
      emissive: '#5C4316',
      emissiveIntensity: 0.22,
      metalness: 0.93,
      roughness: 0.20,
      roughnessMap: brushedMetalMaps.roughnessMap,
      bumpMap: brushedMetalMaps.bumpMap,
      bumpScale: 0.008,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });

    // Full-Body Procedural 3D Mascot Co-Host + Floor Contact Light/Fill
    const mascotRig = buildSculptedMascotRig(brushedMetalMaps);

    // Shared Reflective Obsidian Podium & Wheel Contact Shadow (positioned at mascotWalk.floorY in updateLayout)
    const podiumGroup = new THREE.Group();
    const podiumAlphaTex = createPodiumAlphaTexture();
    const podiumMat = new THREE.MeshPhysicalMaterial({
      color: '#040712',
      emissive: '#02030A',
      emissiveIntensity: 0.08,
      metalness: 0.12,
      roughness: 0.72,
      clearcoat: 0.14,
      clearcoatRoughness: 0.62,
      envMapIntensity: 0.05,
      transparent: true,
      alphaMap: podiumAlphaTex,
    });
    const podiumDisc = new THREE.Mesh(new THREE.CircleGeometry(4.4, 56), podiumMat);
    podiumDisc.rotation.x = -Math.PI / 2;
    podiumGroup.add(podiumDisc);

    const podiumGoldRing = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.385, 64),
      new THREE.MeshBasicMaterial({
        color: '#D4A64A',
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    );
    podiumGoldRing.rotation.x = -Math.PI / 2;
    podiumGoldRing.position.y = 0.008;
    podiumGroup.add(podiumGoldRing);

    const wheelShadowTex = createWheelContactShadowTexture();
    const wheelContactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.35),
      new THREE.MeshBasicMaterial({
        map: wheelShadowTex,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      })
    );
    wheelContactShadow.rotation.x = -Math.PI / 2;
    wheelContactShadow.position.set(-0.35, 0.014, 0.05);
    podiumGroup.add(wheelContactShadow);
    scene.add(podiumGroup);

    // Architectural Dark Obsidian Backdrop Arcs with Hairline Gold & Sapphire Accent Rings
    const studioArchGroup = new THREE.Group();
    studioArchGroup.position.set(0, -0.35, -4.4);
    const archDarkMat = new THREE.MeshStandardMaterial({
      color: '#080D1C',
      roughness: 0.45,
      metalness: 0.75,
    });
    const archOuter = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 12, 64, Math.PI * 1.18), archDarkMat);
    archOuter.rotation.z = -Math.PI * 0.09;
    const archGoldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(4.46, 0.018, 8, 64, Math.PI * 1.18),
      new THREE.MeshBasicMaterial({ color: '#D4A64A', transparent: true, opacity: 0.24 })
    );
    archGoldTrim.rotation.z = -Math.PI * 0.09;
    archGoldTrim.position.z = 0.11;
    const archCyanTrim = new THREE.Mesh(
      new THREE.TorusGeometry(3.85, 0.014, 8, 64, Math.PI * 1.05),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.16 })
    );
    archCyanTrim.rotation.z = -Math.PI * 0.025;
    archCyanTrim.position.z = -0.05;
    studioArchGroup.add(archOuter, archGoldTrim, archCyanTrim);
    scene.add(studioArchGroup);

    const bokehTex = createBokehParticleTexture();
    emberMat.map = bokehTex;
    emberMat.size = 0.065;
    emberMat.transparent = true;
    emberMat.opacity = 0.42;
    emberMat.alphaTest = 0.01;
    emberMat.depthWrite = false;
    emberMat.blending = THREE.AdditiveBlending;
    emberMat.needsUpdate = true;

    mascotRig.root.position.set(1.68, -2.9, 1.0);
    mascotRig.root.rotation.y = -0.34;
    mascotRig.root.scale.setScalar(0.5);
    scene.add(mascotRig.root);

    const mascotWalk = {
      initialized: false,
      x: 1.68,
      z: 0.96,
      targetX: 1.68,
      rightX: 1.88,
      leftX: 1.48,
      wingMinX: 1.48,
      wingMaxX: 1.9,
      floorY: -2.9,
      frontZ: 0.96,
      scale: 0.5,
      walkPhase: 0,
      walkIntensity: 0,
      patrolTimer: 0,
      patrolSide: 1,
      facingYaw: -0.34,
      smoothedLip: 0,
    };

    const mascotFillLight = new THREE.PointLight('#FFF1DA', 2.1, 8.5, 1.4);
    mascotFillLight.position.set(1.25, -2.0, 2.9);
    scene.add(mascotFillLight);

    const mascotRimLight = new THREE.PointLight('#F2C879', 5.0, 7.5, 1.5);
    mascotRimLight.position.set(2.55, -1.8, -0.2);
    scene.add(mascotRimLight);

    // Cinematic 3-Point Portrait Rig + Bounce Fill specifically tuned for human GLB host
    const hostKeyLight = new THREE.SpotLight('#FFF3E2', 5.2, 14, Math.PI * 0.28, 0.78, 0.75);
    hostKeyLight.position.set(-0.35, 0.85, 3.6);
    hostKeyLight.visible = false;
    scene.add(hostKeyLight);
    scene.add(hostKeyLight.target);

    const hostRimLight = new THREE.PointLight('#7DD3FC', 4.4, 8.0, 1.1);
    hostRimLight.position.set(2.3, 0.4, -0.9);
    hostRimLight.visible = false;
    scene.add(hostRimLight);

    const hostGoldRimLight = new THREE.PointLight('#F5DCA0', 3.8, 7.5, 1.1);
    hostGoldRimLight.position.set(-0.1, 0.35, -0.8);
    hostGoldRimLight.visible = false;
    scene.add(hostGoldRimLight);

    const hostFillBounceLight = new THREE.PointLight('#FFE8CC', 3.4, 7.5, 0.9);
    hostFillBounceLight.position.set(1.15, -2.4, 2.25);
    hostFillBounceLight.visible = false;
    scene.add(hostFillBounceLight);

    const hostKingSpotLight = new THREE.SpotLight('#FFE07D', 0, 9.5, Math.PI * 0.2, 0.68, 1.0);
    hostKingSpotLight.position.set(1.4, 1.8, 0.65);
    hostKingSpotLight.visible = false;
    scene.add(hostKingSpotLight);
    scene.add(hostKingSpotLight.target);

    // Real Avaturn 3D Host GLB Loader (with Draco fallback + silent fallback to procedural mascot on error)
    let disposed = false;
    let hostController = null;
    let hostGlbState = 'loading'; // 'loading' | 'ready' | 'error'
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.load(
      '/models/host.glb',
      (gltf) => {
        if (disposed) {
          gltf.scene?.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
          });
          return;
        }
        try {
          hostController = createHostAvatarController(gltf);
          hostController.setMicEnabled(stateRef.current.hostMicEnabled !== false);
          hostController.root.visible = false;
          scene.add(hostController.root);
          hostGlbState = 'ready';
          updateLayout();
        } catch (err) {
          console.warn('[Studio3D] HostAvatarController init fallback:', err);
          hostGlbState = 'error';
        }
      },
      undefined,
      (err) => {
        if (!disposed) {
          console.warn('[Studio3D] host.glb load fallback:', err?.message || err);
          hostGlbState = 'error';
        }
      }
    );

    // 6 PBR Orbiting Gold Coins around outer flanks
    const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.032, 20);
    const coinRimGeo = new THREE.TorusGeometry(0.15, 0.018, 8, 20);
    const coinMat = new THREE.MeshStandardMaterial({
      color: '#DFB664',
      emissive: '#4A340E',
      emissiveIntensity: 0.22,
      metalness: 0.94,
      roughness: 0.2,
      roughnessMap: brushedMetalMaps.roughnessMap,
    });
    const coinSpecs = [
      { bx: -2.05, by: 0.35, bz: -2.6, rx: 0.18, ry: 0.22, sp: 1.1, ph: 0.0 },
      { bx: -1.85, by: -1.45, bz: -2.9, rx: 0.14, ry: 0.26, sp: 0.9, ph: 1.3 },
      { bx: -2.15, by: 1.85, bz: -3.2, rx: 0.2, ry: 0.18, sp: 1.25, ph: 2.4 },
      { bx: 2.15, by: 1.45, bz: -3.0, rx: 0.16, ry: 0.24, sp: 1.05, ph: 3.1 },
      { bx: 2.02, by: -1.65, bz: -2.7, rx: 0.18, ry: 0.2, sp: 0.95, ph: 4.5 },
      { bx: 1.92, by: -2.55, bz: -2.5, rx: 0.14, ry: 0.28, sp: 1.18, ph: 5.4 },
    ];
    const coinMeshes = coinSpecs.map((spec) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(coinGeo, coinMat);
      body.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(coinRimGeo, coinMat);
      g.add(body, rim);
      g.position.set(spec.bx, spec.by, spec.bz);
      scene.add(g);
      return { group: g, spec };
    });

    const engineBootAt = performance.now();
    const sparks = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);

    function spawnSparks(worldPos, colorHex = '#FFE07D', count = 12) {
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
    // 3D WHEEL OF CHAOS (Unreal-Style Millimeter Engineering)
    // =========================================================
    const wheelAnchor = new THREE.Group();
    wheelAnchor.rotation.x = -0.43; // ~24.5 deg cinematic depth perspective
    wheelAnchor.rotation.y = 0.085;
    scene.add(wheelAnchor);

    const wheelSpinner = new THREE.Group();
    wheelAnchor.add(wheelSpinner);

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy?.() || 8);
    const maxTexSize = renderer.capabilities?.maxTextureSize || 2048;
    const wheelTexSize = maxTexSize >= 4096 ? 4096 : 2048;

    const wheelCanvas = document.createElement('canvas');
    drawWheelCanvas(wheelCanvas, wheelTexSize);
    const wheelTex = new THREE.CanvasTexture(wheelCanvas);
    wheelTex.colorSpace = THREE.SRGBColorSpace;
    wheelTex.generateMipmaps = true;
    wheelTex.minFilter = THREE.LinearMipmapLinearFilter;
    wheelTex.magFilter = THREE.LinearFilter;
    wheelTex.anisotropy = maxAniso;

    const wheelRoughTex = drawWheelRoughnessMap();
    const wheelRadius = 2.18;

    const wheelFace = new THREE.Mesh(
      new THREE.CircleGeometry(wheelRadius, 72),
      new THREE.MeshPhysicalMaterial({
        map: wheelTex,
        roughnessMap: wheelRoughTex,
        color: '#FFFFFF',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.56,
        metalness: 0.12,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
        envMapIntensity: 0.34,
        toneMapped: true,
      })
    );
    wheelFace.position.z = 0.36;
    wheelSpinner.add(wheelFace);

    // 12 Crisp Upright Anti-Glare Sector Decals (never upside-down regardless of wheel rotation!)
    const sectorStep = (Math.PI * 2) / WHEEL_SECTORS.length;
    const labelDecalGeo = new THREE.PlaneGeometry(1.12, 0.35);
    const iconDecalGeo = new THREE.PlaneGeometry(0.32, 0.32);
    const sectorDecals = WHEEL_SECTORS.map((sec, i) => {
      const localTheta = Math.PI / 2 - (i + 0.5) * sectorStep;

      const labelCanvas = document.createElement('canvas');
      drawSectorLabelCanvas(labelCanvas, sec);
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      labelTex.generateMipmaps = true;
      labelTex.minFilter = THREE.LinearMipmapLinearFilter;
      labelTex.magFilter = THREE.LinearFilter;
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
      const rLabel = 1.54;
      labelMesh.position.set(Math.cos(localTheta) * rLabel, Math.sin(localTheta) * rLabel, 0.376);
      labelMesh.rotation.z = localTheta;
      wheelSpinner.add(labelMesh);

      const iconCanvas = document.createElement('canvas');
      drawSectorIconCanvas(iconCanvas, sec);
      const iconTex = new THREE.CanvasTexture(iconCanvas);
      iconTex.colorSpace = THREE.SRGBColorSpace;
      iconTex.generateMipmaps = true;
      iconTex.minFilter = THREE.LinearMipmapLinearFilter;
      iconTex.magFilter = THREE.LinearFilter;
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
      const rIcon = 0.88;
      iconMesh.position.set(Math.cos(localTheta) * rIcon, Math.sin(localTheta) * rIcon, 0.377);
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
    sectorHighlightMesh.position.z = 0.37;
    sectorHighlightMesh.visible = false;
    wheelSpinner.add(sectorHighlightMesh);

    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: '#12182C',
      roughness: 0.30,
      metalness: 0.92,
      roughnessMap: brushedMetalMaps.roughnessMap,
      bumpMap: brushedMetalMaps.bumpMap,
      bumpScale: 0.012,
    });

    const wheelDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius + 0.16, wheelRadius + 0.36, 0.98, 72),
      darkTitaniumMat
    );
    wheelDrum.rotation.x = Math.PI / 2;
    wheelDrum.position.z = -0.18;
    wheelSpinner.add(wheelDrum);

    // Inner dark contact shadow cavity separating rim bezel from disc face
    const shadowGrooveRing = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.01, 0.036, 12, 72),
      new THREE.MeshBasicMaterial({ color: '#03040A', toneMapped: true })
    );
    shadowGrooveRing.position.z = 0.355;
    wheelSpinner.add(shadowGrooveRing);

    // Outer anodized dark-titanium structural ring
    const wheelTitaniumFrame = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.23, 0.088, 20, 72),
      darkTitaniumMat
    );
    wheelTitaniumFrame.position.z = 0.27;
    wheelSpinner.add(wheelTitaniumFrame);

    const goldRimMat = new THREE.MeshStandardMaterial({
      color: '#DFB664',
      emissive: '#221807',
      emissiveIntensity: 0.02,
      roughness: 0.22,
      metalness: 0.94,
      roughnessMap: brushedMetalMaps.roughnessMap,
      bumpMap: brushedMetalMaps.bumpMap,
      bumpScale: 0.01,
    });
    const wheelOuterBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.105, 0.09, 22, 72),
      goldRimMat
    );
    wheelOuterBezel.position.z = 0.31;
    wheelSpinner.add(wheelOuterBezel);

    // Second stepped inner brushed gold bevel lip
    const wheelStepBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.016, 0.044, 16, 72),
      goldRimMat
    );
    wheelStepBezel.position.z = 0.375;
    wheelSpinner.add(wheelStepBezel);

    const wheelMidBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.21, 0.045, 14, 72),
      goldRimMat
    );
    wheelMidBezel.position.z = -0.14;
    wheelSpinner.add(wheelMidBezel);

    const wheelBackBezel = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius + 0.32, 0.066, 14, 72),
      goldRimMat
    );
    wheelBackBezel.position.z = -0.58;
    wheelSpinner.add(wheelBackBezel);

    // 12 Beveled Metallic Spoke Ribs with raised crest
    const spokeLen = wheelRadius - 0.65;
    const spokeGeo = new THREE.BoxGeometry(0.036, spokeLen, 0.036);
    const spokeCrestGeo = new THREE.BoxGeometry(0.014, spokeLen, 0.046);
    const spokeMidR = 0.64 + spokeLen / 2;
    for (let i = 0; i < WHEEL_SECTORS.length; i++) {
      const phi = (i * Math.PI * 2) / WHEEL_SECTORS.length;
      const sx = Math.sin(phi) * spokeMidR;
      const sy = Math.cos(phi) * spokeMidR;

      const spoke = new THREE.Mesh(spokeGeo, goldRimMat);
      spoke.position.set(sx, sy, 0.375);
      spoke.rotation.z = -phi;
      wheelSpinner.add(spoke);

      const crest = new THREE.Mesh(spokeCrestGeo, goldRimMat);
      crest.position.set(sx, sy, 0.382);
      crest.rotation.z = -phi;
      wheelSpinner.add(crest);
    }

    // 24 Volumetric Glass-Domed LED Bulbs in Machined Dark Sockets
    const bulbCount = 24;
    const socketGeo = new THREE.CylinderGeometry(0.06, 0.068, 0.046, 14);
    const bulbGeo = new THREE.SphereGeometry(0.034, 12, 10);
    const glassDomeGeo = new THREE.SphereGeometry(0.046, 12, 10);
    const glassDomeMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    });
    const bulbMeshes = [];
    for (let i = 0; i < bulbCount; i++) {
      const phi = (i * Math.PI * 2) / bulbCount;
      const bx = Math.sin(phi) * (wheelRadius + 0.105);
      const by = Math.cos(phi) * (wheelRadius + 0.105);

      const socket = new THREE.Mesh(socketGeo, darkTitaniumMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(bx, by, 0.384);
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

      const dome = new THREE.Mesh(glassDomeGeo, glassDomeMat);
      dome.position.set(bx, by, 0.412);
      wheelSpinner.add(dome);
    }

    // 12 Turned Chrome Pegs w/ Machined Base Washers on sector borders
    const pegCount = 12;
    const pegWasherGeo = new THREE.CylinderGeometry(0.066, 0.074, 0.028, 16);
    const pegGeo = new THREE.CylinderGeometry(0.04, 0.052, 0.27, 16);
    const pegCapGeo = new THREE.SphereGeometry(0.041, 12, 10);
    const chromePegMat = new THREE.MeshStandardMaterial({
      color: '#F1E8D6',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.14,
      metalness: 0.97,
      roughnessMap: brushedMetalMaps.roughnessMap,
    });
    for (let i = 0; i < pegCount; i++) {
      const phi = (i * Math.PI * 2) / pegCount;
      const px = Math.sin(phi) * (wheelRadius - 0.024);
      const py = Math.cos(phi) * (wheelRadius - 0.024);

      const washer = new THREE.Mesh(pegWasherGeo, goldRimMat);
      washer.rotation.x = Math.PI / 2;
      washer.position.set(px, py, 0.382);
      wheelSpinner.add(washer);

      const peg = new THREE.Mesh(pegGeo, chromePegMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(px, py, 0.43);
      wheelSpinner.add(peg);

      const cap = new THREE.Mesh(pegCapGeo, chromePegMat);
      cap.position.set(px, py, 0.56);
      wheelSpinner.add(cap);
    }

    // Crystal-Clear Zero-Glare Center 3D Medallion
    const medallionGroup = new THREE.Group();
    medallionGroup.position.z = 0.415;
    wheelAnchor.add(medallionGroup);

    const medallionHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.69, 0.19, 48),
      darkTitaniumMat
    );
    medallionHousing.rotation.x = Math.PI / 2;
    medallionGroup.add(medallionHousing);

    const avatarContrastRing = new THREE.Mesh(
      new THREE.RingGeometry(0.555, 0.616, 56),
      new THREE.MeshBasicMaterial({ color: '#03050B', toneMapped: true })
    );
    avatarContrastRing.position.z = 0.104;
    medallionGroup.add(avatarContrastRing);

    const avatarGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.026, 16, 56),
      goldRimMat
    );
    avatarGoldRing.position.z = 0.108;
    medallionGroup.add(avatarGoldRing);

    const avatarFallbackTex = createFallbackAvatarTexture('3D');
    const avatarMat = new THREE.MeshStandardMaterial({
      map: avatarFallbackTex,
      color: '#FFFFFF',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.02,
      toneMapped: true,
    });
    const avatarDisc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 56), avatarMat);
    avatarDisc.position.z = 0.102;
    medallionGroup.add(avatarDisc);

    // Subtle glass catchlight strictly along the outer edge (zero glare over the center face)
    const avatarEdgeGlint = new THREE.Mesh(
      new THREE.RingGeometry(0.525, 0.56, 56),
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      })
    );
    avatarEdgeGlint.position.z = 0.106;
    medallionGroup.add(avatarEdgeGlint);

    const voiceRingMat = new THREE.MeshStandardMaterial({
      color: '#D8B46A',
      emissive: '#B68A3E',
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.9,
    });
    const voiceRing = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.03, 16, 56), voiceRingMat);
    voiceRing.position.z = 0.094;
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
    kingCrownMesh.position.set(0, 1.06, 0.25);
    kingCrownMesh.visible = false;
    medallionGroup.add(kingCrownMesh);

    // Jeweler's Hinged Gold Bracket & Backlit Faceted Ruby Pointer
    const pointerBracketBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.19, 0.16, 20),
      darkTitaniumMat
    );
    pointerBracketBase.rotation.x = Math.PI / 2;
    pointerBracketBase.position.set(0, wheelRadius + 0.25, 0.42);
    wheelAnchor.add(pointerBracketBase);

    const pointerPivot = new THREE.Group();
    pointerPivot.position.set(0, wheelRadius + 0.24, 0.5);
    wheelAnchor.add(pointerPivot);

    const pointerShape = new THREE.Shape();
    pointerShape.moveTo(-0.17, 0.2);
    pointerShape.lineTo(0.17, 0.2);
    pointerShape.lineTo(0, -0.4);
    pointerShape.closePath();
    const pointerGeo = new THREE.ExtrudeGeometry(pointerShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.026,
      bevelSegments: 2,
    });
    const pointerMesh = new THREE.Mesh(pointerGeo, goldRimMat);
    pointerMesh.position.z = -0.055;
    pointerPivot.add(pointerMesh);

    const pointerHingeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.08, 16),
      chromePegMat
    );
    pointerHingeCap.rotation.x = Math.PI / 2;
    pointerHingeCap.position.set(0, 0.11, 0.06);
    pointerPivot.add(pointerHingeCap);

    const pointerRuby = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshPhysicalMaterial({
        color: '#FF2A54',
        emissive: '#E11D48',
        emissiveIntensity: 1.7,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
      })
    );
    pointerRuby.scale.set(0.95, 1.35, 0.85);
    pointerRuby.position.set(0, -0.05, 0.068);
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
        const child = boardGroup.children[0];
        boardGroup.remove(child);
      }
      tileMeshes.length = 0;

      const twoRows = len > 8;
      const row1Count = twoRows ? Math.ceil(len / 2) : len;
      const row2Count = twoRows ? len - row1Count : 0;
      const maxCols = Math.max(row1Count, row2Count);

      const safeW = Math.max(1.6, availBoardW * 0.96);
      const safeH = Math.max(0.44, availBoardH * (twoRows ? 0.78 : 0.86));
      const gap = 0.07;
      const tileSizeByW = (safeW - gap * (maxCols - 1)) / maxCols;
      const tileSizeByH = twoRows ? (safeH - gap * 1.12) / 2 : safeH;
      const tileSize = Math.max(0.27, Math.min(0.94, tileSizeByW, tileSizeByH));

      const frameShape = createRoundedSquareShape(tileSize, tileSize * 0.14);
      const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
        depth: tileSize * 0.22,
        bevelEnabled: true,
        bevelThickness: tileSize * 0.04,
        bevelSize: tileSize * 0.035,
        bevelSegments: 2,
      });
      frameGeo.center();

      const ledEdgesGeo = new THREE.EdgesGeometry(frameGeo, 24);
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

        const ledMat = new THREE.LineBasicMaterial({
          color: isOpen ? '#F6E2B3' : '#314068',
          transparent: true,
          opacity: isOpen ? 0.82 : 0.42,
        });
        const ledBorder = new THREE.LineSegments(ledEdgesGeo, ledMat);
        ledBorder.scale.setScalar(1.008);
        tileGroup.add(ledBorder);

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
          ledMat,
          frontPlate,
          backPlate,
          revealed: isOpen,
          letter: letters[i],
          targetRotY: isOpen ? Math.PI : 0,
          currentRotY: isOpen ? Math.PI : 0,
          rotVel: 0,
          popZ: 0,
          shimmer: 0,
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

      // Full projected wheel height incl. top ruby bracket & tilted rim (~5.26 units)
      const hasMascot = (stateRef.current.mascotType || 'custom_glb') !== 'off';
      const wheelShiftX = hasMascot ? -Math.min(0.42, viewWidth * 0.088) : 0;
      const wheelDiameterH = 5.26;
      const wheelDiameterW = wheelRadius * 2 + 0.56;
      const wheelScale = Math.max(
        0.36,
        Math.min(
          (wheelSlot.maxH * 0.95) / wheelDiameterH,
          (wheelSlot.maxW * (hasMascot ? 0.78 : 0.97)) / wheelDiameterW
        )
      );
      wheelAnchor.position.set(wheelShiftX, wheelWorldY - 0.04 * wheelScale, 0);
      wheelAnchor.scale.setScalar(wheelScale);

      // Stand full-body 3D host/mascot on shared obsidian podium beside the wheel (ZERO sector overlap!)
      const wheelScreenR = wheelRadius * wheelScale;
      const mascotScale = Math.max(0.4, Math.min(0.55, wheelScale * 0.88));
      const hostUserScale = Math.max(0.6, Math.min(1.8, Number(stateRef.current.hostScale ?? 1.0)));
      const hostVisualScale = Math.max(0.66, Math.min(1.56, wheelScale * 1.46)) * hostUserScale;
      const hostUserOffsetY = Math.max(-0.5, Math.min(0.5, Number(stateRef.current.hostOffsetY ?? 0)));

      const safeMinRight = wheelShiftX + wheelScreenR + 0.23 * Math.max(mascotScale, hostVisualScale * 0.55) + 0.14;
      const safeMaxRight = Math.max(safeMinRight + 0.14, viewWidth * 0.42 - 0.1 * mascotScale);
      const wingCenter = Math.min(safeMaxRight, safeMinRight + 0.12);

      mascotWalk.scale = mascotScale;
      mascotWalk.hostScale = hostVisualScale;
      mascotWalk.hostOffsetY = hostUserOffsetY;
      mascotWalk.floorY = wheelAnchor.position.y - wheelScreenR * 1.05;
      mascotWalk.wingMinX = Math.max(safeMinRight, wingCenter - 0.12);
      mascotWalk.wingMaxX = safeMaxRight;
      mascotWalk.rightX = wingCenter;
      mascotWalk.leftX = safeMinRight;
      mascotWalk.frontZ = 0.92 * wheelScale;
      mascotWalk.hostX = Math.max(safeMinRight + 0.02, Math.min(viewWidth * 0.36, wingCenter + 0.03));

      podiumGroup.position.set(0, mascotWalk.floorY, 0);
      wheelContactShadow.position.set(wheelShiftX, 0.014, 0.04);
      wheelContactShadow.scale.setScalar(wheelScale * 1.52);

      if (!mascotWalk.initialized) {
        mascotWalk.x = wingCenter;
        mascotWalk.targetX = wingCenter;
        mascotWalk.z = mascotWalk.frontZ;
        mascotWalk.initialized = true;
      } else {
        mascotWalk.x = Math.max(mascotWalk.wingMinX, Math.min(mascotWalk.wingMaxX, mascotWalk.x));
      }
      mascotRig.root.position.set(mascotWalk.x, mascotWalk.floorY, mascotWalk.z);
      mascotRig.root.scale.setScalar(mascotScale);
      mascotFillLight.position.set(
        mascotWalk.x - 0.35,
        mascotWalk.floorY + 1.25 * mascotScale,
        mascotWalk.z + 2.1
      );
      mascotRimLight.position.set(
        mascotWalk.x + 0.95,
        mascotWalk.floorY + 1.65 * mascotScale,
        mascotWalk.z - 0.95
      );

      if (hostController) {
        const hx = mascotWalk.hostX;
        const hy = mascotWalk.floorY + hostUserOffsetY;
        const hz = mascotWalk.frontZ + 0.06;
        hostController.root.position.set(hx, hy, hz);
        hostController.root.scale.setScalar(hostVisualScale);

        const faceH = 1.44 * hostVisualScale;
        hostKeyLight.position.set(hx - 1.45, hy + faceH + 0.55, hz + 2.35);
        hostKeyLight.target.position.set(hx, hy + faceH, hz);
        hostKeyLight.target.updateMatrixWorld();
        hostRimLight.position.set(hx + 1.05, hy + faceH + 0.25, hz - 1.15);
        hostGoldRimLight.position.set(hx - 0.95, hy + faceH + 0.15, hz - 1.1);
        hostFillBounceLight.position.set(hx - 0.1, hy + 0.28 * hostVisualScale, hz + 1.45);
        hostKingSpotLight.position.set(hx, hy + 2.45 * hostVisualScale, hz + 0.45);
        hostKingSpotLight.target.position.set(hx, hy + faceH * 0.78, hz);
        hostKingSpotLight.target.updateMatrixWorld();
      }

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
      let newlyRevealedAfterBoot = false;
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
          tile.shimmer = 0;
          tile.group.rotation.y = 0;
          tile.frameMesh.material = closedBevelMat;
          tile.frontPlate.material.map = getCachedTileTexture('', false, isGold);
          tile.frontPlate.material.needsUpdate = true;
        } else if (shouldOpen && (!tile.revealed || tile.letter !== ch)) {
          tile.revealed = true;
          tile.letter = ch;
          tile.targetRotY = Math.PI;
          tile.rotVel = -3.4; // crisp micro-windup before 180-deg overshoot flip
          tile.popZ = 0.58;
          tile.shimmer = 1.0;
          tile.frameMesh.material = openGoldBevelMat;
          tile.backPlate.material.map = getCachedTileTexture(ch, true, isGold);
          tile.backPlate.material.needsUpdate = true;

          if (performance.now() - engineBootAt > 1200) {
            newlyRevealedAfterBoot = true;
            const worldPos = new THREE.Vector3();
            tile.group.getWorldPosition(worldPos);
            spawnSparks(worldPos, '#FFE07D', 8);
          }
        } else if (shouldOpen && isGold) {
          tile.backPlate.material.map = getCachedTileTexture(ch, true, true);
          tile.backPlate.material.needsUpdate = true;
        }
      });
      if (newlyRevealedAfterBoot) {
        hostController?.notifyLetterReveal();
      }
    }

    // Explicitly wait for Montserrat + Unbounded + Manrope before re-rendering canvas textures!
    if (document.fonts?.load) {
      Promise.all([
        document.fonts.load('900 112px "Montserrat"').catch(() => {}),
        document.fonts.load('800 264px "Unbounded"').catch(() => {}),
        document.fonts.load('600 18px "Manrope"').catch(() => {}),
        document.fonts.ready,
      ]).then(() => {
        drawWheelCanvas(wheelCanvas, wheelTexSize);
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
    let mascotEyebrowTimer = 0;
    let mascotGiftTimer = 0;
    let mascotBankruptTimer = 0;
    let mascotKingTimer = 0;
    let mascotSpeakTestTimer = 0;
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
          mascotBankruptTimer = 2.8;
          cameraShake = 0.34;
          camPunchZ = 0.55;
          spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 7.0);
          spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 34);
        } else if (event.payload.outcomeVisual === 'jackpot') {
          goldFlashTimer = 2.4;
          mascotKingTimer = Math.max(mascotKingTimer, 3.8);
          mascotGiftTimer = Math.max(mascotGiftTimer, 3.2);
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
        mascotGiftTimer = Math.max(mascotGiftTimer, 2.8);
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
        mascotBankruptTimer = Math.max(mascotBankruptTimer, 2.0);
        spawnShockwave(new THREE.Vector3(0, boardWorldY, 0.6), '#C084FC', 6.8);
        spawnSparks(new THREE.Vector3(0, boardWorldY, 0.4), '#C084FC', 36);
        soundEngine.playAirhorn();
      } else if (event.type === 'GOD_MODE') {
        cameraShake = 0.34;
        camPunchZ = 0.55;
        goldFlashTimer = 3.2;
        mascotKingTimer = Math.max(mascotKingTimer, 4.2);
        mascotGiftTimer = Math.max(mascotGiftTimer, 3.5);
        spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 8.0);
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.6), '#FFE07D', 44);
        spawnConfetti(140, true);
        soundEngine.playGodMode();
      } else if (event.type === 'ROUND_WIN') {
        cameraShake = 0.24;
        camPunchZ = 0.4;
        goldFlashTimer = 2.5;
        mascotGiftTimer = Math.max(mascotGiftTimer, 3.4);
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
        mascotGiftTimer = Math.max(mascotGiftTimer, 2.2);
        spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.6), '#FFE07D', 5.2);
        spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.5), '#FFE07D', 24);
      } else if (eff === 'boom') {
        cameraShake = 0.26;
        camPunchZ = 0.38;
        mascotEyebrowTimer = Math.max(mascotEyebrowTimer, 1.8);
        spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.6), '#FF2A54', 5.4);
        spawnSparks(new THREE.Vector3(0, 0, 1.5), '#FF2A54', 22);
      }
    }

    function triggerLikeExplosion() {
      cameraShake = 0.22;
      camPunchZ = 0.42;
      goldFlashTimer = 1.8;
      mascotGiftTimer = Math.max(mascotGiftTimer, 2.6);
      spawnShockwave(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 6.8);
      spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FFE07D', 28);
      spawnSparks(new THREE.Vector3(0, wheelWorldY, 0.7), '#FF2A54', 16);
    }

    function triggerMascotReaction(kind) {
      if (kind === 'miss' || kind === 'sceptic') {
        mascotEyebrowTimer = 2.6;
        hostController?.triggerOneShot('sceptic', 2.8);
      } else if (kind === 'gift' || kind === 'dance') {
        mascotGiftTimer = Math.max(mascotGiftTimer, 3.4);
        hostController?.triggerOneShot('dance', 3.4);
      } else if (kind === 'king') {
        mascotKingTimer = 3.8;
        hostController?.triggerOneShot('king', 3.8);
      } else if (kind === 'bankrupt' || kind === 'shock') {
        mascotBankruptTimer = 2.8;
        hostController?.triggerOneShot('shock', 3.0);
      } else if (kind === 'talk') {
        mascotSpeakTestTimer = 3.8;
        hostController?.triggerOneShot('talk', 3.8);
      } else if (kind === 'walk') {
        hostController?.triggerOneShot('walk', 3.6);
      }
    }

    function setHostMicEnabled(enabled) {
      hostController?.setMicEnabled(enabled !== false);
    }

    apiRef.current = {
      updateLayout,
      syncBoardState,
      updateSpinnerAvatar,
      triggerEventVisuals,
      triggerMemeVisuals,
      triggerLikeExplosion,
      triggerMascotReaction,
      setHostMicEnabled,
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
            const topWorld = new THREE.Vector3(
              wheelAnchor.position.x,
              wheelWorldY + wheelRadius * wheelAnchor.scale.y * 0.86,
              0.65
            );
            spawnSparks(topWorld, '#F5DCA0', omega > 9 ? 5 : 2);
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
          const impactOrigin = new THREE.Vector3(wheelAnchor.position.x, wheelWorldY, 0.72);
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

      // 4. Spring Overshoot 3D Beveled Tile Flip Physics + Inner LED Perimeter Shimmer
      for (const tile of tileMeshes) {
        const springF = (tile.targetRotY - tile.currentRotY) * 95 - tile.rotVel * 10.5;
        tile.rotVel += springF * dt;
        tile.currentRotY += tile.rotVel * dt;
        tile.popZ += (0 - tile.popZ) * Math.min(1, dt * 8);
        tile.group.rotation.y = tile.currentRotY;
        tile.group.position.z = tile.popZ;

        if (tile.ledMat) {
          if (tile.shimmer > 0) {
            tile.shimmer = Math.max(0, tile.shimmer - dt * 1.4);
            tile.ledMat.color.set(tile.shimmer > 0.5 ? '#38BDF8' : '#FFE07D');
            tile.ledMat.opacity = 0.72 + tile.shimmer * 0.28;
          } else if (isBlitz) {
            const p = 0.5 + 0.5 * Math.sin(tSec * 7.5);
            tile.ledMat.color.set('#FF2A54');
            tile.ledMat.opacity = 0.45 + p * 0.48;
          } else if (isFever) {
            tile.ledMat.color.set('#F59E0B');
            tile.ledMat.opacity = 0.75;
          } else if (tile.revealed) {
            tile.ledMat.color.set(isGold ? '#FFE07D' : '#D8B46A');
            tile.ledMat.opacity = 0.76;
          } else {
            tile.ledMat.color.set('#2E3C66');
            tile.ledMat.opacity = 0.42;
          }
        }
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

      // 7b. Orbiting PBR Gold Coins & Full-Body Living 3D Host / Mascot Choreography
      if (mascotEyebrowTimer > 0) mascotEyebrowTimer = Math.max(0, mascotEyebrowTimer - dt);
      if (mascotGiftTimer > 0) mascotGiftTimer = Math.max(0, mascotGiftTimer - dt);
      if (mascotBankruptTimer > 0) mascotBankruptTimer = Math.max(0, mascotBankruptTimer - dt);
      if (mascotKingTimer > 0) mascotKingTimer = Math.max(0, mascotKingTimer - dt);
      if (mascotSpeakTestTimer > 0) mascotSpeakTestTimer = Math.max(0, mascotSpeakTestTimer - dt);

      const activeMascotType = stateRef.current.mascotType || 'custom_glb';
      const mascotOn = activeMascotType !== 'off';
      const wantGlbHost = activeMascotType === 'custom_glb';
      const glbHostReady = Boolean(hostController && hostGlbState === 'ready');
      const useGlbHost = mascotOn && wantGlbHost && glbHostReady;
      const useProceduralMascot = mascotOn && (!wantGlbHost || hostGlbState === 'error');

      mascotRig.root.visible = useProceduralMascot;
      mascotRimLight.visible = useProceduralMascot;
      mascotFillLight.visible = useProceduralMascot;

      if (hostController) hostController.root.visible = useGlbHost;
      hostKeyLight.visible = useGlbHost;
      hostRimLight.visible = useGlbHost;
      hostGoldRimLight.visible = useGlbHost;
      hostFillBounceLight.visible = useGlbHost;
      hostKingSpotLight.visible = useGlbHost;

      if (!isReduced) {
        const coinSpin = spinAnim.active || mascotGiftTimer > 0 || isFever || isBlitz ? 3.8 : 1.35;
        for (let i = 0; i < coinMeshes.length; i++) {
          const c = coinMeshes[i];
          const s = c.spec;
          c.group.visible = isFever || isGold;
          if (!c.group.visible) continue;
          const phase = tSec * s.sp + s.ph;
          c.group.position.set(
            s.bx + Math.cos(phase) * s.rx,
            s.by + Math.sin(phase * 1.15) * s.ry,
            s.bz
          );
          c.group.rotation.y += dt * coinSpin;
          c.group.rotation.z = Math.sin(phase) * 0.25;
        }
      } else {
        for (let i = 0; i < coinMeshes.length; i++) coinMeshes[i].group.visible = false;
      }

      if (useGlbHost) {
        const isAngry = mascotBankruptTimer > 0;
        const isKingState = isGold || mascotKingTimer > 0;
        const isHypedGift = mascotGiftTimer > 0;
        const isEyebrow = mascotEyebrowTimer > 0;
        const rawHostVoice = Math.max(0, Math.min(1, Number(hostVoiceLevelRef?.current ?? 0)));
        const rawLip =
          stateRef.current.mascotSpeaking || mascotSpeakTestTimer > 0
            ? Math.max(0, Math.min(1, Number(mascotLipLevelRef?.current ?? 0)))
            : 0;
        mascotWalk.smoothedLip += (rawLip - mascotWalk.smoothedLip) * Math.min(1, dt * 26);
        const isSpeaking =
          Boolean(stateRef.current.mascotSpeaking) ||
          Boolean(stateRef.current.mascotSpeechActive) ||
          mascotSpeakTestTimer > 0 ||
          mascotWalk.smoothedLip > 0.03;

        hostController.setMicEnabled(stateRef.current.hostMicEnabled !== false);
        hostController.update(dt, {
          tSec,
          isSpeaking,
          isSpinning: spinAnim.active,
          isKing: isKingState,
          isGift: isHypedGift,
          isShock: isAngry,
          isSceptic: isEyebrow,
          musicPlaying: Boolean(stateRef.current.musicPlaying),
          lipLevel: mascotWalk.smoothedLip,
          voiceLevel: rawHostVoice,
          reducedMotion: isReduced,
          userYawRad: THREE.MathUtils.degToRad(Number(stateRef.current.hostYawDeg || 0)),
          maxPatrolSpan: 0.22,
        });

        // Cinematic rim/spotlight mood adaptation without overexposing skin
        hostKingSpotLight.intensity = THREE.MathUtils.damp(
          hostKingSpotLight.intensity,
          isKingState ? 5.6 : 0,
          7.5,
          dt
        );
        hostRimLight.color.set(isAngry ? '#FF2A54' : isKingState ? '#FFE07D' : '#7DD3FC');
        hostRimLight.intensity = isAngry ? 6.4 : isHypedGift || isKingState ? 5.4 : 4.2;

        container.dataset.hostGlb = hostGlbState;
        container.dataset.hostState = hostController.getState();
        container.dataset.hostJaw = (
          hostController.model?.getObjectByName('avaturn_body')?.morphTargetInfluences?.[0] ?? 0
        ).toFixed(3);
      } else {
        container.dataset.hostGlb = hostGlbState;
        container.dataset.hostState = activeMascotType;
      }

      if (useProceduralMascot) {
        mascotRig.variants.moai.visible = activeMascotType === 'moai' || (wantGlbHost && hostGlbState === 'error');
        mascotRig.variants.skull.visible = activeMascotType === 'skull';
        mascotRig.variants.cat.visible = activeMascotType === 'cat';

        const isAngry = mascotBankruptTimer > 0;
        const isHypedGift = mascotGiftTimer > 0;
        const isEyebrow = mascotEyebrowTimer > 0;
        const rawLip =
          stateRef.current.mascotSpeaking
            ? Math.max(0, Math.min(1, mascotLipLevelRef?.current ?? 0))
            : 0;
        mascotWalk.smoothedLip += (rawLip - mascotWalk.smoothedLip) * Math.min(1, dt * 26);
        const isSpeaking =
          Boolean(stateRef.current.mascotSpeaking) ||
          Boolean(stateRef.current.mascotSpeechActive) ||
          mascotWalk.smoothedLip > 0.03;

        // Stage choreography strictly on dedicated Right Podium Wing (never crossing wheel sectors)
        const busyAction = spinAnim.active || isAngry || isHypedGift || isEyebrow || isSpeaking;
        const wingMid = (mascotWalk.wingMinX + mascotWalk.wingMaxX) * 0.5;
        if (busyAction || isReduced) {
          mascotWalk.targetX = wingMid;
        } else {
          mascotWalk.patrolTimer += dt;
          if (mascotWalk.patrolTimer > 4.6) {
            mascotWalk.patrolTimer = 0;
            mascotWalk.patrolSide = mascotWalk.patrolSide >= 0 ? -1 : 1;
          }
          const wingHalf = Math.max(0.06, (mascotWalk.wingMaxX - mascotWalk.wingMinX) * 0.45);
          mascotWalk.targetX =
            mascotWalk.patrolSide >= 0 ? wingMid + wingHalf : wingMid - wingHalf;
        }

        const dxWalk = mascotWalk.targetX - mascotWalk.x;
        const distWalk = Math.abs(dxWalk);
        const walkSpeed = spinAnim.active || isHypedGift ? 1.45 : 0.42;
        let stepMoveX = 0;
        if (!isReduced && distWalk > 0.025) {
          const maxStep = walkSpeed * dt;
          stepMoveX = Math.sign(dxWalk) * Math.min(distWalk, maxStep);
          mascotWalk.x += stepMoveX;
        } else {
          mascotWalk.x += dxWalk * Math.min(1, dt * 8);
        }

        const walkActive = !isReduced && Math.abs(stepMoveX) > 0.0012;
        mascotWalk.walkIntensity += ((walkActive ? 1 : 0) - mascotWalk.walkIntensity) * Math.min(1, dt * 9);
        if (walkActive) {
          mascotWalk.walkPhase += dt * (spinAnim.active || isHypedGift ? 10.5 : 7.2);
        }

        const stepForwardZ = (spinAnim.active || isSpeaking ? 0.16 : 0) + Math.sin(tSec * 0.7) * 0.04;
        const targetZ = mascotWalk.frontZ + stepForwardZ;
        mascotWalk.z += (targetZ - mascotWalk.z) * Math.min(1, dt * 7);

        // Always face toward camera or wheel cleanly from right flank
        const targetYaw = spinAnim.active
          ? -0.58
          : isSpeaking || isEyebrow || isHypedGift || isAngry
            ? -0.26
            : -0.34 + Math.sin(tSec * 0.55) * 0.08;
        mascotWalk.facingYaw += (targetYaw - mascotWalk.facingYaw) * Math.min(1, dt * 7.5);

        // Vertical beat bob, walk step bounce & victory jump
        const beatBob = !isReduced
          ? stateRef.current.musicPlaying
            ? Math.abs(Math.sin(tSec * 4.4)) * 0.055
            : Math.sin(tSec * 1.9) * 0.024
          : 0;
        const walkStepBob = Math.abs(Math.sin(mascotWalk.walkPhase)) * 0.075 * mascotWalk.walkIntensity;
        const giftJump = isHypedGift && !isReduced ? Math.abs(Math.sin(tSec * 8.2)) * 0.22 : 0;
        const bankruptShake = isAngry && !isReduced ? Math.sin(tSec * 34) * 0.07 : 0;

        mascotRig.root.position.set(mascotWalk.x + bankruptShake, mascotWalk.floorY, mascotWalk.z);
        mascotRig.root.rotation.y = mascotWalk.facingYaw;
        mascotRig.bodyPivot.position.y = walkStepBob + giftJump + beatBob * 0.45;

        // Contact shadow shrinks softly when jumping
        const jumpShadowScale = Math.max(0.62, 1 - (giftJump + walkStepBob) * 0.9);
        mascotRig.contactShadow.scale.setScalar(jumpShadowScale);

        // Articulated Legs & Knees Walk Kinematics
        const wSin = Math.sin(mascotWalk.walkPhase) * mascotWalk.walkIntensity;
        const wCos = Math.cos(mascotWalk.walkPhase) * mascotWalk.walkIntensity;
        const targetLHipX = isHypedGift && !isReduced ? -0.24 - Math.sin(tSec * 8.2) * 0.25 : wSin * 0.62;
        const targetRHipX = isHypedGift && !isReduced ? -0.24 + Math.sin(tSec * 8.2) * 0.25 : -wSin * 0.62;
        const targetLKneeX = isHypedGift
          ? 0.45
          : Math.max(0, -wCos * 0.68) * mascotWalk.walkIntensity;
        const targetRKneeX = isHypedGift
          ? 0.45
          : Math.max(0, wCos * 0.68) * mascotWalk.walkIntensity;

        mascotRig.leftHip.rotation.x += (targetLHipX - mascotRig.leftHip.rotation.x) * Math.min(1, dt * 14);
        mascotRig.rightHip.rotation.x += (targetRHipX - mascotRig.rightHip.rotation.x) * Math.min(1, dt * 14);
        mascotRig.leftKnee.rotation.x += (targetLKneeX - mascotRig.leftKnee.rotation.x) * Math.min(1, dt * 14);
        mascotRig.rightKnee.rotation.x += (targetRKneeX - mascotRig.rightKnee.rotation.x) * Math.min(1, dt * 14);

        // Articulated Arms & Showman Retro Microphone Pose
        let targetLShX = -wSin * 0.48;
        let targetLShZ = 0.14;
        let targetLElbX = -0.22 - Math.abs(wSin) * 0.2;
        let targetRShX = wSin * 0.34 - 0.18;
        let targetRShZ = -0.14;
        let targetRElbX = -0.58;

        if (isAngry) {
          targetLShX = -2.25;
          targetLShZ = 0.48;
          targetLElbX = -0.35;
          targetRShX = -2.18;
          targetRShZ = -0.45;
          targetRElbX = -0.42;
        } else if (isHypedGift && !isReduced) {
          targetLShX = -2.05 + Math.sin(tSec * 12) * 0.38;
          targetLShZ = 0.36;
          targetLElbX = -0.45;
          targetRShX = -0.95 + Math.cos(tSec * 8.2) * 0.2;
          targetRShZ = -0.2;
          targetRElbX = -1.15;
        } else if (isSpeaking && !isReduced) {
          // Bring golden microphone right near mouth while free left arm emphasizes points!
          targetRShX = -0.96 + Math.sin(tSec * 5.2) * 0.08;
          targetRShZ = 0.22;
          targetRElbX = -1.28;
          targetLShX = -0.62 + Math.sin(tSec * 6.5) * 0.34;
          targetLShZ = 0.28 + Math.cos(tSec * 4.4) * 0.14;
          targetLElbX = -0.82 - Math.sin(tSec * 6.5) * 0.26;
        } else if (isEyebrow) {
          targetLShX = -0.35;
          targetLShZ = 0.22;
          targetLElbX = -0.85;
          targetRShX = -0.25;
          targetRShZ = -0.14;
          targetRElbX = -0.68;
        } else if (spinAnim.active) {
          targetLShX = -0.45;
          targetLShZ = 0.24;
          targetRShX = -0.58;
          targetRElbX = -0.92;
        }

        mascotRig.leftShoulder.rotation.x += (targetLShX - mascotRig.leftShoulder.rotation.x) * Math.min(1, dt * 11);
        mascotRig.leftShoulder.rotation.z += (targetLShZ - mascotRig.leftShoulder.rotation.z) * Math.min(1, dt * 11);
        mascotRig.leftElbow.rotation.x += (targetLElbX - mascotRig.leftElbow.rotation.x) * Math.min(1, dt * 11);
        mascotRig.rightShoulder.rotation.x += (targetRShX - mascotRig.rightShoulder.rotation.x) * Math.min(1, dt * 12);
        mascotRig.rightShoulder.rotation.z += (targetRShZ - mascotRig.rightShoulder.rotation.z) * Math.min(1, dt * 12);
        mascotRig.rightElbow.rotation.x += (targetRElbX - mascotRig.rightElbow.rotation.x) * Math.min(1, dt * 12);

        // Torso & Head Expressiveness
        const targetTorsoLean = spinAnim.active ? 0.14 : isSpeaking ? -0.04 : 0;
        mascotRig.torsoGroup.rotation.x += (targetTorsoLean - mascotRig.torsoGroup.rotation.x) * Math.min(1, dt * 8);
        mascotRig.torsoGroup.rotation.z = -wSin * 0.04;

        const targetHeadRotY = spinAnim.active
          ? -0.24
          : isEyebrow
            ? 0.14 + Math.sin(tSec * 9) * 0.08
            : isSpeaking
              ? Math.sin(tSec * 3.1) * 0.1
              : Math.sin(tSec * 0.85) * 0.09;
        const targetHeadRotZ = isEyebrow ? -0.11 : bankruptShake * 1.1;
        const targetHeadRotX = spinAnim.active ? 0.06 : isAngry ? -0.09 : beatBob * 0.6;

        mascotRig.headGroup.rotation.y += (targetHeadRotY - mascotRig.headGroup.rotation.y) * Math.min(1, dt * 8);
        mascotRig.headGroup.rotation.z += (targetHeadRotZ - mascotRig.headGroup.rotation.z) * Math.min(1, dt * 10);
        mascotRig.headGroup.rotation.x += (targetHeadRotX - mascotRig.headGroup.rotation.x) * Math.min(1, dt * 8);

        // Rotating ruby-gold crown above head
        for (const cg of mascotRig.crowns) {
          if (!isReduced) cg.rotation.y += dt * (isHypedGift ? 3.2 : 1.15);
          cg.position.y = cg.userData.baseY + beatBob * 0.35;
        }

        // Rock Eyebrow Raise on miss / repeat open letter
        const targetRBrowLift = isEyebrow ? 0.16 : isAngry ? -0.03 : 0;
        const targetRBrowRot = isEyebrow ? 0.3 : isAngry ? -0.22 : 0;
        const targetLBrowLift = isEyebrow ? -0.03 : isAngry ? -0.03 : 0;
        const targetLBrowRot = isEyebrow ? 0.12 : isAngry ? 0.22 : 0;
        for (const rb of mascotRig.rightBrows) {
          rb.position.y += ((rb.userData.baseY + targetRBrowLift) - rb.position.y) * Math.min(1, dt * 14);
          rb.rotation.z += (targetRBrowRot - rb.rotation.z) * Math.min(1, dt * 14);
        }
        for (const lb of mascotRig.leftBrows) {
          lb.position.y += ((lb.userData.baseY + targetLBrowLift) - lb.position.y) * Math.min(1, dt * 14);
          lb.rotation.z += (targetLBrowRot - lb.rotation.z) * Math.min(1, dt * 14);
        }

        // Lip-Sync & Bankrupt jaw-drop shock
        const targetJawRot = isAngry
          ? 0.68
          : mascotWalk.smoothedLip > 0.02
            ? 0.06 + mascotWalk.smoothedLip * 0.56
            : isHypedGift
              ? 0.14
              : 0;
        for (const jw of mascotRig.jaws) {
          jw.rotation.x += (targetJawRot - jw.rotation.x) * Math.min(1, dt * 22);
        }

        // Sliding 3D Thug Life Shades on Gift / Round Win
        for (const sg of mascotRig.shades) {
          const restY = sg.userData.restY;
          if (isHypedGift) {
            sg.visible = true;
            sg.position.y += (restY - sg.position.y) * Math.min(1, dt * 11);
          } else if (sg.visible) {
            sg.position.y += ((restY + 0.52) - sg.position.y) * Math.min(1, dt * 9);
            if (sg.position.y > restY + 0.48) sg.visible = false;
          }
        }

        // Eye tracking & Bankrupt crimson glare
        const lookWheelFactor = spinAnim.active ? 1 : Math.sin(tSec * 1.1) > 0.2 ? 0.7 : 0;
        const eyeOffsetX = -0.022 - lookWheelFactor * 0.015;
        const eyeOffsetY = 0.022 - lookWheelFactor * 0.045;
        for (const ep of mascotRig.eyes) {
          ep.lEye.position.x = ep.baseLx + eyeOffsetX;
          ep.rEye.position.x = ep.baseRx + eyeOffsetX;
          ep.lEye.position.y = ep.baseY + eyeOffsetY;
          ep.rEye.position.y = ep.baseY + eyeOffsetY;
        }
        for (const em of mascotRig.eyeMats) {
          if (isAngry) {
            em.mat.color.set('#FF2A54');
            em.mat.emissive.set('#FF2A54');
            em.mat.emissiveIntensity = 2.2;
          } else {
            em.mat.color.set(em.baseColor);
            em.mat.emissive.set(em.baseColor);
            em.mat.emissiveIntensity = isHypedGift ? 1.85 : 1.35;
          }
        }

        mascotFillLight.position.set(
          mascotWalk.x - 0.35,
          mascotWalk.floorY + 1.25 * mascotWalk.scale,
          mascotWalk.z + 2.1
        );
        mascotRimLight.position.set(
          mascotWalk.x + 0.95,
          mascotWalk.floorY + 1.65 * mascotWalk.scale,
          mascotWalk.z - 0.95
        );
        mascotRimLight.color.set(isAngry ? '#FF2A54' : isHypedGift ? '#FFE07D' : '#F2C879');
        mascotRimLight.intensity = isAngry ? 7.2 : isHypedGift ? 6.4 : 4.8;
      }

      // 8. Dynamic Camera Choreography (Wheel advances forward without shifting board tiles into HUD)
      const camTargetZ = spinAnim.active ? BASE_CAM_Z * 0.965 : BASE_CAM_Z;
      const wheelPopZ = spinAnim.active ? 0.34 : 0;
      wheelAnchor.position.z += (wheelPopZ - wheelAnchor.position.z) * Math.min(1, dt * 5.0);

      camPosZ += (camTargetZ - camPosZ) * Math.min(1, dt * 4.5);
      camPosY += (BASE_CAM_Y - camPosY) * Math.min(1, dt * 4.5);
      camLookY += (0.0 - camLookY) * Math.min(1, dt * 4.5);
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
      disposed = true;
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(rafLayout);
      ro.disconnect();
      tileCanvasMap.forEach((v) => v.tex.dispose());
      sectorDecals.forEach((d) => {
        d.labelTex.dispose();
        d.iconTex.dispose();
      });
      wheelTex.dispose();
      wheelRoughTex.dispose();
      brushedMetalMaps.roughnessMap.dispose();
      brushedMetalMaps.bumpMap.dispose();
      coinGeo.dispose();
      coinRimGeo.dispose();
      coinMat.dispose();
      floorGlowTex.dispose();
      beamAlphaTex.dispose();
      bokehTex.dispose();
      podiumAlphaTex.dispose();
      wheelShadowTex.dispose();
      avatarFallbackTex.dispose();
      mascotRig.shadowTex?.dispose();
      mascotRig.stoneBumpTex?.dispose();
      hostController?.dispose();
      dracoLoader.dispose();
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
  }, [layoutKey, mascotType, hostScale, hostYawDeg, hostOffsetY]);

  useEffect(() => {
    apiRef.current?.setHostMicEnabled(hostMicEnabled);
  }, [hostMicEnabled]);

  useEffect(() => {
    if (activeHostAction?.action) {
      apiRef.current?.triggerMascotReaction(activeHostAction.action);
    }
  }, [activeHostAction]);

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

  const prevMissTsRef = useRef(lastMissTs);
  useEffect(() => {
    if (lastMissTs && lastMissTs !== prevMissTsRef.current) {
      prevMissTsRef.current = lastMissTs;
      apiRef.current?.triggerMascotReaction('miss');
    }
  }, [lastMissTs]);

  const prevWrongStreakRef = useRef(wrongStreak);
  useEffect(() => {
    if (wrongStreak >= 2 && wrongStreak !== prevWrongStreakRef.current) {
      apiRef.current?.triggerMascotReaction('miss');
    }
    prevWrongStreakRef.current = wrongStreak;
  }, [wrongStreak]);

  const prevGiftTsRef = useRef(lastGiftTs);
  useEffect(() => {
    if (lastGiftTs && lastGiftTs !== prevGiftTsRef.current) {
      prevGiftTsRef.current = lastGiftTs;
      apiRef.current?.triggerMascotReaction('gift');
    }
  }, [lastGiftTs]);

  const prevBankruptTsRef = useRef(lastBankruptTs);
  useEffect(() => {
    if (lastBankruptTs && lastBankruptTs !== prevBankruptTsRef.current) {
      prevBankruptTsRef.current = lastBankruptTs;
      apiRef.current?.triggerMascotReaction('bankrupt');
    }
  }, [lastBankruptTs]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 z-0 pointer-events-none select-none"
      aria-hidden="true"
    />
  );
}
