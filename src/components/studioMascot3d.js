import * as THREE from 'three';

export function createBokehParticleTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 248, 224, 1)');
  grad.addColorStop(0.28, 'rgba(245, 220, 160, 0.86)');
  grad.addColorStop(0.62, 'rgba(212, 166, 74, 0.25)');
  grad.addColorStop(1, 'rgba(212, 166, 74, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPodiumAlphaTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 20, cx, cx, cx);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.58, '#FFFFFF');
  grad.addColorStop(0.84, '#6E6E6E');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  grad.addColorStop(0, 'rgba(2, 3, 9, 0.9)');
  grad.addColorStop(0.52, 'rgba(2, 3, 9, 0.45)');
  grad.addColorStop(1, 'rgba(2, 3, 9, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createSculptedMoaiShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.34, -0.46);
  s.quadraticCurveTo(-0.42, -0.18, -0.39, 0.16);
  s.quadraticCurveTo(-0.37, 0.46, -0.22, 0.56);
  s.quadraticCurveTo(0, 0.62, 0.22, 0.56);
  s.quadraticCurveTo(0.37, 0.46, 0.39, 0.16);
  s.quadraticCurveTo(0.42, -0.18, 0.34, -0.46);
  s.quadraticCurveTo(0, -0.52, -0.34, -0.46);
  return s;
}

function createSmoothCrownShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.46, -0.14);
  s.lineTo(-0.52, 0.22);
  s.quadraticCurveTo(-0.32, 0.08, -0.24, 0.02);
  s.lineTo(0, 0.34);
  s.lineTo(0.24, 0.02);
  s.quadraticCurveTo(0.32, 0.08, 0.52, 0.22);
  s.lineTo(0.46, -0.14);
  s.quadraticCurveTo(0, -0.18, -0.46, -0.14);
  return s;
}

function createSneakerSoleShape() {
  const w = 0.092;
  const r = 0.088;
  const hFront = 0.18;
  const hBack = -0.13;
  const s = new THREE.Shape();
  s.moveTo(-w, hBack + r);
  s.quadraticCurveTo(-w, hBack, 0, hBack);
  s.quadraticCurveTo(w, hBack, w, hBack + r);
  s.lineTo(w * 1.04, hFront - r);
  s.quadraticCurveTo(w * 1.04, hFront, 0, hFront);
  s.quadraticCurveTo(-w * 1.04, hFront, -w * 1.04, hFront - r);
  s.closePath();
  return s;
}

function createLapelShape(side = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.24);
  s.lineTo(side * 0.22, 0.30);
  s.quadraticCurveTo(side * 0.16, 0.34, side * 0.09, 0.28);
  s.quadraticCurveTo(side * 0.03, 0.06, 0, -0.18);
  s.closePath();
  return s;
}

function createBasaltStoneMaps() {
  const size = 256;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');
  bCtx.fillStyle = '#7E7E7E';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1200; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const r = 1 + (i % 3);
    const tone = i % 3 === 0 ? 156 : i % 3 === 1 ? 105 : 132;
    bCtx.fillStyle = `rgba(${tone}, ${tone}, ${tone}, 0.24)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  return { bumpMap };
}

export function buildMascotRig(brushedMetalMaps) {
  const root = new THREE.Group();
  const stoneMaps = createBasaltStoneMaps();

  // Soft Ground Contact Shadow directly beneath sneakers
  const shadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.78),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.014, 0.03);
  root.add(contactShadow);

  // Materials — Obsidian & Champagne Gold Luxury Aesthetic
  const basaltMat = new THREE.MeshPhysicalMaterial({
    color: '#3B486B',
    emissive: '#101730',
    emissiveIntensity: 0.25,
    roughness: 0.52,
    metalness: 0.14,
    clearcoat: 0.22,
    clearcoatRoughness: 0.45,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: 0.015,
  });

  const boneMat = new THREE.MeshPhysicalMaterial({
    color: '#E5ECF8',
    emissive: '#10172D',
    emissiveIntensity: 0.15,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });

  const tuxedoMat = new THREE.MeshPhysicalMaterial({
    color: '#0D1329',
    emissive: '#060916',
    emissiveIntensity: 0.18,
    roughness: 0.36,
    metalness: 0.48,
    clearcoat: 0.32,
    clearcoatRoughness: 0.34,
    roughnessMap: brushedMetalMaps.roughnessMap,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: '#050712',
    roughness: 0.7,
    metalness: 0.12,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#E6BF70',
    emissive: '#6B4812',
    emissiveIntensity: 0.24,
    roughness: 0.2,
    metalness: 0.94,
    roughnessMap: brushedMetalMaps.roughnessMap,
    bumpMap: brushedMetalMaps.bumpMap,
    bumpScale: 0.008,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#DCE4F2',
    emissive: '#1A2440',
    emissiveIntensity: 0.12,
    roughness: 0.14,
    metalness: 0.96,
  });

  const rubyGemMat = new THREE.MeshStandardMaterial({
    color: '#F43F5E',
    emissive: '#E11D48',
    emissiveIntensity: 1.55,
    roughness: 0.14,
    metalness: 0.25,
  });

  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#38BDF8',
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.25,
  });

  const browMat = new THREE.MeshStandardMaterial({
    color: '#1A233D',
    roughness: 0.42,
    metalness: 0.3,
  });

  const mouthCavityMat = new THREE.MeshBasicMaterial({ color: '#03040A' });

  // Vertical bounce & walk body pivot
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // ==========================================================
  // 1) CONTINUOUS SCULPTED PELVIS & ARTICULATED LEGS
  //    pelvisY = 0.76 -> hip(-0.02) -> knee(-0.31) -> ankle(-0.31)
  //    sole bottom at -0.12 => exact world foot sole = 0.000!
  // ==========================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.76, 0);
  bodyPivot.add(pelvisGroup);

  const pelvisGeo = new THREE.SphereGeometry(0.24, 24, 16);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, tuxedoMat);
  pelvisMesh.scale.set(1.08, 0.68, 0.82);
  pelvisGroup.add(pelvisMesh);

  // Sculpted sneaker geometry shared cleanly
  const soleGeo = new THREE.ExtrudeGeometry(createSneakerSoleShape(), {
    depth: 0.046,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16,
  });
  soleGeo.rotateX(Math.PI / 2);

  const upperVampGeo = new THREE.SphereGeometry(0.09, 18, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.088, 0.094, 0.1, 18);
  const hipSphereGeo = new THREE.SphereGeometry(0.096, 16, 12);
  const thighGeo = new THREE.CapsuleGeometry(0.086, 0.15, 8, 16);
  const kneeSphereGeo = new THREE.SphereGeometry(0.084, 16, 12);
  const kneeTrimGeo = new THREE.TorusGeometry(0.085, 0.011, 10, 20);
  const shinGeo = new THREE.CylinderGeometry(0.082, 0.068, 0.27, 18);
  const ankleSphereGeo = new THREE.SphereGeometry(0.073, 14, 12);

  function buildArticulatedLeg(sideX) {
    const hip = new THREE.Group();
    hip.position.set(sideX, -0.02, 0);

    const hipCap = new THREE.Mesh(hipSphereGeo, tuxedoMat);
    const thigh = new THREE.Mesh(thighGeo, tuxedoMat);
    thigh.position.set(0, -0.155, 0);
    hip.add(hipCap, thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.31, 0);
    const kneeCap = new THREE.Mesh(kneeSphereGeo, tuxedoMat);
    const kneeTrim = new THREE.Mesh(kneeTrimGeo, goldMat);
    kneeTrim.rotation.x = Math.PI / 2;
    const shin = new THREE.Mesh(shinGeo, tuxedoMat);
    shin.position.set(0, -0.155, 0);
    knee.add(kneeCap, kneeTrim, shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.31, 0);

    const ankleJoint = new THREE.Mesh(ankleSphereGeo, tuxedoMat);
    const collarCuff = new THREE.Mesh(cuffGeo, tuxedoMat);
    collarCuff.position.set(0, -0.02, 0);

    const goldAnkleRim = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.012, 10, 20), goldMat);
    goldAnkleRim.rotation.x = Math.PI / 2;
    goldAnkleRim.position.set(0, -0.052, 0);

    const vamp = new THREE.Mesh(upperVampGeo, tuxedoMat);
    vamp.scale.set(0.98, 0.72, 1.56);
    vamp.position.set(0, -0.052, 0.055);

    const sole = new THREE.Mesh(soleGeo, boneMat);
    sole.position.set(0, -0.064, 0.04);

    const goldSoleBand = new THREE.Mesh(soleGeo, goldMat);
    goldSoleBand.scale.set(1.025, 0.34, 1.015);
    goldSoleBand.position.set(0, -0.062, 0.04);

    ankle.add(ankleJoint, collarCuff, goldAnkleRim, vamp, sole, goldSoleBand);
    knee.add(ankle);
    hip.add(knee);
    pelvisGroup.add(hip);
    return { hip, knee };
  }

  const leftLeg = buildArticulatedLeg(-0.155);
  const rightLeg = buildArticulatedLeg(0.155);

  // ==========================================================
  // 2) SCULPTED SHOWMAN TUXEDO TORSO (Lathe Silhouette + Gold Lapels)
  // ==========================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.04, 0);
  pelvisGroup.add(torsoGroup);

  const torsoProfile = [
    new THREE.Vector2(0.01, -0.04),
    new THREE.Vector2(0.22, -0.02),
    new THREE.Vector2(0.23, 0.14),
    new THREE.Vector2(0.32, 0.34),
    new THREE.Vector2(0.34, 0.48),
    new THREE.Vector2(0.22, 0.56),
    new THREE.Vector2(0.125, 0.58),
    new THREE.Vector2(0.01, 0.58),
  ];
  const torsoLathe = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 28), tuxedoMat);
  torsoLathe.scale.set(1.06, 1.0, 0.78);
  torsoGroup.add(torsoLathe);

  // Deep inner V shirt panel + Gold tuxedo lapels
  const shirtPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.04, 0.46, 12),
    shirtMat
  );
  shirtPanel.scale.set(1.0, 1.0, 0.38);
  shirtPanel.position.set(0, 0.34, 0.21);
  torsoGroup.add(shirtPanel);

  [-1, 1].forEach((side) => {
    const lapelGeo = new THREE.ExtrudeGeometry(createLapelShape(side), {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
      curveSegments: 14,
    });
    const lapel = new THREE.Mesh(lapelGeo, goldMat);
    lapel.position.set(side * 0.018, 0.28, 0.22);
    lapel.rotation.y = -side * 0.16;
    torsoGroup.add(lapel);
  });

  // Glowing golden bowtie & sculpted sash belt
  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 10), goldMat);
  bowL.rotation.z = -Math.PI / 2;
  bowL.position.set(-0.048, 0.51, 0.235);
  const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 10), goldMat);
  bowR.rotation.z = Math.PI / 2;
  bowR.position.set(0.048, 0.51, 0.235);
  const bowGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), rubyGemMat);
  bowGem.position.set(0, 0.51, 0.255);
  torsoGroup.add(bowL, bowR, bowGem);

  const beltRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 12, 28), goldMat);
  beltRing.rotation.x = Math.PI / 2;
  beltRing.scale.set(1.06, 0.80, 1.0);
  beltRing.position.set(0, 0.04, 0);
  const buckle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.035, 16),
    goldMat
  );
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 0.04, 0.195);
  torsoGroup.add(beltRing, buckle);

  // Seamless Shoulder/Elbow/Wrist Arm Rig + Showman Retro Microphone
  const shSphereGeo = new THREE.SphereGeometry(0.102, 16, 12);
  const shTrimGeo = new THREE.TorusGeometry(0.096, 0.014, 10, 20);
  const upperArmGeo = new THREE.CapsuleGeometry(0.072, 0.17, 8, 16);
  const elbowSphereGeo = new THREE.SphereGeometry(0.068, 14, 12);
  const forearmGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.24, 16);
  const cuffRingGeo = new THREE.TorusGeometry(0.06, 0.012, 10, 18);
  const palmGeo = new THREE.SphereGeometry(0.066, 14, 12);
  const thumbGeo = new THREE.CapsuleGeometry(0.02, 0.045, 6, 10);

  function buildArticulatedArm(sideX, withMic) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideX, 0.45, 0.01);

    const shCap = new THREE.Mesh(shSphereGeo, tuxedoMat);
    const shTrim = new THREE.Mesh(shTrimGeo, goldMat);
    shTrim.rotation.y = Math.PI / 2;
    shTrim.position.set(Math.sign(sideX) * -0.02, 0, 0);
    const upper = new THREE.Mesh(upperArmGeo, tuxedoMat);
    upper.position.set(0, -0.145, 0);
    shoulder.add(shCap, shTrim, upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.295, 0);
    const elbCap = new THREE.Mesh(elbowSphereGeo, tuxedoMat);
    const forearm = new THREE.Mesh(forearmGeo, tuxedoMat);
    forearm.position.set(0, -0.125, 0);
    const cuff = new THREE.Mesh(cuffRingGeo, goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.23, 0);

    const hand = new THREE.Group();
    hand.position.set(0, -0.275, 0.01);
    const palm = new THREE.Mesh(palmGeo, basaltMat);
    palm.scale.set(0.84, 1.12, 0.72);
    const thumb = new THREE.Mesh(thumbGeo, basaltMat);
    thumb.position.set(-Math.sign(sideX) * 0.046, 0.01, 0.032);
    thumb.rotation.z = Math.sign(sideX) * 0.52;
    hand.add(palm, thumb);

    if (withMic) {
      const micGroup = new THREE.Group();
      micGroup.position.set(0, -0.01, 0.04);
      micGroup.rotation.x = -Math.PI / 2 + 0.16;

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.015, 0.28, 16),
        tuxedoMat
      );
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.024, 0.04, 16),
        goldMat
      );
      collar.position.y = 0.145;
      const cage = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), chromeMat);
      cage.scale.set(1.0, 1.18, 1.0);
      cage.position.y = 0.22;
      const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 22), goldMat);
      cageRing.rotation.x = Math.PI / 2;
      cageRing.position.y = 0.22;
      const micLed = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), cyanNeonMat);
      micLed.position.set(0, 0.145, 0.032);
      micGroup.add(handle, collar, cage, cageRing, micLed);
      hand.add(micGroup);
    }

    elbow.add(elbCap, forearm, cuff, hand);
    shoulder.add(elbow);
    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  }

  const leftArm = buildArticulatedArm(-0.365, false);
  const rightArm = buildArticulatedArm(0.365, true);

  // ==========================================================
  // 3) NECK + SCULPTURAL HEAD VARIANTS (MOAI / SKULL / CAT)
  // ==========================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0.02);
  torsoGroup.add(headGroup);

  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.02, 12, 24), goldMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, -0.055, 0);
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108, 0.138, 0.18, 20),
    basaltMat
  );
  neckMesh.position.set(0, -0.01, -0.02);
  headGroup.add(neckCollar, neckMesh);

  const headInner = new THREE.Group();
  headInner.position.set(0, 0.36, 0.04);
  headInner.scale.setScalar(0.86);
  headGroup.add(headInner);

  const rightBrows = [];
  const leftBrows = [];
  const jaws = [];
  const shades = [];
  const crowns = [];
  const eyeMats = [];
  const eyes = [];

  function addEyePair(
    parent,
    eyeX = 0.175,
    eyeY = 0.09,
    eyeZ = 0.45,
    colorHex = '#F8FAFC',
    eyeScale = [1.08, 0.85, 0.62]
  ) {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.78,
      roughness: 0.18,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#050712' });
    const eyeGeo = new THREE.SphereGeometry(0.088, 16, 14);
    const pupilGeo = new THREE.SphereGeometry(0.042, 12, 10);

    const lEye = new THREE.Mesh(eyeGeo, mat);
    lEye.position.set(-eyeX, eyeY, eyeZ);
    lEye.scale.set(eyeScale[0], eyeScale[1], eyeScale[2]);
    const lPupil = new THREE.Mesh(pupilGeo, pupilMat);
    lPupil.position.set(0, 0, 0.058);
    lEye.add(lPupil);

    const rEye = new THREE.Mesh(eyeGeo, mat);
    rEye.position.set(eyeX, eyeY, eyeZ);
    rEye.scale.set(eyeScale[0], eyeScale[1], eyeScale[2]);
    const rPupil = new THREE.Mesh(pupilGeo, pupilMat);
    rPupil.position.set(0, 0, 0.058);
    rEye.add(rPupil);

    parent.add(lEye, rEye);
    eyeMats.push({ mat, baseColor: colorHex });
    eyes.push({ lEye, rEye, baseLx: -eyeX, baseRx: eyeX, baseY: eyeY });
  }

  function addSunglasses(parent, yRest = 0.1, zPos = 0.56) {
    const sg = new THREE.Group();
    sg.position.set(0, yRest + 0.52, zPos);
    sg.userData.restY = yRest;
    sg.visible = false;

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: '#050712',
      roughness: 0.12,
      metalness: 0.62,
      clearcoat: 1.0,
    });
    const lensShape = new THREE.Shape();
    lensShape.moveTo(-0.14, -0.075);
    lensShape.lineTo(0.14, -0.075);
    lensShape.quadraticCurveTo(0.16, 0.075, 0.12, 0.075);
    lensShape.lineTo(-0.12, 0.075);
    lensShape.quadraticCurveTo(-0.16, 0.075, -0.14, -0.075);

    const lensGeo = new THREE.ExtrudeGeometry(lensShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    lensGeo.center();

    const lensL = new THREE.Mesh(lensGeo, frameMat);
    lensL.position.set(-0.185, 0, 0);
    lensL.rotation.y = -0.16;
    const lensR = new THREE.Mesh(lensGeo, frameMat);
    lensR.position.set(0.185, 0, 0);
    lensR.rotation.y = 0.16;
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.11, 6, 10), goldMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.03, 0.01);

    const glintMat = new THREE.MeshBasicMaterial({ color: '#F5DCA0' });
    const glint1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 8), glintMat);
    glint1.position.set(-0.21, 0, 0.028);
    glint1.rotation.z = -0.42;
    const glint2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 8), glintMat);
    glint2.position.set(0.16, 0, 0.028);
    glint2.rotation.z = -0.42;

    sg.add(lensL, lensR, bridge, glint1, glint2);
    parent.add(sg);
    shades.push(sg);
  }

  function addCrown(parent, yPos = 0.80) {
    const cg = new THREE.Group();
    cg.position.set(0, yPos, 0.04);
    cg.userData.baseY = yPos;

    const cGeo = new THREE.ExtrudeGeometry(createSmoothCrownShape(), {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.022,
      bevelSegments: 4,
      curveSegments: 16,
    });
    cGeo.center();
    const cm = new THREE.Mesh(cGeo, goldMat);
    cm.scale.setScalar(0.62);
    cg.add(cm);

    const baseBand = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.024, 10, 28), goldMat);
    baseBand.rotation.x = Math.PI / 2;
    baseBand.position.set(0, -0.08, 0);
    cg.add(baseBand);

    [-0.31, 0, 0.31].forEach((gx, idx) => {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), rubyGemMat);
      gem.position.set(gx, idx === 1 ? 0.22 : 0.16, 0.055);
      cg.add(gem);
    });

    parent.add(cg);
    crowns.push(cg);
  }

  // --- VARIANT 1: SCULPTED SIGMA MOAI KING ---
  const moaiGroup = new THREE.Group();
  const moaiCoreGeo = new THREE.ExtrudeGeometry(createSculptedMoaiShape(), {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.11,
    bevelSegments: 5,
    curveSegments: 24,
  });
  moaiCoreGeo.center();
  const moaiHead = new THREE.Mesh(moaiCoreGeo, basaltMat);
  moaiHead.position.set(0, 0.04, 0.02);
  moaiGroup.add(moaiHead);

  // Sculpted organic cheekbones & brow ridge
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), basaltMat);
    cheek.scale.set(0.9, 1.15, 0.72);
    cheek.position.set(side * 0.24, -0.06, 0.33);
    moaiGroup.add(cheek);
  });

  // Sculpted tapered nose bridge (Tube/Capsule silhouette — zero boxes!)
  const nosePts = [
    new THREE.Vector3(0, 0.26, 0.42),
    new THREE.Vector3(0, 0.08, 0.48),
    new THREE.Vector3(0, -0.09, 0.57),
    new THREE.Vector3(0, -0.14, 0.49),
  ];
  const noseCurve = new THREE.CatmullRomCurve3(nosePts);
  const noseMesh = new THREE.Mesh(new THREE.TubeGeometry(noseCurve, 16, 0.082, 12, false), basaltMat);
  noseMesh.scale.set(1.15, 1.0, 0.85);
  moaiGroup.add(noseMesh);

  // Curved articulated eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.046, 0.14, 6, 12);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.rotation.z = Math.PI / 2 - 0.1;
  browL.position.set(-0.18, 0.24, 0.46);
  browL.userData.baseY = 0.24;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.rotation.z = Math.PI / 2 + 0.1;
  browR.position.set(0.18, 0.24, 0.46);
  browR.userData.baseY = 0.24;
  moaiGroup.add(browL, browR);
  leftBrows.push(browL);
  rightBrows.push(browR);

  // Recessed oral dark cavity + smooth articulated sculpted jaw (zero gaps!)
  const moaiOral = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), mouthCavityMat);
  moaiOral.scale.set(1.18, 0.56, 0.9);
  moaiOral.position.set(0, -0.27, 0.29);
  moaiGroup.add(moaiOral);

  const moaiJaw = new THREE.Group();
  moaiJaw.position.set(0, -0.27, 0.14);
  const chinSculpt = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.26, 8, 16), basaltMat);
  chinSculpt.rotation.z = Math.PI / 2;
  chinSculpt.scale.set(0.84, 1.0, 0.86);
  chinSculpt.position.set(0, -0.095, 0.26);
  moaiJaw.add(chinSculpt);
  moaiGroup.add(moaiJaw);
  jaws.push(moaiJaw);

  addEyePair(moaiGroup, 0.18, 0.105, 0.415, '#F5DCA0', [0.95, 0.78, 0.56]);
  addSunglasses(moaiGroup, 0.105, 0.54);
  addCrown(moaiGroup, 0.82);
  headInner.add(moaiGroup);

  // --- VARIANT 2: SCULPTED NEON SKULL ---
  const skullGroup = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.45, 28, 20), boneMat);
  cranium.scale.set(0.98, 1.06, 1.02);
  cranium.position.set(0, 0.14, -0.02);
  const zygoma = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.075, 12, 24), boneMat);
  zygoma.rotation.x = Math.PI / 2 - 0.18;
  zygoma.position.set(0, -0.08, 0.14);
  const maxilla = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.18, 20), boneMat);
  maxilla.position.set(0, -0.18, 0.19);
  const skullOral = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mouthCavityMat);
  skullOral.scale.set(1.1, 0.55, 0.9);
  skullOral.position.set(0, -0.26, 0.28);
  const noseHole = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 8), mouthCavityMat);
  noseHole.position.set(0, -0.06, 0.43);

  const sBrowGeo = new THREE.CapsuleGeometry(0.038, 0.15, 6, 10);
  const sBrowL = new THREE.Mesh(sBrowGeo, browMat);
  sBrowL.rotation.z = Math.PI / 2 - 0.12;
  sBrowL.position.set(-0.18, 0.22, 0.45);
  sBrowL.userData.baseY = 0.22;
  const sBrowR = new THREE.Mesh(sBrowGeo, browMat);
  sBrowR.rotation.z = Math.PI / 2 + 0.12;
  sBrowR.position.set(0.18, 0.22, 0.45);
  sBrowR.userData.baseY = 0.22;
  skullGroup.add(cranium, zygoma, maxilla, skullOral, noseHole, sBrowL, sBrowR);
  leftBrows.push(sBrowL);
  rightBrows.push(sBrowR);

  const skullJaw = new THREE.Group();
  skullJaw.position.set(0, -0.27, 0.11);
  const sMandible = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.22, 8, 16), boneMat);
  sMandible.rotation.z = Math.PI / 2;
  sMandible.position.set(0, -0.08, 0.23);
  const teethArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.036, 8, 16, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({ color: '#F8FAFC' })
  );
  teethArc.rotation.x = Math.PI / 2;
  teethArc.position.set(0, 0.01, 0.24);
  skullJaw.add(sMandible, teethArc);
  skullGroup.add(skullJaw);
  jaws.push(skullJaw);

  addEyePair(skullGroup, 0.18, 0.08, 0.44, '#38BDF8');
  addSunglasses(skullGroup, 0.08, 0.54);
  addCrown(skullGroup, 0.80);
  skullGroup.visible = false;
  headInner.add(skullGroup);

  // --- VARIANT 3: SCULPTED NEON CAT DJ ---
  const catGroup = new THREE.Group();
  const catDome = new THREE.Mesh(new THREE.SphereGeometry(0.47, 28, 20), basaltMat);
  catDome.scale.set(1.04, 0.96, 0.96);
  catGroup.add(catDome);

  [-1, 1].forEach((dir) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 16), basaltMat);
    ear.position.set(dir * 0.33, 0.49, 0.03);
    ear.rotation.z = -dir * 0.35;
    const earHolo = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.26, 12), cyanNeonMat);
    earHolo.position.set(dir * 0.32, 0.47, 0.095);
    earHolo.rotation.z = -dir * 0.35;
    catGroup.add(ear, earHolo);
  });

  // Sculpted DJ headphone arch & cup halos
  const hpBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.53, 0.044, 12, 32, Math.PI),
    goldMat
  );
  hpBand.position.y = 0.05;
  catGroup.add(hpBand);
  [-1, 1].forEach((dir) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 22), goldMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(dir * 0.54, 0.03, 0.04);
    const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 10, 22), cyanNeonMat);
    cupRing.rotation.y = Math.PI / 2;
    cupRing.position.set(dir * 0.605, 0.03, 0.04);
    catGroup.add(cup, cupRing);
  });

  const cBrowGeo = new THREE.CapsuleGeometry(0.03, 0.14, 6, 10);
  const cBrowL = new THREE.Mesh(cBrowGeo, cyanNeonMat);
  cBrowL.rotation.z = Math.PI / 2 - 0.1;
  cBrowL.position.set(-0.175, 0.19, 0.47);
  cBrowL.userData.baseY = 0.19;
  const cBrowR = new THREE.Mesh(cBrowGeo, cyanNeonMat);
  cBrowR.rotation.z = Math.PI / 2 + 0.1;
  cBrowR.position.set(0.175, 0.19, 0.47);
  cBrowR.userData.baseY = 0.19;
  const catOral = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mouthCavityMat);
  catOral.scale.set(1.15, 0.5, 0.85);
  catOral.position.set(0, -0.21, 0.28);
  catGroup.add(cBrowL, cBrowR, catOral);
  leftBrows.push(cBrowL);
  rightBrows.push(cBrowR);

  const catJaw = new THREE.Group();
  catJaw.position.set(0, -0.21, 0.14);
  const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.18, 8, 14), basaltMat);
  muzzle.rotation.z = Math.PI / 2;
  muzzle.position.set(0, -0.045, 0.24);
  const noseGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), cyanNeonMat);
  noseGem.position.set(0, 0.025, 0.35);
  catJaw.add(muzzle, noseGem);
  catGroup.add(catJaw);
  jaws.push(catJaw);

  addEyePair(catGroup, 0.18, 0.05, 0.46, '#38BDF8');
  addSunglasses(catGroup, 0.05, 0.54);
  addCrown(catGroup, 0.78);
  catGroup.visible = false;
  headInner.add(catGroup);

  return {
    root,
    contactShadow,
    shadowTex,
    stoneBumpTex: stoneMaps.bumpMap,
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
