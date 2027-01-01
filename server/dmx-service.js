import { execFile } from 'child_process';
import fs from 'fs/promises';
import path from 'path';

function execFileSafe(cmd, args, timeoutMs = 2000) {
    return new Promise((resolve) => {
        try {
            execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 512 * 1024 }, (err, stdout) => {
                if (err) {
                    resolve({ ok: false, stdout: String(stdout || '') });
                    return;
                }
                resolve({ ok: true, stdout: String(stdout || '') });
            });
        } catch {
            resolve({ ok: false, stdout: '' });
        }
    });
}

/**
 * DMX512 / Art-Net / sACN / SoundSwitch Stage Lighting Service
 * Tracks DMX output state and probes local SoundSwitch desktop app & USB DMX interfaces.
 */
export class DmxSoundSwitchService {
    constructor() {
        this.config = {
            enabled: false,
            protocol: 'soundswitch', // 'artnet' | 'sacn' | 'soundswitch' | 'enttec'
            profile: 'default',
            universe: 1,
            startChannel: 1,
            master: 100,
            strobe: 0,
            speed: 100,
            blackout: false
        };
        this.soundSwitchRunning = false;
        this.usbInterfaces = [];
        this.interfaceLabel = 'Standby (No USB DMX / SoundSwitch)';
        this.lastScanAt = null;
        this._scanInFlight = null;
    }

    async init() {
        await this.scan().catch(() => {});
    }

    async _detectSoundSwitchApp() {
        if (process.platform === 'win32') {
            const res = await execFileSafe('tasklist', ['/FI', 'IMAGENAME eq SoundSwitch.exe'], 1800);
            return /SoundSwitch\.exe/i.test(res.stdout);
        }
        // macOS / Linux: check running SoundSwitch app process (ignore helper grep/self)
        const res = await execFileSafe('pgrep', ['-if', 'SoundSwitch'], 1500);
        if (!res.ok || !res.stdout.trim()) return false;
        const pids = res.stdout
            .trim()
            .split(/\s+/)
            .map(s => parseInt(s, 10))
            .filter(n => Number.isFinite(n) && n !== process.pid);
        return pids.length > 0;
    }

    async _detectUsbDmxInterfaces() {
        const found = new Set();

        if (process.platform === 'darwin') {
            // Probe USB descriptors for SoundSwitch Micro DMX / Control One / Enttec / DMX interfaces
            const res = await execFileSafe('ioreg', ['-p', 'IOUSB', '-l', '-w', '0'], 2200);
            if (res.ok && res.stdout) {
                const lines = res.stdout.split('\n');
                const keywords = /soundswitch|control\s*one|micro\s*dmx|enttec|dmx\s*pro|open\s*dmx|dmx512|art-?net|sacn|ft232r?\s*usb\s*uart/i;
                for (const line of lines) {
                    if (/"(USB Product Name|kUSBProductString|USB Vendor Name)"\s*=\s*"([^"]+)"/.test(line)) {
                        const m = line.match(/=\s*"([^"]+)"/);
                        if (m && m[1] && keywords.test(m[1])) {
                            found.add(m[1].trim());
                        }
                    }
                }
            }
            // Also check /dev for Enttec/FTDI serial DMX adapters if none matched by product name
            if (found.size === 0) {
                try {
                    const devs = await fs.readdir('/dev');
                    for (const dev of devs) {
                        if (/^cu\.(usbserial|usbmodem).*dmx/i.test(dev) || /^cu\.usbserial-EN/i.test(dev)) {
                            found.add(path.join('/dev', dev));
                        }
                    }
                } catch {}
            }
        } else if (process.platform === 'linux') {
            try {
                const devs = await fs.readdir('/dev');
                for (const dev of devs) {
                    if (/^tty(USB|ACM)\d+$/i.test(dev)) {
                        found.add(`/dev/${dev}`);
                    }
                }
            } catch {}
        }

        return Array.from(found);
    }

    async scan() {
        if (this._scanInFlight) return this._scanInFlight;
        this._scanInFlight = (async () => {
            const [ssRunning, usbList] = await Promise.all([
                this._detectSoundSwitchApp(),
                this._detectUsbDmxInterfaces()
            ]);
            this.soundSwitchRunning = ssRunning;
            this.usbInterfaces = usbList;
            this.lastScanAt = Date.now();

            if (ssRunning && usbList.length > 0) {
                this.interfaceLabel = `SoundSwitch + ${usbList[0]}`;
            } else if (ssRunning) {
                this.interfaceLabel = 'SoundSwitch App Active';
            } else if (usbList.length > 0) {
                this.interfaceLabel = usbList[0];
            } else {
                const protoName = this.config.protocol === 'sacn'
                    ? 'sACN E1.31'
                    : this.config.protocol === 'enttec'
                        ? 'Enttec USB DMX'
                        : this.config.protocol === 'soundswitch'
                            ? 'SoundSwitch Link'
                            : 'Art-Net UDP';
                this.interfaceLabel = `${protoName} • Univ ${this.config.universe}`;
            }

            return this.getStatus();
        })();

        try {
            return await this._scanInFlight;
        } finally {
            this._scanInFlight = null;
        }
    }

    setEnabled(enabled) {
        this.config.enabled = !!enabled;
        if (this.config.enabled) {
            this.config.blackout = false;
        }
        return this.getStatus();
    }

    updateConfig(partial = {}) {
        if (!partial || typeof partial !== 'object') return false;
        let changed = false;
        const keys = ['enabled', 'protocol', 'profile', 'universe', 'startChannel', 'master', 'strobe', 'speed', 'blackout'];
        for (const k of keys) {
            if (partial[k] !== undefined && partial[k] !== this.config[k]) {
                this.config[k] = partial[k];
                changed = true;
            }
        }
        return changed;
    }

    getStatus() {
        const connected = Boolean(this.soundSwitchRunning || this.usbInterfaces.length > 0);
        return {
            enabled: !!this.config.enabled,
            connected,
            soundSwitchRunning: !!this.soundSwitchRunning,
            usbInterfaces: [...this.usbInterfaces],
            interfaceLabel: this.interfaceLabel,
            protocol: this.config.protocol,
            profile: this.config.profile,
            universe: this.config.universe,
            startChannel: this.config.startChannel,
            master: this.config.master,
            strobe: this.config.strobe,
            speed: this.config.speed,
            blackout: !!this.config.blackout,
            lastScanAt: this.lastScanAt
        };
    }
}
