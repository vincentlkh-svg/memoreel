import type { BuiltinTrackId } from '../types';

export interface BuiltinTrackMeta {
  id: BuiltinTrackId;
  name: string;
  mood: string;
  bpm: number;
  duration: number; // seamless loop duration in seconds
  accentColor: string;
}

export const BUILTIN_TRACKS: BuiltinTrackMeta[] = [
  {
    id: 'warm-piano',
    name: '晨光微風・溫馨鋼琴',
    mood: '溫馨療癒',
    bpm: 76,
    duration: 25.263,
    accentColor: '#E07A5F',
  },
  {
    id: 'sunny-travel',
    name: '晴日漫遊・輕快旅拍',
    mood: '輕快活力',
    bpm: 104,
    duration: 18.462,
    accentColor: '#3B82F6',
  },
  {
    id: 'acoustic-breeze',
    name: '午後木結他・柔和民謠',
    mood: '清新自然',
    bpm: 86,
    duration: 22.326,
    accentColor: '#10B981',
  },
  {
    id: 'nostalgic-lofi',
    name: '舊日時光・懷舊 Lo-fi',
    mood: '復古懷舊',
    bpm: 74,
    duration: 25.946,
    accentColor: '#8B5CF6',
  },
  {
    id: 'gentle-strings',
    name: '歲月星河・浪漫弦樂',
    mood: '浪漫電影感',
    bpm: 68,
    duration: 28.235,
    accentColor: '#EC4899',
  },
];

const renderedCache = new Map<BuiltinTrackId, AudioBuffer>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createReverbImpulse(ctx: BaseAudioContext, duration = 2.0, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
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
  filter.frequency.setValueAtTime(Math.min(2600, freq * 5), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(350, freq * 1.6), startTime + duration);

  const gain1 = ctx.createGain();
  const gain2 = ctx.createGain();
  gain1.gain.setValueAtTime(0.0001, startTime);
  gain1.gain.linearRampToValueAtTime(velocity, startTime + 0.025);
  gain1.gain.exponentialRampToValueAtTime(velocity * 0.35, startTime + duration * 0.55);
  gain1.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.15);

  gain2.gain.setValueAtTime(0.0001, startTime);
  gain2.gain.linearRampToValueAtTime(velocity * 0.18, startTime + 0.015);
  gain2.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.4);

  osc1.connect(filter);
  osc2.connect(gain2);
  gain2.connect(filter);
  filter.connect(gain1);
  gain1.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.2);
  osc2.stop(startTime + duration + 0.2);
}

function schedulePluckNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.2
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
  filter.frequency.setValueAtTime(2400, startTime);
  filter.frequency.exponentialRampToValueAtTime(420, startTime + Math.min(duration, 0.7));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(velocity, startTime + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  const sawGain = ctx.createGain();
  sawGain.gain.value = 0.35;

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
    env.gain.linearRampToValueAtTime(velocity, startTime + 0.03);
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
  kind: 'kick' | 'shaker'
) {
  if (kind === 'kick') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  } else {
    const bufLen = Math.floor(ctx.sampleRate * 0.045);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5500;
    const gain = ctx.createGain();
    gain.gain.value = 0.045;
    src.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    src.start(startTime);
  }
}

/**
 * Renders one of the 5 built-in royalty-free ambient music loops offline using Web Audio.
 * Cached after first synthesis so repeated preview or export is instantaneous.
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
  master.gain.value = 0.85;

  const dry = ctx.createGain();
  dry.gain.value = 0.78;
  const wet = ctx.createGain();
  wet.gain.value = 0.32;

  const convolver = ctx.createConvolver();
  convolver.buffer = createReverbImpulse(ctx, 2.2, 2.8);

  const bus = ctx.createGain();
  bus.connect(dry);
  bus.connect(convolver);
  convolver.connect(wet);
  dry.connect(master);
  wet.connect(master);
  master.connect(ctx.destination);

  if (trackId === 'warm-piano') {
    // Heartfelt C - G/B - Am7 - Fmaj7 progression (8 bars)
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
      // Gentle piano arpeggio
      ch.forEach((note, idx) => {
        scheduleSoftPianoNote(ctx, bus, note, barStart + idx * 0.5 * beat, 2.4 * beat, 0.16);
      });
      // Expressive top melody notes
      scheduleSoftPianoNote(ctx, bus, melody[bar * 2], barStart + 0.5 * beat, 1.8 * beat, 0.2);
      scheduleSoftPianoNote(ctx, bus, melody[bar * 2 + 1], barStart + 2.5 * beat, 1.6 * beat, 0.18);
    });
  } else if (trackId === 'sunny-travel') {
    // Bright G - D - Em7 - Cmaj7 travel groove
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
      // Soft bounce rhythm
      for (let b = 0; b < 4; b++) {
        if (b === 0 || b === 2) scheduleSoftPercussion(ctx, bus, barStart + b * beat, 'kick');
        scheduleSoftPercussion(ctx, bus, barStart + (b + 0.5) * beat, 'shaker');
        schedulePluckNote(ctx, bus, ch[b % ch.length], barStart + b * beat, 1.2 * beat, 0.15);
        schedulePluckNote(ctx, bus, ch[(b + 1) % ch.length] + 12, barStart + (b + 0.5) * beat, 0.8 * beat, 0.09);
      }
      scheduleSoftPianoNote(ctx, bus, lead[bar * 2], barStart + 0.25 * beat, 1.4 * beat, 0.18);
      scheduleSoftPianoNote(ctx, bus, lead[bar * 2 + 1], barStart + 2.25 * beat, 1.4 * beat, 0.17);
    });
  } else if (trackId === 'acoustic-breeze') {
    // Fingerpicked Fmaj7 - C - Dm7 - Bbmaj7 folk feel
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
    // Warm jazzy Cmaj9 - Am9 - Dm9 - G13 Rhodes + soft chill groove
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
    // Gentle cinematic strings D - A/C# - Bm7 - Gmaj7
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

  // Apply tiny 15ms micro-fade at loop edges to guarantee zero click on seamless loop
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
