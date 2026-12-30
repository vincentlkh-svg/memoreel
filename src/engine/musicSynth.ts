import type { BuiltinTrackId } from '../types';

export interface BuiltinTrackMeta {
  id: BuiltinTrackId;
  name: string;
  mood: string;
  category: 'upbeat' | 'gentle';
  bpm: number;
  duration: number; // seamless loop duration in seconds
  accentColor: string;
}

export const BUILTIN_TRACKS: BuiltinTrackMeta[] = [
  // Upbeat / Cheerful tracks first (6 tracks)
  {
    id: 'happy-ukulele',
    name: '夏日烏克麗麗・輕快陽光',
    mood: '輕快陽光',
    category: 'upbeat',
    bpm: 112,
    duration: 17.143,
    accentColor: '#F59E0B',
  },
  {
    id: 'weekend-pop',
    name: '週末好心情・輕快流行',
    mood: '歡樂流行',
    category: 'upbeat',
    bpm: 118,
    duration: 16.271,
    accentColor: '#3B82F6',
  },
  {
    id: 'sunny-travel',
    name: '晴日漫遊・輕快旅拍',
    mood: '輕快旅拍',
    category: 'upbeat',
    bpm: 104,
    duration: 18.462,
    accentColor: '#0EA5E9',
  },
  {
    id: 'city-breeze',
    name: '城市散步・活力節奏',
    mood: '都市活力',
    category: 'upbeat',
    bpm: 110,
    duration: 17.455,
    accentColor: '#10B981',
  },
  {
    id: 'morning-sparkle',
    name: '晨間微光・跳躍鋼琴',
    mood: '清新雀躍',
    category: 'upbeat',
    bpm: 122,
    duration: 15.738,
    accentColor: '#F97316',
  },
  {
    id: 'picnic-whistle',
    name: '野餐時光・清新民謠',
    mood: '田園愉快',
    category: 'upbeat',
    bpm: 108,
    duration: 17.778,
    accentColor: '#22C55E',
  },
  // Warm / Gentle tracks (4 tracks)
  {
    id: 'warm-piano',
    name: '晨光微風・溫馨鋼琴',
    mood: '溫馨療癒',
    category: 'gentle',
    bpm: 76,
    duration: 25.263,
    accentColor: '#E07A5F',
  },
  {
    id: 'acoustic-breeze',
    name: '午後木結他・柔和民謠',
    mood: '柔和自然',
    category: 'gentle',
    bpm: 86,
    duration: 22.326,
    accentColor: '#14B8A6',
  },
  {
    id: 'nostalgic-lofi',
    name: '舊日時光・懷舊 Lo-fi',
    mood: '復古懷舊',
    category: 'gentle',
    bpm: 74,
    duration: 25.946,
    accentColor: '#8B5CF6',
  },
  {
    id: 'gentle-strings',
    name: '歲月星河・浪漫弦樂',
    mood: '浪漫電影感',
    category: 'gentle',
    bpm: 68,
    duration: 28.235,
    accentColor: '#EC4899',
  },
];

const renderedCache = new Map<BuiltinTrackId, AudioBuffer>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createReverbImpulse(ctx: BaseAudioContext, duration = 1.8, decay = 2.8): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env * 0.42;
    }
  }
  return impulse;
}

function scheduleSoftPianoNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.22
) {
  const freq = midiToFreq(midi);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq, startTime);
  osc2.frequency.setValueAtTime(freq * 2, startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(3000, freq * 5.2), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.6), startTime + duration);

  const gain1 = ctx.createGain();
  const gain2 = ctx.createGain();
  gain1.gain.setValueAtTime(0.0001, startTime);
  gain1.gain.linearRampToValueAtTime(velocity, startTime + 0.02);
  gain1.gain.exponentialRampToValueAtTime(velocity * 0.36, startTime + duration * 0.55);
  gain1.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.14);

  gain2.gain.setValueAtTime(0.0001, startTime);
  gain2.gain.linearRampToValueAtTime(velocity * 0.2, startTime + 0.012);
  gain2.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.4);

  osc1.connect(filter);
  osc2.connect(gain2);
  gain2.connect(filter);
  filter.connect(gain1);
  gain1.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.18);
  osc2.stop(startTime + duration + 0.18);
}

function schedulePluckNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.2,
  brightness = 2400
) {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, startTime);

  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(brightness, startTime);
  filter.frequency.exponentialRampToValueAtTime(420, startTime + Math.min(duration, 0.65));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(velocity, startTime + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  const sawGain = ctx.createGain();
  sawGain.gain.value = 0.34;

  osc.connect(sawGain);
  sawGain.connect(filter);
  sub.connect(filter);
  filter.connect(env);
  env.connect(dest);

  osc.start(startTime);
  sub.start(startTime);
  osc.stop(startTime + duration + 0.05);
  sub.stop(startTime + duration + 0.05);
}

function scheduleUkuleleStrum(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midis: number[],
  startTime: number,
  duration: number,
  velocity = 0.14,
  upstroke = false
) {
  const ordered = upstroke ? [...midis].reverse() : midis;
  ordered.forEach((m, idx) => {
    schedulePluckNote(
      ctx,
      dest,
      m,
      startTime + idx * 0.016,
      duration,
      velocity * (upstroke ? 0.8 : 1),
      3200
    );
  });
}

function scheduleBellSparkle(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.13
) {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  const overtone = ctx.createOscillator();
  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(freq * 2.756, startTime); // glockenspiel overtone

  const overGain = ctx.createGain();
  overGain.gain.setValueAtTime(velocity * 0.22, startTime);
  overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(velocity, startTime + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(env);
  overtone.connect(overGain);
  overGain.connect(env);
  env.connect(dest);

  osc.start(startTime);
  overtone.start(startTime);
  osc.stop(startTime + duration + 0.05);
  overtone.stop(startTime + 0.22);
}

function scheduleBassNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.22
) {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 340;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(velocity, startTime + 0.018);
  env.gain.exponentialRampToValueAtTime(velocity * 0.55, startTime + duration * 0.7);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(env);
  env.connect(dest);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

function scheduleWhistleLead(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.14
) {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 0.985, startTime);
  osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.04);

  // Subtle vibrato
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.4;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 2.8;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(velocity, startTime + 0.045);
  env.gain.setValueAtTime(velocity * 0.85, startTime + duration * 0.72);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(env);
  env.connect(dest);
  osc.start(startTime);
  lfo.start(startTime);
  osc.stop(startTime + duration + 0.05);
  lfo.stop(startTime + duration + 0.05);
}

function scheduleWarmPadChord(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midis: number[],
  startTime: number,
  duration: number,
  velocity = 0.08
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(950, startTime);
  filter.frequency.linearRampToValueAtTime(1400, startTime + duration * 0.5);
  filter.frequency.linearRampToValueAtTime(850, startTime + duration);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(velocity, startTime + Math.min(0.8, duration * 0.3));
  env.gain.setValueAtTime(velocity * 0.9, startTime + duration * 0.72);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.25);

  filter.connect(env);
  env.connect(dest);

  for (const midi of midis) {
    const freq = midiToFreq(midi);
    for (const detune of [-5, 5]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(detune, startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.3);
    }
  }
}

function scheduleRhodesChord(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midis: number[],
  startTime: number,
  duration: number,
  velocity = 0.12
) {
  for (const midi of midis) {
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const tine = ctx.createOscillator();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 3, startTime);

    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(velocity * 0.14, startTime);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.25);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(velocity * 0.45, startTime + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.2);

    osc.connect(env);
    tine.connect(tineGain);
    tineGain.connect(env);
    env.connect(dest);

    osc.start(startTime);
    tine.start(startTime);
    osc.stop(startTime + duration + 0.25);
    tine.stop(startTime + 0.3);
  }
}

function scheduleSoftPercussion(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  startTime: number,
  kind: 'kick' | 'shaker' | 'clap'
) {
  if (kind === 'kick') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, startTime);
    osc.frequency.exponentialRampToValueAtTime(44, startTime + 0.11);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.17);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  } else if (kind === 'clap') {
    const bufLen = Math.floor(ctx.sampleRate * 0.085);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 2.2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.value = 0.11;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(startTime);
  } else {
    const bufLen = Math.floor(ctx.sampleRate * 0.042);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5800;
    const gain = ctx.createGain();
    gain.gain.value = 0.045;
    src.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    src.start(startTime);
  }
}

/**
 * Renders any of the 10 built-in royalty-free ambient/upbeat loops offline via Web Audio.
 */
export async function renderBuiltinTrackBuffer(
  trackId: BuiltinTrackId,
  sampleRate = 48000
): Promise<AudioBuffer> {
  const cached = renderedCache.get(trackId);
  if (cached && cached.sampleRate === sampleRate) return cached;

  const meta = BUILTIN_TRACKS.find((t) => t.id === trackId) ?? BUILTIN_TRACKS[0];
  const beat = 60 / meta.bpm;
  const totalBeats = 32; // 8 bars of 4/4
  const totalDuration = beat * totalBeats;
  const length = Math.ceil(totalDuration * sampleRate);

  const ctx = new OfflineAudioContext(2, length, sampleRate);

  const master = ctx.createGain();
  master.gain.value = 0.86;

  const dry = ctx.createGain();
  dry.gain.value = meta.category === 'upbeat' ? 0.84 : 0.76;
  const wet = ctx.createGain();
  wet.gain.value = meta.category === 'upbeat' ? 0.24 : 0.34;

  const convolver = ctx.createConvolver();
  convolver.buffer = createReverbImpulse(ctx, meta.category === 'upbeat' ? 1.4 : 2.2, 2.8);

  const bus = ctx.createGain();
  bus.connect(dry);
  bus.connect(convolver);
  convolver.connect(wet);
  dry.connect(master);
  wet.connect(master);
  master.connect(ctx.destination);

  if (trackId === 'happy-ukulele') {
    // Cheerful island C - G - Am - F strumming + glockenspiel melody
    const chords = [
      [60, 64, 67, 72],
      [59, 62, 67, 71],
      [57, 60, 64, 69],
      [57, 60, 65, 69],
      [60, 64, 67, 72],
      [59, 62, 67, 71],
      [57, 60, 65, 69],
      [59, 62, 67, 71],
    ];
    const bass = [48, 43, 45, 41, 48, 43, 41, 43];
    const melody = [
      76, 79, 81, 79, 76, 72, 74, 76,
      79, 81, 84, 81, 79, 76, 74, 72,
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      // Classic island ukulele strum: D - D U - U D U
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 0.0 * beat, 0.9 * beat, 0.13, false);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 1.0 * beat, 0.6 * beat, 0.12, false);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 1.5 * beat, 0.7 * beat, 0.1, true);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 2.5 * beat, 0.6 * beat, 0.11, true);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 3.0 * beat, 0.55 * beat, 0.12, false);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 3.5 * beat, 0.5 * beat, 0.1, true);

      scheduleBassNote(ctx, bus, bass[bar], barStart, 1.8 * beat, 0.2);
      scheduleBassNote(ctx, bus, bass[bar], barStart + 2 * beat, 1.8 * beat, 0.18);

      scheduleSoftPercussion(ctx, bus, barStart + 0 * beat, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 1 * beat, 'clap');
      scheduleSoftPercussion(ctx, bus, barStart + 2 * beat, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 3 * beat, 'clap');
      for (let s = 0; s < 8; s++) {
        scheduleSoftPercussion(ctx, bus, barStart + s * 0.5 * beat, 'shaker');
      }

      scheduleBellSparkle(ctx, bus, melody[bar * 2], barStart + 0.5 * beat, 1.2 * beat, 0.12);
      scheduleBellSparkle(ctx, bus, melody[bar * 2 + 1], barStart + 2.5 * beat, 1.2 * beat, 0.12);
    });
  } else if (trackId === 'weekend-pop') {
    // Uplifting F - G - Em - Am bright pop groove
    const chords = [
      [53, 57, 60, 64],
      [55, 59, 62, 67],
      [52, 55, 59, 64],
      [57, 60, 64, 67],
      [53, 57, 60, 65],
      [55, 59, 62, 67],
      [60, 64, 67, 72],
      [55, 59, 62, 67],
    ];
    const bass = [41, 43, 40, 45, 41, 43, 48, 43];
    const hook = [
      72, 76, 79, 76, 74, 71, 72, 76,
      77, 79, 81, 79, 76, 74, 72, 74,
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      // Syncopated pop stab chords
      for (const offset of [0, 0.75, 1.5, 2.5, 3.25]) {
        scheduleRhodesChord(ctx, bus, ch, barStart + offset * beat, 0.65 * beat, 0.085);
      }
      // Four-on-the-floor light pop beat
      for (let b = 0; b < 4; b++) {
        scheduleSoftPercussion(ctx, bus, barStart + b * beat, 'kick');
        if (b === 1 || b === 3) scheduleSoftPercussion(ctx, bus, barStart + b * beat, 'clap');
        scheduleSoftPercussion(ctx, bus, barStart + (b + 0.5) * beat, 'shaker');
      }
      scheduleBassNote(ctx, bus, bass[bar], barStart, 1.4 * beat, 0.22);
      scheduleBassNote(ctx, bus, bass[bar] + 12, barStart + 1.5 * beat, 0.45 * beat, 0.14);
      scheduleBassNote(ctx, bus, bass[bar], barStart + 2 * beat, 1.5 * beat, 0.22);

      scheduleSoftPianoNote(ctx, bus, hook[bar * 2], barStart + 0.25 * beat, 1.3 * beat, 0.18);
      scheduleBellSparkle(ctx, bus, hook[bar * 2] + 12, barStart + 0.25 * beat, 0.9 * beat, 0.07);
      scheduleSoftPianoNote(ctx, bus, hook[bar * 2 + 1], barStart + 2.25 * beat, 1.3 * beat, 0.18);
    });
  } else if (trackId === 'city-breeze') {
    // Groovy upbeat Dmaj7 - Bm7 - Gmaj7 - A9 city walk
    const chords = [
      [50, 57, 61, 66],
      [47, 54, 57, 62],
      [55, 59, 62, 66],
      [57, 61, 64, 67],
      [50, 57, 61, 66],
      [47, 54, 57, 62],
      [55, 59, 62, 66],
      [57, 61, 64, 71],
    ];
    const bass = [38, 47, 43, 45, 38, 47, 43, 45];
    const riff = [74, 78, 81, 78, 76, 74, 71, 74, 78, 81, 83, 81, 78, 76, 74, 73];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      scheduleRhodesChord(ctx, bus, ch, barStart, 1.4 * beat, 0.095);
      scheduleRhodesChord(ctx, bus, ch, barStart + 1.75 * beat, 0.9 * beat, 0.08);
      scheduleRhodesChord(ctx, bus, ch, barStart + 3 * beat, 0.9 * beat, 0.085);

      // Bouncy groovy bassline
      scheduleBassNote(ctx, bus, bass[bar], barStart, 0.7 * beat, 0.24);
      scheduleBassNote(ctx, bus, bass[bar] + 7, barStart + 1 * beat, 0.5 * beat, 0.18);
      scheduleBassNote(ctx, bus, bass[bar], barStart + 2 * beat, 0.7 * beat, 0.22);
      scheduleBassNote(ctx, bus, bass[bar] + 12, barStart + 3 * beat, 0.5 * beat, 0.16);

      scheduleSoftPercussion(ctx, bus, barStart + 0 * beat, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 1 * beat, 'clap');
      scheduleSoftPercussion(ctx, bus, barStart + 2.5 * beat, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 3 * beat, 'clap');
      for (let s = 0; s < 8; s++) {
        scheduleSoftPercussion(ctx, bus, barStart + s * 0.5 * beat, 'shaker');
      }

      schedulePluckNote(ctx, bus, riff[bar * 2], barStart + 0.5 * beat, 1.1 * beat, 0.15, 2800);
      schedulePluckNote(ctx, bus, riff[bar * 2 + 1], barStart + 2.25 * beat, 1.1 * beat, 0.15, 2800);
    });
  } else if (trackId === 'morning-sparkle') {
    // Crisp energetic Bb - F - Gm - Eb bouncy piano + sparkles
    const chords = [
      [58, 62, 65, 70],
      [53, 57, 60, 65],
      [55, 58, 62, 67],
      [51, 55, 58, 63],
      [58, 62, 65, 70],
      [53, 57, 60, 65],
      [51, 55, 58, 63],
      [53, 57, 60, 65],
    ];
    const lead = [
      74, 77, 82, 77, 75, 74, 70, 74,
      77, 79, 82, 84, 82, 79, 77, 74,
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      for (let b = 0; b < 4; b++) {
        scheduleSoftPianoNote(ctx, bus, ch[0], barStart + b * beat, 0.75 * beat, 0.14);
        scheduleSoftPianoNote(ctx, bus, ch[1], barStart + b * beat, 0.75 * beat, 0.12);
        scheduleSoftPianoNote(ctx, bus, ch[2], barStart + (b + 0.5) * beat, 0.6 * beat, 0.11);
        scheduleSoftPianoNote(ctx, bus, ch[3], barStart + (b + 0.5) * beat, 0.6 * beat, 0.1);
        if (b === 0 || b === 2) scheduleSoftPercussion(ctx, bus, barStart + b * beat, 'kick');
        if (b === 1 || b === 3) scheduleSoftPercussion(ctx, bus, barStart + b * beat, 'clap');
      }
      scheduleBellSparkle(ctx, bus, lead[bar * 2], barStart + 0.25 * beat, 1.3 * beat, 0.14);
      scheduleBellSparkle(ctx, bus, lead[bar * 2 + 1], barStart + 2.25 * beat, 1.3 * beat, 0.14);
    });
  } else if (trackId === 'picnic-whistle') {
    // Sunny acoustic folk G - C - D - G with cheerful whistle melody
    const chords = [
      [55, 59, 62, 67],
      [48, 55, 60, 64],
      [50, 57, 62, 66],
      [55, 59, 62, 67],
      [52, 59, 64, 67],
      [48, 55, 60, 64],
      [50, 57, 62, 66],
      [55, 59, 62, 67],
    ];
    const bass = [43, 48, 50, 43, 40, 48, 50, 43];
    const whistle = [
      79, 81, 83, 79, 76, 79, 78, 74,
      76, 79, 83, 81, 79, 78, 79, 83,
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      scheduleUkuleleStrum(ctx, bus, ch, barStart, 0.9 * beat, 0.12, false);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 1 * beat, 0.8 * beat, 0.1, true);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 2 * beat, 0.9 * beat, 0.12, false);
      scheduleUkuleleStrum(ctx, bus, ch, barStart + 3 * beat, 0.8 * beat, 0.1, true);

      scheduleBassNote(ctx, bus, bass[bar], barStart, 1.8 * beat, 0.2);
      scheduleBassNote(ctx, bus, bass[bar], barStart + 2 * beat, 1.8 * beat, 0.18);

      scheduleSoftPercussion(ctx, bus, barStart, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 1 * beat, 'clap');
      scheduleSoftPercussion(ctx, bus, barStart + 2 * beat, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 3 * beat, 'clap');

      scheduleWhistleLead(ctx, bus, whistle[bar * 2], barStart + 0.25 * beat, 1.4 * beat, 0.13);
      scheduleWhistleLead(ctx, bus, whistle[bar * 2 + 1], barStart + 2.25 * beat, 1.4 * beat, 0.13);
    });
  } else if (trackId === 'sunny-travel') {
    const chords = [
      [55, 59, 62, 67],
      [50, 57, 62, 66],
      [52, 55, 59, 62],
      [48, 55, 60, 64],
      [55, 59, 62, 67],
      [50, 57, 62, 66],
      [48, 55, 60, 64],
      [50, 57, 60, 62],
    ];
    const lead = [71, 74, 79, 78, 74, 76, 79, 76, 74, 71, 74, 76, 74, 72, 71, 67];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      for (let b = 0; b < 4; b++) {
        if (b === 0 || b === 2) scheduleSoftPercussion(ctx, bus, barStart + b * beat, 'kick');
        scheduleSoftPercussion(ctx, bus, barStart + (b + 0.5) * beat, 'shaker');
        schedulePluckNote(ctx, bus, ch[b % ch.length], barStart + b * beat, 1.2 * beat, 0.15);
        schedulePluckNote(ctx, bus, ch[(b + 1) % ch.length] + 12, barStart + (b + 0.5) * beat, 0.8 * beat, 0.09);
      }
      scheduleSoftPianoNote(ctx, bus, lead[bar * 2], barStart + 0.25 * beat, 1.4 * beat, 0.18);
      scheduleSoftPianoNote(ctx, bus, lead[bar * 2 + 1], barStart + 2.25 * beat, 1.4 * beat, 0.17);
    });
  } else if (trackId === 'warm-piano') {
    const chords = [
      [48, 55, 60, 64, 67],
      [47, 55, 59, 62, 67],
      [45, 52, 57, 60, 64],
      [41, 48, 53, 57, 60],
      [48, 55, 60, 64, 67],
      [43, 50, 55, 59, 62],
      [41, 48, 53, 57, 64],
      [43, 50, 55, 60, 62],
    ];
    const melody = [
      72, 74, 76, 79, 76, 74, 72, 67,
      72, 76, 79, 81, 79, 76, 74, 72,
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      scheduleWarmPadChord(ctx, bus, ch.slice(0, 4), barStart, 4 * beat, 0.045);
      ch.forEach((note, idx) => {
        scheduleSoftPianoNote(ctx, bus, note, barStart + idx * 0.5 * beat, 2.4 * beat, 0.16);
      });
      scheduleSoftPianoNote(ctx, bus, melody[bar * 2], barStart + 0.5 * beat, 1.8 * beat, 0.2);
      scheduleSoftPianoNote(ctx, bus, melody[bar * 2 + 1], barStart + 2.5 * beat, 1.6 * beat, 0.18);
    });
  } else if (trackId === 'acoustic-breeze') {
    const chords = [
      [41, 48, 53, 57, 60, 64],
      [48, 52, 55, 60, 64, 67],
      [50, 53, 57, 60, 65, 69],
      [46, 53, 58, 62, 65, 69],
      [41, 48, 53, 57, 60, 64],
      [48, 52, 55, 60, 64, 67],
      [46, 53, 58, 62, 65, 69],
      [48, 55, 58, 60, 64, 67],
    ];
    const pattern = [0, 2, 3, 5, 4, 3, 2, 4];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      scheduleWarmPadChord(ctx, bus, [ch[0], ch[2], ch[3]], barStart, 4 * beat, 0.035);
      pattern.forEach((idx, step) => {
        schedulePluckNote(ctx, bus, ch[idx], barStart + step * 0.5 * beat, 1.4 * beat, 0.16);
      });
    });
  } else if (trackId === 'nostalgic-lofi') {
    const chords = [
      [48, 55, 59, 62, 64],
      [45, 52, 55, 59, 60],
      [50, 57, 60, 64, 65],
      [43, 50, 53, 57, 59],
      [48, 55, 59, 62, 64],
      [45, 52, 55, 59, 62],
      [50, 57, 60, 64, 67],
      [43, 50, 53, 57, 62],
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      scheduleRhodesChord(ctx, bus, ch, barStart, 3.6 * beat, 0.1);
      scheduleRhodesChord(ctx, bus, ch.slice(1), barStart + 2.5 * beat, 1.4 * beat, 0.07);
      scheduleSoftPercussion(ctx, bus, barStart, 'kick');
      scheduleSoftPercussion(ctx, bus, barStart + 2.5 * beat, 'kick');
      for (let s = 0; s < 8; s++) {
        scheduleSoftPercussion(ctx, bus, barStart + s * 0.5 * beat, 'shaker');
      }
    });
  } else {
    const chords = [
      [50, 57, 62, 66, 69],
      [49, 57, 61, 64, 69],
      [47, 54, 59, 62, 66],
      [43, 50, 55, 59, 66],
      [50, 57, 62, 66, 74],
      [49, 57, 61, 64, 73],
      [47, 54, 59, 62, 71],
      [43, 50, 55, 59, 69],
    ];
    chords.forEach((ch, bar) => {
      const barStart = bar * 4 * beat;
      scheduleWarmPadChord(ctx, bus, ch, barStart, 4 * beat, 0.07);
      scheduleSoftPianoNote(ctx, bus, ch[4], barStart + 1.0 * beat, 2.8 * beat, 0.12);
    });
  }

  const buffer = await ctx.startRendering();

  // Micro-fade edges for click-free looping
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.015), Math.floor(buffer.length / 4));
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < fadeSamples; i++) {
      const gain = i / fadeSamples;
      data[i] *= gain;
      data[data.length - 1 - i] *= gain;
    }
  }

  renderedCache.set(trackId, buffer);
  return buffer;
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars = 96): number[] {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / bars));
  const peaks: number[] = [];
  let maxVal = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * step;
    const end = Math.min(data.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j += 4) {
      const v = Math.abs(data[j]);
      if (v > peak) peak = v;
    }
    peaks.push(peak);
    if (peak > maxVal) maxVal = peak;
  }

  return peaks.map((p) => Math.max(0.08, p / maxVal));
}
