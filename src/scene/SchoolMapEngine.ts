import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMPUS_LANDMARKS, OVERVIEW_CAMERA } from '../data/campusData';
import { createCampusMaterials, CampusMaterials } from './materials';
import {
  createAuditorium,
  createCafe,
  createCafeteria,
  createDomeHall,
  createEntranceGate,
  createFlagpole,
  createInfirmary,
  createLowPolyVehicle,
  createMainSchoolBuilding,
  createPlayground,
  createRuinedChedi,
  createSimpleBuilding,
  createStreetLamp,
} from './models';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

export interface EngineCallbacks {
  onSelectLandmark: (id: string | null) => void;
  onUpdateLabels: (labels: ProjectedLabel[]) => void;
  onUpdateCompass: (angleDeg: number) => void;
  onWebGLContextLost?: () => void;
}

// Pre-allocated scratch math helpers (Zero GC in loop)
const _projVec = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _skyDay = new THREE.Color(0x8fd3f4);
const _skySunrise = new THREE.Color(0xfba979);
const _skySunset = new THREE.Color(0xe87b6b);
const _skyNight = new THREE.Color(0x060d1e);
const _skyColor = new THREE.Color();

const _sunDay = new THREE.Color(0xfff4d6);
const _sunWarm = new THREE.Color(0xff9a52);
const _sunNight = new THREE.Color(0x5b7ab8);
const _sunColor = new THREE.Color();

const _hemiSkyDay = new THREE.Color(0xbce8ff);
const _hemiSkyNight = new THREE.Color(0x101c38);
const _hemiGroundDay = new THREE.Color(0x6eb84e);
const _hemiGroundNight = new THREE.Color(0x04070e);

export class SchoolMapEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private mats: CampusMaterials;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private nightLights: THREE.PointLight[] = [];
  private streetLights: THREE.PointLight[] = [];
  private starMaterial: THREE.PointsMaterial;
  private moonMesh: THREE.Mesh;
  private sunOrbMesh: THREE.Mesh;

  private flagMesh: THREE.Mesh | null = null;
  private flagBasePositions: Float32Array | null = null;
  private vehicles: { mesh: THREE.Group; speed: number; dir: number; laneZ: number }[] = [];

  private clickables: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private flyActive = false;
  private flyTargetCam = new THREE.Vector3();
  private flyTargetLook = new THREE.Vector3();

  private currentHour = 10.5;
  private targetHour = 10.5;
  private buildingLightsEnabled = true;
  private buildingLightBlend = 1.0;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private labelData: ProjectedLabel[] = CAMPUS_LANDMARKS.map((lm) => ({
    id: lm.id,
    x: 0,
    y: 0,
    visible: false,
    distance: 0,
  }));

  private handleResizeBound: () => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = SchoolMapEngine.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fd3f4);
    this.scene.fog = new THREE.FogExp2(0x8fd3f4, 0.0026);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      550,
    );
    this.camera.position.set(...OVERVIEW_CAMERA.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...OVERVIEW_CAMERA.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 145;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minPolarAngle = 0.12;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.75;
    this.controls.zoomSpeed = 0.95;
    this.controls.addEventListener('start', () => {
      this.flyActive = false;
    });

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createCampusMaterials(maxAniso);

    // Three-point outdoor sky lighting
    this.hemiLight = new THREE.HemisphereLight(0xbce8ff, 0x6eb84e, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.85);
    this.sunLight.position.set(55, 85, 45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 92;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 230;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Subtle cool rim fill from opposite horizon
    this.rimLight = new THREE.DirectionalLight(0xa5d8ff, 0.32);
    this.rimLight.position.set(-60, 35, -60);
    this.scene.add(this.rimLight);

    // Celestial stars & sun/moon orbs
    const { starMat, moon, sunOrb } = this.buildSkyBodies();
    this.starMaterial = starMat;
    this.moonMesh = moon;
    this.sunOrbMesh = sunOrb;

    // Build terrain, roads, buildings, trees, rice fields, streetlamps, vehicles
    this.buildTerrainAndBoundaries();
    this.buildCampusBuildings();
    this.buildInstancedFoliageAndPaddies();
    this.buildStreetLamps();
    this.buildAnimatedVehicles();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyAtmosphere(this.currentHour);

    this.handleResizeBound = this.onResize.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onWebGLContextLost?.();
    };

    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);

    this.startLoop();
  }

  private static detectSoftwareGl(): boolean {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private buildSkyBodies() {
    const starCount = 280;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 210;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 10;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.8,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    this.scene.add(stars);

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe484, fog: false }),
    );
    this.scene.add(sunOrb);

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false }),
    );
    this.scene.add(moon);

    return { starMat, moon, sunOrb };
  }

  private buildTerrainAndBoundaries() {
    // Broad seamless grass world extending to horizon fog
    const worldGround = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), this.mats.grassMain);
    worldGround.rotation.x = -Math.PI / 2;
    worldGround.position.y = 0;
    worldGround.receiveShadow = true;
    this.scene.add(worldGround);

    // Real-world shaped campus compound inner ground patch matching the aerial boundary polygon
    const campusPts: [number, number][] = [
      [-61.5, 38.6],
      [-59.5, -48.5],
      [-8.5, -44.5],
      [-6.0, -7.5],
      [21.5, -5.0],
      [33.5, 13.0],
      [40.0, 23.5],
      [85.5, 26.5],
      [85.5, 38.6],
    ];
    const campusShape = new THREE.Shape();
    campusShape.moveTo(campusPts[0][0], -campusPts[0][1]);
    for (let i = 1; i < campusPts.length; i++) {
      campusShape.lineTo(campusPts[i][0], -campusPts[i][1]);
    }
    campusShape.closePath();
    const campusPad = new THREE.Mesh(new THREE.ShapeGeometry(campusShape), this.mats.grassLight);
    campusPad.rotation.x = -Math.PI / 2;
    campusPad.position.y = 0.025;
    campusPad.receiveShadow = true;
    this.scene.add(campusPad);

    // West Boundary: Highway Road ("ถนนของกรมทางหลวง") along Z = +44
    const highway = new THREE.Mesh(new THREE.BoxGeometry(260, 0.08, 9.5), this.mats.asphalt);
    highway.position.set(0, 0.04, 44);
    highway.receiveShadow = true;
    this.scene.add(highway);

    // Campus Internal Paved Roads (elevated cleanly above grass at Y=0.05)
    // Spine entry road from gate (x = -25, z = 39 -> -36)
    const spineRoad = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 76), this.mats.campusRoad);
    spineRoad.position.set(-25, 0.05, 1);
    spineRoad.receiveShadow = true;
    this.scene.add(spineRoad);

    // Front cross campus avenue (z = +35, x = -55..+78)
    const frontAve = new THREE.Mesh(new THREE.BoxGeometry(134, 0.06, 3.6), this.mats.campusRoad);
    frontAve.position.set(12, 0.05, 36.2);
    frontAve.receiveShadow = true;
    this.scene.add(frontAve);

    // Mid campus avenue (z = +16.5, x = -42..+22)
    const midAve = new THREE.Mesh(new THREE.BoxGeometry(64, 0.06, 3.2), this.mats.campusRoad);
    midAve.position.set(-10, 0.05, 16.5);
    midAve.receiveShadow = true;
    this.scene.add(midAve);

    // Left courtyard road (x = -38, z = -34..+36)
    const leftRoad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 70), this.mats.campusRoad);
    leftRoad.position.set(-39, 0.05, 1);
    leftRoad.receiveShadow = true;
    this.scene.add(leftRoad);

    // School Perimeter Fence ("รั้วโรงเรียนล้อมรอบโรงเรียน")
    this.buildSchoolFence();
  }

  private buildCampusBuildings() {
    const add = (obj: THREE.Object3D, x: number, z: number, rotY = 0, clickable = true) => {
      obj.position.set(x, 0, z);
      obj.rotation.y = rotY;
      this.scene.add(obj);
      if (clickable) this.clickables.push(obj);
    };

    // --- WEST ENTRANCE ---
    const gate = createEntranceGate(this.mats, 'west_gate');
    add(gate, -25, 38.6, 0);

    // --- CENTRAL ZONE ---
    const { group: flagGroup, flagMesh } = createFlagpole(this.mats, 'flagpole');
    this.flagMesh = flagMesh;
    this.flagBasePositions = new Float32Array(flagMesh.geometry.attributes.position.array);
    add(flagGroup, -19, 29, 0);

    const dome = createDomeHall(this.mats, 'dome');
    add(dome, -7, 24, 0);

    const cafeteria = createCafeteria(this.mats, 'cafeteria');
    add(cafeteria, -9, 3, 0);

    const playground = createPlayground(this.mats, 'playground');
    add(playground, -33, 5, 0);

    // --- LEFT ZONE (NORTH SIDE) ---
    // อาคารเรียน 1 (3-story building running along Z)
    const b1 = createMainSchoolBuilding(20, 5.8, 3, this.mats, this.mats.roofOrange, 'building1');
    add(b1, -45, 18, Math.PI / 2);

    // โรงจอดรถ in front of Building 1
    const parking = new THREE.Group();
    const pRoof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 10), this.mats.roofSlate);
    pRoof.position.y = 2.5;
    parking.add(pRoof);
    for (const z of [-4, 0, 4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.5, 6), this.mats.lampPole);
      col.position.set(0, 1.25, z);
      parking.add(col);
    }
    add(parking, -35, 18.5, 0, false);

    // ร้านกาแฟ & เรือนกาแฟ 2
    const cafe1 = createCafe(this.mats, 'cafe');
    add(cafe1, -36, 33.2, 0);
    const cafe2 = createSimpleBuilding(4.2, 2.4, 3.6, this.mats.wallCream, this.mats.roofSlate, this.mats, 'cafe');
    add(cafe2, -30.5, 33.8, 0);

    // เรือนพยาบาล & เรือนพยาบาล 2
    const inf1 = createInfirmary(this.mats, 'infirmary');
    add(inf1, -51, 32.5, 0);
    const inf2 = createSimpleBuilding(4.5, 2.4, 3.6, this.mats.wallSoftYellow, this.mats.roofRed, this.mats, 'infirmary');
    add(inf2, -44, 33.8, 0);

    // เรือนดนตรีไทย & อาคารศิลปะ
    const musicPav = createSimpleBuilding(5.2, 2.6, 4.4, this.mats.wallCream, this.mats.roofOrange, this.mats, 'art_music', true);
    add(musicPav, -46, 4, Math.PI / 2);
    const artBldg = createSimpleBuilding(9.5, 3.2, 4.8, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'art_music');
    add(artBldg, -47, -4.5, Math.PI / 2);

    // หอพักขุนไกร
    const khunKrai = createSimpleBuilding(12, 3.0, 4.6, this.mats.wallCream, this.mats.roofOrange, this.mats, 'dorms_north');
    add(khunKrai, -55, -13, Math.PI / 2);

    // วัดโคกหม้อ (ร้าง) และลานปฏิบัติธรรม
    const chedi = createRuinedChedi(this.mats, 'temple');
    add(chedi, -30, -18, 0);

    // อาคารเรียน 3
    const b3 = createMainSchoolBuilding(15, 5.2, 2, this.mats, this.mats.roofOrange, 'building3');
    add(b3, -42, -26, Math.PI / 2);

    // บ้านพักรับรอง (เหนือ)
    const guestN1 = createSimpleBuilding(4.4, 2.4, 3.8, this.mats.wallCream, this.mats.roofRed, this.mats, 'dorms_north', true);
    add(guestN1, -52, -34, 0.2);
    const guestN2 = createSimpleBuilding(4.2, 2.4, 3.6, this.mats.wallCream, this.mats.roofRed, this.mats, 'dorms_north', true);
    add(guestN2, -47, -36, -0.1);

    // กลุ่มหอพักโซนเหนือ (พลายชุมพล, พลายเพชร, พลายแก้ว, พลายบัว, พิมพิลาไลย, แก้วกิริยา, พลายงาม, ร้อยฟ้า)
    const dormChumphon = createSimpleBuilding(14, 3.0, 4.6, this.mats.wallCream, this.mats.roofOrange, this.mats, 'dorms_north');
    add(dormChumphon, -41, -43, -0.25);
    const dormPetch = createSimpleBuilding(8.5, 2.8, 4.2, this.mats.wallWhite, this.mats.roofOrange, this.mats, 'dorms_north');
    add(dormPetch, -25, -42, 0.15);
    const dormKaew = createSimpleBuilding(7.5, 2.8, 4.0, this.mats.wallCream, this.mats.roofOrange, this.mats, 'dorms_north');
    add(dormKaew, -20, -33, Math.PI / 2);
    const dormBua = createSimpleBuilding(7.5, 2.8, 4.0, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_north');
    add(dormBua, -14, -32, Math.PI / 2);
    const dormPim = createSimpleBuilding(8.5, 2.8, 4.0, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_north');
    add(dormPim, -14, -22, Math.PI / 2);
    const dormKiriya = createSimpleBuilding(7.0, 2.8, 3.8, this.mats.wallCream, this.mats.roofOrange, this.mats, 'dorms_north');
    add(dormKiriya, -20, -16, Math.PI / 2);
    const dormNgam = createSimpleBuilding(7.5, 2.8, 3.8, this.mats.wallCream, this.mats.roofOrange, this.mats, 'dorms_north');
    add(dormNgam, -14, -12, Math.PI / 2);
    const dormRoyfa = createSimpleBuilding(7.0, 2.8, 3.8, this.mats.wallCream, this.mats.roofOrange, this.mats, 'dorms_north');
    add(dormRoyfa, -19, -5, Math.PI / 2);

    // --- RIGHT ZONE (SOUTH SIDE) ---
    // อาคารเรียน 2 (3-story main right-zone building)
    const b2 = createMainSchoolBuilding(22, 5.8, 3, this.mats, this.mats.roofOrange, 'building2');
    add(b2, 9, 12, 0);

    // หอประชุม
    const auditorium = createAuditorium(this.mats, 'auditorium');
    add(auditorium, 12, 27, 0);

    // ตึกคหกรรม
    const homeEc = createSimpleBuilding(12, 3.8, 5.5, this.mats.wallWhite, this.mats.roofSlate, this.mats, 'home_ec');
    add(homeEc, 26, 20, Math.PI / 2 - 0.15);

    // แฟลตครู (โซนกลาง-ขวา)
    const midFlats = createSimpleBuilding(11, 3.2, 4.4, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_south');
    add(midFlats, 15, 2.5, 0);

    // บ้านพักรับรอง 1 & 2, โรงผลิตน้ำ
    const guestS1 = createSimpleBuilding(4.8, 2.6, 4.0, this.mats.wallCream, this.mats.roofRed, this.mats, 'guest_water', true);
    add(guestS1, 37, 29.5, 0.12);
    const guestS2 = createSimpleBuilding(4.8, 2.6, 4.0, this.mats.wallCream, this.mats.roofRed, this.mats, 'guest_water', true);
    add(guestS2, 43.5, 30, -0.08);

    const waterPlant = createSimpleBuilding(5.2, 2.8, 4.2, this.mats.wallWhite, this.mats.roofOrange, this.mats, 'guest_water');
    add(waterPlant, 50.5, 30.5, 0);
    // Water tanks beside water plant
    for (const dx of [-1.2, 1.2]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.4, 10), this.mats.domeSteel);
      tank.position.set(50.5 + dx, 1.2, 27.2);
      tank.castShadow = true;
      this.scene.add(tank);
    }

    // แฟลตครู 1 & 2, หอพักพลายจิน & พลายยง
    const flat1 = createSimpleBuilding(7.5, 3.2, 4.4, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_south');
    add(flat1, 58.5, 31.5, 0);
    const flat2 = createSimpleBuilding(7.5, 3.2, 4.4, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_south');
    add(flat2, 67, 32, 0);
    const dormJin = createSimpleBuilding(5.5, 2.8, 4.0, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_south');
    add(dormJin, 74.5, 32.5, 0);
    const dormYong = createSimpleBuilding(5.5, 2.8, 4.0, this.mats.wallWhite, this.mats.roofBlue, this.mats, 'dorms_south');
    add(dormYong, 80.5, 32.5, 0);
  }

  private buildSchoolFence() {
    // Real-world school perimeter polygon matching the aerial yellow boundary
    // Main Entrance Gate gap on West (Highway) edge: x in [-28.5, -21.5] at z = 38.6
    interface FenceSegment {
      x1: number;
      z1: number;
      x2: number;
      z2: number;
    }

    const segments: FenceSegment[] = [
      // West (front along Highway) split around main entrance gate
      { x1: -61.5, z1: 38.6, x2: -28.5, z2: 38.6 },
      { x1: -21.5, z1: 38.6, x2: 85.5, z2: 38.6 },
      // South narrow tip closing front to rear strip
      { x1: 85.5, z1: 38.6, x2: 85.5, z2: 26.5 },
      // Rear edge of narrow roadside strip (behind หอพักพลายจิน-ยง, แฟลตครู, โรงผลิตน้ำ, บ้านพักรับรอง)
      { x1: 85.5, z1: 26.5, x2: 40.0, z2: 23.5 },
      // Step outward behind ตึกคหกรรม & อาคารเรียน 2
      { x1: 40.0, z1: 23.5, x2: 33.5, z2: 13.0 },
      { x1: 33.5, z1: 13.0, x2: 21.5, z2: -5.0 },
      // Step behind แปลงเกษตร & โรงอาหาร
      { x1: 21.5, z1: -5.0, x2: -6.0, z2: -7.5 },
      // Deep North-East flank along หอพักโซนเหนือ
      { x1: -6.0, z1: -7.5, x2: -8.5, z2: -44.5 },
      // Back North edge behind หอพักพลายเพชร & พลายชุมพล
      { x1: -8.5, z1: -44.5, x2: -59.5, z2: -48.5 },
      // North boundary
      { x1: -59.5, z1: -48.5, x2: -61.5, z2: 38.6 },
    ];

    const pillarTransforms: { x: number; z: number; rotY: number }[] = [];
    const railTransforms: { x: number; y: number; z: number; len: number; rotY: number }[] = [];
    const picketTransforms: { x: number; z: number; rotY: number }[] = [];

    for (const seg of segments) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const cx = (seg.x1 + seg.x2) / 2;
      const cz = (seg.z1 + seg.z2) / 2;
      const rotY = Math.atan2(-dz, dx);

      // Low concrete base wall
      const baseWall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.58, 0.44), this.mats.wallCream);
      baseWall.position.set(cx, 0.29, cz);
      baseWall.rotation.y = rotY;
      baseWall.castShadow = !this.isSoftwareGl;
      baseWall.receiveShadow = true;
      this.scene.add(baseWall);

      // Upper & mid painted metal rails
      railTransforms.push({ x: cx, y: 1.48, z: cz, len, rotY });
      railTransforms.push({ x: cx, y: 0.96, z: cz, len, rotY });

      // Pillars spaced cleanly along each boundary edge
      const bays = Math.max(1, Math.round(len / 4.2));
      for (let i = 0; i <= bays; i++) {
        const t = i / bays;
        pillarTransforms.push({ x: seg.x1 + dx * t, z: seg.z1 + dz * t, rotY });
      }

      // Vertical pickets along each segment
      const picketCount = Math.floor(len / 0.85);
      for (let i = 1; i < picketCount; i++) {
        const t = i / picketCount;
        picketTransforms.push({ x: seg.x1 + dx * t, z: seg.z1 + dz * t, rotY });
      }
    }

    // Metal fence rails
    const railGeo = new THREE.BoxGeometry(1, 0.1, 0.12);
    const railInst = new THREE.InstancedMesh(railGeo, this.mats.domeSteel, railTransforms.length);
    const dummy = new THREE.Object3D();
    railTransforms.forEach((r, idx) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(r.len, 1, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(idx, dummy.matrix);
    });
    railInst.computeBoundingSphere();
    this.scene.add(railInst);

    // Instanced concrete fence pillars & cute blue caps
    const pillarGeo = new THREE.BoxGeometry(0.44, 1.72, 0.44);
    pillarGeo.translate(0, 0.86, 0);
    const capGeo = new THREE.ConeGeometry(0.38, 0.34, 4);
    capGeo.rotateY(Math.PI / 4);
    capGeo.translate(0, 1.89, 0);

    const pillarInst = new THREE.InstancedMesh(pillarGeo, this.mats.wallWhite, pillarTransforms.length);
    const capInst = new THREE.InstancedMesh(capGeo, this.mats.roofBlue, pillarTransforms.length);
    pillarInst.castShadow = !this.isSoftwareGl;
    pillarInst.receiveShadow = true;

    pillarTransforms.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(idx, dummy.matrix);
      capInst.setMatrixAt(idx, dummy.matrix);
    });
    pillarInst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    this.scene.add(pillarInst);
    this.scene.add(capInst);

    // Instanced vertical pickets along every bay
    const picketGeo = new THREE.BoxGeometry(0.08, 0.94, 0.08);
    picketGeo.translate(0, 1.05, 0);
    const picketInst = new THREE.InstancedMesh(picketGeo, this.mats.domeSteel, picketTransforms.length);
    picketTransforms.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      picketInst.setMatrixAt(idx, dummy.matrix);
    });
    picketInst.computeBoundingSphere();
    this.scene.add(picketInst);
  }

  private buildInstancedFoliageAndPaddies() {
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    // 1A. แปลงเกษตร ("ag_plot") — Distinct raised vegetable beds & garden plot behind Cafeteria
    const agPlotGroup = new THREE.Group();
    agPlotGroup.userData.landmarkId = 'ag_plot';

    // Neat low-poly garden plot border pad
    const gardenBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 10.6), this.mats.sidewalk);
    gardenBase.position.set(4.8, 0.04, 0.6);
    gardenBase.receiveShadow = true;
    agPlotGroup.add(gardenBase);

    // Raised wooden-framed vegetable beds
    const cropPositions: [number, number][] = [];
    for (let row = 0; row < 4; row++) {
      const bz = -3.0 + row * 2.3;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 1.25), this.mats.soil);
      bed.position.set(4.5, 0.18, bz);
      bed.castShadow = !this.isSoftwareGl;
      bed.receiveShadow = true;
      agPlotGroup.add(bed);

      for (let cx = 1.6; cx <= 7.4; cx += 0.95) {
        cropPositions.push([cx, bz]);
      }
    }

    // Small cute agricultural tool/seedling pergola at the edge of แปลงเกษตร
    for (const pz of [-3.4, -0.4]) {
      for (const px of [8.2, 9.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), this.mats.woodWarm);
        post.position.set(px, 1.1, pz);
        agPlotGroup.add(post);
      }
    }
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 3.8), this.mats.roofOrange);
    shedRoof.position.set(8.7, 2.25, -1.9);
    shedRoof.rotation.z = -0.15;
    agPlotGroup.add(shedRoof);

    this.scene.add(agPlotGroup);
    this.clickables.push(agPlotGroup);

    // Instanced leafy vegetable clusters in แปลงเกษตร
    const cropGeo = new THREE.DodecahedronGeometry(0.32, 0);
    cropGeo.translate(0, 0.45, 0);
    const cropMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78, flatShading: true });
    const cropInst = new THREE.InstancedMesh(cropGeo, cropMat, cropPositions.length);
    cropPositions.forEach(([x, z], idx) => {
      dummy.position.set(x, 0.06, z);
      const s = 0.82 + (idx % 3) * 0.14;
      dummy.scale.set(s, s * 0.85, s);
      dummy.rotation.set(0, idx * 0.6, 0);
      dummy.updateMatrix();
      cropInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.33 + (idx % 4) * 0.02, 0.72, 0.44 + (idx % 3) * 0.05);
      cropInst.setColorAt(idx, tint);
    });
    cropInst.computeBoundingSphere();
    this.scene.add(cropInst);

    // 1B. ที่นา ("rice_field") — Separate expansive Rice Paddy Grid on the East side
    const riceFieldGroup = new THREE.Group();
    riceFieldGroup.userData.landmarkId = 'rice_field';

    // Dirt footpath separating แปลงเกษตร from ที่นา
    const farmPath = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 36), this.mats.sidewalk);
    farmPath.position.set(22, 0.03, -15);
    farmPath.receiveShadow = true;
    this.scene.add(farmPath);

    const paddyLocations: [number, number, number, number][] = [
      [33, -9, 13, 11],
      [48, -9, 13, 11],
      [33, -23, 13, 12],
      [48, -23, 13, 12],
      [63, -16, 12, 25],
    ];
    for (const [cx, cz, w, d] of paddyLocations) {
      const bund = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.16, d + 0.9), this.mats.soil);
      bund.position.set(cx, 0.08, cz);
      bund.receiveShadow = true;
      riceFieldGroup.add(bund);

      const paddy = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.06, d - 0.3), this.mats.paddyWater);
      paddy.position.set(cx, 0.17, cz);
      paddy.receiveShadow = true;
      riceFieldGroup.add(paddy);
    }

    this.scene.add(riceFieldGroup);
    this.clickables.push(riceFieldGroup);

    // Instanced Rice Tufts across ที่นา
    const tuftGeo = new THREE.ConeGeometry(0.32, 0.85, 5);
    tuftGeo.translate(0, 0.42, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0x7cd957, roughness: 0.85, flatShading: true });
    const tuftPositions: [number, number][] = [];
    for (const [cx, cz, w, d] of paddyLocations) {
      for (let x = cx - w / 2 + 1.1; x < cx + w / 2 - 0.6; x += 2.0) {
        for (let z = cz - d / 2 + 1.1; z < cz + d / 2 - 0.6; z += 2.0) {
          tuftPositions.push([x, z]);
        }
      }
    }
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftPositions.length);
    tuftPositions.forEach(([x, z], idx) => {
      dummy.position.set(x + ((idx % 3) - 1) * 0.2, 0.2, z + ((idx % 5) - 2) * 0.15);
      const s = 0.85 + (idx % 4) * 0.12;
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, (idx * 0.7) % Math.PI, 0);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.27 + (idx % 5) * 0.012, 0.65, 0.48 + (idx % 3) * 0.04);
      tuftInst.setColorAt(idx, tint);
    });
    tuftInst.computeBoundingSphere();
    this.scene.add(tuftInst);

    // 2. Instanced Low-Poly Trees (trunks + cute rounded/faceted canopies)
    const treeCoords: [number, number, number][] = [];
    // Upper-right / East forest grove
    for (let x = 2; x <= 68; x += 6.5) {
      for (let z = -48; z <= -36; z += 5.5) {
        treeCoords.push([x + ((x * 7 + z) % 3), z + ((x + z) % 2), 1.05 + ((x + z) % 3) * 0.18]);
      }
    }
    // Trees around Auditorium & Dome courtyard
    const courtyardTrees: [number, number, number][] = [
      [1, 28, 1.1],
      [2, 21, 0.9],
      [21, 29, 1.2],
      [22, 23, 0.95],
      [31, 28, 1.0],
      [-28, 28, 0.9],
      [-32, 26, 1.05],
      [-33, 12, 0.9],
      [-58, 25, 1.0],
      [-58, 5, 1.1],
      [-58, -28, 1.05],
      [15, -14, 0.95],
      [18, -22, 1.05],
      [75, -20, 1.25],
      [78, -8, 1.15],
      [77, 10, 1.0],
    ];
    treeCoords.push(...courtyardTrees);

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.9, 6);
    trunkGeo.translate(0, 0.95, 0);
    const canopyGeo = new THREE.DodecahedronGeometry(1.45, 1);
    canopyGeo.translate(0, 2.95, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, this.mats.trunkMat, treeCoords.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, this.mats.foliageGreens[1], treeCoords.length);
    trunkInst.castShadow = !this.isSoftwareGl;
    canopyInst.castShadow = !this.isSoftwareGl;
    canopyInst.receiveShadow = true;

    treeCoords.forEach(([x, z, s], i) => {
      dummy.position.set(x, 0, z);
      dummy.scale.set(s, s * (0.95 + (i % 3) * 0.08), s);
      dummy.rotation.y = (i * 1.1) % (Math.PI * 2);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.29 + (i % 4) * 0.015, 0.56, 0.42 + (i % 3) * 0.05);
      canopyInst.setColorAt(i, tint);
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    this.scene.add(trunkInst);
    this.scene.add(canopyInst);
  }

  private buildStreetLamps() {
    const lampCoords: [number, number, number][] = [
      // Highway lamps
      [-55, 39.6, Math.PI / 2],
      [-33, 39.6, Math.PI / 2],
      [-12, 39.6, Math.PI / 2],
      [10, 39.6, Math.PI / 2],
      [32, 39.6, Math.PI / 2],
      [54, 39.6, Math.PI / 2],
      [76, 39.6, Math.PI / 2],
      // Campus internal avenue lamps
      [-22.5, 29, 0],
      [-22.5, 16, 0],
      [-22.5, 2, 0],
      [-22.5, -14, 0],
      [-37, 25, 0],
      [-37, 10, 0],
      [-37, -12, 0],
      [2, 18.5, Math.PI / 2],
      [20, 18.5, Math.PI / 2],
    ];

    lampCoords.forEach(([x, z, rotY]) => {
      const { group } = createStreetLamp(this.mats);
      group.position.set(x, 0, z);
      group.rotation.y = rotY;
      this.scene.add(group);
    });

    // Selective PointLights for real warm night pools across campus buildings
    const lightSpots: [number, number, number][] = [
      [-22, 5.5, 34],  // Gate & Flagpole plaza
      [-7, 6.2, 24],   // Dome
      [11, 6.2, 26],   // Auditorium & Bldg 2
      [-9, 5.5, 4],    // Cafeteria
      [-43, 6.2, 18],  // Building 1 & Cafe/Infirmary
      [-32, 5.8, -20], // Temple & Bldg 3
      [-24, 5.5, -36], // North Dorms
      [56, 5.5, 31],   // South Dorms, Flats & Home Ec
    ];
    for (const [x, y, z] of lightSpots) {
      const pl = new THREE.PointLight(0xffbe5c, 0, 38, 1.45);
      pl.position.set(x, y, z);
      this.scene.add(pl);
      this.nightLights.push(pl);
    }

    // Highway streetlamp PointLights (stay lit at night even if building lights are switched off)
    const highwayLightSpots: [number, number, number][] = [
      [-42, 5.2, 42],
      [6, 5.2, 42],
      [54, 5.2, 42],
    ];
    for (const [x, y, z] of highwayLightSpots) {
      const pl = new THREE.PointLight(0xffcb77, 0, 32, 1.5);
      pl.position.set(x, y, z);
      this.scene.add(pl);
      this.streetLights.push(pl);
    }
  }

  private buildAnimatedVehicles() {
    const configs = [
      { x: -75, laneZ: 42.2, speed: 7.5, dir: 1, colorIdx: 0, isVan: true },
      { x: 10, laneZ: 42.2, speed: 9.2, dir: 1, colorIdx: 1, isVan: false },
      { x: 65, laneZ: 45.8, speed: 8.4, dir: -1, colorIdx: 2, isVan: false },
      { x: -20, laneZ: 45.8, speed: 6.8, dir: -1, colorIdx: 0, isVan: true },
    ];
    configs.forEach((c) => {
      const mesh = createLowPolyVehicle(this.mats.carColors[c.colorIdx], this.mats, c.isVan);
      mesh.position.set(c.x, 0.08, c.laneZ);
      mesh.rotation.y = c.dir === 1 ? 0 : Math.PI;
      this.scene.add(mesh);
      this.vehicles.push({ mesh, speed: c.speed, dir: c.dir, laneZ: c.laneZ });
    });
  }

  public setTimeOfDay(hour: number) {
    this.targetHour = THREE.MathUtils.clamp(hour, 5, 23);
  }

  public setBuildingLightsEnabled(enabled: boolean) {
    this.buildingLightsEnabled = enabled;
  }

  public focusLandmark(id: string | null) {
    if (!id) {
      this.flyTargetCam.set(...OVERVIEW_CAMERA.position);
      this.flyTargetLook.set(...OVERVIEW_CAMERA.target);
      this.flyActive = true;
      return;
    }

    const lm = CAMPUS_LANDMARKS.find((item) => item.id === id);
    if (!lm) return;

    this.flyTargetLook.set(lm.position[0], lm.position[1] + 2.2, lm.position[2]);
    this.flyTargetCam.set(
      lm.position[0] + lm.cameraOffset[0],
      lm.position[1] + lm.cameraOffset[1],
      lm.position[2] + lm.cameraOffset[2],
    );
    this.flyActive = true;
  }

  private applyAtmosphere(hour: number) {
    // hour: 5..23 (6=dawn, 12=noon, 18=sunset, 20..23=night)
    const dayPhase = THREE.MathUtils.clamp((hour - 6) / 12, 0, 1); // 0 at 6:00, 0.5 at 12:00, 1 at 18:00
    const sunElev = Math.sin(dayPhase * Math.PI); // 1 at noon, 0 at 6 & 18
    const isNightFactor = hour < 6.5
      ? THREE.MathUtils.smoothstep(6.5 - hour, 0, 1.5)
      : hour > 17.5
        ? THREE.MathUtils.smoothstep(hour - 17.5, 0, 2.2)
        : 0;

    // Sky & Fog color interpolation
    if (hour < 8.5) {
      const t = THREE.MathUtils.smoothstep(hour, 5.5, 8.5);
      _skyColor.copy(_skyNight).lerp(_skySunrise, THREE.MathUtils.clamp(t * 1.4, 0, 1));
      if (hour > 7) {
        _skyColor.lerp(_skyDay, THREE.MathUtils.smoothstep(hour, 7, 8.8));
      }
    } else if (hour <= 16.5) {
      _skyColor.copy(_skyDay);
    } else if (hour <= 19.8) {
      const t1 = THREE.MathUtils.smoothstep(hour, 16.5, 18.2);
      const t2 = THREE.MathUtils.smoothstep(hour, 18.0, 19.8);
      _skyColor.copy(_skyDay).lerp(_skySunset, t1).lerp(_skyNight, t2);
    } else {
      _skyColor.copy(_skyNight);
    }

    (this.scene.background as THREE.Color).copy(_skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyColor);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0024, 0.0046, isNightFactor);
    }

    // Scale PBR environment map intensity so surrounding terrain & grounds truly darken at night
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.92, 0.04, isNightFactor);

    // Sun position arc across East -> Overhead -> West
    const sunAngle = (dayPhase - 0.5) * Math.PI * 0.85;
    const sunX = 25;
    const sunY = Math.max(12, Math.cos(sunAngle) * 95);
    const sunZ = Math.sin(sunAngle) * 110;
    this.sunLight.position.set(sunX, sunY, -sunZ);

    if (isNightFactor > 0.65) {
      _sunColor.copy(_sunNight);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.28, 0.14, (isNightFactor - 0.65) / 0.35);
      this.sunLight.position.set(-40, 75, -50);
    } else {
      const warmMix = THREE.MathUtils.clamp(1 - sunElev * 1.4, 0, 1);
      _sunColor.copy(_sunDay).lerp(_sunWarm, warmMix);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.55, 1.9, Math.max(0.15, sunElev)) * (1 - isNightFactor * 0.82);
    }
    this.sunLight.color.copy(_sunColor);

    // Dim cool rim fill at night so outer grounds stay dark
    this.rimLight.intensity = THREE.MathUtils.lerp(0.32, 0.03, isNightFactor);

    // Hemisphere sky/ground fill
    this.hemiLight.color.copy(_hemiSkyDay).lerp(_hemiSkyNight, isNightFactor);
    this.hemiLight.groundColor.copy(_hemiGroundDay).lerp(_hemiGroundNight, isNightFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.75, 0.11, isNightFactor);

    // Sun orb & Moon orb
    this.sunOrbMesh.visible = isNightFactor < 0.85;
    this.sunOrbMesh.position.set(sunX * 1.4, sunY * 1.4 - 10, -sunZ * 1.4);
    this.moonMesh.visible = isNightFactor > 0.25;
    this.moonMesh.position.set(-65, 95, -95);
    this.starMaterial.opacity = THREE.MathUtils.smoothstep(isNightFactor, 0.35, 0.95) * 0.95;

    // Streetlamps turn on automatically at dusk/night
    const nightLightsOn = THREE.MathUtils.smoothstep(isNightFactor, 0.2, 0.85);
    this.mats.lampBulb.emissiveIntensity = 0.08 + nightLightsOn * 2.8;
    this.mats.lampGlowCone.opacity = nightLightsOn * 0.22;
    for (let i = 0; i < this.streetLights.length; i++) {
      this.streetLights[i].intensity = nightLightsOn * 18;
    }

    // Building lights (windows, porch sconces, halos & point lights) can be toggled ON/OFF
    const buildingStrength = nightLightsOn * this.buildingLightBlend;
    this.mats.windowLit.emissiveIntensity = buildingStrength * 2.5;
    this.mats.buildingLampBulb.emissiveIntensity = buildingStrength * 2.8;
    this.mats.buildingLightHalo.opacity = buildingStrength * 0.22;
    this.mats.schoolSignMat.emissiveIntensity = 0.08 + buildingStrength * 0.7;
    this.mats.redCross.emissiveIntensity = 0.15 + buildingStrength * 0.9;

    const pointStrength = buildingStrength * 34;
    for (let i = 0; i < this.nightLights.length; i++) {
      this.nightLights[i].intensity = pointStrength;
    }

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 0.88, isNightFactor);
  }

  private onPointerDown(e: PointerEvent) {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  }

  private onPointerUp(e: PointerEvent) {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // Dragged camera, not a click

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickables, true);
    if (hits.length > 0) {
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData.landmarkId) {
        obj = obj.parent;
      }
      if (obj?.userData.landmarkId) {
        const id = obj.userData.landmarkId as string;
        this.focusLandmark(id);
        this.callbacks.onSelectLandmark(id);
      }
    }
  }

  private onResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updateDynamicScene(delta: number, elapsed: number) {
    // Smooth time-of-day and building-lights transitions
    const targetLightBlend = this.buildingLightsEnabled ? 1.0 : 0.0;
    const hourChanging = Math.abs(this.currentHour - this.targetHour) > 0.005;
    const lightChanging = Math.abs(this.buildingLightBlend - targetLightBlend) > 0.005;

    if (hourChanging || lightChanging) {
      if (hourChanging) {
        this.currentHour = THREE.MathUtils.damp(this.currentHour, this.targetHour, 7.5, delta);
      }
      if (lightChanging) {
        this.buildingLightBlend = THREE.MathUtils.damp(this.buildingLightBlend, targetLightBlend, 10.0, delta);
      }
      this.applyAtmosphere(this.currentHour);
    }

    // Smooth camera fly-to damping
    if (this.flyActive) {
      const lambda = 4.8;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.flyTargetCam.x, lambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.flyTargetCam.y, lambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.flyTargetCam.z, lambda, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.flyTargetLook.x, lambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.flyTargetLook.y, lambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.flyTargetLook.z, lambda, delta);

      if (
        this.camera.position.distanceToSquared(this.flyTargetCam) < 0.08 &&
        this.controls.target.distanceToSquared(this.flyTargetLook) < 0.04
      ) {
        this.flyActive = false;
      }
    }

    // Waving Thai Flag vertices
    if (this.flagMesh && this.flagBasePositions) {
      const posAttr = this.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = this.flagBasePositions[i * 3];
        const by = this.flagBasePositions[i * 3 + 1];
        const wavePin = bx / 3.0;
        arr[i * 3 + 2] = Math.sin(elapsed * 4.2 - bx * 2.1 + by * 0.6) * 0.24 * wavePin;
      }
      posAttr.needsUpdate = true;
    }

    // Highway vehicles cruising along West road
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.mesh.position.x += v.dir * v.speed * delta;
      if (v.dir > 0 && v.mesh.position.x > 115) v.mesh.position.x = -115;
      if (v.dir < 0 && v.mesh.position.x < -115) v.mesh.position.x = 115;
    }

    // Project 3D label anchors to screen coordinates (Zero GC)
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    for (let i = 0; i < CAMPUS_LANDMARKS.length; i++) {
      const lm = CAMPUS_LANDMARKS[i];
      const item = this.labelData[i];
      _projVec.set(
        lm.position[0] + lm.labelOffset[0],
        lm.position[1] + lm.labelOffset[1],
        lm.position[2] + lm.labelOffset[2],
      );
      const dist = _projVec.distanceTo(this.camera.position);
      _projVec.project(this.camera);

      const inFront = _projVec.z >= -1 && _projVec.z <= 1;
      const sx = (_projVec.x * 0.5 + 0.5) * width;
      const sy = (-_projVec.y * 0.5 + 0.5) * height;
      const onScreen = inFront && sx >= -80 && sx <= width + 80 && sy >= -40 && sy <= height + 40;

      item.x = sx;
      item.y = sy;
      item.visible = onScreen;
      item.distance = dist;
    }
    this.callbacks.onUpdateLabels(this.labelData);

    // Compass heading angle (North = -X)
    this.camera.getWorldDirection(_camDir);
    // Angle of North (-1, 0, 0) relative to camera forward projected on XZ
    const camAngle = Math.atan2(_camDir.z, _camDir.x); // 0 when looking +X (South), PI when looking -X (North)
    const northAngleDeg = THREE.MathUtils.radToDeg(Math.PI - camAngle) - 90;
    this.callbacks.onUpdateCompass(northAngleDeg);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.elapsedTime;

      this.controls.update();
      this.updateDynamicScene(delta, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      tick();
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);

    this.controls.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });
    this.mats.dispose();
    this.starMaterial.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
