import Foundation
import simd
import RoomPlan
import ARKit

enum LiDARCapabilityPolicy: Sendable {
    static var supportsRoomPlan: Bool {
        RoomCaptureSession.isSupported
    }

    static var supportsMeshOcclusion: Bool {
        ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
    }
}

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

        let nearest90 = (normalizedDeg / 90).rounded() * 90
        if abs(normalizedDeg - nearest90) <= 3.5 {
            return (nearest90 * .pi / 180, Int(nearest90) % 360)
        }

        let nearest15 = (normalizedDeg / 15).rounded() * 15
        if abs(normalizedDeg - nearest15) <= 2.2 {
            return (nearest15 * .pi / 180, Int(nearest15) % 360)
        }

        return (yawRadians, nil)
    }
}
