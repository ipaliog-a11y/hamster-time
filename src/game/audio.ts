/**
 * 100% Procedural Web Audio API sound synthesizer for Nibbles & Nook.
 * Produces expressive hamster chirps, happy trills, crunchy treat nibbles,
 * gentle water sips, wooden wheel clicks, coin chimes, and tactile wood placement thuds.
 */
class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastChirpTime = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopVinylMusic();
    } else if (this.musicWanted && this.gestureHooked && !this.musicMuted) {
      this.startVinylMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Cute rising harmonic hamster chirp / happy squeak when petted.
   */
  public playHappyChirp(streak = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastChirpTime < 0.14) return;
    this.lastChirpTime = now;

    const pitchBoost = Math.min(streak, 8) * 32;
    const baseFreq = 1220 + pitchBoost + (Math.random() - 0.5) * 140;

    // Two quick musical chirps
    const notes = streak >= 3 ? [0, 0.095] : [0];
    notes.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      const f0 = baseFreq * (idx === 0 ? 1.0 : 1.18);
      osc.frequency.setValueAtTime(f0, now + offset);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.42, now + offset + 0.06);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.18, now + offset + 0.11);

      filter.type = 'lowpass';
      filter.frequency.value = 3400;

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.11, now + offset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.125);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  /**
   * Soft vibrating purr trill on gentle stroking.
   */
  public playSoftPurr(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(510, now + 0.24);

    lfo.frequency.value = 26;
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.3);
    lfo.stop(now + 0.3);
  }

  /**
   * Crisp miniature crunching nibbles when eating a treat.
   */
  public playNibbleCrunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1850 + Math.random() * 650;
    band.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    src.connect(band);
    band.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /**
   * Gentle water droplet sip sound.
   */
  public playWaterSip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Soft parabolic treat toss pop.
   */
  public playTossPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.075);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Warm coin earned chime (marimba-like harmonic pair).
   */
  public playCoinChime(big = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = big ? [784, 988, 1175, 1568] : [880, 1318];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  /**
   * Tactile wooden click for exercise wheel cadence or furniture snap placement.
   */
  public playWoodTap(pitch = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(95 * pitch, now + 0.055);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * Gentle descending cozy sigh when curling up for a nap.
   */
  public playSleepySigh(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.35);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /**
   * Soft, cute two-tone miniature ambulance chime (wee-woo).
   */
  public playAmbulanceChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const tones = [
      { freq: 660, start: 0, dur: 0.2 },
      { freq: 520, start: 0.22, dur: 0.22 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.0001, now + t.start);
      gain.gain.linearRampToValueAtTime(0.06, now + t.start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
  }

  /**
   * Soft worried whimper when the hamster gets sick.
   */
  public playSickWhimper(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(350, now + 0.46);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  /**
   * Soft feathery brush rustle during face-wash grooming.
   */
  public playGroomRustle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3100 + Math.random() * 600;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /**
   * Cozy rising-then-falling wake-up yawn & stretch sigh.
   */
  public playYawnSigh(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.52);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  /**
   * Short inquisitive upward squeak when freezing in Meerkat alert pose.
   */
  public playCuriousSqueak(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastChirpTime < 0.16) return;
    this.lastChirpTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1080, now);
    osc.frequency.exponentialRampToValueAtTime(1640, now + 0.075);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Fine grainy sand swish when rolling in or sifting the sand bath.
   */
  public playSandRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.linearRampToValueAtTime(3800, now + 0.15);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /**
   * Crisp woody gnawing crackle for applewood twigs and millet sprays.
   */
  public playGnawCrunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1350 + Math.random() * 550;
    band.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(band);
    band.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /**
   * Background theme "Hamster Wheel Hop" (duskyTrellis, flowmusic.app). Loops; the
   * Vinyl Hi-Fi toggles it. Auto-starts on the first user gesture (browser autoplay policy).
   */
  private track: HTMLAudioElement | null = null;
  private trackIndex = 0;
  private musicWanted = true;
  private musicMuted =
    typeof localStorage !== 'undefined' && localStorage.getItem('musicMuted') === '1';
  private gestureHooked = false;
  private static readonly TRACKS = [
    { title: 'Hamster Wheel Hop', file: 'audio/theme.m4a' },
    { title: 'Cheeky Pouch', file: 'audio/theme2.m4a' },
  ];

  private getTrack(): HTMLAudioElement {
    if (!this.track) {
      const a = new Audio();
      a.volume = 0.35;
      a.preload = 'auto';
      a.addEventListener('ended', () => this.nextTrack());
      this.track = a;
      this.loadCurrent();
    }
    return this.track;
  }

  private loadCurrent(): void {
    if (!this.track) return;
    this.track.src = `${import.meta.env.BASE_URL}${CozyAudioEngine.TRACKS[this.trackIndex].file}`;
  }

  private canPlayMusic(): boolean {
    return !this.muted && !this.musicMuted;
  }

  public getTrackTitle(): string {
    return CozyAudioEngine.TRACKS[this.trackIndex].title;
  }

  public nextTrack(): string {
    this.trackIndex = (this.trackIndex + 1) % CozyAudioEngine.TRACKS.length;
    const t = this.getTrack();
    this.loadCurrent();
    if (this.musicWanted && this.canPlayMusic()) t.play().catch(() => {});
    return this.getTrackTitle();
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMusicMuted(m: boolean): void {
    this.musicMuted = m;
    try {
      localStorage.setItem('musicMuted', m ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (m) this.track?.pause();
    else if (this.musicWanted && this.gestureHooked) this.startVinylMusic();
  }

  public startVinylMusic(): void {
    this.musicWanted = true;
    if (!this.canPlayMusic()) return;
    this.getTrack().play().catch(() => {});
  }

  public stopVinylMusic(): void {
    this.track?.pause();
  }

  public isVinylPlaying(): boolean {
    return !!this.track && !this.track.paused;
  }

  public toggleVinylMusic(): boolean {
    if (this.isVinylPlaying()) {
      this.musicWanted = false;
      this.stopVinylMusic();
      return false;
    }
    if (!this.canPlayMusic()) return false;
    this.startVinylMusic();
    return true;
  }

  /** Begin background music on first interaction. */
  public autoStartOnGesture(): void {
    if (this.gestureHooked || typeof window === 'undefined') return;
    this.gestureHooked = true;
    const go = () => {
      if (this.musicWanted && this.canPlayMusic()) this.startVinylMusic();
      if (this.isVinylPlaying()) {
        window.removeEventListener('pointerdown', go);
        window.removeEventListener('keydown', go);
      }
    };
    window.addEventListener('pointerdown', go);
    window.addEventListener('keydown', go);
  }

  /**
   * Crisp two-stage vintage camera shutter click for Photo Mode snapshots.
   */
  public playCameraShutter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Two crisp mechanical clicks (curtain open + close)
    const clicks = [
      { offset: 0, dur: 0.028, freq: 2600, amp: 0.14 },
      { offset: 0.048, dur: 0.036, freq: 1950, amp: 0.11 },
    ];

    for (const c of clicks) {
      const bufferSize = Math.floor(ctx.sampleRate * c.dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.pow(1 - i / bufferSize, 2.4);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = c.freq;
      filter.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(c.amp, now + c.offset);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + c.offset + c.dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + c.offset);
    }

    // Subtle tactile body thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
    oscGain.gain.setValueAtTime(0.07, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
}

export const cozyAudio = new CozyAudioEngine();
cozyAudio.autoStartOnGesture();
