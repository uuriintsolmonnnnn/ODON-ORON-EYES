/** Everything is synthesised: wind shaped by the world's air, breathing in a helmet, footsteps, heartbeat. */
export class Soundscape {
    private ctx: AudioContext; private out: GainNode;
    private wind: GainNode; private windTone: BiquadFilterNode; private breath: GainNode; private breathTone: BiquadFilterNode;
    private noise: AudioBuffer; private timers: number[] = [];
    muted = false; private suit = true;

    constructor(private cfg: { wind: number; tone: number; muffled: number }) {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const c = this.ctx = new C();
        this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
        this.out.gain.setTargetAtTime(0.5, c.currentTime + 0.3, 1);
        const n = this.noise = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), d = n.getChannelData(0);
        let b = 0;
        for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.09; d[i] = b * 2.2; }
        const loop = (f: BiquadFilterNode, g: GainNode) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.connect(f); f.connect(g); g.connect(this.out); s.start(); };
        this.windTone = c.createBiquadFilter(); this.windTone.type = 'lowpass'; this.windTone.frequency.value = cfg.tone; this.windTone.Q.value = 1.2;
        this.wind = c.createGain(); this.wind.gain.value = cfg.wind; loop(this.windTone, this.wind);
        this.breathTone = c.createBiquadFilter(); this.breathTone.type = 'bandpass'; this.breathTone.frequency.value = 900; this.breathTone.Q.value = 0.8;
        this.breath = c.createGain(); this.breath.gain.value = 0; loop(this.breathTone, this.breath);
        // gusts
        this.timers.push(window.setInterval(() => {
            if (cfg.wind) this.wind.gain.setTargetAtTime(this.windLevel * (0.6 + Math.random() * 0.8), c.currentTime, 0.9);
        }, 1700));
        this.windLevel = cfg.wind;
    }
    private windLevel = 0;
    private rumble?: GainNode; private rumbleTone?: BiquadFilterNode;
    /** Inside the ship: a quiet hum in space, a roar when the air hits. null = you are outside */
    ship(level: number | null) {
        const c = this.ctx, t = c.currentTime;
        if (!this.rumble) {
            const f = this.rumbleTone = c.createBiquadFilter(), g = this.rumble = c.createGain(), s = c.createBufferSource();
            f.type = 'lowpass'; f.frequency.value = 90; g.gain.value = 0; s.buffer = this.noise; s.loop = true;
            s.connect(f); f.connect(g); g.connect(this.out); s.start();
        }
        this.windLevel = level === null ? this.cfg.wind : 0;
        this.wind.gain.setTargetAtTime(this.windLevel, t, 0.3);
        this.rumble.gain.setTargetAtTime(level === null ? 0 : 0.12 + level * 1.5, t, 0.15);
        this.rumbleTone!.frequency.setTargetAtTime(80 + (level ?? 0) * 260, t, 0.2);
    }
    resume() { if (this.ctx.state === 'suspended') void this.ctx.resume(); }
    setMuted(m: boolean) { this.muted = m; this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.1); }
    setSuit(on: boolean) { this.suit = on; if (!on) this.breath.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); }
    /** in = true: inhale */
    breathe(inhale: boolean, seconds: number) {
        if (!this.suit) return;
        const g = this.breath.gain, t = this.ctx.currentTime;
        this.breathTone.frequency.setTargetAtTime(inhale ? 1250 : 720, t, 0.05);
        g.cancelScheduledValues(t); g.setTargetAtTime(inhale ? 0.35 : 0.5, t, seconds * 0.22); g.setTargetAtTime(0, t + seconds * 0.6, seconds * 0.12);
    }
    private thud(freq: number, gain: number, len: number) {
        const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
        o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
        g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len);
    }
    step(strength = 1) {
        this.thud(75, 0.3 * strength, 0.12); // through the boots and suit
        if (this.cfg.muffled < 0.05) return;
        const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
        s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 400 + 2600 * this.cfg.muffled;
        g.gain.setValueAtTime(0.9 * this.cfg.muffled * strength, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 5, 0.2);
    }
    private rain?: GainNode;
    /** the sound of the chosen weather */
    weather(kind: 'rain' | 'wind' | 'storm' | null) {
        const c = this.ctx, t = c.currentTime;
        if (!this.rain) { const f = c.createBiquadFilter(), g = this.rain = c.createGain(), s = c.createBufferSource(); f.type = 'highpass'; f.frequency.value = 1400; g.gain.value = 0; s.buffer = this.noise; s.loop = true; s.connect(f); f.connect(g); g.connect(this.out); s.start(); }
        this.rain.gain.setTargetAtTime(kind === 'rain' ? 2.4 : kind === 'storm' ? 2.8 : 0, t, 0.8);
        this.windLevel = Math.min(1, this.cfg.wind + (kind === 'wind' ? 0.45 : kind === 'storm' ? 0.35 : 0)); this.wind.gain.setTargetAtTime(this.windLevel, t, 0.8);
    }
    thunder() {
        const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + 0.5 + Math.random() * 1.4;
        s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(70, t + 3);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(2.6, t + 0.08); g.gain.exponentialRampToValueAtTime(0.5, t + 0.6); g.gain.exponentialRampToValueAtTime(1.1, t + 0.9); g.gain.exponentialRampToValueAtTime(0.001, t + 3.6);
        s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 2, 3.8);
    }
    heartbeat(strength: number) { this.thud(58, 0.8 * strength, 0.16); this.timers.push(window.setTimeout(() => this.thud(50, 0.55 * strength, 0.16), 190)); }
    /** falling: the thicker the air, the deeper the roar */
    fall(density: number) {
        this.windLevel = Math.min(1, 0.45 + density * 0.25);
        this.windTone.frequency.setTargetAtTime(Math.max(110, this.cfg.tone / (1 + density * 0.5)), this.ctx.currentTime, 0.8);
    }
    close() { this.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); if (this.ctx.state !== 'closed') void this.ctx.close(); }
}
