import SwiftUI
import SwiftData

@main
struct RuangARApp: App {
    init() {
        TelemetryMonitor.shared.startObserving()
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        .modelContainer(for: RoomProjectRecord.self)
    }
}
