import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Layers,
  Map as MapIcon,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  COLOR_SWATCHES,
  DEFAULT_LAYOUT,
  FURNITURE_CATALOG,
  FurnitureCategory,
  MATERIAL_OPTIONS,
  MaterialFinish,
  PlacedFurniture,
  ROOM_CONFIG,
} from '../types/ruang';
import { createProceduralTextures, ProceduralTextureSet } from '../three/textures';
import {
  applyPrimaryMaterial,
  createFurnitureGroup,
  getCatalogFootprint,
} from '../three/furnitureFactory';

const STORAGE_KEY = 'ruangar_saved_layout_v1';

type DockTab = 'katalog' | 'material' | 'ruang' | 'proyek';

interface RulerScreenLabel {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'wall' | 'furniture';
}

interface CollisionResult {
  collidingIds: Set<string>;
}

// Pre-allocated math helpers outside render loop
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _intersectPoint = new THREE.Vector3();

function getRotatedExtents(w: number, d: number, yaw: number) {
  const cos = Math.abs(Math.cos(yaw));
  const sin = Math.abs(Math.sin(yaw));
  return {
    hw: (w * cos + d * sin) / 2,
    hd: (w * sin + d * cos) / 2,
  };
}

function computeCollisions(items: PlacedFurniture[]): CollisionResult {
  const collidingIds = new Set<string>();
  const boxes = items.map((item) => {
    const fp = getCatalogFootprint(item.catalogId);
    const { hw, hd } = getRotatedExtents(fp.width * item.scale, fp.depth * item.scale, item.rotationY);
    return {
      uid: item.uid,
      minX: item.x - hw + 0.03,
      maxX: item.x + hw - 0.03,
      minZ: item.z - hd + 0.03,
      maxZ: item.z + hd - 0.03,
    };
  });

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = a.minX < b.maxX && a.maxX > b.minX;
      const overlapZ = a.minZ < b.maxZ && a.maxZ > b.minZ;
      if (overlapX && overlapZ) {
        collidingIds.add(a.uid);
        collidingIds.add(b.uid);
      }
    }
  }
  return { collidingIds };
}

function computeDistanceMetrics(selected: PlacedFurniture | null, items: PlacedFurniture[]) {
  if (!selected) return null;
  const fp = getCatalogFootprint(selected.catalogId);
  const { hw, hd } = getRotatedExtents(fp.width * selected.scale, fp.depth * selected.scale, selected.rotationY);
  const halfRoomW = ROOM_CONFIG.widthM / 2;
  const halfRoomD = ROOM_CONFIG.depthM / 2;

  const toBackWall = Math.max(0, selected.z - hd - -halfRoomD);
  const toFrontWall = Math.max(0, halfRoomD - (selected.z + hd));
  const toLeftWall = Math.max(0, selected.x - hw - -halfRoomW);
  const toRightWall = Math.max(0, halfRoomW - (selected.x + hw));

  let nearest: { item: PlacedFurniture; distanceM: number; from: [number, number]; to: [number, number] } | null = null;
  for (const other of items) {
    if (other.uid === selected.uid) continue;
    const dx = other.x - selected.x;
    const dz = other.z - selected.z;
    const centerDist = Math.hypot(dx, dz);
    const otherFp = getCatalogFootprint(other.catalogId);
    const approxGap = Math.max(0, centerDist - Math.min(fp.width, fp.depth) / 2 - Math.min(otherFp.width, otherFp.depth) / 2);
    if (!nearest || centerDist < nearest.distanceM + 0.6) {
      if (!nearest || approxGap < nearest.distanceM) {
        nearest = {
          item: other,
          distanceM: approxGap,
          from: [selected.x, selected.z],
          to: [other.x, other.z],
        };
      }
    }
  }

  return {
    hw,
    hd,
    halfRoomW,
    halfRoomD,
    toBackWall,
    toFrontWall,
    toLeftWall,
    toRightWall,
    nearest,
  };
}

export default function ARSimulatorView() {
  const [items, setItems] = useState<PlacedFurniture[]>(DEFAULT_LAYOUT);
  const [selectedId, setSelectedId] = useState<string | null>(DEFAULT_LAYOUT[0].uid);
  const [dockTab, setDockTab] = useState<DockTab>('katalog');
  const [isDockOpen, setIsDockOpen] = useState(true);
  const [showSmartRuler, setShowSmartRuler] = useState(true);
  const [showLiDARMesh, setShowLiDARMesh] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [scaleOverride, setScaleOverride] = useState(false);
  const [undoStack, setUndoStack] = useState<PlacedFurniture[][]>([]);
  const [redoStack, setRedoStack] = useState<PlacedFurniture[][]>([]);
  const [viewMode, setViewMode] = useState<'3d' | 'floorplan'>('3d');
  const [lightingLevel, setLightingLevel] = useState(90); // 20 - 100
  const [toast, setToast] = useState<string | null>(null);
  const [rulerLabels, setRulerLabels] = useState<RulerScreenLabel[]>([]);
  const [hasSavedLayout, setHasSavedLayout] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [webglError, setWebglError] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Refs synced to Three.js lifecycle so React updates never tear down the canvas
  const stateRef = useRef({
    items,
    selectedId,
    showSmartRuler,
    showLiDARMesh,
    lightingLevel,
    snapToGrid,
  });
  stateRef.current = { items, selectedId, showSmartRuler, showLiDARMesh, lightingLevel, snapToGrid };

  const sceneApiRef = useRef<{
    syncScene: () => void;
    capturePng: () => void;
    resetCamera: () => void;
  } | null>(null);

  const selectedItem = useMemo(
    () => items.find((i) => i.uid === selectedId) ?? null,
    [items, selectedId]
  );

  const { collidingIds } = useMemo(() => computeCollisions(items), [items]);
  const isLowLight = lightingLevel < 40;

  const notify = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL detection (used strictly for render cost)
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eaecef');
    scene.fog = new THREE.Fog('#eaecef', 9.5, 22);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 800) / (container.clientHeight || 560),
      0.1,
      50
    );
    camera.position.set(4.1, 3.35, 5.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.28;
    controls.minDistance = 2.6;
    controls.maxDistance = 10.5;
    controls.target.set(0, 0.52, -0.35);
    controls.update();

    const textures: ProceduralTextureSet = createProceduralTextures(
      renderer.capabilities.getMaxAnisotropy()
    );

    // 3-Point Architectural Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdfe8f6, 0x8f7e6c, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.2);
    keyLight.position.set(5.4, 7.0, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4.2;
      keyLight.shadow.camera.right = 4.2;
      keyLight.shadow.camera.top = 4.2;
      keyLight.shadow.camera.bottom = -4.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4e4f7, 0.65);
    rimLight.position.set(-4.5, 4.0, -4.0);
    scene.add(rimLight);

    // Fill lamp light activated when user dims the room (simulating AR light estimation)
    const lowLightFill = new THREE.PointLight(0xffdfb0, 0, 8, 1.6);
    lowLightFill.position.set(-1.3, 1.45, -1.1);
    scene.add(lowLightFill);

    // Architectural Room Shell (4.8m × 4.0m × 2.75m)
    const { widthM: RW, depthM: RD, heightM: RH } = ROOM_CONFIG;
    const roomGroup = new THREE.Group();

    // Extended subtle studio ground slab beyond room so scene feels grounded
    const studioSlab = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: '#e2e4e8', roughness: 0.95 })
    );
    studioSlab.rotation.x = -Math.PI / 2;
    studioSlab.position.y = -0.06;
    studioSlab.receiveShadow = true;
    roomGroup.add(studioSlab);

    // Room floor slab (parquet oak)
    const floorBase = new THREE.Mesh(
      new THREE.BoxGeometry(RW + 0.16, 0.08, RD + 0.16),
      new THREE.MeshStandardMaterial({ color: '#d5d0c8', roughness: 0.85 })
    );
    floorBase.position.y = -0.04;
    floorBase.receiveShadow = true;
    roomGroup.add(floorBase);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(RW, RD),
      new THREE.MeshStandardMaterial({
        map: textures.woodFloor,
        bumpMap: textures.woodFloorBump,
        bumpScale: 0.008,
        roughness: 0.72,
        metalness: 0.04,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.001;
    floorMesh.receiveShadow = true;
    roomGroup.add(floorMesh);

    // Minimalist woven living room rug (offset Y >= 0.012 to prevent z-fighting)
    const rugMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.85, 2.05),
      new THREE.MeshStandardMaterial({
        map: textures.rugTexture,
        bumpMap: textures.fabricBump,
        bumpScale: 0.006,
        roughness: 0.96,
      })
    );
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(0, 0.012, -0.35);
    rugMesh.receiveShadow = true;
    roomGroup.add(rugMesh);

    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.plasterWall,
      roughness: 0.9,
      metalness: 0.0,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e9e6e0', roughness: 0.6 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.4, metalness: 0.35 });

    // Back Wall (-Z)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(RW + 0.16, RH, 0.14), wallMat);
    backWall.position.set(0, RH / 2, -RD / 2 - 0.07);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    roomGroup.add(backWall);

    // Baseboard back wall
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.11, 0.025), trimMat);
    backBaseboard.position.set(0, 0.055, -RD / 2 + 0.012);
    roomGroup.add(backBaseboard);

    // Architectural framed artwork on back wall (gives real 1:1 vertical scale context)
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.035), frameMat);
    artFrame.position.set(0, 1.72, -RD / 2 + 0.018);
    roomGroup.add(artFrame);
    const artCanvas = document.createElement('canvas');
    artCanvas.width = 512;
    artCanvas.height = 340;
    const aCtx = artCanvas.getContext('2d')!;
    aCtx.fillStyle = '#ece8e0';
    aCtx.fillRect(0, 0, 512, 340);
    aCtx.fillStyle = '#334250';
    aCtx.beginPath();
    aCtx.arc(170, 195, 110, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.fillStyle = '#b48a62';
    aCtx.fillRect(250, 75, 170, 195);
    aCtx.strokeStyle = '#1f2326';
    aCtx.lineWidth = 4;
    aCtx.strokeRect(48, 36, 416, 268);
    const artTex = new THREE.CanvasTexture(artCanvas);
    artTex.colorSpace = THREE.SRGBColorSpace;
    artTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const artPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.72),
      new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.78 })
    );
    artPlane.position.set(0, 1.72, -RD / 2 + 0.038);
    roomGroup.add(artPlane);

    // Left Wall (-X) with architectural recessed window
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, RH, RD + 0.16), wallMat);
    leftWall.position.set(-RW / 2 - 0.07, RH / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    roomGroup.add(leftWall);

    const leftBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, RD), trimMat);
    leftBaseboard.position.set(-RW / 2 + 0.012, 0.055, 0);
    roomGroup.add(leftBaseboard);

    // Daylight Window panel on left wall
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.65, 1.9), frameMat);
    winFrame.position.set(-RW / 2 + 0.022, 1.56, 0.05);
    roomGroup.add(winFrame);
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.78, 1.53),
      new THREE.MeshStandardMaterial({
        color: '#dbe8f6',
        emissive: '#dbe8f6',
        emissiveIntensity: 0.65,
        roughness: 0.15,
      })
    );
    winGlass.rotation.y = Math.PI / 2;
    winGlass.position.set(-RW / 2 + 0.049, 1.56, 0.05);
    winGlass.userData.isWindowGlass = true;
    roomGroup.add(winGlass);
    // Window mullion divider
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.56, 0.045), frameMat);
    mullion.position.set(-RW / 2 + 0.028, 1.56, 0.05);
    roomGroup.add(mullion);

    // Door marker panel on right wall boundary floor (subtle RoomPlan hint)
    scene.add(roomGroup);

    // LiDAR / RoomPlan Wireframe Overlay Group
    const lidarGroup = new THREE.Group();
    const wireMat = new THREE.LineBasicMaterial({ color: '#0071e3', transparent: true, opacity: 0.62 });
    const floorGrid = new THREE.GridHelper(RW, 12, '#0071e3', '#5ba2eb');
    floorGrid.position.y = 0.018;
    const gridMats = Array.isArray(floorGrid.material) ? floorGrid.material : [floorGrid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.34;
    });
    lidarGroup.add(floorGrid);

    const createWallBoxWire = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
      const line = new THREE.LineSegments(geo, wireMat);
      line.position.set(x, y, z);
      return line;
    };
    lidarGroup.add(createWallBoxWire(RW, RH, 0.04, 0, RH / 2, -RD / 2 + 0.02));
    lidarGroup.add(createWallBoxWire(0.04, RH, RD, -RW / 2 + 0.02, RH / 2, 0));
    // Highlight detected window bounding box in green
    const winWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.08, 1.65, 1.9)),
      new THREE.LineBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.85 })
    );
    winWire.position.set(-RW / 2 + 0.05, 1.56, 0.05);
    lidarGroup.add(winWire);
    lidarGroup.visible = stateRef.current.showLiDARMesh;
    scene.add(lidarGroup);

    // Dynamic furniture container & map
    const furnitureContainer = new THREE.Group();
    scene.add(furnitureContainer);
    const furnitureMap = new Map<
      string,
      {
        group: THREE.Group;
        catalogId: FurnitureCategory;
        material: MaterialFinish;
        color: string;
        scale: number;
      }
    >();

    // Selection Ring on floor
    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.5, 48),
      new THREE.MeshBasicMaterial({
        color: '#0071e3',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.y = 0.016;
    selectionRing.visible = false;
    scene.add(selectionRing);

    // Smart Ruler 3D dashed lines group
    const rulerGroup = new THREE.Group();
    scene.add(rulerGroup);

    // On-demand render scheduler with software-WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const projectRulerLabels = () => {
      const { showSmartRuler: enabled, selectedId: selId, items: curItems } = stateRef.current;
      // Clear previous ruler lines
      while (rulerGroup.children.length > 0) {
        const ch = rulerGroup.children.pop() as THREE.Line;
        ch.geometry.dispose();
        (ch.material as THREE.Material).dispose();
      }

      if (!enabled || !selId) {
        setRulerLabels([]);
        return;
      }

      const sel = curItems.find((i) => i.uid === selId) ?? null;
      const metrics = computeDistanceMetrics(sel, curItems);
      if (!sel || !metrics) {
        setRulerLabels([]);
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const nextLabels: RulerScreenLabel[] = [];

      const addLineAndLabel = (
        id: string,
        x1: number,
        z1: number,
        x2: number,
        z2: number,
        distM: number,
        kind: 'wall' | 'furniture'
      ) => {
        if (distM < 0.08) return;
        const pts = [new THREE.Vector3(x1, 0.035, z1), new THREE.Vector3(x2, 0.035, z2)];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineDashedMaterial({
          color: kind === 'wall' ? '#0071e3' : '#b45309',
          dashSize: 0.09,
          gapSize: 0.06,
          transparent: true,
          opacity: 0.85,
        });
        const line = new THREE.Line(geo, mat);
        line.computeLineDistances();
        rulerGroup.add(line);

        _vec3A.set(x1, 0.08, z1);
        _vec3B.set(x2, 0.08, z2);
        _proj.copy(_vec3A).add(_vec3B).multiplyScalar(0.5);
        _proj.project(camera);
        if (_proj.z < 1 && _proj.z > -1) {
          nextLabels.push({
            id,
            label: distM >= 1 ? `${distM.toFixed(2)} m` : `${Math.round(distM * 100)} cm`,
            x: ((_proj.x + 1) / 2) * rect.width,
            y: ((-_proj.y + 1) / 2) * rect.height,
            kind,
          });
        }
      };

      // Wall distance lines (Back & Left walls are always visible in cutaway)
      addLineAndLabel('back', sel.x, sel.z - metrics.hd, sel.x, -metrics.halfRoomD, metrics.toBackWall, 'wall');
      addLineAndLabel('left', sel.x - metrics.hw, sel.z, -metrics.halfRoomW, sel.z, metrics.toLeftWall, 'wall');

      // Nearest furniture line
      if (metrics.nearest) {
        addLineAndLabel(
          'nearest',
          metrics.nearest.from[0],
          metrics.nearest.from[1],
          metrics.nearest.to[0],
          metrics.nearest.to[1],
          metrics.nearest.distanceM,
          'furniture'
        );
      }

      setRulerLabels(nextLabels);
    };

    const requestRender = () => {
      if (disposed || renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        projectRulerLabels();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const syncLighting = () => {
      const level = stateRef.current.lightingLevel / 100; // 0.2 .. 1.0
      keyLight.intensity = 0.25 + level * 2.05;
      hemiLight.intensity = 0.35 + level * 0.65;
      rimLight.intensity = 0.2 + level * 0.48;
      // Low-light warm fill kicks in automatically below 40%
      lowLightFill.intensity = level < 0.45 ? (0.45 - level) * 10.5 : 0;
      renderer.toneMappingExposure = 0.78 + level * 0.3;

      winGlass.material.emissiveIntensity = 0.08 + level * 0.62;
    };

    const syncScene = () => {
      const { items: curItems, selectedId: selId, showLiDARMesh: meshOn } = stateRef.current;
      lidarGroup.visible = meshOn;
      syncLighting();

      const activeIds = new Set(curItems.map((i) => i.uid));
      // Remove stale
      for (const [uid, entry] of furnitureMap.entries()) {
        if (!activeIds.has(uid)) {
          furnitureContainer.remove(entry.group);
          furnitureMap.delete(uid);
        }
      }

      // Add or update items
      for (const item of curItems) {
        let entry = furnitureMap.get(item.uid);
        if (!entry || entry.catalogId !== item.catalogId) {
          if (entry) furnitureContainer.remove(entry.group);
          const group = createFurnitureGroup(item.catalogId, item.material, item.color, textures);
          group.userData.uid = item.uid;
          furnitureContainer.add(group);
          entry = {
            group,
            catalogId: item.catalogId,
            material: item.material,
            color: item.color,
            scale: item.scale,
          };
          furnitureMap.set(item.uid, entry);
        } else if (entry.material !== item.material || entry.color !== item.color) {
          applyPrimaryMaterial(entry.group, item.material, item.color, textures);
          entry.material = item.material;
          entry.color = item.color;
        }
        entry.group.position.set(item.x, 0, item.z);
        entry.group.rotation.y = item.rotationY;
        entry.group.scale.setScalar(item.scale);
      }

      // Update selection ring & collision highlight
      const collisions = computeCollisions(curItems);
      const sel = curItems.find((i) => i.uid === selId) ?? null;
      if (sel) {
        const fp = getCatalogFootprint(sel.catalogId);
        const radius = Math.max(fp.width, fp.depth) * 0.56 * sel.scale;
        selectionRing.scale.set(radius / 0.48, radius / 0.48, 1);
        selectionRing.position.set(sel.x, 0.016, sel.z);
        const isHit = collisions.collidingIds.has(sel.uid);
        (selectionRing.material as THREE.MeshBasicMaterial).color.set(isHit ? '#dc2626' : '#0071e3');
        selectionRing.visible = true;
      } else {
        selectionRing.visible = false;
      }

      requestRender();
    };

    // Raycasting Drag-to-Move on Floor Plane
    const raycaster = new THREE.Raycaster();
    let draggingUid: string | null = null;
    let dragOffsetX = 0;
    let dragOffsetZ = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const findFurnitureUid = (obj: THREE.Object3D | null): string | null => {
      let cur = obj;
      while (cur) {
        if (cur.userData && cur.userData.uid) return cur.userData.uid as string;
        cur = cur.parent;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      updateNdc(e);
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(furnitureContainer.children, true);
      if (hits.length > 0) {
        const uid = findFurnitureUid(hits[0].object);
        if (uid) {
          draggingUid = uid;
          setSelectedId(uid);
          controls.enabled = false;
          renderer.domElement.setPointerCapture(e.pointerId);
          if (raycaster.ray.intersectPlane(_floorPlane, _intersectPoint)) {
            const target = stateRef.current.items.find((i) => i.uid === uid);
            if (target) {
              dragOffsetX = target.x - _intersectPoint.x;
              dragOffsetZ = target.z - _intersectPoint.z;
            }
          }
          renderer.domElement.style.cursor = 'grabbing';
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!draggingUid) return;
      updateNdc(e);
      raycaster.setFromCamera(_ndc, camera);
      if (raycaster.ray.intersectPlane(_floorPlane, _intersectPoint)) {
        const target = stateRef.current.items.find((i) => i.uid === draggingUid);
        if (!target) return;
        const fp = getCatalogFootprint(target.catalogId);
        const { hw, hd } = getRotatedExtents(fp.width * target.scale, fp.depth * target.scale, target.rotationY);
        const maxX = RW / 2 - hw;
        const maxZ = RD / 2 - hd;
        let rawX = _intersectPoint.x + dragOffsetX;
        let rawZ = _intersectPoint.z + dragOffsetZ;
        if (stateRef.current.snapToGrid) {
          rawX = Math.round(rawX / 0.1) * 0.1;
          rawZ = Math.round(rawZ / 0.1) * 0.1;
        }
        const nextX = THREE.MathUtils.clamp(rawX, -maxX, maxX);
        const nextZ = THREE.MathUtils.clamp(rawZ, -maxZ, maxZ);

        setItems((prev) =>
          prev.map((it) => (it.uid === draggingUid ? { ...it, x: nextX, z: nextZ } : it))
        );
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (draggingUid) {
        draggingUid = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = 'default';
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
      // Clear selection on background click without drag
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist < 4) {
        updateNdc(e);
        raycaster.setFromCamera(_ndc, camera);
        const hits = raycaster.intersectObjects(furnitureContainer.children, true);
        if (hits.length === 0) {
          setSelectedId(null);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    const capturePng = () => {
      // Hide selection ring and ruler lines for clean screenshot export
      const prevRing = selectionRing.visible;
      const prevRuler = rulerGroup.visible;
      selectionRing.visible = false;
      rulerGroup.visible = false;
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      selectionRing.visible = prevRing;
      rulerGroup.visible = prevRuler;
      renderer.render(scene, camera);

      const a = document.createElement('a');
      a.href = url;
      a.download = `RuangAR-desain-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      notify('Screenshot bersih tanpa UI berhasil diunduh.');
    };

    const resetCamera = () => {
      camera.position.set(4.1, 3.35, 5.15);
      controls.target.set(0, 0.52, -0.35);
      controls.update();
      requestRender();
    };

    sceneApiRef.current = { syncScene, capturePng, resetCamera };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    syncScene();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      textures.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  // Trigger scene updates whenever state changes
  useEffect(() => {
    sceneApiRef.current?.syncScene();
  }, [items, selectedId, showSmartRuler, showLiDARMesh, lightingLevel, viewMode]);

  const pushUndo = (snapshot: PlacedFurniture[]) => {
    setUndoStack((prev) => [...prev.slice(-19), snapshot]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, items]);
    setUndoStack((prev) => prev.slice(0, -1));
    setItems(previous);
    notify('Perubahan diurungkan.');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev, items]);
    setRedoStack((prev) => prev.slice(0, -1));
    setItems(next);
    notify('Perubahan diulangi.');
  };

  const handleAddFurniture = (catalogId: FurnitureCategory) => {
    const def = FURNITURE_CATALOG.find((c) => c.id === catalogId)!;
    const offset = (items.length % 5) * 0.24 - 0.35;
    const newItem: PlacedFurniture = {
      uid: `item-${catalogId}-${Date.now()}`,
      catalogId,
      x: offset,
      z: 0.45 + (items.length % 3) * 0.18,
      rotationY: 0,
      material: def.defaultMaterial,
      color: def.defaultColor,
      scale: 1,
    };
    pushUndo(items);
    setItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.uid);
    notify(`${def.name} ditambahkan pada skala 1:1`);
  };

  const handleRotateSelected = (deltaRad: number) => {
    if (!selectedId) return;
    pushUndo(items);
    setItems((prev) =>
      prev.map((it) =>
        it.uid === selectedId ? { ...it, rotationY: it.rotationY + deltaRad } : it
      )
    );
  };

  const handleScaleSelected = (nextScale: number) => {
    if (!selectedId || !scaleOverride) return;
    setItems((prev) =>
      prev.map((it) => (it.uid === selectedId ? { ...it, scale: nextScale } : it))
    );
  };

  const handleUpdateMaterial = (finish: MaterialFinish) => {
    if (!selectedId) return;
    pushUndo(items);
    const defaultHex = COLOR_SWATCHES[finish][0].hex;
    setItems((prev) =>
      prev.map((it) =>
        it.uid === selectedId ? { ...it, material: finish, color: defaultHex } : it
      )
    );
  };

  const handleUpdateColor = (hex: string) => {
    if (!selectedId) return;
    pushUndo(items);
    setItems((prev) =>
      prev.map((it) => (it.uid === selectedId ? { ...it, color: hex } : it))
    );
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    pushUndo(items);
    setItems((prev) => prev.filter((it) => it.uid !== selectedId));
    setSelectedId(null);
    notify('Objek dihapus dari ruangan.');
  };

  const handleSaveProject = () => {
    const payload = {
      project: 'Ruang Tamu Utama',
      savedAt: new Date().toISOString(),
      roomDimensionsM: ROOM_CONFIG,
      items,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setHasSavedLayout(true);
      notify('Tata letak & koordinat JSON tersimpan lokal.');
    } catch {
      notify('Gagal menyimpan ke penyimpanan browser.');
    }
  };

  const handleLoadProject = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.items)) {
        setItems(parsed.items);
        setSelectedId(parsed.items[0]?.uid ?? null);
        notify('Proyek tersimpan berhasil dipulihkan.');
      }
    } catch {
      notify('Format proyek tidak valid.');
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      project: 'Ruang Tamu Utama',
      format: 'RuangAR.WorldMap.v1',
      roomDimensionsM: ROOM_CONFIG,
      items,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ruangar-layout.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('File JSON tata letak berhasil diunduh.');
  };

  const handleResetLayout = () => {
    setItems(DEFAULT_LAYOUT);
    setSelectedId(DEFAULT_LAYOUT[0].uid);
    sceneApiRef.current?.resetCamera();
    notify('Tata letak dikembalikan ke contoh awal.');
  };

  const selectedCatalog = selectedItem
    ? FURNITURE_CATALOG.find((c) => c.id === selectedItem.catalogId) ?? null
    : null;

  const isSelectedColliding = selectedId ? collidingIds.has(selectedId) : false;

  return (
    <div className="relative h-[calc(100vh-61px)] min-h-[600px] w-full overflow-hidden bg-[#eaecef]">
      {/* Isolated WebGL Mount (always mounted to preserve context across 2D/3D toggle) */}
      <div
        ref={mountRef}
        className={`h-full w-full ${viewMode === '3d' && !webglError ? 'block' : 'hidden'}`}
      />

      {/* WebGL unavailable fallback */}
      {webglError && viewMode === '3d' && (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#eaecef] px-6 text-center">
          <p className="font-display text-lg font-semibold text-[#1d1d1f]">
            Pratinjau WebGL Tidak Tersedia
          </p>
          <p className="mt-1 max-w-md text-sm text-[#6e6e73]">
            Perangkat atau browser menonaktifkan WebGL. Gunakan tampilan Denah 2D RoomPlan untuk tetap memeriksa tata letak ruangan.
          </p>
          <button
            onClick={() => setViewMode('floorplan')}
            className="mt-4 rounded-full bg-[#0071e3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0062c4]"
          >
            Buka Denah 2D
          </button>
        </div>
      )}

      {/* 2D Architectural Floor Plan (RoomPlan CAD View) */}
      {viewMode === 'floorplan' && (
        <div className="flex h-full w-full items-center justify-center bg-[#f2f3f5] p-6 pb-36">
          <div className="w-full max-w-3xl rounded-2xl border border-black/10 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between border-b border-black/8 pb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1d1d1f]">
                  Denah Otomatis RoomPlan API
                </h2>
                <p className="tabular-nums text-xs text-[#6e6e73]">
                  4,8 m × 4,0 m · Tinggi plafon 2,75 m · Luas 19,2 m²
                </p>
              </div>
              <span className="tabular-nums text-xs text-[#515154]">
                Skala 1:100 · {items.length} Furnitur
              </span>
            </div>

            <svg viewBox="-290 -245 580 490" className="mx-auto h-[380px] w-full max-w-[560px]">
              {/* Subtle grid */}
              <defs>
                <pattern id="cadGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(29,29,31,0.06)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="-240" y="-200" width="480" height="400" fill="url(#cadGrid)" />

              {/* Outer walls */}
              <rect x="-240" y="-200" width="480" height="400" fill="none" stroke="#1d1d1f" strokeWidth="8" />
              {/* Detected window on left wall */}
              <line x1="-240" y1="-90" x2="-240" y2="100" stroke="#0071e3" strokeWidth="10" />
              <text x="-254" y="6" fontSize="11" fill="#0071e3" textAnchor="end" transform="rotate(-90 -254 6)">
                Jendela 1,90 m
              </text>

              {/* Door arc indicator on right wall */}
              <path d="M 240 120 A 85 85 0 0 0 155 200" fill="none" stroke="#6e6e73" strokeWidth="1.5" strokeDasharray="4 4" />
              <line x1="240" y1="120" x2="165" y2="120" stroke="#6e6e73" strokeWidth="3" />
              <text x="195" y="112" fontSize="10" fill="#6e6e73" textAnchor="middle">Pintu 0,85 m</text>

              {/* Dimension labels */}
              <text x="0" y="-216" fontSize="12" fontWeight="600" fill="#1d1d1f" textAnchor="middle">
                480 cm (Dinding Utara)
              </text>
              <text x="0" y="226" fontSize="11" fill="#6e6e73" textAnchor="middle">
                480 cm
              </text>
              <text x="262" y="4" fontSize="11" fill="#6e6e73" textAnchor="middle" transform="rotate(90 262 4)">
                400 cm
              </text>

              {/* Placed furniture footprints */}
              {items.map((item) => {
                const cat = FURNITURE_CATALOG.find((c) => c.id === item.catalogId)!;
                const w = (cat.dimensionsCm.width / 100) * 100 * item.scale;
                const d = (cat.dimensionsCm.depth / 100) * 100 * item.scale;
                const cx = item.x * 100;
                const cz = item.z * 100;
                const deg = (item.rotationY * 180) / Math.PI;
                const isSel = item.uid === selectedId;
                const isHit = collidingIds.has(item.uid);

                return (
                  <g
                    key={item.uid}
                    transform={`translate(${cx}, ${cz}) rotate(${-deg})`}
                    onClick={() => setSelectedId(item.uid)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={-w / 2}
                      y={-d / 2}
                      width={w}
                      height={d}
                      rx="6"
                      fill={item.color}
                      fillOpacity="0.82"
                      stroke={isHit ? '#dc2626' : isSel ? '#0071e3' : '#1d1d1f'}
                      strokeWidth={isSel || isHit ? 3 : 1.2}
                    />
                    <text
                      y="4"
                      fontSize="10"
                      fontWeight="600"
                      fill="#ffffff"
                      textAnchor="middle"
                      style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}
                    >
                      {cat.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* Projected 3D Smart Ruler Labels (DOM Overlay, no backdrop-filter) */}
      {viewMode === '3d' &&
        showSmartRuler &&
        rulerLabels.map((lbl) => (
          <div
            key={lbl.id}
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-md border px-2 py-0.5 font-mono-code text-[11px] font-semibold shadow-sm"
            style={{
              left: lbl.x,
              top: lbl.y,
              backgroundColor: 'rgba(255,255,255,0.94)',
              borderColor: lbl.kind === 'wall' ? 'rgba(0,113,227,0.45)' : 'rgba(180,83,9,0.45)',
              color: lbl.kind === 'wall' ? '#005bb5' : '#92400e',
            }}
          >
            {lbl.label}
          </div>
        ))}

      {/* Minimal Top-Left Scene Spec Overlay (solid translucent, zero backdrop-blur over WebGL) */}
      <div
        className="pointer-events-none absolute top-4 left-4 z-20 rounded-xl border border-black/10 px-3.5 py-2 shadow-sm"
        style={{ backgroundColor: 'rgba(255,255,255,0.9)' }}
      >
        <p className="font-display text-sm font-semibold text-[#1d1d1f]">
          Ruang Tamu Utama
        </p>
        <p className="tabular-nums text-[12px] text-[#515154]">
          4,8 × 4,0 m · Tinggi 2,75 m · {items.length} Objek 3D
        </p>
      </div>

      {/* Conditional Active Alerts (only rendered when triggered — never decorative) */}
      <div className="pointer-events-none absolute top-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
        {isSelectedColliding && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 shadow-sm">
            Peringatan tabrakan: furnitur saling bertumpuk
          </div>
        )}
        {isLowLight && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 shadow-sm">
            Simulasi ruang redup aktif — fill light kompensasi menyala
          </div>
        )}
        {scaleOverride && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 shadow-sm">
            Scale Override aktif — ukuran tidak lagi dikunci 1:1
          </div>
        )}
        {toast && (
          <div className="rounded-lg border border-black/10 bg-[#1d1d1f] px-3.5 py-1.5 text-xs font-medium text-white shadow-md">
            {toast}
          </div>
        )}
      </div>

      {/* Subtle Interaction Hint (top right, single line, non-intrusive) */}
      <div
        className="pointer-events-none absolute top-4 right-4 z-20 hidden rounded-xl border border-black/10 px-3 py-2 text-[11px] text-[#515154] shadow-sm md:block"
        style={{ backgroundColor: 'rgba(255,255,255,0.88)' }}
      >
        Seret furnitur untuk geser · Tarik area kosong untuk orbit
      </div>

      {/* UNIFIED COLLAPSIBLE BOTTOM DOCK (Apple Liquid Glass inspired, NO backdrop-filter over WebGL) */}
      <div className="absolute bottom-5 left-1/2 z-30 flex w-[min(920px,94vw)] -translate-x-1/2 flex-col items-center gap-2">
        {/* Collapse/Expand Handle */}
        <button
          onClick={() => setIsDockOpen((v) => !v)}
          className="flex items-center gap-1.5 rounded-full border border-black/10 px-3.5 py-1.5 text-xs font-medium text-[#1d1d1f] shadow-sm transition-colors hover:bg-white"
          style={{ backgroundColor: 'rgba(255,255,255,0.92)' }}
        >
          {isDockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Sembunyikan Panel</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Tampilkan Katalog & Alat</span>
            </>
          )}
        </button>

        {isDockOpen && (
          <div
            className="w-full rounded-2xl border border-black/10 p-3 shadow-lg"
            style={{ backgroundColor: 'rgba(255,255,255,0.94)' }}
          >
            {/* Dock Header Row: Segmented Tabs + Quick Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 pb-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-[#ececef] p-0.5">
                {(
                  [
                    { id: 'katalog', label: 'Katalog' },
                    { id: 'material', label: 'Material' },
                    { id: 'ruang', label: 'Alat Ruang' },
                    { id: 'proyek', label: 'Proyek' },
                  ] as { id: DockTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setDockTab(t.id)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      dockTab === t.id
                        ? 'bg-white text-[#1d1d1f] shadow-sm'
                        : 'text-[#515154] hover:text-[#1d1d1f]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Selected Object Quick Controls + Undo/Redo */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  title="Urungkan (Undo)"
                  aria-label="Urungkan perubahan"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 bg-white text-[#1d1d1f] hover:bg-[#f5f5f7] disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  title="Ulangi (Redo)"
                  aria-label="Ulangi perubahan"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 bg-white text-[#1d1d1f] hover:bg-[#f5f5f7] disabled:opacity-40"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>

                {selectedItem && (
                  <>
                    <span className="hidden pl-1 text-xs font-medium text-[#515154] sm:inline">
                      {selectedCatalog?.name}
                    </span>
                    <button
                      onClick={() => handleRotateSelected(-Math.PI / 12)}
                      title="Putar Kiri 15° (Detent)"
                      aria-label="Putar kiri 15 derajat"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 bg-white text-[#1d1d1f] hover:bg-[#f5f5f7]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleRotateSelected(Math.PI / 12)}
                      title="Putar Kanan 15° (Detent)"
                      aria-label="Putar kanan 15 derajat"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 bg-white text-[#1d1d1f] hover:bg-[#f5f5f7]"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={handleDeleteSelected}
                      title="Hapus Furnitur"
                      aria-label="Hapus furnitur terpilih"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                <button
                  onClick={() => setViewMode((m) => (m === '3d' ? 'floorplan' : '3d'))}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1d1d1f] hover:bg-[#f5f5f7]"
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>{viewMode === '3d' ? 'Denah 2D' : 'Tampilan 3D'}</span>
                </button>
              </div>
            </div>

            {/* Tab Content */}
            <div className="pt-3">
              {dockTab === 'katalog' && (
                <div className="clean-scroll flex gap-2 overflow-x-auto pb-1">
                  {FURNITURE_CATALOG.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleAddFurniture(cat.id)}
                      className="group flex min-w-[138px] shrink-0 flex-col items-start rounded-xl border border-black/8 bg-[#f8f8fa] px-3 py-2 text-left transition-colors hover:border-[#0071e3]/50 hover:bg-white"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-[11px] text-[#6e6e73]">{cat.accentLabel}</span>
                        <Plus className="h-3.5 w-3.5 text-[#0071e3]" />
                      </div>
                      <span className="mt-0.5 truncate text-xs font-semibold text-[#1d1d1f] w-full">
                        {cat.name}
                      </span>
                      <span className="tabular-nums mt-0.5 text-[11px] text-[#6e6e73]">
                        {cat.dimensionsCm.width}×{cat.dimensionsCm.depth}×{cat.dimensionsCm.height} cm
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {dockTab === 'material' && (
                <div>
                  {selectedItem ? (
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-1.5">
                        {MATERIAL_OPTIONS.map((mat) => {
                          const active = selectedItem.material === mat.id;
                          return (
                            <button
                              key={mat.id}
                              onClick={() => handleUpdateMaterial(mat.id)}
                              className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[#0071e3] bg-[#0071e3] text-white'
                                  : 'border-black/10 bg-[#f8f8fa] text-[#1d1d1f] hover:bg-white'
                              }`}
                            >
                              {mat.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        {COLOR_SWATCHES[selectedItem.material].map((sw) => {
                          const active = selectedItem.color.toLowerCase() === sw.hex.toLowerCase();
                          return (
                            <button
                              key={sw.hex}
                              onClick={() => handleUpdateColor(sw.hex)}
                              title={sw.name}
                              className={`h-7 w-7 rounded-full border transition-transform hover:scale-105 ${
                                active ? 'ring-2 ring-[#0071e3] ring-offset-2 border-white' : 'border-black/20'
                              }`}
                              style={{ backgroundColor: sw.hex }}
                              aria-label={`Warna ${sw.name}`}
                            />
                          );
                        })}
                      </div>

                      <span className="tabular-nums text-[11px] text-[#6e6e73]">
                        {selectedCatalog?.usdzFile}
                      </span>
                    </div>
                  ) : (
                    <p className="py-1 text-xs text-[#6e6e73]">
                      Pilih salah satu furnitur di ruangan untuk mengganti bahan (kain, kulit, kayu) dan warna secara real-time.
                    </p>
                  )}
                </div>
              )}

              {dockTab === 'ruang' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setShowSmartRuler((v) => !v)}
                        className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          showSmartRuler
                            ? 'border-[#0071e3] bg-[#0071e3] text-white'
                            : 'border-black/10 bg-[#f8f8fa] text-[#1d1d1f]'
                        }`}
                      >
                        <Ruler className="h-3.5 w-3.5" />
                        <span>Smart Ruler</span>
                      </button>

                      <button
                        onClick={() => setShowLiDARMesh((v) => !v)}
                        className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          showLiDARMesh
                            ? 'border-[#0071e3] bg-[#0071e3] text-white'
                            : 'border-black/10 bg-[#f8f8fa] text-[#1d1d1f]'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Mesh LiDAR</span>
                      </button>

                      <button
                        onClick={() => setSnapToGrid((v) => !v)}
                        className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          snapToGrid
                            ? 'border-[#0071e3] bg-[#0071e3]/10 text-[#005bb5]'
                            : 'border-black/10 bg-[#f8f8fa] text-[#1d1d1f]'
                        }`}
                      >
                        Snap Grid 10 cm: {snapToGrid ? 'Aktif' : 'Mati'}
                      </button>

                      <button
                        onClick={() => {
                          setScaleOverride((v) => {
                            const next = !v;
                            if (!next && selectedId) {
                              setItems((prev) =>
                                prev.map((it) => (it.uid === selectedId ? { ...it, scale: 1 } : it))
                              );
                            }
                            return next;
                          });
                        }}
                        className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          scaleOverride
                            ? 'border-amber-400 bg-amber-50 text-amber-800'
                            : 'border-black/10 bg-[#f8f8fa] text-[#515154]'
                        }`}
                      >
                        Scale Override: {scaleOverride ? 'Aktif' : 'Terkunci 1:1'}
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="whitespace-nowrap text-xs font-medium text-[#515154]">
                        Pencahayaan
                      </label>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={lightingLevel}
                        onChange={(e) => setLightingLevel(Number(e.target.value))}
                        className="spatial-slider w-28"
                      />
                      <span className="tabular-nums w-9 text-right text-xs font-medium text-[#1d1d1f]">
                        {lightingLevel}%
                      </span>
                    </div>
                  </div>

                  {scaleOverride && selectedItem && (
                    <div className="flex items-center gap-3 border-t border-black/8 pt-2">
                      <label className="text-xs font-medium text-amber-800">
                        Skala Debug ({selectedCatalog?.name})
                      </label>
                      <input
                        type="range"
                        min={0.7}
                        max={1.4}
                        step={0.05}
                        value={selectedItem.scale}
                        onChange={(e) => handleScaleSelected(Number(e.target.value))}
                        className="spatial-slider w-40"
                      />
                      <span className="tabular-nums font-mono-code text-xs font-semibold text-amber-800">
                        {selectedItem.scale.toFixed(2)}×
                      </span>
                    </div>
                  )}
                </div>
              )}

              {dockTab === 'proyek' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleSaveProject}
                      className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0071e3] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0062c4]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Simpan Lokal</span>
                    </button>
                    <button
                      onClick={handleLoadProject}
                      disabled={!hasSavedLayout}
                      className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Muat Tersimpan</span>
                    </button>
                    <button
                      onClick={handleDownloadJson}
                      className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#1d1d1f] hover:bg-[#f5f5f7]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Ekspor JSON</span>
                    </button>
                    <button
                      onClick={() => sceneApiRef.current?.capturePng()}
                      disabled={viewMode !== '3d' || webglError}
                      className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] disabled:opacity-45"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Tangkap Layar Bersih</span>
                    </button>
                  </div>

                  <button
                    onClick={handleResetLayout}
                    className="whitespace-nowrap shrink-0 text-xs font-medium text-[#6e6e73] hover:text-[#1d1d1f]"
                  >
                    Reset Contoh
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
