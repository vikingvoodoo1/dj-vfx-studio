import Cocoa
import SwiftUI
import Network
import WebKit

// MARK: - Data Models & Shared Configuration (~/.dj-vfx-launcher.json)

struct LaunchMode: Identifiable {
    let id: String
    let number: String
    let title: String
    let shortTitle: String
    let subtitle: String
    let badge: String
    let accentHex: String
    let needsVite: Bool
    let needsBridge: Bool
    let isElectron: Bool
    let urlQuery: String?
}

let ALL_MODES: [LaunchMode] = [
    LaunchMode(
        id: "studio",
        number: "1",
        title: "Full Studio Mode",
        shortTitle: "1. Full Studio Mode",
        subtitle: "Starts Vite 3D WebGL (:5173) + Universal Hardware Bridge (:8080) & opens Main Studio UI",
        badge: "FULL STUDIO RIG",
        accentHex: "#00F2FE",
        needsVite: true,
        needsBridge: true,
        isElectron: false,
        urlQuery: ""
    ),
    LaunchMode(
        id: "stage",
        number: "2",
        title: "Clean Stage / Projector Mode",
        shortTitle: "2. Clean Stage / Projector Mode",
        subtitle: "Zero-HUD, cursor-hidden 3D visual feed (?mode=stage&clean=true) for external screens & projectors",
        badge: "CLEAN STAGE OUTPUT",
        accentHex: "#A855F7",
        needsVite: true,
        needsBridge: true,
        isElectron: false,
        urlQuery: "?mode=stage&clean=true"
    ),
    LaunchMode(
        id: "dual-rig",
        number: "3",
        title: "Detached Controller + Stage Rig",
        shortTitle: "3. Detached Controller + Stage Rig",
        subtitle: "Dual-window live performance setup: Master Control Console (?mode=controller) + Clean Stage Output",
        badge: "DUAL-WINDOW LIVE RIG",
        accentHex: "#FF007F",
        needsVite: true,
        needsBridge: true,
        isElectron: false,
        urlQuery: "?mode=controller"
    ),
    LaunchMode(
        id: "obs",
        number: "4A",
        title: "OBS Stream Mode (Clean Feed)",
        shortTitle: "4a. OBS Stream Mode (?mode=obs)",
        subtitle: "Zero-FOUC broadcast stream output (?mode=obs) + auto-copies OBS Browser Source URL to clipboard",
        badge: "BROADCAST STREAM",
        accentHex: "#22C55E",
        needsVite: true,
        needsBridge: true,
        isElectron: false,
        urlQuery: "?mode=obs"
    ),
    LaunchMode(
        id: "obs-overlay",
        number: "4B",
        title: "OBS Transparent Alpha Overlay",
        shortTitle: "4b. OBS Transparent Overlay (?overlay=true)",
        subtitle: "Transparent alpha-channel background (?mode=obs&overlay=true) for live DJ camera compositing",
        badge: "ALPHA OVERLAY",
        accentHex: "#10B981",
        needsVite: true,
        needsBridge: true,
        isElectron: false,
        urlQuery: "?mode=obs&overlay=true"
    ),
    LaunchMode(
        id: "electron",
        number: "5",
        title: "Native Electron Desktop App Mode",
        shortTitle: "5. Native Electron Desktop App",
        subtitle: "Launches GPU-accelerated native Electron app with background Hardware Bridge & 2nd-screen Projector",
        badge: "NATIVE GPU APP",
        accentHex: "#3B82F6",
        needsVite: true,
        needsBridge: true,
        isElectron: true,
        urlQuery: ""
    ),
    LaunchMode(
        id: "bridge-only",
        number: "6A",
        title: "Service Only: Hardware Bridge (:8080)",
        shortTitle: "6a. Hardware Bridge Only (:8080)",
        subtitle: "Headless telemetry daemon only (StageLinQ, Pioneer Pro DJ Link, Traktor, Philips Hue, OBS, BUTT)",
        badge: "HEADLESS BRIDGE",
        accentHex: "#F59E0B",
        needsVite: false,
        needsBridge: true,
        isElectron: false,
        urlQuery: nil
    ),
    LaunchMode(
        id: "vite-only",
        number: "6B",
        title: "Service Only: Visualizer Only (:5173)",
        shortTitle: "6b. Visualizer Only (No Bridge)",
        subtitle: "Standalone 3D WebGL visualizer without Hardware Bridge (Pure Microphone / Line-In audio reactive mode)",
        badge: "STANDALONE WEBGL",
        accentHex: "#EAB308",
        needsVite: true,
        needsBridge: false,
        isElectron: false,
        urlQuery: ""
    )
]

struct LauncherConfig: Codable {
    var defaultMode: String = "studio"
    var showInMenuBar: Bool = true
    var keepInMenuBarOnClose: Bool = true
    var autoLaunchDefaultOnOpen: Bool = false
    var projectPath: String = "/Users/jarikuhanen/agy/dj-vfx-studio"
    var updatedAt: String? = nil
}

// MARK: - Main Controller & Process Manager

@MainActor
final class VFXLauncherController: ObservableObject {
    static let shared = VFXLauncherController()

    @Published var config: LauncherConfig = LauncherConfig()
    @Published var viteOnline: Bool = false
    @Published var bridgeOnline: Bool = false
    @Published var activeModeId: String = "studio"
    @Published var isLaunching: Bool = false
    @Published var statusBanner: String = "Ready — Select a startup mode or launch your Default Mode."
    @Published var logLines: [String] = []
    @Published var showLogs: Bool = false

    private var viteProcess: Process?
    private var bridgeProcess: Process?
    private var electronProcess: Process?
    private var pollTimer: Timer?

    var onMenuBarPreferenceChanged: (() -> Void)?

    private var configFileURL: URL {
        FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".dj-vfx-launcher.json")
    }

    init() {
        loadConfig()
        detectProjectDirectory()
        startPortPolling()
    }

    func detectProjectDirectory() {
        let fm = FileManager.default
        if fm.fileExists(atPath: config.projectPath + "/package.json") {
            return
        }
        // Check relative to .app bundle location
        let bundleParent = Bundle.main.bundleURL.deletingLastPathComponent().path
        if fm.fileExists(atPath: bundleParent + "/package.json") {
            config.projectPath = bundleParent
            saveConfig()
            return
        }
        let fallback = "/Users/jarikuhanen/agy/dj-vfx-studio"
        if fm.fileExists(atPath: fallback + "/package.json") {
            config.projectPath = fallback
            saveConfig()
        }
    }

    func loadConfig() {
        let url = configFileURL
        guard FileManager.default.fileExists(atPath: url.path) else {
            saveConfig()
            return
        }
        do {
            let data = try Data(contentsOf: url)
            var decoded = try JSONDecoder().decode(LauncherConfig.self, from: data)
            if !ALL_MODES.contains(where: { $0.id == decoded.defaultMode }) {
                decoded.defaultMode = "studio"
            }
            self.config = decoded
        } catch {
            appendLog("[Config] Using default configuration (Mode 1: Full Studio Mode).")
            saveConfig()
        }
    }

    func saveConfig() {
        config.updatedAt = ISO8601DateFormatter().string(from: Date())
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            let data = try encoder.encode(config)
            try data.write(to: configFileURL, options: .atomic)
        } catch {
            appendLog("[Config] Failed to save config: \(error.localizedDescription)")
        }
    }

    func mode(for id: String) -> LaunchMode {
        ALL_MODES.first(where: { $0.id == id }) ?? ALL_MODES[0]
    }

    var defaultModeObj: LaunchMode {
        mode(for: config.defaultMode)
    }

    func setDefaultMode(_ id: String) {
        guard ALL_MODES.contains(where: { $0.id == id }) else { return }
        config.defaultMode = id
        saveConfig()
        let m = mode(for: id)
        statusBanner = "★ Default startup mode set to: \(m.shortTitle)"
        appendLog("[Config] Default mode updated to \(m.shortTitle)")
        onMenuBarPreferenceChanged?()
    }

    func setShowInMenuBar(_ enabled: Bool) {
        config.showInMenuBar = enabled
        saveConfig()
        statusBanner = enabled
            ? "Added DJ VFX Launcher icon to macOS Menu Bar."
            : "Removed DJ VFX Launcher icon from macOS Menu Bar."
        onMenuBarPreferenceChanged?()
    }

    func toggleAutoLaunch(_ enabled: Bool) {
        config.autoLaunchDefaultOnOpen = enabled
        saveConfig()
        onMenuBarPreferenceChanged?()
    }

    func appendLog(_ line: String) {
        let timestamp = DateFormatter.localizedString(from: Date(), dateStyle: .none, timeStyle: .medium)
        let formatted = "[\(timestamp)] \(line)"
        logLines.append(formatted)
        if logLines.count > 250 {
            logLines.removeFirst(logLines.count - 250)
        }
    }

    // MARK: - Port Probing (:5173 Vite & :8080 Bridge)

    func startPortPolling() {
        checkPorts()
        pollTimer = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.checkPorts()
            }
        }
    }

    func checkPorts() {
        let projectDir = config.projectPath
        Task.detached {
            let vOnline = Self.isPortOpen(port: 5173)
            let bOnline = Self.isPortOpen(port: 8080)
            await MainActor.run {
                let changed = (self.viteOnline != vOnline) || (self.bridgeOnline != bOnline)
                self.viteOnline = vOnline
                self.bridgeOnline = bOnline
                if changed {
                    self.onMenuBarPreferenceChanged?()
                }
            }
            _ = projectDir
        }
    }

    nonisolated static func isPortOpen(port: UInt16) -> Bool {
        var addr = sockaddr_in()
        addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = port.bigEndian
        addr.sin_addr.s_addr = inet_addr("127.0.0.1")

        let sock = socket(AF_INET, SOCK_STREAM, 0)
        guard sock >= 0 else { return false }
        defer { close(sock) }

        let flags = fcntl(sock, F_GETFL, 0)
        _ = fcntl(sock, F_SETFL, flags | O_NONBLOCK)

        let res = withUnsafePointer(to: &addr) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                connect(sock, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        if res == 0 { return true }
        if errno != EINPROGRESS { return false }

        var fdset = fd_set()
        // Zero and set bit for sock
        _ = withUnsafeMutableBytes(of: &fdset) { ptr in
            ptr.initializeMemory(as: UInt8.self, repeating: 0)
        }
        let intOffset = Int(sock) / 32
        let bitOffset = Int(sock) % 32
        withUnsafeMutablePointer(to: &fdset.fds_bits) { bitsPtr in
            let raw = UnsafeMutableRawPointer(bitsPtr).assumingMemoryBound(to: Int32.self)
            raw[intOffset] |= Int32(1 << bitOffset)
        }

        var tv = timeval(tv_sec: 0, tv_usec: 120_000) // 120ms timeout
        let sel = select(sock + 1, nil, &fdset, nil, &tv)
        if sel > 0 {
            var soError: Int32 = 0
            var len = socklen_t(MemoryLayout<Int32>.size)
            getsockopt(sock, SOL_SOCKET, SO_ERROR, &soError, &len)
            return soError == 0
        }
        return false
    }

    // MARK: - Process Spawning & Mode Launching

    private func buildEnvironment() -> [String: String] {
        var env = ProcessInfo.processInfo.environment
        let extraPaths = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
        if let existing = env["PATH"], !existing.isEmpty {
            env["PATH"] = "\(extraPaths):\(existing)"
        } else {
            env["PATH"] = extraPaths
        }
        return env
    }

    private func findNodeBinary() -> String {
        let candidates = [
            "/opt/homebrew/bin/node",
            "/usr/local/bin/node",
            "/usr/bin/node"
        ]
        for path in candidates where FileManager.default.isExecutableFile(atPath: path) {
            return path
        }
        return "/usr/bin/env"
    }

    func ensureBridgeStarted() {
        if Self.isPortOpen(port: 8080) {
            bridgeOnline = true
            appendLog("[Bridge] Hardware Bridge already active on :8080")
            triggerBridgeDeckScan()
            return
        }
        let nodePath = findNodeBinary()
        let proc = Process()
        proc.currentDirectoryURL = URL(fileURLWithPath: config.projectPath)
        proc.environment = buildEnvironment()
        if nodePath.hasSuffix("env") {
            proc.executableURL = URL(fileURLWithPath: "/usr/bin/env")
            proc.arguments = ["node", "server/stagelinq-bridge.js"]
        } else {
            proc.executableURL = URL(fileURLWithPath: nodePath)
            proc.arguments = ["server/stagelinq-bridge.js"]
        }

        let pipe = Pipe()
        proc.standardOutput = pipe
        proc.standardError = pipe
        pipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            if data.isEmpty {
                handle.readabilityHandler = nil
                return
            }
            guard let str = String(data: data, encoding: .utf8) else { return }
            let lines = str.split(separator: "\n").map(String.init)
            Task { @MainActor in
                for l in lines {
                    self?.appendLog("[Bridge] \(l)")
                }
            }
        }
        proc.terminationHandler = { [weak self] terminated in
            pipe.fileHandleForReading.readabilityHandler = nil
            Task { @MainActor in
                self?.appendLog("[Bridge] Process exited with status \(terminated.terminationStatus)")
                if self?.bridgeProcess === terminated {
                    self?.bridgeProcess = nil
                }
                self?.checkPorts()
            }
        }

        do {
            try proc.run()
            self.bridgeProcess = proc
            appendLog("[Bridge] Started Universal Hardware Bridge (PID \(proc.processIdentifier))")
        } catch {
            appendLog("[Bridge Error] Failed to start: \(error.localizedDescription)")
        }
    }

    func ensureViteStarted() {
        if Self.isPortOpen(port: 5173) {
            viteOnline = true
            appendLog("[Vite] Visualizer server already active on :5173")
            return
        }
        let viteBin = config.projectPath + "/node_modules/.bin/vite"
        let proc = Process()
        proc.currentDirectoryURL = URL(fileURLWithPath: config.projectPath)
        proc.environment = buildEnvironment()
        proc.executableURL = URL(fileURLWithPath: viteBin)
        proc.arguments = ["--port", "5173"]

        let pipe = Pipe()
        proc.standardOutput = pipe
        proc.standardError = pipe
        pipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            if data.isEmpty {
                handle.readabilityHandler = nil
                return
            }
            guard let str = String(data: data, encoding: .utf8) else { return }
            let lines = str.split(separator: "\n").map(String.init)
            Task { @MainActor in
                for l in lines {
                    self?.appendLog("[Vite] \(l)")
                }
            }
        }
        proc.terminationHandler = { [weak self] terminated in
            pipe.fileHandleForReading.readabilityHandler = nil
            Task { @MainActor in
                self?.appendLog("[Vite] Process exited with status \(terminated.terminationStatus)")
                if self?.viteProcess === terminated {
                    self?.viteProcess = nil
                }
                self?.checkPorts()
            }
        }

        do {
            try proc.run()
            self.viteProcess = proc
            appendLog("[Vite] Started Vite 3D WebGL Server on :5173 (PID \(proc.processIdentifier))")
        } catch {
            appendLog("[Vite Error] Failed to start: \(error.localizedDescription)")
        }
    }

    private func findPackagedStudioApp() -> String? {
        let fm = FileManager.default
        let bundleParent = Bundle.main.bundleURL.deletingLastPathComponent().path
        let candidates = [
            bundleParent + "/DJ VFX Studio.app/Contents/MacOS/DJ VFX Studio",
            "/Applications/DJ VFX Studio.app/Contents/MacOS/DJ VFX Studio",
            config.projectPath + "/release/mac-arm64/DJ VFX Studio.app/Contents/MacOS/DJ VFX Studio",
            config.projectPath + "/release/mac/DJ VFX Studio.app/Contents/MacOS/DJ VFX Studio"
        ]
        for path in candidates where fm.isExecutableFile(atPath: path) {
            return path
        }
        return nil
    }

    private var hasSourceCheckout: Bool {
        FileManager.default.fileExists(atPath: config.projectPath + "/node_modules/.bin/vite")
    }

    func launchMode(_ modeId: String) {
        let target = mode(for: modeId)
        activeModeId = target.id
        isLaunching = true
        statusBanner = "🚀 Launching \(target.shortTitle)..."
        appendLog("Launching mode: \(target.shortTitle)")

        // If running from a downloaded release without node_modules, delegate to packaged DJ VFX Studio.app
        if !hasSourceCheckout, let studioBin = findPackagedStudioApp() {
            let proc = Process()
            proc.executableURL = URL(fileURLWithPath: studioBin)
            proc.arguments = ["--mode=\(target.id)"]
            try? proc.run()
            self.electronProcess = proc
            isLaunching = false
            statusBanner = "✅ Launched packaged DJ VFX Studio in \(target.shortTitle)"
            appendLog("[Packaged] Started \(studioBin) --mode=\(target.id)")
            return
        }

        // 1. Start or stop services as required by mode
        if target.needsBridge {
            ensureBridgeStarted()
        } else {
            stopBridgeOnly()
        }

        if target.needsVite {
            ensureViteStarted()
        } else {
            stopViteOnly()
        }

        // 2. Wait for required services (:5173 Vite and :8080 Bridge) before opening display
        Task {
            for _ in 0..<30 {
                let vReady = !target.needsVite || Self.isPortOpen(port: 5173)
                let bReady = !target.needsBridge || Self.isPortOpen(port: 8080)
                if vReady && bReady { break }
                try? await Task.sleep(nanoseconds: 200_000_000)
            }
            await MainActor.run {
                self.checkPorts()
                if target.needsBridge {
                    self.triggerBridgeDeckScan()
                }
                self.openDisplayForMode(target)
                self.isLaunching = false
                self.onMenuBarPreferenceChanged?()
            }
        }
    }

    func triggerBridgeDeckScan() {
        guard let url = URL(string: "http://127.0.0.1:8080/api/bridge/scan") else { return }
        appendLog("[Scanner] Scanning network and ARP cache for Denon/Pioneer hardware...")
        statusBanner = "🔍 Scanning network for DJ decks..."
        Task {
            // Wait up to 5s for bridge (:8080) to come online if it was just started
            for _ in 0..<25 {
                if Self.isPortOpen(port: 8080) { break }
                try? await Task.sleep(nanoseconds: 200_000_000)
            }
            do {
                var req = URLRequest(url: url)
                req.timeoutInterval = 4.0
                let (data, resp) = try await URLSession.shared.data(for: req)
                if let httpResp = resp as? HTTPURLResponse, httpResp.statusCode == 200 {
                    if let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                        let found = (json["foundHardware"] as? Bool) ?? (json["hardwareConnected"] as? Bool) ?? false
                        await MainActor.run {
                            self.checkPorts()
                            if found {
                                let devices = (json["devices"] as? [[String: Any]]) ?? []
                                let names = devices.compactMap { ($0["name"] as? String) ?? ($0["ip"] as? String) }.joined(separator: ", ")
                                self.statusBanner = "✅ Decks Found: \(names.isEmpty ? "Denon/Pioneer" : names)"
                                self.appendLog("[Scanner] ✅ Found DJ Hardware: \(names)")
                            } else {
                                self.statusBanner = "⚠️ No hardware detected. Check Wi-Fi/Ethernet link."
                                self.appendLog("[Scanner] ⚠️ Scan completed: no hardware responded on port 50010.")
                            }
                        }
                    }
                }
            } catch {
                await MainActor.run {
                    self.checkPorts()
                    self.appendLog("[Scanner Error] Scan request failed: \(error.localizedDescription)")
                    self.statusBanner = "⚠️ Scanner error: bridge offline (:8080)"
                }
            }
        }
    }

    private func openDisplayForMode(_ target: LaunchMode) {
        if target.isElectron {
            let electronBin = config.projectPath + "/node_modules/.bin/electron"
            let proc = Process()
            proc.currentDirectoryURL = URL(fileURLWithPath: config.projectPath)
            proc.environment = buildEnvironment()
            proc.executableURL = URL(fileURLWithPath: electronBin)
            proc.arguments = ["electron/main.cjs", "--dev", "--mode=electron"]
            do {
                try proc.run()
                self.electronProcess = proc
                statusBanner = "🖥️ Launched Native Electron Desktop App + Stage Projector"
                appendLog("[Electron] Started Native Electron App (PID \(proc.processIdentifier))")
            } catch {
                statusBanner = "⚠️ Failed to launch Electron binary: \(error.localizedDescription)"
            }
            return
        }

        guard let query = target.urlQuery else {
            // Headless service-only mode (e.g. bridge-only)
            statusBanner = "🔌 Hardware Bridge (:8080) is running in headless daemon mode."
            return
        }

        if target.id == "dual-rig" {
            if let u1 = URL(string: "http://localhost:5173/?mode=controller"),
               let u2 = URL(string: "http://localhost:5173/?mode=stage&clean=true") {
                NSWorkspace.shared.open(u1)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                    NSWorkspace.shared.open(u2)
                }
                statusBanner = "🎚️ Opened Detached Master Controller + Clean Stage Rig"
            }
            return
        }

        let fullUrlString = "http://localhost:5173/\(query)"
        if target.id == "obs" || target.id == "obs-overlay" {
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(fullUrlString, forType: .string)
            appendLog("[OBS] Copied Browser Source URL to clipboard: \(fullUrlString)")
        }

        if let url = URL(string: fullUrlString) {
            NSWorkspace.shared.open(url)
            if target.id == "obs" || target.id == "obs-overlay" {
                statusBanner = "📡 Opened \(target.title) & copied URL to clipboard!"
            } else {
                statusBanner = "✅ Active: \(target.shortTitle) (\(fullUrlString))"
            }
        }
    }

    func stopViteOnly() {
        if let proc = viteProcess, proc.isRunning {
            proc.terminate()
        }
        viteProcess = nil
        killPort(5173)
    }

    func stopBridgeOnly() {
        if let proc = bridgeProcess, proc.isRunning {
            proc.terminate()
        }
        bridgeProcess = nil
        killPort(8080)
    }

    func stopAllServices() {
        appendLog("Stopping all DJ VFX Studio services...")
        stopViteOnly()
        stopBridgeOnly()
        if let eProc = electronProcess, eProc.isRunning {
            eProc.terminate()
        }
        electronProcess = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            self.checkPorts()
            self.statusBanner = "⏹️ All VFX services (:5173 & :8080) stopped."
        }
    }

    private func killPort(_ port: Int) {
        let task = Process()
        task.executableURL = URL(fileURLWithPath: "/bin/sh")
        task.arguments = ["-c", "lsof -ti tcp:\(port) | xargs kill -15 2>/dev/null || true"]
        try? task.run()
    }
}

// MARK: - SwiftUI Views

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&int)
        let r = Double((int >> 16) & 0xFF) / 255.0
        let g = Double((int >> 8) & 0xFF) / 255.0
        let b = Double(int & 0xFF) / 255.0
        self.init(red: r, green: g, blue: b)
    }
}

struct FlightDeckWebView: NSViewRepresentable {
    let url: URL

    func makeNSView(context: Context) -> WKWebView {
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        let config = WKWebViewConfiguration()
        config.defaultWebpagePreferences = prefs
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.setValue(false, forKey: "drawsBackground")
        let request = URLRequest(url: url)
        webView.load(request)
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        if nsView.url != url && nsView.url?.absoluteString != url.absoluteString {
            nsView.load(URLRequest(url: url))
        }
    }
}

// MARK: - Time.is Atomic Clock Service (SNTP Synchronized + Handover & Set Timer)

@MainActor
final class TimeIsClockService: ObservableObject {
    static let shared = TimeIsClockService()

    @Published var clockTimeString: String = "--:--:-- GMT"
    @Published var dateString: String = "INITIALIZING TIME.IS ATOMIC CLOCK"
    @Published var syncStatusText: String = "SYNCING ATOMIC TIME..."
    @Published var isAtomicSynced: Bool = false
    @Published var toNextHourString: String = "--:--"
    @Published var isLastFiveMinutes: Bool = false
    @Published var isLastMinute: Bool = false
    @Published var pulseOn: Bool = true

    @Published var setTimerString: String = "00:00:00"
    @Published var isSetTimerRunning: Bool = false

    private var clockOffsetSeconds: TimeInterval = 0.0
    private var tickTimer: Timer?
    private var resyncTimer: Timer?

    private var setTimerAccumulated: TimeInterval = 0.0
    private var setTimerStartedAt: Date?

    private let timeFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "HH:mm:ss"
        return f
    }()

    private let dateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "EEEE, d MMMM yyyy"
        f.locale = Locale(identifier: "en_GB")
        return f
    }()

    init() {
        updateTick()
        syncAtomicTime()
        tickTimer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.updateTick()
            }
        }
        resyncTimer = Timer.scheduledTimer(withTimeInterval: 600.0, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.syncAtomicTime()
            }
        }
    }

    func toggleSetTimer() {
        if isSetTimerRunning {
            if let started = setTimerStartedAt {
                setTimerAccumulated += Date().timeIntervalSince(started)
            }
            setTimerStartedAt = nil
            isSetTimerRunning = false
        } else {
            setTimerStartedAt = Date()
            isSetTimerRunning = true
        }
        updateTick()
    }

    func resetSetTimer() {
        setTimerAccumulated = 0.0
        setTimerStartedAt = isSetTimerRunning ? Date() : nil
        updateTick()
    }

    func syncAtomicTime() {
        syncStatusText = "SYNCING ATOMIC TIME..."
        Task.detached {
            let hosts = ["time.apple.com", "time.cloudflare.com", "pool.ntp.org"]
            var measuredOffset: Double? = nil
            for host in hosts {
                if let off = Self.querySNTPOffset(host: host) {
                    measuredOffset = off
                    break
                }
            }
            let finalOffset = measuredOffset
            await MainActor.run {
                if let off = finalOffset {
                    self.clockOffsetSeconds = off
                    self.isAtomicSynced = true
                    let sign = off >= 0 ? "+" : "-"
                    let absStr = String(format: "%.3f", abs(off))
                    self.syncStatusText = "EXACT TIME • OFFSET \(sign)\(absStr)s"
                } else {
                    self.isAtomicSynced = false
                    self.syncStatusText = "SYSTEM CLOCK SYNC (OFFLINE)"
                }
                self.updateTick()
            }
        }
    }

    private func updateTick() {
        let now = Date().addingTimeInterval(clockOffsetSeconds)
        let tz = TimeZone.current
        let tzAbbr = tz.abbreviation(for: now) ?? "GMT"
        let secOffset = tz.secondsFromGMT(for: now)
        let offsetHrs = secOffset / 3600
        let offsetSign = offsetHrs >= 0 ? "+" : ""

        clockTimeString = "\(timeFormatter.string(from: now)) \(tzAbbr)"
        dateString = "\(dateFormatter.string(from: now).uppercased()) • UTC\(offsetSign)\(offsetHrs)"

        let comps = Calendar.current.dateComponents([.minute, .second], from: now)
        let mins = comps.minute ?? 0
        let secs = comps.second ?? 0
        let remainingSec = (3600 - (mins * 60 + secs)) % 3600
        let remMin = remainingSec / 60
        let remSec = remainingSec % 60
        toNextHourString = String(format: "%02d:%02d", remMin, remSec)
        isLastFiveMinutes = (remainingSec > 0 && remainingSec <= 300)
        isLastMinute = (remainingSec > 0 && remainingSec <= 60)
        pulseOn = (secs % 2 == 0)

        var elapsed = setTimerAccumulated
        if isSetTimerRunning, let started = setTimerStartedAt {
            elapsed += Date().timeIntervalSince(started)
        }
        let totalSecs = max(0, Int(elapsed))
        let h = totalSecs / 3600
        let m = (totalSecs % 3600) / 60
        let s = totalSecs % 60
        setTimerString = String(format: "%02d:%02d:%02d", h, m, s)
    }

    /// Standard RFC 4330 SNTP UDP query (port 123) returning clock offset in seconds.
    nonisolated private static func querySNTPOffset(host: String) -> Double? {
        var hints = addrinfo()
        hints.ai_family = AF_INET
        hints.ai_socktype = SOCK_DGRAM
        var infoPtr: UnsafeMutablePointer<addrinfo>?
        guard getaddrinfo(host, "123", &hints, &infoPtr) == 0, let addrInfo = infoPtr else {
            return nil
        }
        defer { freeaddrinfo(addrInfo) }

        let sock = socket(addrInfo.pointee.ai_family, addrInfo.pointee.ai_socktype, addrInfo.pointee.ai_protocol)
        guard sock >= 0 else { return nil }
        defer { close(sock) }

        var tv = timeval(tv_sec: 2, tv_usec: 0)
        setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))
        setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))

        var packet = [UInt8](repeating: 0, count: 48)
        packet[0] = 0x1B // LI=0, VN=3, Mode=3 (client)

        let t1 = Date().timeIntervalSince1970
        let sent = packet.withUnsafeBytes { ptr in
            sendto(sock, ptr.baseAddress, ptr.count, 0, addrInfo.pointee.ai_addr, addrInfo.pointee.ai_addrlen)
        }
        guard sent == 48 else { return nil }

        var response = [UInt8](repeating: 0, count: 48)
        let received = response.withUnsafeMutableBytes { ptr in
            recv(sock, ptr.baseAddress, ptr.count, 0)
        }
        let t4 = Date().timeIntervalSince1970
        guard received >= 48 else { return nil }

        let ntpEpochOffset: Double = 2208988800.0
        func parseNTP(_ offset: Int) -> Double {
            let secs = (UInt32(response[offset]) << 24) |
                       (UInt32(response[offset + 1]) << 16) |
                       (UInt32(response[offset + 2]) << 8) |
                       UInt32(response[offset + 3])
            let frac = (UInt32(response[offset + 4]) << 24) |
                       (UInt32(response[offset + 5]) << 16) |
                       (UInt32(response[offset + 6]) << 8) |
                       UInt32(response[offset + 7])
            return (Double(secs) - ntpEpochOffset) + (Double(frac) / 4294967296.0)
        }

        let t2 = parseNTP(32)
        let t3 = parseNTP(40)
        let offset = ((t2 - t1) + (t3 - t4)) / 2.0
        guard offset.isFinite, abs(offset) < 86400 else { return nil }
        return offset
    }
}

struct TimeIsBannerView: View {
    @ObservedObject var clock = TimeIsClockService.shared

    var body: some View {
        HStack(spacing: 14) {
            // Live Atomic Clock Readout
            HStack(spacing: 10) {
                Circle()
                    .fill(clock.isAtomicSynced ? Color(hex: "#00FFCC") : Color(hex: "#F59E0B"))
                    .frame(width: 9, height: 9)
                    .opacity(clock.pulseOn ? 1.0 : 0.45)
                    .shadow(color: (clock.isAtomicSynced ? Color(hex: "#00FFCC") : Color(hex: "#F59E0B")).opacity(0.85), radius: 5)

                Text(clock.clockTimeString)
                    .font(.system(size: 19, weight: .black, design: .monospaced))
                    .foregroundColor(.white)
                    .shadow(color: Color(hex: "#00FFCC").opacity(0.55), radius: 6)

                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 5) {
                        Text("TIME.IS ATOMIC CLOCK:")
                            .font(.system(size: 9.5, weight: .heavy, design: .monospaced))
                            .foregroundColor(Color(hex: "#00FFCC"))
                        Text(clock.syncStatusText)
                            .font(.system(size: 9.5, weight: .semibold, design: .monospaced))
                            .foregroundColor(Color.white.opacity(0.75))
                    }
                    Text(clock.dateString)
                        .font(.system(size: 9.5, weight: .medium, design: .monospaced))
                        .foregroundColor(Color(hex: "#94A3B8"))
                }
            }

            Spacer()

            // Next Hour Handover Countdown Pill
            HStack(spacing: 5) {
                Text("TO :00")
                    .font(.system(size: 9, weight: .heavy, design: .monospaced))
                    .foregroundColor(clock.isLastMinute ? Color(hex: "#FF4D6D") : (clock.isLastFiveMinutes ? Color(hex: "#F59E0B") : Color(hex: "#94A3B8")))
                Text(clock.toNextHourString)
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundColor(clock.isLastMinute ? Color(hex: "#FF4D6D") : (clock.isLastFiveMinutes ? Color(hex: "#FCD34D") : Color(hex: "#00F2FE")))
            }
            .padding(.horizontal, 9)
            .padding(.vertical, 5)
            .background(Color.black.opacity(0.45))
            .clipShape(RoundedRectangle(cornerRadius: 6))
            .overlay(
                RoundedRectangle(cornerRadius: 6)
                    .stroke(
                        clock.isLastMinute ? Color(hex: "#FF4D6D").opacity(0.7) :
                        (clock.isLastFiveMinutes ? Color(hex: "#F59E0B").opacity(0.6) : Color(hex: "#00F2FE").opacity(0.28)),
                        lineWidth: 1
                    )
            )

            // DJ Set Timer Controls
            HStack(spacing: 6) {
                Text("SET")
                    .font(.system(size: 9, weight: .heavy, design: .monospaced))
                    .foregroundColor(Color(hex: "#94A3B8"))
                Text(clock.setTimerString)
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundColor(clock.isSetTimerRunning ? Color(hex: "#4ADE80") : .white)

                Button(action: { clock.toggleSetTimer() }) {
                    Text(clock.isSetTimerRunning ? "⏸" : "▶")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundColor(.white)
                        .frame(width: 20, height: 18)
                        .background(Color.white.opacity(0.12))
                        .clipShape(RoundedRectangle(cornerRadius: 4))
                }
                .buttonStyle(.plain)
                .help("Start / Pause DJ Set Timer")

                Button(action: { clock.resetSetTimer() }) {
                    Text("⟲")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.white)
                        .frame(width: 20, height: 18)
                        .background(Color.white.opacity(0.12))
                        .clipShape(RoundedRectangle(cornerRadius: 4))
                }
                .buttonStyle(.plain)
                .help("Reset DJ Set Timer")
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Color.black.opacity(0.45))
            .clipShape(RoundedRectangle(cornerRadius: 6))
            .overlay(
                RoundedRectangle(cornerRadius: 6)
                    .stroke(Color.white.opacity(0.12), lineWidth: 1)
            )

            // Re-Sync & Open time.is
            HStack(spacing: 6) {
                Button(action: { clock.syncAtomicTime() }) {
                    Text("🔄")
                        .font(.system(size: 11))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                }
                .buttonStyle(.plain)
                .help("Re-synchronize atomic clock via SNTP")

                Button(action: {
                    if let url = URL(string: "https://time.is") {
                        NSWorkspace.shared.open(url)
                    }
                }) {
                    Text("↗ time.is")
                        .font(.system(size: 10.5, weight: .bold, design: .monospaced))
                        .foregroundColor(Color(hex: "#00FFCC"))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#00FFCC").opacity(0.14))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(Color(hex: "#00FFCC").opacity(0.45), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
                .help("Open https://time.is in browser")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .background(
            LinearGradient(
                colors: [Color(hex: "#00FFCC").opacity(0.10), Color(hex: "#0096FF").opacity(0.10)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .clipShape(RoundedRectangle(cornerRadius: 11))
        .overlay(
            RoundedRectangle(cornerRadius: 11)
                .stroke(Color(hex: "#00FFCC").opacity(0.32), lineWidth: 1)
        )
    }
}

struct LauncherRootView: View {
    @ObservedObject var controller = VFXLauncherController.shared
    @State private var selectedLauncherTab: Int = 0 // 0: Studio Modes, 1: Website & Flight Deck

    private let columns = [
        GridItem(.flexible(), spacing: 14),
        GridItem(.flexible(), spacing: 14)
    ]

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(hex: "#060811"), Color(hex: "#0C1022"), Color(hex: "#070913")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 12) {
                headerBar
                TimeIsBannerView()

                if selectedLauncherTab == 0 {
                    defaultHeroCard
                    telemetryBar

                    ScrollView {
                        LazyVGrid(columns: columns, spacing: 12) {
                            ForEach(ALL_MODES) { mode in
                                modeCard(mode)
                            }
                        }
                        .padding(.vertical, 2)
                    }

                    if controller.showLogs {
                        logDrawer
                    }

                    footerBar
                } else {
                    flightDeckView
                }
            }
            .padding(20)
        }
        .frame(minWidth: 880, minHeight: 730)
    }

    private var headerBar: some View {
        HStack(spacing: 14) {
            ZStack {
                RoundedRectangle(cornerRadius: 12)
                    .fill(
                        LinearGradient(
                            colors: [Color(hex: "#00F2FE"), Color(hex: "#A855F7"), Color(hex: "#FF007F")],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .frame(width: 44, height: 44)
                Text("⚡")
                    .font(.system(size: 22))
            }

            VStack(alignment: .leading, spacing: 2) {
                Text("DJ VFX STUDIO — MAC STARTUP LAUNCHER")
                    .font(.system(size: 18, weight: .heavy, design: .rounded))
                    .foregroundColor(.white)
                Text("Start in any display mode • JkMcLaren Web Flight Deck • Menu Bar integration")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(Color.white.opacity(0.65))
            }

            Spacer()

            // Tab Selector: ⚡ Studio Modes vs 🌐 Website & Flight Deck
            HStack(spacing: 4) {
                Button(action: {
                    selectedLauncherTab = 0
                }) {
                    HStack(spacing: 6) {
                        Text("⚡")
                        Text("Studio Modes")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 0 ? Color(hex: "#00F2FE").opacity(0.2) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 0 ? Color(hex: "#00F2FE") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 0 ? Color(hex: "#00F2FE") : Color.white.opacity(0.65))
                }
                .buttonStyle(.plain)

                Button(action: {
                    selectedLauncherTab = 1
                    if !controller.viteOnline {
                        controller.ensureViteStarted()
                    }
                }) {
                    HStack(spacing: 6) {
                        Text("🌐")
                        Text("Website & Flight Deck")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 1 ? Color(hex: "#00FFCC").opacity(0.2) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 1 ? Color(hex: "#00FFCC") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 1 ? Color(hex: "#00FFCC") : Color.white.opacity(0.65))
                }
                .buttonStyle(.plain)
            }
            .padding(3)
            .background(
                RoundedRectangle(cornerRadius: 10)
                    .fill(Color.black.opacity(0.45))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 10)
                    .stroke(Color.white.opacity(0.12), lineWidth: 1)
            )

            // Add / Remove from macOS Menu Bar Toggle Button
            Button(action: {
                controller.setShowInMenuBar(!controller.config.showInMenuBar)
            }) {
                HStack(spacing: 8) {
                    Circle()
                        .fill(controller.config.showInMenuBar ? Color(hex: "#22C55E") : Color.gray)
                        .frame(width: 8, height: 8)
                    Text(controller.config.showInMenuBar ? "In Menu Bar" : "Add to Menu Bar")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundColor(.white)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(
                    RoundedRectangle(cornerRadius: 99)
                        .fill(controller.config.showInMenuBar ? Color(hex: "#22C55E").opacity(0.18) : Color.white.opacity(0.08))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 99)
                        .stroke(controller.config.showInMenuBar ? Color(hex: "#22C55E") : Color.white.opacity(0.2), lineWidth: 1)
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var flightDeckView: some View {
        VStack(spacing: 10) {
            HStack(spacing: 12) {
                HStack(spacing: 8) {
                    Circle()
                        .fill(controller.viteOnline ? Color(hex: "#00FFCC") : Color(hex: "#F59E0B"))
                        .frame(width: 8, height: 8)
                    Text("JkMcLaren Flight Deck Hub")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(.white)
                    Text("•")
                        .foregroundColor(.gray)
                    Text("http://localhost:5173/flight-deck.html")
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundColor(Color(hex: "#00FFCC").opacity(0.85))
                }

                Spacer()

                if !controller.viteOnline {
                    Button(action: {
                        controller.ensureViteStarted()
                    }) {
                        HStack(spacing: 6) {
                            Text("⚡ Start Web Server (:5173)")
                                .font(.system(size: 11, weight: .bold))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#F59E0B").opacity(0.2))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#F59E0B"), lineWidth: 1))
                        .foregroundColor(Color(hex: "#F59E0B"))
                    }
                    .buttonStyle(.plain)
                }

                Button(action: {
                    if let url = URL(string: "http://localhost:5173/flight-deck.html") {
                        NSWorkspace.shared.open(url)
                    }
                }) {
                    HStack(spacing: 6) {
                        Text("↗ Open in External Browser")
                            .font(.system(size: 11, weight: .bold))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Color.white.opacity(0.08))
                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.2), lineWidth: 1))
                    .foregroundColor(.white)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(RoundedRectangle(cornerRadius: 10).fill(Color(hex: "#101426").opacity(0.7)))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.08), lineWidth: 1))

            FlightDeckWebView(url: URL(string: "http://localhost:5173/flight-deck.html")!)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.12), lineWidth: 1))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var defaultHeroCard: some View {
        let def = controller.defaultModeObj
        return HStack(spacing: 16) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 8) {
                    Text("★ CURRENT DEFAULT STARTUP MODE")
                        .font(.system(size: 10, weight: .heavy))
                        .tracking(0.8)
                        .foregroundColor(Color(hex: "#00F2FE"))
                    Text("•")
                        .foregroundColor(.gray)
                    Toggle(isOn: Binding(
                        get: { controller.config.autoLaunchDefaultOnOpen },
                        set: { controller.toggleAutoLaunch($0) }
                    )) {
                        Text("Auto-launch Default when app opens")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(Color.white.opacity(0.8))
                    }
                    .toggleStyle(.checkbox)
                }

                Text("\(def.shortTitle) — \(def.badge)")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(.white)

                Text(def.subtitle)
                    .font(.system(size: 11.5))
                    .foregroundColor(Color.white.opacity(0.7))
                    .lineLimit(1)
            }

            Spacer()

            Button(action: {
                controller.launchMode(controller.config.defaultMode)
            }) {
                HStack(spacing: 6) {
                    Text("🚀 Launch Default Mode")
                        .font(.system(size: 13, weight: .heavy))
                }
                .foregroundColor(Color(hex: "#040814"))
                .padding(.horizontal, 18)
                .padding(.vertical, 11)
                .background(
                    LinearGradient(
                        colors: [Color(hex: "#00F2FE"), Color(hex: "#38BDF8")],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
            .buttonStyle(.plain)
            .keyboardShortcut(.return, modifiers: [.command])
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: 13)
                .fill(Color(hex: "#13192E"))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 13)
                .stroke(Color(hex: "#00F2FE").opacity(0.45), lineWidth: 1)
        )
    }

    private var telemetryBar: some View {
        HStack(spacing: 16) {
            HStack(spacing: 6) {
                Circle()
                    .fill(controller.viteOnline ? Color(hex: "#22C55E") : Color.gray.opacity(0.5))
                    .frame(width: 8, height: 8)
                Text("Vite Visualizer (:5173):")
                    .foregroundColor(Color.white.opacity(0.65))
                Text(controller.viteOnline ? "ONLINE" : "STOPPED")
                    .fontWeight(.bold)
                    .foregroundColor(controller.viteOnline ? Color(hex: "#4ADE80") : Color.white.opacity(0.5))
            }

            HStack(spacing: 6) {
                Circle()
                    .fill(controller.bridgeOnline ? Color(hex: "#22C55E") : Color.gray.opacity(0.5))
                    .frame(width: 8, height: 8)
                Text("Hardware Bridge (:8080):")
                    .foregroundColor(Color.white.opacity(0.65))
                Text(controller.bridgeOnline ? "ONLINE" : "STOPPED")
                    .fontWeight(.bold)
                    .foregroundColor(controller.bridgeOnline ? Color(hex: "#4ADE80") : Color.white.opacity(0.5))
            }

            Divider()
                .frame(height: 14)

            Text(controller.statusBanner)
                .font(.system(size: 11.5, weight: .medium))
                .foregroundColor(Color(hex: "#00F2FE"))
                .lineLimit(1)

            Spacer()

            Button(action: {
                controller.showLogs.toggle()
            }) {
                Text(controller.showLogs ? "Hide Logs" : "Console Logs (\(controller.logLines.count))")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(.white)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Color.white.opacity(0.08))
                    .clipShape(RoundedRectangle(cornerRadius: 6))
            }
            .buttonStyle(.plain)

            Button(action: {
                if !controller.bridgeOnline {
                    controller.ensureBridgeStarted()
                }
                controller.triggerBridgeDeckScan()
            }) {
                HStack(spacing: 4) {
                    Text("🔍 Scan for Decks")
                        .font(.system(size: 11, weight: .bold))
                }
                .foregroundColor(Color(hex: "#00F2FE"))
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Color(hex: "#00F2FE").opacity(0.18))
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(Color(hex: "#00F2FE").opacity(0.5), lineWidth: 1)
                )
            }
            .buttonStyle(.plain)

            Button(action: {
                controller.stopAllServices()
            }) {
                Text("⏹ Stop All Services")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundColor(Color(hex: "#FCA5A5"))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Color(hex: "#EF4444").opacity(0.18))
                    .clipShape(RoundedRectangle(cornerRadius: 6))
            }
            .buttonStyle(.plain)
        }
        .font(.system(size: 12))
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(Color.black.opacity(0.35))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    private func modeCard(_ mode: LaunchMode) -> some View {
        let isDefault = controller.config.defaultMode == mode.id
        let accent = Color(hex: mode.accentHex)

        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(mode.badge)
                    .font(.system(size: 10, weight: .heavy))
                    .tracking(0.6)
                    .foregroundColor(accent)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(accent.opacity(0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 5))

                Spacer()

                Button(action: {
                    controller.setDefaultMode(mode.id)
                }) {
                    Text(isDefault ? "★ DEFAULT MODE" : "☆ Set as Default")
                        .font(.system(size: 10.5, weight: .bold))
                        .foregroundColor(isDefault ? Color(hex: "#00F2FE") : Color.white.opacity(0.65))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 3.5)
                        .background(isDefault ? Color(hex: "#00F2FE").opacity(0.18) : Color.white.opacity(0.06))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(isDefault ? Color(hex: "#00F2FE") : Color.white.opacity(0.12), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
            }

            VStack(alignment: .leading, spacing: 3) {
                Text(mode.shortTitle)
                    .font(.system(size: 14.5, weight: .bold))
                    .foregroundColor(.white)
                Text(mode.subtitle)
                    .font(.system(size: 11.5))
                    .foregroundColor(Color.white.opacity(0.65))
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Spacer(minLength: 0)

            HStack(spacing: 8) {
                Button(action: {
                    controller.launchMode(mode.id)
                }) {
                    HStack {
                        Spacer()
                        Text("⚡ Launch \(mode.title)")
                            .font(.system(size: 12, weight: .bold))
                        Spacer()
                    }
                    .padding(.vertical, 7)
                    .foregroundColor(.white)
                    .background(accent.opacity(0.28))
                    .clipShape(RoundedRectangle(cornerRadius: 8))
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(accent.opacity(0.65), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(13)
        .background(
            RoundedRectangle(cornerRadius: 12)
                .fill(Color(hex: "#111526").opacity(0.92))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(isDefault ? Color(hex: "#00F2FE") : Color.white.opacity(0.1), lineWidth: isDefault ? 1.5 : 1)
        )
    }

    private var logDrawer: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 3) {
                ForEach(Array(controller.logLines.enumerated()), id: \.offset) { _, line in
                    Text(line)
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundColor(Color(hex: "#A5F3FC"))
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .padding(10)
        }
        .frame(height: 110)
        .background(Color.black.opacity(0.65))
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .overlay(
            RoundedRectangle(cornerRadius: 8)
                .stroke(Color.white.opacity(0.12), lineWidth: 1)
        )
    }

    private var footerBar: some View {
        HStack {
            Toggle(isOn: Binding(
                get: { controller.config.keepInMenuBarOnClose },
                set: { val in
                    controller.config.keepInMenuBarOnClose = val
                    controller.saveConfig()
                }
            )) {
                Text("Keep running in macOS Menu Bar when launcher window is closed")
                    .font(.system(size: 11.5))
                    .foregroundColor(Color.white.opacity(0.65))
            }
            .toggleStyle(.checkbox)

            Spacer()

            Text("Project: \(controller.config.projectPath)")
                .font(.system(size: 11, design: .monospaced))
                .foregroundColor(Color.white.opacity(0.45))
        }
    }
}

// MARK: - AppDelegate & Native macOS Menu Bar (NSStatusItem)

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    var window: NSWindow?
    var statusItem: NSStatusItem?
    let controller = VFXLauncherController.shared

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)

        controller.onMenuBarPreferenceChanged = { [weak self] in
            self?.syncMenuBarAndMenus()
        }

        buildMainMenu()
        syncMenuBarAndMenus()
        openOrFocusMainWindow()

        // Support CLI "--launch-default" or user's auto-launch setting
        let args = ProcessInfo.processInfo.arguments
        if let modeArg = args.first(where: { $0.hasPrefix("--mode=") }) {
            let modeId = String(modeArg.dropFirst("--mode=".count))
            controller.launchMode(modeId)
        } else if args.contains("--launch-default") || controller.config.autoLaunchDefaultOnOpen {
            controller.launchMode(controller.config.defaultMode)
        }
    }

    func openOrFocusMainWindow() {
        NSApp.setActivationPolicy(.regular)
        if let win = window {
            win.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
            return
        }

        let contentView = LauncherRootView(controller: controller)
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 960, height: 775),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        win.center()
        win.title = "DJ VFX Studio — Mac Startup & Mode Launcher"
        win.appearance = NSAppearance(named: .darkAqua)
        win.backgroundColor = NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.08, alpha: 1.0)
        win.contentView = NSHostingView(rootView: contentView)
        win.delegate = self
        win.isReleasedWhenClosed = false
        win.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        self.window = win
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if controller.config.showInMenuBar && controller.config.keepInMenuBarOnClose {
            sender.orderOut(nil)
            return false
        }
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return !(controller.config.showInMenuBar && controller.config.keepInMenuBarOnClose)
    }

    func syncMenuBarAndMenus() {
        if controller.config.showInMenuBar {
            if statusItem == nil {
                statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
            }
            if let button = statusItem?.button {
                let running = controller.viteOnline || controller.bridgeOnline
                button.title = running ? "⚡ VFX ●" : "⚡ VFX"
            }
            statusItem?.menu = buildStatusBarMenu()
        } else {
            if let item = statusItem {
                NSStatusBar.system.removeStatusItem(item)
                statusItem = nil
            }
        }
        buildMainMenu()
    }

    func buildStatusBarMenu() -> NSMenu {
        let menu = NSMenu()
        let def = controller.defaultModeObj

        let statusTitle = "DJ VFX — Vite: \(controller.viteOnline ? "ONLINE" : "OFF") | Bridge: \(controller.bridgeOnline ? "ONLINE" : "OFF")"
        let statusHeader = NSMenuItem(title: statusTitle, action: nil, keyEquivalent: "")
        statusHeader.isEnabled = false
        menu.addItem(statusHeader)
        menu.addItem(NSMenuItem.separator())

        let launchDefItem = NSMenuItem(
            title: "🚀 Launch Default (\(def.shortTitle))",
            action: #selector(handleLaunchDefault),
            keyEquivalent: "\r"
        )
        launchDefItem.target = self
        menu.addItem(launchDefItem)

        let scanDecksItem = NSMenuItem(
            title: "🔍 Scan for Decks (Reconnect Hardware)",
            action: #selector(handleScanDecks),
            keyEquivalent: "s"
        )
        scanDecksItem.target = self
        menu.addItem(scanDecksItem)

        let openWinItem = NSMenuItem(
            title: "🪟 Open VFX Launcher Window...",
            action: #selector(handleOpenLauncherWindow),
            keyEquivalent: "m"
        )
        openWinItem.target = self
        menu.addItem(openWinItem)

        menu.addItem(NSMenuItem.separator())

        // Submenu: Launch in Any Mode
        let launchMenu = NSMenu()
        for mode in ALL_MODES {
            let item = NSMenuItem(
                title: "\(mode.shortTitle)\(controller.config.defaultMode == mode.id ? "  ★ Default" : "")",
                action: #selector(handleLaunchModeFromMenu(_:)),
                keyEquivalent: ""
            )
            item.target = self
            item.representedObject = mode.id
            launchMenu.addItem(item)
        }
        let launchSubItem = NSMenuItem(title: "⚡ Start VFX in Mode", action: nil, keyEquivalent: "")
        launchSubItem.submenu = launchMenu
        menu.addItem(launchSubItem)

        // Submenu: Change Default Mode
        let defaultMenu = NSMenu()
        for mode in ALL_MODES {
            let item = NSMenuItem(
                title: mode.shortTitle,
                action: #selector(handleSetDefaultFromMenu(_:)),
                keyEquivalent: ""
            )
            item.target = self
            item.representedObject = mode.id
            item.state = (controller.config.defaultMode == mode.id) ? .on : .off
            defaultMenu.addItem(item)
        }
        let defaultSubItem = NSMenuItem(title: "★ Set Default Startup Mode", action: nil, keyEquivalent: "")
        defaultSubItem.submenu = defaultMenu
        menu.addItem(defaultSubItem)

        menu.addItem(NSMenuItem.separator())

        let stopItem = NSMenuItem(
            title: "⏹ Stop All VFX Services (:5173 & :8080)",
            action: #selector(handleStopServices),
            keyEquivalent: ""
        )
        stopItem.target = self
        menu.addItem(stopItem)

        let removeTrayItem = NSMenuItem(
            title: "Remove from macOS Menu Bar",
            action: #selector(handleToggleMenuBar),
            keyEquivalent: ""
        )
        removeTrayItem.target = self
        menu.addItem(removeTrayItem)

        menu.addItem(NSMenuItem.separator())

        let quitItem = NSMenuItem(
            title: "Quit DJ VFX Launcher",
            action: #selector(handleQuit),
            keyEquivalent: "q"
        )
        quitItem.target = self
        menu.addItem(quitItem)

        return menu
    }

    func buildMainMenu() {
        let mainMenu = NSMenu()

        // App menu
        let appMenuItem = NSMenuItem()
        let appMenu = NSMenu()
        let toggleTrayItem = NSMenuItem(
            title: "Show in macOS Menu Bar",
            action: #selector(handleToggleMenuBar),
            keyEquivalent: "b"
        )
        toggleTrayItem.target = self
        toggleTrayItem.state = controller.config.showInMenuBar ? .on : .off
        appMenu.addItem(toggleTrayItem)
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit DJ VFX Launcher", action: #selector(handleQuit), keyEquivalent: "q").target = self
        appMenuItem.submenu = appMenu
        mainMenu.addItem(appMenuItem)

        // Modes menu
        let modesMenuItem = NSMenuItem()
        let modesMenu = NSMenu(title: "Modes")
        let def = controller.defaultModeObj
        let launchDef = NSMenuItem(
            title: "Launch Default (\(def.shortTitle))",
            action: #selector(handleLaunchDefault),
            keyEquivalent: "\r"
        )
        launchDef.target = self
        modesMenu.addItem(launchDef)
        modesMenu.addItem(NSMenuItem.separator())

        for mode in ALL_MODES {
            let item = NSMenuItem(
                title: "\(mode.shortTitle)\(controller.config.defaultMode == mode.id ? "  ★ Default" : "")",
                action: #selector(handleLaunchModeFromMenu(_:)),
                keyEquivalent: ""
            )
            item.target = self
            item.representedObject = mode.id
            modesMenu.addItem(item)
        }
        modesMenuItem.submenu = modesMenu
        mainMenu.addItem(modesMenuItem)

        // Hardware menu
        let hwMenuItem = NSMenuItem()
        let hwMenu = NSMenu(title: "Hardware")
        let scanItem = NSMenuItem(
            title: "🔍 Scan for Decks (Reconnect Hardware)",
            action: #selector(handleScanDecks),
            keyEquivalent: "s"
        )
        scanItem.target = self
        hwMenu.addItem(scanItem)
        hwMenuItem.submenu = hwMenu
        mainMenu.addItem(hwMenuItem)

        NSApp.mainMenu = mainMenu
    }

    @objc func handleScanDecks() {
        if !controller.bridgeOnline {
            controller.ensureBridgeStarted()
        }
        controller.triggerBridgeDeckScan()
    }

    @objc func handleLaunchDefault() {
        controller.launchMode(controller.config.defaultMode)
    }

    @objc func handleOpenLauncherWindow() {
        openOrFocusMainWindow()
    }

    @objc func handleLaunchModeFromMenu(_ sender: NSMenuItem) {
        if let modeId = sender.representedObject as? String {
            controller.launchMode(modeId)
        }
    }

    @objc func handleSetDefaultFromMenu(_ sender: NSMenuItem) {
        if let modeId = sender.representedObject as? String {
            controller.setDefaultMode(modeId)
        }
    }

    @objc func handleStopServices() {
        controller.stopAllServices()
    }

    @objc func handleToggleMenuBar() {
        controller.setShowInMenuBar(!controller.config.showInMenuBar)
        if !controller.config.showInMenuBar {
            openOrFocusMainWindow()
        }
    }

    @objc func handleQuit() {
        NSApp.terminate(nil)
    }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.run()
}
