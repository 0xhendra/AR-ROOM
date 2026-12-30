import SwiftUI
@preconcurrency import RoomPlan
import simd

struct RoomScannerView: View {
    let onComplete: @MainActor @Sendable (RoomSpec) -> Void
    @Environment(\.dismiss) private var dismiss

    @State private var manualWidth: Double = 4.8
    @State private var manualDepth: Double = 4.0
    @State private var manualHeight: Double = 2.75

    var body: some View {
        NavigationStack {
            Group {
                if LiDARCapabilityPolicy.supportsRoomPlan {
                    RoomCaptureRepresentable(onRoomCaptured: onComplete)
                        .ignoresSafeArea(edges: .bottom)
                } else {
                    nonLiDARFallbackView
                }
            }
            .navigationTitle("Pindai Ruangan")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Tutup") { dismiss() }
                }
            }
        }
    }

    private var nonLiDARFallbackView: some View {
        Form {
            Section {
                Text("Perangkat ini tidak memiliki sensor LiDAR. Masukkan dimensi ruangan secara manual agar Smart Ruler tetap akurat.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Section("Dimensi Ruangan (meter)") {
                Stepper(String(format: "Lebar: %.1f m", manualWidth), value: $manualWidth, in: 2...15, step: 0.1)
                Stepper(String(format: "Panjang: %.1f m", manualDepth), value: $manualDepth, in: 2...15, step: 0.1)
                Stepper(String(format: "Tinggi: %.2f m", manualHeight), value: $manualHeight, in: 2.2...5.0, step: 0.05)
            }
            Section {
                Button("Gunakan Dimensi Ini") {
                    onComplete(RoomSpec(widthM: Float(manualWidth), depthM: Float(manualDepth), heightM: Float(manualHeight)))
                }
                .frame(maxWidth: .infinity, alignment: .center)
                .fontWeight(.semibold)
            }
        }
    }
}

private struct RoomCaptureRepresentable: UIViewRepresentable {
    let onRoomCaptured: @MainActor @Sendable (RoomSpec) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onRoomCaptured: onRoomCaptured) }

    func makeUIView(context: Context) -> RoomCaptureView {
        let captureView = RoomCaptureView(frame: .zero)
        captureView.captureSession.delegate = context.coordinator
        captureView.captureSession.run(configuration: RoomCaptureSession.Configuration())
        return captureView
    }

    func updateUIView(_ uiView: RoomCaptureView, context: Context) {}

    final class Coordinator: NSObject, RoomCaptureSessionDelegate, @unchecked Sendable {
        let onRoomCaptured: @MainActor @Sendable (RoomSpec) -> Void
        init(onRoomCaptured: @escaping @MainActor @Sendable (RoomSpec) -> Void) {
            self.onRoomCaptured = onRoomCaptured
        }

        nonisolated func captureSession(_ session: RoomCaptureSession, didEndWith data: CapturedRoomData, error: Error?) {
            let callback = self.onRoomCaptured
            Task {
                guard let room = try? await RoomBuilder(options: [.beautifyObjects]).capturedRoom(from: data) else {
                    return
                }
                var minX: Float = .greatestFiniteMagnitude
                var maxX: Float = -.greatestFiniteMagnitude
                var minZ: Float = .greatestFiniteMagnitude
                var maxZ: Float = -.greatestFiniteMagnitude
                var maxH: Float = 2.75

                for wall in room.walls {
                    let pos = wall.transform.columns.3
                    minX = min(minX, pos.x)
                    maxX = max(maxX, pos.x)
                    minZ = min(minZ, pos.z)
                    maxZ = max(maxZ, pos.z)
                    maxH = max(maxH, wall.dimensions.y)
                }

                let spec = RoomSpec(
                    widthM: max(2.0, maxX - minX),
                    depthM: max(2.0, maxZ - minZ),
                    heightM: maxH
                )
                await MainActor.run {
                    callback(spec)
                }
            }
        }
    }
}
