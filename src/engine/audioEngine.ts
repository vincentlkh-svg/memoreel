import type { AudioTrackConfig, TimelineLayout } from '../types';
import { getAsset } from '../db/storage';
import { renderBuiltinTrackBuffer } from './musicSynth';

/**
 * Decodes either a built-in synth track or a user-uploaded audio asset into an AudioBuffer.
 */
export async function resolveAudioTrackBuffer(
  track: AudioTrackConfig,
  sampleRate = 48000
): Promise<AudioBuffer | null> {
  if (track.sourceType === 'builtin' && track.builtinId) {
    return renderBuiltinTrackBuffer(track.builtinId, sampleRate);
  }
  if (track.sourceType === 'upload' && track.assetId) {
    const asset = await getAsset(track.assetId);
    if (!asset) return null;
    const arrBuf = await asset.blob.arrayBuffer();
    const tempCtx = new OfflineAudioContext(2, 1, sampleRate);
    return tempCtx.decodeAudioData(arrBuf);
  }
  return null;
}

/**
 * Computes exact BGM gain at timeline time `t` including fade-in, fade-out,
 * and automatic ducking when an unmuted video clip is audible.
 */
export function computeBgmGainAtTime(
  t: number,
  totalDuration: number,
  track: AudioTrackConfig,
  layout: TimelineLayout
): number {
  const trackStart = track.startOffset;
  const activeSpan = Math.max(0.2, track.trimEnd - track.trimStart);
  const trackEnd = track.loop ? totalDuration : Math.min(totalDuration, trackStart + activeSpan);

  if (t < trackStart || t > trackEnd) return 0;

  let gain = track.volume;

  // Fade in
  if (track.fadeIn > 0 && t - trackStart < track.fadeIn) {
    gain *= Math.max(0, (t - trackStart) / track.fadeIn);
  }
  // Fade out
  if (track.fadeOut > 0 && trackEnd - t < track.fadeOut) {
    gain *= Math.max(0, (trackEnd - t) / track.fadeOut);
  }

  // Optional ducking during unmuted video clips (or unmuted video collage sub-cells)
  if (track.duckOnVideoAudio) {
    const hasAudibleVideo = layout.slots.some((s) => {
      if (t < s.start || t > s.end) return false;
      if (s.clip.type === 'video' && !s.clip.muted && s.clip.volume > 0.05) return true;
      return Boolean(
        s.clip.collageLayout &&
          s.clip.collageLayout !== 'single' &&
          s.clip.collageCells?.some(
            (cell) => cell?.mediaType === 'video' && cell.muted === false && (cell.volume ?? 0.8) > 0.05
          )
      );
    });
    if (hasAudibleVideo) {
      gain *= 0.35;
    }
  }

  return Math.max(0, Math.min(1, gain));
}

/**
 * Live Web Audio playback controller for BGM preview & music library auditioning.
 */
export class LiveAudioController {
  private ctx: AudioContext | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private auditionSource: AudioBufferSourceNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  stopAudition() {
    if (this.auditionSource) {
      try {
        this.auditionSource.stop();
      } catch {
        // ignore
      }
      this.auditionSource.disconnect();
      this.auditionSource = null;
    }
  }

  playAudition(buffer: AudioBuffer, onEnded?: () => void) {
    this.stopAudition();
    const ctx = this.ensureContext();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0.65;
    src.connect(g);
    g.connect(ctx.destination);
    src.onended = () => {
      if (this.auditionSource === src) {
        this.auditionSource = null;
        onEnded?.();
      }
    };
    src.start(0);
    this.auditionSource = src;
  }

  stopBgm() {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // ignore
      }
      this.bgmSource.disconnect();
      this.bgmSource = null;
    }
    if (this.bgmGain) {
      this.bgmGain.disconnect();
      this.bgmGain = null;
    }
  }

  startBgm(
    buffer: AudioBuffer,
    track: AudioTrackConfig,
    timelineTime: number,
    totalDuration: number,
    layout: TimelineLayout
  ) {
    this.stopBgm();
    this.stopAudition();

    const activeSpan = Math.max(0.2, Math.min(buffer.duration, track.trimEnd) - track.trimStart);
    const trackStart = track.startOffset;
    const trackEnd = track.loop ? totalDuration : Math.min(totalDuration, trackStart + activeSpan);

    if (timelineTime >= trackEnd) return;

    const ctx = this.ensureContext();
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const gainNode = ctx.createGain();
    const initialGain = computeBgmGainAtTime(timelineTime, totalDuration, track, layout);
    gainNode.gain.setValueAtTime(initialGain, ctx.currentTime);

    src.connect(gainNode);
    gainNode.connect(ctx.destination);

    const trimStart = Math.max(0, Math.min(track.trimStart, buffer.duration - 0.1));
    const trimEnd = Math.max(trimStart + 0.2, Math.min(track.trimEnd, buffer.duration));
    const loopLen = trimEnd - trimStart;

    if (track.loop) {
      src.loop = true;
      src.loopStart = trimStart;
      src.loopEnd = trimEnd;
    }

    if (timelineTime < trackStart) {
      const delay = trackStart - timelineTime;
      const playDur = track.loop ? Math.max(0.1, totalDuration - trackStart) : loopLen;
      src.start(ctx.currentTime + delay, trimStart, track.loop ? undefined : playDur);
    } else {
      const elapsedInTrack = timelineTime - trackStart;
      const offsetInLoop = track.loop
        ? trimStart + (elapsedInTrack % loopLen)
        : trimStart + elapsedInTrack;
      const remaining = trackEnd - timelineTime;
      if (remaining > 0.02) {
        src.start(ctx.currentTime, offsetInLoop, track.loop ? remaining : Math.min(remaining, trimEnd - offsetInLoop));
      }
    }

    this.bgmSource = src;
    this.bgmGain = gainNode;
  }

  updateBgmGain(
    timelineTime: number,
    totalDuration: number,
    track: AudioTrackConfig | null,
    layout: TimelineLayout
  ) {
    if (!this.bgmGain || !this.ctx || !track) return;
    const g = computeBgmGainAtTime(timelineTime, totalDuration, track, layout);
    this.bgmGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.06);
  }

  dispose() {
    this.stopBgm();
    this.stopAudition();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

/**
 * Offline Audio Mixdown for MP4 export: combines BGM (looped, trimmed, faded, ducked)
 * + all unmuted video clips' audio accurately synced to timeline slots.
 */
export async function renderMixedAudioOffline(
  layout: TimelineLayout,
  audioTrack: AudioTrackConfig | null,
  sampleRate = 48000
): Promise<AudioBuffer | null> {
  const totalDuration = layout.totalDuration;
  if (totalDuration <= 0) return null;

  const hasUnmutedVideo = layout.slots.some((s) => {
    if (s.clip.type === 'video' && !s.clip.muted && s.clip.volume > 0.01) return true;
    return Boolean(
      s.clip.collageLayout &&
        s.clip.collageLayout !== 'single' &&
        s.clip.collageCells?.some(
          (cell) => cell?.mediaType === 'video' && cell.muted === false && (cell.volume ?? 0.8) > 0.01
        )
    );
  });
  if (!audioTrack && !hasUnmutedVideo) return null;

  const totalFrames = Math.ceil(totalDuration * sampleRate);
  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);

  // 1. Schedule BGM track
  if (audioTrack) {
    const bgmBuffer = await resolveAudioTrackBuffer(audioTrack, sampleRate);
    if (bgmBuffer) {
      const trimStart = Math.max(0, Math.min(audioTrack.trimStart, bgmBuffer.duration - 0.1));
      const trimEnd = Math.max(trimStart + 0.2, Math.min(audioTrack.trimEnd, bgmBuffer.duration));
      const segDur = trimEnd - trimStart;

      const bgmGain = offline.createGain();
      const step = 0.15;
      bgmGain.gain.setValueAtTime(
        computeBgmGainAtTime(0, totalDuration, audioTrack, layout),
        0
      );
      for (let t = step; t <= totalDuration; t += step) {
        const g = computeBgmGainAtTime(t, totalDuration, audioTrack, layout);
        bgmGain.gain.linearRampToValueAtTime(g, Math.min(totalDuration, t));
      }
      bgmGain.connect(offline.destination);

      let cursor = audioTrack.startOffset;
      const limit = audioTrack.loop
        ? totalDuration
        : Math.min(totalDuration, audioTrack.startOffset + segDur);

      while (cursor < limit - 0.01) {
        const playLen = Math.min(segDur, limit - cursor);
        const src = offline.createBufferSource();
        src.buffer = bgmBuffer;
        src.connect(bgmGain);
        src.start(cursor, trimStart, playLen);
        cursor += segDur;
        if (!audioTrack.loop) break;
      }
    }
  }

  // 2. Schedule unmuted video clip audio (single videos AND unmuted video collage sub-cells)
  const scheduleVideoAudio = async (
    assetId: string,
    slotStart: number,
    slotEnd: number,
    slotDuration: number,
    trimStart: number,
    trimEnd: number | undefined,
    volume: number
  ) => {
    try {
      const asset = await getAsset(assetId);
      if (!asset || asset.type !== 'video') return;
      const arr = await asset.blob.arrayBuffer();
      const decoded = await offline.decodeAudioData(arr.slice(0));
      const offset = Math.max(0, Math.min(trimStart, decoded.duration - 0.05));
      const endPoint =
        trimEnd !== undefined && trimEnd > offset + 0.05
          ? Math.min(decoded.duration, trimEnd)
          : decoded.duration;
      const segDur = Math.max(0.05, endPoint - offset);

      let cursor = slotStart;
      while (cursor < slotEnd - 0.01) {
        const playLen = Math.min(segDur, slotEnd - cursor);
        const src = offline.createBufferSource();
        src.buffer = decoded;
        const g = offline.createGain();
        g.gain.setValueAtTime(0.0001, cursor);
        g.gain.linearRampToValueAtTime(volume, Math.min(cursor + playLen, cursor + 0.06));
        g.gain.setValueAtTime(volume, Math.max(cursor, cursor + playLen - 0.06));
        g.gain.linearRampToValueAtTime(0.0001, cursor + playLen);
        src.connect(g);
        g.connect(offline.destination);
        src.start(cursor, offset, playLen);
        cursor += playLen;
        if (slotDuration <= segDur + 0.02) break;
      }
    } catch {
      // Video has no audio track or unsupported codec — skip cleanly
    }
  };

  for (const slot of layout.slots) {
    const scheduled = new Set<string>();
    const isCollage = Boolean(slot.clip.collageLayout && slot.clip.collageLayout !== 'single');
    if (isCollage && slot.clip.collageCells) {
      for (let i = 0; i < slot.clip.collageCells.length; i++) {
        const cell = slot.clip.collageCells[i];
        if (!cell?.assetId) continue;
        const isPrimary =
          i === 0 && cell.assetId === slot.clip.assetId && slot.clip.type === 'video';
        const isVid = cell.mediaType === 'video' || isPrimary;
        if (!isVid || scheduled.has(cell.assetId)) continue;
        const muted = isPrimary ? slot.clip.muted : cell.muted !== false;
        const vol = isPrimary ? slot.clip.volume : cell.volume ?? 0.8;
        if (muted || vol <= 0.01) continue;
        const tStart =
          cell.trimStart !== undefined ? cell.trimStart : isPrimary ? slot.clip.trimStart : 0;
        const tEnd =
          cell.trimEnd !== undefined
            ? cell.trimEnd
            : isPrimary
              ? slot.clip.trimEnd
              : cell.sourceDuration;
        scheduled.add(cell.assetId);
        await scheduleVideoAudio(
          cell.assetId,
          slot.start,
          slot.end,
          slot.duration,
          tStart,
          tEnd,
          vol
        );
      }
    } else if (slot.clip.type === 'video' && !slot.clip.muted && slot.clip.volume > 0.01) {
      scheduled.add(slot.clip.assetId);
      await scheduleVideoAudio(
        slot.clip.assetId,
        slot.start,
        slot.end,
        slot.duration,
        slot.clip.trimStart,
        slot.clip.trimEnd,
        slot.clip.volume
      );
    }
  }

  return offline.startRendering();
}
