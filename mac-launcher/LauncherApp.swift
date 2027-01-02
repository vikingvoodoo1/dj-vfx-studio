import Cocoa
import SwiftUI
import Network
import CoreWLAN
import WebKit
import ApplicationServices
import CoreAudio
import AVFoundation
import CoreMedia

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

struct QuickSceneOption: Identifiable, Hashable {
    let id: Int // -1 = Last Used, >= 0 = 0-based FX index
    let label: String
    let shortLabel: String
}

let QUICK_START_SCENES: [QuickSceneOption] = [
    QuickSceneOption(id: -1, label: "✨ Last Used Scene (Auto)", shortLabel: "Last Used"),
    QuickSceneOption(id: 3,  label: "🔥 04: Hellfire Waveforms", shortLabel: "Hellfire Waveforms"),
    QuickSceneOption(id: 28, label: "🎿 29: Christmas Ski Village", shortLabel: "Ski Village"),
    QuickSceneOption(id: 38, label: "🎄 39: Christmas Wave", shortLabel: "Christmas Wave"),
    QuickSceneOption(id: 24, label: "❤️ 25: Another Chance", shortLabel: "Another Chance"),
    QuickSceneOption(id: 19, label: "📼 20: VHS Dreamlover", shortLabel: "VHS Dreamlover"),
    QuickSceneOption(id: 37, label: "🪩 38: Laser Mirrorball", shortLabel: "Laser Mirrorball"),
    QuickSceneOption(id: 32, label: "🎆 33: London NYE Big Ben", shortLabel: "London NYE"),
    QuickSceneOption(id: 4,  label: "🪩 05: Spinning Disco Ball", shortLabel: "Disco Ball")
]

struct PreGigCheckItem: Identifiable {
    let key: String
    var id: String { key }
    let label: String
    let detail: String
    let ok: Bool
    let warn: Bool
}

struct ConnectedDisplayInfo: Identifiable, Equatable {
    let key: String
    var id: String { key }
    let index: Int
    let name: String
    let width: Int
    let height: Int
    let isPrimary: Bool
    let isBuiltIn: Bool
    let boundsLeft: Int
    let boundsTop: Int
    let boundsRight: Int
    let boundsBottom: Int
    let visibleLeft: Int
    let visibleTop: Int
    let visibleRight: Int
    let visibleBottom: Int

    var resolutionLabel: String { "\(width)×\(height)" }
}

struct LauncherConfig: Codable {
    var defaultMode: String = "studio"
    var showInMenuBar: Bool = true
    var keepInMenuBarOnClose: Bool = true
    var autoLaunchDefaultOnOpen: Bool = false
    var preferredBrowser: String = "chrome" // "chrome", "safari", "default"
    var launchFullscreen: Bool = true
    var startSceneIndex: Int = -1 // -1 = Last Used, >= 0 = explicit 0-based FX index
    var preferredDisplayName: String = "" // "" = Auto (Primary Display), or localized display name
    var projectPath: String = "/Users/jarikuhanen/agy/dj-vfx-studio"
    var updatedAt: String? = nil

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        defaultMode = try c.decodeIfPresent(String.self, forKey: .defaultMode) ?? "studio"
        showInMenuBar = try c.decodeIfPresent(Bool.self, forKey: .showInMenuBar) ?? true
        keepInMenuBarOnClose = try c.decodeIfPresent(Bool.self, forKey: .keepInMenuBarOnClose) ?? true
        autoLaunchDefaultOnOpen = try c.decodeIfPresent(Bool.self, forKey: .autoLaunchDefaultOnOpen) ?? false
        preferredBrowser = try c.decodeIfPresent(String.self, forKey: .preferredBrowser) ?? "chrome"
        launchFullscreen = try c.decodeIfPresent(Bool.self, forKey: .launchFullscreen) ?? true
        startSceneIndex = try c.decodeIfPresent(Int.self, forKey: .startSceneIndex) ?? -1
        preferredDisplayName = try c.decodeIfPresent(String.self, forKey: .preferredDisplayName) ?? ""
        projectPath = try c.decodeIfPresent(String.self, forKey: .projectPath) ?? "/Users/jarikuhanen/agy/dj-vfx-studio"
        updatedAt = try c.decodeIfPresent(String.self, forKey: .updatedAt)
    }
}

// MARK: - Main Controller & Process Manager

@MainActor
final class VFXLauncherController: ObservableObject {
    static let shared = VFXLauncherController()

    @Published var config: LauncherConfig = LauncherConfig()
    @Published var viteOnline: Bool = false
    @Published var bridgeOnline: Bool = false
    @Published var preferredAudioOnline: Bool = false
    @Published var preferredAudioName: String = "UMC404HD"
    @Published var preferredAudioFullName: String = "Behringer UMC404HD"
    @Published var networkState: String = "checking" // "wired" | "wifi" | "offline"
    @Published var networkSpeedLabel: String = ""
    @Published var networkInterface: String = ""
    @Published var networkPortName: String = ""
    @Published var networkIpAddress: String = ""
    @Published var lightingEnabled: Bool = false
    @Published var huePaired: Bool = false
    @Published var hueBridgeIp: String = ""
    @Published var hueLightsOn: Bool = false
    @Published var hueRoomName: String = ""
    @Published var hueLightCount: Int = 0
    @Published var dmxEnabled: Bool = false
    @Published var dmxConnected: Bool = false
    @Published var dmxSoundSwitchRunning: Bool = false
    @Published var dmxInterfaceLabel: String = "Art-Net Univ 1"
    @Published var decksHardwareOnline: Bool = false
    @Published var decksDeviceName: String = ""
    @Published var liveTrackTitle: String = ""
    @Published var liveTrackArtist: String = ""
    @Published var liveTrackBpm: Double = 0
    @Published var liveTrackDeck: Int = 1
    @Published var liveTrackKey: String = ""
    @Published var liveTrackPlaying: Bool = false
    @Published var liveFps: Int = 0
    @Published var liveFrameMs: Double = 0
    @Published var liveSceneName: String = ""
    @Published var liveMemMb: Int = 0
    @Published var liveFpsFresh: Bool = false
    @Published var isRunningPreGigCheck: Bool = false
    @Published var showPreGigPanel: Bool = false
    @Published var preGigResults: [PreGigCheckItem] = []
    @Published var preGigSummary: String = ""
    @Published var activeModeId: String = "studio"
    @Published var isLaunching: Bool = false
    @Published var statusBanner: String = "Ready — Select a startup mode or launch your Default Mode."
    @Published var logLines: [String] = []
    @Published var showLogs: Bool = false
    @Published var padDeckLanUrl: String = "http://localhost:8080/pad"
    @Published var accessibilityGranted: Bool = false
    @Published var chromeAutomationStatus: String = "Untested"
    @Published var codeSignIdentity: String = "Checking..."
    @Published var isAdHocSigned: Bool = true
    @Published var installedInApplications: Bool = false
    @Published var runningFromApplications: Bool = false
    @Published var nodeBinaryDetected: String = ""
    @Published var requestedSetupTabNonce: Int = 0
    @Published var requestedConsoleTabNonce: Int = 0
    @Published var connectedDisplays: [ConnectedDisplayInfo] = []
    @Published var selectedDisplayKey: String = ""
    @Published var detectedChipName: String = "Apple Silicon"
    @Published var detectedRamGb: Int = 16
    @Published var isAppleSiliconMac: Bool = true

    private var viteProcess: Process?
    private var bridgeProcess: Process?
    private var electronProcess: Process?
    private var pollTimer: Timer?
    private var networkPathMonitor: NWPathMonitor?
    private let networkMonitorQueue = DispatchQueue(label: "com.djvfx.launcher.netmonitor", qos: .utility)
    private var lastNetworkProbeAt: Date = .distantPast
    private var screenObserver: NSObjectProtocol?
    private var appActiveObserver: NSObjectProtocol?

    var onMenuBarPreferenceChanged: (() -> Void)?

    private var configFileURL: URL {
        FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".dj-vfx-launcher.json")
    }

    init() {
        loadConfig()
        detectProjectDirectory()
        detectHostHardwareProfile()
        refreshConnectedDisplays(announce: false)
        startNetworkPathMonitor()
        screenObserver = NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                self?.refreshConnectedDisplays(announce: true)
            }
        }
        appActiveObserver = NotificationCenter.default.addObserver(
            forName: NSApplication.didBecomeActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                self?.accessibilityGranted = AXIsProcessTrusted()
            }
        }
        refreshSystemPermissions()
        startPortPolling()
    }

    func detectHostHardwareProfile() {
        var size = 0
        var brand = ""
        if sysctlbyname("machdep.cpu.brand_string", nil, &size, nil, 0) == 0, size > 0 {
            var buf = [CChar](repeating: 0, count: size)
            if sysctlbyname("machdep.cpu.brand_string", &buf, &size, nil, 0) == 0 {
                brand = String(cString: buf).trimmingCharacters(in: .whitespacesAndNewlines)
            }
        }
        var arm64Flag: Int32 = 0
        var arm64Size = MemoryLayout<Int32>.size
        let hasArm64 = (sysctlbyname("hw.optional.arm64", &arm64Flag, &arm64Size, nil, 0) == 0 && arm64Flag == 1)
        isAppleSiliconMac = hasArm64 || brand.lowercased().contains("apple m")
        if brand.isEmpty {
            detectedChipName = isAppleSiliconMac ? "Apple Silicon" : "Intel Mac"
        } else {
            // Shorten verbose Intel CPU strings cleanly while keeping "Apple M1/M2/M3/M4 Pro/Max" verbatim
            detectedChipName = brand
                .replacingOccurrences(of: "(R)", with: "")
                .replacingOccurrences(of: "(TM)", with: "")
                .replacingOccurrences(of: "CPU ", with: "")
                .components(separatedBy: " @ ").first?
                .trimmingCharacters(in: .whitespacesAndNewlines) ?? brand
        }
        detectedRamGb = max(1, Int((Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824.0).rounded()))
    }

    var detectedHardwareSummary: String {
        "\(detectedChipName) • \(detectedRamGb) GB"
    }

    /// Dynamically recommends the best browser for the detected Mac hardware & live DJ rig
    var recommendedBrowserId: String {
        // On full live DJ rigs (multi-screen, Denon/Pioneer decks, UMC404HD USB audio) or Intel Macs,
        // Chrome's Metal ANGLE + WebMIDI + multi-channel WebAudio + window automation is best.
        if !isAppleSiliconMac || connectedDisplays.count > 1 || decksHardwareOnline || preferredAudioOnline {
            return "chrome"
        }
        // On solo portable Apple Silicon Macs without an external rig, Safari's native WebKit GPU runs coolest & lightest.
        return "safari"
    }

    var recommendedBrowserReason: String {
        if recommendedBrowserId == "chrome" {
            if connectedDisplays.count > 1 {
                return "Multi-display rig detected (\(connectedDisplays.count) screens)"
            }
            if decksHardwareOnline || preferredAudioOnline {
                return "Live DJ hardware detected on \(detectedChipName)"
            }
            return "Best WebGL + WebAudio engine for \(detectedChipName)"
        }
        return "Coolest native WebKit GPU on \(detectedChipName)"
    }

    func refreshConnectedDisplays(announce: Bool = false) {
        let screens = NSScreen.screens
        let primaryHeight = screens.first?.frame.height ?? 1080
        var list: [ConnectedDisplayInfo] = []

        for (idx, scr) in screens.enumerated() {
            let f = scr.frame
            let vf = scr.visibleFrame
            let name = scr.localizedName.trimmingCharacters(in: .whitespacesAndNewlines)
            let safeName = name.isEmpty ? "Display \(idx + 1)" : name
            let lower = safeName.lowercased()
            let builtIn = lower.contains("built-in") || lower.contains("color lcd") || lower.contains("liquid retina")
            let left = Int(f.minX.rounded())
            let top = Int((primaryHeight - f.maxY).rounded())
            let right = Int(f.maxX.rounded())
            let bottom = Int((primaryHeight - f.minY).rounded())
            let vLeft = Int(vf.minX.rounded())
            let vTop = Int((primaryHeight - vf.maxY).rounded())
            let vRight = Int(vf.maxX.rounded())
            let vBottom = Int((primaryHeight - vf.minY).rounded())
            let key = "\(safeName)#\(idx + 1)"
            list.append(ConnectedDisplayInfo(
                key: key,
                index: idx + 1,
                name: safeName,
                width: Int(f.width.rounded()),
                height: Int(f.height.rounded()),
                isPrimary: idx == 0,
                isBuiltIn: builtIn,
                boundsLeft: left,
                boundsTop: top,
                boundsRight: right,
                boundsBottom: bottom,
                visibleLeft: vLeft,
                visibleTop: vTop,
                visibleRight: vRight,
                visibleBottom: vBottom
            ))
        }

        connectedDisplays = list

        // Keep current selection if still connected; otherwise prefer saved preferredDisplayName; else Primary
        if !selectedDisplayKey.isEmpty, list.contains(where: { $0.key == selectedDisplayKey }) {
            // keep active selection
        } else if !config.preferredDisplayName.isEmpty,
                  let pref = list.first(where: { $0.name.caseInsensitiveCompare(config.preferredDisplayName) == .orderedSame }) {
            selectedDisplayKey = pref.key
        } else if let primary = list.first {
            selectedDisplayKey = primary.key
        } else {
            selectedDisplayKey = ""
        }

        if announce {
            let summary = list.map { "\($0.name) (\($0.resolutionLabel))" }.joined(separator: ", ")
            appendLog("[Displays] Detected \(list.count) screen(s): \(summary)")
            if let active = activeTargetDisplay {
                statusBanner = "🖥️ Displays updated (\(list.count)) — Target: \(active.name)"
            }
        }
    }

    var activeTargetDisplay: ConnectedDisplayInfo? {
        if let selected = connectedDisplays.first(where: { $0.key == selectedDisplayKey }) {
            return selected
        }
        if !config.preferredDisplayName.isEmpty,
           let pref = connectedDisplays.first(where: { $0.name.caseInsensitiveCompare(config.preferredDisplayName) == .orderedSame }) {
            return pref
        }
        return connectedDisplays.first
    }

    var preferredDisplayConnected: Bool {
        guard !config.preferredDisplayName.isEmpty else { return true }
        return connectedDisplays.contains(where: { $0.name.caseInsensitiveCompare(config.preferredDisplayName) == .orderedSame })
    }

    func selectLaunchDisplay(_ display: ConnectedDisplayInfo) {
        selectedDisplayKey = display.key
        statusBanner = "🖥️ Launch display set to \(display.name) (\(display.resolutionLabel))"
        appendLog("[Displays] Selected target screen: \(display.name) (\(display.resolutionLabel))")
    }

    func togglePreferredDisplay(_ display: ConnectedDisplayInfo) {
        let isAlreadyPref = !config.preferredDisplayName.isEmpty &&
            config.preferredDisplayName.caseInsensitiveCompare(display.name) == .orderedSame
        if isAlreadyPref {
            config.preferredDisplayName = ""
            saveConfig()
            statusBanner = "⭐ Cleared preferred display — will default to Primary Screen"
            appendLog("[Displays] Cleared preferred display preference")
        } else {
            config.preferredDisplayName = display.name
            selectedDisplayKey = display.key
            saveConfig()
            statusBanner = "⭐ Preferred launch display saved: \(display.name) (\(display.resolutionLabel))"
            appendLog("[Displays] Saved preferred launch screen: \(display.name) (\(display.resolutionLabel))")
        }
    }

    func refreshSystemPermissions() {
        let axTrusted = AXIsProcessTrusted()
        let nodeBin = findNodeBinary()
        let bundlePath = Bundle.main.bundlePath
        let fromApps = bundlePath.hasPrefix("/Applications/")
        let appsInstalled = FileManager.default.fileExists(atPath: "/Applications/DJ VFX Launcher.app")

        accessibilityGranted = axTrusted
        nodeBinaryDetected = nodeBin
        runningFromApplications = fromApps
        installedInApplications = appsInstalled

        Task.detached {
            let signInfo = Self.readCodeSignIdentity(bundlePath: bundlePath)
            await MainActor.run {
                self.codeSignIdentity = signInfo.label
                self.isAdHocSigned = signInfo.isAdHoc
            }
        }
    }

    nonisolated private static func readCodeSignIdentity(bundlePath: String) -> (label: String, isAdHoc: Bool) {
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/usr/bin/codesign")
        proc.arguments = ["-dv", "--verbose=2", bundlePath]
        let errPipe = Pipe()
        proc.standardOutput = FileHandle.nullDevice
        proc.standardError = errPipe
        do {
            try proc.run()
            proc.waitUntilExit()
            let data = errPipe.fileHandleForReading.readDataToEndOfFile()
            let text = String(data: data, encoding: .utf8) ?? ""
            for line in text.split(separator: "\n") {
                if line.hasPrefix("Authority=") {
                    let auth = String(line.dropFirst("Authority=".count)).trimmingCharacters(in: .whitespacesAndNewlines)
                    if !auth.isEmpty {
                        return (auth, false)
                    }
                }
            }
            if text.contains("Signature=adhoc") {
                return ("Ad-hoc (re-prompts after rebuilds)", true)
            }
            return ("Unsigned / Ad-hoc", true)
        } catch {
            return ("Unknown", true)
        }
    }

    func openSystemPrivacyPane(_ anchor: String) {
        let urlStr = "x-apple.systempreferences:com.apple.preference.security?\(anchor)"
        if let url = URL(string: urlStr) {
            NSWorkspace.shared.open(url)
            statusBanner = "🛡️ Opened macOS Privacy & Security (\(anchor))"
            appendLog("[Setup] Opened macOS System Settings pane: \(anchor)")
        }
    }

    func requestAccessibilityPrompt() {
        let opts = ["AXTrustedCheckOptionPrompt": true] as CFDictionary
        let trusted = AXIsProcessTrustedWithOptions(opts)
        accessibilityGranted = trusted
        if trusted {
            statusBanner = "✅ Accessibility permission is already granted."
            appendLog("[Setup] Accessibility permission verified: GRANTED")
        } else {
            statusBanner = "🛡️ Enable DJ VFX Launcher in System Settings → Privacy & Security → Accessibility"
            appendLog("[Setup] Prompted macOS Accessibility permission")
            openSystemPrivacyPane("Privacy_Accessibility")
        }
    }

    func testChromeAutomationPermission() {
        statusBanner = "🔍 Testing Automation permission for Google Chrome..."
        appendLog("[Setup] Testing Apple Events Automation permission for Google Chrome...")
        Task.detached {
            let out = self.runAppleScriptSync("""
            try
                tell application "Google Chrome" to return name
            on error errMsg
                return "ERR:" & errMsg
            end try
            """)
            await MainActor.run {
                if out.contains("Google Chrome") {
                    self.chromeAutomationStatus = "Granted"
                    self.statusBanner = "✅ Automation permission for Google Chrome is granted!"
                    self.appendLog("[Setup] Google Chrome Automation verified: GRANTED")
                } else {
                    self.chromeAutomationStatus = "Needs Approval"
                    self.statusBanner = "⚠️ Approve Google Chrome under System Settings → Automation"
                    self.appendLog("[Setup] Google Chrome Automation check returned: \(out)")
                    self.openSystemPrivacyPane("Privacy_Automation")
                }
            }
        }
    }

    func openKeychainAccess() {
        let kcUrl = URL(fileURLWithPath: "/System/Applications/Utilities/Keychain Access.app")
        NSWorkspace.shared.open(kcUrl)
        statusBanner = "🔐 Opened Keychain Access — create Code Signing cert named 'DJ VFX Local Dev'"
        appendLog("[Setup] Opened Keychain Access for persistent Code Signing certificate creation")
    }

    func chooseProjectDirectory() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = false
        panel.prompt = "Select DJ VFX Studio Folder"
        panel.message = "Choose your dj-vfx-studio workspace folder containing package.json"
        if FileManager.default.fileExists(atPath: config.projectPath) {
            panel.directoryURL = URL(fileURLWithPath: config.projectPath)
        }
        if panel.runModal() == .OK, let url = panel.url {
            if FileManager.default.fileExists(atPath: url.path + "/package.json") {
                config.projectPath = url.path
                saveConfig()
                statusBanner = "✅ Studio workspace set to \(url.path)"
                appendLog("[Setup] Updated projectPath to \(url.path)")
            } else {
                statusBanner = "⚠️ Selected folder does not contain package.json"
            }
        }
    }

    func installToApplications() {
        let sourceURL = Bundle.main.bundleURL
        let destURL = URL(fileURLWithPath: "/Applications/DJ VFX Launcher.app")
        if sourceURL.standardizedFileURL == destURL.standardizedFileURL {
            statusBanner = "✅ Already running from /Applications/DJ VFX Launcher.app"
            refreshSystemPermissions()
            return
        }
        do {
            let fm = FileManager.default
            if fm.fileExists(atPath: destURL.path) {
                try fm.removeItem(at: destURL)
            }
            try fm.copyItem(at: sourceURL, to: destURL)
            refreshSystemPermissions()
            statusBanner = "✅ Installed DJ VFX Launcher.app to /Applications! Launch it from Applications next."
            appendLog("[Setup] Copied app bundle to /Applications/DJ VFX Launcher.app")
        } catch {
            statusBanner = "⚠️ Copy to /Applications failed: \(error.localizedDescription)"
            appendLog("[Setup] Failed to install to /Applications: \(error.localizedDescription)")
        }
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
            let audioProbe = Self.detectPreferredAudioInterface()
            var lightOn = false
            var hPaired = false
            var hBridgeIp = ""
            var hLightsOn = false
            var hRoomName = ""
            var hLightCount = 0
            var dEnabled = false
            var dConnected = false
            var dSsRunning = false
            var dLabel = "Art-Net Univ 1"
            var hwOnline = false
            var devName = ""
            var trTitle = ""
            var trArtist = ""
            var trBpm: Double = 0
            var trDeck = 1
            var trKey = ""
            var trPlaying = false
            var vFps = 0
            var vFrameMs: Double = 0
            var vScene = ""
            var vMemMb = 0
            var vFpsFresh = false

            if bOnline {
                if let url = URL(string: "http://127.0.0.1:8080/api/lighting/status") {
                    var req = URLRequest(url: url)
                    req.timeoutInterval = 0.9
                    if let (data, _) = try? await URLSession.shared.data(for: req),
                       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                        let hueObj = (obj["hue"] as? [String: Any]) ?? obj
                        lightOn = (hueObj["enabled"] as? Bool) ?? (obj["enabled"] as? Bool) ?? false
                        hPaired = (hueObj["paired"] as? Bool) ?? (obj["paired"] as? Bool) ?? false
                        hBridgeIp = (hueObj["bridgeIp"] as? String) ?? (obj["bridgeIp"] as? String) ?? ""
                        hLightsOn = (hueObj["lightsOn"] as? Bool) ?? (obj["lightsOn"] as? Bool) ?? false
                        hRoomName = (hueObj["targetRoomName"] as? String) ?? ""
                        hLightCount = (hueObj["targetLightCount"] as? Int) ?? 0
                        if hRoomName.isEmpty,
                           let targetGrp = hueObj["targetGroup"] as? String,
                           let rooms = hueObj["rooms"] as? [[String: Any]],
                           let match = rooms.first(where: { ($0["id"] as? String) == targetGrp }) {
                            hRoomName = (match["name"] as? String) ?? ""
                            hLightCount = (match["lightCount"] as? Int) ?? 0
                        }
                        if let dmxObj = obj["dmx"] as? [String: Any] {
                            dEnabled = (dmxObj["enabled"] as? Bool) ?? false
                            dConnected = (dmxObj["connected"] as? Bool) ?? false
                            dSsRunning = (dmxObj["soundSwitchRunning"] as? Bool) ?? false
                            if let lbl = dmxObj["interfaceLabel"] as? String, !lbl.isEmpty {
                                dLabel = lbl
                            }
                        }
                    }
                }
                if let liveUrl = URL(string: "http://127.0.0.1:8080/api/decks/live") {
                    var req = URLRequest(url: liveUrl)
                    req.timeoutInterval = 0.9
                    if let (data, _) = try? await URLSession.shared.data(for: req),
                       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                        hwOnline = (obj["hardwareOnline"] as? Bool) ?? false
                        devName = (obj["deviceName"] as? String) ?? ""
                        trTitle = (obj["title"] as? String) ?? ""
                        trArtist = (obj["artist"] as? String) ?? ""
                        trBpm = (obj["bpm"] as? Double) ?? Double((obj["bpm"] as? Int) ?? 0)
                        trDeck = (obj["deck"] as? Int) ?? 1
                        trKey = (obj["key"] as? String) ?? ""
                        trPlaying = (obj["play"] as? Bool) ?? false
                        vFps = (obj["fps"] as? Int) ?? Int((obj["fps"] as? Double) ?? 0)
                        vFrameMs = (obj["frameMs"] as? Double) ?? 0
                        vScene = (obj["sceneName"] as? String) ?? ""
                        vMemMb = (obj["memMb"] as? Int) ?? 0
                        vFpsFresh = (obj["fpsFresh"] as? Bool) ?? false
                    }
                }
            } else {
                // Decks Bridge (:8080) is stopped — probe Philips Hue directly over LAN & SoundSwitch/USB DMX natively!
                let directHue = await Self.probeHueDirectly(projectPath: projectDir)
                hPaired = directHue.paired
                hBridgeIp = directHue.bridgeIp
                hLightsOn = directHue.lightsOn
                hRoomName = directHue.roomName
                hLightCount = directHue.lightCount
                lightOn = directHue.lightsOn

                let directDmx = Self.probeDmxDirectly()
                dConnected = directDmx.connected
                dSsRunning = directDmx.soundSwitchRunning
                dLabel = directDmx.interfaceLabel
            }
            let finalLightOn = lightOn
            let finalHuePaired = hPaired
            let finalHueIp = hBridgeIp
            let finalHueLightsOn = hLightsOn
            let finalHueRoomName = hRoomName
            let finalHueLightCount = hLightCount
            let finalDmxEnabled = dEnabled
            let finalDmxConnected = dConnected
            let finalDmxSs = dSsRunning
            let finalDmxLabel = dLabel
            let finalHwOnline = hwOnline
            let finalDevName = devName
            let finalTitle = trTitle
            let finalArtist = trArtist
            let finalBpm = trBpm
            let finalDeck = trDeck
            let finalKey = trKey
            let finalPlaying = trPlaying
            let finalFps = vFps
            let finalFrameMs = vFrameMs
            let finalScene = vScene
            let finalMemMb = vMemMb
            let finalFpsFresh = vFpsFresh
            await MainActor.run {
                let changed = (self.viteOnline != vOnline)
                    || (self.bridgeOnline != bOnline)
                    || (self.preferredAudioOnline != audioProbe.connected)
                    || (self.preferredAudioName != audioProbe.shortName)
                    || (self.lightingEnabled != finalLightOn)
                    || (self.hueLightsOn != finalHueLightsOn)
                    || (self.dmxEnabled != finalDmxEnabled)
                self.viteOnline = vOnline
                self.bridgeOnline = bOnline
                self.preferredAudioOnline = audioProbe.connected
                self.preferredAudioName = audioProbe.shortName
                self.preferredAudioFullName = audioProbe.fullName
                self.lightingEnabled = finalLightOn
                self.huePaired = finalHuePaired
                self.hueBridgeIp = finalHueIp
                self.hueLightsOn = finalHueLightsOn
                self.hueRoomName = finalHueRoomName
                self.hueLightCount = finalHueLightCount
                self.dmxEnabled = finalDmxEnabled
                self.dmxConnected = finalDmxConnected
                self.dmxSoundSwitchRunning = finalDmxSs
                self.dmxInterfaceLabel = finalDmxLabel
                self.decksHardwareOnline = finalHwOnline
                self.decksDeviceName = finalDevName
                self.liveTrackTitle = finalTitle
                self.liveTrackArtist = finalArtist
                self.liveTrackBpm = finalBpm
                self.liveTrackDeck = finalDeck
                self.liveTrackKey = finalKey
                self.liveTrackPlaying = finalPlaying
                self.liveFps = finalFps
                self.liveFrameMs = finalFrameMs
                self.liveSceneName = finalScene
                self.liveMemMb = finalMemMb
                self.liveFpsFresh = finalFpsFresh
                if changed {
                    self.onMenuBarPreferenceChanged?()
                }
            }
            _ = projectDir
        }
    }

    func setStartSceneIndex(_ idx: Int) {
        config.startSceneIndex = idx
        saveConfig()
        let chosen = QUICK_START_SCENES.first(where: { $0.id == idx })?.shortLabel ?? "Last Used"
        statusBanner = "🎬 Starting Scene set to: \(chosen)"
    }

    func runPreGigCheck() {
        if isRunningPreGigCheck { return }
        isRunningPreGigCheck = true
        showPreGigPanel = true
        preGigSummary = "Running 5-point studio pre-gig check..."
        statusBanner = "🧪 Running 5-point Pre-Gig System Check..."

        Task.detached {
            let audio = Self.detectPreferredAudioInterface()
            let vOnline = Self.isPortOpen(port: 5173)
            let bOnline = Self.isPortOpen(port: 8080)

            var decksConnected = false
            var decksDetail = bOnline ? "Bridge online (no decks yet)" : "Bridge stopped"
            if bOnline, let url = URL(string: "http://127.0.0.1:8080/api/decks/live") {
                var req = URLRequest(url: url)
                req.timeoutInterval = 1.5
                if let (data, _) = try? await URLSession.shared.data(for: req),
                   let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    decksConnected = (obj["hardwareOnline"] as? Bool) ?? false
                    let dev = (obj["deviceName"] as? String) ?? ""
                    let bpm = (obj["bpm"] as? Double) ?? 0
                    if decksConnected {
                        decksDetail = bpm > 40 ? "\(dev.isEmpty ? "Decks" : dev) • \(String(format: "%.1f", bpm)) BPM" : "\(dev.isEmpty ? "Decks Connected" : dev)"
                    }
                }
            }

            var internetOk = false
            var prodOk = false
            var prodDetail = "Unreachable"
            if let prodUrl = URL(string: "https://jkmclaren.com/build.json?t=\(Int(Date().timeIntervalSince1970))") {
                var req = URLRequest(url: prodUrl)
                req.timeoutInterval = 4.0
                req.cachePolicy = .reloadIgnoringLocalCacheData
                if let (data, resp) = try? await URLSession.shared.data(for: req),
                   let http = resp as? HTTPURLResponse, http.statusCode == 200 {
                    internetOk = true
                    prodOk = true
                    if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                       let ver = obj["version"] as? String {
                        prodDetail = "Live \(ver)"
                    } else {
                        prodDetail = "HTTP 200 Live"
                    }
                }
            }
            if !internetOk, let fallbackUrl = URL(string: "https://1.1.1.1") {
                var req = URLRequest(url: fallbackUrl)
                req.timeoutInterval = 3.0
                if let (_, resp) = try? await URLSession.shared.data(for: req),
                   let http = resp as? HTTPURLResponse, http.statusCode > 0 {
                    internetOk = true
                }
            }

            let items: [PreGigCheckItem] = [
                PreGigCheckItem(
                    key: "audio",
                    label: "Audio (\(audio.shortName))",
                    detail: audio.connected ? audio.fullName : "Plug in USB interface",
                    ok: audio.connected,
                    warn: !audio.connected
                ),
                PreGigCheckItem(
                    key: "visuals",
                    label: "Visuals (:5173)",
                    detail: vOnline ? "WebGL server online" : "Will start on Launch",
                    ok: vOnline,
                    warn: !vOnline
                ),
                PreGigCheckItem(
                    key: "bridge",
                    label: "Decks Bridge (:8080)",
                    detail: decksDetail,
                    ok: bOnline && decksConnected,
                    warn: bOnline && !decksConnected
                ),
                PreGigCheckItem(
                    key: "internet",
                    label: "Internet",
                    detail: internetOk ? "Online & reachable" : "Offline",
                    ok: internetOk,
                    warn: false
                ),
                PreGigCheckItem(
                    key: "cloudflare",
                    label: "jkmclaren.com",
                    detail: prodDetail,
                    ok: prodOk,
                    warn: !prodOk
                )
            ]

            let passCount = items.filter { $0.ok }.count
            let summary = passCount == items.count
                ? "✅ ALL 5/5 SYSTEMS GO — READY FOR GIG"
                : "⚠️ \(passCount)/\(items.count) READY — Check highlighted items below"

            await MainActor.run {
                self.preGigResults = items
                self.preGigSummary = summary
                self.isRunningPreGigCheck = false
                self.statusBanner = summary
                self.appendLog("[Pre-Gig Check] \(summary)")
            }
        }
    }

    nonisolated static func detectPreferredAudioInterface() -> (connected: Bool, shortName: String, fullName: String) {
        var propAddress = AudioObjectPropertyAddress(
            mSelector: kAudioHardwarePropertyDevices,
            mScope: kAudioObjectPropertyScopeGlobal,
            mElement: kAudioObjectPropertyElementMain
        )
        var dataSize: UInt32 = 0
        guard AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &propAddress, 0, nil, &dataSize) == noErr,
              dataSize > 0 else {
            return (false, "UMC404HD", "Behringer UMC404HD")
        }

        let deviceCount = Int(dataSize) / MemoryLayout<AudioDeviceID>.size
        var deviceIds = [AudioDeviceID](repeating: 0, count: deviceCount)
        guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &propAddress, 0, nil, &dataSize, &deviceIds) == noErr else {
            return (false, "UMC404HD", "Behringer UMC404HD")
        }

        let disqualified = [
            "built-in", "macbook", "internal", "facetime", "iphone", "ipad", "display audio",
            "imac", "mac mini", "airpods", "virtual", "boomaudio", "boom audio", "zoomaudio",
            "teams", "webex", "nomachine", "splashtop", "hue sync", "wave link", "mmaudio",
            "mjaudiorecorder", "blackhole", "soundflower", "loopback", "webcam", "c922", "c920"
        ]
        let externalPatterns = [
            "umc", "404hd", "204hd", "202hd", "behringer", "scarlett", "focusrite", "pioneer",
            "djm", "denon", "prime", "audiobox", "motu", "rme", "babyface", "komplete", "volt",
            "apollo", "universal audio", "rode", "traktor", "presonus", "steinberg", "ur22",
            "audient", "evo", "ssl", "solid state logic", "mackie", "tascam", "arturia",
            "minifuse", "yamaha", "ag03", "ag06", "allen & heath", "xone"
        ]

        var fallbackExternal: (shortName: String, fullName: String)? = nil

        for devId in deviceIds {
            // Confirm device has at least 1 audio input channel
            var streamAddr = AudioObjectPropertyAddress(
                mSelector: kAudioDevicePropertyStreamConfiguration,
                mScope: kAudioDevicePropertyScopeInput,
                mElement: kAudioObjectPropertyElementMain
            )
            var streamSize: UInt32 = 0
            if AudioObjectGetPropertyDataSize(devId, &streamAddr, 0, nil, &streamSize) != noErr || streamSize == 0 {
                continue
            }
            let rawBuf = UnsafeMutableRawPointer.allocate(byteCount: Int(streamSize), alignment: MemoryLayout<AudioBufferList>.alignment)
            defer { rawBuf.deallocate() }
            if AudioObjectGetPropertyData(devId, &streamAddr, 0, nil, &streamSize, rawBuf) != noErr {
                continue
            }
            let bufList = UnsafeMutableAudioBufferListPointer(rawBuf.assumingMemoryBound(to: AudioBufferList.self))
            let inputChannels = bufList.reduce(0) { $0 + Int($1.mNumberChannels) }
            if inputChannels <= 0 { continue }

            // Read device name
            var nameAddr = AudioObjectPropertyAddress(
                mSelector: kAudioObjectPropertyName,
                mScope: kAudioObjectPropertyScopeGlobal,
                mElement: kAudioObjectPropertyElementMain
            )
            var cfName: Unmanaged<CFString>?
            var nameSize = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
            guard AudioObjectGetPropertyData(devId, &nameAddr, 0, nil, &nameSize, &cfName) == noErr,
                  let name = cfName?.takeUnretainedValue() as String? else {
                continue
            }
            let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
            let lower = trimmed.lowercased()

            // Priority 1: Preferred Behringer UMC404HD
            if lower.contains("umc404") || lower.contains("umc 404") || (lower.contains("behringer") && lower.contains("404")) {
                return (true, "UMC404HD", trimmed)
            }

            if disqualified.contains(where: { lower.contains($0) }) { continue }
            if fallbackExternal == nil && externalPatterns.contains(where: { lower.contains($0) }) {
                let shortLabel = trimmed.count > 14 ? String(trimmed.prefix(12)) + "…" : trimmed
                fallbackExternal = (shortLabel, trimmed)
            }
        }

        if let ext = fallbackExternal {
            return (true, ext.shortName, ext.fullName)
        }
        return (false, "UMC404HD", "Behringer UMC404HD")
    }

    nonisolated static func readHueConfig(projectPath: String) -> (bridgeIp: String, username: String, targetGroup: String) {
        let cfgPath = (projectPath as NSString).appendingPathComponent("server/hue-config.json")
        guard let data = try? Data(contentsOf: URL(fileURLWithPath: cfgPath)),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return ("", "", "3")
        }
        let ip = (obj["bridgeIp"] as? String) ?? ""
        let user = (obj["username"] as? String) ?? ""
        let grp = (obj["targetGroup"] as? String) ?? "3"
        return (ip, user, grp.isEmpty ? "3" : grp)
    }

    nonisolated static func probeHueDirectly(projectPath: String) async -> (paired: Bool, reachable: Bool, bridgeIp: String, lightsOn: Bool, roomName: String, lightCount: Int) {
        let cfg = readHueConfig(projectPath: projectPath)
        guard !cfg.bridgeIp.isEmpty, !cfg.username.isEmpty else {
            return (false, false, "", false, "", 0)
        }
        let grp = (cfg.targetGroup == "all") ? "0" : cfg.targetGroup
        guard let url = URL(string: "http://\(cfg.bridgeIp)/api/\(cfg.username)/groups/\(grp)") else {
            return (true, false, cfg.bridgeIp, false, "", 0)
        }
        var req = URLRequest(url: url)
        req.timeoutInterval = 1.6
        if let (data, _) = try? await URLSession.shared.data(for: req),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let state = obj["state"] as? [String: Any] {
            let anyOn = (state["any_on"] as? Bool) ?? (state["all_on"] as? Bool) ?? false
            let name = (obj["name"] as? String) ?? "Study"
            let count = (obj["lights"] as? [Any])?.count ?? 0
            return (true, true, cfg.bridgeIp, anyOn, name, count)
        }
        return (true, false, cfg.bridgeIp, false, "", 0)
    }

    nonisolated static func probeDmxDirectly() -> (connected: Bool, soundSwitchRunning: Bool, interfaceLabel: String) {
        var ssRunning = false
        let pgrep = Process()
        let pgPipe = Pipe()
        pgrep.executableURL = URL(fileURLWithPath: "/usr/bin/pgrep")
        pgrep.arguments = ["-if", "SoundSwitch"]
        pgrep.standardOutput = pgPipe
        pgrep.standardError = FileHandle.nullDevice
        if (try? pgrep.run()) != nil {
            pgrep.waitUntilExit()
            let out = String(data: pgPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
            ssRunning = !out.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }

        var usbFound = ""
        let ioreg = Process()
        let ioPipe = Pipe()
        ioreg.executableURL = URL(fileURLWithPath: "/usr/sbin/ioreg")
        ioreg.arguments = ["-p", "IOUSB", "-l", "-w", "0"]
        ioreg.standardOutput = ioPipe
        ioreg.standardError = FileHandle.nullDevice
        if (try? ioreg.run()) != nil {
            let data = ioPipe.fileHandleForReading.readDataToEndOfFile()
            ioreg.waitUntilExit()
            if let text = String(data: data, encoding: .utf8) {
                let keywords = ["soundswitch", "control one", "micro dmx", "enttec", "dmx pro", "open dmx", "dmx512", "ft232"]
                for line in text.split(separator: "\n") {
                    if line.contains("USB Product Name") || line.contains("kUSBProductString") {
                        let lower = line.lowercased()
                        if keywords.contains(where: { lower.contains($0) }) {
                            if let firstQuote = line.range(of: "= \""), let endQuote = line.lastIndex(of: "\"") {
                                let name = String(line[firstQuote.upperBound..<endQuote]).trimmingCharacters(in: .whitespacesAndNewlines)
                                if !name.isEmpty {
                                    usbFound = name
                                    break
                                }
                            }
                        }
                    }
                }
            }
        }

        let connected = ssRunning || !usbFound.isEmpty
        let label: String
        if ssRunning && !usbFound.isEmpty {
            label = "SoundSwitch + \(usbFound)"
        } else if ssRunning {
            label = "SoundSwitch App Active"
        } else if !usbFound.isEmpty {
            label = usbFound
        } else {
            label = "Art-Net Univ 1"
        }
        return (connected, ssRunning, label)
    }

    func startNetworkPathMonitor() {
        refreshNetworkStatus(announce: false)
        let monitor = NWPathMonitor()
        monitor.pathUpdateHandler = { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self = self else { return }
                // Event-driven OS link change (cable plug/unplug, Wi-Fi switch) — zero periodic network chatter
                self.refreshNetworkStatus(announce: false)
            }
        }
        monitor.start(queue: networkMonitorQueue)
        networkPathMonitor = monitor
    }

    nonisolated static func probeNetworkInterface() -> (state: String, speedLabel: String, iface: String, portName: String, ip: String) {
        func runCmd(_ path: String, _ args: [String]) -> String {
            let p = Process()
            let pipe = Pipe()
            p.executableURL = URL(fileURLWithPath: path)
            p.arguments = args
            p.standardOutput = pipe
            p.standardError = FileHandle.nullDevice
            guard (try? p.run()) != nil else { return "" }
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            p.waitUntilExit()
            return String(data: data, encoding: .utf8) ?? ""
        }

        let routeOut = runCmd("/sbin/route", ["-n", "get", "default"])
        var activeIface = ""
        var gateway = ""
        for rawLine in routeOut.split(separator: "\n") {
            let trimmed = rawLine.trimmingCharacters(in: .whitespaces)
            if trimmed.hasPrefix("interface:") {
                activeIface = trimmed.replacingOccurrences(of: "interface:", with: "").trimmingCharacters(in: .whitespaces)
            } else if trimmed.hasPrefix("gateway:") {
                gateway = trimmed.replacingOccurrences(of: "gateway:", with: "").trimmingCharacters(in: .whitespaces)
            }
        }

        guard !activeIface.isEmpty else {
            return ("offline", "", "", "No Network", "")
        }

        let portsOut = runCmd("/usr/sbin/networksetup", ["-listallhardwareports"])
        var portName = ""
        let blocks = portsOut.components(separatedBy: "Hardware Port: ")
        for block in blocks {
            if block.contains("Device: \(activeIface)") {
                portName = block.components(separatedBy: "\n").first?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                break
            }
        }

        let ip = runCmd("/usr/sbin/ipconfig", ["getifaddr", activeIface]).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !ip.isEmpty || !gateway.isEmpty else {
            return ("offline", "", activeIface, portName.isEmpty ? "No Network" : portName, "")
        }

        let lowerPort = portName.lowercased()
        let isWired = activeIface.hasPrefix("en")
            && !lowerPort.contains("wi-fi")
            && !lowerPort.contains("wifi")
            && !lowerPort.contains("airport")
            && !lowerPort.contains("wireless")
            && !lowerPort.contains("bluetooth")

        if isWired {
            let ifOut = runCmd("/sbin/ifconfig", [activeIface])
            let lowerIf = ifOut.lowercased()
            let speed: String
            if lowerIf.contains("10gbase") { speed = "10 Gbps" }
            else if lowerIf.contains("5000base") || lowerIf.contains("5gbase") { speed = "5 Gbps" }
            else if lowerIf.contains("2500base") || lowerIf.contains("2.5gbase") { speed = "2.5 Gbps" }
            else if lowerIf.contains("1000base") { speed = "1 Gbps" }
            else if lowerIf.contains("100base") { speed = "100 Mbps" }
            else if lowerIf.contains("10base") { speed = "10 Mbps" }
            else { speed = "LAN" }
            return ("wired", speed, activeIface, portName.isEmpty ? "Wired Ethernet" : portName, ip)
        } else {
            var wifiSpeed = ""
            if let wifiIface = CWWiFiClient.shared().interface() {
                let tx = wifiIface.transmitRate()
                if tx > 0 {
                    wifiSpeed = "\(Int(tx.rounded())) Mbps"
                }
            }
            return ("wifi", wifiSpeed, activeIface, portName.isEmpty ? "Wi-Fi" : portName, ip)
        }
    }

    func refreshNetworkStatus(announce: Bool) {
        lastNetworkProbeAt = Date()
        Task.detached(priority: .utility) {
            let probe = Self.probeNetworkInterface()
            await MainActor.run {
                let changed = (self.networkState != probe.state) || (self.networkSpeedLabel != probe.speedLabel)
                self.networkState = probe.state
                self.networkSpeedLabel = probe.speedLabel
                self.networkInterface = probe.iface
                self.networkPortName = probe.portName
                self.networkIpAddress = probe.ip
                if announce {
                    switch probe.state {
                    case "wired":
                        let spd = probe.speedLabel.isEmpty ? "" : " • \(probe.speedLabel)"
                        let ipTxt = probe.ip.isEmpty ? "" : " • \(probe.ip)"
                        self.statusBanner = "✅ Network: Wired Ethernet (\(probe.iface)\(spd)\(ipTxt))"
                    case "wifi":
                        let spd = probe.speedLabel.isEmpty ? "" : " • \(probe.speedLabel)"
                        self.statusBanner = "⚠️ Network: Wi-Fi Only (\(probe.iface)\(spd)) — Wired Ethernet recommended for DJ sets"
                    default:
                        self.statusBanner = "🔴 Network: NO NETWORK DETECTED — Check Ethernet cable or Wi-Fi"
                    }
                }
                if changed {
                    self.onMenuBarPreferenceChanged?()
                }
            }
        }
    }

    func rescanNetwork() {
        statusBanner = "🔄 Checking local network interface & link speed..."
        refreshNetworkStatus(announce: true)
    }

    func toggleMasterLighting() {
        toggleHueLighting()
    }

    func toggleHueLighting() {
        let currentlyOn = lightingEnabled || hueLightsOn
        let targetOn = !currentlyOn
        let targetAction = targetOn ? "on" : "off"
        let projectDir = config.projectPath

        statusBanner = targetOn ? "💡 Turning Philips Hue ON..." : "🌑 Turning Philips Hue OFF..."
        appendLog("[Philips Hue] Requesting Hue \(targetAction.uppercased())...")

        // If Decks Bridge (:8080) is NOT running, control the Hue Bridge directly over LAN so it works instantaneously!
        if !(bridgeOnline || Self.isPortOpen(port: 8080)) {
            Task {
                let cfg = Self.readHueConfig(projectPath: projectDir)
                guard !cfg.bridgeIp.isEmpty, !cfg.username.isEmpty else {
                    await MainActor.run {
                        self.statusBanner = "⚠️ Philips Hue not paired yet — start Studio and pair in Lighting → Bridge."
                    }
                    return
                }
                let grp = (cfg.targetGroup == "all") ? "0" : cfg.targetGroup
                guard let url = URL(string: "http://\(cfg.bridgeIp)/api/\(cfg.username)/groups/\(grp)/action") else { return }
                var req = URLRequest(url: url)
                req.httpMethod = "PUT"
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                req.timeoutInterval = 3.0
                let body: [String: Any] = targetOn ? ["on": true, "bri": 210] : ["on": false]
                req.httpBody = try? JSONSerialization.data(withJSONObject: body)
                do {
                    _ = try await URLSession.shared.data(for: req)
                    let probe = await Self.probeHueDirectly(projectPath: projectDir)
                    await MainActor.run {
                        self.huePaired = probe.paired
                        self.hueBridgeIp = probe.bridgeIp
                        self.hueLightsOn = probe.lightsOn
                        self.hueRoomName = probe.roomName
                        self.hueLightCount = probe.lightCount
                        self.lightingEnabled = probe.lightsOn
                        let roomText = probe.roomName.isEmpty ? "Hue Room" : "\(probe.roomName) (\(probe.lightCount))"
                        self.statusBanner = probe.lightsOn
                            ? "💡 Philips Hue \(roomText) is now ON (Direct LAN @ \(probe.bridgeIp))"
                            : "🌑 Philips Hue \(roomText) is now OFF (Direct LAN @ \(probe.bridgeIp))"
                        self.appendLog("[Philips Hue] Direct LAN toggle -> \(probe.lightsOn ? "ON" : "OFF")")
                        self.onMenuBarPreferenceChanged?()
                    }
                } catch {
                    await MainActor.run {
                        self.statusBanner = "⚠️ Could not reach Philips Hue Bridge (\(cfg.bridgeIp)): \(error.localizedDescription)"
                    }
                }
            }
            return
        }

        Task {
            guard let url = URL(string: "http://127.0.0.1:8080/api/lighting/hue/\(targetAction)") else { return }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.timeoutInterval = 4.0
            do {
                let (data, _) = try await URLSession.shared.data(for: req)
                var nextEnabled = targetOn
                var paired = self.huePaired
                var ip = self.hueBridgeIp
                var lightsOn = targetOn
                var roomName = self.hueRoomName
                var lightCount = self.hueLightCount
                if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    if let enabled = obj["enabled"] as? Bool { nextEnabled = enabled }
                    if let p = obj["paired"] as? Bool { paired = p }
                    if let bIp = obj["bridgeIp"] as? String { ip = bIp }
                    if let lOn = obj["lightsOn"] as? Bool { lightsOn = lOn }
                    if let rn = obj["targetRoomName"] as? String, !rn.isEmpty { roomName = rn }
                    if let lc = obj["targetLightCount"] as? Int, lc > 0 { lightCount = lc }
                }
                let finalState = nextEnabled
                let finalPaired = paired
                let finalIp = ip
                let finalLightsOn = lightsOn
                let finalRoom = roomName
                let finalCount = lightCount
                await MainActor.run {
                    self.lightingEnabled = finalState
                    self.huePaired = finalPaired
                    self.hueBridgeIp = finalIp
                    self.hueLightsOn = finalLightsOn
                    self.hueRoomName = finalRoom
                    self.hueLightCount = finalCount
                    self.statusBanner = finalState
                        ? "💡 Philips Hue is now ON (Synced across Launcher, Console & Pad Deck)"
                        : "🌑 Philips Hue is now OFF"
                    self.appendLog("[Philips Hue] Set to \(finalState ? "ON" : "OFF")")
                    self.onMenuBarPreferenceChanged?()
                }
            } catch {
                await MainActor.run {
                    self.statusBanner = "⚠️ Could not reach Bridge (:8080) to toggle Philips Hue."
                    self.appendLog("[Philips Hue] Toggle error: \(error.localizedDescription)")
                }
            }
        }
    }

    func toggleDmxLighting() {
        let targetAction = dmxEnabled ? "off" : "on"
        if !bridgeOnline {
            ensureBridgeStarted()
        }
        statusBanner = targetAction == "on" ? "🎛️ Enabling DMX / SoundSwitch output..." : "🌑 Setting DMX / SoundSwitch to Standby..."
        appendLog("[DMX/SoundSwitch] Requesting DMX \(targetAction.uppercased()) via Bridge :8080...")

        Task {
            for _ in 0..<20 {
                if Self.isPortOpen(port: 8080) { break }
                try? await Task.sleep(nanoseconds: 200_000_000)
            }
            guard let url = URL(string: "http://127.0.0.1:8080/api/lighting/dmx/\(targetAction)") else { return }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.timeoutInterval = 4.0
            do {
                let (data, _) = try await URLSession.shared.data(for: req)
                var nextEnabled = (targetAction == "on")
                var conn = self.dmxConnected
                var ss = self.dmxSoundSwitchRunning
                var label = self.dmxInterfaceLabel
                if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    if let enabled = obj["enabled"] as? Bool { nextEnabled = enabled }
                    if let c = obj["connected"] as? Bool { conn = c }
                    if let s = obj["soundSwitchRunning"] as? Bool { ss = s }
                    if let l = obj["interfaceLabel"] as? String, !l.isEmpty { label = l }
                }
                let finalState = nextEnabled
                let finalConn = conn
                let finalSs = ss
                let finalLabel = label
                await MainActor.run {
                    self.dmxEnabled = finalState
                    self.dmxConnected = finalConn
                    self.dmxSoundSwitchRunning = finalSs
                    self.dmxInterfaceLabel = finalLabel
                    self.statusBanner = finalState
                        ? "🎛️ DMX / SoundSwitch is LIVE (\(finalLabel))"
                        : "🌑 DMX / SoundSwitch is now STANDBY"
                    self.appendLog("[DMX/SoundSwitch] Set to \(finalState ? "LIVE" : "STANDBY")")
                    self.onMenuBarPreferenceChanged?()
                }
            } catch {
                await MainActor.run {
                    self.statusBanner = "⚠️ Could not reach Bridge (:8080) to toggle DMX / SoundSwitch."
                    self.appendLog("[DMX/SoundSwitch] Toggle error: \(error.localizedDescription)")
                }
            }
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

    func launchMode(_ modeId: String, hideConsole: Bool = false) {
        let target = mode(for: modeId)
        activeModeId = target.id
        isLaunching = true
        statusBanner = "🚀 Launching \(target.shortTitle)..."
        appendLog("Launching mode: \(target.shortTitle)\(hideConsole ? " (Console Hidden)" : "")")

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
                self.openDisplayForMode(target, hideConsole: hideConsole)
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
                req.timeoutInterval = 10.0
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
                let isStillOpen = Self.isPortOpen(port: 8080)
                await MainActor.run {
                    self.checkPorts()
                    self.appendLog("[Scanner Error] Scan request failed: \(error.localizedDescription)")
                    self.statusBanner = isStillOpen
                        ? "⚠️ Scan timed out — bridge is online, try again"
                        : "⚠️ Scanner error: bridge offline (:8080)"
                }
            }
        }
    }

    func setPreferredBrowser(_ browser: String) {
        config.preferredBrowser = browser
        saveConfig()
        let label = browser == "chrome" ? "Google Chrome" : (browser == "safari" ? "Safari" : "System Default")
        statusBanner = "🌐 Browser set to \(label)\(config.launchFullscreen ? " (Full Screen)" : "")"
    }

    func setLaunchFullscreen(_ enabled: Bool) {
        config.launchFullscreen = enabled
        saveConfig()
        statusBanner = enabled ? "⛶ Full Screen launch enabled" : "🪟 Normal window launch enabled"
    }

    func copyOBSUrlAndPrepare() {
        ensureBridgeStarted()
        ensureViteStarted()
        let obsUrl = "http://localhost:5173/?mode=obs"
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(obsUrl, forType: .string)
        appendLog("[OBS] Services started & copied OBS URL to clipboard: \(obsUrl)")
        statusBanner = "📡 Copied OBS URL (\(obsUrl)) & started services!"
    }

    func launchInBrowser(_ browser: String) {
        config.preferredBrowser = browser
        saveConfig()
        launchMode(config.defaultMode, hideConsole: true)
    }

    func refreshPadDeckLanUrl() {
        Task.detached {
            guard let url = URL(string: "http://localhost:8080/api/vfx/status") else { return }
            var req = URLRequest(url: url)
            req.timeoutInterval = 2.0
            if let (data, _) = try? await URLSession.shared.data(for: req),
               let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let resolved = json["padUrl"] as? String,
               !resolved.isEmpty {
                await MainActor.run {
                    self.padDeckLanUrl = resolved
                }
            }
        }
    }

    func copyPadDeckLanUrl() {
        ensureBridgeStarted()
        refreshPadDeckLanUrl()
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(padDeckLanUrl, forType: .string)
        appendLog("[PadDeck] Copied iPad Touch Deck URL to clipboard: \(padDeckLanUrl)")
        statusBanner = "📱 Copied iPad Touch Deck URL (\(padDeckLanUrl))!"
    }

    func openPadDeckInBrowser(_ browser: String) {
        ensureBridgeStarted()
        let targetUrl = "http://localhost:8080/pad"
        let prevBrowser = config.preferredBrowser
        config.preferredBrowser = browser
        let openAction = {
            self.openURLInPreferredBrowser(targetUrl, fullscreenOverride: false)
            self.config.preferredBrowser = prevBrowser
            let label = browser == "chrome" ? "Google Chrome" : (browser == "safari" ? "Safari" : "Browser")
            self.statusBanner = "📱 Opened 16-Pad Touch Deck in \(label) (\(targetUrl))"
        }
        if bridgeOnline {
            openAction()
        } else {
            statusBanner = "⚡ Starting Hardware Bridge (:8080) for Touch Pad Deck..."
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
                self.checkPorts()
                self.refreshPadDeckLanUrl()
                openAction()
            }
        }
    }

    func openConsoleTab() {
        ensureViteStarted()
        ensureBridgeStarted()
        requestedConsoleTabNonce += 1
        resizeLauncherWindowForTab(4)
        statusBanner = "🎛️ Opened Detached Studio Console inside Launcher Console tab (:5173/?mode=controller)"
    }

    func resizeLauncherWindowForTab(_ tab: Int) {
        guard let win = NSApp.windows.first(where: { $0.title.contains("DJ VFX Studio") }) else { return }
        let visibleFrame = (win.screen ?? NSScreen.main)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)

        let desiredW: CGFloat
        let desiredH: CGFloat
        if tab == 4 || tab == 1 || tab == 2 || tab == 5 || tab == 6 {
            // Spacious studio layout for Detached Console, Flight Deck, Touch Pad Deck, Stats & OBS Ticker
            desiredW = min(1320, visibleFrame.width - 36)
            desiredH = min(940, visibleFrame.height - 36)
        } else {
            desiredW = min(1080, visibleFrame.width - 48)
            desiredH = min(720, visibleFrame.height - 48)
        }

        // Only expand if current window is smaller than desired (never annoyingly shrink if user maximized it!)
        let cur = win.frame
        let nextW = (tab == 4 || tab == 1 || tab == 2 || tab == 5 || tab == 6) ? max(cur.width, desiredW) : cur.width
        let nextH = (tab == 4 || tab == 1 || tab == 2 || tab == 5 || tab == 6) ? max(cur.height, desiredH) : cur.height
        if abs(nextW - cur.width) < 4 && abs(nextH - cur.height) < 4 { return }

        let nextX = max(visibleFrame.minX + 12, min(cur.midX - nextW * 0.5, visibleFrame.maxX - nextW - 12))
        let nextY = max(visibleFrame.minY + 12, min(cur.midY - nextH * 0.5, visibleFrame.maxY - nextH - 12))
        let targetFrame = NSRect(x: nextX, y: nextY, width: nextW, height: nextH)
        win.setFrame(targetFrame, display: true, animate: true)
    }

    func fitLauncherWindowToScreen() {
        guard let win = NSApp.windows.first(where: { $0.title.contains("DJ VFX Studio") }) else { return }
        let visibleFrame = (win.screen ?? NSScreen.main)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let targetFrame = visibleFrame.insetBy(dx: 16, dy: 16)
        win.setFrame(targetFrame, display: true, animate: true)
    }

    func openConsoleInSeparateWindow(_ browser: String? = nil) {
        ensureViteStarted()
        ensureBridgeStarted()
        let targetUrl = "http://localhost:5173/?mode=controller"
        let prevBrowser = config.preferredBrowser
        if let forced = browser, !forced.isEmpty {
            config.preferredBrowser = forced
        }
        let openAction = {
            self.openURLInPreferredBrowser(targetUrl, fullscreenOverride: false)
            self.config.preferredBrowser = prevBrowser
            let activeLabel = (browser ?? prevBrowser) == "safari" ? "Safari" : "Google Chrome"
            self.statusBanner = "🪟 Opened Detached Master Console in \(activeLabel) (\(targetUrl))"
        }
        if viteOnline {
            openAction()
        } else {
            statusBanner = "⚡ Starting Vite Visualizer (:5173) for Detached Console..."
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                self.checkPorts()
                openAction()
            }
        }
    }

    /// Native in-process macOS Accessibility (AXUIElement) window mover + Full Screen controller.
    /// Runs directly inside DJ VFX Launcher using ApplicationServices — ZERO System Events AppleScript,
    /// ZERO -1743 Automation TCC blocks, works identically for both Google Chrome & Safari!
    private nonisolated func moveAndFullScreenWindowNativeAX(
        bundleId: String,
        appName: String,
        delaySec: Double,
        bLeft: Int,
        bTop: Int,
        bRight: Int,
        bBottom: Int,
        enterFullScreen: Bool,
        targetPid: pid_t? = nil
    ) -> String {
        if delaySec > 0 {
            Thread.sleep(forTimeInterval: delaySec)
        }

        let targetW = max(640, bRight - bLeft)
        let targetH = max(420, bBottom - bTop)

        // Helper: read AXFullScreen boolean from a window
        func isWindowFullScreen(_ win: AXUIElement) -> Bool {
            var val: CFTypeRef?
            let err = AXUIElementCopyAttributeValue(win, "AXFullScreen" as CFString, &val)
            if err == .success, let num = val as? NSNumber {
                return num.boolValue
            }
            return false
        }

        // Helper: read CGPoint window origin
        func getWindowOrigin(_ win: AXUIElement) -> CGPoint? {
            var val: CFTypeRef?
            if AXUIElementCopyAttributeValue(win, kAXPositionAttribute as CFString, &val) == .success,
               let axVal = val, CFGetTypeID(axVal) == AXValueGetTypeID() {
                var pt = CGPoint.zero
                if AXValueGetValue(axVal as! AXValue, .cgPoint, &pt) {
                    return pt
                }
            }
            return nil
        }

        // Helper: read window title
        func getWindowTitle(_ win: AXUIElement) -> String {
            var val: CFTypeRef?
            if AXUIElementCopyAttributeValue(win, kAXTitleAttribute as CFString, &val) == .success,
               let str = val as? String {
                return str
            }
            return ""
        }

        // Fallback window move via browser's own AppleScript if Accessibility is not yet trusted
        if !AXIsProcessTrusted() {
            if let pid = targetPid {
                // Dedicated Chrome instance already launched directly at target display coordinates & fullscreen state
                NSRunningApplication(processIdentifier: pid)?.activate(options: [.activateAllWindows])
                return enterFullScreen ? "FS_OK" : "MOVED"
            }
            let boundsOnlyScript = """
            tell application "\(appName)"
                activate
                try
                    set bounds of front window to {\(bLeft), \(bTop), \(bRight), \(bBottom)}
                end try
            end tell
            """
            _ = runAppleScriptSync(boundsOnlyScript)
            return enterFullScreen ? "FS_NEED_AX" : "MOVED"
        }

        let resolvedApp: NSRunningApplication?
        if let pid = targetPid {
            resolvedApp = NSRunningApplication(processIdentifier: pid)
        } else {
            resolvedApp = NSRunningApplication.runningApplications(withBundleIdentifier: bundleId).first
        }
        guard let app = resolvedApp else {
            return "FS_ERR:AppNotRunning"
        }

        app.activate(options: [.activateAllWindows])
        let pid = app.processIdentifier
        let axApp = AXUIElementCreateApplication(pid)

        // Find the DJ VFX Studio window (poll briefly for freshly spawned browser windows)
        var targetWin: AXUIElement? = nil
        for _ in 0..<15 {
            var windowsRef: CFTypeRef?
            if AXUIElementCopyAttributeValue(axApp, kAXWindowsAttribute as CFString, &windowsRef) == .success,
               let wins = windowsRef as? [AXUIElement], !wins.isEmpty {
                if let vfxWin = wins.first(where: {
                    let t = getWindowTitle($0)
                    return t.localizedCaseInsensitiveContains("DJ VFX") || t.localizedCaseInsensitiveContains("localhost:5173")
                }) {
                    targetWin = vfxWin
                    break
                }
                if targetWin == nil {
                    targetWin = wins.first
                }
            }
            if targetWin == nil {
                var focusedRef: CFTypeRef?
                if AXUIElementCopyAttributeValue(axApp, kAXFocusedWindowAttribute as CFString, &focusedRef) == .success,
                   let focused = focusedRef {
                    targetWin = (focused as! AXUIElement)
                }
            }
            if targetWin != nil { break }
            Thread.sleep(forTimeInterval: 0.12)
        }
        guard let win = targetWin else {
            return "FS_ERR:NoWindow"
        }

        // Raise & focus target window
        AXUIElementPerformAction(win, kAXRaiseAction as CFString)
        AXUIElementSetAttributeValue(win, kAXMainAttribute as CFString, kCFBooleanTrue)

        // Helper: poll until Full Screen state reaches expected value
        func waitForFullScreenState(_ expected: Bool, maxSeconds: Double) -> Bool {
            let steps = max(1, Int((maxSeconds / 0.10).rounded()))
            for _ in 0..<steps {
                Thread.sleep(forTimeInterval: 0.10)
                if isWindowFullScreen(win) == expected { return true }
            }
            return isWindowFullScreen(win) == expected
        }

        // Check if already Full Screen
        let currentlyFS = isWindowFullScreen(win)
        if currentlyFS {
            if enterFullScreen, let origin = getWindowOrigin(win) {
                let onTarget = Int(origin.x) >= (bLeft - 80) && Int(origin.x) < (bRight - 40)
                    && Int(origin.y) >= (bTop - 80) && Int(origin.y) < (bBottom - 40)
                if onTarget {
                    return "FS_ALREADY"
                }
            }
            // Exit Full Screen reliably (3-stage exit matching Chrome & Safari quirks) before moving/resizing
            AXUIElementSetAttributeValue(win, "AXFullScreen" as CFString, kCFBooleanFalse)
            if !waitForFullScreenState(false, maxSeconds: 0.85) {
                var exitBtnRef: CFTypeRef?
                if AXUIElementCopyAttributeValue(win, "AXFullScreenButton" as CFString, &exitBtnRef) == .success,
                   let exitBtn = exitBtnRef {
                    AXUIElementPerformAction(exitBtn as! AXUIElement, kAXPressAction as CFString)
                    _ = waitForFullScreenState(false, maxSeconds: 0.90)
                }
            }
            if isWindowFullScreen(win) {
                if let src = CGEventSource(stateID: .hidSystemState),
                   let keyDown = CGEvent(keyboardEventSource: src, virtualKey: 0x03, keyDown: true),
                   let keyUp = CGEvent(keyboardEventSource: src, virtualKey: 0x03, keyDown: false) {
                    keyDown.flags = [.maskControl, .maskCommand]
                    keyUp.flags = [.maskControl, .maskCommand]
                    keyDown.postToPid(pid)
                    Thread.sleep(forTimeInterval: 0.04)
                    keyUp.postToPid(pid)
                    _ = waitForFullScreenState(false, maxSeconds: 0.90)
                }
            }
            Thread.sleep(forTimeInterval: 0.25)
        }

        // Move & size window directly onto the exact target display using native AXPosition + AXSize
        var pos = CGPoint(x: Double(bLeft), y: Double(bTop))
        if let posVal = AXValueCreate(.cgPoint, &pos) {
            AXUIElementSetAttributeValue(win, kAXPositionAttribute as CFString, posVal)
        }
        var sz = CGSize(width: Double(targetW), height: Double(targetH))
        if let szVal = AXValueCreate(.cgSize, &sz) {
            AXUIElementSetAttributeValue(win, kAXSizeAttribute as CFString, szVal)
        }
        // Re-assert position after size in case macOS clamped across displays during resize
        if let posVal2 = AXValueCreate(.cgPoint, &pos) {
            AXUIElementSetAttributeValue(win, kAXPositionAttribute as CFString, posVal2)
        }

        if !enterFullScreen {
            return "MOVED"
        }

        // Give macOS a brief beat to bind the window to the target monitor (e.g. Philips UHDTV) before Full Screen
        Thread.sleep(forTimeInterval: 0.35)
        app.activate(options: [.activateAllWindows])
        AXUIElementPerformAction(win, kAXRaiseAction as CFString)

        // Stage 1: Native AXFullScreenButton press (green traffic-light button — most reliable on Chrome & Safari!)
        var fsBtnRef: CFTypeRef?
        if AXUIElementCopyAttributeValue(win, "AXFullScreenButton" as CFString, &fsBtnRef) == .success,
           let fsBtn = fsBtnRef {
            AXUIElementPerformAction(fsBtn as! AXUIElement, kAXPressAction as CFString)
            Thread.sleep(forTimeInterval: 0.45)
            if isWindowFullScreen(win) {
                return "FS_OK"
            }
        }

        // Stage 2: Direct AXFullScreen = true attribute write
        AXUIElementSetAttributeValue(win, "AXFullScreen" as CFString, kCFBooleanTrue)
        Thread.sleep(forTimeInterval: 0.40)
        if isWindowFullScreen(win) {
            return "FS_OK"
        }

        // Stage 3: Native CGEvent Control+Command+F posted directly to browser PID (zero System Events!)
        if let src = CGEventSource(stateID: .hidSystemState),
           let keyDown = CGEvent(keyboardEventSource: src, virtualKey: 0x03, keyDown: true),
           let keyUp = CGEvent(keyboardEventSource: src, virtualKey: 0x03, keyDown: false) {
            keyDown.flags = [.maskControl, .maskCommand]
            keyUp.flags = [.maskControl, .maskCommand]
            keyDown.postToPid(pid)
            Thread.sleep(forTimeInterval: 0.04)
            keyUp.postToPid(pid)
            Thread.sleep(forTimeInterval: 0.40)
            if isWindowFullScreen(win) {
                return "FS_OK"
            }
        }

        return "FS_ATTEMPTED"
    }

    private func handleFullScreenScriptResult(_ result: String, browserLabel: String, targetDispLabel: String) {
        if result == "FS_OK" || result == "FS_ALREADY" {
            accessibilityGranted = true
            appendLog("[Browser] ✅ \(browserLabel) Full Screen active on \(targetDispLabel)")
            statusBanner = "⛶ \(browserLabel) Full Screen on \(targetDispLabel)"
        } else if result == "FS_NEED_AX" {
            accessibilityGranted = false
            appendLog("[Browser] ⚠️ macOS Accessibility needed to auto-enter Full Screen for \(browserLabel) — open Setup tab to enable.")
            statusBanner = "🛡️ Enable Accessibility (Setup tab) so \(browserLabel) auto-enters Full Screen"
        } else if result == "MOVED" {
            appendLog("[Browser] 🪟 Positioned \(browserLabel) on \(targetDispLabel)")
        } else if result.hasPrefix("FS_ERR:") || result == "FS_ATTEMPTED" {
            appendLog("[Browser] Full Screen notice (\(browserLabel)): \(result)")
        }
    }

    private nonisolated func dedicatedChromeProfileRoot() -> String {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        return "\(home)/Library/Application Support/DJ-VFX-Studio"
    }

    private nonisolated func dedicatedChromeProfileDir(for urlString: String) -> String {
        let lower = urlString.lowercased()
        let root = dedicatedChromeProfileRoot()
        if lower.contains("/pad") {
            return "\(root)/ChromeProfile-Pad"
        }
        if lower.contains("mode=controller") || lower.contains("flight-deck.html") || lower.contains("site-stats.html") {
            return "\(root)/ChromeProfile-Console"
        }
        return "\(root)/ChromeProfile-Stage"
    }

    private nonisolated func findDedicatedChromePids(profileDir: String) -> [pid_t] {
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/bin/ps")
        proc.arguments = ["-axo", "pid=,args="]
        let outPipe = Pipe()
        proc.standardOutput = outPipe
        proc.standardError = FileHandle.nullDevice
        do {
            try proc.run()
            let data = outPipe.fileHandleForReading.readDataToEndOfFile()
            proc.waitUntilExit()
            guard let text = String(data: data, encoding: .utf8) else { return [] }
            let marker = "--user-data-dir=\(profileDir)"
            var pids: [pid_t] = []
            for rawLine in text.split(separator: "\n") {
                let line = rawLine.trimmingCharacters(in: .whitespaces)
                guard line.contains("Google Chrome.app/Contents/MacOS/Google Chrome"),
                      line.contains(marker),
                      !line.contains("--type=") else { continue }
                if let firstTok = line.split(separator: " ", maxSplits: 1).first,
                   let pid = pid_t(firstTok) {
                    pids.append(pid)
                }
            }
            return pids
        } catch {
            return []
        }
    }

    @discardableResult
    private nonisolated func terminateDedicatedChrome(profileDir: String) -> Int {
        let pids = findDedicatedChromePids(profileDir: profileDir)
        if !pids.isEmpty {
            for pid in pids {
                kill(pid, SIGTERM)
            }
            // Wait briefly for graceful shutdown so Chrome releases SingletonLock cleanly
            for _ in 0..<15 {
                Thread.sleep(forTimeInterval: 0.08)
                if findDedicatedChromePids(profileDir: profileDir).isEmpty { break }
            }
            let survivors = findDedicatedChromePids(profileDir: profileDir)
            for pid in survivors {
                kill(pid, SIGKILL)
            }
            if !survivors.isEmpty {
                Thread.sleep(forTimeInterval: 0.15)
            }
        }
        // Clear any stale Singleton lock files if no process owns this profile
        if findDedicatedChromePids(profileDir: profileDir).isEmpty {
            let fm = FileManager.default
            for lockName in ["SingletonLock", "SingletonSocket", "SingletonCookie"] {
                let lockPath = "\(profileDir)/\(lockName)"
                if fm.fileExists(atPath: lockPath) || ((try? fm.attributesOfItem(atPath: lockPath)) != nil) {
                    try? fm.removeItem(atPath: lockPath)
                }
            }
        }
        return pids.count
    }

    private nonisolated func prepareChromeProfileForLaunch(
        profileDir: String,
        bLeft: Int,
        bTop: Int,
        bRight: Int,
        bBottom: Int
    ) {
        let fm = FileManager.default
        let defaultDir = "\(profileDir)/Default"
        try? fm.createDirectory(atPath: defaultDir, withIntermediateDirectories: true)
        let prefsPath = "\(defaultDir)/Preferences"

        var json: [String: Any] = [:]
        if fm.fileExists(atPath: prefsPath),
           let data = try? Data(contentsOf: URL(fileURLWithPath: prefsPath)),
           let parsed = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            json = parsed
        }

        // Disable Chrome's macOS "Always Show Toolbar in Full Screen" so the URL bar & tabs NEVER reappear
        // and seed exact target external display window_placement so Chrome opens straight on that monitor!
        var browserDict = (json["browser"] as? [String: Any]) ?? [:]
        browserDict["show_fullscreen_toolbar"] = false
        browserDict["window_placement"] = [
            "left": bLeft,
            "top": bTop,
            "right": bRight,
            "bottom": bBottom,
            "maximized": true,
            "work_area_left": bLeft,
            "work_area_top": bTop,
            "work_area_right": bRight,
            "work_area_bottom": bBottom
        ]
        json["browser"] = browserDict

        var profileDict = (json["profile"] as? [String: Any]) ?? [:]
        profileDict["exit_type"] = "Normal"
        profileDict["exited_cleanly"] = true
        json["profile"] = profileDict

        if let updated = try? JSONSerialization.data(withJSONObject: json) {
            try? updated.write(to: URL(fileURLWithPath: prefsPath), options: .atomic)
        }
    }

    func openURLInPreferredBrowser(_ urlString: String, fullscreenOverride: Bool? = nil) {
        let useFullscreen = fullscreenOverride ?? config.launchFullscreen
        let browser = config.preferredBrowser
        let targetDisp = activeTargetDisplay
        let fullLeft = targetDisp?.boundsLeft ?? 0
        let fullTop = targetDisp?.boundsTop ?? 0
        let fullRight = targetDisp?.boundsRight ?? Int((NSScreen.main?.frame.width ?? 1920).rounded())
        let fullBottom = targetDisp?.boundsBottom ?? Int((NSScreen.main?.frame.height ?? 1080).rounded())
        let bLeft = useFullscreen ? fullLeft : (targetDisp?.visibleLeft ?? fullLeft)
        let bTop = useFullscreen ? fullTop : (targetDisp?.visibleTop ?? max(fullTop, 33))
        let bRight = useFullscreen ? fullRight : (targetDisp?.visibleRight ?? fullRight)
        let bBottom = useFullscreen ? fullBottom : (targetDisp?.visibleBottom ?? fullBottom)
        let targetW = max(800, bRight - bLeft)
        let targetH = max(540, bBottom - bTop)
        let targetDispLabel = targetDisp.map { "\($0.name) (\($0.resolutionLabel))" } ?? "Primary Display"
        let escapedUrl = urlString.replacingOccurrences(of: "\"", with: "\\\"")

        if browser == "chrome" {
            let chromeAppPath = "/Applications/Google Chrome.app"
            guard FileManager.default.fileExists(atPath: chromeAppPath) else {
                appendLog("[Browser] ⚠️ Google Chrome not found at \(chromeAppPath) — falling back to system default browser")
                if let url = URL(string: urlString) {
                    NSWorkspace.shared.open(url)
                }
                return
            }

            let profileDir = dedicatedChromeProfileDir(for: urlString)

            Task.detached {
                // Close any previous DJ VFX Chrome window for this role (never touches personal Chrome tabs!)
                _ = self.terminateDedicatedChrome(profileDir: profileDir)

                try? FileManager.default.createDirectory(atPath: profileDir, withIntermediateDirectories: true)
                self.prepareChromeProfileForLaunch(
                    profileDir: profileDir,
                    bLeft: bLeft,
                    bTop: bTop,
                    bRight: bRight,
                    bBottom: bBottom
                )

                // Launch an isolated Chrome window via LaunchServices (`open -na`) directly on the exact target display.
                // For Full Screen Stage mode (`useFullscreen`), use `--app=<url>` + `--kiosk` so BOTH the Chrome URL/tab bar
                // AND the macOS Menu Bar + Dock are completely hidden on external screens (zero Accessibility required!).
                var openArgs: [String] = [
                    "-na", "Google Chrome",
                    "--args",
                    "--user-data-dir=\(profileDir)",
                    "--no-first-run",
                    "--no-default-browser-check",
                    "--use-mock-keychain",
                    "--disable-session-crashed-bubble",
                    "--disable-features=ChromeWhatsNewUI",
                    "--autoplay-policy=no-user-gesture-required",
                    "--window-position=\(bLeft),\(bTop)",
                    "--window-size=\(targetW),\(targetH)"
                ]
                if useFullscreen {
                    openArgs.append("--kiosk")
                    openArgs.append("--app=\(urlString)")
                } else {
                    openArgs.append("--new-window")
                    openArgs.append(urlString)
                }

                let openProc = Process()
                openProc.executableURL = URL(fileURLWithPath: "/usr/bin/open")
                openProc.arguments = openArgs
                openProc.standardOutput = FileHandle.nullDevice
                openProc.standardError = FileHandle.nullDevice
                do {
                    try openProc.run()
                    openProc.waitUntilExit()
                } catch {
                    await MainActor.run {
                        self.appendLog("[Browser] ⚠️ Failed to launch Google Chrome: \(error.localizedDescription)")
                        self.statusBanner = "⚠️ Failed to launch Google Chrome"
                    }
                    return
                }

                // Wait briefly for the dedicated Chrome instance PID so we can bring it to front (and refine via AX if trusted)
                var spawnedPid: pid_t? = nil
                for _ in 0..<25 {
                    if let pid = self.findDedicatedChromePids(profileDir: profileDir).first {
                        spawnedPid = pid
                        break
                    }
                    Thread.sleep(forTimeInterval: 0.10)
                }

                await MainActor.run {
                    if let pid = spawnedPid {
                        NSRunningApplication(processIdentifier: pid)?.activate(options: [.activateAllWindows])
                    }
                    self.appendLog("[Browser] ✅ Opened Google Chrome on \(targetDispLabel)\(useFullscreen ? " (Full Screen)" : " (Windowed)"): \(urlString)")
                    self.statusBanner = "🌐 Google Chrome live on \(targetDispLabel)\(useFullscreen ? " (Full Screen)" : " (Windowed)")"
                }

                if let pid = spawnedPid {
                    // Gently ensure exact bounds / full screen on this exact VFX Chrome PID (never touches personal Chrome)
                    let fsRes = self.moveAndFullScreenWindowNativeAX(
                        bundleId: "com.google.Chrome",
                        appName: "Google Chrome",
                        delaySec: useFullscreen ? 0.90 : 0.55,
                        bLeft: bLeft,
                        bTop: bTop,
                        bRight: bRight,
                        bBottom: bBottom,
                        enterFullScreen: useFullscreen,
                        targetPid: pid
                    )
                    await MainActor.run {
                        NSRunningApplication(processIdentifier: pid)?.activate(options: [.activateAllWindows])
                        self.handleFullScreenScriptResult(fsRes, browserLabel: "Google Chrome", targetDispLabel: targetDispLabel)
                    }
                }
            }
            return
        } else if browser == "safari" {
            // Open directly via macOS `open -a Safari` (guaranteed even if Apple Events isn't approved yet)
            let openProc = Process()
            openProc.executableURL = URL(fileURLWithPath: "/usr/bin/open")
            openProc.arguments = ["-a", "Safari", urlString]
            try? openProc.run()

            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                NSRunningApplication
                    .runningApplications(withBundleIdentifier: "com.apple.Safari")
                    .first?
                    .activate(options: [.activateAllWindows])
            }

            Task.detached {
                let fsRes = self.moveAndFullScreenWindowNativeAX(
                    bundleId: "com.apple.Safari",
                    appName: "Safari",
                    delaySec: 0.70,
                    bLeft: bLeft,
                    bTop: bTop,
                    bRight: bRight,
                    bBottom: bBottom,
                    enterFullScreen: useFullscreen
                )
                await MainActor.run {
                    self.handleFullScreenScriptResult(fsRes, browserLabel: "Safari", targetDispLabel: targetDispLabel)
                }
            }
            appendLog("[Browser] Opened Safari on \(targetDispLabel)\(useFullscreen ? " (Full Screen)" : ""): \(escapedUrl)")
            return
        }

        if let url = URL(string: urlString) {
            NSWorkspace.shared.open(url)
            appendLog("[Browser] Opened System Default browser: \(urlString)")
        }
    }

    private func normalizeBrowserURL(_ raw: String) -> String {
        var trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        while trimmed.count > 1 && trimmed.hasSuffix("/") {
            trimmed.removeLast()
        }
        return trimmed
    }

    private nonisolated func runAppleScriptSync(_ source: String) -> String {
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
        proc.arguments = ["-e", source]
        let outPipe = Pipe()
        proc.standardOutput = outPipe
        proc.standardError = FileHandle.nullDevice
        do {
            try proc.run()
            proc.waitUntilExit()
            let data = outPipe.fileHandleForReading.readDataToEndOfFile()
            return (String(data: data, encoding: .utf8) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        } catch {
            return ""
        }
    }

    private func runAppleScriptAsync(_ source: String) {
        Task.detached {
            _ = self.runAppleScriptSync(source)
        }
    }

    /// Synchronously closes all DJ VFX Studio browser tabs (:5173 & :8080) in Google Chrome & Safari without touching personal tabs.
    @discardableResult
    private nonisolated func closeVfxBrowserTabsNow(chromeRunning: Bool, safariRunning: Bool) -> Int {
        var totalClosed = 0

        // 1. Cleanly close any dedicated DJ VFX Chrome instances (zero Automation permission needed, never touches personal Chrome)
        let profRoot = dedicatedChromeProfileRoot()
        for sub in ["ChromeProfile-Stage", "ChromeProfile-Console", "ChromeProfile-Pad"] {
            totalClosed += terminateDedicatedChrome(profileDir: "\(profRoot)/\(sub)")
        }

        if chromeRunning {
            let chromeCloseScript = """
            set closedCount to 0
            tell application "Google Chrome"
                repeat with wIdx from (count of windows) to 1 by -1
                    set w to window wIdx
                    repeat with tIdx from (count of tabs of w) to 1 by -1
                        try
                            set u to (URL of tab tIdx of w) as text
                            if (u starts with "http://localhost:5173") or (u starts with "http://127.0.0.1:5173") or (u starts with "http://localhost:8080") or (u starts with "http://127.0.0.1:8080") then
                                close tab tIdx of w
                                set closedCount to closedCount + 1
                            end if
                        end try
                    end repeat
                end repeat
            end tell
            return closedCount as text
            """
            let out = self.runAppleScriptSync(chromeCloseScript)
            totalClosed += Int(out) ?? 0
        }

        if safariRunning {
            let safariCloseScript = """
            set closedCount to 0
            tell application "Safari"
                repeat with wIdx from (count of windows) to 1 by -1
                    set w to window wIdx
                    repeat with tIdx from (count of tabs of w) to 1 by -1
                        try
                            set u to (URL of tab tIdx of w) as text
                            if (u starts with "http://localhost:5173") or (u starts with "http://127.0.0.1:5173") or (u starts with "http://localhost:8080") or (u starts with "http://127.0.0.1:8080") then
                                close tab tIdx of w
                                set closedCount to closedCount + 1
                            end if
                        end try
                    end repeat
                end repeat
            end tell
            return closedCount as text
            """
            let out = self.runAppleScriptSync(safariCloseScript)
            totalClosed += Int(out) ?? 0
        }

        return totalClosed
    }

    /// Closes all DJ VFX Studio browser tabs (:5173 & :8080) in Google Chrome & Safari without touching personal tabs.
    func closeVfxBrowserSessions(completion: ((Int) -> Void)? = nil) {
        let chromeRunning = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.google.Chrome").isEmpty
        let safariRunning = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Safari").isEmpty
        guard chromeRunning || safariRunning else {
            completion?(0)
            return
        }

        Task.detached {
            let finalClosed = self.closeVfxBrowserTabsNow(chromeRunning: chromeRunning, safariRunning: safariRunning)
            await MainActor.run {
                if finalClosed > 0 {
                    self.appendLog("[Browser] Closed \(finalClosed) DJ VFX Studio browser session tab(s) (personal tabs preserved).")
                }
                completion?(finalClosed)
            }
        }
    }

    /// Rescues and moves any DJ VFX Studio web windows (:5173 / :8080) open in Google Chrome or Safari
    /// onto the primary macOS display (even if stranded in Full Screen on a switched-off external monitor).
    func moveVfxBrowserScreensToPrimaryDisplay() {
        let chromeRunning = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.google.Chrome").isEmpty
        let safariRunning = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Safari").isEmpty
        guard chromeRunning || safariRunning else {
            statusBanner = "🖥️ No Chrome or Safari VFX windows are currently open."
            appendLog("[Display] No running Chrome or Safari browser found.")
            return
        }

        // Primary display (origin 0,0 — the display with the macOS Menu Bar)
        let primaryScreen = NSScreen.screens.first ?? NSScreen.main
        let pFrame = primaryScreen?.frame ?? NSRect(x: 0, y: 0, width: 1728, height: 1117)
        let pVisible = primaryScreen?.visibleFrame ?? pFrame
        let topInset = max(28, Int(pFrame.height - (pVisible.origin.y + pVisible.height)))
        let pWidth = Int(pFrame.width)
        let pHeight = Int(pFrame.height)
        let screenName = primaryScreen?.localizedName ?? "Primary Display"

        statusBanner = "🖥️ Moving DJ VFX web screens to \(screenName)..."
        appendLog("[Display] Moving DJ VFX Studio Chrome/Safari windows onto \(screenName) ({0, \(topInset), \(pWidth), \(pHeight)})...")

        Task.detached {
            var movedTotal = 0

            if chromeRunning {
                let chromeMoveScript = """
                set exitedFs to false
                try
                    tell application "System Events"
                        tell process "Google Chrome"
                            repeat with sw in windows
                                try
                                    if (value of attribute "AXFullScreen" of sw) is true then
                                        set wName to (name of sw) as text
                                        if wName contains "DJ VFX" or wName contains "localhost:5173" or wName contains "localhost:8080" or wName contains "Flight Deck" or wName contains "Pad Deck" then
                                            set value of attribute "AXFullScreen" of sw to false
                                            set exitedFs to true
                                        end if
                                    end if
                                end try
                            end repeat
                        end tell
                    end tell
                end try
                if exitedFs then delay 0.85

                set movedCount to 0
                tell application "Google Chrome"
                    set allIds to id of every window
                    repeat with rawId in allIds
                        set wid to (contents of rawId)
                        try
                            set w to window id wid
                            set hasVfx to false
                            set vfxTabIdx to 1
                            repeat with tIdx from 1 to (count of tabs of w)
                                set u to (URL of tab tIdx of w) as text
                                if (u starts with "http://localhost:5173") or (u starts with "http://127.0.0.1:5173") or (u starts with "http://localhost:8080") or (u starts with "http://127.0.0.1:8080") then
                                    set hasVfx to true
                                    set vfxTabIdx to tIdx
                                    exit repeat
                                end if
                            end repeat
                            if hasVfx then
                                try
                                    set minimized of w to false
                                end try
                                set active tab index of w to vfxTabIdx
                                set offsetPx to movedCount * 28
                                set bounds of w to {offsetPx, \(topInset) + offsetPx, \(pWidth), \(pHeight)}
                                set index of w to 1
                                set movedCount to movedCount + 1
                            end if
                        end try
                    end repeat
                    if movedCount > 0 then activate
                end tell
                return movedCount as text
                """
                let out = self.runAppleScriptSync(chromeMoveScript)
                movedTotal += Int(out) ?? 0
            }

            if safariRunning {
                let safariMoveScript = """
                set exitedFs to false
                try
                    tell application "System Events"
                        tell process "Safari"
                            repeat with sw in windows
                                try
                                    if (value of attribute "AXFullScreen" of sw) is true then
                                        set wName to (name of sw) as text
                                        if wName contains "DJ VFX" or wName contains "localhost:5173" or wName contains "localhost:8080" or wName contains "Flight Deck" or wName contains "Pad Deck" then
                                            set value of attribute "AXFullScreen" of sw to false
                                            set exitedFs to true
                                        end if
                                    end if
                                end try
                            end repeat
                        end tell
                    end tell
                end try
                if exitedFs then delay 0.85

                set movedCount to 0
                tell application "Safari"
                    set allIds to id of every window
                    repeat with rawId in allIds
                        set wid to (contents of rawId)
                        try
                            set w to window id wid
                            set hasVfx to false
                            set vfxTabIdx to 1
                            repeat with tIdx from 1 to (count of tabs of w)
                                set u to (URL of tab tIdx of w) as text
                                if (u starts with "http://localhost:5173") or (u starts with "http://127.0.0.1:5173") or (u starts with "http://localhost:8080") or (u starts with "http://127.0.0.1:8080") then
                                    set hasVfx to true
                                    set vfxTabIdx to tIdx
                                    exit repeat
                                end if
                            end repeat
                            if hasVfx then
                                try
                                    set miniaturized of w to false
                                end try
                                set current tab of w to tab vfxTabIdx of w
                                set offsetPx to movedCount * 28
                                set bounds of w to {offsetPx, \(topInset) + offsetPx, \(pWidth), \(pHeight)}
                                set index of w to 1
                                set movedCount to movedCount + 1
                            end if
                        end try
                    end repeat
                    if movedCount > 0 then activate
                end tell
                return movedCount as text
                """
                let out = self.runAppleScriptSync(safariMoveScript)
                movedTotal += Int(out) ?? 0
            }

            let finalMoved = movedTotal
            await MainActor.run {
                if finalMoved > 0 {
                    self.statusBanner = "🖥️ Moved \(finalMoved) DJ VFX web window(s) onto \(screenName)."
                    self.appendLog("[Display] Rescued \(finalMoved) DJ VFX Chrome/Safari window(s) onto \(screenName).")
                } else {
                    self.statusBanner = "🖥️ No active DJ VFX Chrome/Safari windows found (:5173 / :8080)."
                    self.appendLog("[Display] No matching DJ VFX Chrome/Safari windows found to move.")
                }
            }
        }
    }

    private func appendQueryParam(to urlString: String, key: String, value: String) -> String {
        let sep = urlString.contains("?") ? "&" : "?"
        return "\(urlString)\(sep)\(key)=\(value)"
    }

    private func appendStartSceneParam(to urlString: String) -> String {
        guard config.startSceneIndex >= 0 else { return urlString }
        return appendQueryParam(to: urlString, key: "fx", value: "\(config.startSceneIndex)")
    }

    private func openDisplayForMode(_ target: LaunchMode, hideConsole: Bool = false) {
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
            openURLInPreferredBrowser(appendStartSceneParam(to: "http://localhost:5173/?mode=controller"), fullscreenOverride: false)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
                self.openURLInPreferredBrowser(self.appendStartSceneParam(to: "http://localhost:5173/?mode=stage&clean=true"), fullscreenOverride: self.config.launchFullscreen)
            }
            statusBanner = "🎚️ Opened Detached Master Controller + Clean Stage Rig"
            return
        }

        var fullUrlString = appendStartSceneParam(to: "http://localhost:5173/\(query)")
        if hideConsole && (target.id == "studio" || target.id == "vite-only") {
            fullUrlString = appendQueryParam(to: fullUrlString, key: "hud", value: "hidden")
        }
        if target.id == "obs" || target.id == "obs-overlay" {
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(fullUrlString, forType: .string)
            appendLog("[OBS] Copied Browser Source URL to clipboard: \(fullUrlString)")
        }

        openURLInPreferredBrowser(fullUrlString)
        let browserLabel = config.preferredBrowser == "chrome" ? "Chrome" : (config.preferredBrowser == "safari" ? "Safari" : "Browser")
        if target.id == "obs" || target.id == "obs-overlay" {
            statusBanner = "📡 Opened \(target.title) in \(browserLabel) & copied URL!"
        } else {
            statusBanner = "✅ Live in \(browserLabel)\(config.launchFullscreen ? " (Full Screen)" : "") — \(target.shortTitle)"
        }
    }

    func stopViteOnly(wait: Bool = false) {
        if let proc = viteProcess, proc.isRunning {
            proc.terminate()
        }
        viteProcess = nil
        killPort(5173, wait: wait)
    }

    func stopBridgeOnly(wait: Bool = false) {
        if let proc = bridgeProcess, proc.isRunning {
            proc.terminate()
        }
        bridgeProcess = nil
        stopBridgeProcessTree(wait: wait)
    }

    func rescanVisuals() {
        statusBanner = viteOnline ? "🔄 Restarting Visuals server (:5173)..." : "🔄 Starting & scanning Visuals server (:5173)..."
        if viteOnline {
            stopViteOnly(wait: true)
        }
        ensureViteStarted()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
            self.checkPorts()
            self.statusBanner = self.viteOnline ? "✅ Visuals server (:5173) online." : "⏳ Visuals server (:5173) starting..."
        }
    }

    func restartAndRescanBridge() {
        statusBanner = bridgeOnline ? "🔄 Restarting Decks Bridge (:8080) & rescanning decks..." : "🔄 Starting Decks Bridge (:8080) & scanning decks..."
        appendLog("[Bridge] User requested Decks Bridge restart & hardware rescan.")
        if bridgeOnline || Self.isPortOpen(port: 8080) {
            stopBridgeOnly(wait: true)
        }
        ensureBridgeStarted()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.3) {
            self.checkPorts()
            self.triggerBridgeDeckScan()
            WebsiteLiveSyncService.shared.pollBridgeStatus()
            self.statusBanner = self.bridgeOnline
                ? "✅ Decks Bridge (:8080) restarted & scanning for DJ hardware."
                : "⏳ Decks Bridge (:8080) starting..."
        }
    }

    func rescanAudioInterface() {
        statusBanner = "🔄 Rescanning USB CoreAudio interfaces..."
        checkPorts()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            self.statusBanner = self.preferredAudioOnline
                ? "✅ Audio Interface ready: \(self.preferredAudioFullName)"
                : "⚠️ Preferred audio interface (\(self.preferredAudioName)) not detected."
        }
    }

    func rescanStudioLighting() {
        rescanHueLighting()
        rescanDmxLighting()
    }

    func rescanHueLighting() {
        let projectDir = config.projectPath
        statusBanner = "🔄 Rescanning Philips Hue Bridge & rooms..."
        appendLog("[Philips Hue] Rescanning Philips Hue Bridge & physical room state...")

        // Works even when Decks Bridge (:8080) is stopped via direct LAN Hue Bridge query!
        if !(bridgeOnline || Self.isPortOpen(port: 8080)) {
            Task {
                let probe = await Self.probeHueDirectly(projectPath: projectDir)
                await MainActor.run {
                    self.huePaired = probe.paired
                    self.hueBridgeIp = probe.bridgeIp
                    self.hueLightsOn = probe.lightsOn
                    self.hueRoomName = probe.roomName
                    self.hueLightCount = probe.lightCount
                    self.lightingEnabled = probe.lightsOn
                    if probe.reachable {
                        let roomText = probe.roomName.isEmpty ? "Room" : "\(probe.roomName) (\(probe.lightCount) lights)"
                        self.statusBanner = "✅ Philips Hue detected: \(roomText) • \(probe.lightsOn ? "LIGHTS ON" : "LIGHTS OFF") @ \(probe.bridgeIp)"
                        self.appendLog("[Philips Hue] Direct LAN probe: \(roomText), lightsOn=\(probe.lightsOn) @ \(probe.bridgeIp)")
                    } else if probe.paired {
                        self.statusBanner = "⚠️ Hue Bridge (\(probe.bridgeIp)) did not respond on LAN — check network connection."
                    } else {
                        self.statusBanner = "⚠️ Philips Hue Bridge not paired yet (pair in Console → Lighting → Bridge)."
                    }
                    self.onMenuBarPreferenceChanged?()
                }
            }
            return
        }

        Task {
            guard let url = URL(string: "http://127.0.0.1:8080/api/lighting/hue/rescan") else { return }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.timeoutInterval = 5.0
            do {
                let (data, _) = try await URLSession.shared.data(for: req)
                var enabled = self.lightingEnabled
                var paired = self.huePaired
                var ip = self.hueBridgeIp
                var lightsOn = self.hueLightsOn
                var roomName = self.hueRoomName
                var lightCount = self.hueLightCount
                var roomCount = 0
                if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    if let e = obj["enabled"] as? Bool { enabled = e }
                    if let p = obj["paired"] as? Bool { paired = p }
                    if let bIp = obj["bridgeIp"] as? String { ip = bIp }
                    if let lOn = obj["lightsOn"] as? Bool { lightsOn = lOn }
                    if let rn = obj["targetRoomName"] as? String, !rn.isEmpty { roomName = rn }
                    if let lc = obj["targetLightCount"] as? Int, lc > 0 { lightCount = lc }
                    if let rooms = obj["rooms"] as? [[String: Any]] { roomCount = rooms.count }
                }
                let finalEnabled = enabled
                let finalPaired = paired
                let finalIp = ip
                let finalLightsOn = lightsOn
                let finalRoom = roomName
                let finalCount = lightCount
                let finalRooms = roomCount
                await MainActor.run {
                    self.lightingEnabled = finalEnabled
                    self.huePaired = finalPaired
                    self.hueBridgeIp = finalIp
                    self.hueLightsOn = finalLightsOn
                    self.hueRoomName = finalRoom
                    self.hueLightCount = finalCount
                    if finalPaired {
                        let roomDesc = finalRoom.isEmpty ? "\(finalRooms) zones" : "\(finalRoom) (\(finalCount) lights)"
                        let stateDesc = finalLightsOn ? "LIGHTS ON" : (finalEnabled ? "SYNC ARMED" : "STANDBY")
                        self.statusBanner = "✅ Philips Hue synced: \(roomDesc) • \(stateDesc) @ \(finalIp.isEmpty ? "Bridge v2" : finalIp)"
                    } else {
                        self.statusBanner = "⚠️ Philips Hue Bridge not paired yet (open Console → Lighting → Bridge)."
                    }
                    self.onMenuBarPreferenceChanged?()
                }
            } catch {
                await MainActor.run {
                    self.checkPorts()
                    self.statusBanner = "⚠️ Philips Hue rescan failed: \(error.localizedDescription)"
                }
            }
        }
    }

    func rescanDmxLighting() {
        statusBanner = "🔄 Rescanning DMX512 & SoundSwitch hardware..."
        appendLog("[DMX/SoundSwitch] Scanning SoundSwitch app & USB DMX interfaces...")

        // Works even when Decks Bridge (:8080) is stopped via native macOS process & USB probe!
        if !(bridgeOnline || Self.isPortOpen(port: 8080)) {
            Task.detached(priority: .utility) {
                let probe = Self.probeDmxDirectly()
                await MainActor.run {
                    self.dmxConnected = probe.connected
                    self.dmxSoundSwitchRunning = probe.soundSwitchRunning
                    self.dmxInterfaceLabel = probe.interfaceLabel
                    if probe.connected {
                        self.statusBanner = "✅ DMX / SoundSwitch detected: \(probe.interfaceLabel) (Ready)."
                    } else {
                        self.statusBanner = "🎛️ DMX / SoundSwitch scanned: No USB DMX or SoundSwitch app active (Standby)."
                    }
                    self.onMenuBarPreferenceChanged?()
                }
            }
            return
        }

        Task {
            guard let url = URL(string: "http://127.0.0.1:8080/api/lighting/dmx/rescan") else { return }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.timeoutInterval = 5.0
            do {
                let (data, _) = try await URLSession.shared.data(for: req)
                var enabled = self.dmxEnabled
                var conn = false
                var ss = false
                var label = "Art-Net Univ 1"
                if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    if let e = obj["enabled"] as? Bool { enabled = e }
                    if let c = obj["connected"] as? Bool { conn = c }
                    if let s = obj["soundSwitchRunning"] as? Bool { ss = s }
                    if let l = obj["interfaceLabel"] as? String, !l.isEmpty { label = l }
                }
                let finalEnabled = enabled
                let finalConn = conn
                let finalSs = ss
                let finalLabel = label
                await MainActor.run {
                    self.dmxEnabled = finalEnabled
                    self.dmxConnected = finalConn
                    self.dmxSoundSwitchRunning = finalSs
                    self.dmxInterfaceLabel = finalLabel
                    if finalConn {
                        self.statusBanner = "✅ DMX / SoundSwitch detected: \(finalLabel) (\(finalEnabled ? "LIVE" : "READY"))."
                    } else {
                        self.statusBanner = "🎛️ DMX / SoundSwitch scanned: \(finalLabel) (\(finalEnabled ? "LIVE" : "STANDBY"))."
                    }
                    self.onMenuBarPreferenceChanged?()
                }
            } catch {
                await MainActor.run {
                    self.checkPorts()
                    self.statusBanner = "⚠️ DMX / SoundSwitch rescan failed: \(error.localizedDescription)"
                }
            }
        }
    }

    func rescanAllStatuses() {
        statusBanner = "🔄 Rescanning Visuals, Bridge, Audio, Network, Hue, DMX/SoundSwitch & Website..."
        checkPorts()
        refreshNetworkStatus(announce: false)
        if bridgeOnline || Self.isPortOpen(port: 8080) {
            triggerBridgeDeckScan()
        }
        rescanHueLighting()
        rescanDmxLighting()
        WebsiteLiveSyncService.shared.rescanWebsite()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) {
            self.checkPorts()
            self.statusBanner = "✅ Full hardware, network, bridge, Hue, DMX/SoundSwitch & website rescan complete."
        }
    }

    func stopAllServices() {
        appendLog("Stopping all DJ VFX Studio services & closing VFX browser sessions...")
        // Cleanly stop/archive any active live website push before tearing down the bridge
        let stopLiveCmd = "curl -sS -m 0.8 -X POST http://127.0.0.1:8080/api/website-live/stop -H 'Content-Type: application/json' -d '{}' >/dev/null 2>&1 || true"
        let liveTask = Process()
        liveTask.executableURL = URL(fileURLWithPath: "/bin/sh")
        liveTask.arguments = ["-c", stopLiveCmd]
        try? liveTask.run()
        liveTask.waitUntilExit()

        stopViteOnly(wait: false)
        stopBridgeOnly(wait: false)
        killPort(8001, wait: false)
        if let eProc = electronProcess, eProc.isRunning {
            eProc.terminate()
        }
        electronProcess = nil
        closeVfxBrowserSessions { closedTabs in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                self.checkPorts()
                WebsiteLiveSyncService.shared.pollBridgeStatus()
                if closedTabs > 0 {
                    self.statusBanner = "⏹️ All VFX services stopped & \(closedTabs) Chrome/Safari VFX session(s) closed."
                } else {
                    self.statusBanner = "⏹️ All VFX services (:5173, :8080, :8001) stopped."
                }
            }
        }
    }

    /// Synchronously stops active Website Live push, Vite (:5173), Hardware Bridge (:8080 — including externally launched instances),
    /// Waveform service (:8001), Electron, and VFX browser tabs before the macOS app process exits.
    func stopAllServicesSync() {
        appendLog("[Quit] Stopping all DJ VFX Studio services before exit...")
        let stopLiveCmd = "curl -sS -m 0.8 -X POST http://127.0.0.1:8080/api/website-live/stop -H 'Content-Type: application/json' -d '{}' >/dev/null 2>&1 || true"
        let liveTask = Process()
        liveTask.executableURL = URL(fileURLWithPath: "/bin/sh")
        liveTask.arguments = ["-c", stopLiveCmd]
        try? liveTask.run()
        liveTask.waitUntilExit()

        stopViteOnly(wait: true)
        stopBridgeOnly(wait: true)
        killPort(8001, wait: true)
        if let eProc = electronProcess, eProc.isRunning {
            eProc.terminate()
        }
        electronProcess = nil
        let chromeRunning = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.google.Chrome").isEmpty
        let safariRunning = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Safari").isEmpty
        if chromeRunning || safariRunning {
            _ = closeVfxBrowserTabsNow(chromeRunning: chromeRunning, safariRunning: safariRunning)
        }
    }

    private func stopBridgeProcessTree(wait: Bool) {
        let cmd = """
        curl -sS -m 0.4 -X POST http://127.0.0.1:8080/api/bridge/shutdown >/dev/null 2>&1 || true;
        PIDS=$(lsof -ti tcp:8080 -sTCP:LISTEN 2>/dev/null || true);
        if [ -n "$PIDS" ]; then
          kill -15 $PIDS 2>/dev/null || true;
          sleep 0.25;
          STILL=$(lsof -ti tcp:8080 -sTCP:LISTEN 2>/dev/null || true);
          if [ -n "$STILL" ]; then kill -9 $STILL 2>/dev/null || true; fi;
        fi;
        pkill -TERM -f "server/[s]tagelinq-bridge.js" 2>/dev/null || true
        """
        let task = Process()
        task.executableURL = URL(fileURLWithPath: "/bin/sh")
        task.arguments = ["-c", cmd]
        try? task.run()
        if wait {
            task.waitUntilExit()
        }
    }

    private func killPort(_ port: Int, wait: Bool = false) {
        let cmd = """
        PIDS=$(lsof -ti tcp:\(port) -sTCP:LISTEN 2>/dev/null || true);
        if [ -n "$PIDS" ]; then
          kill -15 $PIDS 2>/dev/null || true;
          sleep 0.2;
          STILL=$(lsof -ti tcp:\(port) -sTCP:LISTEN 2>/dev/null || true);
          if [ -n "$STILL" ]; then kill -9 $STILL 2>/dev/null || true; fi;
        fi
        """
        let task = Process()
        task.executableURL = URL(fileURLWithPath: "/bin/sh")
        task.arguments = ["-c", cmd]
        try? task.run()
        if wait {
            task.waitUntilExit()
        }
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

    final class Coordinator: NSObject, WKScriptMessageHandler, WKUIDelegate {
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "vfxLauncher",
                  let body = message.body as? [String: Any],
                  let action = body["action"] as? String else { return }
            if action == "open_console" {
                let separateWindow = (body["separateWindow"] as? Bool) ?? false
                Task { @MainActor in
                    if separateWindow {
                        VFXLauncherController.shared.openConsoleInSeparateWindow()
                    } else {
                        VFXLauncherController.shared.openConsoleTab()
                    }
                }
            }
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let targetUrl = navigationAction.request.url {
                NSWorkspace.shared.open(targetUrl)
            }
            return nil
        }

        @available(macOS 12.0, *)
        func webView(
            _ webView: WKWebView,
            requestMediaCapturePermissionFor origin: WKSecurityOrigin,
            initiatedByFrame frame: WKFrameInfo,
            type: WKMediaCaptureType,
            decisionHandler: @escaping (WKPermissionDecision) -> Void
        ) {
            let host = origin.host.lowercased()
            if host == "localhost" || host == "127.0.0.1" || host == "::1" {
                decisionHandler(.grant)
            } else {
                decisionHandler(.prompt)
            }
        }

        func webView(
            _ webView: WKWebView,
            runJavaScriptAlertPanelWithMessage message: String,
            initiatedByFrame frame: WKFrameInfo,
            completionHandler: @escaping () -> Void
        ) {
            let alert = NSAlert()
            alert.messageText = "DJ VFX Studio"
            alert.informativeText = message
            alert.alertStyle = .informational
            alert.addButton(withTitle: "OK")
            alert.runModal()
            completionHandler()
        }

        func webView(
            _ webView: WKWebView,
            runJavaScriptConfirmPanelWithMessage message: String,
            initiatedByFrame frame: WKFrameInfo,
            completionHandler: @escaping (Bool) -> Void
        ) {
            let alert = NSAlert()
            alert.messageText = "DJ VFX Studio"
            alert.informativeText = message
            alert.alertStyle = .warning
            alert.addButton(withTitle: "Confirm")
            alert.addButton(withTitle: "Cancel")
            let response = alert.runModal()
            completionHandler(response == .alertFirstButtonReturn)
        }
    }

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeNSView(context: Context) -> WKWebView {
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        let config = WKWebViewConfiguration()
        config.defaultWebpagePreferences = prefs
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "vfxLauncher")
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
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

// MARK: - Live Native Audio Interface Stereo LED VU Monitor (AVFoundation)

final class AudioInputVUMonitor: NSObject, ObservableObject, AVCaptureAudioDataOutputSampleBufferDelegate {
    static let shared = AudioInputVUMonitor()

    @Published var isAuthorized: Bool = false
    @Published var isMonitoring: Bool = false
    @Published var isPausedByUser: Bool = false
    @Published var activeDeviceName: String = "No Input"
    @Published var activeDeviceUID: String = ""
    @Published var availableDevices: [(uid: String, name: String)] = []
    @Published var leftDb: Float = -60.0
    @Published var rightDb: Float = -60.0
    @Published var leftPeakHoldDb: Float = -60.0
    @Published var rightPeakHoldDb: Float = -60.0
    @Published var isClipping: Bool = false
    @Published var hasSignal: Bool = false

    private let sessionQueue = DispatchQueue(label: "com.jkmclaren.djvfx.vu-session", qos: .utility)
    private let sampleQueue = DispatchQueue(label: "com.jkmclaren.djvfx.vu-samples", qos: .utility)
    private var captureSession: AVCaptureSession?
    private var audioOutput: AVCaptureAudioDataOutput?
    private var lastPublishTime: CFTimeInterval = 0
    private var lastPeakLeftTime: CFTimeInterval = 0
    private var lastPeakRightTime: CFTimeInterval = 0
    private var lastClipTime: CFTimeInterval = 0
    private var rawLeftPeakHold: Float = -60.0
    private var rawRightPeakHold: Float = -60.0
    private var selectedManualUID: String? = nil

    private override init() {
        super.init()
        let status = AVCaptureDevice.authorizationStatus(for: .audio)
        self.isAuthorized = (status == .authorized)
        refreshDeviceList()
        if status == .authorized {
            startMonitoring()
        }
    }

    private func discoverAudioDevices() -> [AVCaptureDevice] {
        if #available(macOS 14.0, *) {
            let discovery = AVCaptureDevice.DiscoverySession(
                deviceTypes: [.microphone, .external],
                mediaType: .audio,
                position: .unspecified
            )
            return discovery.devices
        } else {
            let discovery = AVCaptureDevice.DiscoverySession(
                deviceTypes: [.builtInMicrophone, .externalUnknown],
                mediaType: .audio,
                position: .unspecified
            )
            return discovery.devices
        }
    }

    func refreshDeviceList() {
        let devs = discoverAudioDevices()
        let mapped = devs.map { (uid: $0.uniqueID, name: $0.localizedName) }
        DispatchQueue.main.async {
            self.availableDevices = mapped
        }
    }

    private func pickPreferredDevice(from devices: [AVCaptureDevice]) -> AVCaptureDevice? {
        if let manual = selectedManualUID, let exact = devices.first(where: { $0.uniqueID == manual }) {
            return exact
        }
        let preferredKeywords = [
            "umc404hd", "umc204hd", "umc202hd", "umc", "behringer", "scarlett", "focusrite",
            "djm", "denon", "prime", "audiobox", "motu", "rme", "babyface", "komplete",
            "volt", "apollo", "universal audio", "rode", "traktor", "presonus", "steinberg", "ur22"
        ]
        if let usb = devices.first(where: { dev in
            let low = dev.localizedName.lowercased()
            return preferredKeywords.contains { low.contains($0) }
        }) {
            return usb
        }
        return AVCaptureDevice.default(for: .audio) ?? devices.first
    }

    func requestPermissionAndStart() {
        AVCaptureDevice.requestAccess(for: .audio) { [weak self] granted in
            DispatchQueue.main.async {
                self?.isAuthorized = granted
                if granted {
                    self?.isPausedByUser = false
                    self?.startMonitoring()
                }
            }
        }
    }

    func selectDevice(uid: String?) {
        selectedManualUID = uid
        isPausedByUser = false
        startMonitoring(forceRestart: true)
    }

    func togglePause() {
        if isPausedByUser || !isMonitoring {
            isPausedByUser = false
            if isAuthorized {
                startMonitoring(forceRestart: true)
            } else {
                requestPermissionAndStart()
            }
        } else {
            isPausedByUser = true
            stopMonitoring()
        }
    }

    func rescanAndReconnect() {
        refreshDeviceList()
        if isAuthorized && !isPausedByUser {
            startMonitoring(forceRestart: true)
        }
    }

    func startMonitoring(forceRestart: Bool = false) {
        let status = AVCaptureDevice.authorizationStatus(for: .audio)
        guard status == .authorized else {
            DispatchQueue.main.async { self.isAuthorized = false }
            return
        }
        sessionQueue.async { [weak self] in
            guard let self = self else { return }
            if let existing = self.captureSession, existing.isRunning, !forceRestart {
                return
            }
            self.captureSession?.stopRunning()
            self.captureSession = nil

            let devices = self.discoverAudioDevices()
            let mapped = devices.map { (uid: $0.uniqueID, name: $0.localizedName) }
            guard let device = self.pickPreferredDevice(from: devices) else {
                DispatchQueue.main.async {
                    self.availableDevices = mapped
                    self.isMonitoring = false
                    self.activeDeviceName = "No Audio Input"
                    self.activeDeviceUID = ""
                }
                return
            }

            let session = AVCaptureSession()
            session.beginConfiguration()
            do {
                let input = try AVCaptureDeviceInput(device: device)
                if session.canAddInput(input) {
                    session.addInput(input)
                }
                let output = AVCaptureAudioDataOutput()
                output.setSampleBufferDelegate(self, queue: self.sampleQueue)
                if session.canAddOutput(output) {
                    session.addOutput(output)
                }
                session.commitConfiguration()
                session.startRunning()
                self.captureSession = session
                self.audioOutput = output
                DispatchQueue.main.async {
                    self.isAuthorized = true
                    self.availableDevices = mapped
                    self.activeDeviceName = device.localizedName
                    self.activeDeviceUID = device.uniqueID
                    self.isMonitoring = session.isRunning
                }
            } catch {
                session.commitConfiguration()
                DispatchQueue.main.async {
                    self.availableDevices = mapped
                    self.isMonitoring = false
                }
            }
        }
    }

    func stopMonitoring() {
        sessionQueue.async { [weak self] in
            self?.captureSession?.stopRunning()
            self?.captureSession = nil
            DispatchQueue.main.async {
                self?.isMonitoring = false
                self?.leftDb = -60.0
                self?.rightDb = -60.0
                self?.leftPeakHoldDb = -60.0
                self?.rightPeakHoldDb = -60.0
                self?.isClipping = false
                self?.hasSignal = false
            }
        }
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = CACurrentMediaTime()
        if now - lastPublishTime < 0.048 { return } // ~20 Hz UI updates (ultra-low CPU)
        lastPublishTime = now

        let channels = connection.audioChannels
        guard !channels.isEmpty else { return }

        let chL = channels[0]
        let chR = channels.count > 1 ? channels[1] : channels[0]

        let rawL = max(-60.0, min(0.0, (chL.peakHoldLevel * 0.72 + chL.averagePowerLevel * 0.28)))
        let rawR = max(-60.0, min(0.0, (chR.peakHoldLevel * 0.72 + chR.averagePowerLevel * 0.28)))

        if rawL >= rawLeftPeakHold || (now - lastPeakLeftTime > 1.1) {
            rawLeftPeakHold = max(rawL, rawLeftPeakHold - 2.2)
            if rawL >= rawLeftPeakHold - 0.1 { lastPeakLeftTime = now }
        }
        if rawR >= rawRightPeakHold || (now - lastPeakRightTime > 1.1) {
            rawRightPeakHold = max(rawR, rawRightPeakHold - 2.2)
            if rawR >= rawRightPeakHold - 0.1 { lastPeakRightTime = now }
        }

        let peakNow = max(chL.peakHoldLevel, chR.peakHoldLevel)
        if peakNow >= -0.6 {
            lastClipTime = now
        }
        let clipActive = (now - lastClipTime) < 2.0
        let signalActive = max(rawL, rawR) > -46.0

        let pubL = rawL
        let pubR = rawR
        let holdL = rawLeftPeakHold
        let holdR = rawRightPeakHold

        DispatchQueue.main.async {
            self.leftDb = pubL
            self.rightDb = pubR
            self.leftPeakHoldDb = holdL
            self.rightPeakHoldDb = holdR
            self.isClipping = clipActive
            self.hasSignal = signalActive
        }
    }
}

struct DeckLedVuStripView: View {
    @ObservedObject var vu = AudioInputVUMonitor.shared
    private let thresholds: [Float] = [-48, -42, -36, -30, -24, -18, -15, -12, -9, -6, -4, -3, -2, -1, -0.5, -0.1]

    private func ledColor(for index: Int) -> Color {
        if index >= 14 { return Color(hex: "#FF2A5F") }
        if index >= 10 { return Color(hex: "#FFAA00") }
        return Color(hex: "#00F59B")
    }

    private func ledRow(label: String, db: Float, peakHoldDb: Float) -> some View {
        let holdIndex = thresholds.lastIndex(where: { peakHoldDb >= $0 }) ?? -1
        return HStack(spacing: 3) {
            Text(label)
                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                .foregroundColor(Color.white.opacity(0.55))
                .frame(width: 10, alignment: .leading)
            HStack(spacing: 2.5) {
                ForEach(0..<thresholds.count, id: \.self) { idx in
                    let isLit = db >= thresholds[idx]
                    let isHold = (idx == holdIndex && peakHoldDb > -48)
                    let baseColor = ledColor(for: idx)
                    RoundedRectangle(cornerRadius: 2)
                        .fill(isLit ? baseColor : (isHold ? baseColor.opacity(0.85) : Color.white.opacity(0.08)))
                        .frame(maxWidth: .infinity)
                        .frame(height: 6.5)
                        .shadow(color: (isLit || isHold) ? baseColor.opacity(0.65) : Color.clear, radius: isLit ? 3 : 2)
                }
            }
        }
    }

    var body: some View {
        let maxDb = max(vu.leftDb, vu.rightDb)
        HStack(spacing: 10) {
            HStack(spacing: 6) {
                Circle()
                    .fill(
                        vu.isClipping
                            ? Color(hex: "#FF2A5F")
                            : (vu.isMonitoring ? (vu.hasSignal ? Color(hex: "#00F59B") : Color(hex: "#38BDF8")) : Color.white.opacity(0.28))
                    )
                    .frame(width: 7, height: 7)
                    .shadow(color: vu.hasSignal ? Color(hex: "#00F59B").opacity(0.85) : Color.clear, radius: 4)

                Text("AUDIO IN")
                    .font(.system(size: 9, weight: .black, design: .monospaced))
                    .foregroundColor(Color(hex: "#7DF2FF"))

                Menu {
                    Button("⚡ Auto (Preferred USB Interface)") {
                        vu.selectDevice(uid: nil)
                    }
                    Divider()
                    ForEach(vu.availableDevices, id: \.uid) { dev in
                        Button(dev.uid == vu.activeDeviceUID ? "✓ \(dev.name)" : dev.name) {
                            vu.selectDevice(uid: dev.uid)
                        }
                    }
                    Divider()
                    Button("↻ Rescan Audio Inputs") {
                        vu.rescanAndReconnect()
                    }
                } label: {
                    Text(vu.activeDeviceName)
                        .font(.system(size: 9.5, weight: .bold))
                        .foregroundColor(.white.opacity(0.9))
                        .lineLimit(1)
                        .frame(maxWidth: 145, alignment: .leading)
                }
                .menuStyle(.borderlessButton)
                .fixedSize(horizontal: true, vertical: false)
                .help("Select which macOS audio interface input to monitor")
            }

            if vu.isAuthorized {
                VStack(spacing: 3) {
                    ledRow(label: "L", db: vu.leftDb, peakHoldDb: vu.leftPeakHoldDb)
                    ledRow(label: "R", db: vu.rightDb, peakHoldDb: vu.rightPeakHoldDb)
                }
                .frame(maxWidth: .infinity)
            } else {
                Spacer()
                Button(action: { vu.requestPermissionAndStart() }) {
                    Text("🎙️ Enable Live Audio Interface VU Meter")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundColor(Color(hex: "#00FFCC"))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 3.5)
                        .background(Color(hex: "#00FFCC").opacity(0.14))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#00FFCC").opacity(0.45), lineWidth: 1))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                }
                .buttonStyle(.plain)
                Spacer()
            }

            HStack(spacing: 6) {
                if vu.isClipping {
                    Text("CLIP")
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(.white)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(Color(hex: "#FF2A5F"))
                        .clipShape(Capsule())
                } else {
                    Text(vu.isMonitoring ? (vu.hasSignal ? "SIGNAL" : "QUIET") : "PAUSED")
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(vu.hasSignal ? Color(hex: "#4ADE80") : Color.white.opacity(0.5))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(vu.hasSignal ? Color(hex: "#22C55E").opacity(0.18) : Color.white.opacity(0.06))
                        .clipShape(Capsule())
                }

                Text(maxDb <= -58 ? "-∞ dB" : String(format: "%.1f dB", maxDb))
                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                    .foregroundColor(vu.isClipping ? Color(hex: "#FF5983") : (maxDb > -6 ? Color(hex: "#FFBD4A") : Color(hex: "#00FFCC")))
                    .frame(width: 52, alignment: .trailing)

                Button(action: { vu.togglePause() }) {
                    Text(vu.isMonitoring ? "⏸" : "▶")
                        .font(.system(size: 9.5, weight: .bold))
                        .foregroundColor(.white.opacity(0.85))
                        .frame(width: 22, height: 20)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 5))
                }
                .buttonStyle(.plain)
                .help(vu.isMonitoring ? "Pause live audio input meter" : "Resume live audio input meter")
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(RoundedRectangle(cornerRadius: 9).fill(Color(hex: "#0B1020").opacity(0.92)))
        .overlay(
            RoundedRectangle(cornerRadius: 9)
                .stroke(vu.isClipping ? Color(hex: "#FF2A5F").opacity(0.65) : (vu.hasSignal ? Color(hex: "#00F59B").opacity(0.35) : Color.white.opacity(0.09)), lineWidth: 1)
        )
    }
}

// MARK: - Website Live Tracklist Push & Airtable Schedule Sync Service
@MainActor
final class WebsiteLiveSyncService: ObservableObject {
    static let shared = WebsiteLiveSyncService()

    struct ScheduleEventItem: Decodable {
        let id: String?
        let station: String?
        let title: String?
        let date: String?
        let dayOfWeek: String?
        let time: String?
        let duration: Double?
        let recurrence: String?
        let alias: String?
        let link: String?
        let logo: String?
        let flyer: String?
        let preRecorded: Bool?
    }

    @Published var pushMode: String = "auto" // "auto" | "on" | "off"
    @Published var endpointUrl: String = "https://jkmclaren.com"
    @Published var secretConfigured: Bool = false
    @Published var isPushingLive: Bool = false
    @Published var isDemoMode: Bool = false
    @Published var demoPulseBright: Bool = true
    @Published var webVisible: Bool = true
    @Published var archiveVisible: Bool = true
    @Published var pushedTrackCount: Int = 0
    @Published var pendingTrackTitle: String = ""
    @Published var pendingTrackSecondsRemaining: Int = 0
    @Published var connectionTestStatus: String = ""
    @Published var isTestingConnection: Bool = false
    @Published var websiteOnline: Bool = false
    @Published var websiteD1Ready: Bool = false
    @Published var websiteHealthSubtitle: String = "Checking jkmclaren.com..."
    @Published var showTracklistEditor: Bool = false
    @Published var showSettingsSheet: Bool = false
    @Published var braveKeyConfigured: Bool = false
    @Published var spotifyConfigured: Bool = false
    @Published var beatportConfigured: Bool = false
    @Published var publishDelaySec: Int = 120
    @Published var minFaderLevel: Double = 0.75
    @Published var airtableSyncEnabled: Bool = false
    @Published var settingsTestStatus: String = ""

    struct RemoteTrackLinks: Codable {
        var traxsource: String
        var beatport: String
        var spotify: String
        var appleMusic: String
    }

    struct RemoteTrackItem: Identifiable, Codable {
        let id: String
        var position: Int
        var artist: String
        var title: String
        var key: String
        var bpm: Double?
        var durationSec: Int
        var artworkUrl: String
        var links: RemoteTrackLinks
    }

    struct RemoteSetItem: Identifiable, Codable {
        let id: String
        var title: String
        var station: String
        var showDate: String
        var status: String
        var trackCount: Int
        var tracks: [RemoteTrackItem]
    }

    @Published var remoteSets: [RemoteSetItem] = []
    @Published var editorStatusMessage: String = ""
    @Published var isLoadingRemoteSets: Bool = false

    @Published var isShowLiveNow: Bool = false
    @Published var isShowPreWindow: Bool = false
    @Published var isShowPreRecorded: Bool = false
    @Published var nextShowBadge: String = "WEB"
    @Published var nextShowTitle: String = "Syncing jkmclaren.com schedule..."
    @Published var nextShowSubtitle: String = "Airtable broadcast timetable"
    @Published var nextShowCountdown: String = "STANDBY"
    @Published var nextShowLogoImage: NSImage? = nil
    @Published var nextShowFlyerImage: NSImage? = nil

    private var loadedLogoKey: String = ""
    private var loadedFlyerKey: String = ""
    private var events: [ScheduleEventItem] = []
    private var nextShowStartDate: Date?
    private var liveShowEndDate: Date?
    private var tickTimer: Timer?
    private var refreshTimer: Timer?

    private init() {
        loadLocalConfig()
        refreshSchedule()
        pollBridgeStatus()
        checkWebsiteHealth(silent: true)

        tickTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.updateLiveCountdowns()
                if let s = self {
                    if s.pendingTrackSecondsRemaining > 0 {
                        s.pendingTrackSecondsRemaining -= 1
                    }
                    if s.isDemoMode {
                        s.demoPulseBright.toggle()
                    } else if !s.demoPulseBright {
                        s.demoPulseBright = true
                    }
                }
            }
        }
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 5.0, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.pollBridgeStatus()
                if self?.events.isEmpty == true {
                    self?.refreshSchedule()
                }
            }
        }
    }

    private func configFilePath() -> String {
        let proj = VFXLauncherController.shared.config.projectPath
        return (proj as NSString).appendingPathComponent("server/website-push-config.json")
    }

    private func localEventsFallbackPath() -> String {
        let proj = VFXLauncherController.shared.config.projectPath
        let parent = (proj as NSString).deletingLastPathComponent
        return (parent as NSString).appendingPathComponent("jkmclaren-dj-website/public/events.json")
    }

    func loadLocalConfig() {
        let path = configFilePath()
        guard let data = FileManager.default.contents(atPath: path),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return
        }
        DispatchQueue.main.async {
            if let m = obj["mode"] as? String, ["auto", "on", "off"].contains(m.lowercased()) {
                self.pushMode = m.lowercased()
            }
            if let ep = obj["endpointUrl"] as? String, !ep.isEmpty {
                self.endpointUrl = ep.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            }
            let secret = (obj["pushSecret"] as? String) ?? ""
            self.secretConfigured = !secret.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            let brave = (obj["braveSearchApiKey"] as? String) ?? ""
            self.braveKeyConfigured = !brave.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            let spId = (obj["spotifyClientId"] as? String) ?? ""
            let spSec = (obj["spotifyClientSecret"] as? String) ?? ""
            self.spotifyConfigured = !spId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !spSec.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            let bp = (obj["beatportToken"] as? String) ?? ""
            self.beatportConfigured = !bp.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            if let delay = obj["publishDelaySec"] as? Int {
                self.publishDelaySec = max(0, min(600, delay))
            } else if let delayNum = obj["publishDelaySec"] as? NSNumber {
                self.publishDelaySec = max(0, min(600, delayNum.intValue))
            }
            if let fader = obj["minFaderLevel"] as? Double {
                self.minFaderLevel = max(0.0, min(1.0, fader))
            } else if let faderNum = obj["minFaderLevel"] as? NSNumber {
                self.minFaderLevel = max(0.0, min(1.0, faderNum.doubleValue))
            }
            if let at = obj["airtableSyncEnabled"] as? Bool {
                self.airtableSyncEnabled = at
            }
        }
    }

    func saveFullSettings(
        endpoint: String,
        pushSecret: String,
        braveApiKey: String,
        spotifyClientId: String,
        spotifyClientSecret: String,
        beatportToken: String,
        publishDelaySec: Int,
        minFaderLevel: Double,
        airtableSyncEnabled: Bool,
        clearBraveKey: Bool = false
    ) {
        let path = configFilePath()
        var obj: [String: Any] = [
            "endpointUrl": endpointUrl,
            "mode": pushMode,
            "pushSecret": "",
            "publishDelaySec": 120,
            "airtableSyncEnabled": false,
            "airtableTracklistTable": "Tracklists",
            "braveSearchApiKey": "",
            "spotifyClientId": "",
            "spotifyClientSecret": "",
            "beatportToken": "",
            "minFaderLevel": 0.75
        ]
        if let data = FileManager.default.contents(atPath: path),
           let existing = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            for (k, v) in existing { obj[k] = v }
        }

        let cleanEndpoint = endpoint.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if !cleanEndpoint.isEmpty { obj["endpointUrl"] = cleanEndpoint }
        obj["publishDelaySec"] = max(0, min(600, publishDelaySec))
        obj["minFaderLevel"] = (max(0.0, min(1.0, minFaderLevel)) * 100).rounded() / 100.0
        obj["airtableSyncEnabled"] = airtableSyncEnabled

        let cleanSecret = pushSecret.trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanSecret.isEmpty { obj["pushSecret"] = cleanSecret }

        let cleanBrave = braveApiKey.trimmingCharacters(in: .whitespacesAndNewlines)
        if clearBraveKey {
            obj["braveSearchApiKey"] = ""
        } else if !cleanBrave.isEmpty {
            obj["braveSearchApiKey"] = cleanBrave
        }

        let cleanSpId = spotifyClientId.trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanSpId.isEmpty { obj["spotifyClientId"] = cleanSpId }
        let cleanSpSec = spotifyClientSecret.trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanSpSec.isEmpty { obj["spotifyClientSecret"] = cleanSpSec }

        let cleanBp = beatportToken.trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanBp.isEmpty { obj["beatportToken"] = cleanBp }

        if let out = try? JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted, .sortedKeys]) {
            try? out.write(to: URL(fileURLWithPath: path))
        }

        loadLocalConfig()

        // Forward to local bridge (:8080) if running so Web Console & Bridge stay instantly synced
        if VFXLauncherController.isPortOpen(port: 8080) {
            var payload: [String: Any] = [
                "endpointUrl": obj["endpointUrl"] ?? endpointUrl,
                "publishDelaySec": obj["publishDelaySec"] ?? 120,
                "minFaderLevel": obj["minFaderLevel"] ?? 0.75,
                "airtableSyncEnabled": airtableSyncEnabled
            ]
            if !cleanSecret.isEmpty { payload["pushSecret"] = cleanSecret }
            if clearBraveKey { payload["braveSearchApiKey"] = "" }
            else if !cleanBrave.isEmpty { payload["braveSearchApiKey"] = cleanBrave }
            if !cleanSpId.isEmpty { payload["spotifyClientId"] = cleanSpId }
            if !cleanSpSec.isEmpty { payload["spotifyClientSecret"] = cleanSpSec }
            if !cleanBp.isEmpty { payload["beatportToken"] = cleanBp }
            postLocalBridge(path: "/api/website-live/config", payload: payload)
        }

        DispatchQueue.main.async {
            self.settingsTestStatus = "✅ Saved to server/website-push-config.json"
        }
        checkWebsiteHealth(silent: true)
    }

    func testWebsiteConnectionDirect(endpointOverride: String? = nil, secretOverride: String? = nil) {
        let ep = (endpointOverride?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false
            ? endpointOverride!
            : endpointUrl
        ).trimmingCharacters(in: CharacterSet(charactersIn: "/"))

        var secretToUse = (secretOverride ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if secretToUse.isEmpty,
           let data = FileManager.default.contents(atPath: configFilePath()),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let saved = obj["pushSecret"] as? String {
            secretToUse = saved.trimmingCharacters(in: .whitespacesAndNewlines)
        }

        DispatchQueue.main.async {
            self.settingsTestStatus = "⏳ Testing \(ep)..."
        }

        guard let healthURL = URL(string: "\(ep)/api/live/health") else {
            DispatchQueue.main.async { self.settingsTestStatus = "❌ Invalid Endpoint URL" }
            return
        }

        var healthReq = URLRequest(url: healthURL)
        healthReq.timeoutInterval = 8
        URLSession.shared.dataTask(with: healthReq) { [weak self] data, response, error in
            guard let self = self else { return }
            if let error = error {
                DispatchQueue.main.async { self.settingsTestStatus = "❌ Unreachable: \(error.localizedDescription)" }
                return
            }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard status == 200,
                  let data = data,
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  (obj["d1Bound"] as? Bool) == true else {
                DispatchQueue.main.async { self.settingsTestStatus = "⚠️ Connected (HTTP \(status)), but D1 not bound" }
                return
            }

            if secretToUse.isEmpty {
                DispatchQueue.main.async { self.settingsTestStatus = "⚠️ Website & D1 online — Live Push Secret not set" }
                return
            }

            guard let authURL = URL(string: "\(ep)/api/live/auth/check") else { return }
            var authReq = URLRequest(url: authURL)
            authReq.httpMethod = "POST"
            authReq.timeoutInterval = 8
            authReq.setValue("Bearer \(secretToUse)", forHTTPHeaderField: "Authorization")
            authReq.setValue("application/json", forHTTPHeaderField: "Content-Type")
            authReq.httpBody = Data("{}".utf8)
            URLSession.shared.dataTask(with: authReq) { _, authResp, _ in
                let code = (authResp as? HTTPURLResponse)?.statusCode ?? 0
                DispatchQueue.main.async {
                    if code == 200 {
                        self.settingsTestStatus = "✅ Connected! D1 Ready & Secret Verified"
                    } else if code == 401 {
                        self.settingsTestStatus = "❌ Website online, but Live Push Secret rejected (401)"
                    } else {
                        self.settingsTestStatus = "⚠️ Health OK, auth check returned HTTP \(code)"
                    }
                }
            }.resume()
        }.resume()
    }

    private func saveModeLocally(_ mode: String) {
        let path = configFilePath()
        var obj: [String: Any] = [
            "endpointUrl": endpointUrl,
            "mode": mode
        ]
        if let data = FileManager.default.contents(atPath: path),
           let existing = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            obj = existing
            obj["mode"] = mode
        }
        if let out = try? JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted]) {
            try? out.write(to: URL(fileURLWithPath: path))
        }
    }

    func setPushMode(_ mode: String) {
        let normalized = mode.lowercased()
        guard ["auto", "on", "off"].contains(normalized) else { return }
        DispatchQueue.main.async {
            self.pushMode = normalized
        }
        saveModeLocally(normalized)

        // Forward to local bridge if running so Web Console & Launcher stay synced
        postLocalBridge(path: "/api/website-live/config", payload: ["mode": normalized])
    }

    func toggleSetMonitoring() {
        let clock = TimeIsClockService.shared
        let willStart = !clock.isSetTimerRunning
        clock.toggleSetTimer()

        if willStart {
            if !VFXLauncherController.shared.bridgeOnline {
                VFXLauncherController.shared.ensureBridgeStarted()
                waitForBridgeAndPost(path: "/api/website-live/start", payload: [:])
            } else if pushMode == "on" || (pushMode == "auto" && (isShowLiveNow || isShowPreWindow)) {
                postLocalBridge(path: "/api/website-live/start", payload: [:])
            }
        } else {
            pendingTrackTitle = ""
            pendingTrackSecondsRemaining = 0
            postLocalBridge(path: "/api/website-live/stop", payload: [:])
        }
    }

    /// Waits up to 8 seconds for :8080 to finish starting before posting (prevents cold-start race).
    private func waitForBridgeAndPost(path: String, payload: [String: Any], attemptsLeft: Int = 16, onSuccess: (@MainActor () -> Void)? = nil) {
        if VFXLauncherController.isPortOpen(port: 8080) {
            VFXLauncherController.shared.bridgeOnline = true
            postLocalBridge(path: path, payload: payload)
            if let onSuccess = onSuccess {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { onSuccess() }
            }
            return
        }
        guard attemptsLeft > 0 else {
            connectionTestStatus = "⚠️ Bridge :8080 slow to start — click again"
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            self?.waitForBridgeAndPost(path: path, payload: payload, attemptsLeft: attemptsLeft - 1, onSuccess: onSuccess)
        }
    }

    private func postLocalBridge(path: String, payload: [String: Any]) {
        let urls = [
            "http://127.0.0.1:8080\(path)",
            "http://127.0.0.1:5173\(path)"
        ]
        guard let body = try? JSONSerialization.data(withJSONObject: payload) else { return }

        func tryIndex(_ idx: Int) {
            guard idx < urls.count, let url = URL(string: urls[idx]) else { return }
            var req = URLRequest(url: url, timeoutInterval: 15.0)
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = body
            URLSession.shared.dataTask(with: req) { [weak self] data, resp, err in
                if err != nil || (resp as? HTTPURLResponse)?.statusCode ?? 500 >= 400 {
                    Task { @MainActor in tryIndex(idx + 1) }
                    return
                }
                if let data = data {
                    Task { @MainActor in self?.applyBridgeStatusJson(data) }
                }
            }.resume()
        }
        tryIndex(0)
    }

    func pollBridgeStatus() {
        loadLocalConfig()
        guard let url = URL(string: "http://127.0.0.1:8080/api/website-live/status") else { return }
        var req = URLRequest(url: url, timeoutInterval: 2.0)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, _ in
            guard let data = data, (resp as? HTTPURLResponse)?.statusCode == 200 else { return }
            Task { @MainActor in self?.applyBridgeStatusJson(data) }
        }.resume()
    }

    private func applyBridgeStatusJson(_ data: Data) {
        guard let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
        let statusObj = (root["status"] as? [String: Any]) ?? root
        DispatchQueue.main.async {
            if let m = statusObj["mode"] as? String, ["auto", "on", "off"].contains(m) {
                self.pushMode = m
            }
            if let sec = statusObj["secretConfigured"] as? Bool {
                self.secretConfigured = sec
            }
            let wasPushing = self.isPushingLive
            let wasDemo = self.isDemoMode
            if let pushing = statusObj["isPushingLive"] as? Bool {
                self.isPushingLive = pushing
            }
            if let demo = statusObj["isDemoMode"] as? Bool {
                self.isDemoMode = demo
            }
            // AUTO-mode timer sync: start the Set Timer automatically when AUTO activates a scheduled show,
            // and stop it automatically when the scheduled show finishes!
            if self.pushMode == "auto" && !self.isDemoMode && !wasDemo {
                if !wasPushing && self.isPushingLive && !TimeIsClockService.shared.isSetTimerRunning {
                    TimeIsClockService.shared.resetSetTimer()
                    TimeIsClockService.shared.toggleSetTimer()
                } else if wasPushing && !self.isPushingLive && TimeIsClockService.shared.isSetTimerRunning {
                    TimeIsClockService.shared.toggleSetTimer()
                }
            }
            if let vis = statusObj["webVisible"] as? Bool {
                self.webVisible = vis
            }
            if let archVis = statusObj["archiveVisible"] as? Bool {
                self.archiveVisible = archVis
            }
            if let cnt = statusObj["pushedTrackCount"] as? Int {
                self.pushedTrackCount = cnt
            }
            if let pending = statusObj["pendingTrack"] as? [String: Any],
               let pTitle = pending["title"] as? String, !pTitle.isEmpty {
                self.pendingTrackTitle = pTitle
                self.pendingTrackSecondsRemaining = (pending["secondsRemaining"] as? Int) ?? 0
            } else {
                self.pendingTrackTitle = ""
                self.pendingTrackSecondsRemaining = 0
            }
        }
    }

    private func loadLocalPushSecret() -> String {
        let path = configFilePath()
        guard let data = FileManager.default.contents(atPath: path),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let secret = obj["pushSecret"] as? String else { return "" }
        return secret.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func fetchRemoteTracklists() {
        guard let url = URL(string: "\(endpointUrl)/api/live/sets?limit=30&includeLive=1&fresh=1&t=\(Int(Date().timeIntervalSince1970))") else { return }
        isLoadingRemoteSets = true
        editorStatusMessage = "Loading live & archived tracklists from jkmclaren.com..."
        var req = URLRequest(url: url, timeoutInterval: 8.0)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, err in
            Task { @MainActor in
                guard let self = self else { return }
                self.isLoadingRemoteSets = false
                if let err = err {
                    self.editorStatusMessage = "❌ \(err.localizedDescription)"
                    return
                }
                guard let data = data,
                      let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                      let rawSets = root["sets"] as? [[String: Any]] else {
                    self.editorStatusMessage = "No tracklists found yet."
                    self.remoteSets = []
                    return
                }
                var parsed: [RemoteSetItem] = []
                for s in rawSets {
                    guard let id = s["id"] as? String else { continue }
                    let rawTracks = (s["tracks"] as? [[String: Any]]) ?? []
                    let tracks: [RemoteTrackItem] = rawTracks.compactMap { t in
                        guard let tid = t["id"] as? String else { return nil }
                        let l = (t["links"] as? [String: Any]) ?? [:]
                        return RemoteTrackItem(
                            id: tid,
                            position: (t["position"] as? Int) ?? 1,
                            artist: (t["artist"] as? String) ?? "",
                            title: (t["title"] as? String) ?? "",
                            key: (t["key"] as? String) ?? "",
                            bpm: t["bpm"] as? Double,
                            durationSec: (t["durationSec"] as? Int) ?? 0,
                            artworkUrl: (t["artworkUrl"] as? String) ?? "",
                            links: RemoteTrackLinks(
                                traxsource: (l["traxsource"] as? String) ?? "",
                                beatport: (l["beatport"] as? String) ?? "",
                                spotify: (l["spotify"] as? String) ?? "",
                                appleMusic: (l["appleMusic"] as? String) ?? ""
                            )
                        )
                    }
                    parsed.append(RemoteSetItem(
                        id: id,
                        title: (s["title"] as? String) ?? "Live Session",
                        station: (s["station"] as? String) ?? "",
                        showDate: (s["showDate"] as? String) ?? "",
                        status: (s["status"] as? String) ?? "archived",
                        trackCount: tracks.count,
                        tracks: tracks
                    ))
                }
                self.remoteSets = parsed
                self.editorStatusMessage = "Loaded \(parsed.count) set(s) from jkmclaren.com"
            }
        }.resume()
    }

    func saveEditedTrack(_ track: RemoteTrackItem, setMeta: RemoteSetItem) {
        let payload: [String: Any] = [
            "trackId": track.id,
            "setTitle": setMeta.title,
            "station": setMeta.station,
            "showDate": setMeta.showDate,
            "artist": track.artist,
            "title": track.title,
            "key": track.key,
            "bpm": track.bpm as Any,
            "durationSec": track.durationSec,
            "artworkUrl": track.artworkUrl,
            "links": [
                "traxsource": track.links.traxsource,
                "beatport": track.links.beatport,
                "spotify": track.links.spotify,
                "appleMusic": track.links.appleMusic
            ]
        ]
        editorStatusMessage = "Saving track to jkmclaren.com & Airtable..."
        postAdminOrBridge(bridgePath: "/api/website-live/track/update", directPath: "/api/live/track/update", payload: payload) { [weak self] ok, errMsg in
            self?.editorStatusMessage = ok ? "✅ Track saved!" : "❌ \(errMsg)"
            if ok { self?.fetchRemoteTracklists() }
        }
    }

    func deleteRemoteTrack(trackId: String) {
        editorStatusMessage = "Deleting track..."
        postAdminOrBridge(bridgePath: "/api/website-live/track/delete", directPath: "/api/live/track/delete", payload: ["trackId": trackId]) { [weak self] ok, errMsg in
            self?.editorStatusMessage = ok ? "✅ Track deleted" : "❌ \(errMsg)"
            if ok { self?.fetchRemoteTracklists() }
        }
    }

    func toggleDemoMode() {
        let nextDemo = !isDemoMode
        isDemoMode = nextDemo
        connectionTestStatus = nextDemo ? "🧪 Starting Demo (Deck Only)..." : "🧪 Clearing Demo..."

        if nextDemo {
            // Ensure Decks Bridge is running and wait reliably until :8080 is listening before sending Demo ON!
            if !VFXLauncherController.isPortOpen(port: 8080) {
                VFXLauncherController.shared.ensureBridgeStarted()
            }
            waitForBridgeAndPost(path: "/api/website-live/demo", payload: ["enabled": true]) { [weak self] in
                self?.pollBridgeStatus()
                self?.connectionTestStatus = "🧪 Demo ON (Deck tracks only)"
            }
        } else {
            // Turn Demo OFF: removes live demo tracks back to standby frame (never archived!)
            postAdminOrBridge(
                bridgePath: "/api/website-live/demo",
                directPath: "/api/live/clear",
                payload: ["enabled": false, "scope": "live"]
            ) { [weak self] ok, errMsg in
                guard let self = self else { return }
                self.isDemoMode = false
                self.isPushingLive = false
                self.pushedTrackCount = 0
                self.pendingTrackTitle = ""
                self.pendingTrackSecondsRemaining = 0
                self.connectionTestStatus = ok ? "🧪 Demo OFF (Standby)" : "❌ \(errMsg)"
            }
        }
    }

    func toggleArchiveVisibility() {
        let nextVis = !archiveVisible
        archiveVisible = nextVis
        editorStatusMessage = nextVis ? "Showing Recorded Tracklists section..." : "Hiding Recorded Tracklists section..."
        postAdminOrBridge(
            bridgePath: "/api/website-live/visibility",
            directPath: "/api/live/visibility",
            payload: ["archiveVisible": nextVis]
        ) { [weak self] ok, errMsg in
            guard let self = self else { return }
            if ok {
                self.archiveVisible = nextVis
                self.editorStatusMessage = nextVis ? "📚 Bottom Recorded Tracklists: ON" : "🙈 Bottom Recorded Tracklists: HIDDEN"
                self.connectionTestStatus = nextVis ? "📚 Archive ON" : "🙈 Archive Hidden"
            } else {
                self.archiveVisible = !nextVis
                self.editorStatusMessage = "❌ \(errMsg)"
            }
        }
    }

    func clearArchivedTracklists() {
        editorStatusMessage = "🧹 Clearing all recorded archived tracklists..."
        postAdminOrBridge(
            bridgePath: "/api/website-live/clear",
            directPath: "/api/live/clear",
            payload: ["scope": "archived"]
        ) { [weak self] ok, errMsg in
            guard let self = self else { return }
            if ok {
                self.editorStatusMessage = "✅ All recorded tracklists cleared from jkmclaren.com"
                self.fetchRemoteTracklists()
            } else {
                self.editorStatusMessage = "❌ \(errMsg)"
            }
        }
    }

    func toggleWebVisibility() {
        let nextVisible = !webVisible
        webVisible = nextVisible
        connectionTestStatus = nextVisible ? "👁️ Showing on web..." : "🙈 Hiding on web..."
        postAdminOrBridge(
            bridgePath: "/api/website-live/visibility",
            directPath: "/api/live/visibility",
            payload: ["visible": nextVisible]
        ) { [weak self] ok, errMsg in
            guard let self = self else { return }
            if ok {
                self.webVisible = nextVisible
                self.connectionTestStatus = nextVisible ? "👁️ Tracklist ON" : "🙈 Tracklist Hidden"
            } else {
                self.webVisible = !nextVisible
                self.connectionTestStatus = "❌ \(errMsg)"
            }
        }
    }

    func clearWebLiveTracklist() {
        connectionTestStatus = "🧹 Clearing live tracklist..."
        pendingTrackTitle = ""
        pendingTrackSecondsRemaining = 0
        postAdminOrBridge(
            bridgePath: "/api/website-live/clear",
            directPath: "/api/live/clear",
            payload: ["scope": "live"]
        ) { [weak self] ok, errMsg in
            guard let self = self else { return }
            if ok {
                self.isPushingLive = false
                self.pushedTrackCount = 0
                if TimeIsClockService.shared.isSetTimerRunning {
                    TimeIsClockService.shared.toggleSetTimer()
                }
                self.connectionTestStatus = "🧹 Cleared from web"
            } else {
                self.connectionTestStatus = "❌ \(errMsg)"
            }
        }
    }

    func deleteRemoteSet(setId: String) {
        editorStatusMessage = "Deleting set..."
        postAdminOrBridge(bridgePath: "/api/website-live/set/delete", directPath: "/api/live/set/delete", payload: ["setId": setId]) { [weak self] ok, errMsg in
            self?.editorStatusMessage = ok ? "✅ Set deleted" : "❌ \(errMsg)"
            if ok { self?.fetchRemoteTracklists() }
        }
    }

    func syncManualEditsFromAirtable() {
        editorStatusMessage = "Syncing manual edits from Airtable Tracklists → jkmclaren.com..."
        guard let url = URL(string: "http://127.0.0.1:8080/api/website-live/sync-airtable") else { return }
        var req = URLRequest(url: url, timeoutInterval: 15.0)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = "{}".data(using: .utf8)
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, err in
            Task { @MainActor in
                guard let self = self else { return }
                if let err = err {
                    self.editorStatusMessage = "❌ Bridge (:8080) offline: \(err.localizedDescription)"
                    return
                }
                if let data = data,
                   let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                   (json["ok"] as? Bool) == true {
                    let upd = (json["updated"] as? Int) ?? 0
                    let tot = (json["totalRows"] as? Int) ?? 0
                    self.editorStatusMessage = "✅ Synced \(upd)/\(tot) tracks from Airtable → jkmclaren.com"
                    self.fetchRemoteTracklists()
                } else {
                    let msg = (data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }?["error"] as? String) ?? "Sync failed"
                    self.editorStatusMessage = "❌ \(msg)"
                }
            }
        }.resume()
    }

    private func postAdminOrBridge(bridgePath: String, directPath: String, payload: [String: Any], completion: @escaping @MainActor (Bool, String) -> Void) {
        guard let body = try? JSONSerialization.data(withJSONObject: payload) else {
            completion(false, "Encoding error")
            return
        }
        // Try local bridge first (also mirrors to Airtable!), fallback directly to jkmclaren.com with Bearer secret
        if let bridgeUrl = URL(string: "http://127.0.0.1:8080\(bridgePath)") {
            var req = URLRequest(url: bridgeUrl, timeoutInterval: 5.0)
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = body
            URLSession.shared.dataTask(with: req) { [weak self] data, resp, err in
                let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
                if err == nil && code >= 200 && code < 300 {
                    Task { @MainActor in completion(true, "") }
                    return
                }
                Task { @MainActor in
                    guard let self = self else { return }
                    let secret = self.loadLocalPushSecret()
                    guard !secret.isEmpty, let directUrl = URL(string: "\(self.endpointUrl)\(directPath)") else {
                        completion(false, "Bridge offline & no local pushSecret")
                        return
                    }
                    var dReq = URLRequest(url: directUrl, timeoutInterval: 8.0)
                    dReq.httpMethod = "POST"
                    dReq.setValue("application/json", forHTTPHeaderField: "Content-Type")
                    dReq.setValue("Bearer \(secret)", forHTTPHeaderField: "Authorization")
                    dReq.httpBody = body
                    URLSession.shared.dataTask(with: dReq) { _, dResp, dErr in
                        let dCode = (dResp as? HTTPURLResponse)?.statusCode ?? 0
                        Task { @MainActor in
                            if dErr == nil && dCode >= 200 && dCode < 300 {
                                completion(true, "")
                            } else {
                                completion(false, dErr?.localizedDescription ?? "HTTP \(dCode)")
                            }
                        }
                    }.resume()
                }
            }.resume()
        }
    }

    func testConnection() {
        checkWebsiteHealth(silent: false)
    }

    func rescanWebsite() {
        checkWebsiteHealth(silent: false)
        refreshSchedule()
        pollBridgeStatus()
    }

    func checkWebsiteHealth(silent: Bool = false) {
        loadLocalConfig()
        guard let url = URL(string: "\(endpointUrl)/api/live/health") else { return }
        if !silent {
            isTestingConnection = true
            connectionTestStatus = "Testing..."
        }
        websiteHealthSubtitle = "Checking jkmclaren.com..."
        var req = URLRequest(url: url, timeoutInterval: 6.0)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, err in
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            Task { @MainActor in
                guard let self = self else { return }
                self.isTestingConnection = false
                if let err = err {
                    self.websiteOnline = false
                    self.websiteD1Ready = false
                    self.websiteHealthSubtitle = "Unreachable"
                    if !silent { self.connectionTestStatus = "❌ \(err.localizedDescription)" }
                    return
                }
                if code == 200, let data = data,
                   let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                   (json["ok"] as? Bool) == true {
                    let d1Bound = (json["d1Bound"] as? Bool) == true
                    let authSet = (json["authConfigured"] as? Bool) == true
                    self.websiteOnline = true
                    self.websiteD1Ready = d1Bound && authSet && self.secretConfigured
                    let d1 = d1Bound ? "D1 Ready" : "D1 Pending"
                    let auth = authSet ? "Secret Set" : "Worker Secret Missing"
                    let localOk = self.secretConfigured ? "" : " (Local Secret Missing)"
                    self.websiteHealthSubtitle = self.websiteD1Ready
                        ? "jkmclaren.com • D1 Ready"
                        : "\(d1) • \(auth)"
                    if !silent {
                        self.connectionTestStatus = "✅ \(d1) • \(auth)\(localOk)"
                    }
                } else {
                    self.websiteOnline = false
                    self.websiteD1Ready = false
                    self.websiteHealthSubtitle = "HTTP \(code) • Deploy site"
                    if !silent { self.connectionTestStatus = "⚠️ HTTP \(code) — Deploy website first" }
                }
            }
        }.resume()
    }

    func refreshSchedule() {
        let remoteUrlStr = "\(endpointUrl)/events.json?t=\(Int(Date().timeIntervalSince1970))"
        guard let url = URL(string: remoteUrlStr) else {
            loadLocalFallbackEvents()
            return
        }
        var req = URLRequest(url: url, timeoutInterval: 5.0)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, _ in
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            let decoded: [ScheduleEventItem]? = (code == 200 && data != nil)
                ? (try? JSONDecoder().decode([ScheduleEventItem].self, from: data!))
                : nil
            Task { @MainActor in
                if let decoded = decoded, !decoded.isEmpty {
                    self?.events = decoded
                    self?.evaluateSchedule()
                } else {
                    self?.loadLocalFallbackEvents()
                }
            }
        }.resume()
    }

    private func loadLocalFallbackEvents() {
        let path = localEventsFallbackPath()
        guard let data = FileManager.default.contents(atPath: path),
              let decoded = try? JSONDecoder().decode([ScheduleEventItem].self, from: data),
              !decoded.isEmpty else { return }
        DispatchQueue.main.async {
            self.events = decoded
            self.evaluateSchedule()
        }
    }

    private func londonCalendar() -> Calendar {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Europe/London") ?? .gmt
        return cal
    }

    private func parseTimeMinutes(_ timeStr: String) -> (Int, Int) {
        let parts = timeStr.split(separator: ":")
        let h = parts.count > 0 ? (Int(parts[0]) ?? 0) : 0
        let m = parts.count > 1 ? (Int(parts[1]) ?? 0) : 0
        return (h, m)
    }

    private func isBiweeklyShowWeek(checkDate: Date, refYmd: String?, cal: Calendar) -> Bool {
        guard let refYmd = refYmd, !refYmd.isEmpty else { return true }
        let parts = refYmd.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return true }
        var refComps = DateComponents()
        refComps.year = parts[0]; refComps.month = parts[1]; refComps.day = parts[2]; refComps.hour = 12
        guard let refDate = cal.date(from: refComps) else { return true }
        let d1 = cal.startOfDay(for: checkDate)
        let d2 = cal.startOfDay(for: refDate)
        let days = abs(cal.dateComponents([.day], from: d2, to: d1).day ?? 0)
        return (days / 7) % 2 == 0
    }

    private func loadScheduleImage(relPath: String?, cacheKey: inout String, assign: @escaping (NSImage?) -> Void) {
        let clean = (relPath ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if clean == cacheKey { return }
        cacheKey = clean
        guard !clean.isEmpty else {
            assign(nil)
            return
        }
        let parent = (VFXLauncherController.shared.config.projectPath as NSString).deletingLastPathComponent
        let publicDir = (parent as NSString).appendingPathComponent("jkmclaren-dj-website/public")
        let trimmed = clean.hasPrefix("/") ? String(clean.dropFirst()) : clean
        let localPath = (publicDir as NSString).appendingPathComponent(trimmed)
        if FileManager.default.fileExists(atPath: localPath), let img = NSImage(contentsOfFile: localPath) {
            assign(img)
            return
        }
        let base = endpointUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let urlStr = clean.lowercased().hasPrefix("http") ? clean : "\(base)/\(trimmed)"
        guard let url = URL(string: urlStr) else {
            assign(nil)
            return
        }
        URLSession.shared.dataTask(with: url) { data, _, _ in
            guard let data = data, let img = NSImage(data: data) else { return }
            DispatchQueue.main.async {
                assign(img)
            }
        }.resume()
    }

    private func evaluateSchedule() {
        guard !events.isEmpty else { return }
        let cal = londonCalendar()
        let now = Date()
        let nowComps = cal.dateComponents([.year, .month, .day, .hour, .minute, .weekday], from: now)
        let todayYmd = String(format: "%04d-%02d-%02d", nowComps.year ?? 2026, nowComps.month ?? 1, nowComps.day ?? 1)
        let currentMin = (nowComps.hour ?? 0) * 60 + (nowComps.minute ?? 0)
        let weekdayNames = ["", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        let todayName = weekdayNames[max(1, min(7, nowComps.weekday ?? 1))]

        var foundLive: (ScheduleEventItem, Date, Bool)? = nil
        var bestNext: (ScheduleEventItem, Date)? = nil

        for ev in events {
            guard let timeStr = ev.time, !timeStr.isEmpty else { continue }
            let recLower = (ev.recurrence ?? "").lowercased()
            let (hh, mm) = parseTimeMinutes(timeStr)
            let startMin = hh * 60 + mm
            let durHrs = ev.duration ?? 2.0
            let durMin = Int(round(durHrs * 60.0))
            let endMin = startMin + durMin

            // 1. Check live / 15m pre-window today
            var occursToday = false
            if recLower == "event" || recLower == "one-off" || recLower == "special scheduled" {
                occursToday = (ev.date == todayYmd)
            } else if let dow = ev.dayOfWeek, dow.lowercased() == todayName.lowercased() {
                occursToday = recLower.contains("bi-weekly") ? isBiweeklyShowWeek(checkDate: now, refYmd: ev.date, cal: cal) : true
            }

            if occursToday && currentMin >= startMin - 15 && currentMin < endMin + 15 {
                var sc = DateComponents()
                sc.year = nowComps.year; sc.month = nowComps.month; sc.day = nowComps.day; sc.hour = hh; sc.minute = mm
                if let startDt = cal.date(from: sc) {
                    let endDt = startDt.addingTimeInterval(Double(durMin) * 60.0)
                    let isExact = currentMin >= startMin && currentMin < endMin
                    if foundLive == nil || (isExact && foundLive?.2 == false) {
                        foundLive = (ev, endDt, isExact)
                    }
                }
            }

            // 2. Next future occurrence
            var candidateDate: Date? = nil
            if recLower == "event" || recLower == "one-off" || recLower == "special scheduled" {
                let p = (ev.date ?? "").split(separator: "-").compactMap { Int($0) }
                if p.count == 3 {
                    var c = DateComponents()
                    c.year = p[0]; c.month = p[1]; c.day = p[2]; c.hour = hh; c.minute = mm
                    candidateDate = cal.date(from: c)
                }
            } else if let dow = ev.dayOfWeek,
                      let targetIdx = weekdayNames.firstIndex(where: { $0.lowercased() == dow.lowercased() }) {
                var dayDiff = targetIdx - (nowComps.weekday ?? 1)
                if dayDiff < 0 { dayDiff += 7 }
                else if dayDiff == 0 && currentMin >= endMin { dayDiff = 7 }

                if let baseDay = cal.date(byAdding: .day, value: dayDiff, to: cal.startOfDay(for: now)) {
                    var targetDay = baseDay
                    if recLower.contains("bi-weekly") && !isBiweeklyShowWeek(checkDate: targetDay, refYmd: ev.date, cal: cal) {
                        targetDay = cal.date(byAdding: .day, value: 7, to: targetDay) ?? targetDay
                    }
                    var c = cal.dateComponents([.year, .month, .day], from: targetDay)
                    c.hour = hh; c.minute = mm
                    candidateDate = cal.date(from: c)
                }
            }

            if let dt = candidateDate, dt > now {
                if bestNext == nil || dt < bestNext!.1 {
                    bestNext = (ev, dt)
                }
            }
        }

        let df = DateFormatter()
        df.timeZone = cal.timeZone
        df.dateFormat = "EEE d MMM"

        if let (ev, endDt, isExact) = foundLive, isExact {
            self.isShowLiveNow = true
            self.isShowPreWindow = false
            self.isShowPreRecorded = (ev.preRecorded == true)
            self.liveShowEndDate = endDt
            self.nextShowStartDate = nil
            self.nextShowBadge = (ev.alias?.isEmpty == false ? ev.alias! : String((ev.station ?? "LIVE").prefix(4)).uppercased())
            self.nextShowTitle = ev.title ?? ev.station ?? "Live Broadcast"
            let durStr = ev.duration == 1 ? "1h" : "\(Int(ev.duration ?? 2))h"
            self.nextShowSubtitle = "\(ev.station ?? "jkmclaren") • \(ev.time ?? "") UK (\(durStr))"
            self.loadScheduleImage(relPath: ev.logo, cacheKey: &self.loadedLogoKey) { [weak self] img in self?.nextShowLogoImage = img }
            self.loadScheduleImage(relPath: ev.flyer, cacheKey: &self.loadedFlyerKey) { [weak self] img in self?.nextShowFlyerImage = img }
        } else if let (ev, startDt) = bestNext {
            self.isShowLiveNow = false
            self.isShowPreWindow = (foundLive != nil)
            self.isShowPreRecorded = (ev.preRecorded == true)
            self.liveShowEndDate = nil
            self.nextShowStartDate = startDt
            self.nextShowBadge = (ev.alias?.isEmpty == false ? ev.alias! : String((ev.station ?? "SET").prefix(4)).uppercased())
            self.nextShowTitle = ev.title ?? ev.station ?? "Scheduled Broadcast"
            let durStr = ev.duration == 1 ? "1h" : "\(Int(ev.duration ?? 2))h"
            self.nextShowSubtitle = "\(ev.station ?? "jkmclaren") • \(df.string(from: startDt)) • \(ev.time ?? "") UK (\(durStr))"
            self.loadScheduleImage(relPath: ev.logo, cacheKey: &self.loadedLogoKey) { [weak self] img in self?.nextShowLogoImage = img }
            self.loadScheduleImage(relPath: ev.flyer, cacheKey: &self.loadedFlyerKey) { [weak self] img in self?.nextShowFlyerImage = img }
        }
        updateLiveCountdowns(allowReschedule: false)
    }

    private func updateLiveCountdowns(allowReschedule: Bool = true) {
        let now = Date()
        if isShowLiveNow, let endDt = liveShowEndDate {
            let rem = max(0, Int(endDt.timeIntervalSince(now)))
            let h = rem / 3600
            let m = (rem % 3600) / 60
            nextShowCountdown = h > 0 ? String(format: "%dh %02dm LEFT", h, m) : "\(m)m LEFT"
            if rem == 0 && allowReschedule {
                liveShowEndDate = nil
                evaluateSchedule()
            }
        } else if let startDt = nextShowStartDate {
            let diff = max(0, Int(startDt.timeIntervalSince(now)))
            if diff == 0 && allowReschedule {
                nextShowStartDate = nil
                evaluateSchedule()
                return
            }
            let d = diff / 86400
            let h = (diff % 86400) / 3600
            let m = (diff % 3600) / 60
            let s = diff % 60
            if d > 0 {
                nextShowCountdown = String(format: "IN %dd %dh %02dm", d, h, m)
            } else if h > 0 {
                nextShowCountdown = String(format: "IN %dh %02dm %02ds", h, m, s)
            } else {
                nextShowCountdown = String(format: "IN %dm %02ds", m, s)
            }
        }
    }
}

struct TimeIsBannerView: View {
    @ObservedObject var clock = TimeIsClockService.shared
    @ObservedObject var webSync = WebsiteLiveSyncService.shared

    var body: some View {
        VStack(spacing: 8) {
            // Row 1: Atomic Clock + Handover + Enlarged Set Monitoring & Timer + time.is
            HStack(spacing: 12) {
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

                Spacer(minLength: 8)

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
                .padding(.vertical, 6)
                .background(Color.black.opacity(0.45))
                .clipShape(RoundedRectangle(cornerRadius: 7))
                .overlay(
                    RoundedRectangle(cornerRadius: 7)
                        .stroke(
                            clock.isLastMinute ? Color(hex: "#FF4D6D").opacity(0.7) :
                            (clock.isLastFiveMinutes ? Color(hex: "#F59E0B").opacity(0.6) : Color(hex: "#00F2FE").opacity(0.28)),
                            lineWidth: 1
                        )
                )

                // Enlarged DJ Set Monitoring Play/Stop Button & Bigger Set Timer
                HStack(spacing: 8) {
                    Button(action: { webSync.toggleSetMonitoring() }) {
                        HStack(spacing: 6) {
                            Text(clock.isSetTimerRunning ? "⏹" : "▶")
                                .font(.system(size: 11.5, weight: .black))
                            Text(clock.isSetTimerRunning ? "STOP SET" : "START SET")
                                .font(.system(size: 11, weight: .black, design: .monospaced))
                        }
                        .foregroundColor(clock.isSetTimerRunning ? .white : Color(hex: "#041612"))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(
                            LinearGradient(
                                colors: clock.isSetTimerRunning
                                    ? [Color(hex: "#FF2A5F"), Color(hex: "#FF6B00")]
                                    : [Color(hex: "#34D399"), Color(hex: "#00FFCC")],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 7))
                        .shadow(
                            color: (clock.isSetTimerRunning ? Color(hex: "#FF2A5F") : Color(hex: "#00FFCC")).opacity(0.45),
                            radius: 6
                        )
                    }
                    .buttonStyle(.plain)
                    .help("Start or Stop Live DJ Set Monitoring & Website Tracklist Capture")

                    Text(clock.setTimerString)
                        .font(.system(size: 16, weight: .black, design: .monospaced))
                        .foregroundColor(clock.isSetTimerRunning ? Color(hex: "#4ADE80") : .white)

                    Button(action: { clock.resetSetTimer() }) {
                        Text("⟲")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(.white.opacity(0.85))
                            .frame(width: 24, height: 24)
                            .background(Color.white.opacity(0.10))
                            .clipShape(RoundedRectangle(cornerRadius: 5))
                    }
                    .buttonStyle(.plain)
                    .help("Reset DJ Set Timer")
                }
                .padding(.horizontal, 9)
                .padding(.vertical, 5)
                .background(Color.black.opacity(0.52))
                .clipShape(RoundedRectangle(cornerRadius: 8))
                .overlay(
                    RoundedRectangle(cornerRadius: 8)
                        .stroke(clock.isSetTimerRunning ? Color(hex: "#FF2A5F").opacity(0.65) : Color(hex: "#00FFCC").opacity(0.32), lineWidth: 1)
                )

                // Re-Sync & Open time.is
                HStack(spacing: 5) {
                    Button(action: { clock.syncAtomicTime() }) {
                        Text("🔄")
                            .font(.system(size: 11))
                            .padding(.horizontal, 7)
                            .padding(.vertical, 6)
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
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundColor(Color(hex: "#00FFCC"))
                            .padding(.horizontal, 8)
                            .padding(.vertical, 6)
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

            Rectangle()
                .fill(Color.white.opacity(0.08))
                .frame(height: 1)

            // Row 2: Clean Website Live Controls (Mode + Slow-Flashing Demo + Status | Compact Actions)
            HStack(spacing: 10) {
                HStack(spacing: 6) {
                    Text("🌐 WEB")
                        .font(.system(size: 9.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "#7DF2FF"))

                    HStack(spacing: 2) {
                        ForEach(["auto", "on", "off"], id: \.self) { mode in
                            let isSelected = webSync.pushMode == mode
                            let activeColor: Color = mode == "auto" ? Color(hex: "#00E1FF") : (mode == "on" ? Color(hex: "#34D399") : Color(hex: "#F87171"))
                            Button(action: { webSync.setPushMode(mode) }) {
                                Text(mode.uppercased())
                                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                    .foregroundColor(isSelected ? Color(hex: "#041019") : Color.white.opacity(0.72))
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(isSelected ? activeColor : Color.clear)
                                    .clipShape(RoundedRectangle(cornerRadius: 4))
                            }
                            .buttonStyle(.plain)
                            .help(
                                mode == "auto"
                                    ? "AUTO (Default): Automatically pushes live tracks during scheduled Airtable shows"
                                    : (mode == "on" ? "ON: Push all tracks live whenever START SET is running" : "OFF: Monitor set locally without pushing to website")
                            )
                        }
                    }
                    .padding(2)
                    .background(Color.black.opacity(0.45))
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                    .overlay(
                        RoundedRectangle(cornerRadius: 6)
                            .stroke(Color.white.opacity(0.12), lineWidth: 1)
                    )
                }

                // Slow-Flashing DEMO Toggle Button (Deck Tracks Only)
                Button(action: { webSync.toggleDemoMode() }) {
                    HStack(spacing: 6) {
                        Circle()
                            .fill(webSync.isDemoMode ? Color(hex: "#E879F9") : Color(hex: "#A855F7").opacity(0.45))
                            .frame(width: 7.5, height: 7.5)
                            .opacity(webSync.isDemoMode ? (webSync.demoPulseBright ? 1.0 : 0.22) : 0.75)
                            .shadow(
                                color: webSync.isDemoMode ? Color(hex: "#E879F9").opacity(webSync.demoPulseBright ? 0.95 : 0.15) : Color.clear,
                                radius: webSync.demoPulseBright ? 6 : 2
                            )
                            .animation(.easeInOut(duration: 0.85), value: webSync.demoPulseBright)

                        Text(webSync.isDemoMode ? "DEMO ON" : "DEMO")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                    }
                    .foregroundColor(webSync.isDemoMode ? .white : Color(hex: "#D8B4FE"))
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4.5)
                    .background(
                        webSync.isDemoMode
                            ? Color(hex: "#9333EA").opacity(webSync.demoPulseBright ? 0.92 : 0.45)
                            : Color(hex: "#A855F7").opacity(0.14)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                    .overlay(
                        RoundedRectangle(cornerRadius: 6)
                            .stroke(Color(hex: "#C084FC").opacity(webSync.isDemoMode ? (webSync.demoPulseBright ? 0.98 : 0.4) : 0.42), lineWidth: 1)
                    )
                    .shadow(
                        color: webSync.isDemoMode ? Color(hex: "#A855F7").opacity(webSync.demoPulseBright ? 0.55 : 0.12) : Color.clear,
                        radius: 8
                    )
                    .animation(.easeInOut(duration: 0.85), value: webSync.demoPulseBright)
                }
                .buttonStyle(.plain)
                .help("1-click Demo ON/OFF: streams real Denon deck tracks straight to jkmclaren.com (turning OFF clears back to standby)")

                // Concise Live Status Pill
                let statusText: String = {
                    if !webSync.pendingTrackTitle.isEmpty && webSync.pendingTrackSecondsRemaining > 0 {
                        return "⏳ \"\(webSync.pendingTrackTitle)\" in \(webSync.pendingTrackSecondsRemaining)s"
                    }
                    if webSync.isDemoMode {
                        return webSync.pushedTrackCount > 0 ? "● DEMO LIVE (\(webSync.pushedTrackCount) deck)" : "● DEMO READY — Play deck"
                    }
                    if webSync.isPushingLive { return "● LIVE (\(webSync.pushedTrackCount) tracks)" }
                    if webSync.pushMode == "off" { return "○ Local Only" }
                    if webSync.pushMode == "on" { return "● ON Armed" }
                    if webSync.isShowLiveNow || webSync.isShowPreWindow {
                        return webSync.isShowPreRecorded ? "○ PRE-REC (No Auto)" : "● AUTO Armed"
                    }
                    return "○ AUTO Standby"
                }()

                Text(statusText)
                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                    .foregroundColor(
                        webSync.isDemoMode ? Color(hex: "#E9D5FF") :
                        ((!webSync.pendingTrackTitle.isEmpty || webSync.isPushingLive) ? Color(hex: "#FF6B93") : Color(hex: "#94A3B8"))
                    )
                    .lineLimit(1)

                Spacer(minLength: 8)

                // Compact Right-Aligned Action Group
                HStack(spacing: 6) {
                    Button(action: { webSync.toggleWebVisibility() }) {
                        HStack(spacing: 4) {
                            Text(webSync.webVisible ? "👁️" : "🙈")
                                .font(.system(size: 9.5))
                            Text(webSync.webVisible ? "Show On" : "Hidden")
                                .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                        }
                        .foregroundColor(webSync.webVisible ? Color(hex: "#7DF2FF") : Color(hex: "#FCD34D"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background((webSync.webVisible ? Color(hex: "#00E1FF") : Color(hex: "#F59E0B")).opacity(0.13))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke((webSync.webVisible ? Color(hex: "#00E1FF") : Color(hex: "#F59E0B")).opacity(0.4), lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                    .help("Show or hide tracklist display on jkmclaren.com")

                    Button(action: { webSync.clearWebLiveTracklist() }) {
                        HStack(spacing: 4) {
                            Text("🧹")
                                .font(.system(size: 9.5))
                            Text("Clear")
                                .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                        }
                        .foregroundColor(Color(hex: "#FF8C9A"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color(hex: "#FF2A5F").opacity(0.13))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(Color(hex: "#FF2A5F").opacity(0.38), lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                    .help("Clear active live tracklist from jkmclaren.com")

                    Button(action: {
                        webSync.fetchRemoteTracklists()
                        webSync.showTracklistEditor = true
                    }) {
                        HStack(spacing: 4) {
                            Text("✏️")
                                .font(.system(size: 9.5))
                            Text("Manage")
                                .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                        }
                        .foregroundColor(Color(hex: "#E2E8F0"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color.white.opacity(0.09))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(Color.white.opacity(0.20), lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                    .help("Manage & edit website tracklists, toggle Bottom Archive, or clear archived sets")

                    Button(action: {
                        if let url = URL(string: webSync.endpointUrl) {
                            NSWorkspace.shared.open(url)
                        }
                    }) {
                        Text("↗ Site")
                            .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                            .foregroundColor(Color.white.opacity(0.82))
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(Color.white.opacity(0.08))
                            .clipShape(RoundedRectangle(cornerRadius: 6))
                            .overlay(
                                RoundedRectangle(cornerRadius: 6)
                                    .stroke(Color.white.opacity(0.14), lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                    .help("Open https://jkmclaren.com")

                    Button(action: {
                        webSync.loadLocalConfig()
                        webSync.settingsTestStatus = ""
                        webSync.showSettingsSheet = true
                    }) {
                        Text("⚙️")
                            .font(.system(size: 10.5))
                            .foregroundColor(Color(hex: "#7DF2FF"))
                            .padding(.horizontal, 7)
                            .padding(.vertical, 3.5)
                            .background(Color(hex: "#00E1FF").opacity(0.12))
                            .clipShape(RoundedRectangle(cornerRadius: 6))
                            .overlay(
                                RoundedRectangle(cornerRadius: 6)
                                    .stroke(Color(hex: "#00E1FF").opacity(0.36), lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                    .help("Configure Website Live Push Secret, Brave Search API Key & On-Air Gate Settings")
                }
            }
            .padding(.top, 1)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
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
        .sheet(isPresented: $webSync.showTracklistEditor) {
            WebsiteTracklistEditorSheet(webSync: webSync)
        }
        .sheet(isPresented: $webSync.showSettingsSheet) {
            WebsitePushSettingsSheet(webSync: webSync)
        }
    }
}

struct WebsitePushSettingsSheet: View {
    @ObservedObject var webSync: WebsiteLiveSyncService
    @Environment(\.dismiss) private var dismiss

    @State private var endpoint: String = ""
    @State private var pushSecret: String = ""
    @State private var braveApiKey: String = ""
    @State private var spotifyClientId: String = ""
    @State private var spotifyClientSecret: String = ""
    @State private var beatportToken: String = ""
    @State private var publishDelaySec: Int = 120
    @State private var minFaderPct: Double = 75
    @State private var airtableSyncEnabled: Bool = false

    private func statusBadge(_ label: String, active: Bool) -> some View {
        HStack(spacing: 4) {
            Circle()
                .fill(active ? Color(hex: "#00FF88") : Color(hex: "#64748B"))
                .frame(width: 6, height: 6)
            Text(label)
                .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                .foregroundColor(active ? Color(hex: "#8AFFC8") : Color(hex: "#94A3B8"))
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 3)
        .background((active ? Color(hex: "#00FF88") : Color.white).opacity(active ? 0.14 : 0.06))
        .clipShape(Capsule())
        .overlay(
            Capsule().stroke((active ? Color(hex: "#00FF88") : Color.white).opacity(active ? 0.42 : 0.14), lineWidth: 1)
        )
    }

    var body: some View {
        VStack(spacing: 0) {
            // Header
            HStack(spacing: 10) {
                Text("⚙️ Website Live Push & API Keys")
                    .font(.system(size: 14, weight: .heavy))
                    .foregroundColor(.white)
                Spacer()
                HStack(spacing: 5) {
                    statusBadge("Secret", active: webSync.secretConfigured)
                    statusBadge("Brave", active: webSync.braveKeyConfigured)
                    statusBadge("Spotify", active: webSync.spotifyConfigured)
                }
                Button("Close") { dismiss() }
                    .buttonStyle(.bordered)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 13)
            .background(Color.white.opacity(0.04))

            Divider().background(Color.white.opacity(0.1))

            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    // Section 1: Endpoint & Secret
                    VStack(alignment: .leading, spacing: 8) {
                        Text("WEBSITE CONNECTION")
                            .font(.system(size: 10, weight: .heavy, design: .monospaced))
                            .foregroundColor(Color(hex: "#6CECFF"))

                        VStack(alignment: .leading, spacing: 4) {
                            Text("Website Endpoint URL")
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundColor(.white.opacity(0.85))
                            TextField("https://jkmclaren.com", text: $endpoint)
                                .textFieldStyle(.roundedBorder)
                        }

                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text("Live Push Secret (LIVE_PUSH_SECRET)")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.85))
                                Spacer()
                                Text(webSync.secretConfigured ? "✓ Saved (leave blank to keep)" : "Not set")
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundColor(webSync.secretConfigured ? Color(hex: "#8AFFC8") : Color(hex: "#FCD34D"))
                            }
                            SecureField("Leave blank to keep existing secret", text: $pushSecret)
                                .textFieldStyle(.roundedBorder)
                        }
                    }
                    .padding(12)
                    .background(Color.white.opacity(0.035))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.09), lineWidth: 1))

                    // Section 2: Store & Streaming API Keys
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text("STORE & STREAMING LINK API KEYS")
                                .font(.system(size: 10, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#6CECFF"))
                            Spacer()
                            Button("Brave Dashboard ↗") {
                                if let url = URL(string: "https://api-dashboard.search.brave.com/") {
                                    NSWorkspace.shared.open(url)
                                }
                            }
                            .buttonStyle(.link)
                            .font(.system(size: 10.5, weight: .semibold))
                        }

                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text("Brave Search API Key (Traxsource, Beatport, Juno, Bandcamp & Spotify)")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.85))
                                Spacer()
                                Text(webSync.braveKeyConfigured ? "✓ Saved (leave blank to keep)" : "Not set")
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundColor(webSync.braveKeyConfigured ? Color(hex: "#8AFFC8") : Color(hex: "#94A3B8"))
                            }
                            SecureField("Paste full bsk_... key (leave blank to keep existing)", text: $braveApiKey)
                                .textFieldStyle(.roundedBorder)
                            Text("Apple Music & Deezer work automatically. Brave Search free monthly credits ($5/mo = 1,000 searches) unlock Traxsource, Beatport, Juno, Bandcamp & Spotify links.")
                                .font(.system(size: 10))
                                .foregroundColor(.white.opacity(0.55))
                        }

                        HStack(spacing: 10) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Spotify Client ID (Optional)")
                                    .font(.system(size: 10.5, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.72))
                                TextField("Optional — Brave handles Spotify", text: $spotifyClientId)
                                    .textFieldStyle(.roundedBorder)
                            }
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Spotify Client Secret (Optional)")
                                    .font(.system(size: 10.5, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.72))
                                SecureField("Optional", text: $spotifyClientSecret)
                                    .textFieldStyle(.roundedBorder)
                            }
                        }

                        VStack(alignment: .leading, spacing: 4) {
                            Text("Beatport v4 API Token (Optional)")
                                .font(.system(size: 10.5, weight: .semibold))
                                .foregroundColor(.white.opacity(0.72))
                            SecureField("Optional — Brave handles Beatport automatically", text: $beatportToken)
                                .textFieldStyle(.roundedBorder)
                        }
                    }
                    .padding(12)
                    .background(Color.white.opacity(0.035))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.09), lineWidth: 1))

                    // Section 3: On-Air Mixing Gate & Airtable
                    VStack(alignment: .leading, spacing: 10) {
                        Text("ON-AIR MIXING GATE & SYNC")
                            .font(.system(size: 10, weight: .heavy, design: .monospaced))
                            .foregroundColor(Color(hex: "#6CECFF"))

                        HStack(spacing: 16) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("On-Air Dwell Delay: \(publishDelaySec)s")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.85))
                                Stepper("Delay", value: $publishDelaySec, in: 15...300, step: 15)
                                    .labelsHidden()
                            }
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Min Channel Fader: \(Int(minFaderPct))%")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.85))
                                Slider(value: $minFaderPct, in: 0...100, step: 5)
                                    .frame(width: 180)
                            }
                            Spacer()
                        }

                        Toggle(isOn: $airtableSyncEnabled) {
                            Text("Mirror published tracks to Airtable Tracklists table")
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundColor(.white.opacity(0.82))
                        }
                        .toggleStyle(.switch)

                        Text("Settings save locally to server/website-push-config.json (gitignored — never pushed to GitHub) and sync immediately with the Web Console & Bridge (:8080).")
                            .font(.system(size: 10))
                            .foregroundColor(.white.opacity(0.5))
                    }
                    .padding(12)
                    .background(Color.white.opacity(0.035))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.09), lineWidth: 1))
                }
                .padding(16)
            }

            Divider().background(Color.white.opacity(0.1))

            // Footer actions
            HStack(spacing: 10) {
                Button("🔌 Test Connection") {
                    webSync.testWebsiteConnectionDirect(endpointOverride: endpoint, secretOverride: pushSecret)
                }
                .buttonStyle(.bordered)

                if !webSync.settingsTestStatus.isEmpty {
                    Text(webSync.settingsTestStatus)
                        .font(.system(size: 10.5, weight: .semibold, design: .monospaced))
                        .foregroundColor(
                            webSync.settingsTestStatus.hasPrefix("✅") ? Color(hex: "#8AFFC8") :
                            webSync.settingsTestStatus.hasPrefix("❌") ? Color(hex: "#FF8C9A") : Color(hex: "#FCD34D")
                        )
                        .lineLimit(1)
                }

                Spacer()

                Button("Cancel") { dismiss() }
                    .buttonStyle(.bordered)

                Button(action: {
                    webSync.saveFullSettings(
                        endpoint: endpoint,
                        pushSecret: pushSecret,
                        braveApiKey: braveApiKey,
                        spotifyClientId: spotifyClientId,
                        spotifyClientSecret: spotifyClientSecret,
                        beatportToken: beatportToken,
                        publishDelaySec: publishDelaySec,
                        minFaderLevel: minFaderPct / 100.0,
                        airtableSyncEnabled: airtableSyncEnabled
                    )
                    pushSecret = ""
                    braveApiKey = ""
                    spotifyClientSecret = ""
                    beatportToken = ""
                }) {
                    Text("💾 Save Settings")
                        .font(.system(size: 11.5, weight: .bold))
                        .foregroundColor(Color(hex: "#041A12"))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 6)
                        .background(Color(hex: "#00FFAA"))
                        .clipShape(RoundedRectangle(cornerRadius: 7))
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 12)
            .background(Color.white.opacity(0.035))
        }
        .frame(width: 620, height: 590)
        .background(Color(hex: "#0B0F1A"))
        .preferredColorScheme(.dark)
        .onAppear {
            webSync.loadLocalConfig()
            endpoint = webSync.endpointUrl
            publishDelaySec = webSync.publishDelaySec
            minFaderPct = (webSync.minFaderLevel * 100).rounded()
            airtableSyncEnabled = webSync.airtableSyncEnabled
        }
    }
}

struct WebsiteTracklistEditorSheet: View {
    @ObservedObject var webSync: WebsiteLiveSyncService
    @Environment(\.dismiss) private var dismiss

    @State private var selectedSetId: String = ""
    @State private var editingTrack: WebsiteLiveSyncService.RemoteTrackItem? = nil
    @State private var editArtist: String = ""
    @State private var editTitle: String = ""
    @State private var editKey: String = ""
    @State private var editBpm: String = ""
    @State private var editLength: String = ""
    @State private var editArt: String = ""
    @State private var editTrax: String = ""
    @State private var editBeatport: String = ""
    @State private var editSpotify: String = ""
    @State private var editApple: String = ""

    private var activeSet: WebsiteLiveSyncService.RemoteSetItem? {
        if let found = webSync.remoteSets.first(where: { $0.id == selectedSetId }) { return found }
        return webSync.remoteSets.first
    }

    private func formatLength(_ sec: Int) -> String {
        guard sec > 0 else { return "" }
        return String(format: "%d:%02d", sec / 60, sec % 60)
    }

    private func parseLength(_ text: String) -> Int {
        let s = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.contains(":") {
            let p = s.split(separator: ":").compactMap { Int($0) }
            if p.count == 2 { return max(0, p[0] * 60 + p[1]) }
        }
        return max(0, Int(s) ?? 0)
    }

    private func beginEditing(_ trk: WebsiteLiveSyncService.RemoteTrackItem) {
        editingTrack = trk
        editArtist = trk.artist
        editTitle = trk.title
        editKey = trk.key
        editBpm = trk.bpm != nil ? String(format: "%.1f", trk.bpm!) : ""
        editLength = formatLength(trk.durationSec)
        editArt = trk.artworkUrl
        editTrax = trk.links.traxsource
        editBeatport = trk.links.beatport
        editSpotify = trk.links.spotify
        editApple = trk.links.appleMusic
    }

    var body: some View {
        VStack(spacing: 12) {
            HStack {
                Text("✏️ Website Tracklist Manager (jkmclaren.com & Airtable)")
                    .font(.system(size: 14, weight: .heavy))
                    .foregroundColor(.white)
                Spacer()
                Button(webSync.archiveVisible ? "📚 Bottom Archive: ON" : "🙈 Bottom Archive: OFF") {
                    webSync.toggleArchiveVisibility()
                }
                .buttonStyle(.bordered)
                .help("Show or hide the Recorded Set Tracklists section at the bottom of jkmclaren.com")
                Button(role: .destructive) {
                    webSync.clearArchivedTracklists()
                } label: {
                    Text("🧹 Clear Archived")
                }
                .buttonStyle(.bordered)
                .help("Delete all recorded archived sets from the bottom of jkmclaren.com")
                Button("🔄 Sync Airtable") { webSync.syncManualEditsFromAirtable() }
                    .buttonStyle(.bordered)
                Button("↻") { webSync.fetchRemoteTracklists() }
                    .buttonStyle(.bordered)
                Button("Close") { dismiss() }
                    .buttonStyle(.borderedProminent)
            }

            if !webSync.remoteSets.isEmpty {
                HStack(spacing: 10) {
                    Picker("Select Set", selection: $selectedSetId) {
                        ForEach(webSync.remoteSets) { s in
                            let tag = s.status == "live" ? "🔴 LIVE" : (s.showDate.isEmpty ? "ARCHIVED" : s.showDate)
                            Text("[\(tag)] \(s.title) (\(s.tracks.count) tracks)").tag(s.id)
                        }
                    }
                    .labelsHidden()
                    .onAppear {
                        if selectedSetId.isEmpty, let first = webSync.remoteSets.first { selectedSetId = first.id }
                    }

                    if let setObj = activeSet {
                        Button(role: .destructive) {
                            webSync.deleteRemoteSet(setId: setObj.id)
                            editingTrack = nil
                        } label: {
                            Text("🗑️ Delete Set")
                        }
                        .buttonStyle(.bordered)
                    }
                }
            }

            if let edit = editingTrack, let setObj = activeSet {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Editing Track #\(edit.position)")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(Color(hex: "#00FFCC"))
                    HStack(spacing: 8) {
                        TextField("Artist", text: $editArtist).textFieldStyle(.roundedBorder)
                        TextField("Title", text: $editTitle).textFieldStyle(.roundedBorder)
                    }
                    HStack(spacing: 8) {
                        TextField("Key (e.g. 8A)", text: $editKey).textFieldStyle(.roundedBorder).frame(width: 110)
                        TextField("BPM", text: $editBpm).textFieldStyle(.roundedBorder).frame(width: 90)
                        TextField("Length (mm:ss)", text: $editLength).textFieldStyle(.roundedBorder).frame(width: 110)
                        TextField("Artwork URL", text: $editArt).textFieldStyle(.roundedBorder)
                    }
                    HStack(spacing: 8) {
                        TextField("Traxsource URL", text: $editTrax).textFieldStyle(.roundedBorder)
                        TextField("Beatport URL", text: $editBeatport).textFieldStyle(.roundedBorder)
                    }
                    HStack(spacing: 8) {
                        TextField("Spotify URL (fallback)", text: $editSpotify).textFieldStyle(.roundedBorder)
                        TextField("Apple Music URL (fallback)", text: $editApple).textFieldStyle(.roundedBorder)
                    }
                    HStack {
                        Spacer()
                        Button("Cancel") { editingTrack = nil }
                            .buttonStyle(.bordered)
                        Button("💾 Save to Website & Airtable") {
                            var updated = edit
                            updated.artist = editArtist.trimmingCharacters(in: .whitespacesAndNewlines)
                            updated.title = editTitle.trimmingCharacters(in: .whitespacesAndNewlines)
                            updated.key = editKey.trimmingCharacters(in: .whitespacesAndNewlines)
                            updated.bpm = Double(editBpm.trimmingCharacters(in: .whitespacesAndNewlines))
                            updated.durationSec = parseLength(editLength)
                            updated.artworkUrl = editArt.trimmingCharacters(in: .whitespacesAndNewlines)
                            updated.links = WebsiteLiveSyncService.RemoteTrackLinks(
                                traxsource: editTrax.trimmingCharacters(in: .whitespacesAndNewlines),
                                beatport: editBeatport.trimmingCharacters(in: .whitespacesAndNewlines),
                                spotify: editSpotify.trimmingCharacters(in: .whitespacesAndNewlines),
                                appleMusic: editApple.trimmingCharacters(in: .whitespacesAndNewlines)
                            )
                            webSync.saveEditedTrack(updated, setMeta: setObj)
                            editingTrack = nil
                        }
                        .buttonStyle(.borderedProminent)
                    }
                }
                .padding(10)
                .background(Color(hex: "#0F1B2E"))
                .clipShape(RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color(hex: "#00E1FF").opacity(0.45), lineWidth: 1))
            }

            ScrollView {
                if let setObj = activeSet, !setObj.tracks.isEmpty {
                    VStack(spacing: 6) {
                        ForEach(setObj.tracks) { trk in
                            HStack(spacing: 10) {
                                Text(String(format: "%02d", trk.position))
                                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                                    .foregroundColor(.gray)
                                    .frame(width: 24)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(trk.title)
                                        .font(.system(size: 12, weight: .bold))
                                        .foregroundColor(.white)
                                    Text("\(trk.artist) • Key: \(trk.key.isEmpty ? "—" : trk.key) • \(trk.bpm != nil ? String(format: "%.1f BPM", trk.bpm!) : "—") • \(formatLength(trk.durationSec).isEmpty ? "—" : formatLength(trk.durationSec))")
                                        .font(.system(size: 10.5))
                                        .foregroundColor(Color.white.opacity(0.65))
                                }
                                Spacer()
                                Button("✏️ Edit") { beginEditing(trk) }
                                    .buttonStyle(.bordered)
                                Button("🗑️") { webSync.deleteRemoteTrack(trackId: trk.id) }
                                    .buttonStyle(.bordered)
                            }
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(Color.white.opacity(0.05))
                            .clipShape(RoundedRectangle(cornerRadius: 7))
                        }
                    }
                } else {
                    Text("No live or archived tracklists on jkmclaren.com yet.\nActivate a set with ON (or during a scheduled show in AUTO) and play a track for 60 seconds.")
                        .font(.system(size: 12))
                        .foregroundColor(.gray)
                        .multilineTextAlignment(.center)
                        .padding(32)
                }
            }

            HStack {
                Text(webSync.editorStatusMessage)
                    .font(.system(size: 11, weight: .semibold, design: .monospaced))
                    .foregroundColor(Color(hex: "#7DF2FF"))
                Spacer()
            }
        }
        .padding(16)
        .frame(width: 860, height: 560)
        .background(Color(hex: "#090D18"))
    }
}

struct NextScheduledSetStripView: View {
    @ObservedObject var webSync = WebsiteLiveSyncService.shared
    @State private var showFlyerPopover: Bool = false

    var body: some View {
        HStack(spacing: 10) {
            // Event Flyer + Radio Station Logo Artwork Cluster
            if webSync.nextShowFlyerImage != nil || webSync.nextShowLogoImage != nil {
                HStack(spacing: 6) {
                    if let flyerImg = webSync.nextShowFlyerImage {
                        Button(action: { showFlyerPopover.toggle() }) {
                            Image(nsImage: flyerImg)
                                .resizable()
                                .aspectRatio(contentMode: .fill)
                                .frame(width: 38, height: 38)
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 6)
                                        .stroke(webSync.isShowLiveNow ? Color(hex: "#FF4275") : Color(hex: "#00E1FF").opacity(0.65), lineWidth: 1.2)
                                )
                                .shadow(color: (webSync.isShowLiveNow ? Color(hex: "#FF2A5F") : Color(hex: "#00E1FF")).opacity(0.32), radius: 5)
                        }
                        .buttonStyle(.plain)
                        .help("Click to preview full-size show flyer")
                        .popover(isPresented: $showFlyerPopover, arrowEdge: .bottom) {
                            VStack(spacing: 8) {
                                Text("🖼️ \(webSync.nextShowTitle)")
                                    .font(.system(size: 12, weight: .bold))
                                    .foregroundColor(.white)
                                Image(nsImage: flyerImg)
                                    .resizable()
                                    .aspectRatio(contentMode: .fit)
                                    .frame(maxWidth: 340, maxHeight: 380)
                                    .clipShape(RoundedRectangle(cornerRadius: 8))
                            }
                            .padding(12)
                            .background(Color(hex: "#0B1020"))
                        }
                    }

                    if let logoImg = webSync.nextShowLogoImage {
                        Image(nsImage: logoImg)
                            .resizable()
                            .aspectRatio(contentMode: .fit)
                            .frame(width: 28, height: 28)
                            .padding(2)
                            .background(Color(hex: "#080B14").opacity(0.92))
                            .clipShape(RoundedRectangle(cornerRadius: 6))
                            .overlay(
                                RoundedRectangle(cornerRadius: 6)
                                    .stroke(webSync.isShowLiveNow ? Color(hex: "#FF5983").opacity(0.55) : Color.white.opacity(0.18), lineWidth: 1)
                            )
                            .help("Radio Station Logo")
                    }
                }
            }

            HStack(spacing: 6) {
                Circle()
                    .fill(webSync.isShowLiveNow ? Color(hex: "#FF2A5F") : Color(hex: "#00E1FF"))
                    .frame(width: 7, height: 7)
                    .shadow(color: (webSync.isShowLiveNow ? Color(hex: "#FF2A5F") : Color(hex: "#00E1FF")).opacity(0.85), radius: 4)
                Text(webSync.nextShowBadge)
                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                    .foregroundColor(webSync.isShowLiveNow ? Color(hex: "#FF9AB5") : Color(hex: "#7DF2FF"))
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 3.5)
            .background(webSync.isShowLiveNow ? Color(hex: "#FF2A5F").opacity(0.22) : Color(hex: "#00E1FF").opacity(0.14))
            .clipShape(Capsule())

            Text(webSync.isShowLiveNow ? (webSync.isShowPreRecorded ? "ON AIR (PRE-REC):" : "ON AIR SCHEDULED:") : (webSync.isShowPreWindow ? "STARTING SOON:" : "NEXT SET:"))
                .font(.system(size: 9.5, weight: .black, design: .monospaced))
                .foregroundColor(webSync.isShowLiveNow ? Color(hex: "#FF5983") : Color(hex: "#00FFCC"))

            if webSync.isShowPreRecorded {
                Text("📼 PRE-REC")
                    .font(.system(size: 8.5, weight: .black, design: .monospaced))
                    .foregroundColor(Color(hex: "#E9D5FF"))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(Color(hex: "#A855F7").opacity(0.28))
                    .clipShape(Capsule())
                    .overlay(Capsule().stroke(Color(hex: "#C084FC").opacity(0.6), lineWidth: 0.8))
            }

            Text(webSync.nextShowTitle)
                .font(.system(size: 12, weight: .bold))
                .foregroundColor(.white)
                .lineLimit(1)

            Text("— \(webSync.nextShowSubtitle)")
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(Color.white.opacity(0.62))
                .lineLimit(1)

            Spacer(minLength: 8)

            Text(webSync.nextShowCountdown)
                .font(.system(size: 10.5, weight: .black, design: .monospaced))
                .foregroundColor(webSync.isShowLiveNow ? .white : Color(hex: "#FFD166"))
                .padding(.horizontal, 9)
                .padding(.vertical, 3.5)
                .background(webSync.isShowLiveNow ? Color(hex: "#FF2A5F").opacity(0.45) : Color(hex: "#FFD166").opacity(0.14))
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(webSync.isShowLiveNow ? Color(hex: "#FF4275") : Color(hex: "#FFD166").opacity(0.38), lineWidth: 1)
                )

            Text("WEB: \(webSync.pushMode.uppercased())")
                .font(.system(size: 9.5, weight: .black, design: .monospaced))
                .foregroundColor(Color(hex: "#7DF2FF"))
                .padding(.horizontal, 7)
                .padding(.vertical, 3.5)
                .background(Color(hex: "#00E1FF").opacity(0.12))
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(Color(hex: "#00E1FF").opacity(0.32), lineWidth: 1)
                )
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(
            RoundedRectangle(cornerRadius: 9)
                .fill(
                    LinearGradient(
                        colors: webSync.isShowLiveNow
                            ? [Color(hex: "#2B0D1B").opacity(0.95), Color(hex: "#140E24").opacity(0.95)]
                            : [Color(hex: "#0B1528").opacity(0.95), Color(hex: "#121028").opacity(0.95)],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 9)
                .stroke(webSync.isShowLiveNow ? Color(hex: "#FF2A5F").opacity(0.55) : Color(hex: "#00E1FF").opacity(0.28), lineWidth: 1)
        )
    }
}

struct LauncherRootView: View {
    @ObservedObject var controller = VFXLauncherController.shared
    @ObservedObject var webSync = WebsiteLiveSyncService.shared
    @State private var selectedLauncherTab: Int = 0 // 0: Launch Studio, 1: Website & Flight Deck, 2: Touch Pad Deck, 3: Setup, 4: Detached Console, 5: Site Stats, 6: OBS Ticker
    @State private var showAdvancedModes: Bool = false
    @State private var padDeckReloadNonce: Int = 0
    @State private var consoleReloadNonce: Int = 0
    @State private var statsReloadNonce: Int = 0
    @State private var hoverChromeCard: Bool = false
    @State private var hoverSafariCard: Bool = false

    private let columns = [
        GridItem(.flexible(), spacing: 14),
        GridItem(.flexible(), spacing: 14)
    ]

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(hex: "#05070F"), Color(hex: "#0B1024"), Color(hex: "#070914")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            // Subtle Ambient Club Stage Glows (pure GPU gradients, zero frame cost)
            RadialGradient(
                colors: [Color(hex: "#00F2FE").opacity(0.11), Color.clear],
                center: .topLeading,
                startRadius: 20,
                endRadius: 520
            )
            .ignoresSafeArea()

            RadialGradient(
                colors: [Color(hex: "#A855F7").opacity(0.10), Color(hex: "#FF007F").opacity(0.05), Color.clear],
                center: .bottomTrailing,
                startRadius: 10,
                endRadius: 540
            )
            .ignoresSafeArea()

            VStack(spacing: selectedLauncherTab == 4 ? 8 : 12) {
                headerBar
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 4)

                if selectedLauncherTab == 0 {
                    ScrollView(.vertical, showsIndicators: false) {
                        VStack(spacing: 12) {
                            TimeIsBannerView()
                            telemetryBar
                            simpleLaunchPanel
                            advancedModesSection

                            if controller.showLogs {
                                logDrawer
                            }
                        }
                        .padding(.bottom, 4)
                    }
                    footerBar
                } else if selectedLauncherTab == 1 {
                    TimeIsBannerView()
                    flightDeckView
                } else if selectedLauncherTab == 2 {
                    TimeIsBannerView()
                    padDeckView
                } else if selectedLauncherTab == 4 {
                    consoleView
                } else if selectedLauncherTab == 5 {
                    TimeIsBannerView()
                    siteStatsView
                } else if selectedLauncherTab == 6 {
                    TimeIsBannerView()
                    ObsTickerControlView(controller: controller)
                } else {
                    TimeIsBannerView()
                    setupPermissionsView
                }
            }
            .padding(.horizontal, selectedLauncherTab == 4 ? 12 : 18)
            .padding(.vertical, selectedLauncherTab == 4 ? 10 : 14)
        }
        .frame(
            minWidth: selectedLauncherTab == 4 ? 1040 : 940,
            minHeight: selectedLauncherTab == 4 ? 780 : (showAdvancedModes || selectedLauncherTab != 0 ? 740 : 540)
        )
        .onChange(of: selectedLauncherTab) { newTab in
            controller.resizeLauncherWindowForTab(newTab)
        }
        .onChange(of: controller.requestedSetupTabNonce) { _ in
            selectedLauncherTab = 3
            controller.refreshSystemPermissions()
        }
        .onChange(of: controller.requestedConsoleTabNonce) { _ in
            selectedLauncherTab = 4
            controller.resizeLauncherWindowForTab(4)
            if !controller.viteOnline {
                controller.ensureViteStarted()
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) {
                    controller.checkPorts()
                    consoleReloadNonce += 1
                }
            }
        }
    }

    private var headerBar: some View {
        HStack(spacing: 14) {
            Image(nsImage: NSApp.applicationIconImage)
                .resizable()
                .interpolation(.high)
                .aspectRatio(contentMode: .fit)
                .frame(width: 46, height: 46)
                .clipShape(RoundedRectangle(cornerRadius: 11))
                .shadow(color: Color(hex: "#00F2FE").opacity(0.30), radius: 8, y: 2)

            VStack(alignment: .leading, spacing: 2) {
                Text("DJ VFX STUDIO")
                    .font(.system(size: 19, weight: .heavy, design: .rounded))
                    .foregroundColor(.white)
                Text("\(controller.detectedHardwareSummary) • 60 FPS Live DJ Visuals")
                    .font(.system(size: 11.5, weight: .medium))
                    .foregroundColor(Color.white.opacity(0.65))
            }

            Spacer()

            // Tab Selector: ⚡ Launch vs 🌐 Website & Flight Deck
            HStack(spacing: 4) {
                Button(action: {
                    selectedLauncherTab = 0
                }) {
                    HStack(spacing: 6) {
                        Text("⚡")
                        Text("Launch")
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
                    selectedLauncherTab = 2
                    if !controller.bridgeOnline {
                        controller.ensureBridgeStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) {
                            controller.checkPorts()
                            controller.refreshPadDeckLanUrl()
                            padDeckReloadNonce += 1
                        }
                    } else {
                        controller.refreshPadDeckLanUrl()
                    }
                }) {
                    HStack(spacing: 6) {
                        Text("📱")
                        Text("Pad Deck")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 2 ? Color(hex: "#FF00AA").opacity(0.22) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 2 ? Color(hex: "#FF00AA") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 2 ? Color(hex: "#FF66CC") : Color.white.opacity(0.65))
                }
                .buttonStyle(.plain)

                Button(action: {
                    selectedLauncherTab = 4
                    if !controller.viteOnline {
                        controller.ensureViteStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) {
                            controller.checkPorts()
                            consoleReloadNonce += 1
                        }
                    }
                }) {
                    HStack(spacing: 5) {
                        Text("🎛️")
                        Text("Console")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 11)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 4 ? Color(hex: "#A855F7").opacity(0.24) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 4 ? Color(hex: "#A855F7") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 4 ? Color(hex: "#D8B4FE") : Color.white.opacity(0.65))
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

                Button(action: {
                    selectedLauncherTab = 5
                    if !controller.viteOnline {
                        controller.ensureViteStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) {
                            controller.checkPorts()
                            statsReloadNonce += 1
                        }
                    }
                }) {
                    HStack(spacing: 5) {
                        Text("📊")
                        Text("Stats")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 5 ? Color(hex: "#38BDF8").opacity(0.22) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 5 ? Color(hex: "#38BDF8") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 5 ? Color(hex: "#7DD3FC") : Color.white.opacity(0.65))
                }
                .buttonStyle(.plain)

                Button(action: {
                    selectedLauncherTab = 6
                    if !controller.bridgeOnline {
                        controller.ensureBridgeStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) {
                            controller.checkPorts()
                        }
                    }
                }) {
                    HStack(spacing: 5) {
                        Text("📢")
                        Text("Ticker")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 6 ? Color(hex: "#F59E0B").opacity(0.24) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 6 ? Color(hex: "#F59E0B") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 6 ? Color(hex: "#FDE68A") : Color.white.opacity(0.65))
                }
                .buttonStyle(.plain)

                Button(action: {
                    selectedLauncherTab = 3
                    controller.refreshSystemPermissions()
                }) {
                    HStack(spacing: 6) {
                        Text("🛡️")
                        Text("Setup")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(selectedLauncherTab == 3 ? Color(hex: "#F59E0B").opacity(0.22) : Color.clear)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(selectedLauncherTab == 3 ? Color(hex: "#F59E0B") : Color.clear, lineWidth: 1)
                    )
                    .foregroundColor(selectedLauncherTab == 3 ? Color(hex: "#FDE047") : Color.white.opacity(0.65))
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

    private var setupPermissionsView: some View {
        ScrollView {
            VStack(spacing: 12) {
                // Header Strip
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("🛡️ macOS Permissions & New-Machine Setup")
                            .font(.system(size: 15, weight: .heavy, design: .rounded))
                            .foregroundColor(.white)
                        Text("Verify permissions, install to /Applications, and eliminate recurring macOS security popups.")
                            .font(.system(size: 11.5))
                            .foregroundColor(Color.white.opacity(0.65))
                    }
                    Spacer()
                    Button(action: {
                        controller.refreshSystemPermissions()
                        controller.statusBanner = "🔄 Refreshed macOS permission & workspace diagnostics."
                    }) {
                        Text("🔄 Refresh Status")
                            .font(.system(size: 11.5, weight: .bold))
                            .padding(.horizontal, 11)
                            .padding(.vertical, 6)
                            .background(Color(hex: "#00F2FE").opacity(0.16))
                            .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color(hex: "#00F2FE").opacity(0.5), lineWidth: 1))
                            .foregroundColor(Color(hex: "#00F2FE"))
                            .clipShape(RoundedRectangle(cornerRadius: 7))
                    }
                    .buttonStyle(.plain)
                }
                .padding(14)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color(hex: "#12182C").opacity(0.95)))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#F59E0B").opacity(0.35), lineWidth: 1))

                // Card 1: App Location, Workspace & Signing Identity
                VStack(alignment: .leading, spacing: 10) {
                    Text("1. INSTALLATION, WORKSPACE & CODE SIGNING")
                        .font(.system(size: 10.5, weight: .heavy))
                        .foregroundColor(Color(hex: "#00F2FE"))

                    setupRow(
                        ok: FileManager.default.fileExists(atPath: controller.config.projectPath + "/package.json"),
                        title: "Studio Workspace & Node.js",
                        detail: "\(controller.config.projectPath)  •  Node: \(controller.nodeBinaryDetected)",
                        primaryLabel: "📁 Browse Folder…",
                        primaryAction: { controller.chooseProjectDirectory() },
                        secondaryLabel: nil,
                        secondaryAction: nil
                    )

                    setupRow(
                        ok: controller.runningFromApplications,
                        title: "Install in /Applications (Recommended)",
                        detail: controller.runningFromApplications
                            ? "Running cleanly from /Applications/DJ VFX Launcher.app"
                            : (controller.installedInApplications
                                ? "Installed in /Applications — launch from Applications so Vite doesn't watch the .app bundle"
                                : "Copy DJ VFX Launcher.app to /Applications to avoid App Management warnings"),
                        primaryLabel: controller.installedInApplications ? "↻ Update /Applications" : "⬇️ Install to /Applications",
                        primaryAction: { controller.installToApplications() },
                        secondaryLabel: nil,
                        secondaryAction: nil
                    )

                    setupRow(
                        ok: !controller.isAdHocSigned,
                        title: "Persistent Code-Signing Certificate",
                        detail: controller.isAdHocSigned
                            ? "Current: \(controller.codeSignIdentity) — Create a free 'DJ VFX Local Dev' Code Signing cert in Keychain Access & rebuild so macOS remembers approvals forever."
                            : "Signed with: \(controller.codeSignIdentity)",
                        primaryLabel: "🔐 Keychain Access",
                        primaryAction: { controller.openKeychainAccess() },
                        secondaryLabel: nil,
                        secondaryAction: nil
                    )
                }
                .padding(14)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))

                // Card 2: macOS Privacy & Security One-Click Deep Links
                VStack(alignment: .leading, spacing: 10) {
                    Text("2. MACOS PRIVACY & SECURITY PERMISSIONS (1-CLICK SETTINGS)")
                        .font(.system(size: 10.5, weight: .heavy))
                        .foregroundColor(Color(hex: "#FDE047"))

                    setupRow(
                        ok: controller.accessibilityGranted,
                        title: "Accessibility (Full Screen & Primary Screen Rescue)",
                        detail: controller.accessibilityGranted
                            ? "Granted — Full Screen launch & 🖥️ Primary Screen rescue ready."
                            : "Required so 🖥️ Primary Screen can pull Full Screen Chrome/Safari windows off turned-off monitors.",
                        primaryLabel: "⚡ Request",
                        primaryAction: { controller.requestAccessibilityPrompt() },
                        secondaryLabel: "Open Settings",
                        secondaryAction: { controller.openSystemPrivacyPane("Privacy_Accessibility") }
                    )

                    setupRow(
                        ok: controller.chromeAutomationStatus == "Granted",
                        title: "Automation (Chrome & Safari Session Control)",
                        detail: "Status: \(controller.chromeAutomationStatus) — Needed for Chrome tab reuse (no duplicate sessions) & closing VFX tabs on Stop VFX.",
                        primaryLabel: "🧪 Test Chrome",
                        primaryAction: { controller.testChromeAutomationPermission() },
                        secondaryLabel: "Open Settings",
                        secondaryAction: { controller.openSystemPrivacyPane("Privacy_Automation") }
                    )

                    setupRow(
                        ok: true,
                        title: "Files & Folders (Video Loop Libraries)",
                        detail: "Allow Documents Folder (or Full Disk Access) if your video loops live in ~/Documents or external drives.",
                        primaryLabel: "📂 Files & Folders",
                        primaryAction: { controller.openSystemPrivacyPane("Privacy_FilesAndFolders") },
                        secondaryLabel: "Full Disk Access",
                        secondaryAction: { controller.openSystemPrivacyPane("Privacy_AllFiles") }
                    )

                    setupRow(
                        ok: controller.runningFromApplications,
                        title: "App Management",
                        detail: "Only needed if macOS warns 'prevented from modifying apps'. Moving to /Applications + Vite ignore eliminates most triggers.",
                        primaryLabel: "⚙️ App Management",
                        primaryAction: { controller.openSystemPrivacyPane("Privacy_AppManagement") },
                        secondaryLabel: nil,
                        secondaryAction: nil
                    )
                }
                .padding(14)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))
            }
            .padding(.bottom, 8)
        }
    }

    private func setupRow(
        ok: Bool,
        title: String,
        detail: String,
        primaryLabel: String,
        primaryAction: @escaping () -> Void,
        secondaryLabel: String?,
        secondaryAction: (() -> Void)?
    ) -> some View {
        HStack(spacing: 10) {
            Text(ok ? "✅" : "⚠️")
                .font(.system(size: 14))
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 12.5, weight: .bold))
                    .foregroundColor(.white)
                Text(detail)
                    .font(.system(size: 11))
                    .foregroundColor(Color.white.opacity(0.62))
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer()
            HStack(spacing: 6) {
                Button(action: primaryAction) {
                    Text(primaryLabel)
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(Color(hex: "#00F2FE").opacity(0.16))
                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color(hex: "#00F2FE").opacity(0.45), lineWidth: 1))
                        .foregroundColor(Color(hex: "#00F2FE"))
                        .clipShape(RoundedRectangle(cornerRadius: 7))
                }
                .buttonStyle(.plain)

                if let secLabel = secondaryLabel, let secAct = secondaryAction {
                    Button(action: secAct) {
                        Text(secLabel)
                            .font(.system(size: 11, weight: .semibold))
                            .padding(.horizontal, 9)
                            .padding(.vertical, 6)
                            .background(Color.white.opacity(0.08))
                            .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.white.opacity(0.20), lineWidth: 1))
                            .foregroundColor(.white)
                            .clipShape(RoundedRectangle(cornerRadius: 7))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(10)
        .background(RoundedRectangle(cornerRadius: 9).fill(Color.black.opacity(0.28)))
        .overlay(RoundedRectangle(cornerRadius: 9).stroke(ok ? Color(hex: "#22C55E").opacity(0.25) : Color(hex: "#F59E0B").opacity(0.30), lineWidth: 1))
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
                    controller.openURLInPreferredBrowser("http://localhost:5173/flight-deck.html", fullscreenOverride: false)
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

    private var siteStatsView: some View {
        VStack(spacing: 10) {
            HStack(spacing: 10) {
                HStack(spacing: 7) {
                    Circle()
                        .fill(controller.viteOnline ? Color(hex: "#00FFCC") : Color(hex: "#F59E0B"))
                        .frame(width: 8, height: 8)
                    Text("📊 Website Visitor Statistics & World Map")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(.white)
                    Text("•")
                        .foregroundColor(.gray)
                    Text("jkmclaren.com")
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundColor(Color(hex: "#7DD3FC").opacity(0.9))
                }

                Spacer()

                if !controller.viteOnline {
                    Button(action: {
                        controller.ensureViteStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                            controller.checkPorts()
                            statsReloadNonce += 1
                        }
                    }) {
                        Text("⚡ Start Studio (:5173)")
                            .font(.system(size: 11, weight: .bold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(Color(hex: "#F59E0B").opacity(0.2))
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#F59E0B"), lineWidth: 1))
                            .foregroundColor(Color(hex: "#F59E0B"))
                    }
                    .buttonStyle(.plain)
                }

                Button(action: { controller.fitLauncherWindowToScreen() }) {
                    Text("⛶ Fit Screen")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#38BDF8").opacity(0.18))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#38BDF8").opacity(0.55), lineWidth: 1))
                        .foregroundColor(Color(hex: "#7DD3FC"))
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.openURLInPreferredBrowser("http://localhost:5173/site-stats.html", fullscreenOverride: false)
                }) {
                    Text("↗ External Browser")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.2), lineWidth: 1))
                        .foregroundColor(.white)
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.checkPorts()
                    statsReloadNonce += 1
                }) {
                    Text("↻")
                        .font(.system(size: 12, weight: .bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.2), lineWidth: 1))
                        .foregroundColor(.white)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(RoundedRectangle(cornerRadius: 10).fill(Color(hex: "#101426").opacity(0.75)))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.08), lineWidth: 1))

            FlightDeckWebView(url: URL(string: "http://localhost:5173/site-stats.html?r=\(statsReloadNonce)")!)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#38BDF8").opacity(0.28), lineWidth: 1))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var padDeckView: some View {
        VStack(spacing: 10) {
            HStack(spacing: 10) {
                HStack(spacing: 7) {
                    Circle()
                        .fill(controller.bridgeOnline ? Color(hex: "#00FFCC") : Color(hex: "#F59E0B"))
                        .frame(width: 8, height: 8)
                    Text("16-Pad Touch Deck")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(.white)
                    Text("•")
                        .foregroundColor(.gray)
                    Text(controller.padDeckLanUrl)
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundColor(Color(hex: "#00FFCC").opacity(0.9))
                        .lineLimit(1)
                }

                Spacer()

                if !controller.bridgeOnline {
                    Button(action: {
                        controller.ensureBridgeStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
                            controller.checkPorts()
                            controller.refreshPadDeckLanUrl()
                            padDeckReloadNonce += 1
                        }
                    }) {
                        Text("⚡ Start Bridge (:8080)")
                            .font(.system(size: 11, weight: .bold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(Color(hex: "#F59E0B").opacity(0.2))
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#F59E0B"), lineWidth: 1))
                            .foregroundColor(Color(hex: "#F59E0B"))
                    }
                    .buttonStyle(.plain)
                }

                Button(action: { controller.openConsoleTab() }) {
                    Text("🎛️ Console Tab")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#A855F7").opacity(0.20))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#A855F7").opacity(0.65), lineWidth: 1))
                        .foregroundColor(Color(hex: "#E9D5FF"))
                }
                .buttonStyle(.plain)
                .help("Open the Detached DJ VFX Console in the Launcher's Console tab")

                Button(action: { controller.openConsoleInSeparateWindow() }) {
                    Text("🪟 Console Screen")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#00E5FF").opacity(0.16))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#00E5FF").opacity(0.6), lineWidth: 1))
                        .foregroundColor(Color(hex: "#67E8F9"))
                }
                .buttonStyle(.plain)
                .help("Pop out the Detached DJ VFX Console into a separate browser window for another screen")

                Button(action: { controller.copyPadDeckLanUrl() }) {
                    Text("📋 Copy iPad URL")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#00FFCC").opacity(0.15))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#00FFCC").opacity(0.6), lineWidth: 1))
                        .foregroundColor(Color(hex: "#00FFCC"))
                }
                .buttonStyle(.plain)

                Button(action: { controller.openPadDeckInBrowser("chrome") }) {
                    Text("🌐 Chrome")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#00F2FE").opacity(0.15))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#00F2FE").opacity(0.55), lineWidth: 1))
                        .foregroundColor(Color(hex: "#00F2FE"))
                }
                .buttonStyle(.plain)

                Button(action: { controller.openPadDeckInBrowser("safari") }) {
                    Text("🧭 Safari")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.22), lineWidth: 1))
                        .foregroundColor(.white)
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.refreshPadDeckLanUrl()
                    padDeckReloadNonce += 1
                }) {
                    Text("↻")
                        .font(.system(size: 12, weight: .bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.2), lineWidth: 1))
                        .foregroundColor(.white)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(RoundedRectangle(cornerRadius: 10).fill(Color(hex: "#101426").opacity(0.75)))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.08), lineWidth: 1))

            FlightDeckWebView(url: URL(string: "http://localhost:8080/pad?r=\(padDeckReloadNonce)")!)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#FF00AA").opacity(0.32), lineWidth: 1))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var consoleView: some View {
        VStack(spacing: 10) {
            HStack(spacing: 10) {
                HStack(spacing: 6) {
                    Circle()
                        .fill(controller.viteOnline ? Color(hex: "#00FF88") : Color(hex: "#FF3B30"))
                        .frame(width: 8, height: 8)
                    Text("🎛️ Detached Master Console")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(.white)
                    Text("•")
                        .foregroundColor(.gray)
                    Text("http://localhost:5173/?mode=controller")
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundColor(Color(hex: "#D8B4FE").opacity(0.9))
                        .lineLimit(1)
                }

                Spacer()

                if !controller.viteOnline {
                    Button(action: {
                        controller.ensureViteStarted()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                            controller.checkPorts()
                            consoleReloadNonce += 1
                        }
                    }) {
                        Text("⚡ Start Studio (:5173)")
                            .font(.system(size: 11, weight: .bold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(Color(hex: "#F59E0B").opacity(0.2))
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#F59E0B"), lineWidth: 1))
                            .foregroundColor(Color(hex: "#F59E0B"))
                    }
                    .buttonStyle(.plain)
                }

                Button(action: { controller.fitLauncherWindowToScreen() }) {
                    Text("⛶ Fit Screen")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#A855F7").opacity(0.20))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#A855F7").opacity(0.65), lineWidth: 1))
                        .foregroundColor(Color(hex: "#E9D5FF"))
                }
                .buttonStyle(.plain)
                .help("Expand Launcher window to fill your full display for maximum Console space")

                Button(action: { selectedLauncherTab = 2 }) {
                    Text("📱 Pad Deck")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#FF00AA").opacity(0.18))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#FF00AA").opacity(0.55), lineWidth: 1))
                        .foregroundColor(Color(hex: "#FF88CC"))
                }
                .buttonStyle(.plain)

                Button(action: {
                    selectedLauncherTab = 5
                    if !controller.viteOnline {
                        controller.ensureViteStarted()
                    }
                }) {
                    Text("📊 Site Stats")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#38BDF8").opacity(0.18))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#38BDF8").opacity(0.55), lineWidth: 1))
                        .foregroundColor(Color(hex: "#7DD3FC"))
                }
                .buttonStyle(.plain)

                Button(action: { controller.openConsoleInSeparateWindow("chrome") }) {
                    Text("🪟 Chrome Window")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color(hex: "#00F2FE").opacity(0.15))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#00F2FE").opacity(0.55), lineWidth: 1))
                        .foregroundColor(Color(hex: "#00F2FE"))
                }
                .buttonStyle(.plain)

                Button(action: { controller.openConsoleInSeparateWindow("safari") }) {
                    Text("🧭 Safari Window")
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.22), lineWidth: 1))
                        .foregroundColor(.white)
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.checkPorts()
                    consoleReloadNonce += 1
                }) {
                    Text("↻")
                        .font(.system(size: 12, weight: .bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.2), lineWidth: 1))
                        .foregroundColor(.white)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(RoundedRectangle(cornerRadius: 10).fill(Color(hex: "#101426").opacity(0.75)))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.white.opacity(0.08), lineWidth: 1))

            FlightDeckWebView(url: URL(string: "http://localhost:5173/?mode=controller&r=\(consoleReloadNonce)")!)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#A855F7").opacity(0.38), lineWidth: 1))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var chromeVectorBadge: some View {
        ZStack {
            Circle()
                .fill(
                    AngularGradient(
                        colors: [
                            Color(hex: "#EA4335"),
                            Color(hex: "#EA4335"),
                            Color(hex: "#FBBC05"),
                            Color(hex: "#FBBC05"),
                            Color(hex: "#34A853"),
                            Color(hex: "#34A853"),
                            Color(hex: "#EA4335")
                        ],
                        center: .center
                    )
                )
                .frame(width: 44, height: 44)
            Circle()
                .fill(Color.white)
                .frame(width: 21, height: 21)
            Circle()
                .fill(
                    LinearGradient(
                        colors: [Color(hex: "#4285F4"), Color(hex: "#1A73E8")],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .frame(width: 16, height: 16)
        }
        .shadow(color: Color(hex: "#00F2FE").opacity(0.42), radius: 8, y: 2)
    }

    private var safariVectorBadge: some View {
        ZStack {
            Circle()
                .fill(
                    LinearGradient(
                        colors: [Color(hex: "#38BDF8"), Color(hex: "#2563EB")],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
                .frame(width: 44, height: 44)
                .overlay(
                    Circle()
                        .stroke(Color.white.opacity(0.55), lineWidth: 1.5)
                )
            // Compass Needle (Red North + White South)
            VStack(spacing: 0) {
                TriangleNeedle()
                    .fill(Color(hex: "#FF3B30"))
                    .frame(width: 8, height: 14)
                TriangleNeedle()
                    .fill(Color.white)
                    .rotationEffect(.degrees(180))
                    .frame(width: 8, height: 14)
            }
            .rotationEffect(.degrees(42))
            Circle()
                .fill(Color.white)
                .frame(width: 4.5, height: 4.5)
        }
        .shadow(color: Color(hex: "#38BDF8").opacity(0.42), radius: 8, y: 2)
    }

    private func displayTargetCard(_ disp: ConnectedDisplayInfo) -> some View {
        let isSelected = (controller.activeTargetDisplay?.key == disp.key)
        let isPreferred = !controller.config.preferredDisplayName.isEmpty &&
            controller.config.preferredDisplayName.caseInsensitiveCompare(disp.name) == .orderedSame
        let borderColor = isSelected ? Color(hex: "#00FFCC").opacity(0.75) : Color.white.opacity(0.12)
        let bgColor = isSelected ? Color(hex: "#00FFCC").opacity(0.14) : Color.white.opacity(0.045)
        let starFg = isPreferred ? Color(hex: "#FDE047") : Color.white.opacity(0.42)
        let starBg = isPreferred ? Color(hex: "#FDE047").opacity(0.16) : Color.white.opacity(0.05)
        let starStroke = isPreferred ? Color(hex: "#FDE047").opacity(0.55) : Color.white.opacity(0.10)

        return HStack(spacing: 8) {
            Button(action: {
                controller.selectLaunchDisplay(disp)
            }) {
                HStack(spacing: 7) {
                    Text(disp.isBuiltIn ? "💻" : "🖥️")
                        .font(.system(size: 14))
                    VStack(alignment: .leading, spacing: 1) {
                        HStack(spacing: 4) {
                            Text(disp.name)
                                .font(.system(size: 11.5, weight: .bold))
                                .foregroundColor(.white)
                                .lineLimit(1)
                            if disp.isPrimary {
                                Text("MAIN")
                                    .font(.system(size: 8, weight: .black, design: .monospaced))
                                    .foregroundColor(Color(hex: "#04131A"))
                                    .padding(.horizontal, 4)
                                    .padding(.vertical, 1)
                                    .background(Color(hex: "#00FFCC").opacity(0.85))
                                    .clipShape(Capsule())
                            }
                        }
                        Text("Screen \(disp.index) • \(disp.resolutionLabel)")
                            .font(.system(size: 9.5, weight: .medium, design: .monospaced))
                            .foregroundColor(isSelected ? Color(hex: "#A5F3FC") : Color.white.opacity(0.55))
                    }
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            Button(action: {
                controller.togglePreferredDisplay(disp)
            }) {
                HStack(spacing: 3) {
                    Image(systemName: isPreferred ? "star.fill" : "star")
                        .font(.system(size: 10.5, weight: .bold))
                    if isPreferred {
                        Text("PREF")
                            .font(.system(size: 8, weight: .black, design: .monospaced))
                    }
                }
                .foregroundColor(starFg)
                .padding(.horizontal, 6)
                .padding(.vertical, 4)
                .background(starBg)
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(starStroke, lineWidth: 1))
            }
            .buttonStyle(.plain)
            .help(isPreferred ? "Preferred launch display (click to clear)" : "Set \(disp.name) as Preferred launch display")
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 7)
        .background(bgColor)
        .clipShape(RoundedRectangle(cornerRadius: 10))
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(borderColor, lineWidth: isSelected ? 1.4 : 1.0))
    }

    private var displayTargetPickerBar: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                Text("🖥️ TARGET LAUNCH SCREEN (\(controller.connectedDisplays.count) DETECTED)")
                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                    .tracking(0.5)
                    .foregroundColor(Color(hex: "#7DD3FC"))

                if !controller.config.preferredDisplayName.isEmpty {
                    if controller.preferredDisplayConnected {
                        Text("★ PREFERRED: \(controller.config.preferredDisplayName.uppercased())")
                            .font(.system(size: 8.5, weight: .heavy, design: .monospaced))
                            .foregroundColor(Color(hex: "#FDE047"))
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(Color(hex: "#FDE047").opacity(0.14))
                            .clipShape(Capsule())
                            .lineLimit(1)
                    } else {
                        Text("⚠️ PREFERRED '\(controller.config.preferredDisplayName)' OFFLINE — USING PRIMARY")
                            .font(.system(size: 8.5, weight: .heavy, design: .monospaced))
                            .foregroundColor(Color(hex: "#FBBF24"))
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(Color(hex: "#F59E0B").opacity(0.14))
                            .clipShape(Capsule())
                            .lineLimit(1)
                    }
                }

                Spacer()

                Button(action: {
                    controller.refreshConnectedDisplays(announce: true)
                }) {
                    HStack(spacing: 4) {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 9.5, weight: .bold))
                        Text("Detect Screens")
                            .font(.system(size: 10, weight: .bold))
                    }
                    .foregroundColor(Color.white.opacity(0.72))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.white.opacity(0.06))
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.12), lineWidth: 1))
                }
                .buttonStyle(.plain)
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(controller.connectedDisplays) { disp in
                        displayTargetCard(disp)
                    }
                }
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(Color.white.opacity(0.035))
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.09), lineWidth: 1))
    }

    private var chromeLaunchHeroCard: some View {
        let fsSuffix = controller.config.launchFullscreen ? "Full Screen" : "Windowed"
        let targetScreenName = controller.activeTargetDisplay?.name ?? "Primary Screen"
        let chromeLaunching = controller.isLaunching && controller.config.preferredBrowser == "chrome"
        let isRecommended = (controller.recommendedBrowserId == "chrome")
        let activeMode = controller.defaultModeObj

        return Button(action: {
            controller.launchInBrowser("chrome")
        }) {
            VStack(alignment: .leading, spacing: 11) {
                HStack(alignment: .top, spacing: 12) {
                    if chromeLaunching {
                        ProgressView()
                            .controlSize(.regular)
                            .frame(width: 44, height: 44)
                    } else {
                        chromeVectorBadge
                    }

                    VStack(alignment: .leading, spacing: 3) {
                        HStack(spacing: 6) {
                            Text(isRecommended ? "★ RECOMMENDED" : "PRO DJ RIG")
                                .font(.system(size: 9, weight: .black, design: .monospaced))
                                .tracking(0.5)
                                .foregroundColor(isRecommended ? Color(hex: "#04131A") : Color(hex: "#7DD3FC"))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(isRecommended ? Color(hex: "#00FFCC") : Color(hex: "#00F2FE").opacity(0.16))
                                .clipShape(Capsule())

                            Text(controller.isAppleSiliconMac ? "METAL ANGLE" : "60 FPS WEBGL")
                                .font(.system(size: 8.5, weight: .bold, design: .monospaced))
                                .foregroundColor(Color(hex: "#00F2FE").opacity(0.9))
                                .padding(.horizontal, 5)
                                .padding(.vertical, 2)
                                .background(Color(hex: "#00F2FE").opacity(0.14))
                                .clipShape(RoundedRectangle(cornerRadius: 4))

                            Text("● \(activeMode.title.uppercased())")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(Color(hex: activeMode.accentHex))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Color(hex: activeMode.accentHex).opacity(0.18))
                                .clipShape(Capsule())
                                .overlay(Capsule().stroke(Color(hex: activeMode.accentHex).opacity(0.55), lineWidth: 0.8))
                                .lineLimit(1)

                            Text("⌘⏎")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .foregroundColor(Color.white.opacity(0.55))
                        }

                        Text("START IN CHROME")
                            .font(.system(size: 18, weight: .black, design: .rounded))
                            .foregroundColor(.white)
                        Text("Best for live DJ rigs: USB WebAudio, WebMIDI & multi-screen")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(Color.white.opacity(0.76))
                            .lineLimit(2)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    Spacer(minLength: 0)
                }

                HStack(spacing: 8) {
                    Text(chromeLaunching
                         ? "Starting \(activeMode.title)..."
                         : "🎯 \(activeMode.title) • 🖥️ \(fsSuffix) on \(targetScreenName)")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundColor(Color(hex: "#CBD5E1"))
                        .lineLimit(1)
                    Spacer()
                    HStack(spacing: 5) {
                        Text(chromeLaunching ? "LAUNCHING" : "LAUNCH")
                            .font(.system(size: 11, weight: .black, design: .rounded))
                            .tracking(0.5)
                        Image(systemName: "arrow.right")
                            .font(.system(size: 10.5, weight: .black))
                    }
                    .foregroundColor(Color(hex: "#031018"))
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(
                        LinearGradient(
                            colors: [Color(hex: "#00F2FE"), Color(hex: "#00FFCC")],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .clipShape(Capsule())
                    .shadow(color: Color(hex: "#00FFCC").opacity(hoverChromeCard ? 0.55 : 0.30), radius: hoverChromeCard ? 10 : 6, y: 2)
                }
            }
            .padding(16)
            .background(
                LinearGradient(
                    colors: [
                        Color(hex: "#0D1F33").opacity(hoverChromeCard ? 0.98 : 0.92),
                        Color(hex: "#0A1324").opacity(0.96)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            )
            .clipShape(RoundedRectangle(cornerRadius: 15))
            .overlay(
                RoundedRectangle(cornerRadius: 15)
                    .stroke(
                        LinearGradient(
                            colors: [
                                Color(hex: "#00FFCC").opacity(hoverChromeCard ? 0.95 : (isRecommended ? 0.72 : 0.40)),
                                Color(hex: "#00F2FE").opacity(hoverChromeCard ? 0.55 : 0.25)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: hoverChromeCard ? 1.8 : (isRecommended ? 1.4 : 1.0)
                    )
            )
            .shadow(color: Color(hex: "#00F2FE").opacity(hoverChromeCard ? 0.28 : 0.14), radius: hoverChromeCard ? 18 : 10, y: 4)
            .scaleEffect(hoverChromeCard ? 1.012 : 1.0)
            .animation(.easeOut(duration: 0.15), value: hoverChromeCard)
        }
        .buttonStyle(.plain)
        .onHover { hoverChromeCard = $0 }
        .keyboardShortcut(.return, modifiers: [.command])
    }

    private var safariLaunchHeroCard: some View {
        let fsSuffix = controller.config.launchFullscreen ? "Full Screen" : "Windowed"
        let targetScreenName = controller.activeTargetDisplay?.name ?? "Primary Screen"
        let safariLaunching = controller.isLaunching && controller.config.preferredBrowser == "safari"
        let isRecommended = (controller.recommendedBrowserId == "safari")
        let activeMode = controller.defaultModeObj

        return Button(action: {
            controller.launchInBrowser("safari")
        }) {
            VStack(alignment: .leading, spacing: 11) {
                HStack(alignment: .top, spacing: 12) {
                    if safariLaunching {
                        ProgressView()
                            .controlSize(.regular)
                            .frame(width: 44, height: 44)
                    } else {
                        safariVectorBadge
                    }

                    VStack(alignment: .leading, spacing: 3) {
                        HStack(spacing: 6) {
                            Text(isRecommended ? "★ RECOMMENDED" : "NATIVE MACOS")
                                .font(.system(size: 9, weight: .black, design: .monospaced))
                                .tracking(0.5)
                                .foregroundColor(isRecommended ? Color(hex: "#04131A") : .white)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(isRecommended ? Color(hex: "#38BDF8") : Color(hex: "#2563EB"))
                                .clipShape(Capsule())

                            Text(controller.isAppleSiliconMac ? controller.detectedChipName.uppercased() : "WEBKIT METAL")
                                .font(.system(size: 8.5, weight: .bold, design: .monospaced))
                                .foregroundColor(Color(hex: "#7DD3FC").opacity(0.95))
                                .padding(.horizontal, 5)
                                .padding(.vertical, 2)
                                .background(Color(hex: "#38BDF8").opacity(0.14))
                                .clipShape(RoundedRectangle(cornerRadius: 4))
                                .lineLimit(1)

                            Text("● \(activeMode.title.uppercased())")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(Color(hex: activeMode.accentHex))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Color(hex: activeMode.accentHex).opacity(0.18))
                                .clipShape(Capsule())
                                .overlay(Capsule().stroke(Color(hex: activeMode.accentHex).opacity(0.55), lineWidth: 0.8))
                                .lineLimit(1)
                        }

                        Text("START IN SAFARI")
                            .font(.system(size: 18, weight: .black, design: .rounded))
                            .foregroundColor(.white)
                        Text("Native WebKit Metal GPU: lowest CPU, coolest thermals & best battery")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(Color.white.opacity(0.76))
                            .lineLimit(2)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    Spacer(minLength: 0)
                }

                HStack(spacing: 8) {
                    Text(safariLaunching
                         ? "Starting \(activeMode.title)..."
                         : "🎯 \(activeMode.title) • 🖥️ \(fsSuffix) on \(targetScreenName)")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundColor(Color(hex: "#CBD5E1"))
                        .lineLimit(1)
                    Spacer()
                    HStack(spacing: 5) {
                        Text(safariLaunching ? "LAUNCHING" : "LAUNCH")
                            .font(.system(size: 11, weight: .black, design: .rounded))
                            .tracking(0.5)
                        Image(systemName: "arrow.right")
                            .font(.system(size: 10.5, weight: .black))
                    }
                    .foregroundColor(.white)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(
                        LinearGradient(
                            colors: [Color(hex: "#2563EB"), Color(hex: "#0EA5E9")],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .clipShape(Capsule())
                    .shadow(color: Color(hex: "#38BDF8").opacity(hoverSafariCard ? 0.55 : 0.30), radius: hoverSafariCard ? 10 : 6, y: 2)
                }
            }
            .padding(16)
            .background(
                LinearGradient(
                    colors: [
                        Color(hex: "#101D3D").opacity(hoverSafariCard ? 0.98 : 0.92),
                        Color(hex: "#0B1124").opacity(0.96)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            )
            .clipShape(RoundedRectangle(cornerRadius: 15))
            .overlay(
                RoundedRectangle(cornerRadius: 15)
                    .stroke(
                        LinearGradient(
                            colors: [
                                Color(hex: "#38BDF8").opacity(hoverSafariCard ? 0.95 : (isRecommended ? 0.78 : 0.45)),
                                Color(hex: "#2563EB").opacity(hoverSafariCard ? 0.55 : 0.25)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: hoverSafariCard ? 1.8 : (isRecommended ? 1.4 : 1.0)
                    )
            )
            .shadow(color: Color(hex: "#0EA5E9").opacity(hoverSafariCard ? 0.28 : 0.14), radius: hoverSafariCard ? 18 : 10, y: 4)
            .scaleEffect(hoverSafariCard ? 1.012 : 1.0)
            .animation(.easeOut(duration: 0.15), value: hoverSafariCard)
        }
        .buttonStyle(.plain)
        .onHover { hoverSafariCard = $0 }
    }

    private var simpleLaunchPanel: some View {
        let def = controller.defaultModeObj

        return VStack(spacing: 14) {
            // 1. Flagship Dual Browser Launch Cards (Hardware-Aware Chrome & Safari)
            HStack(spacing: 14) {
                chromeLaunchHeroCard
                safariLaunchHeroCard
            }

            // 1b. Connected Display Target & Preferred Launch Screen Picker
            displayTargetPickerBar

            // 1c. One-Click Accessibility Notice (only shown if Full Screen is enabled but macOS Accessibility is not yet approved)
            if controller.config.launchFullscreen && !controller.accessibilityGranted {
                HStack(spacing: 10) {
                    Text("🛡️")
                        .font(.system(size: 13))
                    Text("macOS Accessibility permission is required for auto Full Screen (toggle DJ VFX Launcher OFF → ON after app updates).")
                        .font(.system(size: 10.5, weight: .semibold))
                        .foregroundColor(Color(hex: "#FDE68A"))
                        .lineLimit(2)
                    Spacer()
                    Button(action: {
                        controller.requestAccessibilityPrompt()
                    }) {
                        Text("Allow Full Screen")
                            .font(.system(size: 10.5, weight: .bold))
                            .foregroundColor(Color(hex: "#04131A"))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(Color(hex: "#FBBF24"))
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(Color(hex: "#F59E0B").opacity(0.14))
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#F59E0B").opacity(0.45), lineWidth: 1))
            }

            // 2. Launch Options, Starting Scene Picker & Quick Console Strip
            HStack(spacing: 10) {
                Toggle(isOn: Binding(
                    get: { controller.config.launchFullscreen },
                    set: { controller.setLaunchFullscreen($0) }
                )) {
                    Text("⛶ Full Screen")
                        .font(.system(size: 11.5, weight: .bold))
                        .foregroundColor(controller.config.launchFullscreen ? Color(hex: "#00FFCC") : Color.white.opacity(0.75))
                }
                .toggleStyle(.checkbox)

                Divider()
                    .frame(height: 14)

                HStack(spacing: 5) {
                    Text("🎬 START SCENE:")
                        .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                        .foregroundColor(Color.white.opacity(0.5))
                    Picker("", selection: Binding(
                        get: { controller.config.startSceneIndex },
                        set: { controller.setStartSceneIndex($0) }
                    )) {
                        ForEach(QUICK_START_SCENES) { scene in
                            Text(scene.label).tag(scene.id)
                        }
                    }
                    .labelsHidden()
                    .pickerStyle(.menu)
                    .frame(maxWidth: 215)
                }

                Spacer()

                Menu {
                    ForEach(ALL_MODES) { mode in
                        Button(action: {
                            controller.setDefaultMode(mode.id)
                        }) {
                            Text(controller.config.defaultMode == mode.id ? "✓ \(mode.shortTitle)" : "   \(mode.shortTitle)")
                        }
                    }
                } label: {
                    HStack(spacing: 6) {
                        Circle()
                            .fill(Color(hex: def.accentHex))
                            .frame(width: 7, height: 7)
                        Text("MODE:")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color.white.opacity(0.65))
                        Text(def.title)
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(Color(hex: def.accentHex))
                            .lineLimit(1)
                        Image(systemName: "chevron.up.chevron.down")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(Color(hex: def.accentHex).opacity(0.8))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Color(hex: def.accentHex).opacity(0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 7))
                    .overlay(
                        RoundedRectangle(cornerRadius: 7)
                            .stroke(Color(hex: def.accentHex).opacity(0.45), lineWidth: 1)
                    )
                }
                .menuStyle(.borderlessButton)
                .fixedSize()
                .help("Active Launch Mode — click to switch startup preset")

                Button(action: {
                    controller.openConsoleTab()
                }) {
                    HStack(spacing: 5) {
                        Text("🎛️")
                        Text("Open Console")
                            .font(.system(size: 11, weight: .bold))
                    }
                    .foregroundColor(Color(hex: "#D8B4FE"))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Color(hex: "#A855F7").opacity(0.18))
                    .clipShape(RoundedRectangle(cornerRadius: 7))
                    .overlay(
                        RoundedRectangle(cornerRadius: 7)
                            .stroke(Color(hex: "#A855F7").opacity(0.45), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.launchInBrowser("default")
                }) {
                    Text("🪟 Default Browser")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(Color.white.opacity(0.8))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 7))
                        .overlay(
                            RoundedRectangle(cornerRadius: 7)
                                .stroke(Color.white.opacity(0.14), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 9)
            .background(Color.black.opacity(0.36))
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .overlay(
                RoundedRectangle(cornerRadius: 10)
                    .stroke(Color.white.opacity(0.08), lineWidth: 1)
            )

            // 3. Clean 4-Button Studio Quick Actions Dock
            HStack(spacing: 10) {
                Button(action: {
                    if !controller.bridgeOnline {
                        controller.ensureBridgeStarted()
                    }
                    controller.triggerBridgeDeckScan()
                }) {
                    HStack(spacing: 7) {
                        Text("🔍")
                        Text("Scan for Decks")
                            .font(.system(size: 12.5, weight: .bold))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .foregroundColor(Color(hex: "#00F2FE"))
                    .background(Color(hex: "#00F2FE").opacity(0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color(hex: "#00F2FE").opacity(0.38), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.copyOBSUrlAndPrepare()
                }) {
                    HStack(spacing: 7) {
                        Text("📡")
                        Text("Copy OBS URL")
                            .font(.system(size: 12.5, weight: .bold))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .foregroundColor(Color(hex: "#C084FC"))
                    .background(Color(hex: "#A855F7").opacity(0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color(hex: "#A855F7").opacity(0.38), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)

                Button(action: {
                    controller.moveVfxBrowserScreensToPrimaryDisplay()
                }) {
                    HStack(spacing: 6) {
                        Text("🖥️")
                        Text("Primary Screen")
                            .font(.system(size: 12.5, weight: .bold))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .foregroundColor(Color(hex: "#34D399"))
                    .background(Color(hex: "#10B981").opacity(0.13))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color(hex: "#10B981").opacity(0.38), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
                .help("Move any open DJ VFX Chrome or Safari windows onto the Primary Display (rescues windows stranded on turned-off external monitors)")

                Button(action: {
                    controller.stopAllServices()
                }) {
                    HStack(spacing: 7) {
                        Text("⏹")
                        Text("Stop VFX")
                            .font(.system(size: 12.5, weight: .bold))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .foregroundColor(Color(hex: "#FCA5A5"))
                    .background(Color(hex: "#EF4444").opacity(0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color(hex: "#EF4444").opacity(0.38), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: 16)
                .fill(Color(hex: "#0E1426").opacity(0.92))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(
                    LinearGradient(
                        colors: [Color(hex: "#00F2FE").opacity(0.32), Color(hex: "#A855F7").opacity(0.22)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1
                )
        )
        .shadow(color: Color.black.opacity(0.35), radius: 14, y: 6)
    }

    private func browserPill(browser: String, label: String) -> some View {
        let isSelected = controller.config.preferredBrowser == browser
        return Button(action: {
            controller.setPreferredBrowser(browser)
        }) {
            Text(label)
                .font(.system(size: 11.5, weight: .bold))
                .foregroundColor(isSelected ? Color(hex: "#040814") : Color.white.opacity(0.75))
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(isSelected ? Color(hex: "#00F2FE") : Color.white.opacity(0.07))
                .clipShape(RoundedRectangle(cornerRadius: 7))
                .overlay(
                    RoundedRectangle(cornerRadius: 7)
                        .stroke(isSelected ? Color(hex: "#00F2FE") : Color.white.opacity(0.14), lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }

    private var advancedModesSection: some View {
        VStack(spacing: 10) {
            HStack(spacing: 10) {
                Button(action: {
                    withAnimation(.easeInOut(duration: 0.2)) {
                        showAdvancedModes.toggle()
                    }
                }) {
                    HStack(spacing: 8) {
                        Text(showAdvancedModes ? "▾" : "▸")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(Color(hex: "#00F2FE"))
                        Text("Advanced & Other Modes (\(ALL_MODES.count) Presets)")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(Color.white.opacity(0.85))
                        Text("• Stage, OBS, Dual-Rig, Electron & Default Mode")
                            .font(.system(size: 11))
                            .foregroundColor(Color.white.opacity(0.45))
                    }
                }
                .buttonStyle(.plain)

                Spacer()

                Toggle(isOn: Binding(
                    get: { controller.config.autoLaunchDefaultOnOpen },
                    set: { controller.toggleAutoLaunch($0) }
                )) {
                    Text("Auto-start on open")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(Color.white.opacity(0.65))
                }
                .toggleStyle(.checkbox)

                Button(action: {
                    controller.showLogs.toggle()
                }) {
                    Text(controller.showLogs ? "Hide Logs" : "Logs (\(controller.logLines.count))")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(.white)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 4)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(RoundedRectangle(cornerRadius: 9).fill(Color.white.opacity(0.04)))
            .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color.white.opacity(0.08), lineWidth: 1))

            if showAdvancedModes {
                ScrollView {
                    LazyVGrid(columns: columns, spacing: 12) {
                        ForEach(ALL_MODES) { mode in
                            modeCard(mode)
                        }
                    }
                    .padding(.vertical, 2)
                }
            }
        }
    }

    private func statusDeckTile(
        title: String,
        value: String,
        subtitle: String,
        isOnline: Bool,
        onlineColor: Color = Color(hex: "#22C55E"),
        offlineColor: Color = Color.gray.opacity(0.55),
        onTap: (() -> Void)? = nil,
        tapHelp: String? = nil,
        onRescan: (() -> Void)? = nil,
        rescanHelp: String = "Rescan / Restart"
    ) -> some View {
        let dotColor = isOnline ? onlineColor : offlineColor
        let mainContent = HStack(spacing: 6) {
            ZStack {
                Circle()
                    .fill(dotColor.opacity(isOnline ? 0.28 : 0.16))
                    .frame(width: 16, height: 16)
                Circle()
                    .fill(dotColor)
                    .frame(width: 7, height: 7)
                    .shadow(color: dotColor.opacity(isOnline ? 0.85 : 0.45), radius: 5)
            }

            VStack(alignment: .leading, spacing: 1.5) {
                Text(title)
                    .font(.system(size: 8.1, weight: .bold, design: .monospaced))
                    .tracking(0.2)
                    .foregroundColor(Color.white.opacity(0.54))
                    .lineLimit(1)
                    .minimumScaleFactor(0.78)
                Text(value)
                    .font(.system(size: 10.6, weight: .black, design: .rounded))
                    .foregroundColor(isOnline ? onlineColor : (offlineColor == Color.gray.opacity(0.55) ? Color.white.opacity(0.55) : offlineColor))
                    .lineLimit(1)
                    .minimumScaleFactor(0.78)
                Text(subtitle)
                    .font(.system(size: 8.3, weight: .medium))
                    .foregroundColor(Color.white.opacity(0.46))
                    .lineLimit(1)
            }

            Spacer(minLength: 1)
        }
        .contentShape(Rectangle())

        return HStack(spacing: 5) {
            if let onTap = onTap {
                Button(action: onTap) {
                    mainContent
                }
                .buttonStyle(.plain)
                .help(tapHelp ?? title)
            } else {
                mainContent
            }

            if let onRescan = onRescan {
                Button(action: onRescan) {
                    Text("↻")
                        .font(.system(size: 10.5, weight: .bold))
                        .foregroundColor(Color.white.opacity(0.78))
                        .frame(width: 20, height: 20)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(Color.white.opacity(0.14), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
                .help(rescanHelp)
            }
        }
        .padding(.horizontal, 7.5)
        .padding(.vertical, 7.5)
        .background(
            RoundedRectangle(cornerRadius: 11)
                .fill(Color(hex: "#0E1426").opacity(0.92))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 11)
                .stroke(
                    isOnline
                        ? dotColor.opacity(0.38)
                        : (offlineColor == Color.gray.opacity(0.55) ? Color.white.opacity(0.08) : offlineColor.opacity(0.42)),
                    lineWidth: 1
                )
        )
    }

    private var telemetryBar: some View {
        VStack(spacing: 8) {
            // 7-Tile Live Hardware, Bridge, Audio, Network, Hue, DMX/SoundSwitch & Website Status Deck
            HStack(spacing: 5) {
                let fpsColor: Color = controller.liveFpsFresh
                    ? (controller.liveFps >= 55 ? Color(hex: "#22C55E") : (controller.liveFps >= 40 ? Color(hex: "#F59E0B") : Color(hex: "#EF4444")))
                    : Color(hex: "#22C55E")
                let visualsValue: String = controller.viteOnline
                    ? (controller.liveFpsFresh && controller.liveFps > 0 ? "\(controller.liveFps) FPS" : "ONLINE")
                    : "STOPPED"
                let visualsSub: String = controller.viteOnline
                    ? (controller.liveFpsFresh && controller.liveFps > 0
                        ? "\(String(format: "%.1fms", controller.liveFrameMs))\(controller.liveMemMb > 0 ? " • \(controller.liveMemMb)MB" : " • WebGL")"
                        : "3D WebGL Ready")
                    : "Click ↻ or Launch"

                statusDeckTile(
                    title: "VISUALS (:5173)",
                    value: visualsValue,
                    subtitle: visualsSub,
                    isOnline: controller.viteOnline,
                    onlineColor: fpsColor,
                    onRescan: { controller.rescanVisuals() },
                    rescanHelp: "Start or Restart Visuals server (:5173)"
                )

                statusDeckTile(
                    title: "BRIDGE (:8080)",
                    value: controller.bridgeOnline ? "ONLINE" : "STOPPED",
                    subtitle: controller.bridgeOnline ? "StageLinQ • Hue • DMX" : "Click ↻ to start/restart",
                    isOnline: controller.bridgeOnline,
                    onRescan: { controller.restartAndRescanBridge() },
                    rescanHelp: "Restart Decks Bridge (:8080) & rescan Denon/Pioneer/Traktor hardware"
                )

                statusDeckTile(
                    title: "AUDIO INTERFACE",
                    value: controller.preferredAudioOnline ? controller.preferredAudioName : "OFFLINE",
                    subtitle: controller.preferredAudioOnline ? "USB CoreAudio Ready" : "Plug in UMC404HD",
                    isOnline: controller.preferredAudioOnline,
                    onlineColor: Color(hex: "#22C55E"),
                    offlineColor: Color(hex: "#F59E0B"),
                    onRescan: { controller.rescanAudioInterface() },
                    rescanHelp: "Rescan USB CoreAudio devices"
                )

                let netIsWired = (controller.networkState == "wired")
                let netIsWifi = (controller.networkState == "wifi")
                let netValue: String = netIsWired
                    ? (controller.networkSpeedLabel.isEmpty ? "WIRED LAN" : "WIRED • \(controller.networkSpeedLabel)")
                    : (netIsWifi
                        ? (controller.networkSpeedLabel.isEmpty ? "WI-FI ONLY" : "WI-FI • \(controller.networkSpeedLabel)")
                        : (controller.networkState == "checking" ? "CHECKING..." : "NO NETWORK"))
                let netSubtitle: String = netIsWired
                    ? "\(controller.networkInterface)\(controller.networkIpAddress.isEmpty ? "" : " • \(controller.networkIpAddress)")"
                    : (netIsWifi
                        ? "Use Ethernet • \(controller.networkInterface)"
                        : "Check cable or Wi-Fi")
                let netColor: Color = netIsWired
                    ? Color(hex: "#22C55E")
                    : (netIsWifi ? Color(hex: "#F59E0B") : Color(hex: "#EF4444"))

                statusDeckTile(
                    title: "NETWORK",
                    value: netValue,
                    subtitle: netSubtitle,
                    isOnline: netIsWired,
                    onlineColor: Color(hex: "#22C55E"),
                    offlineColor: netColor,
                    onRescan: { controller.rescanNetwork() },
                    rescanHelp: "Check active network interface & link speed (Green = Wired Ethernet, Orange = Wi-Fi Only, Red = Offline)"
                )

                let hueActive = controller.hueLightsOn || controller.lightingEnabled
                let hueValue: String = controller.hueLightsOn
                    ? "LIGHTS ON"
                    : (controller.lightingEnabled ? "HUE SYNC" : (controller.huePaired ? "STANDBY" : "OFFLINE"))
                let hueSub: String = !controller.hueRoomName.isEmpty
                    ? "\(controller.hueRoomName) (\(controller.hueLightCount)) • \(controller.hueBridgeIp)"
                    : (controller.lightingEnabled
                        ? (controller.hueBridgeIp.isEmpty ? "Hue Sync Active" : controller.hueBridgeIp)
                        : (controller.huePaired ? "Click to enable" : "Click ↻ to scan"))

                statusDeckTile(
                    title: "PHILIPS HUE",
                    value: hueValue,
                    subtitle: hueSub,
                    isOnline: hueActive,
                    onlineColor: Color(hex: "#22C55E"),
                    offlineColor: controller.huePaired ? Color(hex: "#F59E0B") : Color.gray.opacity(0.55),
                    onTap: { controller.toggleHueLighting() },
                    tapHelp: "Click to toggle Philips Hue Lighting ON/OFF (works directly over LAN or via Bridge)",
                    onRescan: { controller.rescanHueLighting() },
                    rescanHelp: "Rescan Philips Hue Bridge & room light state"
                )

                statusDeckTile(
                    title: "DMX / SOUNDSWITCH",
                    value: controller.dmxEnabled ? "DMX LIVE" : (controller.dmxConnected ? "READY" : "STANDBY"),
                    subtitle: controller.dmxConnected
                        ? controller.dmxInterfaceLabel
                        : (controller.dmxEnabled ? "Stage Rig Active" : "Click to enable"),
                    isOnline: controller.dmxEnabled,
                    onlineColor: Color(hex: "#22C55E"),
                    offlineColor: controller.dmxConnected ? Color(hex: "#F59E0B") : Color.gray.opacity(0.55),
                    onTap: { controller.toggleDmxLighting() },
                    tapHelp: "Click to toggle DMX512 / SoundSwitch Stage Lighting ON/OFF",
                    onRescan: { controller.rescanDmxLighting() },
                    rescanHelp: "Rescan SoundSwitch app & USB DMX512 hardware"
                )

                let webValue: String = webSync.isPushingLive
                    ? "LIVE (\(webSync.pushedTrackCount))"
                    : (webSync.websiteOnline ? (webSync.websiteD1Ready ? "CONNECTED" : "ONLINE") : "OFFLINE")
                let webColor: Color = webSync.isPushingLive
                    ? Color(hex: "#FF2A5F")
                    : (webSync.websiteD1Ready ? Color(hex: "#00E1FF") : Color(hex: "#F59E0B"))

                statusDeckTile(
                    title: "WEBSITE LIVE",
                    value: webValue,
                    subtitle: webSync.websiteHealthSubtitle,
                    isOnline: webSync.websiteOnline,
                    onlineColor: webColor,
                    offlineColor: Color(hex: "#EF4444").opacity(0.75),
                    onRescan: { webSync.rescanWebsite() },
                    rescanHelp: "Rescan jkmclaren.com live API health & Airtable schedule"
                )
            }

            // Live Stereo LED VU Meter (Native CoreAudio / AVFoundation Audio Interface Monitor)
            DeckLedVuStripView()

            // Live Now Playing + Hardware BPM Strip (from StageLinQ Bridge :8080)
            HStack(spacing: 10) {
                let hasTrack = !controller.liveTrackTitle.isEmpty
                let hasBpm = controller.liveTrackBpm > 40
                let decksLive = controller.decksHardwareOnline || hasTrack

                HStack(spacing: 6) {
                    Circle()
                        .fill(decksLive ? Color(hex: "#22C55E") : Color.white.opacity(0.28))
                        .frame(width: 7, height: 7)
                        .shadow(color: decksLive ? Color(hex: "#22C55E").opacity(0.85) : Color.clear, radius: 4)
                    Text(decksLive ? "DECK \(controller.liveTrackDeck)\(controller.liveTrackPlaying ? " LIVE" : " CUED")" : "DECKS STANDBY")
                        .font(.system(size: 9.5, weight: .black, design: .monospaced))
                        .foregroundColor(decksLive ? Color(hex: "#4ADE80") : Color.white.opacity(0.45))
                }
                .padding(.horizontal, 8)
                .padding(.vertical, 3.5)
                .background(decksLive ? Color(hex: "#22C55E").opacity(0.16) : Color.white.opacity(0.06))
                .clipShape(Capsule())

                if hasTrack {
                    HStack(spacing: 6) {
                        Text(controller.liveTrackTitle)
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(.white)
                            .lineLimit(1)
                        if !controller.liveTrackArtist.isEmpty {
                            Text("— \(controller.liveTrackArtist)")
                                .font(.system(size: 11.5, weight: .medium))
                                .foregroundColor(Color.white.opacity(0.62))
                                .lineLimit(1)
                        }
                    }
                } else {
                    Text(controller.decksHardwareOnline
                         ? "\(controller.decksDeviceName.isEmpty ? "Denon Decks" : controller.decksDeviceName) connected — load a track to stream live metadata"
                         : "Connect Denon Prime / StageLinQ for live on-air BPM & track telemetry")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(Color.white.opacity(0.48))
                        .lineLimit(1)
                }

                Spacer()

                if !controller.liveTrackKey.isEmpty {
                    Text(controller.liveTrackKey)
                        .font(.system(size: 10, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "#D8B4FE"))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(Color(hex: "#A855F7").opacity(0.22))
                        .clipShape(RoundedRectangle(cornerRadius: 5))
                }

                if controller.liveFpsFresh && controller.liveFps > 0 {
                    let pillColor: Color = controller.liveFps >= 55
                        ? Color(hex: "#4ADE80")
                        : (controller.liveFps >= 40 ? Color(hex: "#FBBF24") : Color(hex: "#F87171"))
                    Text("\(controller.liveFps) FPS")
                        .font(.system(size: 11, weight: .black, design: .monospaced))
                        .foregroundColor(pillColor)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(pillColor.opacity(0.14))
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(pillColor.opacity(0.42), lineWidth: 1)
                        )
                        .help("Live WebGL Frame Rate (\(String(format: "%.1fms", controller.liveFrameMs)) frame\(controller.liveMemMb > 0 ? ", \(controller.liveMemMb) MB JS heap" : ""))")
                }

                Text(hasBpm ? String(format: "%.1f BPM", controller.liveTrackBpm) : "---.- BPM")
                    .font(.system(size: 11.5, weight: .black, design: .monospaced))
                    .foregroundColor(hasBpm ? Color(hex: "#00FFCC") : Color.white.opacity(0.35))
                    .padding(.horizontal, 9)
                    .padding(.vertical, 3)
                    .background(hasBpm ? Color(hex: "#00FFCC").opacity(0.14) : Color.white.opacity(0.05))
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                    .overlay(
                        RoundedRectangle(cornerRadius: 6)
                            .stroke(hasBpm ? Color(hex: "#00FFCC").opacity(0.40) : Color.white.opacity(0.08), lineWidth: 1)
                    )
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(
                RoundedRectangle(cornerRadius: 9)
                    .fill(Color(hex: "#0D1324").opacity(0.92))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 9)
                    .stroke(controller.decksHardwareOnline ? Color(hex: "#22C55E").opacity(0.32) : Color.white.opacity(0.08), lineWidth: 1)
            )

            // Next Scheduled Set Play Info Strip (Synced live from jkmclaren.com Airtable Schedule)
            NextScheduledSetStripView()

            // Slim Live Activity Ticker Bar + One-Click Pre-Gig Check Pill
            HStack(spacing: 8) {
                Circle()
                    .fill(Color(hex: "#00F2FE"))
                    .frame(width: 6, height: 6)
                    .shadow(color: Color(hex: "#00F2FE"), radius: 4)
                Text("STATUS:")
                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                    .foregroundColor(Color.white.opacity(0.45))
                Text(controller.statusBanner)
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(Color(hex: "#7DD3FC"))
                    .lineLimit(1)
                Spacer()

                Button(action: {
                    controller.rescanAllStatuses()
                }) {
                    HStack(spacing: 4) {
                        Text("🔄")
                            .font(.system(size: 10))
                        Text("Rescan All")
                            .font(.system(size: 10.5, weight: .bold))
                    }
                    .foregroundColor(Color(hex: "#7DF2FF"))
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Color(hex: "#00E1FF").opacity(0.14))
                    .clipShape(Capsule())
                    .overlay(
                        Capsule()
                            .stroke(Color(hex: "#00E1FF").opacity(0.42), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
                .help("Rescan Visuals, Bridge, Audio, Network, Philips Hue, DMX / SoundSwitch & jkmclaren.com status")

                Button(action: {
                    controller.runPreGigCheck()
                }) {
                    HStack(spacing: 5) {
                        Text(controller.isRunningPreGigCheck ? "⏳" : "✅")
                            .font(.system(size: 10.5))
                        Text(controller.isRunningPreGigCheck ? "Checking..." : "Pre-Gig Check")
                            .font(.system(size: 10.5, weight: .heavy))
                    }
                    .foregroundColor(Color(hex: "#04131A"))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(
                        LinearGradient(
                            colors: [Color(hex: "#34D399"), Color(hex: "#00FFCC")],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .clipShape(Capsule())
                }
                .buttonStyle(.plain)
                .help("Run 5-point live Pre-Gig Check: UMC404HD Audio, Visuals :5173, Decks Bridge :8080, Internet & jkmclaren.com")
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(
                RoundedRectangle(cornerRadius: 8)
                    .fill(Color.black.opacity(0.36))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 8)
                    .stroke(Color.white.opacity(0.07), lineWidth: 1)
            )

            // Expandable 5-Point Pre-Gig Check Readout Strip
            if controller.showPreGigPanel {
                VStack(spacing: 8) {
                    HStack {
                        Text("🧪 PRE-GIG FLIGHT CHECK")
                            .font(.system(size: 10, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "#00FFCC"))
                        Text("• \(controller.preGigSummary)")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(.white.opacity(0.9))
                            .lineLimit(1)
                        Spacer()
                        Button(action: {
                            withAnimation(.easeOut(duration: 0.15)) {
                                controller.showPreGigPanel = false
                            }
                        }) {
                            Text("✕")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(Color.white.opacity(0.55))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                        }
                        .buttonStyle(.plain)
                    }

                    if !controller.preGigResults.isEmpty {
                        HStack(spacing: 8) {
                            ForEach(controller.preGigResults) { item in
                                let badgeColor: Color = item.ok
                                    ? Color(hex: "#22C55E")
                                    : (item.warn ? Color(hex: "#F59E0B") : Color(hex: "#EF4444"))
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack(spacing: 4) {
                                        Text(item.ok ? "✅" : (item.warn ? "⚠️" : "❌"))
                                            .font(.system(size: 10))
                                        Text(item.label)
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundColor(.white)
                                            .lineLimit(1)
                                    }
                                    Text(item.detail)
                                        .font(.system(size: 9.5, design: .monospaced))
                                        .foregroundColor(badgeColor)
                                        .lineLimit(1)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 6)
                                .background(badgeColor.opacity(0.11))
                                .clipShape(RoundedRectangle(cornerRadius: 7))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 7)
                                        .stroke(badgeColor.opacity(0.35), lineWidth: 1)
                                )
                            }
                        }
                    }
                }
                .padding(10)
                .background(RoundedRectangle(cornerRadius: 10).fill(Color(hex: "#0A1322").opacity(0.96)))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#00FFCC").opacity(0.35), lineWidth: 1))
            }
        }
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
        if let appIcon = Bundle.main.image(forResource: "AppIcon") {
            NSApp.applicationIconImage = appIcon
        }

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
        let screenVisible = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let initW = min(1160, screenVisible.width - 44)
        let initH = min(860, screenVisible.height - 40)
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: initW, height: initH),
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

    func applicationWillTerminate(_ notification: Notification) {
        controller.stopAllServicesSync()
    }

    private func makeMenuBarIcon(running: Bool) -> NSImage {
        let size = NSSize(width: 20, height: 18)
        let img = NSImage(size: size, flipped: false) { rect in
            guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
            ctx.setShouldAntialias(true)

            let cx: CGFloat = 9.0
            let cy: CGFloat = 9.0
            let outerR: CGFloat = 7.4

            // Turntable platter ring
            let ringRect = CGRect(x: cx - outerR, y: cy - outerR, width: outerR * 2, height: outerR * 2)
            ctx.setLineWidth(1.55)
            if running {
                ctx.setStrokeColor(NSColor(calibratedRed: 0.0, green: 0.90, blue: 1.0, alpha: 0.95).cgColor)
            } else {
                ctx.setStrokeColor(NSColor.labelColor.cgColor)
            }
            ctx.strokeEllipse(in: ringRect)

            // 5 precision equalizer bars inside the platter ring (matches Dock AppIcon!)
            let heights: [CGFloat] = [4.0, 7.2, 10.0, 7.2, 4.0]
            let barColors: [NSColor] = [
                NSColor(calibratedRed: 0.0, green: 0.92, blue: 1.0, alpha: 1.0),
                NSColor(calibratedRed: 0.42, green: 0.45, blue: 1.0, alpha: 1.0),
                NSColor(calibratedRed: 0.72, green: 0.28, blue: 1.0, alpha: 1.0),
                NSColor(calibratedRed: 1.0, green: 0.16, blue: 0.56, alpha: 1.0),
                NSColor(calibratedRed: 1.0, green: 0.68, blue: 0.20, alpha: 1.0)
            ]
            let barW: CGFloat = 1.45
            let gap: CGFloat = 0.85
            let totalW = CGFloat(heights.count) * barW + CGFloat(heights.count - 1) * gap
            let startX = cx - totalW * 0.5

            for i in 0..<heights.count {
                let bh = heights[i]
                let bx = startX + CGFloat(i) * (barW + gap)
                let by = cy - bh * 0.5
                let bRect = CGRect(x: bx, y: by, width: barW, height: bh)
                let bPath = CGPath(roundedRect: bRect, cornerWidth: 0.65, cornerHeight: 0.65, transform: nil)
                ctx.setFillColor((running ? barColors[i] : NSColor.labelColor).cgColor)
                ctx.addPath(bPath)
                ctx.fillPath()
            }

            // Crisp live neon-emerald status indicator dot when Vite/Bridge active
            if running {
                let dotRect = CGRect(x: 14.5, y: 12.2, width: 4.5, height: 4.5)
                ctx.setFillColor(NSColor(calibratedRed: 0.12, green: 0.94, blue: 0.55, alpha: 1.0).cgColor)
                ctx.fillEllipse(in: dotRect)
            }
            return true
        }
        img.isTemplate = !running
        return img
    }

    func syncMenuBarAndMenus() {
        if controller.config.showInMenuBar {
            if statusItem == nil {
                statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
            }
            if let button = statusItem?.button {
                let running = controller.viteOnline || controller.bridgeOnline
                button.image = makeMenuBarIcon(running: running)
                button.imagePosition = .imageOnly
                button.title = ""
                button.toolTip = running ? "DJ VFX Studio — LIVE" : "DJ VFX Studio — Standby"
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

        let statusTitle = "DJ VFX — Vite: \(controller.viteOnline ? "ONLINE" : "OFF") | Bridge: \(controller.bridgeOnline ? "ONLINE" : "OFF") | Audio: \(controller.preferredAudioOnline ? controller.preferredAudioName : "OFF")"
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

        let lightsMenuItem = NSMenuItem(
            title: controller.lightingEnabled ? "💡 Philips Hue: ON (Click to Turn OFF)" : "🌑 Philips Hue: OFF (Click to Turn ON)",
            action: #selector(handleToggleLighting),
            keyEquivalent: "l"
        )
        lightsMenuItem.target = self
        lightsMenuItem.state = controller.lightingEnabled ? .on : .off
        menu.addItem(lightsMenuItem)

        let dmxMenuItem = NSMenuItem(
            title: controller.dmxEnabled ? "🎛️ DMX / SoundSwitch: LIVE (Click for Standby)" : "🎛️ DMX / SoundSwitch: STANDBY (Click to Enable)",
            action: #selector(handleToggleDmxLighting),
            keyEquivalent: "d"
        )
        dmxMenuItem.target = self
        dmxMenuItem.state = controller.dmxEnabled ? .on : .off
        menu.addItem(dmxMenuItem)

        let movePrimaryItem = NSMenuItem(
            title: "🖥️ Move VFX Screens to Primary Display",
            action: #selector(handleMoveVfxToPrimaryDisplay),
            keyEquivalent: "p"
        )
        movePrimaryItem.target = self
        menu.addItem(movePrimaryItem)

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
        let setupPermsItem = NSMenuItem(
            title: "🛡️ Permissions & Setup…",
            action: #selector(handleOpenSetupTab),
            keyEquivalent: ","
        )
        setupPermsItem.target = self
        appMenu.addItem(setupPermsItem)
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
        let movePrimaryHwItem = NSMenuItem(
            title: "🖥️ Move VFX Screens to Primary Display",
            action: #selector(handleMoveVfxToPrimaryDisplay),
            keyEquivalent: "p"
        )
        movePrimaryHwItem.target = self
        hwMenu.addItem(movePrimaryHwItem)
        let toggleLightsHwItem = NSMenuItem(
            title: "💡 Toggle Philips Hue Lighting ON/OFF",
            action: #selector(handleToggleLighting),
            keyEquivalent: "l"
        )
        toggleLightsHwItem.target = self
        hwMenu.addItem(toggleLightsHwItem)
        let toggleDmxHwItem = NSMenuItem(
            title: "🎛️ Toggle DMX / SoundSwitch ON/OFF",
            action: #selector(handleToggleDmxLighting),
            keyEquivalent: "d"
        )
        toggleDmxHwItem.target = self
        hwMenu.addItem(toggleDmxHwItem)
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

    @objc func handleMoveVfxToPrimaryDisplay() {
        controller.moveVfxBrowserScreensToPrimaryDisplay()
    }

    @objc func handleToggleLighting() {
        controller.toggleHueLighting()
    }

    @objc func handleToggleDmxLighting() {
        controller.toggleDmxLighting()
    }

    @objc func handleOpenSetupTab() {
        openOrFocusMainWindow()
        controller.requestedSetupTabNonce += 1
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

struct TriangleNeedle: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.midX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        path.closeSubpath()
        return path
    }
}

struct ObsTickerControlView: View {
    @ObservedObject var controller: VFXLauncherController

    @State private var enabled: Bool = false
    @State private var currentlyVisible: Bool = false
    @State private var phase: String = "off"
    @State private var nextPhaseAtMs: Double = 0
    @State private var nowMs: Double = Date().timeIntervalSince1970 * 1000.0

    @State private var showOnVfx: Bool = true
    @State private var showOnStandalone: Bool = true
    @State private var includeWebsitePromo: Bool = true
    @State private var websitePromoText: String = "Live track & playlist updated in real time — see jkmclaren.com"
    @State private var includeSocials: Bool = true
    @State private var includeLiveTrack: Bool = true
    @State private var customMessages: [String] = []
    @State private var newMessageInput: String = ""

    @State private var position: String = "bottom" // top | bottom | lower-third
    @State private var scheduleMode: String = "interval" // interval | always
    @State private var showMinutes: Double = 2.0
    @State private var intervalMinutes: Double = 15.0

    @State private var textColor: String = "#ffffff"
    @State private var accentColor: String = "#f59e0b"
    @State private var barStyle: String = "glass"
    @State private var fontFamily: String = "'Space Grotesk', sans-serif"
    @State private var fontSize: Double = 24
    @State private var speed: Double = 65
    @State private var barOpacity: Double = 0.80

    @State private var autoColorMatch: Bool = true
    @State private var autoThemeLabel: String = "Synced to Screen"
    @State private var outroEnabled: Bool = true
    @State private var outroLeadMinutes: Double = 5.0
    @State private var outroHeadline: String = "THANK YOU FOR TUNING IN!"
    @State private var outroSubtext: String = "Full tracklist, mixes & upcoming shows at jkmclaren.com"
    @State private var outroVisible: Bool = false

    @State private var igHandle: String = "@jkmclaren"
    @State private var fbHandle: String = "@jkmclaren"
    @State private var mcHandle: String = "mixcloud.com/jkmclaren"
    @State private var scHandle: String = "soundcloud.com/jkmclaren"
    @State private var webDomain: String = "jkmclaren.com"

    @State private var statusMsg: String = ""
    @State private var isHydrated: Bool = false
    @State private var pollTimer: Timer? = nil

    private let colorSwatches: [(String, String)] = [
        ("White", "#ffffff"),
        ("Amber", "#f59e0b"),
        ("Sunset", "#ff5a1f"),
        ("Ice Blue", "#38bdf8"),
        ("Mint", "#00ffcc"),
        ("Pink", "#f472b6")
    ]

    private let fontChoices: [(String, String)] = [
        ("Space Grotesk (Website Body)", "'Space Grotesk', sans-serif"),
        ("Oswald (Website Headings)", "'Oswald', 'Barlow Condensed', sans-serif"),
        ("Barlow Condensed", "'Barlow Condensed', sans-serif"),
        ("Montserrat (Website Brand)", "'Montserrat', sans-serif"),
        ("Share Tech Mono", "'Share Tech Mono', monospace")
    ]

    private let styleChoices: [(String, String)] = [
        ("Frosted Glass", "glass"),
        ("Alpine Sunset", "sunset"),
        ("Midnight Solid", "solid"),
        ("Floating Text", "floating")
    ]

    private var scheduleStatusLabel: String {
        if !enabled { return "Ticker is OFF" }
        if scheduleMode == "always" || phase == "always" {
            return "🟢 SHOWING LIVE (Always On)"
        }
        let remSec = max(0, Int(ceil((nextPhaseAtMs - nowMs) / 1000.0)))
        let m = remSec / 60
        let s = remSec % 60
        let formatted = String(format: "%d:%02d", m, s)
        if currentlyVisible || phase == "showing" {
            return "🟢 ON AIR NOW • hides in \(formatted) (repeats every \(Int(intervalMinutes))m)"
        } else {
            return "⏳ HIDDEN • comes back in \(formatted) for \(showMinutes == floor(showMinutes) ? "\(Int(showMinutes))" : String(format: "%.1f", showMinutes))m"
        }
    }

    var body: some View {
        ScrollView(.vertical, showsIndicators: true) {
            VStack(spacing: 14) {
                // 1. Hero Broadcast Master & Schedule Status Card
                HStack(spacing: 14) {
                    VStack(alignment: .leading, spacing: 5) {
                        HStack(spacing: 8) {
                            Text("📢 OBS SCROLLING TICKER & SOCIALS")
                                .font(.system(size: 14, weight: .heavy, design: .rounded))
                                .foregroundColor(.white)
                            Text(enabled ? (currentlyVisible ? "● ON AIR" : "● ARMED") : "STANDBY")
                                .font(.system(size: 10, weight: .black, design: .monospaced))
                                .padding(.horizontal, 8)
                                .padding(.vertical, 3)
                                .background(
                                    Capsule().fill(
                                        currentlyVisible ? Color(hex: "#00FF88").opacity(0.20)
                                        : (enabled ? Color(hex: "#F59E0B").opacity(0.20) : Color.white.opacity(0.08))
                                    )
                                )
                                .overlay(
                                    Capsule().stroke(
                                        currentlyVisible ? Color(hex: "#00FF88")
                                        : (enabled ? Color(hex: "#F59E0B") : Color.white.opacity(0.2)),
                                        lineWidth: 1
                                    )
                                )
                                .foregroundColor(currentlyVisible ? Color(hex: "#00FF88") : (enabled ? Color(hex: "#FDE68A") : Color.white.opacity(0.6)))
                        }
                        Text(scheduleStatusLabel)
                            .font(.system(size: 11.5, weight: .semibold, design: .monospaced))
                            .foregroundColor(currentlyVisible ? Color(hex: "#00FF88") : (enabled ? Color(hex: "#FDE68A") : Color.white.opacity(0.65)))
                        if !statusMsg.isEmpty {
                            Text(statusMsg)
                                .font(.system(size: 10.5, weight: .medium))
                                .foregroundColor(Color(hex: "#00FFCC"))
                        }
                    }

                    Spacer()

                    HStack(spacing: 8) {
                        Button(action: {
                            enabled.toggle()
                            pushTickerState(toast: enabled ? "Ticker started!" : "Ticker stopped")
                        }) {
                            Text(enabled ? "⏹️ STOP TICKER" : "▶️ START TICKER")
                                .font(.system(size: 12, weight: .heavy))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 9)
                                .background(
                                    RoundedRectangle(cornerRadius: 9)
                                        .fill(enabled ? Color(hex: "#EF4444").opacity(0.24) : Color(hex: "#00FF88").opacity(0.22))
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 9)
                                        .stroke(enabled ? Color(hex: "#EF4444") : Color(hex: "#00FF88"), lineWidth: 1.2)
                                )
                                .foregroundColor(enabled ? Color(hex: "#FCA5A5") : Color(hex: "#00FF88"))
                        }
                        .buttonStyle(.plain)

                        Button(action: {
                            pushTickerState(action: "show_now", toast: "Showing ticker NOW!")
                        }) {
                            Text("⚡ Show Now")
                                .font(.system(size: 11.5, weight: .bold))
                                .padding(.horizontal, 11)
                                .padding(.vertical, 9)
                                .background(RoundedRectangle(cornerRadius: 9).fill(Color(hex: "#00F2FE").opacity(0.18)))
                                .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color(hex: "#00F2FE").opacity(0.6), lineWidth: 1))
                                .foregroundColor(Color(hex: "#7DD3FC"))
                        }
                        .buttonStyle(.plain)

                        Button(action: {
                            pushTickerState(action: "hide_now", toast: "Hidden until next cycle")
                        }) {
                            Text("🙈 Hide Now")
                                .font(.system(size: 11.5, weight: .bold))
                                .padding(.horizontal, 11)
                                .padding(.vertical, 9)
                                .background(RoundedRectangle(cornerRadius: 9).fill(Color.white.opacity(0.08)))
                                .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color.white.opacity(0.2), lineWidth: 1))
                                .foregroundColor(.white.opacity(0.85))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(14)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.045)))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#F59E0B").opacity(0.35), lineWidth: 1))

                // 1B. Larger "Thank You for Tuning In" 5-Min End-of-Set Outro & Auto-Color Card
                HStack(spacing: 14) {
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 8) {
                            Text("🙏 5-MIN END-OF-SET THANK-YOU OVERLAY (LARGER OBS CARD)")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#FDE68A"))
                            Toggle("Auto-Fire", isOn: $outroEnabled)
                                .toggleStyle(.checkbox)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(.white)
                                .onChange(of: outroEnabled) { _ in if isHydrated { pushTickerState() } }
                            Spacer()
                            Toggle("🎨 Auto-Match Screen Colours (\(autoThemeLabel))", isOn: $autoColorMatch)
                                .toggleStyle(.checkbox)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(Color(hex: "#7DD3FC"))
                                .onChange(of: autoColorMatch) { _ in if isHydrated { pushTickerState(toast: autoColorMatch ? "Auto-Color Match ON" : "Manual Colour Mode") } }
                        }

                        HStack(spacing: 8) {
                            HStack(spacing: 4) {
                                Text("Lead:")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(.white.opacity(0.7))
                                TextField("5", value: $outroLeadMinutes, format: .number)
                                    .textFieldStyle(.roundedBorder)
                                    .frame(width: 44)
                                Text("min")
                                    .font(.system(size: 11))
                                    .foregroundColor(.white.opacity(0.7))
                            }
                            TextField("Headline...", text: $outroHeadline)
                                .textFieldStyle(.roundedBorder)
                                .font(.system(size: 11.5, weight: .bold))
                            TextField("Subtext...", text: $outroSubtext)
                                .textFieldStyle(.roundedBorder)
                                .font(.system(size: 11))

                            Button(action: {
                                pushTickerState(action: "outro_show", toast: "Thank-You Outro LIVE on OBS /ticker!")
                            }) {
                                Text(outroVisible ? "🟢 OUTRO LIVE" : "🙏 Show Outro")
                                    .font(.system(size: 11, weight: .heavy))
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 6)
                                    .background(RoundedRectangle(cornerRadius: 7).fill(Color(hex: "#F59E0B").opacity(0.24)))
                                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color(hex: "#F59E0B"), lineWidth: 1))
                                    .foregroundColor(Color(hex: "#FFFBEB"))
                            }
                            .buttonStyle(.plain)

                            Button(action: {
                                pushTickerState(action: "outro_hide", toast: "Thank-You Outro hidden")
                            }) {
                                Text("🙈 Hide")
                                    .font(.system(size: 11, weight: .bold))
                                    .padding(.horizontal, 9)
                                    .padding(.vertical, 6)
                                    .background(RoundedRectangle(cornerRadius: 7).fill(Color.white.opacity(0.08)))
                                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.white.opacity(0.2), lineWidth: 1))
                                    .foregroundColor(.white.opacity(0.85))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(12)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color(hex: "#F59E0B").opacity(0.07)))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#F59E0B").opacity(0.32), lineWidth: 1))

                // 2. Two-Column Main Controls Grid
                HStack(alignment: .top, spacing: 14) {
                    // LEFT COLUMN: Messages, Playlist Text & Socials
                    VStack(spacing: 12) {
                        // Live Track / Playlist & Built-In Modules
                        VStack(alignment: .leading, spacing: 9) {
                            Text("✨ LIVE TRACKLIST, PLAYLIST & AUTO MODULES")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#FDE68A"))

                            Toggle(isOn: $includeWebsitePromo) {
                                Text("🌐 Show Live Track / Playlist Promo (jkmclaren.com)")
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(.white)
                            }
                            .toggleStyle(.checkbox)
                            .onChange(of: includeWebsitePromo) { _ in if isHydrated { pushTickerState() } }

                            HStack(spacing: 6) {
                                TextField("Live track & playlist text...", text: $websitePromoText)
                                    .textFieldStyle(.roundedBorder)
                                    .font(.system(size: 12))
                                Button("Update") {
                                    pushTickerState(toast: "Playlist promo updated!")
                                }
                                .buttonStyle(.borderedProminent)
                                .tint(Color(hex: "#F59E0B"))
                            }

                            Toggle(isOn: $includeLiveTrack) {
                                Text("🎧 Auto-Inject Currently Playing Track into Scroller")
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(.white)
                            }
                            .toggleStyle(.checkbox)
                            .onChange(of: includeLiveTrack) { _ in if isHydrated { pushTickerState() } }

                            Toggle(isOn: $includeSocials) {
                                Text("📱 Show Follow on Socials with Platform Icons")
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(.white)
                            }
                            .toggleStyle(.checkbox)
                            .onChange(of: includeSocials) { _ in if isHydrated { pushTickerState() } }
                        }
                        .padding(13)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))

                        // Additional Scrolling Text Builder
                        VStack(alignment: .leading, spacing: 9) {
                            Text("💬 ADDITIONAL SCROLLING TEXT")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#00FFCC"))

                            // Quick-add chips
                            HStack(spacing: 6) {
                                quickAddChip("+ Playlist", text: "For full live track & playlist — see jkmclaren.com")
                                quickAddChip("+ Shoutout", text: "Drop a message in chat & let me know where you're tuned in from!")
                                quickAddChip("+ Archive", text: "Past live sets, tracklists & upcoming shows at jkmclaren.com")
                            }

                            HStack(spacing: 6) {
                                TextField("Type additional message to scroll...", text: $newMessageInput)
                                    .textFieldStyle(.roundedBorder)
                                    .font(.system(size: 12))
                                    .onSubmit { addNewCustomMessage() }
                                Button(action: addNewCustomMessage) {
                                    Text("+ Add")
                                        .font(.system(size: 11.5, weight: .bold))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 5)
                                        .background(RoundedRectangle(cornerRadius: 6).fill(Color(hex: "#00FFCC").opacity(0.20)))
                                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#00FFCC"), lineWidth: 1))
                                        .foregroundColor(Color(hex: "#00FFCC"))
                                }
                                .buttonStyle(.plain)
                            }

                            if customMessages.isEmpty {
                                Text("No extra messages added yet. Add any custom shoutouts, gig dates, or playlist promos above.")
                                    .font(.system(size: 11))
                                    .foregroundColor(Color.white.opacity(0.45))
                                    .padding(.vertical, 4)
                            } else {
                                VStack(spacing: 6) {
                                    ForEach(Array(customMessages.enumerated()), id: \.offset) { idx, msg in
                                        HStack(spacing: 8) {
                                            Text("✦")
                                                .foregroundColor(Color(hex: "#F59E0B"))
                                            Text(msg)
                                                .font(.system(size: 11.5, weight: .medium))
                                                .foregroundColor(.white)
                                                .lineLimit(2)
                                            Spacer()
                                            Button(action: {
                                                customMessages.remove(at: idx)
                                                pushTickerState(toast: "Removed message")
                                            }) {
                                                Text("✕")
                                                    .font(.system(size: 10, weight: .bold))
                                                    .foregroundColor(Color(hex: "#FCA5A5"))
                                                    .padding(.horizontal, 6)
                                                    .padding(.vertical, 3)
                                                    .background(RoundedRectangle(cornerRadius: 4).fill(Color(hex: "#EF4444").opacity(0.18)))
                                            }
                                            .buttonStyle(.plain)
                                        }
                                        .padding(.horizontal, 9)
                                        .padding(.vertical, 6)
                                        .background(RoundedRectangle(cornerRadius: 7).fill(Color.black.opacity(0.32)))
                                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.white.opacity(0.08), lineWidth: 1))
                                    }
                                }
                            }
                        }
                        .padding(13)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))

                        // OBS Browser Source URL & Destinations
                        VStack(alignment: .leading, spacing: 8) {
                            Text("📡 OBS BROWSER SOURCE & DESTINATIONS")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#7DD3FC"))

                            HStack(spacing: 12) {
                                Toggle("📺 Overlay on VFX / OBS Scene", isOn: $showOnVfx)
                                    .toggleStyle(.checkbox)
                                    .font(.system(size: 11.5, weight: .semibold))
                                    .foregroundColor(.white)
                                    .onChange(of: showOnVfx) { _ in if isHydrated { pushTickerState() } }

                                Toggle("🌐 Standalone /ticker Source", isOn: $showOnStandalone)
                                    .toggleStyle(.checkbox)
                                    .font(.system(size: 11.5, weight: .semibold))
                                    .foregroundColor(.white)
                                    .onChange(of: showOnStandalone) { _ in if isHydrated { pushTickerState() } }
                            }

                            HStack(spacing: 8) {
                                Text("http://localhost:8080/ticker")
                                    .font(.system(size: 11.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color(hex: "#00FFCC"))
                                    .padding(.horizontal, 9)
                                    .padding(.vertical, 6)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(RoundedRectangle(cornerRadius: 6).fill(Color.black.opacity(0.45)))
                                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.white.opacity(0.14), lineWidth: 1))

                                Button("📋 Copy URL") {
                                    NSPasteboard.general.clearContents()
                                    NSPasteboard.general.setString("http://localhost:8080/ticker", forType: .string)
                                    statusMsg = "📋 Copied http://localhost:8080/ticker to clipboard"
                                }
                                .buttonStyle(.bordered)

                                Button("👁️ Preview") {
                                    if let u = URL(string: "http://localhost:8080/ticker") {
                                        NSWorkspace.shared.open(u)
                                    }
                                }
                                .buttonStyle(.bordered)
                            }
                        }
                        .padding(13)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))
                    }
                    .frame(maxWidth: .infinity)

                    // RIGHT COLUMN: Auto-Schedule, Position & Styling
                    VStack(spacing: 12) {
                        // Auto-Cycle Schedule Card
                        VStack(alignment: .leading, spacing: 10) {
                            Text("⏱️ AUTO-CYCLE SCHEDULE")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#00FFCC"))

                            Picker("Schedule Mode", selection: $scheduleMode) {
                                Text("⏱️ Auto-Cycle Timer").tag("interval")
                                Text("🔒 Always Visible").tag("always")
                            }
                            .pickerStyle(.segmented)
                            .onChange(of: scheduleMode) { _ in if isHydrated { pushTickerState(toast: "Schedule mode updated") } }

                            if scheduleMode == "interval" {
                                HStack(spacing: 12) {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text("SHOW FOR (MINS)")
                                            .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                            .foregroundColor(Color.white.opacity(0.65))
                                        Stepper(value: $showMinutes, in: 0.5...30, step: 0.5) {
                                            Text(showMinutes == floor(showMinutes) ? "\(Int(showMinutes)) min" : String(format: "%.1f min", showMinutes))
                                                .font(.system(size: 13, weight: .heavy, design: .monospaced))
                                                .foregroundColor(Color(hex: "#00FFCC"))
                                        }
                                        .onChange(of: showMinutes) { _ in if isHydrated { pushTickerState() } }
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)

                                    VStack(alignment: .leading, spacing: 4) {
                                        Text("COME BACK EVERY (MINS)")
                                            .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                            .foregroundColor(Color.white.opacity(0.65))
                                        Stepper(value: $intervalMinutes, in: 2...120, step: 1) {
                                            Text("\(Int(intervalMinutes)) min")
                                                .font(.system(size: 13, weight: .heavy, design: .monospaced))
                                                .foregroundColor(Color(hex: "#F59E0B"))
                                        }
                                        .onChange(of: intervalMinutes) { _ in if isHydrated { pushTickerState() } }
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                }

                                // Quick Schedule Presets
                                HStack(spacing: 6) {
                                    schedulePresetBtn("2m / 15m", show: 2, every: 15)
                                    schedulePresetBtn("1m / 10m", show: 1, every: 10)
                                    schedulePresetBtn("3m / 20m", show: 3, every: 20)
                                    schedulePresetBtn("5m / 30m", show: 5, every: 30)
                                }
                            }
                        }
                        .padding(13)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color(hex: "#00FFCC").opacity(0.05)))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#00FFCC").opacity(0.28), lineWidth: 1))

                        // Screen Position Card (Top / Bottom / Lower Third)
                        VStack(alignment: .leading, spacing: 9) {
                            Text("📍 SCREEN POSITION")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#FDE68A"))

                            HStack(spacing: 8) {
                                positionButton("⬆️ Top", value: "top")
                                positionButton("⬇️ Bottom", value: "bottom")
                                positionButton("↕️ Lower 3rd", value: "lower-third")
                            }
                        }
                        .padding(13)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))

                        // Website Typography, Colours & Speed Card
                        VStack(alignment: .leading, spacing: 10) {
                            Text("🎨 WEBSITE STYLE, COLOURS & SPEED")
                                .font(.system(size: 11, weight: .heavy, design: .monospaced))
                                .foregroundColor(Color(hex: "#D8B4FE"))

                            VStack(alignment: .leading, spacing: 4) {
                                Text("TEXT COLOUR")
                                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color.white.opacity(0.6))
                                HStack(spacing: 6) {
                                    ForEach(colorSwatches, id: \.1) { name, hex in
                                        swatchButton(name: name, hex: hex, selected: textColor.lowercased() == hex) {
                                            textColor = hex
                                            pushTickerState()
                                        }
                                    }
                                }
                            }

                            VStack(alignment: .leading, spacing: 4) {
                                Text("ACCENT & ICON COLOUR")
                                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color.white.opacity(0.6))
                                HStack(spacing: 6) {
                                    ForEach(colorSwatches, id: \.1) { name, hex in
                                        swatchButton(name: name, hex: hex, selected: accentColor.lowercased() == hex) {
                                            accentColor = hex
                                            pushTickerState()
                                        }
                                    }
                                }
                            }

                            HStack(spacing: 10) {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text("FONT (JKMCLAREN.COM)")
                                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                                        .foregroundColor(Color.white.opacity(0.6))
                                    Picker("Font", selection: $fontFamily) {
                                        ForEach(fontChoices, id: \.1) { label, val in
                                            Text(label).tag(val)
                                        }
                                    }
                                    .labelsHidden()
                                    .onChange(of: fontFamily) { _ in if isHydrated { pushTickerState() } }
                                }

                                VStack(alignment: .leading, spacing: 3) {
                                    Text("BAR STYLE")
                                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                                        .foregroundColor(Color.white.opacity(0.6))
                                    Picker("Bar Style", selection: $barStyle) {
                                        ForEach(styleChoices, id: \.1) { label, val in
                                            Text(label).tag(val)
                                        }
                                    }
                                    .labelsHidden()
                                    .onChange(of: barStyle) { _ in if isHydrated { pushTickerState() } }
                                }
                            }

                            HStack {
                                Text("Font Size: \(Int(fontSize))px")
                                    .font(.system(size: 11, weight: .semibold, design: .monospaced))
                                    .foregroundColor(.white.opacity(0.85))
                                    .frame(width: 118, alignment: .leading)
                                Slider(value: $fontSize, in: 16...44, step: 1) { editing in
                                    if !editing { pushTickerState() }
                                }
                                .tint(Color(hex: "#00FFCC"))
                            }

                            HStack {
                                Text("Speed: \(Int(speed)) px/s")
                                    .font(.system(size: 11, weight: .semibold, design: .monospaced))
                                    .foregroundColor(.white.opacity(0.85))
                                    .frame(width: 118, alignment: .leading)
                                Slider(value: $speed, in: 30...180, step: 5) { editing in
                                    if !editing { pushTickerState() }
                                }
                                .tint(Color(hex: "#F59E0B"))
                            }
                        }
                        .padding(13)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color.white.opacity(0.04)))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.10), lineWidth: 1))
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            .padding(.bottom, 12)
        }
        .onAppear {
            fetchTickerState()
            pollTimer?.invalidate()
            pollTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { _ in
                DispatchQueue.main.async {
                    nowMs = Date().timeIntervalSince1970 * 1000.0
                    if Int(nowMs / 1000.0) % 3 == 0 {
                        fetchTickerState(silent: true)
                    }
                }
            }
        }
        .onDisappear {
            pollTimer?.invalidate()
            pollTimer = nil
        }
    }

    private func quickAddChip(_ title: String, text: String) -> some View {
        Button(action: {
            if !customMessages.contains(text) {
                customMessages.append(text)
                pushTickerState(toast: "Added to scroller!")
            }
        }) {
            Text(title)
                .font(.system(size: 10.5, weight: .bold))
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
                .background(RoundedRectangle(cornerRadius: 6).fill(Color(hex: "#F59E0B").opacity(0.16)))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: "#F59E0B").opacity(0.45), lineWidth: 1))
                .foregroundColor(Color(hex: "#FDE68A"))
        }
        .buttonStyle(.plain)
    }

    private func schedulePresetBtn(_ label: String, show: Double, every: Double) -> some View {
        let isMatch = abs(showMinutes - show) < 0.01 && abs(intervalMinutes - every) < 0.01
        return Button(action: {
            showMinutes = show
            intervalMinutes = every
            pushTickerState(toast: "Schedule set: \(label)")
        }) {
            Text(label)
                .font(.system(size: 10.5, weight: .bold, design: .monospaced))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 5)
                .background(RoundedRectangle(cornerRadius: 6).fill(isMatch ? Color(hex: "#00FFCC").opacity(0.22) : Color.white.opacity(0.06)))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(isMatch ? Color(hex: "#00FFCC") : Color.white.opacity(0.14), lineWidth: 1))
                .foregroundColor(isMatch ? Color(hex: "#00FFCC") : .white.opacity(0.8))
        }
        .buttonStyle(.plain)
    }

    private func positionButton(_ label: String, value: String) -> some View {
        let active = position == value
        return Button(action: {
            position = value
            pushTickerState(toast: "Position set to \(label)")
        }) {
            Text(label)
                .font(.system(size: 12, weight: .bold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
                .background(RoundedRectangle(cornerRadius: 8).fill(active ? Color(hex: "#F59E0B").opacity(0.24) : Color.white.opacity(0.06)))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(active ? Color(hex: "#F59E0B") : Color.white.opacity(0.14), lineWidth: 1))
                .foregroundColor(active ? Color(hex: "#FDE68A") : .white.opacity(0.75))
        }
        .buttonStyle(.plain)
    }

    private func swatchButton(name: String, hex: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Circle()
                .fill(Color(hex: hex))
                .frame(width: 22, height: 22)
                .overlay(Circle().stroke(selected ? Color.white : Color.white.opacity(0.25), lineWidth: selected ? 2.5 : 1))
                .shadow(color: selected ? Color(hex: hex).opacity(0.7) : .clear, radius: 4)
        }
        .buttonStyle(.plain)
        .help(name)
    }

    private func addNewCustomMessage() {
        let clean = newMessageInput.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        customMessages.append(clean)
        newMessageInput = ""
        pushTickerState(toast: "Message pushed live!")
    }

    private func applyTickerDict(_ t: [String: Any]) {
        if let v = t["enabled"] as? Bool { enabled = v }
        if let v = t["currentlyVisible"] as? Bool { currentlyVisible = v }
        if let v = t["phase"] as? String { phase = v }
        if let v = t["nextPhaseAt"] as? Double { nextPhaseAtMs = v }
        if let v = t["showOnVfx"] as? Bool { showOnVfx = v }
        if let v = t["showOnStandalone"] as? Bool { showOnStandalone = v }
        if let v = t["includeWebsitePromo"] as? Bool { includeWebsitePromo = v }
        if let v = t["websitePromoText"] as? String, !v.isEmpty { websitePromoText = v }
        if let v = t["includeSocials"] as? Bool { includeSocials = v }
        if let v = t["includeLiveTrack"] as? Bool { includeLiveTrack = v }
        if let v = t["customMessages"] as? [String] { customMessages = v }
        if let v = t["position"] as? String { position = v }
        if let v = t["scheduleMode"] as? String { scheduleMode = v }
        if let v = t["showMinutes"] as? Double { showMinutes = v }
        else if let v = t["showMinutes"] as? Int { showMinutes = Double(v) }
        if let v = t["intervalMinutes"] as? Double { intervalMinutes = v }
        else if let v = t["intervalMinutes"] as? Int { intervalMinutes = Double(v) }
        if let v = t["textColor"] as? String { textColor = v }
        if let v = t["accentColor"] as? String { accentColor = v }
        if let v = t["barStyle"] as? String { barStyle = v }
        if let v = t["fontFamily"] as? String { fontFamily = v }
        if let v = t["fontSize"] as? Double { fontSize = v }
        else if let v = t["fontSize"] as? Int { fontSize = Double(v) }
        if let v = t["speed"] as? Double { speed = v }
        else if let v = t["speed"] as? Int { speed = Double(v) }
        if let v = t["barOpacity"] as? Double { barOpacity = v }
        if let v = t["autoColorMatch"] as? Bool { autoColorMatch = v }
        if let theme = t["autoTheme"] as? [String: Any], let lbl = theme["sourceLabel"] as? String, !lbl.isEmpty {
            autoThemeLabel = lbl
        }
        if let v = t["outroEnabled"] as? Bool { outroEnabled = v }
        if let v = t["outroLeadMinutes"] as? Double { outroLeadMinutes = v }
        else if let v = t["outroLeadMinutes"] as? Int { outroLeadMinutes = Double(v) }
        if let v = t["outroHeadline"] as? String, !v.isEmpty { outroHeadline = v }
        if let v = t["outroSubtext"] as? String, !v.isEmpty { outroSubtext = v }
        if let v = t["outroVisible"] as? Bool { outroVisible = v }
        if let s = t["socials"] as? [String: Any] {
            if let v = s["instagram"] as? String { igHandle = v }
            if let v = s["facebook"] as? String { fbHandle = v }
            if let v = s["mixcloud"] as? String { mcHandle = v }
            if let v = s["soundcloud"] as? String { scHandle = v }
            if let v = s["website"] as? String { webDomain = v }
        }
        isHydrated = true
    }

    private func fetchTickerState(silent: Bool = false) {
        guard let url = URL(string: "http://localhost:8080/api/ticker") else { return }
        URLSession.shared.dataTask(with: url) { data, _, _ in
            guard let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let t = json["ticker"] as? [String: Any] else { return }
            DispatchQueue.main.async {
                if !silent {
                    applyTickerDict(t)
                } else {
                    // Silent poll only syncs live runtime schedule/visibility without disturbing typing!
                    if let v = t["enabled"] as? Bool { enabled = v }
                    if let v = t["currentlyVisible"] as? Bool { currentlyVisible = v }
                    if let v = t["phase"] as? String { phase = v }
                    if let v = t["nextPhaseAt"] as? Double { nextPhaseAtMs = v }
                    if let v = t["outroVisible"] as? Bool { outroVisible = v }
                    if let theme = t["autoTheme"] as? [String: Any], let lbl = theme["sourceLabel"] as? String, !lbl.isEmpty {
                        autoThemeLabel = lbl
                    }
                }
            }
        }.resume()
    }

    private func pushTickerState(action: String? = nil, toast: String? = nil) {
        guard let url = URL(string: "http://localhost:8080/api/ticker") else { return }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        var payload: [String: Any] = [
            "enabled": enabled,
            "showOnVfx": showOnVfx,
            "showOnStandalone": showOnStandalone,
            "includeWebsitePromo": includeWebsitePromo,
            "websitePromoText": websitePromoText,
            "includeSocials": includeSocials,
            "includeLiveTrack": includeLiveTrack,
            "customMessages": customMessages,
            "position": position,
            "scheduleMode": scheduleMode,
            "showMinutes": showMinutes,
            "intervalMinutes": intervalMinutes,
            "textColor": textColor,
            "accentColor": accentColor,
            "barStyle": barStyle,
            "fontFamily": fontFamily,
            "fontSize": Int(fontSize),
            "speed": Int(speed),
            "barOpacity": barOpacity,
            "autoColorMatch": autoColorMatch,
            "outroEnabled": outroEnabled,
            "outroLeadMinutes": outroLeadMinutes,
            "outroHeadline": outroHeadline,
            "outroSubtext": outroSubtext,
            "socials": [
                "instagram": igHandle,
                "facebook": fbHandle,
                "mixcloud": mcHandle,
                "soundcloud": scHandle,
                "website": webDomain
            ]
        ]
        if let action = action { payload["action"] = action }
        req.httpBody = try? JSONSerialization.data(withJSONObject: payload)
        URLSession.shared.dataTask(with: req) { data, _, err in
            DispatchQueue.main.async {
                if err != nil {
                    statusMsg = "⚠️ Bridge (:8080) offline — start Bridge to sync OBS"
                    return
                }
                if let data = data,
                   let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                   let t = json["ticker"] as? [String: Any] {
                    applyTickerDict(t)
                }
                if let toast = toast {
                    statusMsg = "✅ \(toast)"
                }
            }
        }.resume()
    }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.run()
}
