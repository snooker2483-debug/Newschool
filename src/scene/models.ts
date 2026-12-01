import * as THREE from 'three';
import { CampusMaterials } from './materials';

function addShadowProps(group: THREE.Object3D, cast = true, receive = true) {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function addContactShadow(
  parent: THREE.Group,
  width: number,
  depth: number,
  mats: CampusMaterials,
) {
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.18, depth * 1.18), mats.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = 1;
  parent.add(shadow);
}

function makeHipRoof(
  width: number,
  height: number,
  depth: number,
  mat: THREE.Material,
): THREE.Mesh {
  // Low-poly 4-sided hipped/pyramidal roof stretched to building footprint
  const geo = new THREE.ConeGeometry(1, height, 4);
  geo.rotateY(Math.PI / 4);
  const scaleX = (width / Math.SQRT2) * 1.06;
  const scaleZ = (depth / Math.SQRT2) * 1.06;
  geo.scale(scaleX, 1, scaleZ);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = height / 2;
  return mesh;
}

function makeGableRoof(
  width: number,
  height: number,
  depth: number,
  mat: THREE.Material,
): THREE.Mesh {
  const hw = width / 2 + 0.35;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: depth + 0.7,
    bevelEnabled: false,
  });
  extrudeGeo.translate(0, 0, -(depth + 0.7) / 2);
  const mesh = new THREE.Mesh(extrudeGeo, mat);
  return mesh;
}

export function createMainSchoolBuilding(
  length: number,
  depth: number,
  floors: number,
  mats: CampusMaterials,
  roofMat: THREE.Material,
  landmarkId: string,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  const floorH = 2.6;
  const totalH = floors * floorH;

  addContactShadow(group, length, depth, mats);

  // Foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(length + 0.6, 0.4, depth + 0.6), mats.sidewalk);
  base.position.y = 0.2;
  group.add(base);

  // Main body
  const body = new THREE.Mesh(new THREE.BoxGeometry(length, totalH, depth), mats.wallCream);
  body.position.y = 0.4 + totalH / 2;
  group.add(body);

  // Floor corridor balcony ledges & pillars
  for (let f = 1; f < floors; f++) {
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(length + 0.3, 0.22, depth + 0.7),
      mats.wallWhite,
    );
    ledge.position.y = 0.4 + f * floorH;
    group.add(ledge);
  }

  // Front columns
  const colCount = Math.max(4, Math.floor(length / 3.5));
  for (let i = 0; i <= colCount; i++) {
    const x = -length / 2 + 0.4 + ((length - 0.8) * i) / colCount;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, totalH, 0.28), mats.wallWhite);
    col.position.set(x, 0.4 + totalH / 2, depth / 2 + 0.18);
    group.add(col);
  }

  // Glowing classroom windows on all floors (front & back)
  const winCols = Math.max(4, Math.floor(length / 2.2));
  const winGeo = new THREE.BoxGeometry(1.15, 1.15, 0.14);
  for (let f = 0; f < floors; f++) {
    const wy = 0.4 + f * floorH + floorH * 0.55;
    for (let c = 0; c < winCols; c++) {
      const wx = -length / 2 + 1.4 + ((length - 2.8) * c) / Math.max(1, winCols - 1);
      const frontWin = new THREE.Mesh(winGeo, mats.windowLit);
      frontWin.position.set(wx, wy, depth / 2 + 0.03);
      group.add(frontWin);

      const backWin = new THREE.Mesh(winGeo, mats.windowLit);
      backWin.position.set(wx, wy, -depth / 2 - 0.03);
      group.add(backWin);
    }
  }

  // Central entrance portico & stairs + porch sconce lights
  const portico = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.0, 1.4), mats.wallWhite);
  portico.position.set(0, 1.9, depth / 2 + 0.6);
  group.add(portico);
  const porticoRoof = makeGableRoof(3.6, 1.2, 1.6, roofMat);
  porticoRoof.position.set(0, 3.4, depth / 2 + 0.6);
  group.add(porticoRoof);

  // Corridor & portico warm bulbs
  for (let i = -1; i <= 1; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.buildingLampBulb);
    bulb.position.set(i * (length * 0.32), 2.75, depth / 2 + 0.25);
    group.add(bulb);
    const halo = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.5, 8, 1, true), mats.buildingLightHalo);
    halo.position.set(i * (length * 0.32), 1.45, depth / 2 + 0.25);
    group.add(halo);
  }

  // Main pitched roof
  const roof = makeHipRoof(length + 0.9, 2.8, depth + 1.1, roofMat);
  roof.position.y = 0.4 + totalH + 1.35;
  group.add(roof);

  // Roof ridge accent
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(length * 0.68, 0.24, 0.35), mats.wallWhite);
  ridge.position.y = 0.4 + totalH + 2.75;
  group.add(ridge);

  addShadowProps(group, true, true);
  return group;
}

export function createDomeHall(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  const w = 11.5;
  const d = 15.5;
  addContactShadow(group, w + 3, d, mats);

  // Court floor slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), mats.sidewalk);
  slab.position.y = 0.175;
  group.add(slab);

  // Colored indoor court surface (offset slightly above slab to prevent Z-fighting)
  const court = new THREE.Mesh(new THREE.BoxGeometry(w - 1.4, 0.05, d - 2.0), mats.roofGreen);
  court.position.y = 0.38;
  group.add(court);

  // Side pillars supporting barrel vault
  const pillarCount = 5;
  for (let i = 0; i < pillarCount; i++) {
    const z = -d / 2 + 1.2 + ((d - 2.4) * i) / (pillarCount - 1);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), mats.wallWhite);
      p.position.set(side * (w / 2 - 0.35), 2.5, z);
      group.add(p);
    }
  }

  // Half-cylinder curved silver dome roof
  const radius = w / 2 + 0.4;
  const domeGeo = new THREE.CylinderGeometry(radius, radius, d + 0.8, 18, 1, false, 0, Math.PI);
  domeGeo.rotateZ(Math.PI / 2);
  domeGeo.rotateY(Math.PI / 2);
  const domeMesh = new THREE.Mesh(domeGeo, mats.domeSilver);
  domeMesh.position.y = 4.5;
  domeMesh.scale.set(1, 0.72, 1);
  group.add(domeMesh);

  // Blue steel arch ribs over the dome
  for (let i = 0; i < 4; i++) {
    const z = -d / 2 + 1.2 + ((d - 2.4) * i) / 3;
    const archGeo = new THREE.TorusGeometry(radius + 0.08, 0.16, 6, 16, Math.PI);
    const arch = new THREE.Mesh(archGeo, mats.domeSteel);
    arch.position.set(0, 4.5, z);
    arch.scale.set(1, 0.72, 1);
    group.add(arch);
  }

  // Night floodlight panels & warm down-wash inside dome ceiling
  for (const z of [-4, 0, 4]) {
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.5), mats.buildingLampBulb);
    lightBar.position.set(0, 7.6, z);
    group.add(lightBar);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 6.2, 10, 1, true), mats.buildingLightHalo);
    cone.position.set(0, 4.4, z);
    group.add(cone);
  }

  // Side covered annex wing (matches reference map "โดมอเนกประสงค์" right side extension)
  const annex = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, d * 0.72), mats.sidewalk);
  annex.position.set(w / 2 + 1.5, 0.15, 0);
  group.add(annex);
  const annexRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, d * 0.76), mats.roofSlate);
  annexRoof.position.set(w / 2 + 1.5, 3.6, 0);
  annexRoof.rotation.z = -0.15;
  group.add(annexRoof);
  for (const z of [-4.5, 0, 4.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.4, 8), mats.lampPole);
    col.position.set(w / 2 + 2.7, 1.8, z);
    group.add(col);
  }

  addShadowProps(group, true, true);
  return group;
}

export function createAuditorium(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  const w = 13.5;
  const d = 10.5;
  addContactShadow(group, w, d, mats);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.5, d + 1.2), mats.sidewalk);
  plinth.position.y = 0.25;
  group.add(plinth);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(w, 5.4, d), mats.wallCream);
  hall.position.y = 0.5 + 2.7;
  group.add(hall);

  // Grand front portico with columns
  const porch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 1.8), mats.wallWhite);
  porch.position.set(0, 2.6, d / 2 + 0.8);
  group.add(porch);
  for (const x of [-2.2, -0.8, 0.8, 2.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 4.2, 8), mats.wallCream);
    col.position.set(x, 2.6, d / 2 + 1.55);
    group.add(col);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.2), mats.woodWarm);
  door.position.set(0, 1.9, d / 2 + 0.05);
  group.add(door);

  // Auditorium portico facade lights
  for (const lx of [-2.4, 0, 2.4]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.buildingLampBulb);
    bulb.position.set(lx, 4.35, d / 2 + 1.6);
    group.add(bulb);
    const halo = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 8, 1, true), mats.buildingLightHalo);
    halo.position.set(lx, 2.7, d / 2 + 1.6);
    group.add(halo);
  }

  // Tall glowing windows along sides and front
  for (const x of [-4.8, -3.4, 3.4, 4.8]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.6, 0.16), mats.windowLit);
    win.position.set(x, 3.2, d / 2 + 0.04);
    group.add(win);
  }
  for (const z of [-3.2, 0, 3.2]) {
    for (const side of [-1, 1]) {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 1.4), mats.windowLit);
      sideWin.position.set(side * (w / 2 + 0.04), 3.2, z);
      group.add(sideWin);
    }
  }

  // Grand roof
  const roof = makeGableRoof(w + 0.8, 3.0, d + 0.8, mats.roofSlate);
  roof.position.y = 5.9;
  group.add(roof);

  const porchRoof = makeGableRoof(5.8, 1.5, 2.0, mats.roofBlue);
  porchRoof.position.set(0, 4.7, d / 2 + 0.8);
  group.add(porchRoof);

  addShadowProps(group, true, true);
  return group;
}

export function createCafeteria(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  const w = 11.5;
  const d = 14.5;
  addContactShadow(group, w, d, mats);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), mats.sidewalk);
  floor.position.y = 0.175;
  group.add(floor);

  // Half-walls & back kitchen room
  const kitchen = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 3.6, 4.0), mats.wallCream);
  kitchen.position.set(0, 2.15, -d / 2 + 2.2);
  group.add(kitchen);

  // Kitchen serving windows
  for (const x of [-3.2, 0, 3.2]) {
    const serveWin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 0.18), mats.windowLit);
    serveWin.position.set(x, 2.3, -d / 2 + 4.25);
    group.add(serveWin);
  }

  // Open dining pillars
  for (let i = 0; i < 4; i++) {
    const z = -1 + i * 2.7;
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 0.35), mats.wallWhite);
      col.position.set(side * (w / 2 - 0.5), 2.15, z);
      group.add(col);
    }
  }

  // Cute dining tables inside
  for (const x of [-2.8, 0, 2.8]) {
    for (const z of [0.2, 3.2, 5.6]) {
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.9), mats.woodWarm);
      table.position.set(x, 0.65, z);
      group.add(table);
    }
  }

  // Hanging warm pendant lamps in cafeteria dining hall
  for (const z of [0.2, 3.4]) {
    for (const x of [-2.2, 2.2]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mats.buildingLampBulb);
      bulb.position.set(x, 3.65, z);
      group.add(bulb);
      const halo = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.1, 8, 1, true), mats.buildingLightHalo);
      halo.position.set(x, 2.05, z);
      group.add(halo);
    }
  }

  // Green roof + clerestory vent ridge
  const roof = makeGableRoof(w + 0.8, 2.6, d + 0.6, mats.roofGreen);
  roof.position.y = 3.95;
  group.add(roof);

  const vent = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, d * 0.7), mats.wallWhite);
  vent.position.y = 5.9;
  group.add(vent);
  const ventRoof = makeGableRoof(3.0, 0.9, d * 0.72, mats.roofGreen);
  ventRoof.position.y = 6.35;
  group.add(ventRoof);

  addShadowProps(group, true, true);
  return group;
}

export function createCafe(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  addContactShadow(group, 7.5, 6.0, mats);

  // Wooden deck patio
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 5.6), mats.woodWarm);
  deck.position.y = 0.125;
  group.add(deck);

  // Cozy main shop
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 3.6), mats.wallSoftYellow);
  body.position.set(-0.6, 1.65, -0.6);
  group.add(body);

  // Warm glowing café front glass
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.15), mats.windowLit);
  glass.position.set(-0.6, 1.6, 1.22);
  group.add(glass);

  // Cute striped awning & warm cafe string lights
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 1.4), mats.roofOrange);
  awning.position.set(-0.6, 2.6, 1.75);
  awning.rotation.x = 0.35;
  group.add(awning);
  for (const lx of [-1.9, -0.6, 0.7]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), mats.buildingLampBulb);
    bulb.position.set(lx, 2.25, 2.2);
    group.add(bulb);
  }

  // Pitched roof + giant cute coffee cup sign on top!
  const roof = makeGableRoof(4.6, 1.6, 3.8, mats.roofOrange);
  roof.position.set(-0.6, 3.05, -0.6);
  group.add(roof);

  const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.85, 10), mats.wallWhite);
  cupBody.position.set(-0.6, 4.95, -0.6);
  group.add(cupBody);
  const cupCoffee = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 10), mats.woodWarm);
  cupCoffee.position.set(-0.6, 5.38, -0.6);
  group.add(cupCoffee);

  // Outdoor umbrella table
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.55, 8), mats.wallWhite);
  table.position.set(2.3, 0.55, 1.0);
  group.add(table);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6), mats.lampPole);
  pole.position.set(2.3, 1.5, 1.0);
  group.add(pole);
  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.55, 6), mats.roofBlue);
  umbrella.position.set(2.3, 2.5, 1.0);
  group.add(umbrella);

  addShadowProps(group, true, true);
  return group;
}

export function createInfirmary(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  addContactShadow(group, 8.2, 6.2, mats);

  const base = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 5.6), mats.sidewalk);
  base.position.y = 0.175;
  group.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.8, 4.6), mats.wallWhite);
  body.position.y = 1.75;
  group.add(body);

  // Windows
  for (const x of [-2.2, 2.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.16), mats.windowLit);
    win.position.set(x, 1.9, 2.32);
    group.add(win);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 0.16), mats.roofBlue);
  door.position.set(0, 1.4, 2.32);
  group.add(door);
  const porchLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mats.buildingLampBulb);
  porchLight.position.set(0, 2.65, 2.42);
  group.add(porchLight);

  // Roof + Red Cross medical emblem
  const roof = makeHipRoof(7.4, 1.8, 5.0, mats.roofOrange);
  roof.position.y = 4.05;
  group.add(roof);

  // 3D Red Cross sign on front
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.18), mats.redCross);
  crossV.position.set(0, 3.65, 2.4);
  group.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.18), mats.redCross);
  crossH.position.set(0, 3.65, 2.4);
  group.add(crossH);

  addShadowProps(group, true, true);
  return group;
}

export function createSimpleBuilding(
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  mats: CampusMaterials,
  landmarkId: string,
  hipRoof = false,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  addContactShadow(group, w, d, mats);

  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4), mats.sidewalk);
  base.position.y = 0.15;
  group.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.3 + h / 2;
  group.add(body);

  // Windows on front & back
  const cols = Math.max(2, Math.floor(w / 2.2));
  for (let i = 0; i < cols; i++) {
    const wx = -w / 2 + 1.0 + ((w - 2.0) * i) / Math.max(1, cols - 1);
    const winF = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.14), mats.windowLit);
    winF.position.set(wx, 0.3 + h * 0.58, d / 2 + 0.03);
    group.add(winF);

    const winB = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.14), mats.windowLit);
    winB.position.set(wx, 0.3 + h * 0.58, -d / 2 - 0.03);
    group.add(winB);
  }

  // Porch overhang, door & entrance sconce bulb
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 0.15), mats.woodWarm);
  door.position.set(0, 1.2, d / 2 + 0.04);
  group.add(door);
  const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), mats.buildingLampBulb);
  sconce.position.set(0, 2.3, d / 2 + 0.16);
  group.add(sconce);

  if (hipRoof) {
    const roof = makeHipRoof(w + 0.6, 1.9, d + 0.6, roofMat);
    roof.position.y = 0.3 + h + 0.9;
    group.add(roof);
  } else {
    const roof = makeGableRoof(w + 0.4, 1.8, d + 0.4, roofMat);
    roof.position.y = 0.3 + h;
    group.add(roof);
  }

  addShadowProps(group, true, true);
  return group;
}

export function createRuinedChedi(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  addContactShadow(group, 10, 10, mats);

  // Peaceful meditation sand/stone courtyard
  const yard = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 12.0), mats.sidewalk);
  yard.position.y = 0.09;
  group.add(yard);

  // Tiered ancient brick chedi base
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.7, 4.4), mats.brickAncient);
  t1.position.set(0, 0.53, -2.0);
  group.add(t1);

  const t2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 3.4), mats.brickAncient);
  t2.position.set(0, 1.28, -2.0);
  group.add(t2);

  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.45, 2.2, 8), mats.brickAncient);
  bell.position.set(0, 2.75, -2.0);
  group.add(bell);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.1, 8), mats.brickAncient);
  spire.position.set(0, 4.9, -2.0);
  group.add(spire);

  // Small open Dharma pavilion in front ("ลานปฏิบัติธรรมวัดโคกหม้อ")
  const salaFloor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 3.6), mats.woodWarm);
  salaFloor.position.set(0, 0.3, 2.8);
  group.add(salaFloor);

  for (const x of [-2.0, 2.0]) {
    for (const z of [1.4, 4.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), mats.woodWarm);
      post.position.set(x, 1.5, z);
      group.add(post);
    }
  }
  const salaRoof = makeHipRoof(5.4, 1.5, 4.2, mats.roofOrange);
  salaRoof.position.set(0, 3.35, 2.8);
  group.add(salaRoof);

  addShadowProps(group, true, true);
  return group;
}

export function createPlayground(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  // Soft playful turf pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.14, 7.5), mats.grassLight);
  pad.position.y = 0.07;
  group.add(pad);

  // Slide tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1.6), mats.carColors[0]);
  tower.position.set(-2.0, 1.3, -1.2);
  group.add(tower);
  const towerRoof = makeHipRoof(1.9, 1.0, 1.9, mats.roofRed);
  towerRoof.position.set(-2.0, 3.0, -1.2);
  group.add(towerRoof);
  const slideChute = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 2.6), mats.roofBlue);
  slideChute.position.set(-2.0, 1.25, 0.65);
  slideChute.rotation.x = 0.58;
  group.add(slideChute);

  // Swing set A-frame
  for (const x of [0.8, 3.2]) {
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), mats.carColors[2]);
    leg1.position.set(x, 1.3, -0.5);
    leg1.rotation.x = 0.25;
    group.add(leg1);
    const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), mats.carColors[2]);
    leg2.position.set(x, 1.3, 0.5);
    leg2.rotation.x = -0.25;
    group.add(leg2);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 6), mats.carColors[0]);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(2.0, 2.45, 0);
  group.add(topBar);
  for (const sx of [1.5, 2.5]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.35), mats.roofBlue);
    seat.position.set(sx, 0.75, 0);
    group.add(seat);
  }

  // Colorful seesaw
  const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 4), mats.carColors[3]);
  fulcrum.position.set(1.5, 0.4, 2.2);
  group.add(fulcrum);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.4), mats.carColors[0]);
  plank.position.set(1.5, 0.72, 2.2);
  plank.rotation.z = 0.18;
  group.add(plank);

  addShadowProps(group, true, true);
  return group;
}

export function createFlagpole(mats: CampusMaterials, landmarkId: string): {
  group: THREE.Group;
  flagMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  // Lush central lawn plaza around flagpole
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.12, 10.5), mats.grassLawn);
  lawn.position.y = 0.06;
  group.add(lawn);

  // Circular stepped podium
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.35, 16), mats.sidewalk);
  step1.position.y = 0.28;
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.35, 16), mats.wallWhite);
  step2.position.y = 0.62;
  group.add(step2);

  // Pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 10.5, 10), mats.wallWhite);
  pole.position.y = 6.0;
  group.add(pole);

  // Golden finial sphere
  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 }),
  );
  finial.position.y = 11.35;
  group.add(finial);

  // Subdivided flag geometry for smooth waving animation
  const flagGeo = new THREE.PlaneGeometry(3.0, 2.0, 12, 4);
  flagGeo.translate(1.5, 0, 0); // Pivot at pole edge
  const flagMesh = new THREE.Mesh(flagGeo, mats.flagMat);
  flagMesh.position.set(0.05, 10.1, 0);
  group.add(flagMesh);

  addShadowProps(group, true, true);
  return { group, flagMesh };
}

export function createEntranceGate(mats: CampusMaterials, landmarkId: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.landmarkId = landmarkId;

  // Guard booth
  const booth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.0), mats.wallCream);
  booth.position.set(-4.6, 1.1, -0.5);
  group.add(booth);
  const boothRoof = makeHipRoof(2.6, 0.9, 2.4, mats.roofBlue);
  boothRoof.position.set(-4.6, 2.6, -0.5);
  group.add(boothRoof);

  // Gate pillars & gate lanterns
  for (const x of [-3.1, 3.1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 0.95), mats.wallWhite);
    pillar.position.set(x, 2.2, 0);
    group.add(pillar);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.85, 4), mats.roofBlue);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(x, 4.8, 0);
    group.add(cap);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), mats.buildingLampBulb);
    lantern.position.set(x, 5.35, 0);
    group.add(lantern);
  }

  // Overhead school signboard ("โรงเรียนสุพรรณบุรีปัญญานุกูล จังหวัดสุพรรณบุรี")
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.85, 0.45), mats.roofBlue);
  signFrame.position.set(0, 4.3, 0);
  group.add(signFrame);

  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 1.65), mats.schoolSignMat);
  signFront.position.set(0, 4.3, 0.24);
  group.add(signFront);

  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 1.65), mats.schoolSignMat);
  signBack.rotation.y = Math.PI;
  signBack.position.set(0, 4.3, -0.24);
  group.add(signBack);

  addShadowProps(group, true, true);
  return group;
}

export function createStreetLamp(mats: CampusMaterials): {
  group: THREE.Group;
  light: THREE.PointLight | null;
} {
  const group = new THREE.Group();

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.5, 6), mats.lampPole);
  pole.position.y = 2.25;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.1), mats.lampPole);
  arm.position.set(0.4, 4.45, 0);
  group.add(arm);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), mats.lampBulb);
  bulb.position.set(0.8, 4.3, 0);
  group.add(bulb);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.1, 10, 1, true), mats.lampGlowCone);
  cone.position.set(0.8, 2.15, 0);
  group.add(cone);

  return { group, light: null };
}

export function createLowPolyVehicle(
  colorMat: THREE.Material,
  mats: CampusMaterials,
  isVan = false,
): THREE.Group {
  const group = new THREE.Group();
  const len = isVan ? 3.2 : 2.5;
  const bodyH = isVan ? 1.15 : 0.65;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH, 1.35), colorMat);
  chassis.position.y = 0.28 + bodyH / 2;
  group.add(chassis);

  if (!isVan) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 1.15), mats.wallWhite);
    cabin.position.set(-0.1, 0.28 + bodyH + 0.25, 0);
    group.add(cabin);
  } else {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, 0.16, 1.25), mats.wallWhite);
    roof.position.y = 0.28 + bodyH + 0.08;
    group.add(roof);
  }

  // Headlights
  for (const z of [-0.42, 0.42]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.24), mats.lampBulb);
    hl.position.set(len / 2 + 0.03, 0.55, z);
    group.add(hl);
  }

  // 4 wheels
  const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.18, 8);
  wheelGeo.rotateX(Math.PI / 2);
  for (const x of [-len * 0.3, len * 0.3]) {
    for (const z of [-0.68, 0.68]) {
      const wheel = new THREE.Mesh(wheelGeo, mats.darkTrim);
      wheel.position.set(x, 0.26, z);
      group.add(wheel);
    }
  }

  addShadowProps(group, true, false);
  return group;
}

