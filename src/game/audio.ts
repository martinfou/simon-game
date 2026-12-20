import type { MusicTrackId } from './types';

export interface TrackMeta {
  id: MusicTrackId;
  en: string;
  fr: string;
}

export const MUSIC_TRACKS: TrackMeta[] = [
  { id: 'auto', en: 'Auto', fr: 'Auto' },
  { id: 'sketchbook', en: 'Music-Box Waltz', fr: 'Valse Boîte à Musique' },
  { id: 'arcade', en: '8-Bit Arcade', fr: 'Arcade 8-Bit' },
  { id: 'boss', en: 'Dark Boss Metal', fr: 'Boss Métal' },
  { id: 'christmas', en: 'Jingle Bells 8-Bit', fr: 'Noël 8-Bit' },
  { id: 'chillwave', en: '80s Outrun Synth', fr: 'Synthwave 80s' },
  { id: 'cyberpunk', en: 'Cyberpunk Chase', fr: 'Poursuite Cyber' },
  { id: 'pirate', en: 'Sky Pirate Jig', fr: 'Pirate des Nuages' },
  { id: 'dungeon', en: 'Haunted Castle', fr: 'Château Hanté' },
  { id: 'funk', en: 'Neon Disco Funk', fr: 'Funk Néon' },
  { id: 'heroic', en: 'Anime Hero Theme', fr: 'Thème Héroïque' },
];

type ResolvedTrack = Exclude<MusicTrackId, 'auto'>;

interface TrackPattern {
  tempoMs: number;
  bass: number[];
  lead: number[];
  arp: number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  drumStyle: 'none' | 'arcade' | 'metal' | 'sleigh' | 'outrun' | 'club' | 'march' | 'disco';
}

const PATTERNS: Record<ResolvedTrack, TrackPattern> = {
  // 3/4 nostalgic Music-Box Waltz in F Major (gentle, slow, zero drums)
  sketchbook: {
    tempoMs: 310,
    bass: [174.61, 0, 0, 130.81, 0, 0, 146.83, 0, 0, 116.54, 0, 0],
    lead: [698.46, 880.0, 1046.5, 932.33, 880.0, 783.99, 698.46, 587.33, 698.46, 783.99, 659.25, 523.25],
    arp: [349.23, 440.0, 523.25, 261.63, 392.0, 523.25, 293.66, 349.23, 440.0, 233.08, 293.66, 349.23],
    leadWave: 'sine',
    bassWave: 'triangle',
    arpWave: 'sine',
    drumStyle: 'none',
  },
  // Fast upbeat 8-bit chiptune in E Minor
  arcade: {
    tempoMs: 130,
    bass: [164.81, 0, 164.81, 196.0, 146.83, 0, 146.83, 164.81, 130.81, 0, 130.81, 146.83, 123.47, 146.83, 164.81, 196.0],
    lead: [659.25, 783.99, 987.77, 0, 880.0, 783.99, 659.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 587.33, 493.88, 0],
    arp: [329.63, 392.0, 493.88, 659.25, 293.66, 369.99, 440.0, 587.33],
    leadWave: 'square',
    bassWave: 'square',
    arpWave: 'triangle',
    drumStyle: 'arcade',
  },
  // Heavy fast D Phrygian Boss Metal with double-kick drums
  boss: {
    tempoMs: 112,
    bass: [73.42, 73.42, 77.78, 73.42, 73.42, 92.5, 87.31, 77.78, 73.42, 73.42, 110.0, 103.83, 98.0, 87.31, 77.78, 73.42],
    lead: [293.66, 0, 311.13, 293.66, 440.0, 0, 415.3, 311.13, 293.66, 349.23, 311.13, 293.66, 261.63, 293.66, 0, 0],
    arp: [146.83, 220.0, 155.56, 220.0, 146.83, 207.65, 174.61, 155.56],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'sawtooth',
    drumStyle: 'metal',
  },
  // Bright Jingle Bells 8-Bit in G Major with sleigh bells
  christmas: {
    tempoMs: 162,
    bass: [196.0, 0, 146.83, 0, 196.0, 0, 146.83, 0, 130.81, 0, 196.0, 0, 146.83, 164.81, 196.0, 0],
    lead: [493.88, 0, 493.88, 0, 493.88, 0, 0, 0, 493.88, 0, 493.88, 0, 493.88, 0, 0, 0, 493.88, 0, 587.33, 0, 392.0, 0, 440.0, 0, 493.88, 0, 0, 0, 0, 0, 0, 0],
    arp: [783.99, 987.77, 1174.66, 987.77, 523.25, 659.25, 783.99, 659.25],
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'sine',
    drumStyle: 'sleigh',
  },
  // Driving 80s Outrun Synthwave in F# Minor (pulsing 8th bass + gated snare)
  chillwave: {
    tempoMs: 148,
    bass: [92.5, 92.5, 92.5, 92.5, 92.5, 92.5, 92.5, 92.5, 73.42, 73.42, 73.42, 73.42, 82.41, 82.41, 82.41, 82.41],
    lead: [739.99, 0, 0, 659.25, 554.37, 0, 493.88, 0, 587.33, 0, 659.25, 0, 739.99, 0, 880.0, 0],
    arp: [369.99, 440.0, 554.37, 739.99, 554.37, 440.0, 369.99, 440.0, 293.66, 369.99, 440.0, 587.33, 329.63, 415.3, 493.88, 659.25],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'triangle',
    drumStyle: 'outrun',
  },
  // Gritty fast C Minor Cyberpunk club chase
  cyberpunk: {
    tempoMs: 118,
    bass: [65.41, 0, 65.41, 77.78, 65.41, 0, 98.0, 87.31, 65.41, 0, 65.41, 77.78, 116.54, 98.0, 77.78, 65.41],
    lead: [523.25, 0, 622.25, 523.25, 0, 466.16, 523.25, 0, 783.99, 0, 698.46, 622.25, 523.25, 0, 466.16, 0],
    arp: [261.63, 311.13, 392.0, 311.13, 233.08, 311.13, 392.0, 466.16],
    leadWave: 'square',
    bassWave: 'sawtooth',
    arpWave: 'square',
    drumStyle: 'club',
  },
  // Bouncy 6/8 D Dorian Sky Pirate Jig
  pirate: {
    tempoMs: 152,
    bass: [146.83, 0, 220.0, 146.83, 0, 220.0, 130.81, 0, 196.0, 146.83, 0, 220.0],
    lead: [587.33, 659.25, 698.46, 880.0, 698.46, 659.25, 523.25, 587.33, 659.25, 587.33, 440.0, 0],
    arp: [293.66, 349.23, 440.0, 261.63, 329.63, 392.0],
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'sine',
    drumStyle: 'march',
  },
  // Spooky Castlevania-style B Harmonic Minor Haunted Castle
  dungeon: {
    tempoMs: 185,
    bass: [123.47, 0, 123.47, 0, 130.81, 0, 116.54, 0, 123.47, 0, 146.83, 0, 138.59, 0, 116.54, 0],
    lead: [493.88, 587.33, 739.99, 698.46, 587.33, 493.88, 466.16, 587.33, 493.88, 739.99, 932.33, 739.99, 698.46, 587.33, 466.16, 493.88],
    arp: [246.94, 293.66, 369.99, 466.16, 369.99, 293.66, 246.94, 233.08],
    leadWave: 'square',
    bassWave: 'sawtooth',
    arpWave: 'square',
    drumStyle: 'none',
  },
  // Groovy A Dorian Neon Disco Funk with octave slap bass
  funk: {
    tempoMs: 140,
    bass: [110.0, 220.0, 0, 110.0, 130.81, 0, 146.83, 164.81, 110.0, 220.0, 0, 164.81, 146.83, 130.81, 98.0, 110.0],
    lead: [440.0, 0, 523.25, 0, 659.25, 587.33, 523.25, 0, 440.0, 659.25, 0, 783.99, 659.25, 0, 587.33, 523.25],
    arp: [440.0, 0, 523.25, 659.25, 0, 587.33, 440.0, 0],
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    arpWave: 'square',
    drumStyle: 'disco',
  },
  // Soaring B-flat Major Heroic Anime Opening Theme
  heroic: {
    tempoMs: 124,
    bass: [116.54, 116.54, 146.83, 174.61, 130.81, 130.81, 155.56, 196.0, 155.56, 155.56, 174.61, 146.83, 130.81, 146.83, 174.61, 233.08],
    lead: [466.16, 587.33, 698.46, 0, 932.33, 880.0, 783.99, 698.46, 622.25, 698.46, 783.99, 0, 880.0, 932.33, 1046.5, 0],
    arp: [233.08, 293.66, 349.23, 466.16, 261.63, 311.13, 392.0, 523.25],
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'triangle',
    drumStyle: 'arcade',
  },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private selectedTrack: MusicTrackId = 'auto';
  private contextMode: 'menu' | 'action' | 'christmas' = 'menu';
  private activeResolved: ResolvedTrack | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    } else {
      this.syncMusic();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setTrack(track: MusicTrackId): void {
    this.selectedTrack = track;
    this.syncMusic(true);
  }

  getTrack(): MusicTrackId {
    return this.selectedTrack;
  }

  getResolvedTrack(): ResolvedTrack {
    if (this.selectedTrack !== 'auto') return this.selectedTrack;
    if (this.contextMode === 'christmas') return 'christmas';
    if (this.contextMode === 'action') return 'arcade';
    return 'sketchbook';
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.09,
    slideTo?: number,
    delay = 0
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume = 0.07, filterFreq = 1400): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  playJump(): void {
    this.tone(240, 0.14, 'triangle', 0.11, 520);
  }

  playStepNote(stepIndex: number): void {
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, stepIndex))];
    this.tone(freq, 0.16, 'sine', 0.12, freq * 1.03);
  }

  playDash(): void {
    this.noise(0.11, 0.09);
    this.tone(420, 0.1, 'sawtooth', 0.06, 140);
  }

  playSlash(hero: 'reaper' | 'angel' | 'flame'): void {
    if (hero === 'reaper') {
      this.tone(190, 0.14, 'sawtooth', 0.08, 75);
      this.noise(0.1, 0.06);
    } else if (hero === 'angel') {
      this.tone(660, 0.12, 'triangle', 0.08, 990);
      this.tone(880, 0.14, 'sine', 0.05, 1320, 0.02);
    } else {
      this.tone(360, 0.09, 'square', 0.06, 620);
      this.noise(0.07, 0.06);
    }
  }

  playSpecial(): void {
    this.tone(520, 0.22, 'sawtooth', 0.09, 880);
    this.tone(780, 0.24, 'triangle', 0.07, 1180, 0.05);
  }

  playHit(heavy = false): void {
    this.noise(heavy ? 0.15 : 0.09, heavy ? 0.14 : 0.09);
    this.tone(heavy ? 115 : 170, heavy ? 0.18 : 0.11, 'sawtooth', heavy ? 0.15 : 0.1, 48);
  }

  playPencilClick(): void {
    this.noise(0.05, 0.06);
    this.tone(520, 0.06, 'triangle', 0.07, 740);
  }

  playRevealTear(): void {
    this.noise(0.35, 0.13);
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, i) => {
      this.tone(f, 0.28, 'triangle', 0.09, f * 1.04, i * 0.06);
    });
  }

  playBossAlert(): void {
    this.tone(180, 0.22, 'sawtooth', 0.11, 140);
    this.tone(220, 0.28, 'sawtooth', 0.12, 110, 0.22);
  }

  playVictory(christmas = false): void {
    const notes = christmas
      ? [329.63, 329.63, 329.63, 329.63, 329.63, 329.63, 329.63, 392.0, 261.63, 293.66, 329.63]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.11, undefined, idx * 0.11);
    });
  }

  startMusic(mode: 'menu' | 'action' | 'christmas'): void {
    this.contextMode = mode;
    this.syncMusic();
  }

  private syncMusic(forceRestart = false): void {
    if (this.muted) {
      this.stopMusic();
      return;
    }
    const resolved = this.getResolvedTrack();
    if (!forceRestart && this.activeResolved === resolved && this.bgmTimer !== null) return;

    this.stopMusic();
    this.activeResolved = resolved;
    this.bgmStep = 0;

    const pat = PATTERNS[resolved];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.bgmStep;

      const b = pat.bass[step % pat.bass.length];
      if (b > 0) {
        this.tone(b, pat.tempoMs * 0.0009, pat.bassWave, resolved === 'boss' ? 0.05 : 0.036);
      }

      const l = pat.lead[step % pat.lead.length];
      if (l > 0) {
        this.tone(l, pat.tempoMs * 0.0011, pat.leadWave, resolved === 'sketchbook' ? 0.045 : 0.03);
      }

      const a = pat.arp[step % pat.arp.length];
      if (a > 0) {
        this.tone(a, pat.tempoMs * 0.00075, pat.arpWave, resolved === 'chillwave' ? 0.024 : 0.018);
      }

      if (pat.drumStyle === 'arcade') {
        if (step % 4 === 0) this.tone(130, 0.08, 'sine', 0.065, 42);
        if (step % 4 === 2) this.noise(0.06, 0.05, 2200); // Snare
        if (step % 2 === 1) this.noise(0.025, 0.02, 5800); // Hat
      } else if (pat.drumStyle === 'metal') {
        if (step % 2 === 0) this.tone(110, 0.07, 'sine', 0.075, 36); // Double kick!
        if (step % 4 === 2) this.noise(0.08, 0.075, 1600); // Heavy snare
      } else if (pat.drumStyle === 'sleigh') {
        if (step % 4 === 0) this.tone(120, 0.08, 'sine', 0.05, 48);
        this.noise(0.04, step % 2 === 0 ? 0.038 : 0.022, 7600); // Sparkling sleigh bells!
      } else if (pat.drumStyle === 'outrun') {
        if (step % 4 === 0) this.tone(105, 0.11, 'sine', 0.075, 34); // Deep 80s kick
        if (step % 8 === 4) this.noise(0.14, 0.08, 1200); // Big gated 80s snare!
        if (step % 2 === 1) this.noise(0.03, 0.022, 6200);
      } else if (pat.drumStyle === 'club') {
        if (step % 4 === 0) this.tone(125, 0.1, 'sine', 0.085, 32); // Four-on-the-floor punchy kick
        if (step % 4 === 2) this.noise(0.045, 0.045, 7200); // Crisp open hat on offbeat
      } else if (pat.drumStyle === 'march') {
        if (step % 6 === 0) this.tone(115, 0.09, 'sine', 0.065, 45);
        if (step % 6 === 3) this.noise(0.06, 0.055, 2100); // Snare on 4th beat of 6/8 jig
      } else if (pat.drumStyle === 'disco') {
        if (step % 4 === 0) this.tone(120, 0.09, 'sine', 0.075, 38);
        if (step % 4 === 2) this.noise(0.07, 0.06, 2600); // Clap/snare
        if (step % 2 === 1) this.noise(0.03, 0.032, 6600); // Disco hi-hat groove
      }

      this.bgmStep++;
    }, pat.tempoMs);
  }

  stopMusic(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.activeResolved = null;
  }
}
