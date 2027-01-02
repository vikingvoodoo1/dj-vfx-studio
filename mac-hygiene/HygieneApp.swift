import SwiftUI
import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }
}

@main
struct DJVFXMacHygieneApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var engine = HygieneEngine()

    var body: some Scene {
        WindowGroup("DJ VFX Mac Hygiene") {
            HygieneDashboardView(engine: engine)
                .frame(minWidth: 780, idealWidth: 880, minHeight: 620, idealHeight: 740)
                .preferredColorScheme(.dark)
        }
        .windowStyle(.titleBar)
        .commands {
            CommandGroup(replacing: .newItem) {}
        }
    }
}

struct HygieneDashboardView: View {
    @ObservedObject var engine: HygieneEngine
    @State private var showLogDrawer = false
    @State private var showConfirmOptionalAlert = false

    private let bgTop = Color(red: 0.05, green: 0.07, blue: 0.12)
    private let bgBottom = Color(red: 0.07, green: 0.05, blue: 0.15)
    private let cardBg = Color.white.opacity(0.055)
    private let cardBorder = Color.white.opacity(0.10)
    private let accentCyan = Color(red: 0.08, green: 0.86, blue: 0.96)
    private let accentGreen = Color(red: 0.14, green: 0.85, blue: 0.56)

    var body: some View {
        ZStack {
            LinearGradient(colors: [bgTop, bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()

            VStack(spacing: 0) {
                headerBar
                Divider().background(Color.white.opacity(0.10))

                if !engine.systemWarnings.isEmpty {
                    warningsStrip
                }

                if engine.showCompletedBanner {
                    completionBanner
                }

                selectionToolbar
                Divider().background(Color.white.opacity(0.08))

                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 18) {
                        ForEach(HygieneCategory.allCases) { category in
                            categorySection(category)
                        }
                    }
                    .padding(18)
                }

                if showLogDrawer {
                    Divider().background(Color.white.opacity(0.12))
                    logDrawer
                }

                Divider().background(Color.white.opacity(0.12))
                bottomActionBar
            }
        }
        .alert("Confirm Optional DJ Items", isPresented: $showConfirmOptionalAlert) {
            Button("Cancel", role: .cancel) {}
            Button("Start Cleanup", role: .destructive) {
                engine.startCleanup()
            }
        } message: {
            Text(confirmAlertMessage)
        }
    }

    private var confirmAlertMessage: String {
        let optionalNames = engine.selectedTargets
            .filter { $0.category == .optionalDJ }
            .map { item -> String in
                if item.id == "pn-backup" {
                    let actionDesc = engine.platinumNotesAction == .moveToBaldur
                        ? "will be archived to /Volumes/Baldur/PN Backup"
                        : "will be moved to macOS Trash (recoverable)"
                    return "• \(item.title) (\(ByteFormatter.string(from: item.reclaimableBytes))) — \(actionDesc)"
                }
                return "• \(item.title) (\(ByteFormatter.string(from: item.reclaimableBytes)))"
            }
            .joined(separator: "\n")
        return "You selected optional DJ items:\n\n\(optionalNames)\n\nProceed with cleaning \(engine.selectedTargets.count) selected item(s)?"
    }

    // MARK: - Header

    private var headerBar: some View {
        HStack(spacing: 16) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(LinearGradient(colors: [accentCyan.opacity(0.25), accentGreen.opacity(0.25)], startPoint: .topLeading, endPoint: .bottomTrailing))
                        .overlay(
                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                .stroke(accentCyan.opacity(0.55), lineWidth: 1)
                        )
                        .frame(width: 44, height: 44)
                    Image(systemName: "sparkles")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundColor(accentCyan)
                }

                VStack(alignment: .leading, spacing: 2) {
                    Text("DJ VFX Mac Hygiene")
                        .font(.system(size: 18, weight: .bold))
                        .foregroundColor(.white)
                    Text("Pick exactly what to clean, archive, or leave untouched")
                        .font(.system(size: 12))
                        .foregroundColor(.white.opacity(0.65))
                }
            }

            Spacer()

            // Disk Free Meter
            HStack(spacing: 14) {
                statPill(
                    label: "DISK FREE",
                    value: engine.freeDiskGiB.map { String(format: "%.1f GiB", $0) } ?? "—",
                    color: diskStatusColor
                )

                statPill(
                    label: "RECLAIMABLE",
                    value: ByteFormatter.string(from: engine.totalReclaimableBytes),
                    color: engine.totalReclaimableBytes > 0 ? accentCyan : accentGreen
                )
            }

            Button {
                engine.scanStandardTargets(autoSelectSafe: false)
            } label: {
                HStack(spacing: 5) {
                    if engine.isScanning {
                        ProgressView()
                            .controlSize(.small)
                            .scaleEffect(0.75)
                    } else {
                        Image(systemName: "arrow.clockwise")
                    }
                    Text("Rescan")
                        .font(.system(size: 12, weight: .semibold))
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(Color.white.opacity(0.10))
                .cornerRadius(8)
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.white.opacity(0.16), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .disabled(engine.isScanning || engine.isCleaning)
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 14)
    }

    private var diskStatusColor: Color {
        guard let free = engine.freeDiskGiB else { return .white }
        if free < 20 { return Color(red: 1.0, green: 0.32, blue: 0.38) }
        if free < 35 { return Color(red: 1.0, green: 0.72, blue: 0.24) }
        return accentGreen
    }

    private func statPill(label: String, value: String, color: Color) -> some View {
        VStack(alignment: .trailing, spacing: 2) {
            Text(label)
                .font(.system(size: 9, weight: .bold))
                .tracking(0.8)
                .foregroundColor(.white.opacity(0.55))
            Text(value)
                .font(.system(size: 14, weight: .bold, design: .monospaced))
                .foregroundColor(color)
        }
        .padding(.horizontal, 11)
        .padding(.vertical, 6)
        .background(Color.white.opacity(0.05))
        .cornerRadius(8)
        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.white.opacity(0.09), lineWidth: 1))
    }

    // MARK: - Warnings & Completion Banners

    private var warningsStrip: some View {
        HStack(spacing: 8) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundColor(Color(red: 1.0, green: 0.72, blue: 0.24))
            Text(engine.systemWarnings.joined(separator: "  •  "))
                .font(.system(size: 11.5, weight: .medium))
                .foregroundColor(Color(red: 1.0, green: 0.88, blue: 0.65))
                .lineLimit(2)
            Spacer()
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 8)
        .background(Color(red: 1.0, green: 0.65, blue: 0.12).opacity(0.14))
    }

    private var completionBanner: some View {
        HStack(spacing: 10) {
            Image(systemName: "checkmark.seal.fill")
                .foregroundColor(accentGreen)
                .font(.system(size: 15))
            Text("Cleanup finished! Freed \(ByteFormatter.string(from: engine.lastFreedBytes))")
                .font(.system(size: 12.5, weight: .semibold))
                .foregroundColor(.white)
            if let free = engine.freeDiskGiB {
                Text(String(format: "· %.1f GiB free on disk", free))
                    .font(.system(size: 12))
                    .foregroundColor(.white.opacity(0.75))
            }
            Spacer()
            Button("Dismiss") {
                engine.showCompletedBanner = false
            }
            .buttonStyle(.plain)
            .font(.system(size: 11, weight: .semibold))
            .foregroundColor(.white.opacity(0.7))
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 9)
        .background(accentGreen.opacity(0.16))
    }

    // MARK: - Quick Selection Toolbar

    private var selectionToolbar: some View {
        HStack(spacing: 10) {
            toolbarButton(title: "Select Safe Only", icon: "checkmark.shield", tint: accentGreen) {
                engine.selectAllSafe()
            }
            toolbarButton(title: "Select All", icon: "checklist.checked", tint: accentCyan) {
                engine.selectAllScanned()
            }
            toolbarButton(title: "Clear Selection", icon: "square", tint: .white.opacity(0.75)) {
                engine.clearSelection()
            }

            Spacer()

            // Daily 11:00 AM background schedule toggle
            HStack(spacing: 7) {
                Circle()
                    .fill(engine.scheduleActive ? accentGreen : Color.white.opacity(0.28))
                    .frame(width: 7, height: 7)
                Text("Daily 11:00 AM Auto-Job")
                    .font(.system(size: 11.5, weight: .medium))
                    .foregroundColor(.white.opacity(0.8))
                Toggle("", isOn: Binding(
                    get: { engine.scheduleActive },
                    set: { engine.setDailySchedule(enabled: $0) }
                ))
                .toggleStyle(.switch)
                .controlSize(.mini)
                .labelsHidden()
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(Color.white.opacity(0.05))
            .cornerRadius(7)
            .help("Toggle the daily 11:00 AM background node LaunchAgent. Turn OFF if you prefer cleaning manually with this app (and want zero background node prompts).")
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 10)
        .background(Color.black.opacity(0.18))
    }

    private func toolbarButton(title: String, icon: String, tint: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 5) {
                Image(systemName: icon)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(tint)
                Text(title)
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(.white.opacity(0.92))
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(Color.white.opacity(0.07))
            .cornerRadius(7)
            .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.white.opacity(0.12), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .disabled(engine.isCleaning || engine.isScanning)
    }

    // MARK: - Category Sections & Rows

    private func categorySection(_ category: HygieneCategory) -> some View {
        let items = engine.targets.filter { $0.category == category }
        return VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(category.rawValue.uppercased())
                    .font(.system(size: 11, weight: .bold))
                    .tracking(0.9)
                    .foregroundColor(category.badgeColor)
                Text("—  \(category.subtitle)")
                    .font(.system(size: 11))
                    .foregroundColor(.white.opacity(0.5))
                Spacer()
            }
            .padding(.horizontal, 4)

            VStack(spacing: 6) {
                ForEach(items) { item in
                    targetRow(item)
                }
            }
        }
    }

    private func targetRow(_ item: HygieneTarget) -> some View {
        let isSelected = item.isSelected && item.canToggleSelection
        return HStack(spacing: 12) {
            // Checkbox
            Button {
                engine.toggleSelection(for: item.id)
            } label: {
                Image(systemName: isSelected ? "checkmark.square.fill" : "square")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundColor(
                        !item.canToggleSelection
                            ? Color.white.opacity(0.18)
                            : (isSelected ? accentCyan : Color.white.opacity(0.45))
                    )
            }
            .buttonStyle(.plain)
            .disabled(!item.canToggleSelection || engine.isCleaning)

            // Icon
            Image(systemName: item.icon)
                .font(.system(size: 15, weight: .medium))
                .foregroundColor(item.hasReclaimableData ? item.category.badgeColor : .white.opacity(0.35))
                .frame(width: 24)

            // Details
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 8) {
                    Text(item.title)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(item.hasReclaimableData || item.requiresOptInScan ? .white : .white.opacity(0.55))

                    if item.id == "pn-backup" {
                        pnActionPicker
                    }
                }

                if let blocked = item.blockedReason {
                    Text(blocked)
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(Color(red: 1.0, green: 0.72, blue: 0.24))
                } else {
                    Text(item.subtitle)
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.55))
                        .lineLimit(1)
                }

                Text(item.displayPath)
                    .font(.system(size: 10, design: .monospaced))
                    .foregroundColor(.white.opacity(0.35))
                    .lineLimit(1)
            }

            Spacer(minLength: 10)

            // Status / Size / Scan Button
            rowTrailingAccessory(item)

            // Reveal in Finder button
            Button {
                engine.revealInFinder(path: item.revealPath)
            } label: {
                Image(systemName: "folder")
                    .font(.system(size: 12))
                    .foregroundColor(.white.opacity(0.55))
                    .padding(6)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(6)
            }
            .buttonStyle(.plain)
            .help("Reveal folder in Finder")
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(isSelected ? accentCyan.opacity(0.09) : cardBg)
        .cornerRadius(10)
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(isSelected ? accentCyan.opacity(0.45) : cardBorder, lineWidth: 1)
        )
        .contentShape(Rectangle())
        .onTapGesture {
            if item.canToggleSelection && !engine.isCleaning {
                engine.toggleSelection(for: item.id)
            }
        }
    }

    private var pnActionPicker: some View {
        HStack(spacing: 4) {
            ForEach(PlatinumNotesAction.allCases) { mode in
                let disabled = (mode == .moveToBaldur && !engine.baldurMounted)
                let active = (engine.platinumNotesAction == mode)
                Button {
                    if !disabled { engine.platinumNotesAction = mode }
                } label: {
                    Text(mode == .moveToBaldur ? (engine.baldurMounted ? "→ Baldur" : "→ Baldur (unmounted)") : "Move to Trash")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundColor(active ? .black : (disabled ? .white.opacity(0.3) : .white.opacity(0.8)))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2.5)
                        .background(active ? Color(red: 1.0, green: 0.72, blue: 0.24) : Color.white.opacity(0.08))
                        .cornerRadius(5)
                }
                .buttonStyle(.plain)
                .disabled(disabled || engine.isCleaning)
            }
        }
    }

    @ViewBuilder
    private func rowTrailingAccessory(_ item: HygieneTarget) -> some View {
        switch item.runState {
        case .scanning:
            HStack(spacing: 6) {
                ProgressView().controlSize(.small).scaleEffect(0.75)
                Text("Scanning")
                    .font(.system(size: 11))
                    .foregroundColor(.white.opacity(0.6))
            }
        case .cleaning:
            HStack(spacing: 6) {
                ProgressView().controlSize(.small).scaleEffect(0.75)
                Text("Cleaning...")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(accentCyan)
            }
        case .done(let freed, let detail):
            VStack(alignment: .trailing, spacing: 1) {
                HStack(spacing: 4) {
                    Image(systemName: "checkmark.circle.fill")
                        .foregroundColor(accentGreen)
                        .font(.system(size: 12))
                    Text("Freed \(ByteFormatter.string(from: freed))")
                        .font(.system(size: 12, weight: .bold, design: .monospaced))
                        .foregroundColor(accentGreen)
                }
                Text(detail)
                    .font(.system(size: 10))
                    .foregroundColor(.white.opacity(0.55))
            }
        case .skipped(let reason):
            Text("Skipped · \(reason)")
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(Color(red: 1.0, green: 0.72, blue: 0.24))
        case .failed(let msg):
            Text(msg)
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(Color(red: 1.0, green: 0.36, blue: 0.42))
        case .idle:
            if item.requiresOptInScan && !item.isScanned {
                Button {
                    engine.scanSingleContainerTarget(id: item.id)
                } label: {
                    Text("Scan Folder")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(.white)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(Color(red: 0.55, green: 0.52, blue: 0.98).opacity(0.35))
                        .cornerRadius(6)
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(red: 0.55, green: 0.52, blue: 0.98).opacity(0.65), lineWidth: 1))
                }
                .buttonStyle(.plain)
                .disabled(engine.isCleaning)
            } else if item.reclaimableBytes > 0 {
                VStack(alignment: .trailing, spacing: 1) {
                    Text(ByteFormatter.string(from: item.reclaimableBytes))
                        .font(.system(size: 13, weight: .bold, design: .monospaced))
                        .foregroundColor(item.category == .optionalDJ ? Color(red: 1.0, green: 0.72, blue: 0.24) : accentCyan)
                    Text("\(item.itemCount) item\(item.itemCount == 1 ? "" : "s")")
                        .font(.system(size: 10))
                        .foregroundColor(.white.opacity(0.5))
                }
            } else {
                Text("Clean")
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(accentGreen.opacity(0.85))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(accentGreen.opacity(0.12))
                    .cornerRadius(6)
            }
        }
    }

    // MARK: - Activity Log Drawer

    private var logDrawer: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("ACTIVITY LOG")
                    .font(.system(size: 10, weight: .bold))
                    .tracking(0.8)
                    .foregroundColor(.white.opacity(0.6))
                Spacer()
                Button("Open Log File") {
                    engine.openLogFile()
                }
                .buttonStyle(.plain)
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(accentCyan)
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)

            ScrollView {
                LazyVStack(alignment: .leading, spacing: 4) {
                    ForEach(engine.logs.reversed()) { entry in
                        HStack(alignment: .top, spacing: 6) {
                            Image(systemName: entry.level.icon)
                                .font(.system(size: 10))
                                .foregroundColor(entry.level.color)
                                .padding(.top, 2)
                            Text(Self.timeFormatter.string(from: entry.timestamp))
                                .font(.system(size: 10, design: .monospaced))
                                .foregroundColor(.white.opacity(0.4))
                            Text(entry.message)
                                .font(.system(size: 11))
                                .foregroundColor(.white.opacity(0.85))
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 10)
            }
            .frame(height: 120)
        }
        .background(Color.black.opacity(0.32))
    }

    private static let timeFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "HH:mm:ss"
        return f
    }()

    // MARK: - Bottom Action Bar

    private var bottomActionBar: some View {
        VStack(spacing: 8) {
            if engine.isCleaning {
                ProgressView(value: engine.cleanProgress)
                    .tint(accentCyan)
                    .padding(.horizontal, 18)
            }

            HStack(spacing: 12) {
                Button {
                    withAnimation(.easeInOut(duration: 0.18)) {
                        showLogDrawer.toggle()
                    }
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: showLogDrawer ? "chevron.down" : "terminal")
                            .font(.system(size: 11, weight: .semibold))
                        Text(showLogDrawer ? "Hide Log" : "Activity Log (\(engine.logs.count))")
                            .font(.system(size: 11.5, weight: .medium))
                    }
                    .foregroundColor(.white.opacity(0.75))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(7)
                }
                .buttonStyle(.plain)

                Text(engine.currentActivity)
                    .font(.system(size: 11.5))
                    .foregroundColor(.white.opacity(0.6))
                    .lineLimit(1)

                Spacer()

                if engine.isCleaning {
                    Button {
                        engine.cancelCleanup()
                    } label: {
                        Text("Cancel")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(.white)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 9)
                            .background(Color.red.opacity(0.75))
                            .cornerRadius(9)
                    }
                    .buttonStyle(.plain)
                } else {
                    VStack(alignment: .trailing, spacing: 1) {
                        Text("\(engine.selectedTargets.count) item\(engine.selectedTargets.count == 1 ? "" : "s") selected")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundColor(.white.opacity(0.85))
                        Text("Will free \(ByteFormatter.string(from: engine.selectedReclaimableBytes))")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .foregroundColor(engine.selectedReclaimableBytes > 0 ? accentCyan : .white.opacity(0.45))
                    }

                    Button {
                        if engine.hasSelectedOptionalDJItems {
                            showConfirmOptionalAlert = true
                        } else {
                            engine.startCleanup()
                        }
                    } label: {
                        HStack(spacing: 7) {
                            Image(systemName: "play.fill")
                                .font(.system(size: 11, weight: .bold))
                            Text("Start Cleanup")
                                .font(.system(size: 13.5, weight: .bold))
                        }
                        .foregroundColor(engine.selectedTargets.isEmpty ? .white.opacity(0.45) : .black)
                        .padding(.horizontal, 20)
                        .padding(.vertical, 10)
                        .background(
                            engine.selectedTargets.isEmpty
                                ? AnyShapeStyle(Color.white.opacity(0.10))
                                : AnyShapeStyle(LinearGradient(colors: [accentCyan, accentGreen], startPoint: .leading, endPoint: .trailing))
                        )
                        .cornerRadius(9)
                    }
                    .buttonStyle(.plain)
                    .disabled(engine.selectedTargets.isEmpty || engine.isScanning)
                }
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 12)
        }
        .background(Color.black.opacity(0.28))
    }
}
