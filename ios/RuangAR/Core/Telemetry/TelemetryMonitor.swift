import Foundation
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
            logger.info("MetricKit payload diterima: \(payload.timeStampBegin.formatted(), privacy: .public)")
        }
    }

    func didReceive(_ payloads: [MXDiagnosticPayload]) {
        for payload in payloads {
            logger.error("Diagnostic payload diterima: \(payload.crashDiagnostics?.count ?? 0) crash")
        }
    }
}
