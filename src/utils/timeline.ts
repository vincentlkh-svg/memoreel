import type { ClipItem, ClipTimelineSlot, TimelineLayout } from '../types';

/**
 * Single source of truth for timeline placement, transition overlaps, and total duration.
 * Used identically by Timeline UI, Preview Renderer, Audio Scheduler, and MP4 Exporter.
 */
export function computeTimelineLayout(clips: ClipItem[]): TimelineLayout {
  const slots: ClipTimelineSlot[] = [];
  let cursor = 0;

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const duration = Math.max(0.4, clip.duration);
    const nextClip = clips[i + 1];

    let effectiveTransitionOut = 0;
    if (nextClip && clip.transitionOut !== 'none') {
      const nextDur = Math.max(0.4, nextClip.duration);
      // Cap overlap to at most 40% of either adjacent clip so clips never invert
      const maxAllowed = Math.min(duration * 0.4, nextDur * 0.4, 1.5);
      effectiveTransitionOut = Math.max(0, Math.min(clip.transitionDuration, maxAllowed));
    }

    const start = cursor;
    const end = start + duration;

    slots.push({
      clip,
      index: i,
      start,
      end,
      duration,
      effectiveTransitionOut,
    });

    cursor = end - effectiveTransitionOut;
  }

  const totalDuration = slots.length > 0 ? slots[slots.length - 1].end : 0;
  return { slots, totalDuration };
}

export interface ActiveFrameState {
  primary: {
    slot: ClipTimelineSlot;
    localTime: number; // 0..slot.duration
    progress: number; // 0..1
  } | null;
  incoming?: {
    slot: ClipTimelineSlot;
    localTime: number;
    progress: number;
  };
  transition?: {
    type: ClipItem['transitionOut'];
    progress: number; // 0..1
  };
}

/**
 * Resolves which clip(s) are visible at time `t` and whether a transition is currently active.
 */
export function resolveActiveFrame(layout: TimelineLayout, t: number): ActiveFrameState {
  const { slots, totalDuration } = layout;
  if (slots.length === 0) return { primary: null };

  const clampedT = Math.max(0, Math.min(t, Math.max(0, totalDuration - 0.0001)));

  // Check if t lies inside any transition overlap between slot i and slot i+1
  for (let i = 0; i < slots.length - 1; i++) {
    const curr = slots[i];
    const next = slots[i + 1];
    if (curr.effectiveTransitionOut > 0) {
      const transStart = curr.end - curr.effectiveTransitionOut;
      const transEnd = curr.end;
      if (clampedT >= transStart && clampedT < transEnd) {
        const transProgress = (clampedT - transStart) / curr.effectiveTransitionOut;
        const currLocal = clampedT - curr.start;
        const nextLocal = clampedT - next.start;
        return {
          primary: {
            slot: curr,
            localTime: currLocal,
            progress: Math.min(1, Math.max(0, currLocal / curr.duration)),
          },
          incoming: {
            slot: next,
            localTime: nextLocal,
            progress: Math.min(1, Math.max(0, nextLocal / next.duration)),
          },
          transition: {
            type: curr.clip.transitionOut,
            progress: Math.min(1, Math.max(0, transProgress)),
          },
        };
      }
    }
  }

  // Otherwise find the single active slot
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (clampedT >= slot.start && (clampedT < slot.end || i === slots.length - 1)) {
      const localTime = Math.min(slot.duration, Math.max(0, clampedT - slot.start));
      return {
        primary: {
          slot,
          localTime,
          progress: Math.min(1, Math.max(0, localTime / slot.duration)),
        },
      };
    }
  }

  const last = slots[slots.length - 1];
  return {
    primary: {
      slot: last,
      localTime: last.duration,
      progress: 1,
    },
  };
}
