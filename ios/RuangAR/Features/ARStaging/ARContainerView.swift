import SwiftUI
@preconcurrency import UIKit
@preconcurrency import ARKit
import RealityKit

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

        let coachingOverlay = ARCoachingOverlayView()
        coachingOverlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        coachingOverlay.frame = arView.bounds
        coachingOverlay.goal = .horizontalPlane
        coachingOverlay.activatesAutomatically = true
        coachingOverlay.session = arView.session
        arView.addSubview(coachingOverlay)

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
                guard let self, let arView = self.arView else {
                    completion(nil)
                    return
                }
                arView.snapshot(saveToHDR: false) { image in
                    Task { @MainActor in
                        completion(image)
                    }
                }
            }

            viewModel.onRequestSaveWorldMap = { [weak self] completion in
                guard let self, let arView = self.arView else { return }
                arView.session.getCurrentWorldMap { map, error in
                    if let error {
                        completion(.failure(error))
                    } else if let map {
                        completion(.success(map))
                    }
                }
            }
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
        ) -> Bool {
            true
        }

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

            Task { @MainActor [weak self] in
                guard let self, let arView = self.arView else { return }
                await self.placeObject(pending, at: result.worldTransform, in: arView)
            }
        }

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

            entity.name = "\(item.id)::\(uuid.uuidString)"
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
            let loaded = try await ModelEntity(named: name, in: .main)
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
            let key = "\(id)-\(viewModel.selectedMaterial.rawValue)-\(viewModel.selectedColorHex)"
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

        nonisolated func session(_ session: ARSession, didUpdate frame: ARFrame) {
            let ambient = frame.lightEstimate?.ambientIntensity ?? 1000
            let tracking = frame.camera.trackingState
            Task { @MainActor [weak self] in
                guard let self else { return }
                let isLow = ambient < 250
                self.viewModel.showLowLightWarning = isLow
                self.viewModel.updateTrackingState(tracking)
                if let e = self.lowLightFillAnchor.children.first,
                   var light = e.components[PointLightComponent.self] {
                    light.intensity = isLow ? 650 : 0
                    e.components.set(light)
                }
            }
        }
    }
}
