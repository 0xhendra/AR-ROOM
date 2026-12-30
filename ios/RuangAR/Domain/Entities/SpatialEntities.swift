import SwiftUI
import SwiftData
import simd

@Model
final class RoomProjectRecord {
    @Attribute(.unique) var id: UUID
    var title: String
    var widthM: Float
    var depthM: Float
    var heightM: Float
    var layoutJSON: String
    var worldMapFileName: String?
    var updatedAt: Date

    init(
        id: UUID = UUID(),
        title: String,
        widthM: Float,
        depthM: Float,
        heightM: Float,
        layoutJSON: String,
        worldMapFileName: String? = nil,
        updatedAt: Date = .now
    ) {
        self.id = id
        self.title = title
        self.widthM = widthM
        self.depthM = depthM
        self.heightM = heightM
        self.layoutJSON = layoutJSON
        self.worldMapFileName = worldMapFileName
        self.updatedAt = updatedAt
    }
}

struct RoomSpec: Codable, Sendable {
    var widthM: Float
    var depthM: Float
    var heightM: Float

    var summaryLabel: String {
        String(format: "%.1f × %.1f m · Tinggi %.2f m", widthM, depthM, heightM)
    }
}

enum PlacementSurface: String, Codable, Sendable {
    case floor
    case wall
}

enum MaterialFinish: String, CaseIterable, Identifiable, Codable, Sendable {
    case kain, kulit, kayu
    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .kain: "Kain Linen"
        case .kulit: "Kulit Natural"
        case .kayu: "Kayu Solid"
        }
    }

    var roughness: Float {
        switch self {
        case .kain: 0.90
        case .kulit: 0.48
        case .kayu: 0.62
        }
    }

    var metalness: Float {
        switch self {
        case .kain: 0.00
        case .kulit: 0.04
        case .kayu: 0.02
        }
    }
}

struct MaterialSwatch: Sendable {
    let name: String
    let hex: String

    static func presets(for finish: MaterialFinish) -> [MaterialSwatch] {
        switch finish {
        case .kain:
            [
                .init(name: "Abu Kabut", hex: "#8D969D"),
                .init(name: "Krem Oatmeal", hex: "#D8D0C3"),
                .init(name: "Biru Pesisir", hex: "#4F6D82"),
                .init(name: "Hijau Sage", hex: "#6C7F6F"),
            ]
        case .kulit:
            [
                .init(name: "Kognak", hex: "#8A5A44"),
                .init(name: "Karamel", hex: "#A9744F"),
                .init(name: "Espresso", hex: "#4D362D"),
                .init(name: "Obsidian", hex: "#28292C"),
            ]
        case .kayu:
            [
                .init(name: "Ek Natural", hex: "#B58B61"),
                .init(name: "Jati Muda", hex: "#9F6E43"),
                .init(name: "Walnut", hex: "#5F4331"),
                .init(name: "Ash Pucat", hex: "#CEB79B"),
            ]
        }
    }
}

struct FurnitureItem: Identifiable, Sendable {
    let id: String
    let name: String
    let sfSymbolName: String
    let usdzFileName: String
    let dimensionsMeters: SIMD3<Float>
    let placement: PlacementSurface

    var dimensionLabel: String {
        String(format: "%.0f×%.0f cm", dimensionsMeters.x * 100, dimensionsMeters.z * 100)
    }

    static let samples: [FurnitureItem] = [
        .init(id: "sofa", name: "Sofa Nordik", sfSymbolName: "sofa.fill", usdzFileName: "sofa_nordik_3s.usdz", dimensionsMeters: [2.10, 0.78, 0.88], placement: .floor),
        .init(id: "meja", name: "Meja Solis", sfSymbolName: "table.furniture.fill", usdzFileName: "meja_kopi_solis.usdz", dimensionsMeters: [1.12, 0.42, 0.62], placement: .floor),
        .init(id: "kursi", name: "Kursi Loka", sfSymbolName: "chair.lounge.fill", usdzFileName: "kursi_loka.usdz", dimensionsMeters: [0.74, 0.79, 0.76], placement: .floor),
        .init(id: "lampu", name: "Lampu Arc", sfSymbolName: "lamp.floor.fill", usdzFileName: "lampu_lengkung_arc.usdz", dimensionsMeters: [0.46, 1.72, 0.78], placement: .floor),
        .init(id: "tanaman", name: "Ficus Pot", sfSymbolName: "leaf.fill", usdzFileName: "tanaman_ficus.usdz", dimensionsMeters: [0.52, 1.38, 0.52], placement: .floor),
        .init(id: "kabinet", name: "Kredensa", sfSymbolName: "cabinet.fill", usdzFileName: "kredensa_kisi.usdz", dimensionsMeters: [1.56, 0.72, 0.44], placement: .floor),
    ]
}

struct PlacedObject: Codable, Identifiable, Sendable {
    let id: UUID
    let catalogID: String
    var position: SIMD3<Float>
    var yawRadians: Float
    var scale: Float
    var material: MaterialFinish
    var colorHex: String
}

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var value: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&value)
        let r = Double((value >> 16) & 0xFF) / 255
        let g = Double((value >> 8) & 0xFF) / 255
        let b = Double(value & 0xFF) / 255
        self.init(.sRGB, red: r, green: g, blue: b, opacity: 1)
    }
}
