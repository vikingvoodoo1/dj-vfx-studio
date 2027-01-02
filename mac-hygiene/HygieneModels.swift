import Foundation
import SwiftUI

enum HygieneCategory: String, CaseIterable, Identifiable {
    case safeCache = "Safe Temp & App Caches"
    case optionalDJ = "DJ Backups & Optional Caches"
    case appContainer = "Protected App Containers"

    var id: String { rawValue }

    var subtitle: String {
        switch self {
        case .safeCache:
            return "Auto-regenerating caches & stale temp bloat. Safe to clear anytime."
        case .optionalDJ:
            return "Unchecked by default. Review before clearing or archiving."
        case .appContainer:
            return "Sandboxed app folders. Click Scan to inspect (may trigger one-time macOS permission prompt)."
        }
    }

    var badgeColor: Color {
        switch self {
        case .safeCache: return Color(red: 0.13, green: 0.82, blue: 0.56)
        case .optionalDJ: return Color(red: 1.0, green: 0.65, blue: 0.18)
        case .appContainer: return Color(red: 0.55, green: 0.52, blue: 0.98)
        }
    }
}

enum PlatinumNotesAction: String, CaseIterable, Identifiable {
    case moveToTrash = "Move to Trash"
    case moveToBaldur = "Move to Baldur"

    var id: String { rawValue }
}

enum ItemRunState: Equatable {
    case idle
    case scanning
    case cleaning
    case done(freedBytes: Int64, detail: String)
    case skipped(reason: String)
    case failed(message: String)
}

struct HygieneTarget: Identifiable {
    let id: String
    let title: String
    let subtitle: String
    let displayPath: String
    let revealPath: String
    let icon: String
    let category: HygieneCategory
    let requiresOptInScan: Bool
    let isRecoverableTrash: Bool

    var isSelected: Bool = false
    var isScanned: Bool = false
    var reclaimableBytes: Int64 = 0
    var itemCount: Int = 0
    var blockedReason: String? = nil
    var runState: ItemRunState = .idle

    var hasReclaimableData: Bool {
        reclaimableBytes > 0 && itemCount > 0 && blockedReason == nil
    }

    var canToggleSelection: Bool {
        blockedReason == nil && (!requiresOptInScan || isScanned) && reclaimableBytes > 0
    }
}

struct HygieneLogEntry: Identifiable {
    let id = UUID()
    let timestamp: Date
    let level: Level
    let message: String

    enum Level {
        case info, success, warning, error

        var color: Color {
            switch self {
            case .info: return Color.white.opacity(0.75)
            case .success: return Color(red: 0.20, green: 0.86, blue: 0.55)
            case .warning: return Color(red: 1.0, green: 0.72, blue: 0.24)
            case .error: return Color(red: 1.0, green: 0.36, blue: 0.42)
            }
        }

        var icon: String {
            switch self {
            case .info: return "info.circle.fill"
            case .success: return "checkmark.circle.fill"
            case .warning: return "exclamationmark.triangle.fill"
            case .error: return "xmark.octagon.fill"
            }
        }
    }
}

enum ByteFormatter {
    static func string(from bytes: Int64) -> String {
        if bytes <= 0 { return "0 B" }
        let b = Double(bytes)
        let kb = 1024.0
        let mb = kb * 1024.0
        let gb = mb * 1024.0
        if b >= gb { return String(format: "%.2f GiB", b / gb) }
        if b >= mb { return String(format: "%.1f MiB", b / mb) }
        if b >= kb { return String(format: "%.1f KiB", b / kb) }
        return "\(bytes) B"
    }
}

enum DefaultHygieneTargets {
    static func makeInitialTargets() -> [HygieneTarget] {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        let tmp = NSTemporaryDirectory()
        let cloneRoot = URL(fileURLWithPath: tmp)
            .deletingLastPathComponent()
            .appendingPathComponent("X/com.google.Chrome.code_sign_clone").path

        return [
            // --- Safe Temp & App Caches ---
            HygieneTarget(
                id: "djvfx-temp",
                title: "DJ VFX Temp Profiles",
                subtitle: "Benchmark & diagnostic profiles (djvfx-bench-*, djdiag-*) older than 30 min",
                displayPath: "$TMPDIR/djvfx-bench-*",
                revealPath: tmp,
                icon: "sparkles.rectangle.stack",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "chrome-clones",
                title: "Stale Chrome Code Sign Clones",
                subtitle: "Inactive Google Chrome code_sign_clone folders >1 hour old (skips active tabs)",
                displayPath: "$TMPDIR/../X/com.google.Chrome.code_sign_clone",
                revealPath: cloneRoot,
                icon: "globe",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "audacity-crash",
                title: "Orphaned Audacity Crash Sessions",
                subtitle: "Unopened .aup3unsaved* crash files older than 7 days",
                displayPath: "~/Library/Application Support/audacity/SessionData",
                revealPath: "\(home)/Library/Application Support/audacity/SessionData",
                icon: "waveform.path.ecg",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "sleeve-stale",
                title: "Sleeve Disco Prep Stale WAV Cache (>7d)",
                subtitle: "Decoded WAV cache files older than 7 days (skipped if Finishline is open)",
                displayPath: "~/Library/Application Support/Sleeve Audio/Disco Prep",
                revealPath: "\(home)/Library/Application Support/Sleeve Audio/Disco Prep",
                icon: "opticaldisc",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "antigravity-shipit",
                title: "Antigravity ShipIt Updater Cache",
                subtitle: "Downloaded app update archives (auto-regenerates)",
                displayPath: "~/Library/Caches/com.google.antigravity.ShipIt",
                revealPath: "\(home)/Library/Caches/com.google.antigravity.ShipIt",
                icon: "arrow.down.circle",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "codex-caches",
                title: "Codex App & CLI Caches",
                subtitle: "Auto-regenerating caches for Codex app & CLI",
                displayPath: "~/Library/Caches/{com.openai.codex, Codex}",
                revealPath: "\(home)/Library/Caches",
                icon: "terminal",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "macos-helpd",
                title: "macOS Help Viewer Cache",
                subtitle: "System Help index cache (auto-rebuilds when needed)",
                displayPath: "~/Library/Caches/com.apple.helpd",
                revealPath: "\(home)/Library/Caches/com.apple.helpd",
                icon: "questionmark.circle",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "npm-caches",
                title: "npm Package & npx Caches",
                subtitle: "Cached npm tarballs & temporary npx tools (~/.npm/_cacache, _npx)",
                displayPath: "~/.npm/{_cacache, _npx}",
                revealPath: "\(home)/.npm",
                icon: "shippingbox",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "xcode-caches",
                title: "Xcode DerivedData & CoreSimulator Caches",
                subtitle: "Build artifacts & simulator caches (auto-rebuilt by Xcode)",
                displayPath: "~/Library/Developer/{Xcode/DerivedData, CoreSimulator/Caches}",
                revealPath: "\(home)/Library/Developer",
                icon: "hammer",
                category: .safeCache,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),

            // --- DJ Backups & Optional Large Targets ---
            HygieneTarget(
                id: "pn-backup",
                title: "Platinum Notes Backups",
                subtitle: "Pre-processed audio backups created by Platinum Notes",
                displayPath: "~/Music/PN Backup",
                revealPath: "\(home)/Music/PN Backup",
                icon: "music.note.list",
                category: .optionalDJ,
                requiresOptInScan: false,
                isRecoverableTrash: true
            ),
            HygieneTarget(
                id: "sleeve-all",
                title: "Sleeve Disco Prep Full Cache (All Ages)",
                subtitle: "All decoded WAV & DJ Edit Cache files including recent (<7d)",
                displayPath: "~/Library/Application Support/Sleeve Audio/Disco Prep/{Audio, DJ Edit Cache}",
                revealPath: "\(home)/Library/Application Support/Sleeve Audio/Disco Prep",
                icon: "disc.fill",
                category: .optionalDJ,
                requiresOptInScan: false,
                isRecoverableTrash: false
            ),

            // --- Protected App Containers (Opt-In Scan) ---
            HygieneTarget(
                id: "podcasts-cache",
                title: "Apple Podcasts Audio Cache",
                subtitle: "Cached podcast episodes only (never touches your Podcasts library DB)",
                displayPath: "~/Library/Group Containers/243LU875E5.groups.com.apple.podcasts/Library/Cache",
                revealPath: "\(home)/Library/Group Containers/243LU875E5.groups.com.apple.podcasts/Library/Cache",
                icon: "antenna.radiowaves.left.and.right",
                category: .appContainer,
                requiresOptInScan: true,
                isRecoverableTrash: false
            ),
            HygieneTarget(
                id: "mixsleuth-cache",
                title: "MixSleuth Feature Cache",
                subtitle: "Audio analysis feature cache (rebuilds on next MixSleuth scan)",
                displayPath: "~/Library/Containers/fm.mixsleuth.app/Data/Library/Caches/MixSleuth",
                revealPath: "\(home)/Library/Containers/fm.mixsleuth.app/Data/Library/Caches/MixSleuth",
                icon: "waveform.and.magnifyingglass",
                category: .appContainer,
                requiresOptInScan: true,
                isRecoverableTrash: false
            )
        ]
    }
}
