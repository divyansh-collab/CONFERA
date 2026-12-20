const DEFAULT_ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

const AVATAR_COLORS = [
    '#0369A1',
    '#0F766E',
    '#1D4ED8',
    '#334155',
    '#0E7490',
    '#4338CA'
];

export const getIceServers = (roomInfo) => {
    const envRaw = process.env.REACT_APP_ICE_SERVERS;
    if (envRaw) {
        try {
            const parsed = JSON.parse(envRaw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        } catch (e) {
            // Fall through to server-configured or default STUN
        }
    }
    if (Array.isArray(roomInfo?.iceServers) && roomInfo.iceServers.length > 0) {
        return roomInfo.iceServers;
    }
    return DEFAULT_ICE_SERVERS;
};

export const getInitials = (name = '') => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const getAvatarColor = (name = '') => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

export const createSilenceTrack = () => {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const oscillator = ctx.createOscillator();
        const dst = oscillator.connect(ctx.createMediaStreamDestination());
        oscillator.start();
        const track = dst.stream.getAudioTracks()[0];
        if (track) {
            track.enabled = false;
            track._isPlaceholder = true;
        }
        return track;
    } catch (e) {
        return null;
    }
};

export const createBlackTrack = ({ width = 640, height = 360 } = {}) => {
    try {
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(0, 0, width, height);
        }
        const stream = canvas.captureStream(5);
        const track = stream.getVideoTracks()[0];
        if (track) {
            track.enabled = false;
            track._isPlaceholder = true;
        }
        return track;
    } catch (e) {
        return null;
    }
};

export const createPlaceholderStream = () => {
    const tracks = [createBlackTrack(), createSilenceTrack()].filter(Boolean);
    return new MediaStream(tracks);
};

/**
 * Monitors audio streams using a shared Web Audio AudioContext to detect active speakers.
 */
export class ActiveSpeakerMonitor {
    constructor(onChange) {
        this.onChange = onChange;
        this.ctx = null;
        this.entries = new Map();
        this.activeSet = new Set();
        this.timer = null;
    }

    ensureContext() {
        if (this.ctx) return this.ctx;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        return this.ctx;
    }

    setStream(id, stream, enabled = true) {
        this.removeStream(id);
        if (!stream || !enabled) return;

        const audioTracks = stream.getAudioTracks().filter((t) => !t._isPlaceholder && t.readyState === 'live');
        if (audioTracks.length === 0) return;

        const ctx = this.ensureContext();
        if (!ctx) return;

        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }

        try {
            const source = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            const buffer = new Uint8Array(analyser.frequencyBinCount);
            this.entries.set(id, { source, analyser, buffer });
            this.startPolling();
        } catch (e) {
            // Ignore unsupported media stream source
        }
    }

    removeStream(id) {
        const entry = this.entries.get(id);
        if (entry) {
            try {
                entry.source.disconnect();
            } catch (e) {
                // ignore
            }
            this.entries.delete(id);
        }
        if (this.activeSet.delete(id)) {
            this.onChange(new Set(this.activeSet));
        }
        if (this.entries.size === 0 && this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }

    startPolling() {
        if (this.timer) return;
        this.timer = setInterval(() => {
            const nextActive = new Set();
            for (const [id, { analyser, buffer }] of this.entries.entries()) {
                analyser.getByteTimeDomainData(buffer);
                let sumSq = 0;
                for (let i = 0; i < buffer.length; i++) {
                    const normalized = (buffer[i] - 128) / 128;
                    sumSq += normalized * normalized;
                }
                const rms = Math.sqrt(sumSq / buffer.length);
                if (rms > 0.03) {
                    nextActive.add(id);
                }
            }

            const changed =
                nextActive.size !== this.activeSet.size ||
                Array.from(nextActive).some((k) => !this.activeSet.has(k));

            if (changed) {
                this.activeSet = nextActive;
                this.onChange(nextActive);
            }
        }, 180);
    }

    destroy() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        for (const id of Array.from(this.entries.keys())) {
            this.removeStream(id);
        }
        if (this.ctx) {
            this.ctx.close().catch(() => {});
            this.ctx = null;
        }
    }
}

/**
 * Watches a local cloned audio track solely while muted to alert when speaking on mute.
 */
export class MutedSpeechDetector {
    constructor(onSpeechDetected) {
        this.onSpeechDetected = onSpeechDetected;
        this.ctx = null;
        this.clonedTrack = null;
        this.source = null;
        this.timer = null;
        this.consecutiveHits = 0;
    }

    start(liveAudioTrack) {
        this.stop();
        if (!liveAudioTrack || liveAudioTrack._isPlaceholder || liveAudioTrack.readyState !== 'live') {
            return;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        try {
            const clone = liveAudioTrack.clone();
            clone.enabled = true;
            this.clonedTrack = clone;

            const ctx = new AudioCtx();
            this.ctx = ctx;
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }

            const source = ctx.createMediaStreamSource(new MediaStream([clone]));
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            this.source = source;

            const buffer = new Uint8Array(analyser.frequencyBinCount);
            this.consecutiveHits = 0;

            this.timer = setInterval(() => {
                analyser.getByteTimeDomainData(buffer);
                let sumSq = 0;
                for (let i = 0; i < buffer.length; i++) {
                    const n = (buffer[i] - 128) / 128;
                    sumSq += n * n;
                }
                const rms = Math.sqrt(sumSq / buffer.length);
                if (rms > 0.05) {
                    this.consecutiveHits += 1;
                    if (this.consecutiveHits >= 2) {
                        this.consecutiveHits = 0;
                        this.onSpeechDetected();
                    }
                } else {
                    this.consecutiveHits = 0;
                }
            }, 220);
        } catch (e) {
            this.stop();
        }
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        if (this.source) {
            try {
                this.source.disconnect();
            } catch (e) {
                // ignore
            }
            this.source = null;
        }
        if (this.clonedTrack) {
            try {
                this.clonedTrack.stop();
            } catch (e) {
                // ignore
            }
            this.clonedTrack = null;
        }
        if (this.ctx) {
            this.ctx.close().catch(() => {});
            this.ctx = null;
        }
        this.consecutiveHits = 0;
    }
}
