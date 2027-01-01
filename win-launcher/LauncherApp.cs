using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace DJVFXLauncher
{
    public class LaunchMode
    {
        public string Id;
        public string ShortTitle;
        public string Title;
        public string Subtitle;
        public string Badge;
        public Color Accent;
        public bool NeedsVite;
        public bool NeedsBridge;
        public bool IsElectron;
        public string UrlQuery;
    }

    public class LauncherConfig
    {
        public string DefaultMode = "studio";
        public bool ShowInMenuBar = true;
        public bool KeepInMenuBarOnClose = true;
        public bool AutoLaunchDefaultOnOpen = false;
        public string PreferredBrowser = "chrome"; // "chrome", "edge", "default"
        public bool LaunchFullscreen = true;
        public string ProjectPath = "";
    }

    public class MainLauncherForm : Form
    {
        private readonly List<LaunchMode> modes = new List<LaunchMode>();
        private LauncherConfig config = new LauncherConfig();
        private string configPath;

        private NotifyIcon trayIcon;
        private ContextMenuStrip trayMenu;
        private System.Windows.Forms.Timer pollTimer;
        private System.Windows.Forms.Timer timeIsTickTimer;
        private System.Windows.Forms.Timer timeIsSyncTimer;

        private double timeIsOffsetSeconds = 0.0;
        private bool timeIsAtomicSynced = false;
        private TimeSpan setTimerAccumulated = TimeSpan.Zero;
        private DateTime? setTimerStartedAt = null;
        private bool isSetTimerRunning = false;

        private Process viteProc;
        private Process bridgeProc;
        private Process electronProc;

        private bool viteOnline = false;
        private bool bridgeOnline = false;

        // UI Controls
        private Button btnToggleTray;
        private Label lblTimeIsDot;
        private Label lblTimeIsClock;
        private Label lblTimeIsMeta;
        private Label lblTimeIsDate;
        private Label lblToNextHour;
        private Label lblSetTimer;
        private Button btnSetTimerToggle;
        private Button btnPrimaryLaunch;
        private Label lblDefaultHeroSub;
        private Button btnBrowserChrome;
        private Button btnBrowserEdge;
        private Button btnBrowserDefault;
        private CheckBox chkFullscreen;
        private CheckBox chkAutoLaunch;
        private Button btnToggleAdvanced;
        private Panel advancedModesPanel;
        private bool showAdvancedModes = false;
        private Label lblStatusVite;
        private Label lblStatusBridge;
        private Label lblStatusBanner;
        private TextBox txtLogs;
        private CheckBox chkKeepInTray;
        private readonly Dictionary<string, Button> defaultButtons = new Dictionary<string, Button>();
        private readonly Dictionary<string, Panel> modeCards = new Dictionary<string, Panel>();

        public MainLauncherForm(string[] args)
        {
            configPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".dj-vfx-launcher.json");
            InitModes();
            LoadConfig();
            DetectProjectPath();

            BuildUI();
            InitTray();
            RefreshUIState();

            pollTimer = new System.Windows.Forms.Timer { Interval = 1500 };
            pollTimer.Tick += (s, e) => CheckPorts();
            pollTimer.Start();
            CheckPorts();

            // Time.is Atomic Clock ticker (250ms) & periodic SNTP re-sync (10 min)
            UpdateTimeIsBanner();
            SyncTimeIsAtomicClock();
            timeIsTickTimer = new System.Windows.Forms.Timer { Interval = 250 };
            timeIsTickTimer.Tick += (s, e) => UpdateTimeIsBanner();
            timeIsTickTimer.Start();

            timeIsSyncTimer = new System.Windows.Forms.Timer { Interval = 600000 };
            timeIsSyncTimer.Tick += (s, e) => SyncTimeIsAtomicClock();
            timeIsSyncTimer.Start();

            // Handle CLI args or auto-launch
            foreach (string arg in args)
            {
                if (arg.StartsWith("--mode="))
                {
                    string modeId = arg.Substring("--mode=".Length).Trim();
                    LaunchModeById(modeId);
                    return;
                }
            }
            if (config.AutoLaunchDefaultOnOpen)
            {
                LaunchModeById(config.DefaultMode);
            }
        }

        private void InitModes()
        {
            modes.Add(new LaunchMode {
                Id = "studio", ShortTitle = "1. Full Studio Mode", Title = "Full Studio Mode",
                Subtitle = "Starts Vite 3D WebGL (:5173) + Hardware Bridge (:8080) & opens Main Studio UI",
                Badge = "FULL STUDIO RIG", Accent = Color.FromArgb(0, 242, 254),
                NeedsVite = true, NeedsBridge = true, IsElectron = false, UrlQuery = ""
            });
            modes.Add(new LaunchMode {
                Id = "stage", ShortTitle = "2. Clean Stage / Projector Mode", Title = "Clean Stage Mode",
                Subtitle = "Zero-HUD, cursor-hidden 3D visual feed (?mode=stage&clean=true) for external projectors",
                Badge = "CLEAN STAGE OUTPUT", Accent = Color.FromArgb(168, 85, 247),
                NeedsVite = true, NeedsBridge = true, IsElectron = false, UrlQuery = "?mode=stage&clean=true"
            });
            modes.Add(new LaunchMode {
                Id = "dual-rig", ShortTitle = "3. Detached Controller + Stage Rig", Title = "Dual-Window Rig",
                Subtitle = "Opens both Master Control Console (?mode=controller) & Clean Stage Output",
                Badge = "DUAL-WINDOW LIVE RIG", Accent = Color.FromArgb(255, 0, 127),
                NeedsVite = true, NeedsBridge = true, IsElectron = false, UrlQuery = "?mode=controller"
            });
            modes.Add(new LaunchMode {
                Id = "obs", ShortTitle = "4a. OBS Stream Mode (?mode=obs)", Title = "OBS Stream Mode",
                Subtitle = "Zero-FOUC broadcast stream output (?mode=obs) + copies Browser Source URL to clipboard",
                Badge = "BROADCAST STREAM", Accent = Color.FromArgb(34, 197, 94),
                NeedsVite = true, NeedsBridge = true, IsElectron = false, UrlQuery = "?mode=obs"
            });
            modes.Add(new LaunchMode {
                Id = "obs-overlay", ShortTitle = "4b. OBS Transparent Overlay (?overlay=true)", Title = "OBS Alpha Overlay",
                Subtitle = "Transparent alpha-channel background (?mode=obs&overlay=true) for camera compositing",
                Badge = "ALPHA OVERLAY", Accent = Color.FromArgb(16, 185, 129),
                NeedsVite = true, NeedsBridge = true, IsElectron = false, UrlQuery = "?mode=obs&overlay=true"
            });
            modes.Add(new LaunchMode {
                Id = "electron", ShortTitle = "5. Native Electron Desktop App", Title = "Electron Desktop App",
                Subtitle = "Launches GPU-accelerated desktop app with background Bridge & 2nd-screen Stage Projector",
                Badge = "NATIVE GPU APP", Accent = Color.FromArgb(59, 130, 246),
                NeedsVite = true, NeedsBridge = true, IsElectron = true, UrlQuery = ""
            });
            modes.Add(new LaunchMode {
                Id = "bridge-only", ShortTitle = "6a. Hardware Bridge Only (:8080)", Title = "Hardware Bridge Only",
                Subtitle = "Headless telemetry server only (StageLinQ, Pioneer Pro DJ Link, Traktor, Hue, OBS, BUTT)",
                Badge = "HEADLESS BRIDGE", Accent = Color.FromArgb(245, 158, 11),
                NeedsVite = false, NeedsBridge = true, IsElectron = false, UrlQuery = null
            });
            modes.Add(new LaunchMode {
                Id = "vite-only", ShortTitle = "6b. Visualizer Only (No Bridge)", Title = "Visualizer Only",
                Subtitle = "Standalone 3D WebGL visualizer without Hardware Bridge (Pure Mic / Line-In mode)",
                Badge = "STANDALONE WEBGL", Accent = Color.FromArgb(234, 179, 8),
                NeedsVite = true, NeedsBridge = false, IsElectron = false, UrlQuery = ""
            });
        }

        private LaunchMode GetMode(string id)
        {
            foreach (var m in modes)
                if (m.Id == id) return m;
            return modes[0];
        }

        private void DetectProjectPath()
        {
            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            if (!string.IsNullOrEmpty(config.ProjectPath) && Directory.Exists(config.ProjectPath))
                return;

            string[] candidates = new string[] {
                exeDir,
                Path.GetFullPath(Path.Combine(exeDir, "..")),
                Environment.CurrentDirectory
            };
            foreach (string c in candidates)
            {
                if (File.Exists(Path.Combine(c, "package.json")) || File.Exists(Path.Combine(c, "DJ VFX Studio.exe")))
                {
                    config.ProjectPath = c;
                    SaveConfig();
                    return;
                }
            }
            config.ProjectPath = exeDir;
        }

        // Minimal regex JSON reader/writer so zero external JSON libraries are needed
        private void LoadConfig()
        {
            try
            {
                if (File.Exists(configPath))
                {
                    string raw = File.ReadAllText(configPath, Encoding.UTF8);
                    var defMatch = Regex.Match(raw, "\"defaultMode\"\\s*:\\s*\"([^\"]+)\"");
                    if (defMatch.Success) config.DefaultMode = defMatch.Groups[1].Value;

                    var trayMatch = Regex.Match(raw, "\"showInMenuBar\"\\s*:\\s*(true|false)");
                    if (trayMatch.Success) config.ShowInMenuBar = trayMatch.Groups[1].Value == "true";

                    var keepMatch = Regex.Match(raw, "\"keepInMenuBarOnClose\"\\s*:\\s*(true|false)");
                    if (keepMatch.Success) config.KeepInMenuBarOnClose = keepMatch.Groups[1].Value == "true";

                    var autoMatch = Regex.Match(raw, "\"autoLaunchDefaultOnOpen\"\\s*:\\s*(true|false)");
                    if (autoMatch.Success) config.AutoLaunchDefaultOnOpen = autoMatch.Groups[1].Value == "true";

                    var browserMatch = Regex.Match(raw, "\"preferredBrowser\"\\s*:\\s*\"([^\"]+)\"");
                    if (browserMatch.Success) config.PreferredBrowser = browserMatch.Groups[1].Value;

                    var fsMatch = Regex.Match(raw, "\"launchFullscreen\"\\s*:\\s*(true|false)");
                    if (fsMatch.Success) config.LaunchFullscreen = fsMatch.Groups[1].Value == "true";
                }
            }
            catch { }
        }

        private void SaveConfig()
        {
            try
            {
                string escapedPath = (config.ProjectPath ?? "").Replace("\\", "\\\\");
                string json = "{\n" +
                    "  \"autoLaunchDefaultOnOpen\": " + (config.AutoLaunchDefaultOnOpen ? "true" : "false") + ",\n" +
                    "  \"defaultMode\": \"" + config.DefaultMode + "\",\n" +
                    "  \"keepInMenuBarOnClose\": " + (config.KeepInMenuBarOnClose ? "true" : "false") + ",\n" +
                    "  \"launchFullscreen\": " + (config.LaunchFullscreen ? "true" : "false") + ",\n" +
                    "  \"preferredBrowser\": \"" + (config.PreferredBrowser ?? "chrome") + "\",\n" +
                    "  \"projectPath\": \"" + escapedPath + "\",\n" +
                    "  \"showInMenuBar\": " + (config.ShowInMenuBar ? "true" : "false") + ",\n" +
                    "  \"updatedAt\": \"" + DateTime.UtcNow.ToString("o") + "\"\n" +
                    "}";
                File.WriteAllText(configPath, json, Encoding.UTF8);
            }
            catch { }
        }

        private Icon CreateNeonTrayIcon()
        {
            // Prefer the embedded multi-resolution Windows studio AppIcon.ico (or disk asset)
            try
            {
                string[] iconCandidates = new string[] {
                    Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "win-launcher", "AppIcon.ico"),
                    Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "assets", "AppIcon.ico")
                };
                foreach (string p in iconCandidates)
                {
                    if (File.Exists(p)) return new Icon(p);
                }
                Icon assoc = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                if (assoc != null) return assoc;
            }
            catch { }

            // High-DPI fallback matching the macOS Studio Vinyl Turntable + 5-Bar Neon EQ icon
            Bitmap bmp = new Bitmap(32, 32);
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                g.Clear(Color.Transparent);
                using (Brush bg = new SolidBrush(Color.FromArgb(12, 16, 30)))
                using (Pen ringCyan = new Pen(Color.FromArgb(0, 232, 255), 2.4f))
                using (Pen ringMag = new Pen(Color.FromArgb(236, 56, 188), 2.4f))
                {
                    g.FillEllipse(bg, 2, 2, 28, 28);
                    g.DrawArc(ringCyan, 3, 3, 26, 26, 90, 180);
                    g.DrawArc(ringMag, 3, 3, 26, 26, 270, 180);
                }
                Color[] cols = new Color[] {
                    Color.FromArgb(0, 236, 255),
                    Color.FromArgb(110, 120, 255),
                    Color.FromArgb(184, 72, 255),
                    Color.FromArgb(255, 42, 144),
                    Color.FromArgb(255, 174, 52)
                };
                int[] heights = new int[] { 7, 13, 18, 13, 7 };
                for (int i = 0; i < 5; i++)
                {
                    int bx = 8 + i * 3 + (i > 0 ? i / 2 : 0);
                    int bh = heights[i];
                    int by = 16 - bh / 2;
                    using (Brush b = new SolidBrush(cols[i]))
                    {
                        g.FillRectangle(b, bx, by, 2, bh);
                    }
                }
            }
            return Icon.FromHandle(bmp.GetHicon());
        }

        private void BuildUI()
        {
            Text = "DJ VFX Studio — Windows Launcher";
            Size = new Size(960, 480);
            MinimumSize = new Size(900, 470);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(7, 9, 18);
            ForeColor = Color.White;
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            Icon = CreateNeonTrayIcon();

            // Header
            Label lblTitle = new Label {
                Text = "⚡ DJ VFX STUDIO",
                Font = new Font("Segoe UI", 15f, FontStyle.Bold),
                ForeColor = Color.White,
                Location = new Point(22, 12),
                AutoSize = true
            };
            Label lblSub = new Label {
                Text = "One-click launch in Chrome or Edge Full Screen • Time.is Atomic Clock",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                ForeColor = Color.FromArgb(160, 174, 192),
                Location = new Point(24, 38),
                AutoSize = true
            };

            btnToggleTray = new Button {
                Size = new Size(250, 34),
                Location = new Point(672, 16),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnToggleTray.Click += (s, e) => SetShowInTray(!config.ShowInMenuBar);

            Controls.Add(lblTitle);
            Controls.Add(lblSub);
            Controls.Add(btnToggleTray);

            // Time.is Atomic Clock Banner (SNTP Synchronized + Handover Countdown + Set Timer)
            Panel timeIsPanel = new Panel {
                Location = new Point(22, 64),
                Size = new Size(900, 48),
                BackColor = Color.FromArgb(10, 26, 36),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };
            timeIsPanel.Paint += (s, pe) => {
                using (Pen borderPen = new Pen(Color.FromArgb(95, 0, 255, 204), 1))
                {
                    pe.Graphics.DrawRectangle(borderPen, 0, 0, timeIsPanel.Width - 1, timeIsPanel.Height - 1);
                }
            };

            lblTimeIsDot = new Label {
                Text = "●",
                Font = new Font("Segoe UI", 11f, FontStyle.Bold),
                ForeColor = Color.FromArgb(0, 255, 204),
                Location = new Point(10, 13),
                AutoSize = true
            };

            lblTimeIsClock = new Label {
                Text = "--:--:-- GMT",
                Font = new Font("Consolas", 14f, FontStyle.Bold),
                ForeColor = Color.White,
                Location = new Point(28, 11),
                Size = new Size(158, 26)
            };

            lblTimeIsMeta = new Label {
                Text = "TIME.IS ATOMIC CLOCK: SYNCING ATOMIC TIME...",
                Font = new Font("Consolas", 8f, FontStyle.Bold),
                ForeColor = Color.FromArgb(0, 255, 204),
                Location = new Point(188, 8),
                Size = new Size(330, 16)
            };

            lblTimeIsDate = new Label {
                Text = "INITIALIZING STAGE CLOCK • UTC+0",
                Font = new Font("Consolas", 8f, FontStyle.Regular),
                ForeColor = Color.FromArgb(148, 163, 184),
                Location = new Point(188, 25),
                Size = new Size(330, 16)
            };

            lblToNextHour = new Label {
                Text = "TO :00 --:--",
                Font = new Font("Consolas", 9f, FontStyle.Bold),
                ForeColor = Color.FromArgb(0, 242, 254),
                BackColor = Color.FromArgb(6, 10, 18),
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(522, 11),
                Size = new Size(106, 26),
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };

            lblSetTimer = new Label {
                Text = "SET 00:00:00",
                Font = new Font("Consolas", 9f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.FromArgb(6, 10, 18),
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(634, 11),
                Size = new Size(98, 26),
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };

            btnSetTimerToggle = new Button {
                Text = "▶",
                Size = new Size(26, 26),
                Location = new Point(734, 11),
                BackColor = Color.FromArgb(24, 34, 52),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnSetTimerToggle.FlatAppearance.BorderColor = Color.FromArgb(60, 75, 100);
            btnSetTimerToggle.Click += (s, e) => ToggleSetTimer();

            Button btnSetTimerReset = new Button {
                Text = "⟲",
                Size = new Size(26, 26),
                Location = new Point(762, 11),
                BackColor = Color.FromArgb(24, 34, 52),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnSetTimerReset.FlatAppearance.BorderColor = Color.FromArgb(60, 75, 100);
            btnSetTimerReset.Click += (s, e) => ResetSetTimer();

            Button btnTimeIsSync = new Button {
                Text = "🔄",
                Size = new Size(28, 26),
                Location = new Point(792, 11),
                BackColor = Color.FromArgb(20, 32, 48),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnTimeIsSync.FlatAppearance.BorderColor = Color.FromArgb(60, 85, 105);
            btnTimeIsSync.Click += (s, e) => SyncTimeIsAtomicClock();

            Button btnOpenTimeIs = new Button {
                Text = "↗ time.is",
                Size = new Size(68, 26),
                Location = new Point(824, 11),
                BackColor = Color.FromArgb(12, 44, 46),
                ForeColor = Color.FromArgb(0, 255, 204),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Consolas", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnOpenTimeIs.FlatAppearance.BorderColor = Color.FromArgb(0, 255, 204);
            btnOpenTimeIs.Click += (s, e) => {
                try { Process.Start(new ProcessStartInfo("https://time.is") { UseShellExecute = true }); } catch { }
            };

            timeIsPanel.Controls.Add(lblTimeIsDot);
            timeIsPanel.Controls.Add(lblTimeIsClock);
            timeIsPanel.Controls.Add(lblTimeIsMeta);
            timeIsPanel.Controls.Add(lblTimeIsDate);
            timeIsPanel.Controls.Add(lblToNextHour);
            timeIsPanel.Controls.Add(lblSetTimer);
            timeIsPanel.Controls.Add(btnSetTimerToggle);
            timeIsPanel.Controls.Add(btnSetTimerReset);
            timeIsPanel.Controls.Add(btnTimeIsSync);
            timeIsPanel.Controls.Add(btnOpenTimeIs);
            Controls.Add(timeIsPanel);

            // Simplified One-Click Primary Launch Panel (Direct Chrome & Edge Full Screen Buttons)
            Panel heroPanel = new Panel {
                Location = new Point(22, 120),
                Size = new Size(900, 174),
                BackColor = Color.FromArgb(18, 24, 44),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            btnPrimaryLaunch = new Button {
                Text = "🌐  START IN CHROME (FULL SCREEN)",
                Size = new Size(428, 56),
                Location = new Point(16, 14),
                BackColor = Color.FromArgb(0, 242, 254),
                ForeColor = Color.FromArgb(5, 8, 18),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 12.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnPrimaryLaunch.FlatAppearance.BorderSize = 0;
            btnPrimaryLaunch.Click += (s, e) => LaunchInBrowser("chrome");

            btnBrowserEdge = new Button {
                Text = "🔷  START IN EDGE (FULL SCREEN)",
                Size = new Size(428, 56),
                Location = new Point(456, 14),
                BackColor = Color.FromArgb(24, 118, 232),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 12.5f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnBrowserEdge.FlatAppearance.BorderSize = 0;
            btnBrowserEdge.Click += (s, e) => LaunchInBrowser("edge");

            chkFullscreen = new CheckBox {
                Text = "⛶ Launch Full Screen",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(0, 255, 204),
                Location = new Point(18, 84),
                AutoSize = true,
                Checked = config.LaunchFullscreen
            };
            chkFullscreen.CheckedChanged += (s, e) => {
                config.LaunchFullscreen = chkFullscreen.Checked;
                SaveConfig();
                RefreshUIState();
            };

            lblDefaultHeroSub = new Label {
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = Color.FromArgb(165, 185, 210),
                Location = new Point(195, 86),
                Size = new Size(510, 18)
            };

            btnBrowserDefault = new Button {
                Text = "🪟 Default Browser",
                Size = new Size(165, 26),
                Location = new Point(719, 80),
                BackColor = Color.FromArgb(24, 30, 50),
                ForeColor = Color.FromArgb(200, 212, 228),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            btnBrowserDefault.FlatAppearance.BorderColor = Color.FromArgb(50, 62, 88);
            btnBrowserDefault.Click += (s, e) => LaunchInBrowser("default");

            // Essential 5-Action Row
            Button btnScanDecks = new Button {
                Text = "🔍 Scan Decks",
                Size = new Size(168, 36),
                Location = new Point(16, 122),
                BackColor = Color.FromArgb(14, 40, 56),
                ForeColor = Color.FromArgb(0, 242, 254),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.0f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnScanDecks.FlatAppearance.BorderColor = Color.FromArgb(0, 242, 254);
            btnScanDecks.Click += (s, e) => TriggerBridgeDeckScan();

            Button btnCopyObs = new Button {
                Text = "📡 Copy OBS",
                Size = new Size(168, 36),
                Location = new Point(195, 122),
                BackColor = Color.FromArgb(38, 22, 58),
                ForeColor = Color.FromArgb(192, 132, 252),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.0f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnCopyObs.FlatAppearance.BorderColor = Color.FromArgb(168, 85, 247);
            btnCopyObs.Click += (s, e) => CopyObsUrlAndPrepare();

            Button btnPadDeck = new Button {
                Text = "📱 Touch Pad Deck",
                Size = new Size(168, 36),
                Location = new Point(374, 122),
                BackColor = Color.FromArgb(48, 16, 44),
                ForeColor = Color.FromArgb(255, 102, 204),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.0f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnPadDeck.FlatAppearance.BorderColor = Color.FromArgb(255, 0, 170);
            btnPadDeck.Click += (s, e) => {
                EnsureBridgeStarted();
                OpenUrlInPreferredBrowser("http://localhost:8080/pad", false);
            };

            Button btnFlightDeck = new Button {
                Text = "🌐 Flight Deck",
                Size = new Size(168, 36),
                Location = new Point(553, 122),
                BackColor = Color.FromArgb(16, 36, 46),
                ForeColor = Color.FromArgb(0, 255, 204),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.0f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnFlightDeck.FlatAppearance.BorderColor = Color.FromArgb(0, 255, 204);
            btnFlightDeck.Click += (s, e) => {
                EnsureViteStarted();
                OpenUrlInPreferredBrowser("http://localhost:5173/flight-deck.html", false);
            };

            Button btnStopAll = new Button {
                Text = "⏹ Stop VFX",
                Size = new Size(168, 36),
                Location = new Point(732, 122),
                BackColor = Color.FromArgb(62, 18, 26),
                ForeColor = Color.FromArgb(252, 165, 165),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.0f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnStopAll.FlatAppearance.BorderColor = Color.FromArgb(239, 68, 68);
            btnStopAll.Click += (s, e) => StopAllServices();

            heroPanel.Controls.Add(btnPrimaryLaunch);
            heroPanel.Controls.Add(btnBrowserEdge);
            heroPanel.Controls.Add(chkFullscreen);
            heroPanel.Controls.Add(lblDefaultHeroSub);
            heroPanel.Controls.Add(btnBrowserDefault);
            heroPanel.Controls.Add(btnScanDecks);
            heroPanel.Controls.Add(btnCopyObs);
            heroPanel.Controls.Add(btnPadDeck);
            heroPanel.Controls.Add(btnFlightDeck);
            heroPanel.Controls.Add(btnStopAll);
            Controls.Add(heroPanel);

            // Compact Status Strip
            Panel statusStrip = new Panel {
                Location = new Point(22, 312),
                Size = new Size(900, 34),
                BackColor = Color.FromArgb(12, 15, 28),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            lblStatusVite = new Label {
                Text = "● Visuals (:5173): STOPPED",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Location = new Point(12, 8),
                AutoSize = true
            };
            lblStatusBridge = new Label {
                Text = "● Decks Bridge (:8080): STOPPED",
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Location = new Point(225, 8),
                AutoSize = true
            };
            lblStatusBanner = new Label {
                Text = "Ready — Click START DJ VFX STUDIO above",
                Font = new Font("Segoe UI", 9f),
                ForeColor = Color.FromArgb(0, 242, 254),
                Location = new Point(455, 8),
                Size = new Size(430, 20)
            };

            statusStrip.Controls.Add(lblStatusVite);
            statusStrip.Controls.Add(lblStatusBridge);
            statusStrip.Controls.Add(lblStatusBanner);
            Controls.Add(statusStrip);

            // Collapsible Advanced Modes Toggle Row
            btnToggleAdvanced = new Button {
                Text = "▸ Advanced & Other Modes (8 Presets, Default Mode & Logs)",
                Location = new Point(22, 354),
                Size = new Size(690, 30),
                TextAlign = ContentAlignment.MiddleLeft,
                BackColor = Color.FromArgb(14, 18, 32),
                ForeColor = Color.FromArgb(200, 212, 228),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };
            btnToggleAdvanced.FlatAppearance.BorderColor = Color.FromArgb(38, 46, 70);
            btnToggleAdvanced.Click += (s, e) => ToggleAdvancedModes();
            Controls.Add(btnToggleAdvanced);

            chkAutoLaunch = new CheckBox {
                Text = "Auto-start on open",
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = Color.FromArgb(180, 192, 210),
                Location = new Point(730, 360),
                AutoSize = true,
                Checked = config.AutoLaunchDefaultOnOpen,
                Anchor = AnchorStyles.Top | AnchorStyles.Right
            };
            chkAutoLaunch.CheckedChanged += (s, e) => {
                config.AutoLaunchDefaultOnOpen = chkAutoLaunch.Checked;
                SaveConfig();
            };
            Controls.Add(chkAutoLaunch);

            // Collapsible Advanced Panel (Hidden by Default for Clean Simple Startup!)
            advancedModesPanel = new Panel {
                Location = new Point(22, 392),
                Size = new Size(900, 496),
                BackColor = Color.Transparent,
                Visible = false,
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            // 2-Column Grid of Mode Cards (8 cards: 4 rows x 2 cols)
            int cardW = 442;
            int cardH = 102;
            int gapX = 16;
            int gapY = 10;

            for (int i = 0; i < modes.Count; i++)
            {
                var mode = modes[i];
                int col = i % 2;
                int row = i / 2;
                int x = col * (cardW + gapX);
                int y = row * (cardH + gapY);

                Panel card = new Panel {
                    Location = new Point(x, y),
                    Size = new Size(cardW, cardH),
                    BackColor = Color.FromArgb(17, 21, 38)
                };

                Label badge = new Label {
                    Text = mode.Badge,
                    Font = new Font("Segoe UI", 7.5f, FontStyle.Bold),
                    ForeColor = mode.Accent,
                    Location = new Point(12, 8),
                    AutoSize = true
                };

                Button btnSetDef = new Button {
                    Size = new Size(118, 22),
                    Location = new Point(cardW - 130, 6),
                    FlatStyle = FlatStyle.Flat,
                    Font = new Font("Segoe UI", 7.5f, FontStyle.Bold),
                    Cursor = Cursors.Hand
                };
                string capturedId = mode.Id;
                btnSetDef.Click += (s, e) => SetDefaultMode(capturedId);
                defaultButtons[mode.Id] = btnSetDef;

                Label title = new Label {
                    Text = mode.ShortTitle,
                    Font = new Font("Segoe UI", 10.5f, FontStyle.Bold),
                    ForeColor = Color.White,
                    Location = new Point(12, 28),
                    AutoSize = true
                };

                Label sub = new Label {
                    Text = mode.Subtitle,
                    Font = new Font("Segoe UI", 8f),
                    ForeColor = Color.FromArgb(165, 178, 198),
                    Location = new Point(12, 48),
                    Size = new Size(cardW - 24, 22)
                };

                Button btnLaunch = new Button {
                    Text = "⚡ Launch " + mode.Title,
                    Size = new Size(cardW - 24, 26),
                    Location = new Point(12, 70),
                    BackColor = Color.FromArgb(30, 38, 66),
                    ForeColor = Color.White,
                    FlatStyle = FlatStyle.Flat,
                    Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                    Cursor = Cursors.Hand
                };
                btnLaunch.FlatAppearance.BorderColor = mode.Accent;
                btnLaunch.Click += (s, e) => LaunchModeById(capturedId);

                card.Controls.Add(badge);
                card.Controls.Add(btnSetDef);
                card.Controls.Add(title);
                card.Controls.Add(sub);
                card.Controls.Add(btnLaunch);

                modeCards[mode.Id] = card;
                advancedModesPanel.Controls.Add(card);
            }

            // Console Log Output inside Advanced Panel
            txtLogs = new TextBox {
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BackColor = Color.FromArgb(5, 7, 14),
                ForeColor = Color.FromArgb(165, 243, 252),
                Font = new Font("Consolas", 8.5f),
                BorderStyle = BorderStyle.FixedSingle,
                Location = new Point(0, 446),
                Size = new Size(900, 46),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };
            advancedModesPanel.Controls.Add(txtLogs);
            Controls.Add(advancedModesPanel);

            chkKeepInTray = new CheckBox {
                Text = "Keep running in Windows System Tray when launcher window is closed",
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = Color.FromArgb(165, 178, 198),
                Location = new Point(22, 404),
                AutoSize = true,
                Checked = config.KeepInMenuBarOnClose,
                Anchor = AnchorStyles.Bottom | AnchorStyles.Left
            };
            chkKeepInTray.CheckedChanged += (s, e) => {
                config.KeepInMenuBarOnClose = chkKeepInTray.Checked;
                SaveConfig();
            };
            Controls.Add(chkKeepInTray);
        }

        private void ToggleAdvancedModes()
        {
            showAdvancedModes = !showAdvancedModes;
            advancedModesPanel.Visible = showAdvancedModes;
            btnToggleAdvanced.Text = showAdvancedModes
                ? "▾ Hide Advanced & Other Modes (8 Presets)"
                : "▸ Advanced & Other Modes (8 Presets, Default Mode & Logs)";
            Size = new Size(Width, showAdvancedModes ? 965 : 480);
        }

        private void LaunchInBrowser(string browser)
        {
            config.PreferredBrowser = browser;
            SaveConfig();
            RefreshUIState();
            LaunchModeById(config.DefaultMode);
        }

        private void CopyObsUrlAndPrepare()
        {
            EnsureBridgeStarted();
            EnsureViteStarted();
            string obsUrl = "http://localhost:5173/?mode=obs";
            try { Clipboard.SetText(obsUrl); } catch { }
            AppendLog("[OBS] Copied OBS Browser Source URL: " + obsUrl);
            lblStatusBanner.Text = "📡 Copied OBS URL & started services!";
        }

        private void TriggerBridgeDeckScan()
        {
            if (!bridgeOnline) EnsureBridgeStarted();
            lblStatusBanner.Text = "🔍 Scanning network for DJ decks...";
            AppendLog("[Scanner] Scanning local network for Denon/Pioneer decks...");
            ThreadPool.QueueUserWorkItem(delegate {
                for (int i = 0; i < 20; i++)
                {
                    if (IsPortOpen(8080)) break;
                    Thread.Sleep(200);
                }
                string msg = "⚠️ Scan failed: bridge offline (:8080)";
                try
                {
                    using (WebClient wc = new WebClient())
                    {
                        string resp = wc.DownloadString("http://127.0.0.1:8080/api/bridge/scan");
                        if (resp.Contains("\"foundHardware\":true") || resp.Contains("\"hardwareConnected\":true"))
                        {
                            msg = "✅ DJ Hardware Detected! Bridge locked onto decks.";
                        }
                        else
                        {
                            msg = "⚠️ No decks responded yet. Check LAN/Wi-Fi connection.";
                        }
                    }
                }
                catch { }
                try
                {
                    if (!IsDisposed && IsHandleCreated)
                    {
                        BeginInvoke((Action)(() => {
                            CheckPorts();
                            lblStatusBanner.Text = msg;
                            AppendLog("[Scanner] " + msg);
                        }));
                    }
                }
                catch { }
            });
        }

        private void InitTray()
        {
            trayMenu = new ContextMenuStrip();
            trayIcon = new NotifyIcon {
                Icon = this.Icon,
                Text = "DJ VFX Studio — Windows Mode Launcher",
                ContextMenuStrip = trayMenu,
                Visible = config.ShowInMenuBar
            };
            trayIcon.DoubleClick += (s, e) => {
                Show();
                WindowState = FormWindowState.Normal;
                Activate();
            };
            RebuildTrayMenu();
        }

        private void RebuildTrayMenu()
        {
            if (trayMenu == null) return;
            trayMenu.Items.Clear();

            var def = GetMode(config.DefaultMode);
            var statusItem = new ToolStripMenuItem(
                string.Format("DJ VFX — Vite: {0} | Bridge: {1}", viteOnline ? "ONLINE" : "OFF", bridgeOnline ? "ONLINE" : "OFF")
            ) { Enabled = false };
            trayMenu.Items.Add(statusItem);
            trayMenu.Items.Add(new ToolStripSeparator());

            var launchDef = new ToolStripMenuItem("🚀 Launch Default (" + def.ShortTitle + ")");
            launchDef.Click += (s, e) => LaunchModeById(config.DefaultMode);
            trayMenu.Items.Add(launchDef);

            var openWin = new ToolStripMenuItem("🪟 Open VFX Launcher Window...");
            openWin.Click += (s, e) => { Show(); WindowState = FormWindowState.Normal; Activate(); };
            trayMenu.Items.Add(openWin);

            var flightDeckItem = new ToolStripMenuItem("🌐 JkMcLaren Web Flight Deck...");
            flightDeckItem.Click += (s, e) => {
                EnsureViteStarted();
                try { Process.Start(new ProcessStartInfo("http://localhost:5173/flight-deck.html") { UseShellExecute = true }); } catch { }
            };
            trayMenu.Items.Add(flightDeckItem);

            var siteStatsItem = new ToolStripMenuItem("📊 Website Visitor Statistics...");
            siteStatsItem.Click += (s, e) => {
                EnsureViteStarted();
                try { Process.Start(new ProcessStartInfo("http://localhost:5173/site-stats.html") { UseShellExecute = true }); } catch { }
            };
            trayMenu.Items.Add(siteStatsItem);

            var padDeckItem = new ToolStripMenuItem("📱 16-Pad Touch Deck (iPad / Web)...");
            padDeckItem.Click += (s, e) => {
                EnsureBridgeStarted();
                try { Process.Start(new ProcessStartInfo("http://localhost:8080/pad") { UseShellExecute = true }); } catch { }
            };
            trayMenu.Items.Add(padDeckItem);

            trayMenu.Items.Add(new ToolStripSeparator());

            var startSub = new ToolStripMenuItem("⚡ Start VFX in Mode");
            foreach (var m in modes)
            {
                string capturedId = m.Id;
                var item = new ToolStripMenuItem(m.ShortTitle + (config.DefaultMode == m.Id ? "  ★ Default" : ""));
                item.Click += (s, e) => LaunchModeById(capturedId);
                startSub.DropDownItems.Add(item);
            }
            trayMenu.Items.Add(startSub);

            var defSub = new ToolStripMenuItem("★ Set Default Startup Mode");
            foreach (var m in modes)
            {
                string capturedId = m.Id;
                var item = new ToolStripMenuItem(m.ShortTitle) { Checked = (config.DefaultMode == m.Id) };
                item.Click += (s, e) => SetDefaultMode(capturedId);
                defSub.DropDownItems.Add(item);
            }
            trayMenu.Items.Add(defSub);

            trayMenu.Items.Add(new ToolStripSeparator());

            var stopItem = new ToolStripMenuItem("⏹ Stop All VFX Services (:5173 & :8080)");
            stopItem.Click += (s, e) => StopAllServices();
            trayMenu.Items.Add(stopItem);

            var removeTray = new ToolStripMenuItem("Remove from Windows System Tray");
            removeTray.Click += (s, e) => SetShowInTray(false);
            trayMenu.Items.Add(removeTray);

            trayMenu.Items.Add(new ToolStripSeparator());

            var quitItem = new ToolStripMenuItem("Quit DJ VFX Launcher");
            quitItem.Click += (s, e) => {
                trayIcon.Visible = false;
                Application.Exit();
            };
            trayMenu.Items.Add(quitItem);
        }

        private void StyleBrowserButton(Button btn, bool selected)
        {
            if (btn == null) return;
            if (selected)
            {
                btn.BackColor = Color.FromArgb(0, 242, 254);
                btn.ForeColor = Color.FromArgb(5, 8, 18);
                btn.FlatAppearance.BorderColor = Color.FromArgb(0, 242, 254);
            }
            else
            {
                btn.BackColor = Color.FromArgb(24, 30, 50);
                btn.ForeColor = Color.FromArgb(200, 212, 228);
                btn.FlatAppearance.BorderColor = Color.FromArgb(50, 62, 88);
            }
        }

        private void RefreshUIState()
        {
            var def = GetMode(config.DefaultMode);
            string fsLabel = config.LaunchFullscreen ? "FULL SCREEN" : "WINDOW";
            if (btnPrimaryLaunch != null) btnPrimaryLaunch.Text = "🌐  START IN CHROME (" + fsLabel + ")";
            if (btnBrowserEdge != null) btnBrowserEdge.Text = "🔷  START IN EDGE (" + fsLabel + ")";
            lblDefaultHeroSub.Text = "Starts Decks Bridge + 3D Visuals • Mode: " + def.Title;

            if (config.ShowInMenuBar)
            {
                btnToggleTray.Text = "● In Windows System Tray (Remove)";
                btnToggleTray.BackColor = Color.FromArgb(20, 65, 40);
                btnToggleTray.ForeColor = Color.FromArgb(134, 239, 172);
            }
            else
            {
                btnToggleTray.Text = "○ Add to Windows System Tray";
                btnToggleTray.BackColor = Color.FromArgb(28, 34, 54);
                btnToggleTray.ForeColor = Color.White;
            }

            foreach (var m in modes)
            {
                bool isDef = (config.DefaultMode == m.Id);
                if (defaultButtons.ContainsKey(m.Id))
                {
                    var btn = defaultButtons[m.Id];
                    btn.Text = isDef ? "★ DEFAULT MODE" : "☆ Set Default";
                    btn.BackColor = isDef ? Color.FromArgb(18, 60, 78) : Color.FromArgb(25, 30, 50);
                    btn.ForeColor = isDef ? Color.FromArgb(0, 242, 254) : Color.FromArgb(180, 190, 210);
                }
            }

            if (trayIcon != null)
            {
                trayIcon.Visible = config.ShowInMenuBar;
                RebuildTrayMenu();
            }
        }

        private void SetDefaultMode(string modeId)
        {
            config.DefaultMode = modeId;
            SaveConfig();
            var m = GetMode(modeId);
            lblStatusBanner.Text = "★ Default set to: " + m.ShortTitle;
            AppendLog("[Config] Default startup mode updated to " + m.ShortTitle);
            RefreshUIState();
        }

        private void SetShowInTray(bool enabled)
        {
            config.ShowInMenuBar = enabled;
            SaveConfig();
            lblStatusBanner.Text = enabled
                ? "Added icon to Windows System Tray."
                : "Removed icon from Windows System Tray.";
            RefreshUIState();
            if (!enabled)
            {
                Show();
                WindowState = FormWindowState.Normal;
            }
        }

        private void AppendLog(string msg)
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action<string>(AppendLog), msg);
                return;
            }
            string line = "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + msg + Environment.NewLine;
            txtLogs.AppendText(line);
        }

        private static bool IsPortOpen(int port)
        {
            try
            {
                using (var client = new TcpClient())
                {
                    var res = client.BeginConnect("127.0.0.1", port, null, null);
                    bool ok = res.AsyncWaitHandle.WaitOne(TimeSpan.FromMilliseconds(120));
                    if (ok && client.Connected)
                    {
                        client.EndConnect(res);
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        private void CheckPorts()
        {
            bool v = IsPortOpen(5173);
            bool b = IsPortOpen(8080);
            bool changed = (v != viteOnline) || (b != bridgeOnline);
            viteOnline = v;
            bridgeOnline = b;

            lblStatusVite.Text = "● Visuals (:5173): " + (v ? "ONLINE" : "STOPPED");
            lblStatusVite.ForeColor = v ? Color.FromArgb(74, 222, 128) : Color.FromArgb(148, 163, 184);

            lblStatusBridge.Text = "● Decks Bridge (:8080): " + (b ? "ONLINE" : "STOPPED");
            lblStatusBridge.ForeColor = b ? Color.FromArgb(74, 222, 128) : Color.FromArgb(148, 163, 184);

            if (changed) RebuildTrayMenu();
        }

        private string FindPackagedStudioExe()
        {
            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] candidates = new string[] {
                Path.Combine(exeDir, "DJ VFX Studio.exe"),
                Path.Combine(config.ProjectPath, "DJ VFX Studio.exe"),
                Path.Combine(config.ProjectPath, "release", "win-unpacked", "DJ VFX Studio.exe"),
                Path.Combine(localAppData, "Programs", "dj-vfx-studio", "DJ VFX Studio.exe")
            };
            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private void LaunchModeById(string modeId)
        {
            var target = GetMode(modeId);
            lblStatusBanner.Text = "🚀 Launching " + target.ShortTitle + "...";
            AppendLog("Launching mode: " + target.ShortTitle);

            bool hasNodeRepo = File.Exists(Path.Combine(config.ProjectPath, "server", "stagelinq-bridge.js"))
                            && Directory.Exists(Path.Combine(config.ProjectPath, "node_modules"));

            string packagedExe = FindPackagedStudioExe();
            if (!hasNodeRepo && packagedExe != null)
            {
                Process.Start(new ProcessStartInfo {
                    FileName = packagedExe,
                    Arguments = "--mode=" + target.Id,
                    UseShellExecute = false
                });
                lblStatusBanner.Text = "✅ Launched DJ VFX Studio (" + target.ShortTitle + ")";
                return;
            }

            if (target.NeedsBridge) EnsureBridgeStarted(); else StopBridgeOnly();
            if (target.NeedsVite) EnsureViteStarted(); else StopViteOnly();

            ThreadPool.QueueUserWorkItem(delegate {
                for (int i = 0; i < 30; i++)
                {
                    bool vReady = !target.NeedsVite || IsPortOpen(5173);
                    bool bReady = !target.NeedsBridge || IsPortOpen(8080);
                    if (vReady && bReady) break;
                    Thread.Sleep(200);
                }
                try
                {
                    if (!IsDisposed && IsHandleCreated)
                    {
                        BeginInvoke((Action)(() => {
                            CheckPorts();
                            OpenDisplayForMode(target);
                        }));
                    }
                }
                catch { }
            });
        }

        private void EnsureBridgeStarted()
        {
            if (IsPortOpen(8080)) return;
            try
            {
                bridgeProc = new Process();
                bridgeProc.StartInfo.FileName = "node";
                bridgeProc.StartInfo.Arguments = "server/stagelinq-bridge.js";
                bridgeProc.StartInfo.WorkingDirectory = config.ProjectPath;
                bridgeProc.StartInfo.CreateNoWindow = true;
                bridgeProc.StartInfo.UseShellExecute = false;
                bridgeProc.Start();
                AppendLog("[Bridge] Started Universal Hardware Bridge on :8080");
            }
            catch (Exception ex)
            {
                AppendLog("[Bridge Error] " + ex.Message);
            }
        }

        private void EnsureViteStarted()
        {
            if (IsPortOpen(5173)) return;
            try
            {
                viteProc = new Process();
                viteProc.StartInfo.FileName = "cmd.exe";
                viteProc.StartInfo.Arguments = "/c npx vite --port 5173";
                viteProc.StartInfo.WorkingDirectory = config.ProjectPath;
                viteProc.StartInfo.CreateNoWindow = true;
                viteProc.StartInfo.UseShellExecute = false;
                viteProc.Start();
                AppendLog("[Vite] Started Vite 3D WebGL Server on :5173");
            }
            catch (Exception ex)
            {
                AppendLog("[Vite Error] " + ex.Message);
            }
        }

        private static string FindWindowsBrowserExe(string browserId)
        {
            List<string> candidates = new List<string>();
            string progFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string progFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            if (browserId == "chrome")
            {
                candidates.Add(Path.Combine(progFiles, "Google", "Chrome", "Application", "chrome.exe"));
                candidates.Add(Path.Combine(progFilesX86, "Google", "Chrome", "Application", "chrome.exe"));
                candidates.Add(Path.Combine(localAppData, "Google", "Chrome", "Application", "chrome.exe"));
            }
            else if (browserId == "edge")
            {
                candidates.Add(Path.Combine(progFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"));
                candidates.Add(Path.Combine(progFiles, "Microsoft", "Edge", "Application", "msedge.exe"));
            }

            for (int i = 0; i < candidates.Count; i++)
            {
                if (File.Exists(candidates[i])) return candidates[i];
            }
            return null;
        }

        private void OpenUrlInPreferredBrowser(string url, bool? fullscreenOverride)
        {
            bool useFs = fullscreenOverride.HasValue ? fullscreenOverride.Value : config.LaunchFullscreen;
            string browser = config.PreferredBrowser ?? "chrome";

            if (browser == "chrome" || browser == "edge")
            {
                string exe = FindWindowsBrowserExe(browser);
                if (exe != null)
                {
                    string args = useFs
                        ? string.Format("--new-window --start-fullscreen \"{0}\"", url)
                        : string.Format("--new-window \"{0}\"", url);
                    try
                    {
                        Process.Start(new ProcessStartInfo(exe, args) { UseShellExecute = false });
                        AppendLog("[Browser] Opened " + browser + (useFs ? " (Full Screen)" : "") + ": " + url);
                        return;
                    }
                    catch { }
                }
            }

            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                AppendLog("[Browser] Opened System Default browser: " + url);
            }
            catch { }
        }

        private void OpenDisplayForMode(LaunchMode target)
        {
            if (target.IsElectron)
            {
                string packagedExe = FindPackagedStudioExe();
                if (packagedExe != null)
                {
                    Process.Start(packagedExe, "--mode=electron");
                }
                else
                {
                    electronProc = Process.Start(new ProcessStartInfo {
                        FileName = "cmd.exe",
                        Arguments = "/c npx electron electron/main.cjs --dev --mode=electron",
                        WorkingDirectory = config.ProjectPath,
                        CreateNoWindow = true,
                        UseShellExecute = false
                    });
                }
                lblStatusBanner.Text = "🖥️ Launched Native Electron Desktop App";
                return;
            }

            if (target.UrlQuery == null)
            {
                lblStatusBanner.Text = "🔌 Hardware Bridge (:8080) active in headless mode.";
                return;
            }

            if (target.Id == "dual-rig")
            {
                OpenUrlInPreferredBrowser("http://localhost:5173/?mode=controller", false);
                OpenUrlInPreferredBrowser("http://localhost:5173/?mode=stage&clean=true", config.LaunchFullscreen);
                lblStatusBanner.Text = "🎚️ Opened Detached Controller + Clean Stage Rig";
                return;
            }

            string url = "http://localhost:5173/" + target.UrlQuery;
            if (target.Id == "obs" || target.Id == "obs-overlay")
            {
                try { Clipboard.SetText(url); } catch { }
                AppendLog("[OBS] Copied Browser Source URL to clipboard: " + url);
            }
            OpenUrlInPreferredBrowser(url, null);
            lblStatusBanner.Text = "✅ Live" + (config.LaunchFullscreen ? " (Full Screen)" : "") + ": " + target.ShortTitle;
        }

        private void StopViteOnly()
        {
            try { if (viteProc != null && !viteProc.HasExited) viteProc.Kill(); } catch { }
            viteProc = null;
        }

        private void StopBridgeOnly()
        {
            // Gracefully stop any Hardware Bridge listening on :8080 (even if launched externally)
            try
            {
                var req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:8080/api/bridge/shutdown");
                req.Method = "POST";
                req.Timeout = 450;
                req.ContentLength = 0;
                using (var resp = req.GetResponse()) { }
            }
            catch { }
            try { if (bridgeProc != null && !bridgeProc.HasExited) bridgeProc.Kill(); } catch { }
            bridgeProc = null;
        }

        private void StopAllServices()
        {
            StopViteOnly();
            StopBridgeOnly();
            try { if (electronProc != null && !electronProc.HasExited) electronProc.Kill(); } catch { }
            CheckPorts();
            lblStatusBanner.Text = "⏹ All VFX services stopped.";
            AppendLog("Stopped all VFX services.");
        }

        private void ToggleSetTimer()
        {
            if (isSetTimerRunning)
            {
                if (setTimerStartedAt.HasValue)
                {
                    setTimerAccumulated += (DateTime.UtcNow - setTimerStartedAt.Value);
                }
                setTimerStartedAt = null;
                isSetTimerRunning = false;
            }
            else
            {
                setTimerStartedAt = DateTime.UtcNow;
                isSetTimerRunning = true;
            }
            UpdateTimeIsBanner();
        }

        private void ResetSetTimer()
        {
            setTimerAccumulated = TimeSpan.Zero;
            setTimerStartedAt = isSetTimerRunning ? (DateTime?)DateTime.UtcNow : null;
            UpdateTimeIsBanner();
        }

        private void SyncTimeIsAtomicClock()
        {
            if (lblTimeIsMeta != null && !IsDisposed)
            {
                lblTimeIsMeta.Text = "TIME.IS ATOMIC CLOCK: SYNCING ATOMIC TIME...";
            }
            ThreadPool.QueueUserWorkItem(delegate {
                string[] hosts = new string[] { "time.windows.com", "time.cloudflare.com", "pool.ntp.org" };
                double? measured = null;
                for (int i = 0; i < hosts.Length; i++)
                {
                    measured = QuerySntpOffset(hosts[i]);
                    if (measured.HasValue) break;
                }
                try
                {
                    if (!IsDisposed && IsHandleCreated)
                    {
                        BeginInvoke((Action)(() => {
                            if (measured.HasValue)
                            {
                                timeIsOffsetSeconds = measured.Value;
                                timeIsAtomicSynced = true;
                                string sign = measured.Value >= 0 ? "+" : "-";
                                lblTimeIsMeta.Text = string.Format(
                                    CultureInfo.InvariantCulture,
                                    "TIME.IS ATOMIC CLOCK: EXACT TIME • OFFSET {0}{1:0.000}s",
                                    sign,
                                    Math.Abs(measured.Value)
                                );
                                lblTimeIsMeta.ForeColor = Color.FromArgb(0, 255, 204);
                            }
                            else
                            {
                                timeIsAtomicSynced = false;
                                lblTimeIsMeta.Text = "TIME.IS ATOMIC CLOCK: SYSTEM CLOCK SYNC (OFFLINE)";
                                lblTimeIsMeta.ForeColor = Color.FromArgb(245, 158, 11);
                            }
                            UpdateTimeIsBanner();
                        }));
                    }
                }
                catch { }
            });
        }

        private static double? QuerySntpOffset(string host)
        {
            try
            {
                IPAddress[] addrs = Dns.GetHostAddresses(host);
                IPAddress ipv4 = null;
                for (int i = 0; i < addrs.Length; i++)
                {
                    if (addrs[i].AddressFamily == AddressFamily.InterNetwork)
                    {
                        ipv4 = addrs[i];
                        break;
                    }
                }
                if (ipv4 == null) return null;

                byte[] req = new byte[48];
                req[0] = 0x1B; // LI=0, VN=3, Mode=3 (client)

                DateTime unixEpoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
                using (UdpClient udp = new UdpClient())
                {
                    udp.Client.SendTimeout = 2000;
                    udp.Client.ReceiveTimeout = 2000;
                    IPEndPoint ep = new IPEndPoint(ipv4, 123);

                    double t1 = (DateTime.UtcNow - unixEpoch).TotalSeconds;
                    udp.Send(req, req.Length, ep);
                    IPEndPoint remote = new IPEndPoint(IPAddress.Any, 0);
                    byte[] resp = udp.Receive(ref remote);
                    double t4 = (DateTime.UtcNow - unixEpoch).TotalSeconds;
                    if (resp == null || resp.Length < 48) return null;

                    double t2 = ParseNtpTimestamp(resp, 32);
                    double t3 = ParseNtpTimestamp(resp, 40);
                    double offset = ((t2 - t1) + (t3 - t4)) / 2.0;
                    if (double.IsNaN(offset) || double.IsInfinity(offset) || Math.Abs(offset) > 86400.0) return null;
                    return offset;
                }
            }
            catch
            {
                return null;
            }
        }

        private static double ParseNtpTimestamp(byte[] buf, int idx)
        {
            ulong secs = ((ulong)buf[idx] << 24) |
                         ((ulong)buf[idx + 1] << 16) |
                         ((ulong)buf[idx + 2] << 8) |
                         ((ulong)buf[idx + 3]);
            ulong frac = ((ulong)buf[idx + 4] << 24) |
                         ((ulong)buf[idx + 5] << 16) |
                         ((ulong)buf[idx + 6] << 8) |
                         ((ulong)buf[idx + 7]);
            return ((double)secs - 2208988800.0) + ((double)frac / 4294967296.0);
        }

        private void UpdateTimeIsBanner()
        {
            if (lblTimeIsClock == null || IsDisposed) return;

            DateTime now = DateTime.Now.AddSeconds(timeIsOffsetSeconds);
            TimeSpan utcOffset = TimeZoneInfo.Local.GetUtcOffset(now);
            string tzAbbr = utcOffset == TimeSpan.Zero
                ? "GMT"
                : string.Format("UTC{0}{1}", utcOffset.TotalMinutes >= 0 ? "+" : "-", Math.Abs(utcOffset.Hours));
            string utcTag = string.Format("UTC{0}{1}", utcOffset.TotalMinutes >= 0 ? "+" : "-", Math.Abs(utcOffset.Hours));

            lblTimeIsClock.Text = now.ToString("HH:mm:ss", CultureInfo.InvariantCulture) + " " + tzAbbr;
            lblTimeIsDate.Text = now.ToString("dddd, d MMMM yyyy", CultureInfo.InvariantCulture).ToUpperInvariant() + " • " + utcTag;

            bool pulseOn = (now.Second % 2 == 0);
            if (timeIsAtomicSynced)
            {
                lblTimeIsDot.ForeColor = pulseOn ? Color.FromArgb(0, 255, 204) : Color.FromArgb(0, 125, 105);
            }
            else
            {
                lblTimeIsDot.ForeColor = pulseOn ? Color.FromArgb(245, 158, 11) : Color.FromArgb(130, 85, 10);
            }

            int remainingSec = (3600 - (now.Minute * 60 + now.Second)) % 3600;
            int remMin = remainingSec / 60;
            int remSec = remainingSec % 60;
            lblToNextHour.Text = string.Format("TO :00 {0:00}:{1:00}", remMin, remSec);
            if (remainingSec > 0 && remainingSec <= 60)
            {
                lblToNextHour.ForeColor = Color.FromArgb(255, 77, 109);
            }
            else if (remainingSec > 0 && remainingSec <= 300)
            {
                lblToNextHour.ForeColor = Color.FromArgb(252, 211, 77);
            }
            else
            {
                lblToNextHour.ForeColor = Color.FromArgb(0, 242, 254);
            }

            TimeSpan elapsed = setTimerAccumulated;
            if (isSetTimerRunning && setTimerStartedAt.HasValue)
            {
                elapsed += (DateTime.UtcNow - setTimerStartedAt.Value);
            }
            if (elapsed.TotalSeconds < 0) elapsed = TimeSpan.Zero;
            int totalH = (int)elapsed.TotalHours;
            lblSetTimer.Text = string.Format("SET {0:00}:{1:00}:{2:00}", totalH, elapsed.Minutes, elapsed.Seconds);
            lblSetTimer.ForeColor = isSetTimerRunning ? Color.FromArgb(74, 222, 128) : Color.White;
            if (btnSetTimerToggle != null)
            {
                btnSetTimerToggle.Text = isSetTimerRunning ? "⏸" : "▶";
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (e.CloseReason == CloseReason.UserClosing && config.ShowInMenuBar && config.KeepInMenuBarOnClose)
            {
                e.Cancel = true;
                Hide();
                return;
            }
            StopAllServices();
            if (timeIsTickTimer != null) timeIsTickTimer.Stop();
            if (timeIsSyncTimer != null) timeIsSyncTimer.Stop();
            if (trayIcon != null) trayIcon.Visible = false;
            base.OnFormClosing(e);
        }

        [STAThread]
        public static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainLauncherForm(args));
        }
    }
}

