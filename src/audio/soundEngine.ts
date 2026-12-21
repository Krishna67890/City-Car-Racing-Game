export type UiSoundType = 'hover' | 'click' | 'confirm' | 'back' | 'error';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicRunning = false;
  private musicTimer: number | null = null;
  private chordIndex = 0;

  // Preloaded car audio clips with WebAudio synth fallback
  private buffers = new Map<string, AudioBuffer>();
  private loadingBuffers = false;

  private idleSource: AudioBufferSourceNode | null = null;
  private idleGain: GainNode | null = null;
  private revSource: AudioBufferSourceNode | null = null;
  private revGain: GainNode | null = null;

  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private musicVolume = 0.6;
  private sfxVolume = 0.8;
  private adMuted = false;
  private focusMuted = false;
  private manualMuted = false;

  private isEffectivelyMuted(): boolean {
    return this.adMuted || this.focusMuted || this.manualMuted;
  }

  private syncContextSuspendState(): void {
    if (!this.ctx) return;
    const muted = this.isEffectivelyMuted();
    if (muted && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (!muted && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private applyEffectiveVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const muted = this.isEffectivelyMuted();
    const targetMusic = muted ? 0 : this.musicVolume * 0.22;
    const targetSfx = muted ? 0 : this.sfxVolume;
    this.musicGain.gain.setTargetAtTime(targetMusic, this.ctx.currentTime, 0.03);
    this.sfxGain.gain.setTargetAtTime(targetSfx, this.ctx.currentTime, 0.03);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      const muted = this.isEffectivelyMuted();
      this.musicGain.gain.value = muted ? 0 : this.musicVolume * 0.22;
      this.sfxGain.gain.value = muted ? 0 : this.sfxVolume;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' && !this.isEffectivelyMuted()) {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private async preloadUnityAudio(ctx: AudioContext): Promise<void> {
    if (this.loadingBuffers) return;
    this.loadingBuffers = true;
    const base = import.meta.env.BASE_URL || '/';
    const files: Array<[string, string]> = [
      ['start', `${base}unity-assets/audio/CarStart.mp3`],
      ['impact', `${base}unity-assets/audio/CarStart2.mp3`],
      ['idle', `${base}unity-assets/audio/idle.wav`],
      ['rev', `${base}unity-assets/audio/low_on.wav`],
      ['coast', `${base}unity-assets/audio/low_off.wav`],
    ];
    await Promise.all(
      files.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await ctx.decodeAudioData(arr);
          this.buffers.set(key, buf);
        } catch {
          // Fall back to WebAudio synth
        }
      }),
    );
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    void this.preloadUnityAudio(ctx);
    if (!this.musicRunning) {
      this.startAmbientMusic();
    }
  }

  public setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.applyEffectiveVolumes();
    this.syncContextSuspendState();
  }

  public setFocusMuted(muted: boolean): void {
    this.focusMuted = muted;
    this.applyEffectiveVolumes();
    this.syncContextSuspendState();
  }

  public setManualMuted(muted: boolean): void {
    this.manualMuted = muted;
    this.applyEffectiveVolumes();
    this.syncContextSuspendState();
  }

  public isManualMuted(): boolean {
    return this.manualMuted;
  }

  public isAudioMuted(): boolean {
    return this.isEffectivelyMuted();
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.applyEffectiveVolumes();
  }

  public startAmbientMusic(): void {
    if (this.musicRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.musicRunning = true;

    const chords = [
      [110.0, 130.81, 164.81, 220.0],
      [87.31, 110.0, 130.81, 174.61],
      [130.81, 164.81, 196.0, 261.63],
      [98.0, 123.47, 146.83, 196.0],
    ];

    const playChord = () => {
      if (!this.musicRunning || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const chord = chords[this.chordIndex % chords.length];
      this.chordIndex++;

      for (let i = 0; i < chord.length; i++) {
        const osc = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(chord[i] * (i % 2 === 0 ? 1.002 : 0.998), now);
        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.linearRampToValueAtTime(0.085, now + 1.1);
        padGain.gain.linearRampToValueAtTime(0.06, now + 3.0);
        padGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        osc.connect(padGain);
        padGain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 4.5);
      }

      this.musicTimer = window.setTimeout(playChord, 3800);
    };

    playChord();
  }

  public playUi(sound: UiSoundType): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const map: Record<UiSoundType, number[]> = {
      hover: [1320],
      click: [880, 1420],
      confirm: [660, 990],
      back: [580, 400],
      error: [220, 175],
    };

    const notes = map[sound];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = sound === 'error' ? 'sawtooth' : 'sine';
      const start = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(sound === 'hover' ? 0.08 : 0.14, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.085);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.09);
    });
  }

  public playCountdownBeep(isGo: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 1046.5 : 523.25, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.36 : 0.18));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.38 : 0.2));
  }

  public playCoinPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playImpact(strength01: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const buf = this.buffers.get('impact');
    if (buf) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      g.gain.value = 0.45 * Math.max(0.2, Math.min(1, strength01));
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.22 * Math.max(0.2, Math.min(1, strength01)), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public startEngine(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    void this.preloadUnityAudio(ctx);

    if (this.idleSource || this.engineOscA) return;

    const startBuf = this.buffers.get('start');
    if (startBuf) {
      const s = ctx.createBufferSource();
      const g = ctx.createGain();
      s.buffer = startBuf;
      g.gain.value = 0.45;
      s.connect(g);
      g.connect(this.sfxGain);
      s.start();
    }

    const idleBuf = this.buffers.get('idle');
    const revBuf = this.buffers.get('rev');
    if (idleBuf && revBuf) {
      this.idleSource = ctx.createBufferSource();
      this.idleSource.buffer = idleBuf;
      this.idleSource.loop = true;
      this.idleGain = ctx.createGain();
      this.idleGain.gain.value = 0.35;
      this.idleSource.connect(this.idleGain);
      this.idleGain.connect(this.sfxGain);
      this.idleSource.start();

      this.revSource = ctx.createBufferSource();
      this.revSource.buffer = revBuf;
      this.revSource.loop = true;
      this.revGain = ctx.createGain();
      this.revGain.gain.value = 0.02;
      this.revSource.connect(this.revGain);
      this.revGain.connect(this.sfxGain);
      this.revSource.start();
      return;
    }

    // Fallback oscillator engine
    this.engineOscA = ctx.createOscillator();
    this.engineOscB = ctx.createOscillator();
    this.engineFilter = ctx.createBiquadFilter();
    this.engineGain = ctx.createGain();

    this.engineOscA.type = 'sawtooth';
    this.engineOscB.type = 'triangle';
    this.engineOscA.frequency.value = 52;
    this.engineOscB.frequency.value = 104;

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 280;
    this.engineFilter.Q.value = 2.4;
    this.engineGain.gain.value = 0.001;

    this.engineOscA.connect(this.engineFilter);
    this.engineOscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOscA.start();
    this.engineOscB.start();
  }

  public updateEngine(speedRatio: number, throttle01: number, braking: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const load = Math.max(0, Math.min(1, throttle01 * 0.65 + speedRatio * 0.6));

    if (this.idleGain && this.revGain && this.revSource) {
      this.idleGain.gain.setTargetAtTime(0.36 * (1 - load * 0.68), now, 0.06);
      this.revGain.gain.setTargetAtTime(0.04 + load * 0.48, now, 0.06);
      this.revSource.playbackRate.setTargetAtTime(0.82 + speedRatio * 0.45, now, 0.06);
      return;
    }

    if (!this.engineOscA || !this.engineOscB || !this.engineFilter || !this.engineGain) {
      return;
    }
    const baseFreq = 46 + speedRatio * 105 + throttle01 * 24;
    this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + load * 780, now, 0.07);
    const targetVol = braking ? 0.055 : 0.045 + load * 0.095;
    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
  }

  public stopEngine(): void {
    if (this.idleSource) {
      try {
        this.idleSource.stop();
        this.idleSource.disconnect();
      } catch {
        // ignore
      }
      this.idleSource = null;
    }
    if (this.revSource) {
      try {
        this.revSource.stop();
        this.revSource.disconnect();
      } catch {
        // ignore
      }
      this.revSource = null;
    }
    this.idleGain?.disconnect();
    this.revGain?.disconnect();
    this.idleGain = null;
    this.revGain = null;

    if (this.engineOscA) {
      try {
        this.engineOscA.stop();
        this.engineOscA.disconnect();
      } catch {
        // ignore
      }
      this.engineOscA = null;
    }
    if (this.engineOscB) {
      try {
        this.engineOscB.stop();
        this.engineOscB.disconnect();
      } catch {
        // ignore
      }
      this.engineOscB = null;
    }
    this.engineFilter?.disconnect();
    this.engineGain?.disconnect();
    this.engineFilter = null;
    this.engineGain = null;
  }

  public dispose(): void {
    this.musicRunning = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopEngine();
  }
}

export const soundEngine = new SoundEngine();
