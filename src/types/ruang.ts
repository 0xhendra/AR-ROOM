export type AppTab = 'simulasi' | 'prd' | 'arsitektur' | 'kode' | 'optimasi';

export type FurnitureCategory = 'sofa' | 'meja' | 'lampu' | 'tanaman' | 'kursi' | 'kabinet';

export type MaterialFinish = 'kain' | 'kulit' | 'kayu';

export interface FurnitureCatalogItem {
  id: FurnitureCategory;
  name: string;
  subtitle: string;
  dimensionsCm: { width: number; depth: number; height: number };
  usdzFile: string;
  polyCount: number;
  defaultMaterial: MaterialFinish;
  defaultColor: string;
  accentLabel: string;
}

export interface PlacedFurniture {
  uid: string;
  catalogId: FurnitureCategory;
  x: number; // meters, centered around 0
  z: number; // meters, centered around 0
  rotationY: number; // radians
  material: MaterialFinish;
  color: string;
  scale: number;
}

export interface RoomConfig {
  widthM: number; // X axis
  depthM: number; // Z axis
  heightM: number; // Y axis
}

export interface ColorSwatch {
  name: string;
  hex: string;
}

export const ROOM_CONFIG: RoomConfig = {
  widthM: 4.8,
  depthM: 4.0,
  heightM: 2.75,
};

export const FURNITURE_CATALOG: FurnitureCatalogItem[] = [
  {
    id: 'sofa',
    name: 'Sofa Nordik 3-Dudukkan',
    subtitle: 'Rangka kayu ek & bantalan busa densitas tinggi',
    dimensionsCm: { width: 210, depth: 88, height: 78 },
    usdzFile: 'sofa_nordik_3s.usdz',
    polyCount: 18400,
    defaultMaterial: 'kain',
    defaultColor: '#8d969d',
    accentLabel: 'Ruang Tamu',
  },
  {
    id: 'meja',
    name: 'Meja Kopi Solis',
    subtitle: 'Permukaan bevel halus dengan rak kisi bawah',
    dimensionsCm: { width: 112, depth: 62, height: 42 },
    usdzFile: 'meja_kopi_solis.usdz',
    polyCount: 9200,
    defaultMaterial: 'kayu',
    defaultColor: '#b58b61',
    accentLabel: 'Ruang Tamu',
  },
  {
    id: 'kursi',
    name: 'Kursi Lengan Loka',
    subtitle: 'Sandaran melengkung ergonomis dengan kaki miring',
    dimensionsCm: { width: 74, depth: 76, height: 79 },
    usdzFile: 'kursi_loka.usdz',
    polyCount: 12600,
    defaultMaterial: 'kulit',
    defaultColor: '#8a5a44',
    accentLabel: 'Sudut Baca',
  },
  {
    id: 'lampu',
    name: 'Lampu Lantai Lengkung',
    subtitle: 'Dasar travertine, batang kuningan & kap linen',
    dimensionsCm: { width: 46, depth: 78, height: 172 },
    usdzFile: 'lampu_lengkung_arc.usdz',
    polyCount: 7400,
    defaultMaterial: 'kain',
    defaultColor: '#eae4d8',
    accentLabel: 'Pencahayaan',
  },
  {
    id: 'tanaman',
    name: 'Ficus Lyrata Dalam Ruang',
    subtitle: 'Pot keramik beralur dengan dudukan tripod kayu',
    dimensionsCm: { width: 52, depth: 52, height: 138 },
    usdzFile: 'tanaman_ficus.usdz',
    polyCount: 15800,
    defaultMaterial: 'kain',
    defaultColor: '#4c6f52',
    accentLabel: 'Dekorasi',
  },
  {
    id: 'kabinet',
    name: 'Kredensa Kisi Minimalis',
    subtitle: 'Pintu geser bilah vertikal & gagang kuningan',
    dimensionsCm: { width: 156, depth: 44, height: 72 },
    usdzFile: 'kredensa_kisi.usdz',
    polyCount: 11200,
    defaultMaterial: 'kayu',
    defaultColor: '#7b583e',
    accentLabel: 'Penyimpanan',
  },
];

export const MATERIAL_OPTIONS: {
  id: MaterialFinish;
  label: string;
  desc: string;
  roughness: number;
  metalness: number;
}[] = [
  { id: 'kain', label: 'Kain Linen', desc: 'Halus bertekstur matte', roughness: 0.9, metalness: 0.0 },
  { id: 'kulit', label: 'Kulit Natural', desc: 'Kilau lembut & elegan', roughness: 0.48, metalness: 0.04 },
  { id: 'kayu', label: 'Kayu Solid', desc: 'Serat natural hangat', roughness: 0.62, metalness: 0.02 },
];

export const COLOR_SWATCHES: Record<MaterialFinish, ColorSwatch[]> = {
  kain: [
    { name: 'Abu Kabut', hex: '#8d969d' },
    { name: 'Krem Oatmeal', hex: '#d8d0c3' },
    { name: 'Biru Pesisir', hex: '#4f6d82' },
    { name: 'Hijau Sage', hex: '#6c7f6f' },
    { name: 'Arang Gelap', hex: '#383b40' },
  ],
  kulit: [
    { name: 'Kognak Hangat', hex: '#8a5a44' },
    { name: 'Karamel', hex: '#a9744f' },
    { name: 'Espresso', hex: '#4d362d' },
    { name: 'Hitam Obsidian', hex: '#28292c' },
    { name: 'Pasir Muda', hex: '#c4ab93' },
  ],
  kayu: [
    { name: 'Ek Natural', hex: '#b58b61' },
    { name: 'Jati Muda', hex: '#9f6e43' },
    { name: 'Walnut Tua', hex: '#5f4331' },
    { name: 'Ash Pucat', hex: '#ceb79b' },
    { name: 'Eboni Arang', hex: '#36322f' },
  ],
};

export const DEFAULT_LAYOUT: PlacedFurniture[] = [
  {
    uid: 'item-sofa-1',
    catalogId: 'sofa',
    x: 0.0,
    z: -1.15,
    rotationY: 0,
    material: 'kain',
    color: '#8d969d',
    scale: 1,
  },
  {
    uid: 'item-meja-1',
    catalogId: 'meja',
    x: 0.0,
    z: 0.15,
    rotationY: 0,
    material: 'kayu',
    color: '#b58b61',
    scale: 1,
  },
  {
    uid: 'item-kursi-1',
    catalogId: 'kursi',
    x: 1.48,
    z: 0.05,
    rotationY: -Math.PI / 2.6,
    material: 'kulit',
    color: '#8a5a44',
    scale: 1,
  },
  {
    uid: 'item-lampu-1',
    catalogId: 'lampu',
    x: -1.55,
    z: -1.25,
    rotationY: Math.PI / 4,
    material: 'kain',
    color: '#eae4d8',
    scale: 1,
  },
  {
    uid: 'item-tanaman-1',
    catalogId: 'tanaman',
    x: 1.78,
    z: -1.32,
    rotationY: 0.3,
    material: 'kain',
    color: '#4c6f52',
    scale: 1,
  },
];
