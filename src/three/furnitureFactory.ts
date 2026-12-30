import * as THREE from 'three';
import {
  FURNITURE_CATALOG,
  FurnitureCategory,
  MATERIAL_OPTIONS,
  MaterialFinish,
} from '../types/ruang';
import { ProceduralTextureSet } from './textures';

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createExtrudedRoundedBox(
  w: number,
  h: number,
  d: number,
  r: number,
  bevel = 0.015
): THREE.ExtrudeGeometry {
  const shape = makeRoundedRectShape(w, d, Math.min(r, w / 2.2, d / 2.2));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildPrimaryMaterial(
  finish: MaterialFinish,
  colorHex: string,
  textures: ProceduralTextureSet
): THREE.MeshPhysicalMaterial {
  const opt = MATERIAL_OPTIONS.find((m) => m.id === finish) ?? MATERIAL_OPTIONS[0];
  const bumpMap =
    finish === 'kain'
      ? textures.fabricBump
      : finish === 'kulit'
      ? textures.leatherBump
      : textures.woodGrainBump;

  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    roughness: opt.roughness,
    metalness: opt.metalness,
    bumpMap,
    bumpScale: finish === 'kain' ? 0.008 : finish === 'kulit' ? 0.004 : 0.006,
    sheen: finish === 'kain' ? 0.45 : 0,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#ffffff'),
    clearcoat: finish === 'kulit' ? 0.16 : finish === 'kayu' ? 0.12 : 0,
    clearcoatRoughness: finish === 'kulit' ? 0.5 : 0.35,
  });
}

export function applyPrimaryMaterial(
  group: THREE.Group,
  finish: MaterialFinish,
  colorHex: string,
  textures: ProceduralTextureSet
) {
  const opt = MATERIAL_OPTIONS.find((m) => m.id === finish) ?? MATERIAL_OPTIONS[0];
  const bumpMap =
    finish === 'kain'
      ? textures.fabricBump
      : finish === 'kulit'
      ? textures.leatherBump
      : textures.woodGrainBump;

  group.traverse((child) => {
    if (child instanceof THREE.Mesh && child.userData.customizable) {
      const mat = child.material as THREE.MeshPhysicalMaterial;
      mat.color.set(colorHex);
      mat.roughness = opt.roughness;
      mat.metalness = opt.metalness;
      mat.bumpMap = bumpMap;
      mat.bumpScale = finish === 'kain' ? 0.008 : finish === 'kulit' ? 0.004 : 0.006;
      mat.sheen = finish === 'kain' ? 0.45 : 0;
      mat.clearcoat = finish === 'kulit' ? 0.16 : finish === 'kayu' ? 0.12 : 0;
      mat.needsUpdate = true;
    }
  });
}

export function getCatalogFootprint(catalogId: FurnitureCategory) {
  const item = FURNITURE_CATALOG.find((c) => c.id === catalogId)!;
  return {
    width: item.dimensionsCm.width / 100,
    depth: item.dimensionsCm.depth / 100,
    height: item.dimensionsCm.height / 100,
  };
}

export function createFurnitureGroup(
  catalogId: FurnitureCategory,
  finish: MaterialFinish,
  colorHex: string,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const primaryMat = buildPrimaryMaterial(finish, colorHex, textures);
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6f4f36'),
    roughness: 0.58,
    metalness: 0.04,
    bumpMap: textures.woodGrainBump,
    bumpScale: 0.005,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8a86b'),
    roughness: 0.24,
    metalness: 0.9,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8e3d9'),
    roughness: 0.72,
    metalness: 0.02,
  });

  const markMesh = (m: THREE.Mesh, customizable = false) => {
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.customizable = customizable;
    return m;
  };

  if (catalogId === 'sofa') {
    // Tapered oak legs (4)
    const legGeo = new THREE.CylinderGeometry(0.028, 0.018, 0.14, 12);
    const legPositions: [number, number][] = [
      [-0.94, -0.34],
      [0.94, -0.34],
      [-0.94, 0.34],
      [0.94, 0.34],
    ];
    for (const [lx, lz] of legPositions) {
      const leg = markMesh(new THREE.Mesh(legGeo, darkWoodMat));
      leg.position.set(lx, 0.07, lz);
      group.add(leg);
    }
    // Lower wooden plinth
    const plinth = markMesh(new THREE.Mesh(createExtrudedRoundedBox(2.04, 0.07, 0.82, 0.04, 0.01), darkWoodMat));
    plinth.position.y = 0.13;
    group.add(plinth);
    // Main deck base
    const deck = markMesh(new THREE.Mesh(createExtrudedRoundedBox(2.08, 0.11, 0.84, 0.05, 0.015), primaryMat), true);
    deck.position.y = 0.2;
    group.add(deck);
    // 3 plush seat cushions
    const cushGeo = createExtrudedRoundedBox(0.61, 0.14, 0.71, 0.06, 0.025);
    [-0.62, 0, 0.62].forEach((cx) => {
      const c = markMesh(new THREE.Mesh(cushGeo, primaryMat), true);
      c.position.set(cx, 0.3, 0.04);
      group.add(c);
    });
    // Backrest frame
    const backFrame = markMesh(new THREE.Mesh(createExtrudedRoundedBox(2.08, 0.44, 0.18, 0.05, 0.02), primaryMat), true);
    backFrame.position.set(0, 0.3, -0.33);
    group.add(backFrame);
    // 3 back pillows
    const backPillowGeo = createExtrudedRoundedBox(0.58, 0.36, 0.15, 0.06, 0.028);
    [-0.6, 0, 0.6].forEach((cx) => {
      const p = markMesh(new THREE.Mesh(backPillowGeo, primaryMat), true);
      p.position.set(cx, 0.4, -0.2);
      p.rotation.x = -0.14;
      group.add(p);
    });
    // Left & Right armrests
    const armGeo = createExtrudedRoundedBox(0.16, 0.34, 0.82, 0.05, 0.02);
    const armL = markMesh(new THREE.Mesh(armGeo, primaryMat), true);
    armL.position.set(-0.96, 0.26, 0);
    const armR = markMesh(new THREE.Mesh(armGeo, primaryMat), true);
    armR.position.set(0.96, 0.26, 0);
    group.add(armL, armR);
    // Two accent lumbar cushions
    const accentMat = new THREE.MeshStandardMaterial({ color: '#ddd5c7', roughness: 0.92 });
    const accentGeo = createExtrudedRoundedBox(0.32, 0.22, 0.08, 0.04, 0.02);
    const aL = markMesh(new THREE.Mesh(accentGeo, accentMat));
    aL.position.set(-0.74, 0.44, -0.05);
    aL.rotation.set(-0.18, 0.32, 0.06);
    const aR = markMesh(new THREE.Mesh(accentGeo, accentMat));
    aR.position.set(0.74, 0.44, -0.05);
    aR.rotation.set(-0.18, -0.32, -0.06);
    group.add(aL, aR);
  } else if (catalogId === 'meja') {
    // Tabletop (rounded beveled)
    const top = markMesh(new THREE.Mesh(createExtrudedRoundedBox(1.12, 0.045, 0.62, 0.08, 0.012), primaryMat), true);
    top.position.y = 0.375;
    group.add(top);
    // Lower slatted shelf
    const shelf = markMesh(new THREE.Mesh(createExtrudedRoundedBox(0.84, 0.025, 0.38, 0.04, 0.008), darkWoodMat));
    shelf.position.y = 0.16;
    group.add(shelf);
    // 4 splayed legs with brass ferrules
    const legGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.38, 12);
    const ferruleGeo = new THREE.CylinderGeometry(0.0185, 0.0165, 0.05, 12);
    const coords: [number, number, number, number][] = [
      [-0.44, -0.21, -0.06, -0.06],
      [0.44, -0.21, -0.06, 0.06],
      [-0.44, 0.21, 0.06, -0.06],
      [0.44, 0.21, 0.06, 0.06],
    ];
    for (const [lx, lz, rx, rz] of coords) {
      const leg = markMesh(new THREE.Mesh(legGeo, darkWoodMat));
      leg.position.set(lx, 0.19, lz);
      leg.rotation.set(rx, 0, rz);
      const ferrule = markMesh(new THREE.Mesh(ferruleGeo, brassMat));
      ferrule.position.set(lx * 1.02, 0.025, lz * 1.02);
      ferrule.rotation.set(rx, 0, rz);
      group.add(leg, ferrule);
    }
    // Ceramic bowl & minimalist coffee book accent
    const book = markMesh(new THREE.Mesh(createExtrudedRoundedBox(0.24, 0.032, 0.18, 0.01, 0.004), new THREE.MeshStandardMaterial({ color: '#394654', roughness: 0.78 })));
    book.position.set(-0.22, 0.42, 0.04);
    book.rotation.y = 0.18;
    const bowl = markMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.055, 24), ceramicMat));
    bowl.position.set(0.24, 0.448, -0.04);
    group.add(book, bowl);
  } else if (catalogId === 'kursi') {
    // 4 tapered legs
    const legGeo = new THREE.CylinderGeometry(0.022, 0.015, 0.26, 12);
    [
      [-0.28, -0.27],
      [0.28, -0.27],
      [-0.28, 0.27],
      [0.28, 0.27],
    ].forEach(([lx, lz]) => {
      const leg = markMesh(new THREE.Mesh(legGeo, darkWoodMat));
      leg.position.set(lx, 0.13, lz);
      leg.rotation.x = lz < 0 ? -0.1 : 0.06;
      group.add(leg);
    });
    // Wooden seat cradle
    const cradle = markMesh(new THREE.Mesh(createExtrudedRoundedBox(0.68, 0.06, 0.66, 0.06, 0.01), darkWoodMat));
    cradle.position.y = 0.25;
    group.add(cradle);
    // Seat cushion
    const seat = markMesh(new THREE.Mesh(createExtrudedRoundedBox(0.62, 0.12, 0.6, 0.06, 0.025), primaryMat), true);
    seat.position.set(0, 0.31, 0.02);
    group.add(seat);
    // Angled backrest
    const back = markMesh(new THREE.Mesh(createExtrudedRoundedBox(0.62, 0.44, 0.12, 0.06, 0.025), primaryMat), true);
    back.position.set(0, 0.37, -0.25);
    back.rotation.x = -0.2;
    group.add(back);
    // Sculpted armrests
    const armGeo = createExtrudedRoundedBox(0.065, 0.05, 0.56, 0.025, 0.01);
    const armPostGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10);
    [-0.33, 0.33].forEach((ax) => {
      const arm = markMesh(new THREE.Mesh(armGeo, darkWoodMat));
      arm.position.set(ax, 0.54, -0.02);
      const post = markMesh(new THREE.Mesh(armPostGeo, darkWoodMat));
      post.position.set(ax, 0.41, 0.2);
      group.add(arm, post);
    });
  } else if (catalogId === 'lampu') {
    // Weighted travertine stone base
    const base = markMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 28), ceramicMat));
    base.position.set(-0.14, 0.04, 0);
    group.add(base);
    // Brass curved arc tube
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 0.08, 0),
      new THREE.Vector3(-0.14, 1.05, 0),
      new THREE.Vector3(-0.04, 1.56, 0),
      new THREE.Vector3(0.24, 1.66, 0),
      new THREE.Vector3(0.38, 1.48, 0),
    ]);
    const stem = markMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.014, 12, false), brassMat));
    group.add(stem);
    // Brass finial cap
    const cap = markMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.07, 16), brassMat));
    cap.position.set(0.38, 1.46, 0);
    group.add(cap);
    // Dome shade (customizable material/color!)
    const shadeGeo = new THREE.SphereGeometry(0.19, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const shade = markMesh(new THREE.Mesh(shadeGeo, primaryMat), true);
    shade.position.set(0.38, 1.29, 0);
    (shade.material as THREE.Material).side = THREE.DoubleSide;
    group.add(shade);
    // Warm emissive bulb inside shade
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff4da',
      emissive: '#ffcf80',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), bulbMat);
    bulb.position.set(0.38, 1.32, 0);
    bulb.userData.isBulb = true;
    group.add(bulb);
  } else if (catalogId === 'tanaman') {
    // Tripod wooden stand
    const standLegGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.3, 10);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const leg = markMesh(new THREE.Mesh(standLegGeo, darkWoodMat));
      leg.position.set(Math.cos(angle) * 0.16, 0.15, Math.sin(angle) * 0.16);
      group.add(leg);
    }
    const ring = markMesh(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.015, 10, 28), darkWoodMat));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.21;
    group.add(ring);
    // Fluted ceramic planter pot
    const pot = markMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.155, 0.34, 24), ceramicMat));
    pot.position.y = 0.33;
    group.add(pot);
    // Dark soil disc
    const soil = markMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.02, 20), new THREE.MeshStandardMaterial({ color: '#3b2d22', roughness: 0.96 })));
    soil.position.y = 0.49;
    group.add(soil);
    // Branching woody stems
    const stemMat = new THREE.MeshStandardMaterial({ color: '#5d432e', roughness: 0.85 });
    const stemCurve1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.48, 0),
      new THREE.Vector3(-0.02, 0.78, 0.01),
      new THREE.Vector3(-0.05, 1.15, -0.02),
    ]);
    const stemCurve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01, 0.56, 0),
      new THREE.Vector3(0.08, 0.82, 0.04),
      new THREE.Vector3(0.14, 1.05, 0.05),
    ]);
    group.add(markMesh(new THREE.Mesh(new THREE.TubeGeometry(stemCurve1, 14, 0.013, 8, false), stemMat)));
    group.add(markMesh(new THREE.Mesh(new THREE.TubeGeometry(stemCurve2, 12, 0.01, 8, false), stemMat)));
    // Sculpted layered fiddle-leaf fig leaves (customizable primary color!)
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.09, 0.08, 0.11, 0.19);
    leafShape.quadraticCurveTo(0.08, 0.28, 0, 0.31);
    leafShape.quadraticCurveTo(-0.08, 0.28, -0.11, 0.19);
    leafShape.quadraticCurveTo(-0.09, 0.08, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.005,
      bevelEnabled: false,
    });
    const leaves: [number, number, number, number, number, number, number][] = [
      [-0.04, 1.14, -0.02, 0.55, 0.2, 0.15, 0.95],
      [-0.06, 1.02, 0.01, 0.8, 1.4, -0.1, 1.05],
      [0.02, 0.92, -0.03, 0.72, 2.7, 0.1, 1.08],
      [-0.01, 0.82, 0.03, 0.92, 3.8, -0.15, 0.92],
      [0.13, 1.04, 0.05, 0.65, -0.7, 0.1, 0.86],
      [0.09, 0.86, 0.04, 0.85, -1.9, 0.12, 0.95],
      [-0.03, 0.72, -0.02, 1.0, 4.9, 0.05, 0.82],
      [0.01, 1.24, 0.0, 0.38, 0.85, -0.08, 0.72],
    ];
    for (const [lx, ly, lz, rx, ry, rz, sc] of leaves) {
      const leaf = markMesh(new THREE.Mesh(leafGeo, primaryMat), true);
      leaf.position.set(lx, ly, lz);
      leaf.rotation.set(rx, ry, rz);
      leaf.scale.setScalar(sc);
      group.add(leaf);
    }
  } else if (catalogId === 'kabinet') {
    // Minimalist slatted credenza / sideboard
    const body = markMesh(new THREE.Mesh(createExtrudedRoundedBox(1.56, 0.5, 0.44, 0.025, 0.01), primaryMat), true);
    body.position.y = 0.21;
    group.add(body);
    // Vertical slatted doors detail on front
    const slatGeo = new THREE.BoxGeometry(0.028, 0.44, 0.018);
    for (let i = -16; i <= 16; i++) {
      const slat = markMesh(new THREE.Mesh(slatGeo, darkWoodMat));
      slat.position.set(i * 0.044, 0.46, 0.222);
      group.add(slat);
    }
    // Recessed brass pulls
    const pullGeo = new THREE.BoxGeometry(0.018, 0.14, 0.02);
    const pullL = markMesh(new THREE.Mesh(pullGeo, brassMat));
    pullL.position.set(-0.08, 0.46, 0.236);
    const pullR = markMesh(new THREE.Mesh(pullGeo, brassMat));
    pullR.position.set(0.08, 0.46, 0.236);
    group.add(pullL, pullR);
    // Tapered legs
    const legGeo = new THREE.CylinderGeometry(0.022, 0.014, 0.22, 12);
    [
      [-0.68, -0.15],
      [0.68, -0.15],
      [-0.68, 0.15],
      [0.68, 0.15],
    ].forEach(([lx, lz]) => {
      const leg = markMesh(new THREE.Mesh(legGeo, darkWoodMat));
      leg.position.set(lx, 0.11, lz);
      group.add(leg);
    });
    // Ceramic vase accent on top
    const vase = markMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, 0.24, 20), ceramicMat));
    vase.position.set(-0.48, 0.83, -0.02);
    group.add(vase);
  }

  // Soft contact shadow disc anchored flush to floor (y = 0.008 to prevent z-fighting)
  const fp = getCatalogFootprint(catalogId);
  const shadowGeo = new THREE.PlaneGeometry(fp.width * 1.25, fp.depth * 1.25);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.008;
  shadowPlane.userData.isContactShadow = true;
  group.add(shadowPlane);

  return group;
}
