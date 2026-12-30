import * as THREE from 'three';

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  woodFloor: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  woodGrainBump: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  rugTexture: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(anisotropy: number): ProceduralTextureSet {
  // 1. Warm light oak parquet floor
  const [floorCanvas, fCtx] = createCanvas(512);
  fCtx.fillStyle = '#c8b093';
  fCtx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const offset = (r % 2) * 128;
    for (let c = -1; c < 3; c++) {
      const px = c * 256 + offset;
      const py = r * plankH;
      const toneShift = Math.sin(r * 3.1 + c * 7.3) * 10;
      const baseR = Math.round(202 + toneShift);
      const baseG = Math.round(176 + toneShift * 0.9);
      const baseB = Math.round(145 + toneShift * 0.75);
      fCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      fCtx.fillRect(px + 1, py + 1, 254, plankH - 2);

      // Subtle wood grain fibers
      for (let g = 0; g < 18; g++) {
        const gy = py + 2 + (g / 18) * (plankH - 4);
        fCtx.strokeStyle =
          g % 3 === 0 ? 'rgba(115,82,52,0.09)' : 'rgba(255,245,230,0.08)';
        fCtx.lineWidth = 1;
        fCtx.beginPath();
        fCtx.moveTo(px + 1, gy);
        const wave = Math.sin(g * 1.4 + r) * 3;
        fCtx.bezierCurveTo(px + 85, gy + wave, px + 170, gy - wave, px + 255, gy);
        fCtx.stroke();
      }
      // Hairline bevel seam
      fCtx.strokeStyle = 'rgba(78,56,36,0.22)';
      fCtx.lineWidth = 1.5;
      fCtx.strokeRect(px + 0.5, py + 0.5, 255, plankH - 1);
    }
  }
  const woodFloor = finalizeTexture(floorCanvas, true, anisotropy, 3, 2.5);

  // Floor bump map
  const [floorBumpCanvas, fbCtx] = createCanvas(512);
  fbCtx.fillStyle = '#909090';
  fbCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < plankRows; r++) {
    const offset = (r % 2) * 128;
    for (let c = -1; c < 3; c++) {
      const px = c * 256 + offset;
      const py = r * plankH;
      fbCtx.strokeStyle = '#383838';
      fbCtx.lineWidth = 2;
      fbCtx.strokeRect(px, py, 256, plankH);
      for (let g = 0; g < 14; g++) {
        fbCtx.fillStyle = g % 2 === 0 ? 'rgba(180,180,180,0.16)' : 'rgba(90,90,90,0.12)';
        fbCtx.fillRect(px + 2, py + g * 4.4, 252, 2);
      }
    }
  }
  const woodFloorBump = finalizeTexture(floorBumpCanvas, false, anisotropy, 3, 2.5);

  // 2. Subtle architectural plaster wall
  const [wallCanvas, wCtx] = createCanvas(256);
  wCtx.fillStyle = '#f2f0ec';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const alpha = Math.random() * 0.035;
    wCtx.fillStyle = i % 2 === 0 ? `rgba(180,175,168,${alpha})` : `rgba(255,255,255,${alpha})`;
    wCtx.fillRect(x, y, 2, 2);
  }
  const plasterWall = finalizeTexture(wallCanvas, true, anisotropy, 2, 1.5);

  // 3. Woven linen fabric bump
  const [fabCanvas, fabCtx] = createCanvas(256);
  fabCtx.fillStyle = '#808080';
  fabCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      fabCtx.fillStyle = alt ? '#a8a8a8' : '#5e5e5e';
      fabCtx.fillRect(x, y, 3, 3);
    }
  }
  const fabricBump = finalizeTexture(fabCanvas, false, anisotropy, 4, 4);

  // 4. Wood grain bump for furniture
  const [wgCanvas, wgCtx] = createCanvas(256);
  wgCtx.fillStyle = '#808080';
  wgCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const v = 112 + Math.round(Math.sin(y * 0.14) * 28 + Math.cos(y * 0.37) * 14);
    wgCtx.fillStyle = `rgb(${v},${v},${v})`;
    wgCtx.fillRect(0, y, 256, 2);
  }
  const woodGrainBump = finalizeTexture(wgCanvas, false, anisotropy, 2, 2);

  // 5. Leather pebble bump
  const [lthCanvas, lthCtx] = createCanvas(256);
  lthCtx.fillStyle = '#787878';
  lthCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const x = (i * 37) % 256;
    const y = (i * 89 + Math.floor(i / 256) * 19) % 256;
    lthCtx.fillStyle = i % 3 === 0 ? '#9c9c9c' : '#636363';
    lthCtx.beginPath();
    lthCtx.arc(x, y, 1.8, 0, Math.PI * 2);
    lthCtx.fill();
  }
  const leatherBump = finalizeTexture(lthCanvas, false, anisotropy, 3, 3);

  // 6. Subtle woven minimalist rug texture
  const [rugCanvas, rCtx] = createCanvas(512);
  rCtx.fillStyle = '#e5e0d6';
  rCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) {
    rCtx.fillStyle = y % 8 === 0 ? 'rgba(130,120,108,0.08)' : 'rgba(255,255,255,0.12)';
    rCtx.fillRect(0, y, 512, 2);
  }
  rCtx.strokeStyle = 'rgba(105,96,86,0.22)';
  rCtx.lineWidth = 10;
  rCtx.strokeRect(22, 22, 468, 468);
  rCtx.lineWidth = 2;
  rCtx.strokeRect(38, 38, 436, 436);
  const rugTexture = finalizeTexture(rugCanvas, true, anisotropy, 1, 1);

  // 7. Soft radial contact shadow plane
  const [shCanvas, sCtx] = createCanvas(256);
  const grad = sCtx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(20, 18, 16, 0.34)');
  grad.addColorStop(0.55, 'rgba(20, 18, 16, 0.14)');
  grad.addColorStop(1, 'rgba(20, 18, 16, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadow = finalizeTexture(shCanvas, false, anisotropy, 1, 1);

  return {
    woodFloor,
    woodFloorBump,
    plasterWall,
    fabricBump,
    woodGrainBump,
    leatherBump,
    rugTexture,
    contactShadow,
    dispose: () => {
      woodFloor.dispose();
      woodFloorBump.dispose();
      plasterWall.dispose();
      fabricBump.dispose();
      woodGrainBump.dispose();
      leatherBump.dispose();
      rugTexture.dispose();
      contactShadow.dispose();
    },
  };
}
