import SwiftUI
import Observation
import SwiftData
@preconcurrency import ARKit
@preconcurrency import UIKit

struct SmartRulerReadout: Sendable {
    let distanceMeters: Float
    let screenPosition: CGPoint
}

struct TransformUndoEntry: Sendable {
    let id: UUID
    let beforePos: SIMD3<Float>
    let afterPos: SIMD3<Float>
    let yaw: Float
    let scale: Float
}

@MainActor
@Observable
final class ARViewModel {
    var projectTitle = "Ruang Tamu Utama"
    var roomSpec = RoomSpec(widthM: 4.8, depthM: 4.0, heightM: 2.75)
    var showSmartRuler = true
    var showLiDARMesh = false
    var isSnapToGridEnabled = true
    var isScaleOverrideEnabled = false
    var showLowLightWarning = false
    var isSelectedColliding = false
    var statusBanner: String?

    var trackingLabel = "Tracking: Siap"
    var isTrackingHealthy = true

    let catalog = FurnitureItem.samples
    var pendingCatalogItem: FurnitureItem?
    var placedObjects: [PlacedObject] = []
    var selectedObjectID: UUID?
    var selectedMaterial: MaterialFinish = .kain
    var selectedColorHex = "#8D969D"
    var rulerOverlay: SmartRulerReadout?

    private var undoStack: [TransformUndoEntry] = []
    private var redoStack: [TransformUndoEntry] = []
    var canUndo: Bool { !undoStack.isEmpty }
    var canRedo: Bool { !redoStack.isEmpty }

    var onApplyTransformCommand: ((UUID, SIMD3<Float>, Float, Float) -> Void)?
    var onRequestSnapshot: ((@escaping @MainActor @Sendable (UIImage?) -> Void) -> Void)?
    var onRequestSaveWorldMap: ((@escaping @Sendable (Result<ARWorldMap, Error>) -> Void) -> Void)?

    var currentSwatches: [MaterialSwatch] {
        MaterialSwatch.presets(for: selectedMaterial)
    }

    func updateTrackingState(_ state: ARCamera.TrackingState) {
        switch state {
        case .normal:
            trackingLabel = "Tracking: Akurat"
            isTrackingHealthy = true
        case .limited(let reason):
            trackingLabel = "Tracking Terbatas: \(String(describing: reason))"
            isTrackingHealthy = false
        case .notAvailable:
            trackingLabel = "Tracking Tidak Tersedia"
            isTrackingHealthy = false
        }
    }

    func armForPlacement(_ item: FurnitureItem) {
        pendingCatalogItem = (pendingCatalogItem?.id == item.id) ? nil : item
    }

    func registerPlacedObject(id: UUID, item: FurnitureItem, position: SIMD3<Float>) {
        placedObjects.append(
            PlacedObject(
                id: id,
                catalogID: item.id,
                position: position,
                yawRadians: 0,
                scale: 1,
                material: selectedMaterial,
                colorHex: selectedColorHex
            )
        )
        selectedObjectID = id
        pendingCatalogItem = nil
        TelemetryMonitor.shared.markFirstObjectPlaced()
    }

    func selectObject(id: UUID?) {
        selectedObjectID = id
        if let id, let obj = placedObjects.first(where: { $0.id == id }) {
            selectedMaterial = obj.material
            selectedColorHex = obj.colorHex
        }
    }

    func updatePosition(id: UUID, position: SIMD3<Float>) {
        guard let idx = placedObjects.firstIndex(where: { $0.id == id }) else { return }
        placedObjects[idx].position = position
    }

    func updateRotation(id: UUID, yawRadians: Float) {
        guard let idx = placedObjects.firstIndex(where: { $0.id == id }) else { return }
        placedObjects[idx].yawRadians = yawRadians
    }

    func updateScale(id: UUID, scale: Float) {
        guard let idx = placedObjects.firstIndex(where: { $0.id == id }) else { return }
        placedObjects[idx].scale = scale
    }

    func setColor(hex: String) {
        selectedColorHex = hex
        guard let id = selectedObjectID,
              let idx = placedObjects.firstIndex(where: { $0.id == id }) else { return }
        placedObjects[idx].colorHex = hex
    }

    func recordUndoPositionChange(id: UUID, from before: SIMD3<Float>, to after: SIMD3<Float>) {
        guard simd_distance(before, after) > 0.01,
              let obj = placedObjects.first(where: { $0.id == id }) else { return }
        undoStack.append(TransformUndoEntry(id: id, beforePos: before, afterPos: after, yaw: obj.yawRadians, scale: obj.scale))
        redoStack.removeAll()
    }

    func undo() {
        guard let entry = undoStack.popLast() else { return }
        redoStack.append(entry)
        updatePosition(id: entry.id, position: entry.beforePos)
        onApplyTransformCommand?(entry.id, entry.beforePos, entry.yaw, entry.scale)
    }

    func redo() {
        guard let entry = redoStack.popLast() else { return }
        undoStack.append(entry)
        updatePosition(id: entry.id, position: entry.afterPos)
        onApplyTransformCommand?(entry.id, entry.afterPos, entry.yaw, entry.scale)
    }

    func saveProject(in context: ModelContext) {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .prettyPrinted
        guard let data = try? encoder.encode(placedObjects),
              let json = String(data: data, encoding: .utf8) else { return }

        let record = RoomProjectRecord(
            title: projectTitle,
            widthM: roomSpec.widthM,
            depthM: roomSpec.depthM,
            heightM: roomSpec.heightM,
            layoutJSON: json,
            updatedAt: .now
        )
        context.insert(record)
        try? context.save()
        statusBanner = "Proyek tersimpan di perangkat"
    }
}
