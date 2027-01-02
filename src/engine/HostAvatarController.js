import * as THREE from 'three';

const MORPH_ALIASES = {
  jawOpen: ['jawOpen', 'jaw_open', 'mouthOpen', 'mouth_open', 'A', 'aa', 'viseme_aa'],
  mouthFunnel: ['mouthFunnel', 'mouth_funnel', 'O', 'oh', 'viseme_O', 'viseme_oh'],
  mouthPucker: ['mouthPucker', 'mouth_pucker', 'U', 'ou', 'viseme_U', 'viseme_ou'],
  mouthSmileLeft: ['mouthSmileLeft', 'mouthSmile_L', 'mouthSmile', 'smileLeft', 'smile'],
  mouthSmileRight: ['mouthSmileRight', 'mouthSmile_R', 'mouthSmile', 'smileRight', 'smile'],
  mouthFrownLeft: ['mouthFrownLeft', 'mouthFrown_L', 'mouthFrown', 'frownLeft'],
  mouthFrownRight: ['mouthFrownRight', 'mouthFrown_R', 'mouthFrown', 'frownRight'],
  eyeBlinkLeft: ['eyeBlinkLeft', 'eyeBlink_L', 'blinkLeft', 'eyeBlink', 'eyesClosed'],
  eyeBlinkRight: ['eyeBlinkRight', 'eyeBlink_R', 'blinkRight', 'eyeBlink', 'eyesClosed'],
  eyeWideLeft: ['eyeWideLeft', 'eyeWide_L', 'eyeWide'],
  eyeWideRight: ['eyeWideRight', 'eyeWide_R', 'eyeWide'],
  cheekSquintLeft: ['cheekSquintLeft', 'cheekSquint_L', 'cheekSquint'],
  cheekSquintRight: ['cheekSquintRight', 'cheekSquint_R', 'cheekSquint'],
  browInnerUp: ['browInnerUp', 'browInner_up', 'browsUp', 'browUp'],
  browOuterUpLeft: ['browOuterUpLeft', 'browOuterUp_L', 'browLeftUp'],
  browOuterUpRight: ['browOuterUpRight', 'browOuterUp_R', 'browRightUp'],
  browDownLeft: ['browDownLeft', 'browDown_L'],
  browDownRight: ['browDownRight', 'browDown_R'],
  viseme_aa: ['viseme_aa', 'viseme_AA', 'jawOpen'],
  viseme_O: ['viseme_O', 'viseme_oh', 'mouthFunnel'],
  viseme_E: ['viseme_E', 'viseme_eh', 'mouthSmileLeft'],
};

const STANDARD_SYNTH_MORPHS = [
  'jawOpen',
  'mouthFunnel',
  'mouthPucker',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeWideLeft',
  'eyeWideRight',
  'cheekSquintLeft',
  'cheekSquintRight',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'browDownLeft',
  'browDownRight',
];

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates anatomical GPU morphAttributes.position directly onto Avaturn head/body meshes
 * whenever a GLB export was stripped of blendshapes, AND injects a subtle internal lip-cavity
 * darkening shader uniform so jawOpen reveals a realistic open mouth rather than pink skin.
 */
function buildSyntheticFacialMorphs(bodyMesh, headHeightCenter) {
  const geom = bodyMesh?.geometry;
  const posAttr = geom?.attributes?.position;
  if (!geom || !posAttr || geom.morphAttributes?.position?.length) return null;

  // Estimate head vertical bounds cleanly using upper face maxY
  let maxY = -Infinity;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y > maxY) maxY = y;
  }
  const refTop = Math.max(1.6, maxY || headHeightCenter || 1.84);
  const mouthY = refTop - 0.191; // ~1.648 on 1.839m Avaturn host
  const chinY = refTop - 0.24;
  const eyeY = refTop - 0.13; // ~1.709
  const browY = refTop - 0.104; // ~1.735
  const noseZThreshold = 0.052;

  const dict = {};
  const arrays = {};
  for (const name of STANDARD_SYNTH_MORPHS) {
    dict[name] = Object.keys(dict).length;
    arrays[name] = new Float32Array(posAttr.count * 3);
  }

  // Track subtle lip seam mask for clean oral-cavity shadow when jaw opens
  const mouthCavityMask = new Float32Array(posAttr.count);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (y < chinY - 0.04 || z < 0.035 || Math.abs(x) > 0.09) continue;

    const frontW = smoothstep(0.045, 0.078, z);

    // --- 1. JAW & LIPS REGION (hinge open mouth cleanly around TMJ) ---
    const absX = Math.abs(x);
    const mouthLatW = 1 - smoothstep(0.014, 0.048, absX);
    const upperLipDist = Math.hypot(x * 1.15, (y - (mouthY + 0.007)) * 1.9);
    const upperLipW = (1 - smoothstep(0.005, 0.024, upperLipDist)) * frontW;

    // Lower lip + chin moves downward & pivots subtly back
    const isLowerZone = y <= mouthY + 0.001;
    if (isLowerZone && y > chinY - 0.035 && z > 0.052) {
      const lowerBand = smoothstep(chinY - 0.03, mouthY - 0.006, y);
      const lowerLipPeak = 1 - smoothstep(0.002, 0.026, Math.abs(y - (mouthY - 0.006)));
      const jawDrop = (0.0155 * lowerLipPeak + 0.009 * lowerBand) * mouthLatW * frontW;
      const idx = i * 3;
      arrays.jawOpen[idx + 1] = -jawDrop;
      arrays.jawOpen[idx + 2] = -jawDrop * 0.24;

      // Mouth funnel pulls lips slightly forward & rounds
      arrays.mouthFunnel[idx + 1] = -0.0085 * lowerLipPeak * mouthLatW * frontW;
      arrays.mouthFunnel[idx + 2] = 0.006 * mouthLatW * frontW;
      arrays.mouthFunnel[idx] = -x * 0.22 * mouthLatW * frontW;
    }
    if (y > mouthY + 0.001 && upperLipW > 0.01) {
      const idx = i * 3;
      arrays.jawOpen[idx + 1] = 0.0038 * upperLipW;
      arrays.jawOpen[idx + 2] = 0.0015 * upperLipW;
      arrays.mouthFunnel[idx + 1] = 0.0032 * upperLipW;
      arrays.mouthFunnel[idx + 2] = 0.0062 * upperLipW;
      arrays.mouthFunnel[idx] = -x * 0.2 * upperLipW;
    }

    // Internal oral slit mask right along the closing lip seam (for clean shadow when open)
    if (absX < 0.023 && z > 0.078) {
      const seamBand = 1 - smoothstep(0.0015, 0.0075, Math.abs(y - mouthY));
      const xBand = 1 - smoothstep(0.011, 0.023, absX);
      mouthCavityMask[i] = Math.min(1, seamBand * xBand * smoothstep(0.078, 0.085, z));
    }

    // --- 2. MOUTH PUCKER ---
    const puckerDist = Math.hypot(x * 1.1, (y - mouthY) * 1.5);
    const puckerW = (1 - smoothstep(0.006, 0.032, puckerDist)) * frontW;
    if (puckerW > 0.01) {
      const idx = i * 3;
      arrays.mouthPucker[idx] = -x * 0.28 * puckerW;
      arrays.mouthPucker[idx + 2] = 0.0075 * puckerW;
    }

    // --- 3. MOUTH SMILE / FROWN CORNERS & CHEEKS ---
    const leftSideW = smoothstep(0.006, 0.028, x) * (1 - smoothstep(0.036, 0.056, x));
    const rightSideW = smoothstep(0.006, 0.028, -x) * (1 - smoothstep(0.036, 0.056, -x));
    const cornerYW = 1 - smoothstep(0.004, 0.022, Math.abs(y - mouthY));
    if (cornerYW > 0.01 && z > noseZThreshold) {
      const idx = i * 3;
      if (leftSideW > 0.01) {
        const w = leftSideW * cornerYW * frontW;
        arrays.mouthSmileLeft[idx] = 0.0048 * w;
        arrays.mouthSmileLeft[idx + 1] = 0.0075 * w;
        arrays.mouthSmileLeft[idx + 2] = -0.0028 * w;
        arrays.mouthFrownLeft[idx + 1] = -0.0068 * w;
        arrays.mouthFrownLeft[idx + 2] = -0.0018 * w;
      }
      if (rightSideW > 0.01) {
        const w = rightSideW * cornerYW * frontW;
        arrays.mouthSmileRight[idx] = -0.0048 * w;
        arrays.mouthSmileRight[idx + 1] = 0.0075 * w;
        arrays.mouthSmileRight[idx + 2] = -0.0028 * w;
        arrays.mouthFrownRight[idx + 1] = -0.0068 * w;
        arrays.mouthFrownRight[idx + 2] = -0.0018 * w;
      }
    }

    // Cheek Squint
    const cheekYW = 1 - smoothstep(0.005, 0.024, Math.abs(y - (eyeY - 0.022)));
    if (cheekYW > 0.01) {
      const idx = i * 3;
      const cLX = (1 - smoothstep(0.012, 0.044, Math.abs(x - 0.034))) * cheekYW * frontW;
      const cRX = (1 - smoothstep(0.012, 0.044, Math.abs(x + 0.034))) * cheekYW * frontW;
      if (cLX > 0.01) {
        arrays.cheekSquintLeft[idx + 1] = 0.0045 * cLX;
        arrays.cheekSquintLeft[idx + 2] = 0.0022 * cLX;
      }
      if (cRX > 0.01) {
        arrays.cheekSquintRight[idx + 1] = 0.0045 * cRX;
        arrays.cheekSquintRight[idx + 2] = 0.0022 * cRX;
      }
    }

    // --- 4. EYELIDS: BLINK & WIDE EYES ---
    const isLeftEyeZone = x > 0.014 && x < 0.052;
    const isRightEyeZone = x < -0.014 && x > -0.052;
    if ((isLeftEyeZone || isRightEyeZone) && y > eyeY - 0.014 && y < eyeY + 0.016 && z > 0.055) {
      const eyeCenterX = isLeftEyeZone ? 0.033 : -0.033;
      const eyeXW = 1 - smoothstep(0.005, 0.019, Math.abs(x - eyeCenterX));
      const upperLidW = smoothstep(eyeY - 0.002, eyeY + 0.004, y) * (1 - smoothstep(eyeY + 0.008, eyeY + 0.016, y));
      const lowerLidW = smoothstep(eyeY - 0.013, eyeY - 0.006, y) * (1 - smoothstep(eyeY - 0.001, eyeY + 0.003, y));
      const idx = i * 3;
      if (isLeftEyeZone) {
        arrays.eyeBlinkLeft[idx + 1] = (-0.0072 * upperLidW + 0.0022 * lowerLidW) * eyeXW;
        arrays.eyeBlinkLeft[idx + 2] = 0.0022 * upperLidW * eyeXW;
        arrays.eyeWideLeft[idx + 1] = (0.0045 * upperLidW - 0.0022 * lowerLidW) * eyeXW;
      } else {
        arrays.eyeBlinkRight[idx + 1] = (-0.0072 * upperLidW + 0.0022 * lowerLidW) * eyeXW;
        arrays.eyeBlinkRight[idx + 2] = 0.0022 * upperLidW * eyeXW;
        arrays.eyeWideRight[idx + 1] = (0.0045 * upperLidW - 0.0022 * lowerLidW) * eyeXW;
      }
    }

    // --- 5. EYEBROWS: INNER UP, OUTER UP (ROCK EYEBROW RAISE), DOWN ---
    if (y > eyeY + 0.012 && y < browY + 0.028 && z > 0.055) {
      const browYW = 1 - smoothstep(0.006, 0.022, Math.abs(y - browY));
      const innerX = 1 - smoothstep(0.006, 0.028, absX);
      const idx = i * 3;
      if (innerX * browYW > 0.01) {
        arrays.browInnerUp[idx + 1] = 0.0082 * innerX * browYW * frontW;
        arrays.browInnerUp[idx + 2] = 0.0025 * innerX * browYW * frontW;
      }
      if (x > 0.01) {
        const lBrowW = (1 - smoothstep(0.012, 0.032, Math.abs(x - 0.031))) * browYW * frontW;
        arrays.browOuterUpLeft[idx + 1] = 0.0088 * lBrowW;
        arrays.browOuterUpLeft[idx + 2] = 0.0022 * lBrowW;
        arrays.browDownLeft[idx + 1] = -0.0062 * lBrowW;
      } else if (x < -0.01) {
        const rBrowW = (1 - smoothstep(0.012, 0.032, Math.abs(x + 0.031))) * browYW * frontW;
        arrays.browOuterUpRight[idx + 1] = 0.0088 * rBrowW;
        arrays.browOuterUpRight[idx + 2] = 0.0022 * rBrowW;
        arrays.browDownRight[idx + 1] = -0.0062 * rBrowW;
      }
    }
  }

  const posMorphs = [];
  for (const name of STANDARD_SYNTH_MORPHS) {
    const attr = new THREE.BufferAttribute(arrays[name], 3);
    attr.name = name;
    posMorphs.push(attr);
  }
  geom.morphAttributes.position = posMorphs;
  geom.morphTargetsRelative = true;
  bodyMesh.morphTargetDictionary = dict;
  bodyMesh.morphTargetInfluences = new Array(STANDARD_SYNTH_MORPHS.length).fill(0);
  bodyMesh.updateMorphTargets?.();

  // Bind internal lip-cavity darkening uniform onto body material so jawOpen opens cleanly
  let mouthShaderUniform = null;
  if (bodyMesh.material) {
    geom.setAttribute('aMouthCavity', new THREE.BufferAttribute(mouthCavityMask, 1));
    const mat = bodyMesh.material;
    mouthShaderUniform = { value: 0 };
    const prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (typeof prevCompile === 'function') prevCompile(shader, renderer);
      shader.uniforms.uMouthOpen = mouthShaderUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aMouthCavity;\nvarying float vMouthCavity;'
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMouthCavity = aMouthCavity;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uMouthOpen;\nvarying float vMouthCavity;'
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nfloat cavityShade = clamp(vMouthCavity * uMouthOpen * 1.45, 0.0, 0.94);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.015, 0.02), cavityShade);'
        );
    };
    mat.customProgramCacheKey = () => 'avaturn-synth-oral-cavity-v1';
    mat.needsUpdate = true;
  }

  return {
    morphTargetNames: STANDARD_SYNTH_MORPHS,
    mouthShaderUniform,
  };
}

/**
 * Builds the sleek champagne-gold & obsidian retro broadcast microphone attached to RightHand.
 */
function buildShowmanHandMic() {
  const mic = new THREE.Group();
  mic.name = 'ShowmanHandMic';

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#E6BD6A',
    emissive: '#3C2808',
    emissiveIntensity: 0.16,
    metalness: 0.94,
    roughness: 0.22,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: '#101524',
    metalness: 0.52,
    roughness: 0.42,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: '#F6E2B3',
    emissive: '#5C4316',
    emissiveIntensity: 0.22,
    metalness: 0.92,
    roughness: 0.26,
  });

  // Handle sized accurately to human Avaturn hand (~15cm grip + head)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.14, 14), darkGripMat);
  mic.add(shaft);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.022, 14), goldMat);
  collar.position.y = 0.075;
  mic.add(collar);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 8, 18), goldMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.y = 0.105;
  mic.add(ring);

  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.028, 6, 14), grilleMat);
  head.position.y = 0.112;
  mic.add(head);

  const endCap = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8), goldMat);
  endCap.position.y = -0.072;
  mic.add(endCap);

  // Align in RightHand palm space: +Y points to fingertips, +X to thumb (top of fist), +Z toward palm
  mic.position.set(0.036, 0.056, 0.018);
  mic.rotation.set(0.18, 0.08, -Math.PI * 0.46);
  return mic;
}

/**
 * Builds the ruby-studded gold crown attached to Head bone for Tier 4 (Король) / Jackpot.
 */
function buildKingCrown() {
  const crownGroup = new THREE.Group();
  crownGroup.name = 'HostKingCrown';
  crownGroup.visible = false;

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#F2C96B',
    emissive: '#6B4910',
    emissiveIntensity: 0.34,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.65,
  });
  const rubyMat = new THREE.MeshStandardMaterial({
    color: '#FF2A54',
    emissive: '#FF2A54',
    emissiveIntensity: 1.05,
    roughness: 0.18,
  });

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.084, 0.036, 20, 1, true), goldMat);
  band.material.side = THREE.DoubleSide;
  crownGroup.add(band);

  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.008, 8, 24), goldMat);
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.y = -0.017;
  crownGroup.add(baseRim);

  const spikes = 6;
  for (let i = 0; i < spikes; i++) {
    const ang = (i / spikes) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 6), goldMat);
    spike.position.set(Math.cos(ang) * 0.086, 0.036, Math.sin(ang) * 0.086);
    crownGroup.add(spike);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), rubyMat);
    gem.position.set(Math.cos(ang) * 0.092, 0.006, Math.sin(ang) * 0.092);
    crownGroup.add(gem);
  }

  crownGroup.position.set(0, 0.25, 0.005);
  crownGroup.userData.baseY = 0.25;
  return crownGroup;
}

export const HOST_STATES = {
  IDLE_SHOWMAN: 'IDLE_SHOWMAN',
  WALK_STAGE: 'WALK_STAGE',
  TALK_HOST: 'TALK_HOST',
  SPIN_HYPE: 'SPIN_HYPE',
  CELEBRATE_DANCE: 'CELEBRATE_DANCE',
  KING_GODMODE: 'KING_GODMODE',
  SHOCK_BANKRUPT: 'SHOCK_BANKRUPT',
  MEME_SCEPTIC: 'MEME_SCEPTIC',
};

const CORE_BONES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'LeftHandThumb1',
  'LeftHandIndex1',
  'LeftHandMiddle1',
  'LeftHandRing1',
  'LeftHandPinky1',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'RightHandThumb1',
  'RightHandThumb2',
  'RightHandIndex1',
  'RightHandIndex2',
  'RightHandMiddle1',
  'RightHandMiddle2',
  'RightHandRing1',
  'RightHandRing2',
  'RightHandPinky1',
  'RightHandPinky2',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'LeftToeBase',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'RightToeBase',
];

export function createHostAvatarController(gltf) {
  const model = gltf.scene;
  const hostRoot = new THREE.Group();
  hostRoot.name = 'AvaturnHostRoot';

  const walkGroup = new THREE.Group();
  walkGroup.name = 'AvaturnHostWalkPivot';
  hostRoot.add(walkGroup);

  const modelPivot = new THREE.Group();
  modelPivot.name = 'AvaturnHostModelPivot';
  walkGroup.add(modelPivot);
  modelPivot.add(model);

  // Soft stage contact shadow right beneath soles at y=0
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d');
  const sGrad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 58);
  sGrad.addColorStop(0, 'rgba(2, 4, 12, 0.85)');
  sGrad.addColorStop(0.55, 'rgba(4, 7, 18, 0.42)');
  sGrad.addColorStop(1, 'rgba(4, 7, 18, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.72),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.008, 0.02);
  walkGroup.add(contactShadow);

  // Collect exact skeleton bones & capture bind-pose quaternions BEFORE mixer starts
  const bones = {};
  const restQuats = {};
  const restPositions = {};
  const meshes = [];
  const nativeMorphTargets = [];
  let bodyMesh = null;

  model.traverse((obj) => {
    if (obj.isBone || CORE_BONES.includes(obj.name)) {
      if (obj.name && !bones[obj.name]) {
        bones[obj.name] = obj;
        restQuats[obj.name] = obj.quaternion.clone();
        restPositions[obj.name] = obj.position.clone();
      }
    }
    if (obj.isMesh || obj.isSkinnedMesh) {
      obj.frustumCulled = false;
      obj.castShadow = false;
      obj.receiveShadow = false;
      meshes.push(obj);

      if (obj.name === 'avaturn_body' || (!bodyMesh && obj.geometry?.attributes?.position?.count > 4000)) {
        bodyMesh = obj;
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.toneMapped = true;
        const mName = mat.name || obj.name || '';
        if (/look|shirt/i.test(mName)) {
          mat.envMapIntensity = 0.16;
          mat.color?.setHex(0xb2b8c6); // Natural studio off-white dress shirt without bloom blowout
          mat.roughness = Math.max(mat.roughness ?? 0.65, 0.78);
        } else if (/body|skin/i.test(mName)) {
          mat.envMapIntensity = 0.8;
          mat.emissive?.set('#1D110A');
          mat.emissiveIntensity = 0.1;
        } else {
          mat.envMapIntensity = 0.62;
        }
        if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
        if (mat.emissiveMap) mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        if (/hair/i.test(mName) || mat.transparent) {
          mat.alphaTest = Math.max(mat.alphaTest || 0, 0.14);
          mat.depthWrite = true;
        }
        mat.needsUpdate = true;
      }

      if (obj.morphTargetDictionary && Object.keys(obj.morphTargetDictionary).length > 0) {
        nativeMorphTargets.push(obj);
      }
    }
  });

  // Setup AnimationMixer & sample frame 0.05s of built-in gesture clip for natural standing pose + grounding
  const animations = Array.isArray(gltf.animations) ? gltf.animations : [];
  const mixer = new THREE.AnimationMixer(model);
  let baseAction = null;
  const relaxedQuats = { ...restQuats };

  if (animations.length > 0) {
    const primaryClip =
      animations.find((a) => /idle|gesture/i.test(a.name)) || animations[0];
    baseAction = mixer.clipAction(primaryClip);
    baseAction.setLoop(THREE.LoopRepeat, Infinity);
    baseAction.play();
    mixer.setTime(0.06);
    model.updateMatrixWorld(true);

    for (const bName of CORE_BONES) {
      if (bones[bName]) {
        relaxedQuats[bName] = bones[bName].quaternion.clone();
      }
    }
  }

  // Exact Box3 auto-normalization so shoes stand strictly at y=0 and centered horizontally
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const modelHeight = Math.max(0.5, rawSize.y || 1.835);
  const normalizeScale = 1.66 / modelHeight; // Normalize host height to 1.66 units inside hostRoot
  modelPivot.scale.setScalar(normalizeScale);
  modelPivot.position.set(
    -rawCenter.x * normalizeScale,
    -rawBox.min.y * normalizeScale,
    -rawCenter.z * normalizeScale
  );

  // Morph targets binding: native GLB dictionary OR anatomical synthetic fallback
  let synthInfo = null;
  if (nativeMorphTargets.length === 0 && bodyMesh) {
    synthInfo = buildSyntheticFacialMorphs(bodyMesh, rawBox.max.y);
  }
  const morphMeshes =
    nativeMorphTargets.length > 0
      ? nativeMorphTargets
      : bodyMesh?.morphTargetDictionary
        ? [bodyMesh]
        : [];
  const detectedMorphNames =
    morphMeshes.length > 0 ? Object.keys(morphMeshes[0].morphTargetDictionary || {}) : [];

  // Attach Showman Props to exact skeleton bones
  const handMic = buildShowmanHandMic();
  let micEnabled = true;
  if (bones.RightHand) {
    bones.RightHand.add(handMic);
  }

  const kingCrown = buildKingCrown();
  if (bones.Head) {
    bones.Head.add(kingCrown);
  }

  // Scratch quaternions/vectors (zero per-frame GC allocation)
  const _rootWQ = new THREE.Quaternion();
  const _parentWQ = new THREE.Quaternion();
  const _invParentWQ = new THREE.Quaternion();
  const _axisModel = new THREE.Vector3();
  const _axisParent = new THREE.Vector3();
  const _qDelta = new THREE.Quaternion();
  const _qPose = new THREE.Quaternion();
  const _qSaved = new THREE.Quaternion();
  const _qAnimTmp = {};
  for (const bName of CORE_BONES) _qAnimTmp[bName] = new THREE.Quaternion();

  function applyCharAxis(bone, axisX, axisY, axisZ, angleRad) {
    if (!bone || !bone.parent || Math.abs(angleRad) < 1e-5) return;
    _rootWQ.set(0, 0, 0, 1);
    modelPivot.getWorldQuaternion(_rootWQ);
    bone.parent.getWorldQuaternion(_parentWQ);
    _axisModel.set(axisX, axisY, axisZ).applyQuaternion(_rootWQ).normalize();
    _invParentWQ.copy(_parentWQ).invert();
    _axisParent.copy(_axisModel).applyQuaternion(_invParentWQ).normalize();
    _qDelta.setFromAxisAngle(_axisParent, angleRad);
    bone.quaternion.premultiply(_qDelta);
  }

  function applyPoseAngles(boneName, useRelaxedBase, alpha, angles) {
    const bone = bones[boneName];
    if (!bone || !bone.parent) return;
    const animQ = _qAnimTmp[boneName];
    if (useRelaxedBase && relaxedQuats[boneName]) {
      _qPose.copy(relaxedQuats[boneName]);
    } else {
      _qPose.copy(animQ);
    }

    _qSaved.copy(bone.quaternion);
    bone.quaternion.copy(_qPose);
    bone.updateMatrixWorld(false);
    for (let i = 0; i < angles.length; i += 4) {
      applyCharAxis(bone, angles[i], angles[i + 1], angles[i + 2], angles[i + 3]);
    }
    _qPose.copy(bone.quaternion);
    bone.quaternion.copy(_qSaved);
    bone.quaternion.copy(animQ).slerp(_qPose, Math.max(0, Math.min(1, alpha)));
    bone.updateMatrixWorld(true);
  }

  // Morph smoothing store
  const morphState = {};
  for (const k of Object.keys(MORPH_ALIASES)) morphState[k] = 0;

  function setMorphTargetValue(canonicalKey, targetVal, lambda, dt) {
    morphState[canonicalKey] = THREE.MathUtils.damp(
      morphState[canonicalKey] || 0,
      targetVal,
      lambda,
      dt
    );
    const val = Math.max(0, Math.min(1, morphState[canonicalKey]));
    const aliases = MORPH_ALIASES[canonicalKey] || [canonicalKey];
    for (const m of morphMeshes) {
      const dict = m.morphTargetDictionary;
      const inf = m.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const alias of aliases) {
        if (Object.prototype.hasOwnProperty.call(dict, alias)) {
          inf[dict[alias]] = val;
        }
      }
    }
  }

  // Controller state machine & timers
  let currentState = HOST_STATES.IDLE_SHOWMAN;
  let oneShotState = null;
  let oneShotTimer = 0;
  let walkCyclePhase = 0;
  let walkIntensity = 0;
  let patrolTimer = 0;
  let patrolDir = -1;
  let patrolOffsetX = 0; // relative to wing anchor (-0.18 .. +0.18)
  let patrolYaw = 0;

  // Weights smoothed via exponential damp for zero-snap layered transitions
  let talkBlend = 0;
  let danceBlend = 0;
  let kingBlend = 0;
  let shockBlend = 0;
  let scepticBlend = 0;
  let spinBlend = 0;
  let walkBlend = 0;
  let crownVisibility = 0;
  let lookXSmoothed = 0;
  let lookYSmoothed = 0;
  let boardGlanceTimer = 0;
  let smoothedLip = 0;

  // Blinking biomechanics (natural blinks every 2.5 - 5.5s, occasional double blink)
  let nextBlinkIn = 2.8;
  let blinkPhase = 0;
  let doubleBlinkQueued = false;

  // Foot ground stabilizer tracking base Hips Y delta from gesture_1
  const animHipsBaseY = bones.Hips ? bones.Hips.position.y : 0.967;

  return {
    root: hostRoot,
    walkGroup,
    model,
    bones,
    boneNames: Object.keys(bones),
    animationNames: animations.map((a) => a.name || 'clip_0'),
    morphTargetNames: detectedMorphNames,
    hasSyntheticMorphs: Boolean(synthInfo),
    getState: () => currentState,
    setMicEnabled(enabled) {
      micEnabled = Boolean(enabled);
      handMic.visible = micEnabled;
    },
    notifyLetterReveal() {
      boardGlanceTimer = 1.65;
    },
    triggerOneShot(stateOrShortName, durationSec = 3.2) {
      const map = {
        talk: HOST_STATES.TALK_HOST,
        dance: HOST_STATES.CELEBRATE_DANCE,
        king: HOST_STATES.KING_GODMODE,
        shock: HOST_STATES.SHOCK_BANKRUPT,
        sceptic: HOST_STATES.MEME_SCEPTIC,
        walk: HOST_STATES.WALK_STAGE,
        spin: HOST_STATES.SPIN_HYPE,
      };
      const resolved = HOST_STATES[stateOrShortName] || map[stateOrShortName] || HOST_STATES.IDLE_SHOWMAN;
      oneShotState = resolved;
      oneShotTimer = durationSec;
      if (resolved === HOST_STATES.WALK_STAGE) {
        patrolDir = patrolOffsetX > 0 ? -1 : 1;
      }
    },
    update(dt, ctx = {}) {
      const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      const {
        tSec = 0,
        isSpeaking = false,
        isSpinning = false,
        isKing = false,
        isGift = false,
        isShock = false,
        isSceptic = false,
        musicPlaying = false,
        lipLevel = 0,
        voiceLevel = 0,
        reducedMotion = false,
        maxPatrolSpan = 0.24,
        baseYaw = -0.32,
        userYawRad = 0,
      } = ctx;

      if (oneShotTimer > 0) {
        oneShotTimer = Math.max(0, oneShotTimer - safeDt);
        if (oneShotTimer === 0) oneShotState = null;
      }
      if (boardGlanceTimer > 0) {
        boardGlanceTimer = Math.max(0, boardGlanceTimer - safeDt);
      }

      // Resolve priority State Machine state
      let desiredState = HOST_STATES.IDLE_SHOWMAN;
      if (oneShotState) {
        desiredState = oneShotState;
      } else if (isShock) {
        desiredState = HOST_STATES.SHOCK_BANKRUPT;
      } else if (isKing) {
        desiredState = HOST_STATES.KING_GODMODE;
      } else if (isGift) {
        desiredState = HOST_STATES.CELEBRATE_DANCE;
      } else if (isSceptic) {
        desiredState = HOST_STATES.MEME_SCEPTIC;
      } else if (isSpinning) {
        desiredState = HOST_STATES.SPIN_HYPE;
      } else if (isSpeaking) {
        desiredState = HOST_STATES.TALK_HOST;
      } else if (!reducedMotion) {
        patrolTimer += safeDt;
        if (patrolTimer > 15.5 && patrolTimer < 18.8) {
          desiredState = HOST_STATES.WALK_STAGE;
        } else if (patrolTimer >= 18.8) {
          patrolTimer = 0;
          patrolDir = patrolOffsetX > 0 ? -1 : 1;
        }
      }
      currentState = desiredState;

      // Update Layer 0: AnimationMixer
      const animSpeed =
        currentState === HOST_STATES.WALK_STAGE
          ? 0.25
          : currentState === HOST_STATES.TALK_HOST
            ? 0.65
            : currentState === HOST_STATES.CELEBRATE_DANCE
              ? 1.15
              : currentState === HOST_STATES.IDLE_SHOWMAN
                ? 0.88
                : 0.35;
      if (!reducedMotion) {
        mixer.update(safeDt * animSpeed);
      }

      // Lock Hips horizontal translation so host never drifts away from podium anchor
      if (bones.Hips) {
        bones.Hips.position.x = 0;
        bones.Hips.position.z = 0;
        const hipsDeltaY = bones.Hips.position.y - animHipsBaseY;
        bones.Hips.position.y = animHipsBaseY + THREE.MathUtils.clamp(hipsDeltaY, -0.02, 0.02);
      }
      modelPivot.updateMatrixWorld(true);

      // Snapshot post-mixer animated quaternions for zero-snap layered blending
      for (const bName of CORE_BONES) {
        if (bones[bName]) {
          _qAnimTmp[bName].copy(bones[bName].quaternion);
        }
      }

      // Smooth state transition weights (0.25 - 0.45s exponential damp)
      talkBlend = THREE.MathUtils.damp(talkBlend, currentState === HOST_STATES.TALK_HOST ? 1 : 0, 8.5, safeDt);
      danceBlend = THREE.MathUtils.damp(danceBlend, currentState === HOST_STATES.CELEBRATE_DANCE ? 1 : 0, 7.5, safeDt);
      kingBlend = THREE.MathUtils.damp(kingBlend, currentState === HOST_STATES.KING_GODMODE ? 1 : 0, 7.0, safeDt);
      shockBlend = THREE.MathUtils.damp(shockBlend, currentState === HOST_STATES.SHOCK_BANKRUPT ? 1 : 0, 10.0, safeDt);
      scepticBlend = THREE.MathUtils.damp(scepticBlend, currentState === HOST_STATES.MEME_SCEPTIC ? 1 : 0, 8.5, safeDt);
      spinBlend = THREE.MathUtils.damp(spinBlend, currentState === HOST_STATES.SPIN_HYPE ? 1 : 0, 8.0, safeDt);
      walkBlend = THREE.MathUtils.damp(walkBlend, currentState === HOST_STATES.WALK_STAGE ? 1 : 0, 7.0, safeDt);

      // Walk patrol displacement strictly bounded inside safe right wing
      if (walkBlend > 0.05 && !reducedMotion) {
        walkIntensity = walkBlend;
        walkCyclePhase += safeDt * 6.8;
        const stepSpeed = 0.22 * walkBlend;
        patrolOffsetX += patrolDir * stepSpeed * safeDt;
        if (patrolOffsetX >= maxPatrolSpan) {
          patrolOffsetX = maxPatrolSpan;
          patrolDir = -1;
        } else if (patrolOffsetX <= -maxPatrolSpan) {
          patrolOffsetX = -maxPatrolSpan;
          patrolDir = 1;
        }
      } else {
        walkIntensity = THREE.MathUtils.damp(walkIntensity, 0, 9.0, safeDt);
        patrolOffsetX = THREE.MathUtils.damp(patrolOffsetX, 0, 3.2, safeDt);
      }

      // Vertical groove & shock tremor
      const beatGroove = !reducedMotion
        ? musicPlaying
          ? Math.abs(Math.sin(tSec * 4.5)) * 0.022
          : Math.sin(tSec * 1.9) * 0.008
        : 0;
      const danceJump = danceBlend * (!reducedMotion ? Math.abs(Math.sin(tSec * 7.8)) * 0.065 : 0);
      const walkStepBounce = Math.abs(Math.sin(walkCyclePhase)) * 0.032 * walkIntensity;
      const shockTremorX = shockBlend * (!reducedMotion ? Math.sin(tSec * 30) * 0.015 : 0);

      walkGroup.position.set(patrolOffsetX + shockTremorX, walkStepBounce + danceJump + beatGroove * 0.4, 0);

      // Facing yaw transitions smoothly between stage walk, wheel hype, and camera address
      const targetWalkYaw =
        walkBlend > 0.25
          ? patrolDir > 0
            ? 0.48
            : -0.78
          : spinBlend > 0.4
            ? -0.56
            : talkBlend > 0.3 || scepticBlend > 0.3 || shockBlend > 0.3
              ? -0.22
              : baseYaw + Math.sin(tSec * 0.52) * 0.06;
      patrolYaw = THREE.MathUtils.damp(patrolYaw, targetWalkYaw + userYawRad, 6.5, safeDt);
      walkGroup.rotation.y = patrolYaw;

      const shadowShrink = Math.max(0.66, 1 - (danceJump + walkStepBounce) * 2.2);
      contactShadow.scale.setScalar(shadowShrink);

      // --- Layer 1: Additive & Layered Skeletal Kinematics (ZERO snaps / ZERO joint flips!) ---
      const legWave = Math.sin(walkCyclePhase) * walkIntensity;
      const legCos = Math.cos(walkCyclePhase) * walkIntensity;

      // Legs: Walk Cycle, Dance Bounce, Shock Stance
      const legOverride = Math.min(1, walkBlend + danceBlend * 0.85 + shockBlend * 0.9 + kingBlend * 0.7);
      if (legOverride > 0.01) {
        const lHipX =
          -legWave * 0.42 +
          danceBlend * (-0.16 - Math.sin(tSec * 7.8) * 0.18) +
          shockBlend * -0.14;
        const rHipX =
          legWave * 0.42 +
          danceBlend * (-0.16 + Math.sin(tSec * 7.8) * 0.18) +
          shockBlend * -0.14;
        const lKneeX =
          Math.max(0, -legCos * 0.52) * walkIntensity +
          danceBlend * (0.28 + Math.max(0, Math.sin(tSec * 7.8)) * 0.25) +
          shockBlend * 0.26;
        const rKneeX =
          Math.max(0, legCos * 0.52) * walkIntensity +
          danceBlend * (0.28 + Math.max(0, -Math.sin(tSec * 7.8)) * 0.25) +
          shockBlend * 0.26;

        applyPoseAngles('LeftUpLeg', true, legOverride, [1, 0, 0, lHipX, 0, 0, 1, 0.04 * (shockBlend + kingBlend)]);
        applyPoseAngles('RightUpLeg', true, legOverride, [1, 0, 0, rHipX, 0, 0, 1, -0.04 * (shockBlend + kingBlend)]);
        applyPoseAngles('LeftLeg', true, legOverride, [1, 0, 0, lKneeX]);
        applyPoseAngles('RightLeg', true, legOverride, [1, 0, 0, rKneeX]);
      }

      // Spine / Chest breathing & posture lean
      const spineBlend = Math.min(1, 0.3 + spinBlend + shockBlend + kingBlend + danceBlend + talkBlend * 0.6);
      const breathPitch = Math.sin(tSec * 2.1) * 0.018;
      const spinePitch =
        breathPitch +
        spinBlend * 0.12 + // Lean excitedly toward wheel
        shockBlend * -0.22 + // Jerk backward in shock
        kingBlend * -0.09 + // Proud royal chest up
        danceBlend * (Math.sin(tSec * 7.8) * 0.08);
      const spineRoll =
        walkIntensity * -Math.sin(walkCyclePhase) * 0.03 +
        danceBlend * Math.sin(tSec * 3.9) * 0.09 +
        scepticBlend * 0.05;
      const spineYaw = spinBlend * -0.14 + talkBlend * Math.sin(tSec * 2.6) * 0.06;

      applyPoseAngles('Spine', false, spineBlend, [1, 0, 0, spinePitch * 0.4, 0, 0, 1, spineRoll * 0.5]);
      applyPoseAngles('Spine2', false, spineBlend, [1, 0, 0, spinePitch * 0.6, 0, 1, 0, spineYaw, 0, 0, 1, spineRoll * 0.5]);

      // Head & Eyes Look-At (Viewers <-> 3D Wheel <-> 3D Board)
      let targetLookY = Math.sin(tSec * 0.65) * 0.11;
      let targetLookX = breathPitch * 1.2;
      let targetHeadRoll = 0;

      if (spinBlend > 0.3) {
        targetLookY = -0.34;
        targetLookX = 0.08 + Math.sin(tSec * 5.4) * 0.04;
      } else if (boardGlanceTimer > 0) {
        targetLookY = -0.28;
        targetLookX = -0.26;
      } else if (scepticBlend > 0.25) {
        targetLookY = 0.1 + Math.sin(tSec * 4.5) * 0.04;
        targetLookX = -0.04;
        targetHeadRoll = -0.16;
      } else if (shockBlend > 0.25) {
        targetLookY = -0.08;
        targetLookX = -0.12;
        targetHeadRoll = Math.sin(tSec * 26) * 0.04;
      } else if (talkBlend > 0.25) {
        const emphasis = Math.min(1, Math.max(lipLevel, voiceLevel));
        targetLookY = Math.sin(tSec * 2.2) * 0.09;
        targetLookX = 0.05 * emphasis + Math.sin(tSec * 6.5) * 0.04;
        targetHeadRoll = Math.cos(tSec * 1.8) * 0.06;
      } else if (kingBlend > 0.25) {
        targetLookY = 0.05;
        targetLookX = -0.1;
      }

      lookYSmoothed = THREE.MathUtils.damp(lookYSmoothed, targetLookY, 7.5, safeDt);
      lookXSmoothed = THREE.MathUtils.damp(lookXSmoothed, targetLookX, 7.5, safeDt);

      applyPoseAngles('Neck', false, 0.72, [0, 1, 0, lookYSmoothed * 0.42, 1, 0, 0, lookXSmoothed * 0.35]);
      applyPoseAngles('Head', false, 0.86, [
        0,
        1,
        0,
        lookYSmoothed * 0.58,
        1,
        0,
        0,
        lookXSmoothed * 0.65,
        0,
        0,
        1,
        targetHeadRoll,
      ]);

      // Arms & Showman Microphone Choreography
      const totalArmOverride = Math.max(
        walkBlend,
        talkBlend,
        danceBlend,
        kingBlend,
        shockBlend,
        scepticBlend,
        spinBlend,
        micEnabled ? 0.85 : 0
      );

      if (totalArmOverride > 0.01) {
        // Compute Right Arm pose blending cleanly between holding mic relaxed vs raising to mouth vs celebrating vs shock
        const idleMicWeight = Math.max(0, 1 - talkBlend - danceBlend - shockBlend - kingBlend - walkBlend);
        const rArmPitch =
          idleMicWeight * (micEnabled ? -0.34 : -0.05) +
          walkBlend * (-0.12 + legWave * 0.32) +
          talkBlend * (-0.82 + Math.sin(tSec * 4.8) * 0.04) +
          spinBlend * -0.44 +
          danceBlend * (-1.92 + Math.cos(tSec * 7.8) * 0.28) +
          kingBlend * -1.62 +
          shockBlend * -2.02 +
          scepticBlend * -0.25;

        const rArmOutZ =
          idleMicWeight * -0.08 +
          talkBlend * 0.24 + // bring arm inward toward chin/mouth
          danceBlend * -0.02 +
          kingBlend * 0.1 + // keep royal raised fist clear of wheel rim
          shockBlend * -0.22;

        const rArmYaw = talkBlend * 0.56 + danceBlend * 0.22 + kingBlend * 0.28;

        const rForeArmPitch =
          idleMicWeight * (micEnabled ? -0.82 : -0.24) +
          walkBlend * -0.42 +
          talkBlend * -1.46 + // brings hand mic right under chin/mouth
          spinBlend * -0.95 +
          danceBlend * (-0.52 + Math.sin(tSec * 7.8) * 0.22) +
          kingBlend * -0.62 +
          shockBlend * -1.62 + // hands up near temples
          scepticBlend * -0.78;

        // Left Arm expressive gestures (open palm, fist pump, head-grab shock, sceptic hip/hand)
        const lIdleW = Math.max(0, 1 - talkBlend - danceBlend - shockBlend - kingBlend - scepticBlend - walkBlend - spinBlend);
        const lArmPitch =
          lIdleW * -0.08 +
          walkBlend * (-0.1 - legWave * 0.34) +
          talkBlend * (-0.64 + Math.sin(tSec * 5.8) * 0.24) +
          spinBlend * -0.48 +
          danceBlend * (-2.05 + Math.sin(tSec * 7.8) * 0.36) +
          kingBlend * -0.52 +
          shockBlend * -2.02 +
          scepticBlend * -0.75;

        const lArmOutZ =
          lIdleW * 0.08 +
          talkBlend * (0.22 + Math.cos(tSec * 4.2) * 0.1) +
          danceBlend * 0.4 +
          kingBlend * 0.24 +
          shockBlend * 0.35 +
          scepticBlend * 0.38;

        const lForeArmPitch =
          lIdleW * -0.24 +
          walkBlend * -0.38 +
          talkBlend * (-0.95 - Math.sin(tSec * 5.8) * 0.2) +
          spinBlend * -0.78 +
          danceBlend * -0.48 +
          kingBlend * -0.82 +
          shockBlend * -1.62 +
          scepticBlend * -1.25;

        applyPoseAngles('RightArm', true, totalArmOverride, [1, 0, 0, rArmPitch, 0, 0, 1, rArmOutZ, 0, 1, 0, rArmYaw]);
        applyPoseAngles('RightForeArm', true, totalArmOverride, [1, 0, 0, rForeArmPitch]);
        applyPoseAngles('LeftArm', true, totalArmOverride, [1, 0, 0, lArmPitch, 0, 0, 1, lArmOutZ]);
        applyPoseAngles('LeftForeArm', true, totalArmOverride, [1, 0, 0, lForeArmPitch]);

        // Rotate palm gently inward toward face when talking
        if (micEnabled) {
          applyPoseAngles('RightHand', true, Math.max(0.7, talkBlend), [0, 1, 0, -0.34 * talkBlend, 0, 0, 1, 0.18]);
        }
      }

      // Curl RightHand fingers cleanly into palm (+X local axis in Avaturn bind pose) around golden mic grip
      if (micEnabled) {
        _axisModel.set(1, 0, 0);
        _qDelta.setFromAxisAngle(_axisModel, 0.96);
        for (const f of ['RightHandIndex1', 'RightHandMiddle1', 'RightHandRing1', 'RightHandPinky1']) {
          const fb = bones[f];
          if (fb && relaxedQuats[f]) fb.quaternion.copy(relaxedQuats[f]).multiply(_qDelta);
        }
        _qDelta.setFromAxisAngle(_axisModel, 1.12);
        for (const f2 of ['RightHandIndex2', 'RightHandMiddle2', 'RightHandRing2', 'RightHandPinky2']) {
          const fb2 = bones[f2];
          if (fb2 && relaxedQuats[f2]) fb2.quaternion.copy(relaxedQuats[f2]).multiply(_qDelta);
        }
        const thumbB = bones.RightHandThumb1;
        if (thumbB && relaxedQuats.RightHandThumb1) {
          _axisModel.set(0, 0, 1);
          _qDelta.setFromAxisAngle(_axisModel, 0.35);
          thumbB.quaternion.copy(relaxedQuats.RightHandThumb1).multiply(_qDelta);
        }
      }

      // King Gold Crown reveal & spin above head on Tier 4 / Jackpot / King test
      const wantCrown = kingBlend > 0.12 || danceBlend > 0.45;
      crownVisibility = THREE.MathUtils.damp(crownVisibility, wantCrown ? 1 : 0, 9.0, safeDt);
      if (crownVisibility > 0.02) {
        kingCrown.visible = true;
        kingCrown.scale.setScalar(crownVisibility);
        kingCrown.position.y = kingCrown.userData.baseY + (1 - crownVisibility) * 0.16 + Math.sin(tSec * 3.8) * 0.012;
        if (!reducedMotion) kingCrown.rotation.y += safeDt * (isKing ? 2.6 : 1.6);
      } else {
        kingCrown.visible = false;
      }

      // --- Layer 2: Facial Morphs & Multi-Channel Lip-Sync ---
      // 1) Organic eye blinking (every 2.5 - 5.5s, occasional quick double blink)
      nextBlinkIn -= safeDt;
      if (nextBlinkIn <= 0 && blinkPhase <= 0) {
        blinkPhase = 0.001;
        doubleBlinkQueued = Math.random() < 0.24;
      }
      let blinkAmount = 0;
      if (blinkPhase > 0) {
        blinkPhase += safeDt * 6.8;
        if (blinkPhase < Math.PI) {
          blinkAmount = Math.sin(blinkPhase);
        } else if (doubleBlinkQueued) {
          doubleBlinkQueued = false;
          blinkPhase = 0.001;
        } else {
          blinkPhase = 0;
          nextBlinkIn = 2.5 + Math.random() * 3.0;
        }
      }

      // 2) Lip-Sync envelope (real audio level + hybrid Android syllable pulse during TALK_HOST)
      const hybridSpeech =
        currentState === HOST_STATES.TALK_HOST || isSpeaking
          ? Math.max(
              lipLevel,
              voiceLevel * 1.15,
              0.24 +
                0.36 * Math.abs(Math.sin(tSec * 12.6)) +
                0.24 * Math.max(0, Math.sin(tSec * 7.3 + 0.9))
            )
          : Math.max(lipLevel, voiceLevel);
      smoothedLip = THREE.MathUtils.damp(smoothedLip, Math.min(1, hybridSpeech), 22, safeDt);

      // Compute facial morph targets per active expression
      const jawOpenTarget = Math.min(
        1,
        smoothedLip * 0.88 + shockBlend * 0.86 + danceBlend * 0.28 + spinBlend * 0.14
      );
      const funnelTarget =
        (currentState === HOST_STATES.TALK_HOST || isSpeaking)
          ? Math.max(0, Math.sin(tSec * 9.4)) * smoothedLip * 0.55
          : spinBlend * 0.3;
      const puckerTarget =
        (currentState === HOST_STATES.TALK_HOST || isSpeaking)
          ? Math.max(0, Math.cos(tSec * 8.1)) * smoothedLip * 0.42
          : 0;

      const smileL = Math.min(1, 0.22 + danceBlend * 0.78 + kingBlend * 0.68 + scepticBlend * 0.48);
      const smileR = Math.min(1, 0.22 + danceBlend * 0.78 + kingBlend * 0.68 - scepticBlend * 0.1);
      const frownTarget = shockBlend * 0.85;
      const squintTarget = danceBlend * 0.65 + kingBlend * 0.45;
      const eyeWideTarget = Math.min(1, shockBlend * 0.92 + spinBlend * 0.45);
      const finalBlinkL = Math.max(0, Math.min(1, blinkAmount * (1 - shockBlend * 0.8)));
      const finalBlinkR = finalBlinkL;

      const browInner = Math.min(1, shockBlend * 0.95 + spinBlend * 0.5 + (talkBlend * smoothedLip * 0.3));
      const browOuterL = Math.min(1, scepticBlend * 0.96 + shockBlend * 0.7);
      const browOuterR = Math.min(1, shockBlend * 0.7 + danceBlend * 0.35);
      const browDownR = Math.min(1, scepticBlend * 0.88);
      const browDownL = 0;

      setMorphTargetValue('jawOpen', jawOpenTarget, 24, safeDt);
      setMorphTargetValue('viseme_aa', jawOpenTarget * 0.9, 24, safeDt);
      setMorphTargetValue('mouthFunnel', funnelTarget, 20, safeDt);
      setMorphTargetValue('viseme_O', funnelTarget, 20, safeDt);
      setMorphTargetValue('mouthPucker', puckerTarget, 20, safeDt);
      setMorphTargetValue('mouthSmileLeft', smileL, 10, safeDt);
      setMorphTargetValue('mouthSmileRight', smileR, 10, safeDt);
      setMorphTargetValue('viseme_E', smileL * 0.45, 16, safeDt);
      setMorphTargetValue('mouthFrownLeft', frownTarget, 12, safeDt);
      setMorphTargetValue('mouthFrownRight', frownTarget, 12, safeDt);
      setMorphTargetValue('cheekSquintLeft', squintTarget, 10, safeDt);
      setMorphTargetValue('cheekSquintRight', squintTarget, 10, safeDt);
      setMorphTargetValue('eyeBlinkLeft', finalBlinkL, 28, safeDt);
      setMorphTargetValue('eyeBlinkRight', finalBlinkR, 28, safeDt);
      setMorphTargetValue('eyeWideLeft', eyeWideTarget, 16, safeDt);
      setMorphTargetValue('eyeWideRight', eyeWideTarget, 16, safeDt);
      setMorphTargetValue('browInnerUp', browInner, 14, safeDt);
      setMorphTargetValue('browOuterUpLeft', browOuterL, 14, safeDt);
      setMorphTargetValue('browOuterUpRight', browOuterR, 14, safeDt);
      setMorphTargetValue('browDownRight', browDownR, 14, safeDt);
      setMorphTargetValue('browDownLeft', browDownL, 14, safeDt);

      if (synthInfo?.mouthShaderUniform) {
        synthInfo.mouthShaderUniform.value = THREE.MathUtils.clamp(morphState.jawOpen || 0, 0, 1);
      }
    },
    dispose() {
      mixer.stopAllAction();
      shadowTex.dispose();
      model.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m?.dispose?.());
        }
      });
    },
  };
}
