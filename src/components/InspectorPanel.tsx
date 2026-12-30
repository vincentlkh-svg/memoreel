import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Copy,
  Music,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AudioTrackConfig,
  CaptionAnimation,
  CaptionBgStyle,
  CaptionFont,
  CaptionPosition,
  ClipItem,
  ColorFilter,
  FitMode,
  KenBurnsType,
  SelectionTarget,
  TransitionType,
} from '../types';
import { formatDateShort } from '../utils/format';

interface InspectorPanelProps {
  selection: SelectionTarget;
  clips: ClipItem[];
  audioTrack: AudioTrackConfig | null;
  globalFilter: ColorFilter;
  onUpdateClip: (clipId: string, updater: (clip: ClipItem) => ClipItem) => void;
  onDuplicateClip: (clipId: string) => void;
  onMoveClip: (clipId: string, delta: -1 | 1) => void;
  onDeleteClip: (clipId: string) => void;
  onApplyTransitionToAll: (type: TransitionType, duration: number) => void;
  onUpdateAudio: (updater: (audio: AudioTrackConfig) => AudioTrackConfig) => void;
  onRemoveAudio: () => void;
  onChangeGlobalFilter: (filter: ColorFilter) => void;
}

const TRANSITION_OPTIONS: Array<{ value: TransitionType; label: string }> = [
  { value: 'none', label: '無轉場' },
  { value: 'fade', label: '交叉淡入淡出' },
  { value: 'black', label: '黑場過渡' },
  { value: 'slide-left', label: '平滑左滑' },
  { value: 'zoom', label: '電影縮放' },
  { value: 'blur', label: '柔和模糊' },
];

const KEN_BURNS_OPTIONS: Array<{ value: KenBurnsType; label: string }> = [
  { value: 'auto', label: '自動交替' },
  { value: 'zoom-in', label: '緩慢推近' },
  { value: 'zoom-out', label: '緩慢拉遠' },
  { value: 'pan-left', label: '向左平移' },
  { value: 'pan-right', label: '向右平移' },
  { value: 'none', label: '靜止' },
];

const FILTER_OPTIONS: Array<{ value: ColorFilter; label: string }> = [
  { value: 'none', label: '原色' },
  { value: 'warm', label: '暖陽' },
  { value: 'fresh', label: '清新' },
  { value: 'vintage', label: '懷舊膠片' },
  { value: 'bw', label: '黑白' },
];

const FONT_OPTIONS: Array<{ value: CaptionFont; label: string }> = [
  { value: 'sans', label: '思源黑體' },
  { value: 'serif', label: '優雅宋體' },
  { value: 'rounded', label: '溫潤圓體' },
  { value: 'handwriting', label: '文青手寫' },
];

const COLOR_SWATCHES = ['#FFFFFF', '#FEF3C7', '#FDE68A', '#111827', '#1E3A8A', '#F43F5E'];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selection,
  clips,
  audioTrack,
  globalFilter,
  onUpdateClip,
  onDuplicateClip,
  onMoveClip,
  onDeleteClip,
  onApplyTransitionToAll,
  onUpdateAudio,
  onRemoveAudio,
  onChangeGlobalFilter,
}) => {
  // 1. Audio Inspector
  if (selection?.kind === 'audio' && audioTrack) {
    const maxAudioDur = Math.max(1, audioTrack.duration);
    return (
      <aside className="panel panel-right">
        <div className="inspector-header">
          <h3>
            <Music size={15} style={{ color: 'var(--accent)' }} />
            背景音樂設定
          </h3>
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={onRemoveAudio}
            title="移除音樂"
          >
            <Trash2 size={14} />
            移除
          </button>
        </div>

        <div className="panel-scroll">
          <div className="inspector-section">
            <div className="field-label">
              <span>目前配樂</span>
            </div>
            <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>
              {audioTrack.name}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {audioTrack.sourceType === 'builtin' ? '內置無版權音樂' : '本機上傳音檔'} · 全長{' '}
              {audioTrack.duration.toFixed(1)} 秒
            </div>
          </div>

          <div className="inspector-section">
            <div className="field-label">
              <span>背景音樂音量</span>
              <span className="field-value tabular">{Math.round(audioTrack.volume * 100)}%</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={1}
              step={0.01}
              value={audioTrack.volume}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, volume: Number(e.target.value) }))
              }
            />

            <div className="toggle-row" style={{ marginTop: 12 }}>
              <span>影片有原聲時自動壓低音樂</span>
              <button
                type="button"
                className={`switch ${audioTrack.duckOnVideoAudio ? 'on' : ''}`}
                onClick={() =>
                  onUpdateAudio((a) => ({ ...a, duckOnVideoAudio: !a.duckOnVideoAudio }))
                }
              />
            </div>

            <div className="toggle-row" style={{ marginTop: 6 }}>
              <span>自動循環至影片結尾</span>
              <button
                type="button"
                className={`switch ${audioTrack.loop ? 'on' : ''}`}
                onClick={() => onUpdateAudio((a) => ({ ...a, loop: !a.loop }))}
              />
            </div>
          </div>

          <div className="inspector-section">
            <div className="field-label">
              <span>開頭淡入（Fade In）</span>
              <span className="field-value tabular">{audioTrack.fadeIn.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={5}
              step={0.1}
              value={audioTrack.fadeIn}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, fadeIn: Number(e.target.value) }))
              }
            />

            <div className="field-label" style={{ marginTop: 12 }}>
              <span>結尾淡出（Fade Out）</span>
              <span className="field-value tabular">{audioTrack.fadeOut.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={5}
              step={0.1}
              value={audioTrack.fadeOut}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, fadeOut: Number(e.target.value) }))
              }
            />
          </div>

          <div className="inspector-section">
            <div className="field-label">
              <span>音樂進場時間（時間軸位置）</span>
              <span className="field-value tabular">{audioTrack.startOffset.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={60}
              step={0.5}
              value={audioTrack.startOffset}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, startOffset: Number(e.target.value) }))
              }
            />

            <div className="field-label" style={{ marginTop: 12 }}>
              <span>音樂裁剪起點</span>
              <span className="field-value tabular">{audioTrack.trimStart.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={Math.max(0, audioTrack.trimEnd - 1)}
              step={0.2}
              value={audioTrack.trimStart}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, trimStart: Number(e.target.value) }))
              }
            />

            <div className="field-label" style={{ marginTop: 12 }}>
              <span>音樂裁剪終點</span>
              <span className="field-value tabular">{audioTrack.trimEnd.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={Math.min(maxAudioDur, audioTrack.trimStart + 1)}
              max={maxAudioDur}
              step={0.2}
              value={audioTrack.trimEnd}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, trimEnd: Number(e.target.value) }))
              }
            />
          </div>
        </div>
      </aside>
    );
  }

  // 2. Transition Inspector
  if (selection?.kind === 'transition') {
    const clip = clips.find((c) => c.id === selection.clipId);
    if (clip) {
      return (
        <aside className="panel panel-right">
          <div className="inspector-header">
            <h3>
              <Sparkles size={15} style={{ color: 'var(--accent)' }} />
              轉場動畫設定
            </h3>
          </div>
          <div className="panel-scroll">
            <div className="inspector-section">
              <div className="field-label">
                <span>選擇轉場效果</span>
              </div>
              <div className="option-grid-2">
                {TRANSITION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    className={`option-pill ${clip.transitionOut === opt.value ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({ ...c, transitionOut: opt.value }))
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {clip.transitionOut !== 'none' && (
              <div className="inspector-section">
                <div className="field-label">
                  <span>轉場時長</span>
                  <span className="field-value tabular">{clip.transitionDuration.toFixed(1)} 秒</span>
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min={0.3}
                  max={1.5}
                  step={0.1}
                  value={clip.transitionDuration}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      transitionDuration: Number(e.target.value),
                    }))
                  }
                />
              </div>
            )}

            <button
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={() =>
                onApplyTransitionToAll(clip.transitionOut, clip.transitionDuration)
              }
            >
              套用此轉場到所有片段之間
            </button>
          </div>
        </aside>
      );
    }
  }

  // 3. Clip Inspector
  if (selection?.kind === 'clip') {
    const clipIdx = clips.findIndex((c) => c.id === selection.clipId);
    const clip = clipIdx >= 0 ? clips[clipIdx] : null;
    if (clip) {
      const srcDur = clip.sourceDuration ?? clip.duration;
      return (
        <aside className="panel panel-right">
          <div className="inspector-header">
            <h3>
              <Sliders size={15} style={{ color: 'var(--accent)' }} />
              {clip.type === 'video' ? '影片片段設定' : '相片片段設定'}
            </h3>
            <div style={{ display: 'flex', gap: 2 }}>
              <button
                className="btn btn-ghost btn-icon"
                title="往前移"
                disabled={clipIdx === 0}
                onClick={() => onMoveClip(clip.id, -1)}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                className="btn btn-ghost btn-icon"
                title="往後移"
                disabled={clipIdx === clips.length - 1}
                onClick={() => onMoveClip(clip.id, 1)}
              >
                <ArrowRight size={14} />
              </button>
              <button
                className="btn btn-ghost btn-icon"
                title="複製此片段"
                onClick={() => onDuplicateClip(clip.id)}
              >
                <Copy size={14} />
              </button>
              <button
                className="btn btn-danger-ghost btn-icon"
                title="刪除此片段"
                onClick={() => onDeleteClip(clip.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="panel-scroll">
            {/* Timing / Trim */}
            <div className="inspector-section">
              {clip.type === 'image' ? (
                <>
                  <div className="field-label">
                    <span>相片停留秒數</span>
                    <span className="field-value tabular">{clip.duration.toFixed(1)} 秒</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.5}
                    max={15}
                    step={0.1}
                    value={clip.duration}
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({ ...c, duration: d, trimEnd: d }));
                    }}
                  />
                </>
              ) : (
                <>
                  <div className="field-label">
                    <span>影片裁剪起點（Trim In）</span>
                    <span className="field-value tabular">{clip.trimStart.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={Math.max(0, clip.trimEnd - 0.5)}
                    step={0.1}
                    value={clip.trimStart}
                    onChange={(e) => {
                      const start = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        trimStart: start,
                        duration: Math.max(0.5, Number((c.trimEnd - start).toFixed(2))),
                      }));
                    }}
                  />

                  <div className="field-label" style={{ marginTop: 10 }}>
                    <span>影片裁剪終點（Trim Out）</span>
                    <span className="field-value tabular">{clip.trimEnd.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={Math.min(srcDur, clip.trimStart + 0.5)}
                    max={srcDur}
                    step={0.1}
                    value={clip.trimEnd}
                    onChange={(e) => {
                      const end = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        trimEnd: end,
                        duration: Math.max(0.5, Number((end - c.trimStart).toFixed(2))),
                      }));
                    }}
                  />
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                    已選片段長度：{clip.duration.toFixed(1)} 秒（原片 {srcDur.toFixed(1)} 秒）
                  </div>
                </>
              )}
            </div>

            {/* Video Audio */}
            {clip.type === 'video' && (
              <div className="inspector-section">
                <div className="toggle-row" style={{ marginBottom: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {clip.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    保留影片原聲
                  </span>
                  <button
                    type="button"
                    className={`switch ${!clip.muted ? 'on' : ''}`}
                    onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, muted: !c.muted }))}
                  />
                </div>
                {!clip.muted && (
                  <>
                    <div className="field-label">
                      <span>原聲音量</span>
                      <span className="field-value tabular">
                        {Math.round(clip.volume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={0}
                      max={1}
                      step={0.02}
                      value={clip.volume}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (c) => ({ ...c, volume: Number(e.target.value) }))
                      }
                    />
                  </>
                )}
              </div>
            )}

            {/* Caption */}
            <div className="inspector-section">
              <div className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Type size={13} />
                  回憶字幕 Caption
                </span>
                {clip.takenAt && (
                  <button
                    className="chip-btn"
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: {
                          ...c.caption,
                          text: c.caption.text
                            ? `${c.caption.text} ${formatDateShort(c.takenAt)}`
                            : formatDateShort(c.takenAt),
                        },
                      }))
                    }
                  >
                    <Calendar size={11} />
                    插入拍攝日期
                  </button>
                )}
              </div>

              <textarea
                id="input-caption-text"
                className="textarea-control"
                placeholder="輸入想留下的回憶文字（支援換行）..."
                value={clip.caption.text}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    caption: { ...c.caption, text: e.target.value },
                  }))
                }
              />

              <div className="toggle-row" style={{ marginTop: 10 }}>
                <span style={{ fontSize: 12.5 }}>左上角顯示拍攝日期標記</span>
                <button
                  type="button"
                  className={`switch ${clip.caption.showDateBadge ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      caption: { ...c.caption, showDateBadge: !c.caption.showDateBadge },
                    }))
                  }
                />
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>字體風格</span>
              </div>
              <div className="option-grid-2">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    className={`option-pill ${clip.caption.font === f.value ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, font: f.value },
                      }))
                    }
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>位置</span>
              </div>
              <div className="option-grid-3">
                {(
                  [
                    ['top', '上方'],
                    ['center', '置中'],
                    ['bottom', '下方'],
                  ] as Array<[CaptionPosition, string]>
                ).map(([pos, label]) => (
                  <button
                    key={pos}
                    className={`option-pill ${clip.caption.position === pos ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, position: pos },
                      }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>字幕動畫</span>
              </div>
              <div className="option-grid-2">
                {(
                  [
                    ['fade', '柔和淡入'],
                    ['slide-up', '上滑浮現'],
                    ['typewriter', '打字機'],
                    ['none', '無動畫'],
                  ] as Array<[CaptionAnimation, string]>
                ).map(([anim, label]) => (
                  <button
                    key={anim}
                    className={`option-pill ${clip.caption.animation === anim ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, animation: anim },
                      }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>文字底樣式</span>
              </div>
              <div className="option-grid-2">
                {(
                  [
                    ['pill', '半透黑膠囊'],
                    ['box', '清爽白底條'],
                    ['shadow', '電影陰影'],
                    ['none', '純淨無底'],
                  ] as Array<[CaptionBgStyle, string]>
                ).map(([bg, label]) => (
                  <button
                    key={bg}
                    className={`option-pill ${clip.caption.bgStyle === bg ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, bgStyle: bg },
                      }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>字體大小</span>
                <span className="field-value tabular">{clip.caption.fontSize}px</span>
              </div>
              <input
                type="range"
                className="range-slider"
                min={24}
                max={68}
                step={2}
                value={clip.caption.fontSize}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    caption: { ...c.caption, fontSize: Number(e.target.value) },
                  }))
                }
              />

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>文字顏色</span>
              </div>
              <div className="color-swatches">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`color-swatch ${clip.caption.color === hex ? 'active' : ''}`}
                    style={{ background: hex }}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, color: hex },
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            {/* Framing & Ken Burns & Filter */}
            <div className="inspector-section">
              <div className="field-label">
                <span>畫面適配模式</span>
              </div>
              <div className="option-grid-3">
                {(
                  [
                    ['cover', '填滿裁切'],
                    ['blur', '模糊背景'],
                    ['frame', '留白相框'],
                  ] as Array<[FitMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    className={`option-pill ${clip.fitMode === mode ? 'active' : ''}`}
                    onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, fitMode: mode }))}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {clip.type === 'image' && (
                <>
                  <div className="field-label" style={{ marginTop: 14 }}>
                    <span>Ken Burns 動態運鏡</span>
                  </div>
                  <div className="option-grid-2">
                    {KEN_BURNS_OPTIONS.map((kb) => (
                      <button
                        key={kb.value}
                        className={`option-pill ${clip.kenBurns === kb.value ? 'active' : ''}`}
                        onClick={() =>
                          onUpdateClip(clip.id, (c) => ({ ...c, kenBurns: kb.value }))
                        }
                      >
                        {kb.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="field-label" style={{ marginTop: 14 }}>
                <span>單段氛圍濾鏡</span>
              </div>
              <div className="option-grid-3">
                {FILTER_OPTIONS.map((fl) => (
                  <button
                    key={fl.value}
                    className={`option-pill ${clip.filter === fl.value ? 'active' : ''}`}
                    onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, filter: fl.value }))}
                  >
                    {fl.value === 'none' ? '跟隨全域' : fl.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      );
    }
  }

  // 4. Default Global Inspector
  return (
    <aside className="panel panel-right">
      <div className="inspector-header">
        <h3>
          <Sparkles size={15} style={{ color: 'var(--accent)' }} />
          整體風格設定
        </h3>
      </div>
      <div className="panel-scroll">
        <div className="inspector-section">
          <div className="field-label">
            <span>全片調色濾鏡</span>
          </div>
          <div className="option-grid-2">
            {FILTER_OPTIONS.map((fl) => (
              <button
                key={fl.value}
                className={`option-pill ${globalFilter === fl.value ? 'active' : ''}`}
                onClick={() => onChangeGlobalFilter(fl.value)}
              >
                {fl.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.7 }}>
          <strong style={{ color: 'var(--text-secondary)' }}>快速小貼士：</strong>
          <br />• 點擊時間軸上任意片段，可調整秒數、裁剪影片、加上 Caption 與動態運鏡。
          <br />• 點擊片段之間的圓形圖示，可自訂轉場動畫。
          <br />• 按鍵盤 <strong>Space</strong> 可快速播放／暫停預覽。
        </div>
      </div>
    </aside>
  );
};
