import Foundation
import AppKit

@MainActor
final class HygieneEngine: ObservableObject {
    @Published var targets: [HygieneTarget] = DefaultHygieneTargets.makeInitialTargets()
    @Published var isScanning: Bool = false
    @Published var isCleaning: Bool = false
    @Published var cleanProgress: Double = 0
    @Published var currentActivity: String = "Ready"
    @Published var freeDiskGiB: Double? = nil
    @Published var totalDiskGiB: Double? = nil
    @Published var baldurMounted: Bool = false
    @Published var platinumNotesAction: PlatinumNotesAction = .moveToTrash
    @Published var scheduleActive: Bool = false
    @Published var systemWarnings: [String] = []
    @Published var logs: [HygieneLogEntry] = []
    @Published var lastFreedBytes: Int64 = 0
    @Published var showCompletedBanner: Bool = false

    private var cancelRequested = false

    private let homeDir = FileManager.default.homeDirectoryForCurrentUser.path
    private let tmpDir = NSTemporaryDirectory()
    private let launchAgentLabel = "com.djvfx.mac-hygiene"
    private var launchAgentPath: String { "\(homeDir)/Library/LaunchAgents/\(launchAgentLabel).plist" }
    private var logFilePath: String { "\(homeDir)/Library/Logs/dj-vfx-mac-hygiene.log" }
    private let baldurVolumePath = "/Volumes/Baldur"
    private let baldurPNBackupDir = "/Volumes/Baldur/PN Backup"

    var totalReclaimableBytes: Int64 {
        // Avoid double-counting Sleeve stale + Sleeve all
        let sleeveAllBytes = targets.first(where: { $0.id == "sleeve-all" })?.reclaimableBytes ?? 0
        return targets.reduce(Int64(0)) { acc, item in
            if item.id == "sleeve-stale" && sleeveAllBytes > 0 { return acc }
            return acc + (item.blockedReason == nil ? item.reclaimableBytes : 0)
        }
    }

    var selectedTargets: [HygieneTarget] {
        targets.filter { $0.isSelected && $0.canToggleSelection }
    }

    var selectedReclaimableBytes: Int64 {
        let selectedIds = Set(selectedTargets.map(\.id))
        return selectedTargets.reduce(Int64(0)) { acc, item in
            if item.id == "sleeve-stale" && selectedIds.contains("sleeve-all") { return acc }
            return acc + item.reclaimableBytes
        }
    }

    var hasSelectedOptionalDJItems: Bool {
        selectedTargets.contains { $0.category == .optionalDJ }
    }

    init() {
        refreshSystemStatus()
        scanStandardTargets(autoSelectSafe: true)
    }

    func refreshSystemStatus() {
        let disk = Self.readDiskSpace()
        freeDiskGiB = disk.freeGiB
        totalDiskGiB = disk.totalGiB
        baldurMounted = FileManager.default.fileExists(atPath: baldurVolumePath)
        if !baldurMounted && platinumNotesAction == .moveToBaldur {
            platinumNotesAction = .moveToTrash
        }
        scheduleActive = FileManager.default.fileExists(atPath: launchAgentPath)
    }

    // MARK: - Selection Helpers

    func toggleSelection(for id: String) {
        guard !isCleaning, let idx = targets.firstIndex(where: { $0.id == id }) else { return }
        guard targets[idx].canToggleSelection else { return }
        targets[idx].isSelected.toggle()
        // Keep sleeve-stale and sleeve-all mutually clean
        if id == "sleeve-all" && targets[idx].isSelected {
            if let sIdx = targets.firstIndex(where: { $0.id == "sleeve-stale" }) {
                targets[sIdx].isSelected = false
            }
        } else if id == "sleeve-stale" && targets[idx].isSelected {
            if let aIdx = targets.firstIndex(where: { $0.id == "sleeve-all" }) {
                targets[aIdx].isSelected = false
            }
        }
    }

    func selectAllSafe() {
        guard !isCleaning else { return }
        for i in targets.indices {
            if targets[i].category == .safeCache && targets[i].canToggleSelection {
                targets[i].isSelected = true
            } else {
                targets[i].isSelected = false
            }
        }
    }

    func selectAllScanned() {
        guard !isCleaning else { return }
        let sleeveAllCleanable = targets.first(where: { $0.id == "sleeve-all" })?.canToggleSelection ?? false
        for i in targets.indices {
            if targets[i].id == "sleeve-stale" && sleeveAllCleanable {
                targets[i].isSelected = false
            } else {
                targets[i].isSelected = targets[i].canToggleSelection
            }
        }
    }

    func clearSelection() {
        guard !isCleaning else { return }
        for i in targets.indices {
            targets[i].isSelected = false
        }
    }

    // MARK: - Scanning

    func scanStandardTargets(autoSelectSafe: Bool = false) {
        guard !isScanning && !isCleaning else { return }
        isScanning = true
        showCompletedBanner = false
        currentActivity = "Scanning caches & disk usage..."
        appendLog(.info, "Starting disk & cache scan (skipping sandboxed app containers until requested).")

        let idsToScan = targets.filter { !$0.requiresOptInScan || $0.isScanned }.map(\.id)
        for i in targets.indices where idsToScan.contains(targets[i].id) {
            targets[i].runState = .scanning
        }

        let home = homeDir
        let tmp = tmpDir
        Task.detached(priority: .userInitiated) {
            var scanned: [String: ScanOutcome] = [:]
            for id in idsToScan {
                scanned[id] = Self.scanTarget(id: id, home: home, tmp: tmp)
            }
            let finalScanned = scanned
            let warnings = Self.collectSystemWarnings(diskFreeGiB: Self.readDiskSpace().freeGiB)

            await MainActor.run {
                self.refreshSystemStatus()
                self.systemWarnings = warnings
                for i in self.targets.indices {
                    let id = self.targets[i].id
                    if let res = finalScanned[id] {
                        self.targets[i].isScanned = true
                        self.targets[i].reclaimableBytes = res.bytes
                        self.targets[i].itemCount = res.count
                        self.targets[i].blockedReason = res.blockedReason
                        self.targets[i].runState = .idle
                        if autoSelectSafe {
                            self.targets[i].isSelected = (self.targets[i].category == .safeCache && res.bytes > 0 && res.blockedReason == nil)
                        } else if !self.targets[i].canToggleSelection {
                            self.targets[i].isSelected = false
                        }
                    }
                }
                self.isScanning = false
                self.currentActivity = "Scan complete · \(ByteFormatter.string(from: self.totalReclaimableBytes)) reclaimable"
                self.appendLog(.success, "Scan complete: \(ByteFormatter.string(from: self.totalReclaimableBytes)) reclaimable across scanned targets.")
            }
        }
    }

    func scanSingleContainerTarget(id: String) {
        guard !isCleaning, let idx = targets.firstIndex(where: { $0.id == id }) else { return }
        targets[idx].runState = .scanning
        currentActivity = "Scanning \(targets[idx].title)..."
        let home = homeDir
        let tmp = tmpDir

        Task.detached(priority: .userInitiated) {
            let res = Self.scanTarget(id: id, home: home, tmp: tmp)
            await MainActor.run {
                if let i = self.targets.firstIndex(where: { $0.id == id }) {
                    self.targets[i].isScanned = true
                    self.targets[i].reclaimableBytes = res.bytes
                    self.targets[i].itemCount = res.count
                    self.targets[i].blockedReason = res.blockedReason
                    self.targets[i].runState = .idle
                    self.targets[i].isSelected = (res.bytes > 0 && res.blockedReason == nil)
                    let summary = res.blockedReason ?? "\(ByteFormatter.string(from: res.bytes)) (\(res.count) items)"
                    self.appendLog(.info, "Scanned \(self.targets[i].title): \(summary)")
                    self.currentActivity = "Ready"
                }
            }
        }
    }

    // MARK: - Cleanup Execution

    func startCleanup() {
        let toClean = selectedTargets
        guard !isCleaning && !isScanning && !toClean.isEmpty else { return }

        isCleaning = true
        cancelRequested = false
        showCompletedBanner = false
        lastFreedBytes = 0
        cleanProgress = 0
        currentActivity = "Starting cleanup..."
        appendLog(.info, "Cleanup started for \(toClean.count) selected target(s).")

        let pnAction = platinumNotesAction
        let home = homeDir
        let tmp = tmpDir
        let baldurDir = baldurPNBackupDir

        Task.detached(priority: .userInitiated) {
            var totalFreed: Int64 = 0
            let totalCount = Double(toClean.count)
            var processed = 0.0

            for item in toClean {
                let cancelled = await MainActor.run { self.cancelRequested }
                if cancelled {
                    await MainActor.run {
                        self.appendLog(.warning, "Cleanup cancelled by user.")
                    }
                    break
                }

                await MainActor.run {
                    if let idx = self.targets.firstIndex(where: { $0.id == item.id }) {
                        self.targets[idx].runState = .cleaning
                    }
                    self.currentActivity = "Cleaning \(item.title)..."
                }

                let outcome = Self.cleanTarget(
                    id: item.id,
                    home: home,
                    tmp: tmp,
                    pnAction: pnAction,
                    baldurPNDir: baldurDir
                )

                processed += 1
                totalFreed += outcome.freedBytes
                let progressSnapshot = processed / totalCount
                let freedSnapshot = totalFreed

                let postScan = Self.scanTarget(id: item.id, home: home, tmp: tmp)

                await MainActor.run {
                    self.cleanProgress = progressSnapshot
                    self.lastFreedBytes = freedSnapshot
                    if let idx = self.targets.firstIndex(where: { $0.id == item.id }) {
                        self.targets[idx].reclaimableBytes = postScan.bytes
                        self.targets[idx].itemCount = postScan.count
                        self.targets[idx].blockedReason = postScan.blockedReason
                        self.targets[idx].isSelected = false

                        if let err = outcome.errorMessage {
                            self.targets[idx].runState = .failed(message: err)
                            self.appendLog(.error, "\(item.title): \(err)")
                        } else if let skipped = outcome.skippedReason {
                            self.targets[idx].runState = .skipped(reason: skipped)
                            self.appendLog(.warning, "\(item.title): Skipped (\(skipped))")
                        } else {
                            self.targets[idx].runState = .done(freedBytes: outcome.freedBytes, detail: outcome.detail)
                            self.appendLog(.success, "\(item.title): \(outcome.detail) (\(ByteFormatter.string(from: outcome.freedBytes)))")
                        }
                    }
                }
            }

            // Also refresh sleeve-stale if sleeve-all was cleaned
            let cleanedSleeveAll = toClean.contains(where: { $0.id == "sleeve-all" })
            let refreshedSleeveStale: ScanOutcome? = cleanedSleeveAll
                ? Self.scanTarget(id: "sleeve-stale", home: home, tmp: tmp)
                : nil

            let disk = Self.readDiskSpace()
            let warnings = Self.collectSystemWarnings(diskFreeGiB: disk.freeGiB)
            let finalFreed = totalFreed

            await MainActor.run {
                if let ss = refreshedSleeveStale, let idx = self.targets.firstIndex(where: { $0.id == "sleeve-stale" }) {
                    self.targets[idx].reclaimableBytes = ss.bytes
                    self.targets[idx].itemCount = ss.count
                    self.targets[idx].blockedReason = ss.blockedReason
                }
                self.refreshSystemStatus()
                self.systemWarnings = warnings
                self.isCleaning = false
                self.showCompletedBanner = true
                let freeStr = disk.freeGiB.map { String(format: "%.1f GiB free", $0) } ?? ""
                self.currentActivity = "Done · Reclaimed \(ByteFormatter.string(from: finalFreed)) · \(freeStr)"
                self.appendDiskLog(summary: "GUI Cleanup: Reclaimed \(ByteFormatter.string(from: finalFreed)) | Free: \(freeStr)")
            }
        }
    }

    func cancelCleanup() {
        cancelRequested = true
        currentActivity = "Cancelling after current item..."
    }

    // MARK: - Daily 11:00 AM Schedule Control

    func setDailySchedule(enabled: Bool) {
        let uid = String(getuid())
        let plistPath = launchAgentPath
        if !enabled {
            _ = Self.runProcess("/bin/launchctl", ["bootout", "gui/\(uid)", plistPath])
            try? FileManager.default.removeItem(atPath: plistPath)
            scheduleActive = FileManager.default.fileExists(atPath: plistPath)
            appendLog(.info, "Disabled daily 11:00 AM background node job (no more background macOS popups).")
        } else {
            let scriptPath = "/Users/jarikuhanen/agy/dj-vfx-studio/scripts/mac-hygiene-purge.mjs"
            let nodeBin = FileManager.default.fileExists(atPath: "/opt/homebrew/bin/node")
                ? "/opt/homebrew/bin/node"
                : "/usr/local/bin/node"
            guard FileManager.default.fileExists(atPath: scriptPath),
                  FileManager.default.fileExists(atPath: nodeBin) else {
                appendLog(.error, "Could not locate node or mac-hygiene-purge.mjs to install schedule.")
                return
            }
            _ = Self.runProcess(nodeBin, [scriptPath, "--install-schedule"])
            scheduleActive = FileManager.default.fileExists(atPath: plistPath)
            appendLog(.success, "Enabled daily 11:00 AM background LaunchAgent.")
        }
    }

    func revealInFinder(path: String) {
        var isDir: ObjCBool = false
        if FileManager.default.fileExists(atPath: path, isDirectory: &isDir) {
            NSWorkspace.shared.selectFile(nil, inFileViewerRootedAtPath: isDir.boolValue ? path : URL(fileURLWithPath: path).deletingLastPathComponent().path)
        } else {
            let parent = URL(fileURLWithPath: path).deletingLastPathComponent().path
            if FileManager.default.fileExists(atPath: parent) {
                NSWorkspace.shared.selectFile(nil, inFileViewerRootedAtPath: parent)
            }
        }
    }

    func openLogFile() {
        if FileManager.default.fileExists(atPath: logFilePath) {
            NSWorkspace.shared.open(URL(fileURLWithPath: logFilePath))
        }
    }

    // MARK: - Logging

    func appendLog(_ level: HygieneLogEntry.Level, _ message: String) {
        logs.append(HygieneLogEntry(timestamp: Date(), level: level, message: message))
        if logs.count > 200 {
            logs.removeFirst(logs.count - 200)
        }
    }

    private func appendDiskLog(summary: String) {
        let fm = FileManager.default
        let logURL = URL(fileURLWithPath: logFilePath)
        try? fm.createDirectory(at: logURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        let iso = ISO8601DateFormatter().string(from: Date())
        let line = "[\(iso)] \(summary)\n"
        if let data = line.data(using: .utf8) {
            if fm.fileExists(atPath: logFilePath), let handle = try? FileHandle(forWritingTo: logURL) {
                _ = try? handle.seekToEnd()
                try? handle.write(contentsOf: data)
                try? handle.close()
            } else {
                try? data.write(to: logURL)
            }
        }
    }

    // MARK: - Static Filesystem Workers (off main thread)

    struct ScanOutcome {
        let bytes: Int64
        let count: Int
        let blockedReason: String?
    }

    struct CleanOutcome {
        let freedBytes: Int64
        let detail: String
        let skippedReason: String?
        let errorMessage: String?
    }

    nonisolated static func runProcess(_ launchPath: String, _ arguments: [String]) -> String {
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: launchPath)
        proc.arguments = arguments
        let outPipe = Pipe()
        proc.standardOutput = outPipe
        proc.standardError = FileHandle.nullDevice
        do {
            try proc.run()
            let data = outPipe.fileHandleForReading.readDataToEndOfFile()
            proc.waitUntilExit()
            return String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        } catch {
            return ""
        }
    }

    nonisolated static func isProcessRunning(_ exactName: String) -> Bool {
        !runProcess("/usr/bin/pgrep", ["-x", exactName]).isEmpty
    }

    nonisolated static func dirBytes(_ path: String) -> Int64 {
        guard FileManager.default.fileExists(atPath: path) else { return 0 }
        let out = runProcess("/usr/bin/du", ["-sk", path])
        guard let first = out.split(whereSeparator: \.isWhitespace).first,
              let kb = Int64(first) else { return 0 }
        return kb * 1024
    }

    nonisolated static func readDiskSpace() -> (freeGiB: Double?, totalGiB: Double?) {
        let url = URL(fileURLWithPath: FileManager.default.fileExists(atPath: "/System/Volumes/Data") ? "/System/Volumes/Data" : "/")
        if let vals = try? url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey, .volumeTotalCapacityKey]) {
            let free = vals.volumeAvailableCapacityForImportantUsage.map { Double($0) / 1_073_741_824.0 }
            let total = vals.volumeTotalCapacity.map { Double($0) / 1_073_741_824.0 }
            if free != nil { return (free, total) }
        }
        let out = runProcess("/bin/df", ["-k", url.path])
        let lines = out.split(separator: "\n")
        if let last = lines.last {
            let cols = last.split(whereSeparator: \.isWhitespace)
            if cols.count >= 4, let totalKb = Double(cols[1]), let availKb = Double(cols[3]) {
                return (availKb / 1_048_576.0, totalKb / 1_048_576.0)
            }
        }
        return (nil, nil)
    }

    nonisolated static func collectSystemWarnings(diskFreeGiB: Double?) -> [String] {
        var list: [String] = []
        if let free = diskFreeGiB {
            if free < 20 {
                list.append(String(format: "CRITICAL: Only %.1f GiB free (< 20 GiB)", free))
            } else if free < 35 {
                list.append(String(format: "Low disk space: %.1f GiB free (< 35 GiB)", free))
            }
        }
        if FileManager.default.fileExists(atPath: "/Applications/Xcode.app") {
            list.append("Xcode.app present in /Applications (watch for Simulator regrowth)")
        }
        let psOut = runProcess("/bin/ps", ["-axo", "pcpu,comm"])
        for line in psOut.split(separator: "\n") {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            let parts = trimmed.split(maxSplits: 1, whereSeparator: \.isWhitespace)
            if parts.count == 2, let cpu = Double(parts[0]), cpu >= 80 {
                let comm = String(parts[1])
                if comm.localizedCaseInsensitiveContains("CleanMyMac5.HealthMonitor") ||
                   comm.localizedCaseInsensitiveContains("CoreSimulatorService") {
                    let name = URL(fileURLWithPath: comm).lastPathComponent
                    list.append(String(format: "High CPU background process: %@ (%.0f%%)", name, cpu))
                }
            }
        }
        return list
    }

    nonisolated static func activeChromeClones() -> Set<String> {
        let out = runProcess("/usr/sbin/lsof", ["-c", "Google Chrome"])
        var set = Set<String>()
        guard let regex = try? NSRegularExpression(pattern: "code_sign_clone\\.[A-Za-z0-9]+") else { return set }
        for line in out.split(separator: "\n") {
            let str = String(line)
            let range = NSRange(str.startIndex..., in: str)
            for match in regex.matches(in: str, range: range) {
                if let r = Range(match.range, in: str) {
                    set.insert(String(str[r]))
                }
            }
        }
        return set
    }

    nonisolated static func matchingEntries(in dir: String, minAgeSeconds: TimeInterval = 0, filter: (String) -> Bool = { _ in true }) -> [(path: String, bytes: Int64)] {
        let fm = FileManager.default
        guard fm.fileExists(atPath: dir), let entries = try? fm.contentsOfDirectory(atPath: dir) else { return [] }
        let now = Date()
        var found: [(String, Int64)] = []
        for name in entries where name != ".DS_Store" && filter(name) {
            let full = (dir as NSString).appendingPathComponent(name)
            guard let attrs = try? fm.attributesOfItem(atPath: full) else { continue }
            if minAgeSeconds > 0, let mdate = attrs[.modificationDate] as? Date {
                if now.timeIntervalSince(mdate) < minAgeSeconds { continue }
            }
            let type = attrs[.type] as? FileAttributeType
            let sz: Int64 = (type == .typeDirectory) ? dirBytes(full) : ((attrs[.size] as? NSNumber)?.int64Value ?? 0)
            found.append((full, sz))
        }
        return found
    }

    nonisolated static func scanTarget(id: String, home: String, tmp: String) -> ScanOutcome {
        let fm = FileManager.default
        switch id {
        case "djvfx-temp":
            let items = matchingEntries(in: tmp, minAgeSeconds: 30 * 60) {
                $0.hasPrefix("djvfx-bench-") || $0.hasPrefix("djdiag-")
            }
            return ScanOutcome(bytes: items.reduce(0) { $0 + $1.bytes }, count: items.count, blockedReason: nil)

        case "chrome-clones":
            let cloneRoot = URL(fileURLWithPath: tmp).deletingLastPathComponent().appendingPathComponent("X/com.google.Chrome.code_sign_clone").path
            let active = activeChromeClones()
            let items = matchingEntries(in: cloneRoot, minAgeSeconds: 60 * 60) {
                $0.hasPrefix("code_sign_clone.") && !active.contains($0)
            }
            return ScanOutcome(bytes: items.reduce(0) { $0 + $1.bytes }, count: items.count, blockedReason: nil)

        case "audacity-crash":
            let dir = "\(home)/Library/Application Support/audacity/SessionData"
            let openOut = isProcessRunning("Audacity") ? runProcess("/usr/sbin/lsof", ["-c", "Audacity"]) : ""
            let items = matchingEntries(in: dir, minAgeSeconds: 7 * 24 * 3600) {
                $0.contains(".aup3unsaved") && (openOut.isEmpty || !openOut.contains($0))
            }
            return ScanOutcome(bytes: items.reduce(0) { $0 + $1.bytes }, count: items.count, blockedReason: nil)

        case "sleeve-stale":
            if isProcessRunning("Finishline") {
                return ScanOutcome(bytes: 0, count: 0, blockedReason: "Finishline is currently running — close it to clean")
            }
            let base = "\(home)/Library/Application Support/Sleeve Audio/Disco Prep"
            let a = matchingEntries(in: "\(base)/Audio", minAgeSeconds: 7 * 24 * 3600)
            let b = matchingEntries(in: "\(base)/DJ Edit Cache", minAgeSeconds: 7 * 24 * 3600)
            let all = a + b
            return ScanOutcome(bytes: all.reduce(0) { $0 + $1.bytes }, count: all.count, blockedReason: nil)

        case "sleeve-all":
            if isProcessRunning("Finishline") {
                return ScanOutcome(bytes: 0, count: 0, blockedReason: "Finishline is currently running — close it to clean")
            }
            let base = "\(home)/Library/Application Support/Sleeve Audio/Disco Prep"
            let a = matchingEntries(in: "\(base)/Audio")
            let b = matchingEntries(in: "\(base)/DJ Edit Cache")
            let all = a + b
            return ScanOutcome(bytes: all.reduce(0) { $0 + $1.bytes }, count: all.count, blockedReason: nil)

        case "antigravity-shipit":
            return scanDirectories(["\(home)/Library/Caches/com.google.antigravity.ShipIt"])

        case "codex-caches":
            return scanDirectories(["\(home)/Library/Caches/com.openai.codex", "\(home)/Library/Caches/Codex"])

        case "macos-helpd":
            return scanDirectories(["\(home)/Library/Caches/com.apple.helpd"])

        case "npm-caches":
            return scanDirectories(["\(home)/.npm/_cacache", "\(home)/.npm/_npx"])

        case "xcode-caches":
            return scanDirectories(["\(home)/Library/Developer/Xcode/DerivedData", "\(home)/Library/Developer/CoreSimulator/Caches"])

        case "pn-backup":
            let dir = "\(home)/Music/PN Backup"
            let items = matchingEntries(in: dir)
            return ScanOutcome(bytes: items.reduce(0) { $0 + $1.bytes }, count: items.count, blockedReason: nil)

        case "podcasts-cache":
            if isProcessRunning("Podcasts") {
                return ScanOutcome(bytes: 0, count: 0, blockedReason: "Apple Podcasts is running — close it first")
            }
            let dir = "\(home)/Library/Group Containers/243LU875E5.groups.com.apple.podcasts/Library/Cache"
            if !fm.isReadableFile(atPath: dir) && fm.fileExists(atPath: dir) {
                return ScanOutcome(bytes: 0, count: 0, blockedReason: "macOS denied access — allow in Privacy & Security")
            }
            return scanDirectories([dir])

        case "mixsleuth-cache":
            if isProcessRunning("MixSleuth") {
                return ScanOutcome(bytes: 0, count: 0, blockedReason: "MixSleuth is running — close it first")
            }
            let dir = "\(home)/Library/Containers/fm.mixsleuth.app/Data/Library/Caches/MixSleuth"
            if !fm.isReadableFile(atPath: dir) && fm.fileExists(atPath: dir) {
                return ScanOutcome(bytes: 0, count: 0, blockedReason: "macOS denied access — allow in Privacy & Security")
            }
            return scanDirectories([dir])

        default:
            return ScanOutcome(bytes: 0, count: 0, blockedReason: nil)
        }
    }

    nonisolated static func scanDirectories(_ dirs: [String]) -> ScanOutcome {
        let fm = FileManager.default
        var bytes: Int64 = 0
        var count = 0
        for d in dirs where fm.fileExists(atPath: d) {
            if let entries = try? fm.contentsOfDirectory(atPath: d) {
                let real = entries.filter { $0 != ".DS_Store" }
                if !real.isEmpty {
                    count += real.count
                    bytes += dirBytes(d)
                }
            }
        }
        return ScanOutcome(bytes: bytes, count: count, blockedReason: nil)
    }

    nonisolated static func clearDirectoryContents(_ dirs: [String]) -> CleanOutcome {
        let fm = FileManager.default
        var freed: Int64 = 0
        var removedCount = 0
        var errors = 0
        for dir in dirs where fm.fileExists(atPath: dir) {
            guard let entries = try? fm.contentsOfDirectory(atPath: dir) else { continue }
            for name in entries where name != ".DS_Store" {
                let full = (dir as NSString).appendingPathComponent(name)
                let sz = entrySize(full)
                do {
                    try fm.removeItem(atPath: full)
                    freed += sz
                    removedCount += 1
                } catch {
                    errors += 1
                }
            }
        }
        if removedCount == 0 && errors > 0 {
            return CleanOutcome(freedBytes: 0, detail: "", skippedReason: nil, errorMessage: "Permission denied on \(errors) item(s)")
        }
        return CleanOutcome(freedBytes: freed, detail: "Cleared \(removedCount) item(s)", skippedReason: nil, errorMessage: nil)
    }

    nonisolated static func removeEntries(_ entries: [(path: String, bytes: Int64)]) -> CleanOutcome {
        let fm = FileManager.default
        var freed: Int64 = 0
        var removed = 0
        var failed = 0
        for item in entries {
            do {
                try fm.removeItem(atPath: item.path)
                freed += item.bytes
                removed += 1
            } catch {
                failed += 1
            }
        }
        if removed == 0 && failed > 0 {
            return CleanOutcome(freedBytes: 0, detail: "", skippedReason: nil, errorMessage: "Failed to remove \(failed) item(s)")
        }
        return CleanOutcome(freedBytes: freed, detail: "Removed \(removed) item(s)", skippedReason: nil, errorMessage: nil)
    }

    nonisolated static func entrySize(_ path: String) -> Int64 {
        let fm = FileManager.default
        guard let attrs = try? fm.attributesOfItem(atPath: path) else { return 0 }
        if (attrs[.type] as? FileAttributeType) == .typeDirectory {
            return dirBytes(path)
        }
        return (attrs[.size] as? NSNumber)?.int64Value ?? 0
    }

    nonisolated static func cleanTarget(
        id: String,
        home: String,
        tmp: String,
        pnAction: PlatinumNotesAction,
        baldurPNDir: String
    ) -> CleanOutcome {
        let fm = FileManager.default

        switch id {
        case "djvfx-temp":
            let items = matchingEntries(in: tmp, minAgeSeconds: 30 * 60) {
                $0.hasPrefix("djvfx-bench-") || $0.hasPrefix("djdiag-")
            }
            return removeEntries(items)

        case "chrome-clones":
            let cloneRoot = URL(fileURLWithPath: tmp).deletingLastPathComponent().appendingPathComponent("X/com.google.Chrome.code_sign_clone").path
            let active = activeChromeClones()
            let items = matchingEntries(in: cloneRoot, minAgeSeconds: 60 * 60) {
                $0.hasPrefix("code_sign_clone.") && !active.contains($0)
            }
            return removeEntries(items)

        case "audacity-crash":
            let dir = "\(home)/Library/Application Support/audacity/SessionData"
            let openOut = isProcessRunning("Audacity") ? runProcess("/usr/sbin/lsof", ["-c", "Audacity"]) : ""
            let items = matchingEntries(in: dir, minAgeSeconds: 7 * 24 * 3600) {
                $0.contains(".aup3unsaved") && (openOut.isEmpty || !openOut.contains($0))
            }
            return removeEntries(items)

        case "sleeve-stale":
            if isProcessRunning("Finishline") {
                return CleanOutcome(freedBytes: 0, detail: "", skippedReason: "Finishline is running", errorMessage: nil)
            }
            let base = "\(home)/Library/Application Support/Sleeve Audio/Disco Prep"
            let items = matchingEntries(in: "\(base)/Audio", minAgeSeconds: 7 * 24 * 3600)
                + matchingEntries(in: "\(base)/DJ Edit Cache", minAgeSeconds: 7 * 24 * 3600)
            return removeEntries(items)

        case "sleeve-all":
            if isProcessRunning("Finishline") {
                return CleanOutcome(freedBytes: 0, detail: "", skippedReason: "Finishline is running", errorMessage: nil)
            }
            let base = "\(home)/Library/Application Support/Sleeve Audio/Disco Prep"
            return clearDirectoryContents(["\(base)/Audio", "\(base)/DJ Edit Cache"])

        case "antigravity-shipit":
            return clearDirectoryContents(["\(home)/Library/Caches/com.google.antigravity.ShipIt"])

        case "codex-caches":
            return clearDirectoryContents(["\(home)/Library/Caches/com.openai.codex", "\(home)/Library/Caches/Codex"])

        case "macos-helpd":
            return clearDirectoryContents(["\(home)/Library/Caches/com.apple.helpd"])

        case "npm-caches":
            return clearDirectoryContents(["\(home)/.npm/_cacache", "\(home)/.npm/_npx"])

        case "xcode-caches":
            return clearDirectoryContents(["\(home)/Library/Developer/Xcode/DerivedData", "\(home)/Library/Developer/CoreSimulator/Caches"])

        case "pn-backup":
            let dir = "\(home)/Music/PN Backup"
            let items = matchingEntries(in: dir)
            if items.isEmpty {
                return CleanOutcome(freedBytes: 0, detail: "Already clean", skippedReason: nil, errorMessage: nil)
            }
            if pnAction == .moveToBaldur {
                guard fm.fileExists(atPath: "/Volumes/Baldur") else {
                    return CleanOutcome(freedBytes: 0, detail: "", skippedReason: "Baldur drive not mounted", errorMessage: nil)
                }
                do {
                    try fm.createDirectory(atPath: baldurPNDir, withIntermediateDirectories: true)
                } catch {
                    return CleanOutcome(freedBytes: 0, detail: "", skippedReason: nil, errorMessage: "Cannot create \(baldurPNDir): \(error.localizedDescription)")
                }
                var movedBytes: Int64 = 0
                var movedCount = 0
                var failedCount = 0
                for item in items {
                    let srcURL = URL(fileURLWithPath: item.path)
                    var destURL = URL(fileURLWithPath: baldurPNDir).appendingPathComponent(srcURL.lastPathComponent)
                    if fm.fileExists(atPath: destURL.path) {
                        let stamp = Int(Date().timeIntervalSince1970)
                        let stem = srcURL.deletingPathExtension().lastPathComponent
                        let ext = srcURL.pathExtension
                        let uniqueName = ext.isEmpty ? "\(stem)_\(stamp)" : "\(stem)_\(stamp).\(ext)"
                        destURL = URL(fileURLWithPath: baldurPNDir).appendingPathComponent(uniqueName)
                    }
                    do {
                        try fm.copyItem(at: srcURL, to: destURL)
                        try fm.removeItem(at: srcURL)
                        movedBytes += item.bytes
                        movedCount += 1
                    } catch {
                        failedCount += 1
                    }
                }
                if movedCount == 0 && failedCount > 0 {
                    return CleanOutcome(freedBytes: 0, detail: "", skippedReason: nil, errorMessage: "Failed to archive \(failedCount) file(s) to Baldur")
                }
                return CleanOutcome(freedBytes: movedBytes, detail: "Archived \(movedCount) file(s) to Baldur", skippedReason: nil, errorMessage: nil)
            } else {
                var trashedBytes: Int64 = 0
                var trashedCount = 0
                var failedCount = 0
                for item in items {
                    let url = URL(fileURLWithPath: item.path)
                    do {
                        try fm.trashItem(at: url, resultingItemURL: nil)
                        trashedBytes += item.bytes
                        trashedCount += 1
                    } catch {
                        failedCount += 1
                    }
                }
                if trashedCount == 0 && failedCount > 0 {
                    return CleanOutcome(freedBytes: 0, detail: "", skippedReason: nil, errorMessage: "Could not move \(failedCount) file(s) to Trash")
                }
                return CleanOutcome(freedBytes: trashedBytes, detail: "Moved \(trashedCount) file(s) to Trash", skippedReason: nil, errorMessage: nil)
            }

        case "podcasts-cache":
            if isProcessRunning("Podcasts") {
                return CleanOutcome(freedBytes: 0, detail: "", skippedReason: "Apple Podcasts is running", errorMessage: nil)
            }
            return clearDirectoryContents(["\(home)/Library/Group Containers/243LU875E5.groups.com.apple.podcasts/Library/Cache"])

        case "mixsleuth-cache":
            if isProcessRunning("MixSleuth") {
                return CleanOutcome(freedBytes: 0, detail: "", skippedReason: "MixSleuth is running", errorMessage: nil)
            }
            return clearDirectoryContents(["\(home)/Library/Containers/fm.mixsleuth.app/Data/Library/Caches/MixSleuth"])

        default:
            return CleanOutcome(freedBytes: 0, detail: "Nothing to do", skippedReason: nil, errorMessage: nil)
        }
    }
}
