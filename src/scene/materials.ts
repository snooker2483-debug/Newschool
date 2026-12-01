import * as THREE from 'three';

export interface CampusMaterials {
  grassMain: THREE.MeshStandardMaterial;
  grassLight: THREE.MeshStandardMaterial;
  grassLawn: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  paddyWater: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  campusRoad: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  wallCream: THREE.MeshStandardMaterial;
  wallWhite: THREE.MeshStandardMaterial;
  wallSoftYellow: THREE.MeshStandardMaterial;
  wallSage: THREE.MeshStandardMaterial;
  roofOrange: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  roofBlue: THREE.MeshStandardMaterial;
  roofGreen: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  domeSilver: THREE.MeshStandardMaterial;
  domeSteel: THREE.MeshStandardMaterial;
  brickAncient: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  windowLit: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  lampPole: THREE.MeshStandardMaterial;
  lampGlowCone: THREE.MeshBasicMaterial;
  buildingLampBulb: THREE.MeshStandardMaterial;
  buildingLightHalo: THREE.MeshBasicMaterial;
  redCross: THREE.MeshStandardMaterial;
  flagMat: THREE.MeshStandardMaterial;
  schoolSignMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  carColors: THREE.MeshStandardMaterial[];
  foliageGreens: THREE.MeshStandardMaterial[];
  trunkMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeTextSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  maxAnisotropy: number,
  width = 1024,
  height = 256,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtitle) {
    ctx.font = 'bold 54px Prompt, Sarabun, sans-serif';
    ctx.fillText(title, width / 2, height * 0.38);
    ctx.font = '600 38px Prompt, Sarabun, sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.72);
  } else {
    ctx.font = 'bold 52px Prompt, Sarabun, sans-serif';
    ctx.fillText(title, width / 2, height / 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeThaiFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  const h = canvas.height;
  // Red 1/6, White 1/6, Navy Blue 2/6, White 1/6, Red 1/6
  ctx.fillStyle = '#d92b2b';
  ctx.fillRect(0, 0, canvas.width, h / 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, h / 6, canvas.width, h / 6);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, (h * 2) / 6, canvas.width, (h * 2) / 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, (h * 4) / 6, canvas.width, h / 6);
  ctx.fillStyle = '#d92b2b';
  ctx.fillRect(0, (h * 5) / 6, canvas.width, h / 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeHighwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#474e59';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect((i * 73) % 512, (i * 41) % 256, 4, 2);
  }

  // White edge shoulders
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 14, 512, 6);
  ctx.fillRect(0, 236, 512, 6);

  // Dashed yellow centerline
  ctx.fillStyle = '#fbbf24';
  for (let x = 16; x < 512; x += 64) {
    ctx.fillRect(x, 124, 36, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.35)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.12)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCampusMaterials(maxAnisotropy: number): CampusMaterials {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = (t: THREE.Texture): THREE.Texture => {
    textures.push(t);
    return t;
  };

  const highwayTex = trackTex(makeHighwayTexture(maxAnisotropy));
  const flagTex = trackTex(makeThaiFlagTexture(maxAnisotropy));
  const schoolSignTex = trackTex(
    makeTextSignTexture(
      'โรงเรียนสุพรรณบุรีปัญญานุกูล',
      'จังหวัดสุพรรณบุรี',
      '#1e3a8a',
      '#fbbf24',
      '#ffffff',
      maxAnisotropy,
    ),
  );
  const contactTex = trackTex(makeContactShadowTexture());

  const windowLit = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xffc864,
      emissiveIntensity: 0.0,
      roughness: 0.18,
      metalness: 0.55,
    }),
  );

  const lampBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffb830,
      emissiveIntensity: 0.05,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const lampGlowCone = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd57e,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const buildingLampBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff7d6,
      emissive: 0xffc65c,
      emissiveIntensity: 0.0,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const buildingLightHalo = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd88a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  return {
    grassMain: track(new THREE.MeshStandardMaterial({ color: 0x76c455, roughness: 0.92, metalness: 0.0 })),
    grassLight: track(new THREE.MeshStandardMaterial({ color: 0x90d665, roughness: 0.9, metalness: 0.0 })),
    grassLawn: track(new THREE.MeshStandardMaterial({ color: 0x5ab549, roughness: 0.88, metalness: 0.0 })),
    soil: track(new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.95, metalness: 0.0 })),
    paddyWater: track(new THREE.MeshStandardMaterial({ color: 0x67b868, roughness: 0.4, metalness: 0.1 })),
    asphalt: track(new THREE.MeshStandardMaterial({ map: highwayTex, roughness: 0.88, metalness: 0.05 })),
    campusRoad: track(new THREE.MeshStandardMaterial({ color: 0x9aa3af, roughness: 0.85, metalness: 0.04 })),
    sidewalk: track(new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.85, metalness: 0.02 })),
    wallCream: track(new THREE.MeshStandardMaterial({ color: 0xfbf5e8, roughness: 0.78, metalness: 0.02 })),
    wallWhite: track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75, metalness: 0.02 })),
    wallSoftYellow: track(new THREE.MeshStandardMaterial({ color: 0xfef0c7, roughness: 0.78, metalness: 0.02 })),
    wallSage: track(new THREE.MeshStandardMaterial({ color: 0xe6f2e6, roughness: 0.78, metalness: 0.02 })),
    roofOrange: track(new THREE.MeshStandardMaterial({ color: 0xea6a2f, roughness: 0.48, metalness: 0.12 })),
    roofRed: track(new THREE.MeshStandardMaterial({ color: 0xd9453b, roughness: 0.5, metalness: 0.1 })),
    roofBlue: track(new THREE.MeshStandardMaterial({ color: 0x2c6ce5, roughness: 0.45, metalness: 0.15 })),
    roofGreen: track(new THREE.MeshStandardMaterial({ color: 0x2ea063, roughness: 0.48, metalness: 0.12 })),
    roofSlate: track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.25 })),
    domeSilver: track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.28,
        metalness: 0.65,
      }),
    ),
    domeSteel: track(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.35,
        metalness: 0.45,
      }),
    ),
    brickAncient: track(
      new THREE.MeshStandardMaterial({
        color: 0xb9683b,
        roughness: 0.9,
        metalness: 0.02,
        flatShading: true,
      }),
    ),
    woodWarm: track(new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85, metalness: 0.02 })),
    darkTrim: track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })),
    windowLit,
    lampBulb,
    lampPole: track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 })),
    lampGlowCone,
    buildingLampBulb,
    buildingLightHalo,
    redCross: track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.15,
        roughness: 0.4,
      }),
    ),
    flagMat: track(
      new THREE.MeshStandardMaterial({
        map: flagTex,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    ),
    schoolSignMat: track(
      new THREE.MeshStandardMaterial({
        map: schoolSignTex,
        emissiveMap: schoolSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.08,
        roughness: 0.4,
        metalness: 0.1,
      }),
    ),
    contactShadowMat: track(
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      }),
    ),
    carColors: [
      track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.4 })),
      track(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.25, metalness: 0.4 })),
      track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.4 })),
      track(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.25, metalness: 0.4 })),
    ],
    foliageGreens: [
      track(new THREE.MeshStandardMaterial({ color: 0x4ca644, roughness: 0.82, flatShading: true })),
      track(new THREE.MeshStandardMaterial({ color: 0x62b94e, roughness: 0.82, flatShading: true })),
      track(new THREE.MeshStandardMaterial({ color: 0x3a8d3c, roughness: 0.85, flatShading: true })),
    ],
    trunkMat: track(new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.9, flatShading: true })),
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
