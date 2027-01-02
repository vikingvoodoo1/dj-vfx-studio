#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="DJ VFX Mac Hygiene"
APP_BUNDLE="${ROOT_DIR}/${APP_NAME}.app"
CONTENTS_DIR="${APP_BUNDLE}/Contents"
MACOS_DIR="${CONTENTS_DIR}/MacOS"
RESOURCES_DIR="${CONTENTS_DIR}/Resources"

echo "🧹 Building macOS Native App: ${APP_BUNDLE}..."

mkdir -p "${MACOS_DIR}" "${RESOURCES_DIR}"

# 1. Create Info.plist
cat > "${CONTENTS_DIR}/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key>
    <string>DJ VFX Mac Hygiene</string>
    <key>CFBundleIconFile</key>
    <string>AppIcon</string>
    <key>CFBundleIdentifier</key>
    <string>com.jkmclaren.djvfxmachygiene</string>
    <key>CFBundleName</key>
    <string>DJ VFX Mac Hygiene</string>
    <key>CFBundleDisplayName</key>
    <string>DJ VFX Mac Hygiene</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>2.3.0</string>
    <key>CFBundleVersion</key>
    <string>230</string>
    <key>LSMinimumSystemVersion</key>
    <string>13.0</string>
    <key>NSHighResolutionCapable</key>
    <true/>
</dict>
</plist>
EOF

# 2. Generate bespoke Studio Hygiene AppIcon.icns via CoreGraphics
ICON_TMP="$(mktemp -d)"
ICONSET_DIR="${ICON_TMP}/AppIcon.iconset"
mkdir -p "${ICONSET_DIR}"

swift - "${ICONSET_DIR}" << 'SWIFT_ICON'
import Cocoa

let iconsetPath = CommandLine.arguments[1]

func renderIcon(size: Int) -> NSBitmapImageRep {
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: size,
        pixelsHigh: size,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let ctx = NSGraphicsContext.current!.cgContext
    let s = CGFloat(size)

    // Rounded squircle background
    let inset = s * 0.06
    let rect = CGRect(x: inset, y: inset, width: s - inset * 2, height: s - inset * 2)
    let bgPath = CGPath(roundedRect: rect, cornerWidth: s * 0.22, cornerHeight: s * 0.22, transform: nil)
    ctx.addPath(bgPath)
    ctx.clip()

    let cs = CGColorSpaceCreateDeviceRGB()
    let bgGrad = CGGradient(
        colorsSpace: cs,
        colors: [
            CGColor(red: 0.04, green: 0.08, blue: 0.16, alpha: 1.0),
            CGColor(red: 0.06, green: 0.14, blue: 0.22, alpha: 1.0),
            CGColor(red: 0.04, green: 0.20, blue: 0.18, alpha: 1.0)
        ] as CFArray,
        locations: [0.0, 0.55, 1.0]
    )!
    ctx.drawLinearGradient(bgGrad, start: CGPoint(x: 0, y: s), end: CGPoint(x: s, y: 0), options: [])

    // Subtle radial glow
    let glow = CGGradient(
        colorsSpace: cs,
        colors: [
            CGColor(red: 0.08, green: 0.90, blue: 0.85, alpha: 0.30),
            CGColor(red: 0.08, green: 0.90, blue: 0.85, alpha: 0.0)
        ] as CFArray,
        locations: [0.0, 1.0]
    )!
    ctx.drawRadialGradient(
        glow,
        startCenter: CGPoint(x: s * 0.5, y: s * 0.54),
        startRadius: s * 0.04,
        endCenter: CGPoint(x: s * 0.5, y: s * 0.54),
        endRadius: s * 0.44,
        options: []
    )

    // Outer neon border
    ctx.setStrokeColor(CGColor(red: 0.10, green: 0.90, blue: 0.78, alpha: 0.85))
    ctx.setLineWidth(max(1.5, s * 0.028))
    ctx.addPath(bgPath)
    ctx.strokePath()

    // Shield silhouette in center
    let shield = CGMutablePath()
    shield.move(to: CGPoint(x: s * 0.50, y: s * 0.80))
    shield.addLine(to: CGPoint(x: s * 0.74, y: s * 0.70))
    shield.addLine(to: CGPoint(x: s * 0.71, y: s * 0.44))
    shield.addQuadCurve(to: CGPoint(x: s * 0.50, y: s * 0.21), control: CGPoint(x: s * 0.67, y: s * 0.28))
    shield.addQuadCurve(to: CGPoint(x: s * 0.29, y: s * 0.44), control: CGPoint(x: s * 0.33, y: s * 0.28))
    shield.addLine(to: CGPoint(x: s * 0.26, y: s * 0.70))
    shield.closeSubpath()

    ctx.saveGState()
    ctx.addPath(shield)
    ctx.clip()
    let shieldGrad = CGGradient(
        colorsSpace: cs,
        colors: [
            CGColor(red: 0.08, green: 0.86, blue: 0.96, alpha: 0.95),
            CGColor(red: 0.14, green: 0.85, blue: 0.56, alpha: 0.95)
        ] as CFArray,
        locations: [0.0, 1.0]
    )!
    ctx.drawLinearGradient(shieldGrad, start: CGPoint(x: s * 0.3, y: s * 0.8), end: CGPoint(x: s * 0.7, y: s * 0.2), options: [])
    ctx.restoreGState()

    // Crisp dark checkmark inside shield
    ctx.setStrokeColor(CGColor(red: 0.04, green: 0.10, blue: 0.14, alpha: 1.0))
    ctx.setLineWidth(max(2.0, s * 0.068))
    ctx.setLineCap(.round)
    ctx.setLineJoin(.round)
    ctx.beginPath()
    ctx.move(to: CGPoint(x: s * 0.38, y: s * 0.50))
    ctx.addLine(to: CGPoint(x: s * 0.47, y: s * 0.41))
    ctx.addLine(to: CGPoint(x: s * 0.64, y: s * 0.60))
    ctx.strokePath()

    // Top-right sparkle accent
    func drawSparkle(cx: CGFloat, cy: CGFloat, r: CGFloat) {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: cx, y: cy + r))
        p.addQuadCurve(to: CGPoint(x: cx + r, y: cy), control: CGPoint(x: cx + r * 0.2, y: cy + r * 0.2))
        p.addQuadCurve(to: CGPoint(x: cx, y: cy - r), control: CGPoint(x: cx + r * 0.2, y: cy - r * 0.2))
        p.addQuadCurve(to: CGPoint(x: cx - r, y: cy), control: CGPoint(x: cx - r * 0.2, y: cy - r * 0.2))
        p.addQuadCurve(to: CGPoint(x: cx, y: cy + r), control: CGPoint(x: cx - r * 0.2, y: cy + r * 0.2))
        p.closeSubpath()
        ctx.setFillColor(CGColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.92))
        ctx.addPath(p)
        ctx.fillPath()
    }
    drawSparkle(cx: s * 0.77, cy: s * 0.79, r: s * 0.075)
    drawSparkle(cx: s * 0.23, cy: s * 0.25, r: s * 0.05)

    NSGraphicsContext.restoreGraphicsState()
    return rep
}

let pairs: [(String, Int)] = [
    ("icon_16x16.png", 16), ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32), ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128), ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256), ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512), ("icon_512x512@2x.png", 1024)
]

for (name, px) in pairs {
    let rep = renderIcon(size: px)
    if let png = rep.representation(using: .png, properties: [:]) {
        try? png.write(to: URL(fileURLWithPath: "\(iconsetPath)/\(name)"))
    }
}
SWIFT_ICON

iconutil -c icns "${ICONSET_DIR}" -o "${RESOURCES_DIR}/AppIcon.icns"
rm -rf "${ICON_TMP}"

# 3. Compile Swift Native Binary (modular sources under mac-hygiene/)
swiftc -O \
    -framework Cocoa \
    -framework SwiftUI \
    "${ROOT_DIR}/mac-hygiene/HygieneModels.swift" \
    "${ROOT_DIR}/mac-hygiene/HygieneEngine.swift" \
    "${ROOT_DIR}/mac-hygiene/HygieneApp.swift" \
    -o "${MACOS_DIR}/${APP_NAME}"

# 4. Sign bundle (prefer persistent signing cert if present)
SIGN_IDENTITY="${DJ_VFX_CODESIGN_IDENTITY:-}"
if [ -z "${SIGN_IDENTITY}" ]; then
    AVAILABLE_IDS="$(security find-identity -v -p codesigning 2>/dev/null || true)"
    if echo "${AVAILABLE_IDS}" | grep -q '"DJ VFX Local Dev"'; then
        SIGN_IDENTITY="DJ VFX Local Dev"
    elif echo "${AVAILABLE_IDS}" | grep -q '"Developer ID Application:'; then
        SIGN_IDENTITY="$(echo "${AVAILABLE_IDS}" | sed -n 's/.*"\(Developer ID Application:[^"]*\)".*/\1/p' | head -n 1)"
    elif echo "${AVAILABLE_IDS}" | grep -q '"Apple Development:'; then
        SIGN_IDENTITY="$(echo "${AVAILABLE_IDS}" | sed -n 's/.*"\(Apple Development:[^"]*\)".*/\1/p' | head -n 1)"
    fi
fi

if [ -n "${SIGN_IDENTITY}" ]; then
    echo "🔐 Signing with persistent certificate: ${SIGN_IDENTITY}"
    codesign --force --deep --sign "${SIGN_IDENTITY}" "${APP_BUNDLE}"
else
    codesign --force --deep --sign - "${APP_BUNDLE}" 2>/dev/null || true
fi

# 5. Also install/refresh copy in /Applications if writable
if [ -w "/Applications" ]; then
    rm -rf "/Applications/${APP_NAME}.app"
    cp -R "${APP_BUNDLE}" "/Applications/${APP_NAME}.app"
    echo "📦 Installed to /Applications/${APP_NAME}.app"
fi

echo "✅ Successfully built ${APP_BUNDLE}"
