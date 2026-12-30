export interface UserFlowStep {
  number: string;
  title: string;
  actorAction: string;
  systemResponse: string;
  framework: string;
}

export interface XcodeFileNode {
  id: string;
  name: string;
  type: 'folder' | 'file';
  path: string;
  layer: 'App' | 'Core' | 'Domain' | 'Features' | 'Resources';
  summary: string;
  responsibilities: string[];
  dependencies: string[];
  isolation?: string;
  children?: XcodeFileNode[];
}

export interface FailureModeItem {
  id: string;
  scenario: string;
  trigger: string;
  severity: 'Tinggi' | 'Sedang' | 'Rendah';
  mitigation: string;
  fallback: string;
}

export interface ChallengeItem {
  id: string;
  category: 'Memori & GPU' | 'Baterai & Termal' | 'Pencahayaan Redup' | 'Akurasi & Fallback';
  title: string;
  problem: string;
  solution: string;
  metrics: string;
  snippet: string;
}

export const PRD_DATA = {
  tagline:
    'Platform perencanaan tata ruang, pengukuran presisi, dan visualisasi interior berbasis AR native iOS dengan arsitektur Swift 6 Strict Concurrency.',
  targetUsers: [
    {
      role: 'Homeowners & Renters',
      detail: 'Memvalidasi clearance pintu, sirkulasi jalan, proporsi ruangan, dan harmoni warna sebelum membeli furnitur.',
      goal: 'Menghilangkan risiko salah ukuran dan pengembalian barang akibat ilusi skala foto katalog.',
    },
    {
      role: 'Interior Designers & Stylists',
      detail: 'Menyusun draf tata letak cepat di lokasi klien menggunakan pemindaian LiDAR RoomPlan otomatis.',
      goal: 'Menghasilkan layout awal beserta ekspor visual bersih tanpa HUD dan manifest JSON/USDZ.',
    },
    {
      role: 'Retail / Showroom Buyers',
      detail: 'Membandingkan varian material, tekstur, dan finishing langsung di pencahayaan alami ruangan asli.',
      goal: 'Mempercepat keputusan pembelian dengan tingkat keyakinan visual yang tinggi.',
    },
  ],
  problems: [
    {
      title: 'Guesswork Dimensi & Clearance',
      desc: 'Dimensi numerik di halaman produk tidak menggambarkan ruang gerak nyata antara pintu, meja, sofa, dan dinding.',
    },
    {
      title: 'Ketidaksesuaian Warna & Pencahayaan',
      desc: 'Material kain, kulit, dan kayu yang difoto di studio tampak jauh berbeda di bawah cahaya rumah yang hangat atau redup.',
    },
    {
      title: 'Revisi Tata Letak yang Tidak Tersimpan',
      desc: 'Sesi AR sekali pakai memaksa pengguna mengulang penempatan dari nol setiap kali menutup aplikasi.',
    },
  ],
  uvp: [
    {
      title: 'Pemindaian Arsitektural Otomatis (RoomPlan)',
      desc: 'Membangun struktur dinding, lantai, pintu, dan jendela secara instan dengan jalur fallback terkontrol untuk perangkat non-LiDAR.',
    },
    {
      title: 'Penempatan 3D Skala 1:1 & Smart Ruler',
      desc: 'Pengukuran jarak kontekstual real-time ke dinding terdekat dan antar furnitur disertai deteksi tabrakan dan snap 15°/90°.',
    },
    {
      title: 'Persistensi Lintas Sesi (SwiftData + WorldMap)',
      desc: 'Koordinat JSON, metadata material, dan snapshot spasial disimpan terpisah agar relokalisasi tetap cepat dan database ringan.',
    },
  ],
  nonGoals: [
    {
      title: 'Kolaborasi Multi-User Real-Time (CloudAnchor)',
      reason: 'Ditunda ke v2.0 agar fokus v1.0 pada akurasi lokal, nol latensi jaringan, dan privasi penuh.',
    },
    {
      title: 'Raytraced Path-Tracing Penuh di Perangkat',
      reason: 'Melebihi anggaran termal & baterai 60 fps pada sesi AR 10 menit; digantikan IBL dinamis + grounding shadow.',
    },
    {
      title: 'Editor CAD Parametrik Penuh',
      reason: 'RuangAR adalah alat staging & validasi cepat, bukan pengganti software BIM/CAD desktop seperti AutoCAD atau ArchiCAD.',
    },
  ],
  metrics: [
    { label: 'Scan-to-First-Placement', value: '< 45 dtk', context: 'Target median onboarding' },
    { label: 'Crash-Free Sessions', value: '> 99,5%', context: 'Dipantau via MetricKit' },
    { label: 'Frame Pacing AR', value: '60 fps', context: 'ProMotion 120 fps adaptif' },
    { label: 'Stabilitas Termal', value: '10+ mnt', context: 'Minim throttling .serious' },
  ],
};

export const USER_FLOW_STEPS: UserFlowStep[] = [
  {
    number: '01',
    title: 'Onboarding & Izin Kamera',
    actorAction: 'Pengguna membuka RuangAR, memilih proyek baru atau tersimpan, lalu menyetujui akses kamera & LiDAR.',
    systemResponse: 'LiDARCapabilityPolicy memeriksa dukungan perangkat (`RoomCaptureSession.isSupported`) dan mengarahkan ke rute scan optimal.',
    framework: 'App · Domain/Policies · AVFoundation',
  },
  {
    number: '02',
    title: 'Coaching & Room Scan',
    actorAction: 'Pengguna mengarahkan kamera perlahan mengelilingi dinding, lantai, pintu, dan jendela.',
    systemResponse: 'ARCoachingOverlayView memandu kalibrasi tracking hingga status `.normal`, lalu RoomCaptureSession membangun geometri `RoomSpec`.',
    framework: 'Features/RoomScan · RoomPlan · ARKit',
  },
  {
    number: '03',
    title: 'Review Floor Plan & Dimensi',
    actorAction: 'Pengguna memverifikasi denah 2D hasil scan, posisi bukaan pintu/jendela, dan luas bersih ruangan.',
    systemResponse: 'FloorPlanBuilder menormalkan sudut dinding dan menghitung dimensi panjang, lebar, serta tinggi plafon.',
    framework: 'Features/RoomScan · SwiftUI Canvas',
  },
  {
    number: '04',
    title: 'AR Staging (Place, Material, Smart Ruler)',
    actorAction: 'Pengguna memilih item katalog, tap-to-place skala 1:1, drag dengan snap dinding/grid, rotate 15°/90°, dan mengganti material.',
    systemResponse: 'PlacementPolicy memvalidasi permukaan & tabrakan. Undo/Redo stack mencatat setiap transformasi. Smart Ruler memproyeksikan jarak bersih.',
    framework: 'Features/ARStaging · Features/Catalog · RealityKit',
  },
  {
    number: '05',
    title: 'Simpan Proyek & Spatial Snapshot',
    actorAction: 'Pengguna menekan Simpan atau menutup aplikasi sementara.',
    systemResponse: 'SwiftData menyimpan metadata + JSON `PlacedObject`. WorldMapCodec mengarsipkan `ARWorldMap` biner terpisah di Application Support.',
    framework: 'Core/Persistence · SwiftData · ARWorldMap',
  },
  {
    number: '06',
    title: 'Ekspor Clean Capture / Manifest',
    actorAction: 'Pengguna memilih Ekspor Foto/Video tanpa HUD atau Manifest JSON/USDZ.',
    systemResponse: 'CleanExportService menyembunyikan chrome UI, merekam frame bersih resolusi penuh, atau mengemas manifest koordinat siap dibagikan.',
    framework: 'Features/Export · ReplayKit · Codable',
  },
];

export const HIG_GUIDELINES = {
  principles: [
    {
      title: 'Hierarki Spasial & Kontras Adaptif',
      desc: 'Kamera AR mendominasi 100% viewport. Kontrol memakai floating glass chrome (`.ultraThinMaterial` / `.thinMaterial`) dengan hit target minimal 44×44 pt dan safe-area awareness penuh.',
    },
    {
      title: 'Navigasi Tiga Zona Ringkas',
      desc: 'Top status pill menampilkan mode aktif, akurasi tracking, Undo/Redo & Clean Export. Bottom floating dock memuat Katalog, Material, Ruler, dan Layers. Contextual inspector hanya muncul saat objek dipilih.',
    },
    {
      title: 'Skala 1:1 Terkunci secara Default',
      desc: 'Gestur pinch dinonaktifkan secara default pada furnitur skala nyata untuk mencegah distorsi ukuran asli. Hanya aktif di mode Debug/Scale Override dengan penanda visual eksplisit.',
    },
    {
      title: 'Aksesibilitas Inklusif & Feedback Taktil',
      desc: 'Seluruh kontrol memiliki label VoiceOver jelas, mendukung Dynamic Type, fallback animasi Reduce Motion, dan haptic feedback (`UISelectionFeedbackGenerator` / `UIImpactFeedbackGenerator`).',
    },
  ],
  gestures: [
    {
      gesture: 'Tap (Ketuk Tunggal)',
      target: 'Permukaan Valid / Entitas 3D',
      action: 'Meletakkan furnitur baru pada bidang lantai/dinding yang terdeteksi atau memilih entitas untuk membuka contextual inspector.',
    },
    {
      gesture: 'One-Finger Drag (Geser)',
      target: 'Entitas Terpilih',
      action: 'Menggeser objek pada bidang horizontal dengan snap opsional ke dinding atau grid 10 cm serta pembaruan Smart Ruler real-time.',
    },
    {
      gesture: 'Two-Finger Rotate (Putar)',
      target: 'Entitas Terpilih',
      action: 'Rotasi sumbu yaw presisi dengan haptic detents (`UISelectionFeedbackGenerator`) pada sudut kelipatan 15° dan snap kuat di 90°.',
    },
    {
      gesture: 'Pinch (Nonaktif Default)',
      target: 'Hanya Mode Debug / Scale Override',
      action: 'Terkunci pada skala 1:1 untuk menjaga integritas dimensi. Saat override diaktifkan, badge indikator skala muncul agar pengguna tidak keliru.',
    },
  ],
  accessibilitySpecs: [
    {
      feature: 'VoiceOver & Hit Target',
      spec: 'Minimal 44×44 pt pada semua tombol glass chrome; label deskriptif kontekstual (mis. "Putar Sofa 15 derajat searah jarum jam").',
    },
    {
      feature: 'Dynamic Type',
      spec: 'Teks pada sheet katalog & inspector mendukung skala font sistem hingga `.accessibilityExtraLarge` tanpa terpotong.',
    },
    {
      feature: 'Reduce Motion Fallback',
      spec: 'Memeriksa `@Environment(\\.accessibilityReduceMotion)` — mengganti animasi spring bottom sheet dengan cross-fade singkat.',
    },
    {
      feature: 'Haptic Detents',
      spec: 'Memakai `UISelectionFeedbackGenerator` saat snap 15°/90° dan `UIImpactFeedbackGenerator(style: .rigid)` saat terjadi tabrakan bounding box.',
    },
  ],
  glassSpecs: [
    { token: 'Top Status Pill', material: '.thinMaterial', radius: '999 pt (Capsule)', border: '0.5 pt rgba(255,255,255,0.34)' },
    { token: 'Bottom Floating Dock', material: '.ultraThinMaterial', radius: '28 pt', border: '0.6 pt rgba(255,255,255,0.40)' },
    { token: 'Contextual Inspector', material: '.regularMaterial', radius: '20 pt', border: '0.5 pt rgba(255,255,255,0.32)' },
    { token: 'Badge Smart Ruler', material: '.regularMaterial', radius: '8 pt', border: '0.75 pt rgba(0,113,227,0.42)' },
  ],
};

export const XCODE_TREE: XcodeFileNode[] = [
  {
    id: 'root',
    name: 'RuangAR',
    type: 'folder',
    path: 'RuangAR/',
    layer: 'App',
    summary: 'Root Xcode target Swift 6 (Strict Concurrency: Complete, iOS 18.0+).',
    responsibilities: ['Konfigurasi target & Info.plist izin kamera/LiDAR', 'Orkestrasi dependensi modul'],
    dependencies: ['SwiftUI', 'SwiftData', 'ARKit', 'RealityKit', 'RoomPlan', 'MetricKit'],
    isolation: 'Target-wide Strict Concurrency',
    children: [
      {
        id: 'app-folder',
        name: 'App',
        type: 'folder',
        path: 'RuangAR/App/',
        layer: 'App',
        summary: 'Entry point aplikasi, komposisi root dependency container, dan registrasi SwiftData.',
        responsibilities: ['Membuat ModelContainer', 'Meneruskan TelemetryMonitor ke lifecycle'],
        dependencies: ['SwiftUI', 'SwiftData'],
        isolation: '@MainActor',
        children: [
          {
            id: 'app-main',
            name: 'RuangARApp.swift',
            type: 'file',
            path: 'RuangAR/App/RuangARApp.swift',
            layer: 'App',
            summary: 'Entry point `@main` dengan konfigurasi `modelContainer` dan aktivasi MetricKit.',
            responsibilities: ['Bootstrap skema `RoomProjectRecord`', 'Registrasi `MXMetricManager` subscriber'],
            dependencies: ['SwiftUI', 'SwiftData', 'Core/Telemetry'],
            isolation: '@MainActor',
          },
        ],
      },
      {
        id: 'core-folder',
        name: 'Core',
        type: 'folder',
        path: 'RuangAR/Core/',
        layer: 'Core',
        summary: 'Infrastruktur lintas fitur: batas actor Swift 6, persistensi, dan telemetri performa.',
        responsibilities: ['Menjamin thread safety tanpa data race', 'Serialisasi JSON & ARWorldMap', 'Pemantauan termal & memori'],
        dependencies: ['Foundation', 'SwiftData', 'ARKit', 'MetricKit', 'OSLog'],
        children: [
          {
            id: 'core-concurrency',
            name: 'Concurrency/ModelAssetActor.swift',
            type: 'file',
            path: 'RuangAR/Core/Concurrency/ModelAssetActor.swift',
            layer: 'Core',
            summary: 'Actor terisolasi untuk koordinasi cache LRU, anggaran VRAM, dan metadata aset `.usdz`.',
            responsibilities: ['Mencegah duplikasi I/O saat pengguna mengetuk item cepat', 'Memotong cache saat memory warning'],
            dependencies: ['Foundation', 'OSLog'],
            isolation: 'actor (non-UI background)',
          },
          {
            id: 'core-persistence',
            name: 'Persistence/ProjectPersistence.swift',
            type: 'file',
            path: 'RuangAR/Core/Persistence/ProjectPersistence.swift',
            layer: 'Core',
            summary: 'Skema SwiftData (`RoomProjectRecord`) dan codec `ARWorldMap` biner terpisah.',
            responsibilities: ['Encode/decode manifest JSON', 'Simpan/muat `.arworldmap` di Application Support'],
            dependencies: ['SwiftData', 'ARKit', 'Foundation'],
            isolation: '@ModelActor / @MainActor bridge',
          },
          {
            id: 'core-telemetry',
            name: 'Telemetry/TelemetryMonitor.swift',
            type: 'file',
            path: 'RuangAR/Core/Telemetry/TelemetryMonitor.swift',
            layer: 'Core',
            summary: 'Subscriber `MetricKit` & `OSSignposter` untuk melacak crash-free rate, termal, dan frame pacing.',
            responsibilities: ['Mencatat signpost `ScanToFirstPlacement`', 'Melaporkan perubahan `ProcessInfo.thermalState`'],
            dependencies: ['MetricKit', 'OSLog', 'Foundation'],
            isolation: 'Sendable / @MainActor callbacks',
          },
        ],
      },
      {
        id: 'domain-folder',
        name: 'Domain',
        type: 'folder',
        path: 'RuangAR/Domain/',
        layer: 'Domain',
        summary: 'Entitas bisnis murni, kebijakan spasial, dan use cases tanpa ketergantungan UIKit/SwiftUI.',
        responsibilities: ['Validasi aturan penempatan 1:1', 'Abstraksi kapabilitas LiDAR vs non-LiDAR'],
        dependencies: ['Foundation', 'simd'],
        isolation: 'Sendable value types',
        children: [
          {
            id: 'domain-entities',
            name: 'Entities/SpatialEntities.swift',
            type: 'file',
            path: 'RuangAR/Domain/Entities/SpatialEntities.swift',
            layer: 'Domain',
            summary: 'Definisi `FurnitureItem`, `RoomSpec`, `PlacedObject`, dan `TransformCommand` untuk Undo/Redo.',
            responsibilities: ['Struktur Codable & Sendable lintas actor', 'Preset material kain, kulit, dan kayu'],
            dependencies: ['Foundation', 'simd'],
            isolation: 'Sendable structs',
          },
          {
            id: 'domain-policies',
            name: 'Policies/PlacementPolicy.swift',
            type: 'file',
            path: 'RuangAR/Domain/Policies/PlacementPolicy.swift',
            layer: 'Domain',
            summary: 'Aturan snap grid 10 cm, snap sudut 15°/90°, deteksi tabrakan, dan `LiDARCapabilityPolicy`.',
            responsibilities: ['Menjaga furnitur dalam batas dinding', 'Menentukan mode scan LiDAR vs fallback'],
            dependencies: ['Foundation', 'simd', 'RoomPlan'],
            isolation: 'Pure Sendable functions',
          },
        ],
      },
      {
        id: 'features-folder',
        name: 'Features',
        type: 'folder',
        path: 'RuangAR/Features/',
        layer: 'Features',
        summary: 'Modul fitur vertikal dengan batas tanggung jawab yang tegas.',
        responsibilities: ['RoomScan (RoomPlan)', 'ARStaging (RealityKit & SmartRuler)', 'Catalog (USDZ & Material)', 'Export (Clean Snapshot/Video)'],
        dependencies: ['SwiftUI', 'ARKit', 'RealityKit', 'RoomPlan', 'ReplayKit'],
        children: [
          {
            id: 'feat-roomscan',
            name: 'RoomScan/RoomScannerView.swift',
            type: 'file',
            path: 'RuangAR/Features/RoomScan/RoomScannerView.swift',
            layer: 'Features',
            summary: 'Capture `RoomCaptureView` + builder denah 2D dengan fallback manual untuk non-LiDAR.',
            responsibilities: ['Mengekstrak dinding, pintu, dan jendela menjadi `RoomSpec`', 'Menangani error tracking terputus'],
            dependencies: ['RoomPlan', 'SwiftUI', 'Domain/Policies'],
            isolation: '@MainActor',
          },
          {
            id: 'feat-arcontainer',
            name: 'ARStaging/ARContainerView.swift',
            type: 'file',
            path: 'RuangAR/Features/ARStaging/ARContainerView.swift',
            layer: 'Features',
            summary: 'Bridge `UIViewRepresentable` dengan horizontal/vertical plane detection, coaching overlay, drag snap, rotasi detent 15°/90°, dan optional scale override.',
            responsibilities: ['Koneksi `ARSessionDelegate` nonisolated → `@MainActor`', 'Collision & Smart Ruler real-time'],
            dependencies: ['ARKit', 'RealityKit', 'Domain/Policies'],
            isolation: '@MainActor Coordinator',
          },
          {
            id: 'feat-contentview',
            name: 'ARStaging/ContentView.swift',
            type: 'file',
            path: 'RuangAR/Features/ARStaging/ContentView.swift',
            layer: 'Features',
            summary: 'UI Liquid Glass: top status pill (tracking + Undo/Redo + Clean Export), bottom floating dock, dan contextual inspector.',
            responsibilities: ['VoiceOver, Dynamic Type, Reduce Motion', 'Menyembunyikan HUD saat ekspor bersih'],
            dependencies: ['SwiftUI', 'ARViewModel'],
            isolation: '@MainActor View',
          },
          {
            id: 'feat-viewmodel',
            name: 'ARStaging/ARViewModel.swift',
            type: 'file',
            path: 'RuangAR/Features/ARStaging/ARViewModel.swift',
            layer: 'Features',
            summary: 'State `@Observable @MainActor` dengan Undo/Redo command stack, status tracking, dan mode Scale Override.',
            responsibilities: ['Menyatukan state UI, AR, dan SwiftData', 'Menyimpan manifest JSON + WorldMap'],
            dependencies: ['Observation', 'SwiftData', 'Core/Persistence'],
            isolation: '@MainActor',
          },
        ],
      },
      {
        id: 'resources-folder',
        name: 'Resources/Models.xcassets',
        type: 'folder',
        path: 'RuangAR/Resources/Models.xcassets/',
        layer: 'Resources',
        summary: 'Bundel model `.usdz` ber-skala 1:1 lengkap dengan varian LOD dan tekstur ASTC terkompresi.',
        responsibilities: ['LOD0 (< 2 m, maks 20k tri) & LOD1 (> 2 m, maks 6k tri)', 'Tekstur 1K/2K ASTC dengan mipmaps'],
        dependencies: ['RealityKit Asset Pipeline'],
        isolation: 'Read-only app bundle',
      },
    ],
  },
];

export const DATA_FLOW_STAGES = [
  {
    id: 'roomplan',
    title: 'RoomScan (RoomPlan)',
    direction: 'Input Spasial',
    detail: 'Memindai ruangan menggunakan LiDAR & menghasilkan `RoomSpec` (dinding, pintu, jendela, plafon) atau mengaktifkan fallback manual non-LiDAR.',
    output: 'RoomSpec + Batas Poligon',
  },
  {
    id: 'arview',
    title: 'ARStaging Coordinator',
    direction: 'Engine 3D (@MainActor)',
    detail: 'Membungkus `ARView`, memproses `ARFrame` di callback `nonisolated` lalu meneruskan metrik cahaya/tracking ringan ke `@MainActor` untuk mencegah UI hitch.',
    output: 'Transform, Tracking State, Ruler',
  },
  {
    id: 'domain',
    title: 'Domain Policies & Undo Stack',
    direction: 'Logika Murni (Sendable)',
    detail: 'Menjalankan `PlacementPolicy` (snap grid 10 cm, detents 15°/90°, collision check) dan mencatat riwayat `TransformCommand` untuk Undo/Redo.',
    output: 'Transform Tervalidasi',
  },
  {
    id: 'swiftui',
    title: 'Liquid Glass UI (SwiftUI)',
    direction: 'Presentasi',
    detail: 'Merender top status pill, bottom floating dock, dan contextual inspector hanya saat ada entitas terpilih, sambil menjaga hit target ≥ 44 pt.',
    output: 'Intent / Command Pengguna',
  },
  {
    id: 'persistence',
    title: 'Core Persistence & Telemetry',
    direction: 'Persistensi & Observabilitas',
    detail: 'SwiftData menyimpan metadata + JSON `PlacedObject`, `ARWorldMap` tersimpan biner di disk, dan `MetricKit` merekam performa termal & memori.',
    output: 'WorldMap + JSON + Signposts',
  },
];

export const FAILURE_MODES: FailureModeItem[] = [
  {
    id: 'fm-tracking',
    scenario: 'ARTrackingState.limited (.insufficientFeatures / .excessiveMotion)',
    trigger: 'Dinding polos putih, lantai mengilap, atau gerakan kamera terlalu cepat.',
    severity: 'Tinggi',
    mitigation: 'Tampilkan indikator status tracking kuning di top status pill, tahan placement baru, dan aktifkan ulang `ARCoachingOverlayView` jika terbatas > 3 detik.',
    fallback: 'Pertahankan anchor terakhir dan tawarkan tombol "Kalibrasi Ulang".',
  },
  {
    id: 'fm-reloc',
    scenario: 'Relokalisasi ARWorldMap Gagal / Timeout',
    trigger: 'Tata letak ruangan berubah signifikan atau pencahayaan sangat berbeda dari sesi sebelumnya.',
    severity: 'Tinggi',
    mitigation: 'Terapkan timeout 8 detik saat `session.run(config)` dengan `initialWorldMap`. Log metrik kegagalan ke `TelemetryMonitor`.',
    fallback: 'Beralih mulus ke penempatan ulang jangkar utama (manual origin tap) sambil tetap mempertahankan seluruh item JSON.',
  },
  {
    id: 'fm-memory',
    scenario: 'Lonjakan Memori Mendekati Batas Jetsam',
    trigger: 'Pengguna memuat 12+ model `.usdz` unik bertekstur resolusi tinggi.',
    severity: 'Tinggi',
    mitigation: 'Gunakan `ModelAssetActor` sebagai cache LRU dan `ModelEntity.clone(recursive: true)`. Kompres tekstur ke 1K/2K ASTC.',
    fallback: 'Lepas template cache yang tidak aktif saat `didReceiveMemoryWarningNotification` dan turunkan ke varian LOD1.',
  },
  {
    id: 'fm-thermal',
    scenario: 'Thermal State `.serious` / `.critical`',
    trigger: 'Sesi AR kontinyu > 10 menit di suhu ruang hangat atau sambil mengisi daya.',
    severity: 'Sedang',
    mitigation: 'Matikan `sceneReconstruction` mesh setelah scan awal selesai, sisipkan `.disableMotionBlur` & `.disableDepthOfField`, serta sesuaikan `contentScaleFactor` ke 0.85.',
    fallback: 'Kunci frame rate target ke 30 fps sementara hingga suhu kembali `.fair`.',
  },
  {
    id: 'fm-nonlidar',
    scenario: 'Perangkat Non-LiDAR (`RoomCaptureSession.isSupported == false`)',
    trigger: 'iPhone model standar (non-Pro) tanpa sensor depth LiDAR.',
    severity: 'Sedang',
    mitigation: 'Gunakan `LiDARCapabilityPolicy` untuk merutekan sesi ke mode Horizontal Plane Detection standar.',
    fallback: 'Tampilkan form input dimensi ruangan cepat agar Smart Ruler dan Denah 2D tetap berfungsi penuh.',
  },
  {
    id: 'fm-lowlight',
    scenario: 'Pencahayaan Ruangan Redup (< 250 lm)',
    trigger: 'Pemakaian malam hari atau ruangan minim jendela.',
    severity: 'Rendah',
    mitigation: 'Pantau `frame.lightEstimate?.ambientIntensity`. Naikkan intensitas lampu fill virtual secara bertahap dan tampilkan petunjuk halus.',
    fallback: 'Izinkan pengguna meninjau tata letak di mode Denah 2D tanpa kamera.',
  },
];

export const TECHNICAL_CHALLENGES: ChallengeItem[] = [
  {
    id: 'memory-gpu',
    category: 'Memori & GPU',
    title: 'Lonjakan Memori & Draw Call dari Banyak Model 3D',
    problem: 'Memuat 10–15 file `.usdz` unik bertekstur 4K secara paralel dapat menembus batas memori Jetsam iOS (~1.4 GB foreground) dan menjatuhkan frame pacing.',
    solution: 'Koordinasikan pemuatan melalui `ModelAssetActor`, gunakan `ModelEntity.clone(recursive: true)`, batasi tekstur ke 1K–2K ASTC ber-mipmap, dan terapkan LOD0 (< 2 m) / LOD1 (> 2 m).',
    metrics: 'Hemat hingga 62% VRAM · Target 60 fps konsisten',
    snippet: `// Cache & cloning terkoordinasi agar buffer geometri dipakai bersama
@MainActor
func loadClone(named name: String, cache: inout [String: ModelEntity]) async throws -> ModelEntity {
    if let cached = cache[name] {
        return cached.clone(recursive: true)
    }
    let entity = try await ModelEntity(named: name)
    entity.generateCollisionShapes(recursive: true)
    cache[name] = entity
    return entity.clone(recursive: true)
}`,
  },
  {
    id: 'battery-thermal',
    category: 'Baterai & Termal',
    title: 'Thermal Throttling pada Sesi AR 10+ Menit',
    problem: 'Kamera 60 Hz, LiDAR mesh reconstruction, dan PBR shading aktif bersamaan memicu status `.serious` dalam 8–12 menit.',
    solution: 'Pantau `ProcessInfo.thermalState` via `TelemetryMonitor`. Hentikan reconstruction mesh setelah scan awal selesai, nonaktifkan efek layar sekunder (motion blur/DoF/grain), dan turunkan `contentScaleFactor` secara adaptif.',
    metrics: 'Suhu puncak turun 4–6 °C · Sesi stabil 10–25 menit',
    snippet: `// Degradasi kualitas adaptif saat thermal state meningkat
func adaptQuality(for arView: ARView, state: ProcessInfo.ThermalState) {
    switch state {
    case .nominal, .fair:
        arView.renderOptions.remove([.disableMotionBlur, .disableGroundingShadows])
        arView.contentScaleFactor = UIScreen.main.scale
    case .serious, .critical:
        arView.renderOptions.insert([.disableMotionBlur, .disableDepthOfField, .disableCameraGrain])
        arView.contentScaleFactor = min(UIScreen.main.scale, 2.0) * 0.85
    @unknown default: break
    }
}`,
  },
  {
    id: 'low-light',
    category: 'Pencahayaan Redup',
    title: 'Tracking Menurun & Material Tampak Datar (< 250 lm)',
    problem: 'Minimnya feature points di ruang redup membuat objek mudah bergeser (drift) dan tekstur kayu/kulit kehilangan kontras.',
    solution: 'Aktifkan `environmentTexturing = .automatic` serta pantau `ambientIntensity`. Di bawah 250 lumen, naikkan fill light virtual hangat secara halus dan tampilkan peringatan non-blocking di top status pill.',
    metrics: 'Keterbacaan material terjaga di rentang 80–250 lm',
    snippet: `// Eskalasi fill light saat ambientIntensity turun di bawah 250 lumen
let isLowLight = ambientIntensity < 250
let fillIntensity: Float = isLowLight ? Float(max(280, (250 - ambientIntensity) * 3.0)) : 0
fillLightComponent.intensity = min(fillIntensity, 700)`,
  },
  {
    id: 'non-lidar',
    category: 'Akurasi & Fallback',
    title: 'Kompatibilitas Non-LiDAR & Timeout Relokalisasi WorldMap',
    problem: 'iPhone non-Pro tidak mendukung `RoomCaptureSession`, sedangkan `ARWorldMap` lama bisa gagal relokalisasi jika tata ruang fisik berubah.',
    solution: 'Enkapsulasi pengecekan kapabilitas pada `LiDARCapabilityPolicy`. Untuk relokalisasi `ARWorldMap`, jalankan timer 8 detik yang beralih otomatis ke mode manual origin placement tanpa menghapus item JSON pengguna.',
    metrics: '100% kompatibel iOS 18+ (LiDAR & non-LiDAR)',
    snippet: `enum LiDARCapabilityPolicy {
    static var supportsRoomPlan: Bool { RoomCaptureSession.isSupported }
    static var supportsMeshOcclusion: Bool {
        ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
    }
}`,
  },
];
