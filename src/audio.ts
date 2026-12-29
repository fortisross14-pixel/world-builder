/** All sound is synthesised: no files. Buses: music, effects, ambience, each under its own slider. */
type Bus = 'music' | 'sfx' | 'air';
const SCALE = [0, 2, 3, 5, 7, 9, 10]; // Dorian, on D
export class Audio {
  ctx: AudioContext | null = null; vol: Record<Bus, number> = { music: 0.55, sfx: 0.8, air: 0.6 };
  private bus = {} as Record<Bus, GainNode>; private noise!: AudioBuffer; private rain!: GainNode; private wind!: GainNode; private crowd!: GainNode; private nextNote = 0; private bar = 0; mood = 0; private last = new Map<string, number>();
  start() {
    if (this.ctx) { void this.ctx.resume(); return; } try { this.ctx = new AudioContext(); } catch { return; } const c = this.ctx, lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.connect(c.destination);
    for (const b of ['music', 'sfx', 'air'] as Bus[]) { this.bus[b] = c.createGain(); this.bus[b].connect(lim); } this.setVol();
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bed = (f: number, q: number, type: BiquadFilterType) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l).connect(g).connect(this.bus.air); s.start(); return g; };
    this.wind = bed(420, 0.8, 'bandpass'); this.rain = bed(2600, 0.4, 'highpass'); this.crowd = bed(700, 2.5, 'bandpass'); this.nextNote = c.currentTime + 0.5;
  }
  setVol() { if (!this.ctx) return; for (const b in this.bus) { const v = this.vol[b as Bus]; this.bus[b as Bus].gain.setTargetAtTime(v * v * (b === 'music' ? 0.5 : 0.9), this.ctx.currentTime, 0.05); } }
  private tone(f: number, at: number, dur: number, g: number, o: { type?: OscillatorType; to?: number; bus?: Bus; attack?: number; pan?: number } = {}) {
    const c = this.ctx!, s = c.createOscillator(), a = c.createGain(); s.type = o.type ?? 'sine'; s.frequency.setValueAtTime(f, at); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, at + dur); a.gain.setValueAtTime(0.0001, at); a.gain.exponentialRampToValueAtTime(g, at + (o.attack ?? 0.008)); a.gain.exponentialRampToValueAtTime(0.0001, at + dur); s.connect(a);
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; a.connect(p).connect(this.bus[o.bus ?? 'sfx']); } else a.connect(this.bus[o.bus ?? 'sfx']); s.start(at); s.stop(at + dur + 0.05);
  }
  private hiss(at: number, dur: number, g: number, f0: number, f1: number, type: BiquadFilterType = 'lowpass') { const c = this.ctx!, s = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; l.type = type; l.frequency.setValueAtTime(f0, at); l.frequency.exponentialRampToValueAtTime(f1, at + dur); a.gain.setValueAtTime(g, at); a.gain.exponentialRampToValueAtTime(0.0001, at + dur); s.connect(l).connect(a).connect(this.bus.sfx); s.start(at, Math.random()); s.stop(at + dur); }
  /** Degree of the scale to a frequency; octave 0 starts at D4. */
  private deg(n: number) { const o = Math.floor(n / 7), k = ((n % 7) + 7) % 7; return 293.66 * 2 ** (o + SCALE[k] / 12); }
  play(name: string, k = 1) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, prev = this.last.get(name) ?? -1; if (t - prev < 0.06) return; this.last.set(name, t); const v = 0.94 + Math.random() * 0.12, T = (f: number, a: number, d: number, g: number, o = {}) => this.tone(f * v, t + a, d, g * k, o);
    switch (name) {
      case 'click': T(620, 0, 0.07, 0.09, { type: 'triangle' }); break;
      case 'arm': T(this.deg(4), 0, 0.25, 0.1, { type: 'triangle' }); T(this.deg(8), 0.05, 0.3, 0.07, { type: 'triangle' }); break;
      case 'no': T(170, 0, 0.16, 0.16, { type: 'triangle', to: 120 }); break;
      case 'grab': T(240, 0, 0.12, 0.18, { to: 420 }); this.hiss(t, 0.09, 0.12, 1800, 700); break;
      case 'drop': T(210, 0, 0.13, 0.2, { to: 110 }); break;
      case 'throw': this.hiss(t, 0.35, 0.22, 600, 2600, 'bandpass'); break;
      case 'yelp': T(620, 0, 0.18, 0.07, { type: 'triangle', to: 900 }); break;
      case 'thud': T(120, 0, 0.3, 0.4, { to: 42 }); this.hiss(t, 0.25, 0.25, 900, 200); break;
      case 'boom': T(85, 0, 1.3, 0.7, { to: 28 }); this.hiss(t, 1.5, 0.55, 1600, 90); break;
      case 'thunder': this.hiss(t, 0.09, 0.6, 7000, 2500); this.hiss(t + 0.04, 1.7, 0.5, 900, 70); T(70, 0.03, 1.2, 0.5, { to: 30 }); break;
      case 'splash': this.hiss(t, 0.5, 0.25, 3200, 500); break;
      case 'cast': [0, 2, 4, 7].forEach((n, i) => T(this.deg(n + 3), i * 0.06, 0.8, 0.09, { type: 'triangle' })); this.hiss(t, 0.7, 0.07, 800, 5000, 'bandpass'); break;
      case 'heal': [4, 6, 8, 11].forEach((n, i) => T(this.deg(n), i * 0.09, 1.1, 0.08)); break;
      case 'convert': T(this.deg(7 + Math.floor(Math.random() * 5)), 0, 0.4, 0.035); break;
      case 'prayer': T(this.deg(9), 0, 0.9, 0.1); T(this.deg(7), 0.16, 1.1, 0.1); break;
      case 'solved': [0, 2, 4, 7, 9].forEach((n, i) => T(this.deg(n), i * 0.1, 1.3, 0.11, { type: 'triangle' })); break;
      case 'failed': [4, 2, 0].forEach((n, i) => T(this.deg(n - 7), i * 0.2, 0.9, 0.12, { type: 'triangle' })); break;
      case 'built': [0, 4, 7].forEach((n) => T(this.deg(n), 0, 1.6, 0.09, { type: 'triangle', attack: 0.02 })); T(90, 0, 0.3, 0.3, { to: 60 }); break;
      case 'level': [0, 2, 4, 6, 7, 9, 11].forEach((n, i) => T(this.deg(n), i * 0.085, 2, 0.1, { type: 'triangle' })); [-7, -3, 0].forEach((n) => T(this.deg(n), 0.5, 3, 0.09, { attack: 0.3 })); break;
      case 'horn': for (const [n, a] of [[-7, 0], [-3, 0.42]]) { T(this.deg(n), a, 0.9, 0.13, { type: 'sawtooth', attack: 0.06 }); T(this.deg(n) * 1.005, a, 0.9, 0.08, { type: 'sawtooth', attack: 0.06 }); } break;
      case 'joy': T(300, 0, 0.16, 0.16, { type: 'triangle', to: 460 }); T(380, 0.17, 0.22, 0.16, { type: 'triangle', to: 560 }); break;
      case 'sad': T(330, 0, 0.5, 0.15, { type: 'triangle', to: 170 }); break;
      case 'roar': T(130, 0, 0.9, 0.22, { type: 'sawtooth', to: 70 }); this.hiss(t, 0.8, 0.2, 700, 200); break;
    }
  }
  private step = 0; private sang = 0;
  /** Something comes up out of the ground: one plucked string, a little higher each time while you keep going. */
  pluck(k: number, soft = false) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; if (t - this.sang < 0.1) return; if (t - this.sang > 1.4) this.step = 0; this.sang = t;
    const five = [0, 2, 4, 5, 7, 9, 11, 12, 14], n = five[Math.min(five.length - 1, this.step % 14 < 7 ? this.step % 7 : 7 - (this.step % 7))]; this.step++; const f = this.deg(n); this.tone(f, t, soft ? 0.9 : 0.55, 0.05 * k, { type: soft ? 'sine' : 'triangle', attack: soft ? 0.03 : 0.004, pan: Math.random() * 0.6 - 0.3 }); this.tone(f * 2, t, 0.25, 0.014 * k, {});
  }
  /** A vessel filling: the note climbs until it is full. */
  fill(k: number) { const c = this.ctx; if (!c || c.state !== 'running') return; this.tone(180 + k * k * 420, c.currentTime, 0.2, 0.07, { type: 'sine', to: 240 + k * k * 560 }); }
  /** A slow lyre over a drone, thinner and darker when people fear you. */
  update(o: { rain: number; wind: number; crowd: number; mood: number; paused: boolean; near?: boolean }) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; this.mood = o.mood; this.rain.gain.setTargetAtTime(o.rain * 0.11, t, o.near ? 0.05 : 0.4); this.wind.gain.setTargetAtTime(0.02 + o.wind * 0.07, t, 0.6); this.crowd.gain.setTargetAtTime(o.crowd * 0.035, t, 0.6);
    while (this.nextNote < t + 0.3) {
      const n = this.nextNote, b = this.bar++, chord = [0, 3, 4, 2][Math.floor(b / 16) % 4] - (o.mood < -0.15 ? 2 : 0);
      if (b % 16 === 0) for (const k of [0, 4]) this.tone(this.deg(chord + k - 14), n, 6.2, 0.13, { bus: 'music', attack: 1.6 }); if (b % 16 === 8) this.tone(this.deg(chord - 7), n, 4, 0.07, { bus: 'music', attack: 1.2 });
      if (Math.random() < (b % 4 === 0 ? 0.7 : 0.34)) { const deg = chord + [0, 2, 4, 7, 9, 5][Math.floor(Math.random() * 6)], pan = Math.random() * 0.8 - 0.4; this.tone(this.deg(deg), n, 1.9, 0.09, { type: 'triangle', bus: 'music', attack: 0.004, pan }); this.tone(this.deg(deg) * 2, n, 0.7, 0.022, { bus: 'music', pan }); }
      this.nextNote += 0.42;
    }
  }
}
