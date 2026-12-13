/**
 * Strictly opt-in Web Audio engine (100% silent — zero AudioContext created —
 * unless the user explicitly enables SFX or Music).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;

  public enabled = false;
  public musicEnabled = false;
  private initialized = false;

  private musicStep = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;

  private readonly chords: number[][] = [
    [293.66, 369.99, 440.0, 554.37],
    [246.94, 293.66, 369.99, 440.0],
    [196.0, 246.94, 293.66, 369.99],
    [220.0, 277.18, 329.63, 440.0],
  ];
  private readonly bassRoots = [73.42, 61.74, 98.0, 110.0];
  private readonly leadScale = [587.33, 659.25, 739.99, 880.0, 987.77];

  public unlock(): void {
    // Do NOT create or start any AudioContext while both SFX and Music are off!
    if (!this.enabled && !this.musicEnabled) return;
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.enabled ? 0.45 : 0;
    this.sfxGain.connect(this.ctx.destination);

    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 2600;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.28 : 0;
    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.ctx.destination);

    this.initialized = true;
    this.startMusicScheduler();
  }

  public dispose(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) this.unlock();
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(on ? 0.45 : 0, this.ctx.currentTime, 0.03);
    }
    if (!this.enabled && !this.musicEnabled) {
      this.dispose();
    }
  }

  public setMusicEnabled(on: boolean): void {
    this.musicEnabled = on;
    if (on) this.unlock();
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.28 : 0, this.ctx.currentTime, 0.04);
    }
    if (!this.enabled && !this.musicEnabled) {
      this.dispose();
    }
  }

  private startMusicScheduler(): void {
    if (!this.ctx || this.schedulerId !== null) return;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    const stepDur = 60 / 116 / 4;

    this.schedulerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      while (this.nextStepTime < this.ctx.currentTime + 0.14) {
        if (this.musicEnabled) {
          this.scheduleMusicStep(this.musicStep, this.nextStepTime, stepDur);
        }
        this.nextStepTime += stepDur;
        this.musicStep = (this.musicStep + 1) % 64;
      }
    }, 35);
  }

  private scheduleMusicStep(step: number, t: number, stepDur: number): void {
    if (!this.ctx || !this.musicFilter) return;
    const bar = Math.floor(step / 16);
    const s = step % 16;

    if (s === 0 || s === 6 || s === 10) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      g.gain.setValueAtTime(0.36, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(this.musicFilter);
      osc.start(t);
      osc.stop(t + 0.17);
    }

    if (s === 0 || s === 6 || s === 8 || s === 12) {
      const root = this.bassRoots[bar];
      const freq = s === 12 ? root * 1.5 : root;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.6);
      osc.connect(g);
      g.connect(this.musicFilter);
      osc.start(t);
      osc.stop(t + stepDur * 2.7);
    }

    if (s === 0 || s === 10) {
      const chord = this.chords[bar];
      const dur = s === 0 ? stepDur * 9 : stepDur * 5;
      chord.forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.052, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(this.musicFilter!);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    }

    const arpPattern: Record<number, number> = { 2: 0, 5: 2, 8: 3, 11: 4, 14: 2 };
    const noteIdx = arpPattern[s];
    if (noteIdx !== undefined) {
      const freq = this.leadScale[(noteIdx + bar) % this.leadScale.length];
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.4);
      osc.connect(g);
      g.connect(this.musicFilter);
      osc.start(t);
      osc.stop(t + stepDur * 2.5);
    }
  }

  public updateContinuous(
    _speedMs: number,
    _grounded: boolean,
    _pedaling: boolean,
    _drifting: boolean
  ): void {
    // Strictly no continuous sound effects
  }

  public playLanding(intensity: number, stomped: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + intensity * 40, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    g.gain.setValueAtTime(Math.min(0.55, 0.2 + intensity * 0.35), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
    if (stomped) this.playStompChime();
  }

  public playPop(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playTrickCue(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  private playStompChime(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.08, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.24);
    });
  }

  public playCrash(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }
}
