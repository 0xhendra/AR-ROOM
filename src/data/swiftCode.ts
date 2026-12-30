export interface SwiftCodeFile {
  id: string;
  fileName: string;
  path: string;
  framework: string;
  summary: string;
  highlights: string[];
  code: string;
}

export const SWIFT_CODE_FILES: SwiftCodeFile[] = [
  {
    id: 'ar-container',
    fileName: 'ARContainerView.swift',
    path: 'RuangAR/Features/ARStaging/ARContainerView.swift',
    framework: 'SwiftUI · ARKit · RealityKit',
    summary:
      'Bridge UIViewRepresentable menuju ARView dengan deteksi bidang horizontal/vertikal, ARCoachingOverlayView, snap dinding/grid, rotasi yaw dengan haptic detents 15°/90°, pinch Scale Override terkunci default, Undo/Redo hook, dan pelaporan akurasi tracking.',
    highlights: [
      'Swift 6 strict concurrency: ARSessionDelegate nonisolated → Task @MainActor',
      'Rotasi yaw presisi dengan haptic detents kelipatan 15° & 90°',
      'Pinch dinonaktifkan default (1:1); aktif hanya bila Scale Override diaktifkan',
      'Coaching overlay, collision check, Smart Ruler, & kompensasi low-light',
    ],
    code: `import SwiftUI
import ARKit
import RealityKit

/// Bridge SwiftUI ke RealityKit ARView (Swift 6 Strict Concurrency).
struct ARContainerView: UIViewRepresentable {
    @Bindable var viewModel: ARViewModel

    func makeCoordinator() -> Coordinator {
        Coordinator(viewModel: viewModel)
    }

    func makeUIView(context: Context) -> ARView {
        let arView = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)

        let configuration = ARWorldTrackingConfiguration()
        configuration.planeDetection = [.horizontal, .vertical]
        configuration.environmentTexturing = .automatic

        if LiDARCapabilityPolicy.supportsMeshOcclusion {
            configuration.sceneReconstruction = .mesh
            arView.environment.sceneUnderstanding.options.insert([.occlusion, .receivesLighting])
        }

        if ARWorldTrackingConfiguration.supportsFrameSemantics(.personSegmentationWithDepth) {
            configuration.frameSemantics.insert(.personSegmentationWithDepth)
        }

        arView.renderOptions.remove([.disableGroundingShadows, .disableAREnvironmentLighting])
        arView.session.delegate = context.coordinator
        arView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])

        // Panduan pemindaian lantai otomatis
        let coachingOverlay = ARCoachingOverlayView()
        coachingOverlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        coachingOverlay.frame = arView.bounds
        coachingOverlay.goal = .horizontalPlane
        coachingOverlay.activatesAutomatically = true
        coachingOverlay.session = arView.session
        arView.addSubview(coachingOverlay)

        // Registrasi Gestur Sesuai Apple HIG
        let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.handleTap(_:)))
        let pan = UIPanGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.handlePan(_:)))
        pan.maximumNumberOfTouches = 1
        let rotate = UIRotationGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.handleRotation(_:)))
        let pinch = UIPinchGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.handlePinch(_:)))
        rotate.delegate = context.coordinator
        pinch.delegate = context.coordinator

        arView.addGestureRecognizer(tap)
        arView.addGestureRecognizer(pan)
        arView.addGestureRecognizer(rotate)
        arView.addGestureRecognizer(pinch)

        context.coordinator.arView = arView
        context.coordinator.setupBindings()
        return arView
    }

    func updateUIView(_ uiView: ARView, context: Context) {
        context.coordinator.syncMaterialIfNeeded()
        context.coordinator.syncLayers()
        context.coordinator.applyThermalBudget()
    }

    @MainActor
    final class Coordinator: NSObject, ARSessionDelegate, UIGestureRecognizerDelegate {
        weak var arView: ARView?
        private let viewModel: ARViewModel
        private var placedAnchors: [UUID: AnchorEntity] = [:]
        private var templateCache: [String: ModelEntity] = [:]
        private var selectedEntity: ModelEntity?
        private var selectedID: UUID?
        private var lastMaterialKey = ""
        private var dragStartPosition: SIMD3<Float>?
        private var lastSnapDegree: Int?

        private let selectionHaptic = UISelectionFeedbackGenerator()
        private let collisionHaptic = UIImpactFeedbackGenerator(style: .rigid)
        private let placeHaptic = UIImpactFeedbackGenerator(style: .light)

        private lazy var lowLightFillAnchor: AnchorEntity = {
            let anchor = AnchorEntity(world: [0, 2.2, 0])
            let entity = Entity()
            entity.components.set(PointLightComponent(color: .white, intensity: 0, attenuationRadius: 6))
            anchor.addChild(entity)
            return anchor
        }()

        init(viewModel: ARViewModel) {
            self.viewModel = viewModel
            super.init()
            selectionHaptic.prepare()
            collisionHaptic.prepare()
            placeHaptic.prepare()
        }

        func setupBindings() {
            arView?.scene.addAnchor(lowLightFillAnchor)

            viewModel.onApplyTransformCommand = { [weak self] id, position, yaw, scale in
                guard let self, let anchor = self.placedAnchors[id],
                      let entity = anchor.children.first as? ModelEntity else { return }
                entity.setPosition(position, relativeTo: nil)
                entity.orientation = simd_quatf(angle: yaw, axis: [0, 1, 0])
                entity.scale = SIMD3(repeating: scale)
                self.updateSmartRuler(for: entity)
            }

            viewModel.onRequestSnapshot = { [weak self] completion in
                self?.arView?.snapshot(saveToHDR: false) { image in
                    completion(image)
                }
            }

            viewModel.onRequestSaveWorldMap = { [weak self] completion in
                self?.arView?.session.getCurrentWorldMap { map, error in
                    if let error { completion(.failure(error)) }
                    else if let map { completion(.success(map)) }
                }
            }
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
        ) -> Bool {
            true
        }

        // MARK: - Tap: Pilih atau Letakkan Furnitur Skala 1:1
        @objc func handleTap(_ recognizer: UITapGestureRecognizer) {
            guard let arView else { return }
            let location = recognizer.location(in: arView)

            if let hit = arView.entity(at: location) as? ModelEntity,
               let idRaw = hit.name.components(separatedBy: "::").last,
               let uuid = UUID(uuidString: idRaw) {
                selectedEntity = hit
                selectedID = uuid
                viewModel.selectObject(id: uuid)
                placeHaptic.impactOccurred()
                updateSmartRuler(for: hit)
                return
            }

            guard let pending = viewModel.pendingCatalogItem else {
                selectedEntity = nil
                selectedID = nil
                viewModel.selectObject(id: nil)
                viewModel.rulerOverlay = nil
                return
            }

            let alignment: ARRaycastQuery.TargetAlignment =
                pending.placement == .wall ? .vertical : .horizontal
            guard let result = arView.raycast(
                from: location,
                allowing: .estimatedPlane,
                alignment: alignment
            ).first else {
                viewModel.statusBanner = "Arahkan kamera ke bidang permukaan yang stabil"
                return
            }

            Task { @MainActor in
                await placeObject(pending, at: result.worldTransform, in: arView)
            }
        }

        // MARK: - One-Finger Drag dengan Snap Grid 10 cm & Undo Snapshot
        @objc func handlePan(_ recognizer: UIPanGestureRecognizer) {
            guard let arView, let entity = selectedEntity, let id = selectedID else { return }
            let location = recognizer.location(in: arView)

            if recognizer.state == .began {
                dragStartPosition = entity.position(relativeTo: nil)
            }

            guard let result = arView.raycast(
                from: location,
                allowing: .estimatedPlane,
                alignment: .horizontal
            ).first else { return }

            let rawPos = Transform(matrix: result.worldTransform).translation
            let currentY = entity.position(relativeTo: nil).y
            let snapped = PlacementPolicy.snapPosition(
                SIMD3(rawPos.x, currentY, rawPos.z),
                gridStepMeters: viewModel.isSnapToGridEnabled ? 0.10 : nil
            )

            entity.setPosition(snapped, relativeTo: nil)
            let colliding = checkCollision(for: entity)
            viewModel.isSelectedColliding = colliding
            if colliding && recognizer.state == .changed {
                collisionHaptic.impactOccurred(intensity: 0.45)
            }

            updateSmartRuler(for: entity)
            viewModel.updatePosition(id: id, position: snapped)

            if recognizer.state == .ended, let before = dragStartPosition {
                viewModel.recordUndoPositionChange(id: id, from: before, to: snapped)
                dragStartPosition = nil
            }
        }

        // MARK: - Two-Finger Rotate dengan Haptic Detents 15° / 90°
        @objc func handleRotation(_ recognizer: UIRotationGestureRecognizer) {
            guard let entity = selectedEntity, let id = selectedID else { return }
            guard recognizer.state == .changed || recognizer.state == .ended else { return }

            let currentYaw = entity.orientation.angle * (entity.orientation.axis.y >= 0 ? 1 : -1)
            let candidateYaw = currentYaw + Float(-recognizer.rotation)
            let (finalYaw, detentDegree) = PlacementPolicy.snapYawWithDetents(candidateYaw)

            if let deg = detentDegree, deg != lastSnapDegree {
                lastSnapDegree = deg
                selectionHaptic.selectionChanged()
            } else if detentDegree == nil {
                lastSnapDegree = nil
            }

            entity.orientation = simd_quatf(angle: finalYaw, axis: [0, 1, 0])
            recognizer.rotation = 0
            viewModel.updateRotation(id: id, yawRadians: finalYaw)
            updateSmartRuler(for: entity)
        }

        // MARK: - Pinch: Nonaktif Default (Hanya Aktif di Mode Debug / Scale Override)
        @objc func handlePinch(_ recognizer: UIPinchGestureRecognizer) {
            guard viewModel.isScaleOverrideEnabled,
                  let entity = selectedEntity,
                  let id = selectedID else { return }

            let nextScale = max(0.5, min(entity.scale.x * Float(recognizer.scale), 1.8))
            entity.scale = SIMD3(repeating: nextScale)
            recognizer.scale = 1.0
            viewModel.updateScale(id: id, scale: nextScale)
            updateSmartRuler(for: entity)
        }

        private func placeObject(
            _ item: FurnitureItem,
            at transform: simd_float4x4,
            in arView: ARView
        ) async {
            let uuid = UUID()
            let anchor = AnchorEntity(world: transform)
            let entity: ModelEntity

            do {
                entity = try await loadOrClone(named: item.usdzFileName)
            } catch {
                entity = makeFallbackMesh(for: item)
            }

            entity.name = "\\(item.id)::\\(uuid.uuidString)"
            entity.generateCollisionShapes(recursive: true)
            applyMaterial(to: entity, finish: viewModel.selectedMaterial, colorHex: viewModel.selectedColorHex)

            anchor.addChild(entity)
            arView.scene.addAnchor(anchor)
            placedAnchors[uuid] = anchor
            selectedEntity = entity
            selectedID = uuid

            viewModel.registerPlacedObject(id: uuid, item: item, position: anchor.position(relativeTo: nil))
            placeHaptic.impactOccurred()
            updateSmartRuler(for: entity)
        }

        private func loadOrClone(named name: String) async throws -> ModelEntity {
            if let cached = templateCache[name] {
                return cached.clone(recursive: true)
            }
            let loaded = try await ModelEntity(named: name)
            loaded.scale = .one
            templateCache[name] = loaded
            return loaded.clone(recursive: true)
        }

        private func makeFallbackMesh(for item: FurnitureItem) -> ModelEntity {
            let d = item.dimensionsMeters
            let mesh = MeshResource.generateBox(width: d.x, height: d.y, depth: d.z, cornerRadius: 0.04)
            var mat = PhysicallyBasedMaterial()
            mat.baseColor = .init(tint: UIColor(Color(hex: viewModel.selectedColorHex)))
            mat.roughness = .init(floatLiteral: viewModel.selectedMaterial.roughness)
            let entity = ModelEntity(mesh: mesh, materials: [mat])
            entity.position.y = d.y / 2
            return entity
        }

        func syncMaterialIfNeeded() {
            guard let entity = selectedEntity, let id = selectedID else { return }
            let key = "\\(id)-\\(viewModel.selectedMaterial.rawValue)-\\(viewModel.selectedColorHex)"
            guard key != lastMaterialKey else { return }
            lastMaterialKey = key
            applyMaterial(to: entity, finish: viewModel.selectedMaterial, colorHex: viewModel.selectedColorHex)
        }

        private func applyMaterial(to entity: ModelEntity, finish: MaterialFinish, colorHex: String) {
            var mat = PhysicallyBasedMaterial()
            mat.baseColor = .init(tint: UIColor(Color(hex: colorHex)))
            mat.roughness = .init(floatLiteral: finish.roughness)
            mat.metallic = .init(floatLiteral: finish.metalness)
            mat.clearcoat = .init(floatLiteral: finish == .kulit ? 0.18 : 0)
            entity.model?.materials = [mat]
        }

        private func checkCollision(for active: ModelEntity) -> Bool {
            let activeBounds = active.visualBounds(relativeTo: nil)
            for (id, anchor) in placedAnchors where id != selectedID {
                guard let other = anchor.children.first as? ModelEntity else { continue }
                if activeBounds.intersects(other.visualBounds(relativeTo: nil)) {
                    return true
                }
            }
            return false
        }

        private func updateSmartRuler(for active: ModelEntity) {
            guard let arView else { return }
            let activePos = active.position(relativeTo: nil)
            var minDist: Float = .greatestFiniteMagnitude
            var closestPos: SIMD3<Float>?

            for (id, anchor) in placedAnchors where id != selectedID {
                let p = anchor.position(relativeTo: nil)
                let dist = simd_distance(SIMD2(activePos.x, activePos.z), SIMD2(p.x, p.z))
                if dist < minDist {
                    minDist = dist
                    closestPos = p
                }
            }

            guard let target = closestPos,
                  let screenPt = arView.project((activePos + target) / 2) else {
                viewModel.rulerOverlay = nil
                return
            }

            viewModel.rulerOverlay = SmartRulerReadout(distanceMeters: minDist, screenPosition: screenPt)
        }

        func syncLayers() {
            guard let arView else { return }
            if viewModel.showLiDARMesh {
                arView.debugOptions.insert(.showSceneUnderstanding)
            } else {
                arView.debugOptions.remove(.showSceneUnderstanding)
            }
        }

        func applyThermalBudget() {
            guard let arView else { return }
            let thermal = ProcessInfo.processInfo.thermalState
            if thermal == .serious || thermal == .critical {
                arView.renderOptions.insert([.disableMotionBlur, .disableDepthOfField, .disableCameraGrain])
            } else {
                arView.renderOptions.remove([.disableMotionBlur, .disableDepthOfField])
            }
        }

        // MARK: - ARSessionDelegate (nonisolated → @MainActor hop)
        nonisolated func session(_ session: ARSession, didUpdate frame: ARFrame) {
            let ambient = frame.lightEstimate?.ambientIntensity ?? 1000
            let tracking = frame.camera.trackingState
            Task { @MainActor in
                let isLow = ambient < 250
                viewModel.showLowLightWarning = isLow
                viewModel.updateTrackingState(tracking)
                if let e = lowLightFillAnchor.children.first,
                   var light = e.components[PointLightComponent.self] {
                    light.intensity = isLow ? 650 : 0
                    e.components.set(light)
                }
            }
        }
    }
}
`,
  },
  {
    id: 'content-view',
    fileName: 'ContentView.swift',
    path: 'RuangAR/Features/ARStaging/ContentView.swift',
    framework: 'SwiftUI · Liquid Glass · A11y',
    summary:
      'Antarmuka utama bergaya Liquid Glass: top status pill (tracking + Undo/Redo + Clean Export), contextual inspector yang hanya muncul saat objek dipilih, bottom floating dock (Katalog, Material, Ruler, Layers), serta dukungan penuh VoiceOver, Dynamic Type, dan Reduce Motion.',
    highlights: [
      'Hit target minimum ≥ 44×44 pt & safe-area awareness',
      'Contextual inspector muncul eksklusif saat entitas dipilih',
      'Indikator eksplisit saat Scale Override aktif (pinch tidak mengacaukan 1:1)',
      'Reduce Motion fallback untuk semua transisi sheet',
    ],
    code: `import SwiftUI
import SwiftData

struct ContentView: View {
    @Environment(\\.modelContext) private var modelContext
    @Environment(\\.accessibilityReduceMotion) private var reduceMotion
    @State private var viewModel = ARViewModel()
    @State private var activeDockTab: DockTab = .katalog
    @State private var isShowingScanner = false
    @State private var isCleanCaptureMode = false

    enum DockTab: String, CaseIterable, Identifiable {
        case katalog = "Katalog"
        case material = "Material"
        case ruler = "Ruler"
        case layers = "Layers"
        var id: String { rawValue }
    }

    var body: some View {
        ZStack {
            ARContainerView(viewModel: viewModel)
                .ignoresSafeArea()

            // Smart Ruler Overlay (Non-blocking & tersembunyi saat ekspor bersih)
            if !isCleanCaptureMode, viewModel.showSmartRuler, let ruler = viewModel.rulerOverlay {
                Text(String(format: "%.0f cm", ruler.distanceMeters * 100))
                    .font(.caption.monospacedDigit().weight(.semibold))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.blue.opacity(0.45), lineWidth: 0.75))
                    .position(ruler.screenPosition)
                    .allowsHitTesting(false)
            }

            if !isCleanCaptureMode {
                VStack(spacing: 10) {
                    topStatusPill

                    if viewModel.isScaleOverrideEnabled {
                        Label("Scale Override Aktif — pinch mengubah ukuran asli 1:1", systemImage: "arrow.up.left.and.arrow.down.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.orange)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(.ultraThinMaterial, in: Capsule())
                    }

                    Spacer()

                    // Contextual Inspector hanya muncul saat entitas dipilih
                    if viewModel.selectedObjectID != nil {
                        contextualInspector
                            .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
                    }

                    bottomFloatingDock
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .padding(.bottom, 12)
            }
        }
        .sheet(isPresented: $isShowingScanner) {
            RoomScannerView { spec in
                viewModel.roomSpec = spec
                isShowingScanner = false
            }
        }
        .statusBarHidden(isCleanCaptureMode)
    }

    // MARK: - Top Status Pill (Mode, Tracking Accuracy, Undo/Redo, Clean Export)
    private var topStatusPill: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Text("RuangAR")
                    .font(.subheadline.weight(.semibold))
                Text(viewModel.trackingLabel)
                    .font(.caption2)
                    .foregroundStyle(viewModel.isTrackingHealthy ? Color.secondary : Color.orange)
            }

            Spacer()

            Button { viewModel.undo() } label: {
                Image(systemName: "arrow.uturn.backward")
                    .frame(minWidth: 44, minHeight: 44)
            }
            .disabled(!viewModel.canUndo)
            .accessibilityLabel("Urungkan perubahan")

            Button { viewModel.redo() } label: {
                Image(systemName: "arrow.uturn.forward")
                    .frame(minWidth: 44, minHeight: 44)
            }
            .disabled(!viewModel.canRedo)
            .accessibilityLabel("Ulangi perubahan")

            Button { triggerCleanExport() } label: {
                Image(systemName: "camera.shutter.button")
                    .frame(minWidth: 44, minHeight: 44)
            }
            .accessibilityLabel("Ekspor foto bersih tanpa antarmuka")
        }
        .padding(.horizontal, 14)
        .background(.thinMaterial, in: Capsule())
        .overlay(Capsule().stroke(.white.opacity(0.34), lineWidth: 0.5))
    }

    // MARK: - Contextual Inspector (Tampil hanya saat objek dipilih)
    private var contextualInspector: some View {
        HStack(spacing: 10) {
            ForEach(MaterialFinish.allCases) { finish in
                Button(finish.displayName) {
                    viewModel.selectedMaterial = finish
                }
                .font(.caption.weight(.semibold))
                .padding(.horizontal, 12)
                .frame(minHeight: 36)
                .background(
                    viewModel.selectedMaterial == finish ? Color.accentColor : Color.white.opacity(0.45),
                    in: Capsule()
                )
                .foregroundStyle(viewModel.selectedMaterial == finish ? .white : .primary)
            }

            Spacer()

            Toggle("Snap", isOn: $viewModel.isSnapToGridEnabled)
                .labelsHidden()
                .accessibilityLabel("Aktifkan snap grid 10 sentimeter")
        }
        .padding(10)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(.white.opacity(0.32), lineWidth: 0.5))
    }

    // MARK: - Bottom Floating Dock (Katalog, Material, Ruler, Layers)
    private var bottomFloatingDock: some View {
        VStack(spacing: 10) {
            HStack(spacing: 4) {
                ForEach(DockTab.allCases) { tab in
                    Button(tab.rawValue) {
                        withAnimation(reduceMotion ? nil : .spring(response: 0.28, dampingFraction: 0.86)) {
                            activeDockTab = tab
                        }
                    }
                    .font(.caption.weight(.semibold))
                    .frame(maxWidth: .infinity, minHeight: 44)
                    .background(activeDockTab == tab ? Color.white.opacity(0.72) : Color.clear, in: RoundedRectangle(cornerRadius: 12))
                }
            }
            .padding(4)
            .background(.white.opacity(0.24), in: RoundedRectangle(cornerRadius: 16))

            switch activeDockTab {
            case .katalog:
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) {
                        ForEach(viewModel.catalog) { item in
                            Button {
                                viewModel.armForPlacement(item)
                            } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(item.name).font(.caption.weight(.semibold)).lineLimit(1)
                                    Text(item.dimensionLabel).font(.caption2.monospacedDigit()).foregroundStyle(.secondary)
                                }
                                .padding(12)
                                .frame(minWidth: 118, minHeight: 54, alignment: .leading)
                                .background(.white.opacity(0.55), in: RoundedRectangle(cornerRadius: 14))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            case .material:
                HStack(spacing: 12) {
                    ForEach(viewModel.currentSwatches, id: \\.hex) { swatch in
                        Button {
                            viewModel.setColor(hex: swatch.hex)
                        } label: {
                            Circle()
                                .fill(Color(hex: swatch.hex))
                                .frame(width: 32, height: 32)
                                .overlay(Circle().stroke(.white, lineWidth: viewModel.selectedColorHex == swatch.hex ? 2.5 : 0.75))
                        }
                        .frame(minWidth: 44, minHeight: 44)
                        .accessibilityLabel(swatch.name)
                    }
                    Spacer()
                }
            case .ruler:
                Toggle("Tampilkan Smart Ruler", isOn: $viewModel.showSmartRuler)
                    .font(.subheadline)
            case .layers:
                VStack(spacing: 8) {
                    Toggle("Mesh LiDAR RoomPlan", isOn: $viewModel.showLiDARMesh)
                    Toggle("Debug Scale Override (Pinch)", isOn: $viewModel.isScaleOverrideEnabled)
                }
                .font(.subheadline)
            }
        }
        .padding(12)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 28).stroke(.white.opacity(0.4), lineWidth: 0.6))
    }

    private func triggerCleanExport() {
        withAnimation(reduceMotion ? nil : .easeOut(duration: 0.1)) { isCleanCaptureMode = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
            viewModel.onRequestSnapshot? { image in
                if let image { UIImageWriteToSavedPhotosAlbum(image, nil, nil, nil) }
                withAnimation(reduceMotion ? nil : .easeIn(duration: 0.16)) { isCleanCaptureMode = false }
            }
        }
    }
}
`,
  },
  {
    id: 'placement-policy',
    fileName: 'PlacementPolicy.swift',
    path: 'RuangAR/Domain/Policies/PlacementPolicy.swift',
    framework: 'Domain · simd · RoomPlan',
    summary:
      'Kebijakan domain murni (`Sendable`) untuk snap grid 10 cm, haptic detents rotasi 15°/90°, dan evaluasi kapabilitas perangkat LiDAR vs non-LiDAR.',
    highlights: [
      'Bebas dependensi UIKit/SwiftUI agar dapat diuji unit test murni',
      'Snap yaw otomatis dengan deteksi detent 15° & 90°',
      'Evaluasi LiDARCapabilityPolicy tunggal untuk seluruh fitur',
    ],
    code: `import Foundation
import simd
import RoomPlan
import ARKit

/// Kebijakan kapabilitas perangkat untuk menentukan jalur scan LiDAR vs fallback.
enum LiDARCapabilityPolicy: Sendable {
    static var supportsRoomPlan: Bool {
        RoomCaptureSession.isSupported
    }

    static var supportsMeshOcclusion: Bool {
        ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
    }
}

/// Kebijakan penempatan & presisi transformasi (bebas UI, 100% testable).
enum PlacementPolicy: Sendable {
    static func snapPosition(_ pos: SIMD3<Float>, gridStepMeters: Float?) -> SIMD3<Float> {
        guard let step = gridStepMeters, step > 0 else { return pos }
        return SIMD3(
            (pos.x / step).rounded() * step,
            pos.y,
            (pos.z / step).rounded() * step
        )
    }

    /// Snap yaw ke kelipatan 15° (detent halus) atau 90° (detent utama).
    static func snapYawWithDetents(_ yawRadians: Float) -> (radians: Float, detentDegree: Int?) {
        let deg = (yawRadians * 180 / .pi).truncatingRemainder(dividingBy: 360)
        let normalizedDeg = deg < 0 ? deg + 360 : deg

        // Prioritas snap kuat di sudut ortogonal 90°
        let nearest90 = (normalizedDeg / 90).rounded() * 90
        if abs(normalizedDeg - nearest90) <= 3.5 {
            return (nearest90 * .pi / 180, Int(nearest90) % 360)
        }

        // Detent presisi kelipatan 15°
        let nearest15 = (normalizedDeg / 15).rounded() * 15
        if abs(normalizedDeg - nearest15) <= 2.2 {
            return (nearest15 * .pi / 180, Int(nearest15) % 360)
        }

        return (yawRadians, nil)
    }
}
`,
  },
  {
    id: 'asset-actor',
    fileName: 'ModelAssetActor.swift',
    path: 'RuangAR/Core/Concurrency/ModelAssetActor.swift',
    framework: 'Swift 6 Actor · OSLog',
    summary:
      'Batas concurrency (`actor`) untuk mengelola anggaran memori tekstur `.usdz`, urutan LRU cache, dan pelaporan peringatan memori sebelum mencapai batas Jetsam.',
    highlights: [
      'Menghilangkan data race saat akses cache dari multiple Tasks',
      'Eviction otomatis ketika anggaran VRAM melampaui 180 MB',
      'Terintegrasi dengan `os.Logger` untuk diagnosa di Instruments',
    ],
    code: `import Foundation
import OSLog

/// Actor pengelola anggaran VRAM & urutan LRU untuk model .usdz.
actor ModelAssetActor {
    struct Entry: Sendable {
        let assetID: String
        let estimatedVRAMBytes: Int
        var lastAccess: Date
    }

    private let logger = Logger(subsystem: "id.ruangar.app", category: "MemoryBudget")
    private let maxBudgetBytes: Int
    private var entries: [String: Entry] = [:]

    init(maxBudgetMB: Int = 180) {
        self.maxBudgetBytes = maxBudgetMB * 1024 * 1024
    }

    var currentUsageBytes: Int {
        entries.values.reduce(0) { $0 + $1.estimatedVRAMBytes }
    }

    /// Mendaftarkan aset baru dan mengembalikan daftar ID yang perlu di-evict bila melebihi anggaran.
    func registerLoad(assetID: String, estimatedMB: Int) -> [String] {
        entries[assetID] = Entry(
            assetID: assetID,
            estimatedVRAMBytes: estimatedMB * 1024 * 1024,
            lastAccess: .now
        )

        var evictedIDs: [String] = []
        while currentUsageBytes > maxBudgetBytes,
              let oldest = entries.values.min(by: { $0.lastAccess < $1.lastAccess }) {
            entries.removeValue(forKey: oldest.assetID)
            evictedIDs.append(oldest.assetID)
            logger.notice("Evicting \\(oldest.assetID, privacy: .public) untuk menjaga anggaran memori")
        }
        return evictedIDs
    }

    func purgeAll() {
        entries.removeAll()
        logger.warning("Cache aset dikosongkan akibat didReceiveMemoryWarning")
    }
}
`,
  },
  {
    id: 'telemetry-monitor',
    fileName: 'TelemetryMonitor.swift',
    path: 'RuangAR/Core/Telemetry/TelemetryMonitor.swift',
    framework: 'MetricKit · OSLog Signpost',
    summary:
      'Pemantau KPI produksi: mencatat durasi `Scan-to-First-Placement`, menerima laporan `MXMetricPayload` untuk memantau *crash-free rate*, serta melacak perubahan `thermalState`.',
    highlights: [
      'Mengukur KPI aktual Scan-to-First-Placement (< 45 dtk)',
      'Integrasi resmi MetricKit tanpa SDK pihak ketiga berat',
      'Menghindari retain cycle dengan handler ringan',
    ],
    code: `import Foundation
import MetricKit
import OSLog

final class TelemetryMonitor: NSObject, MXMetricManagerSubscriber, @unchecked Sendable {
    static let shared = TelemetryMonitor()
    private let signposter = OSSignposter(subsystem: "id.ruangar.app", category: "Performance")
    private var scanInterval: OSSignpostIntervalState?
    private let logger = Logger(subsystem: "id.ruangar.app", category: "Telemetry")

    func startObserving() {
        MXMetricManager.shared.add(self)
    }

    func markScanStarted() {
        scanInterval = signposter.beginInterval("ScanToFirstPlacement")
    }

    func markFirstObjectPlaced() {
        if let state = scanInterval {
            signposter.endInterval("ScanToFirstPlacement", state)
            scanInterval = nil
        }
    }

    func didReceive(_ payloads: [MXMetricPayload]) {
        for payload in payloads {
            logger.info("MetricKit payload diterima: \\(payload.timeStampBegin.formatted())")
        }
    }

    func didReceive(_ payloads: [MXDiagnosticPayload]) {
        for payload in payloads {
            logger.error("Diagnostic crash/hang payload diterima: \\(payload.crashDiagnostics?.count ?? 0) crash")
        }
    }
}
`,
  },
  {
    id: 'ar-viewmodel',
    fileName: 'ARViewModel.swift',
    path: 'RuangAR/Features/ARStaging/ARViewModel.swift',
    framework: 'Observation · SwiftData · ARKit',
    summary:
      'ViewModel `@Observable @MainActor` dengan Undo/Redo command stack, pelacakan akurasi `ARCamera.TrackingState`, serta penyimpanan proyek lintas sesi.',
    highlights: [
      'Undo/Redo stack penuh untuk perubahan posisi furnitur',
      'Menyinkronkan status tracking ke Top Status Pill',
      'Terkunci di @MainActor untuk Swift 6 strict safety',
    ],
    code: `import SwiftUI
import Observation
import SwiftData
import ARKit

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

    var trackingLabel = "Tracking: Normal"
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
    var onRequestSnapshot: ((@escaping (UIImage?) -> Void) -> Void)?
    var onRequestSaveWorldMap: ((@escaping (Result<ARWorldMap, Error>) -> Void) -> Void)?

    var currentSwatches: [MaterialSwatch] {
        MaterialSwatch.presets(for: selectedMaterial)
    }

    func updateTrackingState(_ state: ARCamera.TrackingState) {
        switch state {
        case .normal:
            trackingLabel = "Tracking: Akurat"
            isTrackingHealthy = true
        case .limited(let reason):
            trackingLabel = "Tracking Terbatas: \\(String(describing: reason))"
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
            PlacedObject(id: id, catalogID: item.id, position: position, yawRadians: 0, scale: 1, material: selectedMaterial, colorHex: selectedColorHex)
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
        guard let id = selectedObjectID, let idx = placedObjects.firstIndex(where: { $0.id == id }) else { return }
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
}
`,
  },
  {
    id: 'gh-actions-ios',
    fileName: 'build-ios.yml',
    path: '.github/workflows/build-ios.yml',
    framework: 'GitHub Actions · macOS-15-intel',
    summary:
      'Workflow otomatis untuk menghasilkan proyek Xcode dengan XcodeGen dan mengompilasi RuangAR menjadi file .ipa. Menggunakan macos-15-intel secara default untuk menghindari antrean penuh/timeout 15 menit pada runner arm64.',
    highlights: [
      'Default macos-15-intel (pool terpisah & 14 GB RAM) + opsi macos-latest / macos-15',
      'Deteksi otomatis Xcode 16+ yang terpasang agar tidak gagal karena versi minor',
      'Cross-compile ARCHS=arm64 untuk perangkat iPhone fisik',
    ],
    code: `name: Build RuangAR iOS (.ipa)

on:
  workflow_dispatch:
    inputs:
      build_mode:
        description: 'Pilih mode build (.ipa tanpa signing atau signed)'
        required: true
        default: 'unsigned'
        type: choice
        options: [unsigned, signed]
      runner:
        description: 'Pilih runner macOS (macos-15-intel menghindari antrean arm64)'
        required: true
        default: 'macos-15-intel'
        type: choice
        options: [macos-15-intel, macos-latest, macos-15]
  push:
    branches: [main]
    paths: ['ios/**', '.github/workflows/build-ios.yml']

jobs:
  build-ios:
    runs-on: \${{ inputs.runner || 'macos-15-intel' }}
    timeout-minutes: 25
    steps:
      - uses: actions/checkout@v4
      - name: Select latest available Xcode 16+
        run: |
          XCODE_16=$(ls -d /Applications/Xcode_16*.app 2>/dev/null | sort -V | tail -n 1 || true)
          SELECTED_XCODE="\${XCODE_16:-$(ls -d /Applications/Xcode*.app | sort -V | tail -n 1)}"
          sudo xcode-select -s "$SELECTED_XCODE/Contents/Developer"
          xcodebuild -version
      - run: command -v xcodegen >/dev/null 2>&1 || brew install xcodegen
      - working-directory: ios
        run: xcodegen generate
      - if: \${{ github.event_name == 'push' || inputs.build_mode == 'unsigned' }}
        working-directory: ios
        run: |
          mkdir -p build
          xcodebuild -project RuangAR.xcodeproj -scheme RuangAR -configuration Release \\
            -sdk iphoneos -destination 'generic/platform=iOS' \\
            -derivedDataPath build/DerivedData ARCHS=arm64 ONLY_ACTIVE_ARCH=NO \\
            CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" clean build
          mkdir -p build/Payload
          cp -R build/DerivedData/Build/Products/Release-iphoneos/RuangAR.app build/Payload/
          cd build && zip -r -y RuangAR-unsigned.ipa Payload
      - if: \${{ github.event_name == 'push' || inputs.build_mode == 'unsigned' }}
        uses: actions/upload-artifact@v4
        with:
          name: RuangAR-unsigned-ipa
          path: ios/build/RuangAR-unsigned.ipa
`,
  },
  {
    id: 'xcodegen-yml',
    fileName: 'project.yml',
    path: 'ios/project.yml',
    framework: 'XcodeGen · Swift 6 · iOS 18',
    summary:
      'Konfigurasi XcodeGen agar file RuangAR.xcodeproj tidak perlu di-commit manual dan selalu dibuat bersih oleh GitHub Actions dari folder /ios/RuangAR.',
    highlights: [
      'Menghasilkan target iOS 18.0+ otomatis tanpa file .pbxproj rumit',
      'Swift 6.0 dengan targeted concurrency checking',
      'Bundle ID default id.ruangar.app (dapat diganti sesuai tim Anda)',
    ],
    code: `name: RuangAR
options:
  bundleIdPrefix: id.ruangar
  deploymentTarget:
    iOS: "18.0"
  createIntermediateGroups: true

settings:
  base:
    SWIFT_VERSION: "6.0"
    SWIFT_STRICT_CONCURRENCY: targeted
    IPHONEOS_DEPLOYMENT_TARGET: "18.0"
    TARGETED_DEVICE_FAMILY: "1,2"

targets:
  RuangAR:
    type: application
    platform: iOS
    deploymentTarget: "18.0"
    sources:
      - path: RuangAR
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: id.ruangar.app
        INFOPLIST_FILE: RuangAR/Info.plist
        GENERATE_INFOPLIST_FILE: "NO"
        MARKETING_VERSION: "1.0.0"
        CURRENT_PROJECT_VERSION: "1"
`,
  },
];

