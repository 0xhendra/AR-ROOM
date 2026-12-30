import Foundation
import OSLog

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
            logger.notice("Evicting \(oldest.assetID, privacy: .public) untuk menjaga anggaran memori")
        }
        return evictedIDs
    }

    func purgeAll() {
        entries.removeAll()
        logger.warning("Cache aset dikosongkan akibat peringatan memori")
    }
}
