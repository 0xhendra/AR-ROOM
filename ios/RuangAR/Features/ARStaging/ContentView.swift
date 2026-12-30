import SwiftUI
import SwiftData
import UIKit

struct ContentView: View {
    @Environment(\.modelContext) private var modelContext
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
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
                        Label("Scale Override Aktif — pinch mengubah ukuran 1:1", systemImage: "arrow.up.left.and.arrow.down.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.orange)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(.ultraThinMaterial, in: Capsule())
                    }

                    Spacer()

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

    private var topStatusPill: some View {
        HStack(spacing: 4) {
            VStack(alignment: .leading, spacing: 1) {
                Text("RuangAR")
                    .font(.subheadline.weight(.semibold))
                Text(viewModel.trackingLabel)
                    .font(.caption2)
                    .foregroundStyle(viewModel.isTrackingHealthy ? Color.secondary : Color.orange)
            }
            .padding(.leading, 4)

            Spacer()

            Button {
                TelemetryMonitor.shared.markScanStarted()
                isShowingScanner = true
            } label: {
                Image(systemName: "viewfinder")
                    .frame(minWidth: 44, minHeight: 44)
            }
            .accessibilityLabel("Pindai ruangan")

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
        .padding(.horizontal, 10)
        .background(.thinMaterial, in: Capsule())
        .overlay(Capsule().stroke(.white.opacity(0.34), lineWidth: 0.5))
    }

    private var contextualInspector: some View {
        HStack(spacing: 8) {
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

            Button("Simpan") {
                viewModel.saveProject(in: modelContext)
            }
            .font(.caption.weight(.semibold))
            .foregroundStyle(Color.accentColor)
        }
        .padding(10)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(.white.opacity(0.32), lineWidth: 0.5))
    }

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
                    ForEach(viewModel.currentSwatches, id: \.hex) { swatch in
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
                VStack(spacing: 8) {
                    Toggle("Tampilkan Smart Ruler", isOn: $viewModel.showSmartRuler)
                    Toggle("Snap Grid 10 cm", isOn: $viewModel.isSnapToGridEnabled)
                }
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
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(150))
            viewModel.onRequestSnapshot? { image in
                if let image { UIImageWriteToSavedPhotosAlbum(image, nil, nil, nil) }
                withAnimation(reduceMotion ? nil : .easeIn(duration: 0.16)) { isCleanCaptureMode = false }
            }
        }
    }
}
