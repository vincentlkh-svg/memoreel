import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Calendar,
  Copy,
  MapPin,
  Minus,
  Move,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  CaptionAnimation,
  CaptionBgStyle,
  CaptionFont,
  CaptionGridPosition,
  CaptionOrnament,
  CaptionTextAlign,
  ClipItem,
  ExtraCaptionItem,
} from '../types';
import { getClipCaptions, normalizeCaptionPosition } from '../types';
import { formatDateShort, generateId } from '../utils/format';
import { AccordionSection } from './AccordionSection';

interface CaptionEditorSectionProps {
  clip: ClipItem;
  onUpdateClip: (updater: (clip: ClipItem) => ClipItem) => void;
}

const NINE_GRID_OPTIONS: Array<{ value: CaptionGridPosition; label: string }> = [
  { value: 'top-left', label: '左上' },
  { value: 'top-center', label: '正上' },
  { value: 'top-right', label: '右上' },
  { value: 'middle-left', label: '左中' },
  { value: 'middle-center', label: '正中' },
  { value: 'middle-right', label: '右中' },
  { value: 'bottom-left', label: '左下' },
  { value: 'bottom-center', label: '正下' },
  { value: 'bottom-right', label: '右下' },
];

const ART_STYLE_OPTIONS: Array<{ value: CaptionBgStyle; label: string }> = [
  { value: 'pill', label: '半透黑膠囊' },
  { value: 'box', label: '清爽白底條' },
  { value: 'polaroid-tape', label: '紙膠帶貼紙' },
  { value: 'gold-ribbon', label: '典雅金框' },
  { value: 'brush-stroke', label: '水彩筆刷' },
  { value: 'neon-glow', label: '霓虹發光' },
  { value: 'speech-bubble', label: '漫畫對話框' },
  { value: 'stamp-badge', label: '郵票徽章' },
  { value: 'gradient-pill', label: '漸層霓彩' },
  { value: 'film-subtitle', label: '電影字幕風' },
  { value: 'shadow', label: '電影陰影' },
  { value: 'none', label: '純淨無底' },
];

const ORNAMENT_OPTIONS: Array<{ value: CaptionOrnament; label: string }> = [
  { value: 'none', label: '無裝飾' },
  { value: 'sparkles', label: '✨ 星光' },
  { value: 'hearts', label: '💛 愛心' },
  { value: 'laurel', label: '🌿 花葉' },
  { value: 'quotes', label: '❝ 引號' },
  { value: 'underline', label: '〰️ 波浪線' },
  { value: 'stars', label: '⭐ 星星' },
];

const FONT_OPTIONS: Array<{ value: CaptionFont; label: string }> = [
  { value: 'sans', label: '思源黑體' },
  { value: 'serif', label: '優雅宋體' },
  { value: 'rounded', label: '溫潤圓體' },
  { value: 'handwriting', label: '文青手寫' },
];

const TEXT_ALIGN_OPTIONS: Array<{
  value: CaptionTextAlign;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: 'left', label: '靠左拍齊', icon: <AlignLeft size={12} /> },
  { value: 'center', label: '置中對齊', icon: <AlignCenter size={12} /> },
  { value: 'right', label: '靠右拍齊', icon: <AlignRight size={12} /> },
];

const FONT_SIZE_PRESETS: Array<{ label: string; size: number }> = [
  { label: '細', size: 24 },
  { label: '中', size: 40 },
  { label: '大', size: 58 },
  { label: '特大', size: 80 },
  { label: '巨幅', size: 104 },
];

const COLOR_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#FFFFFF', label: '純白' },
  { hex: '#F1F5F9', label: '霧白' },
  { hex: '#FEF3C7', label: '暖米' },
  { hex: '#FDE047', label: '陽光黃' },
  { hex: '#FDBA74', label: '蜜桃橘' },
  { hex: '#FB7185', label: '珊瑚粉' },
  { hex: '#F43F5E', label: '玫瑰紅' },
  { hex: '#F9A8D4', label: '櫻花粉' },
  { hex: '#C084FC', label: '薰衣草' },
  { hex: '#7C3AED', label: '典雅紫' },
  { hex: '#38BDF8', label: '晴空藍' },
  { hex: '#2563EB', label: '寶石藍' },
  { hex: '#34D399', label: '薄荷綠' },
  { hex: '#059669', label: '森林綠' },
  { hex: '#78350F', label: '焦糖棕' },
  { hex: '#111827', label: '深墨黑' },
];

const ORNAMENT_COLOR_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#FDE047', label: '金色星光' },
  { hex: '#F59E0B', label: '琥珀金' },
  { hex: '#FB7185', label: '玫瑰粉' },
  { hex: '#F43F5E', label: '熱情紅' },
  { hex: '#F9A8D4', label: '櫻花粉' },
  { hex: '#C084FC', label: '薰衣草紫' },
  { hex: '#38BDF8', label: '晴空藍' },
  { hex: '#34D399', label: '薄荷綠' },
  { hex: '#059669', label: '森葉綠' },
  { hex: '#FFFFFF', label: '純白' },
  { hex: '#92400E', label: '復古棕' },
  { hex: '#111827', label: '深墨黑' },
];

export const CaptionEditorSection: React.FC<CaptionEditorSectionProps> = ({
  clip,
  onUpdateClip,
}) => {
  const captions = getClipCaptions(clip);
  const [activeId, setActiveId] = useState<string>('primary');
  const [openArt, setOpenArt] = useState(true);
  const [openPos, setOpenPos] = useState(false);
  const [openTypo, setOpenTypo] = useState(false);

  useEffect(() => {
    if (!captions.some((c) => c.id === activeId)) {
      setActiveId('primary');
    }
  }, [clip.id, captions.length, activeId]);

  const activeCaption = captions.find((c) => c.id === activeId) ?? captions[0];
  const activeIndex = captions.findIndex((c) => c.id === activeCaption.id);

  const patchActiveCaption = (patch: Partial<ExtraCaptionItem>) => {
    onUpdateClip((c) => {
      if (activeCaption.id === 'primary') {
        return {
          ...c,
          caption: {
            ...c.caption,
            ...patch,
          },
        };
      }
      return {
        ...c,
        extraCaptions: (c.extraCaptions ?? []).map((ec) =>
          ec.id === activeCaption.id ? { ...ec, ...patch } : ec
        ),
      };
    });
  };

  const setActiveFontSize = (nextSize: number) => {
    const clamped = Math.max(16, Math.min(120, Math.round(nextSize)));
    patchActiveCaption({ fontSize: clamped });
  };

  const handleApplyFontSizeToAllCaptions = () => {
    const size = activeCaption.fontSize;
    onUpdateClip((c) => ({
      ...c,
      caption: { ...c.caption, fontSize: size },
      extraCaptions: c.extraCaptions?.map((ec) => ({ ...ec, fontSize: size })),
    }));
  };

  const handleAddCaption = () => {
    const usedPositions = new Set(captions.map((c) => normalizeCaptionPosition(c.position)));
    const preferredOrder: CaptionGridPosition[] = [
      'top-center',
      'middle-center',
      'bottom-left',
      'top-right',
      'bottom-right',
      'top-left',
      'bottom-center',
    ];
    const nextPos = preferredOrder.find((p) => !usedPositions.has(p)) ?? 'top-center';
    const nextStyles: CaptionBgStyle[] = ['polaroid-tape', 'gold-ribbon', 'stamp-badge', 'brush-stroke'];
    const newId = generateId('cap');
    const newItem: ExtraCaptionItem = {
      id: newId,
      text: `回憶標籤 ${captions.length + 1}`,
      font: 'rounded',
      textAlign: 'center',
      fontSize: 36,
      color: '#FFFFFF',
      bgStyle: nextStyles[(captions.length - 1) % nextStyles.length],
      ornament: 'sparkles',
      ornamentColor: undefined,
      position: nextPos,
      offsetX: 0,
      offsetY: 0,
      animation: 'fade',
    };

    onUpdateClip((c) => ({
      ...c,
      extraCaptions: [...(c.extraCaptions ?? []), newItem],
    }));
    setActiveId(newId);
  };

  const handleDuplicateCaption = () => {
    const newId = generateId('cap');
    const clone: ExtraCaptionItem = {
      ...activeCaption,
      id: newId,
      offsetY: Math.min(35, (activeCaption.offsetY ?? 0) - 10),
    };
    onUpdateClip((c) => ({
      ...c,
      extraCaptions: [...(c.extraCaptions ?? []), clone],
    }));
    setActiveId(newId);
  };

  const handleDeleteCaption = () => {
    if (activeCaption.id === 'primary') {
      // Promote first extra caption to primary if one exists, else clear primary text
      onUpdateClip((c) => {
        const extras = c.extraCaptions ?? [];
        if (extras.length > 0) {
          const [first, ...rest] = extras;
          return {
            ...c,
            caption: {
              ...c.caption,
              text: first.text,
              font: first.font,
              textAlign: first.textAlign ?? 'center',
              fontSize: first.fontSize,
              color: first.color,
              bgStyle: first.bgStyle,
              ornament: first.ornament ?? 'none',
              ornamentColor: first.ornamentColor,
              position: first.position,
              offsetX: first.offsetX ?? 0,
              offsetY: first.offsetY ?? 0,
              animation: first.animation,
            },
            extraCaptions: rest,
          };
        }
        return { ...c, caption: { ...c.caption, text: '' } };
      });
      setActiveId('primary');
    } else {
      onUpdateClip((c) => ({
        ...c,
        extraCaptions: (c.extraCaptions ?? []).filter((ec) => ec.id !== activeCaption.id),
      }));
      setActiveId('primary');
    }
  };

  const gridPos = normalizeCaptionPosition(activeCaption.position);
  const gridCol = gridPos.split('-')[1] as CaptionTextAlign;
  const activeTextAlign: CaptionTextAlign = activeCaption.textAlign ?? gridCol;
  const offsetX = activeCaption.offsetX ?? 0;
  const offsetY = activeCaption.offsetY ?? 0;
  const artStyleLabel =
    ART_STYLE_OPTIONS.find((o) => o.value === activeCaption.bgStyle)?.label ?? '半透黑膠囊';
  const fontLabel = FONT_OPTIONS.find((o) => o.value === activeCaption.font)?.label ?? '思源黑體';
  const alignLabel =
    TEXT_ALIGN_OPTIONS.find((o) => o.value === activeTextAlign)?.label ?? '置中對齊';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Multi-Caption Tab Bar */}
      <div className="caption-tabs-bar" id="panel-caption-tabs">
        {captions.map((cap, idx) => (
          <button
            key={cap.id}
            id={`btn-caption-tab-${idx}`}
            type="button"
            className={`chip-btn ${activeCaption.id === cap.id ? 'active' : ''}`}
            onClick={() => setActiveId(cap.id)}
          >
            字幕 {idx + 1}
          </button>
        ))}
        <button
          id="btn-add-caption"
          type="button"
          className="chip-btn"
          style={{ borderStyle: 'dashed', color: 'var(--accent)', borderColor: 'var(--accent-border)' }}
          onClick={handleAddCaption}
        >
          <Plus size={11} />
          新增字幕
        </button>
      </div>

      {/* Active Caption Header & Textarea */}
      <div>
        <div className="field-label">
          <span>第 {activeIndex + 1} 組字幕內容</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {clip.takenAt && (
              <button
                type="button"
                className="chip-btn"
                style={{ padding: '2px 6px', fontSize: 10.5 }}
                onClick={() =>
                  patchActiveCaption({
                    text: activeCaption.text
                      ? `${activeCaption.text} ${formatDateShort(clip.takenAt)}`
                      : formatDateShort(clip.takenAt),
                  })
                }
              >
                <Calendar size={10} />
                日期
              </button>
            )}
            {clip.locationName?.trim() && (
              <button
                id="btn-insert-location"
                type="button"
                className="chip-btn"
                style={{ padding: '2px 6px', fontSize: 10.5 }}
                onClick={() =>
                  patchActiveCaption({
                    text: activeCaption.text
                      ? `${activeCaption.text} · ${clip.locationName}`
                      : clip.locationName ?? '',
                  })
                }
              >
                <MapPin size={10} />
                地點
              </button>
            )}
            <button
              id="btn-duplicate-caption"
              type="button"
              className="chip-btn"
              style={{ padding: '2px 6px', fontSize: 10.5 }}
              title="複製此組字幕"
              onClick={handleDuplicateCaption}
            >
              <Copy size={10} />
            </button>
            <button
              id="btn-delete-caption"
              type="button"
              className="chip-btn"
              style={{ padding: '2px 6px', fontSize: 10.5, color: 'var(--danger)' }}
              title={captions.length > 1 ? '刪除此組字幕' : '清空字幕文字'}
              onClick={handleDeleteCaption}
            >
              <Trash2 size={10} />
            </button>
          </div>
        </div>

        <textarea
          id="input-caption-text"
          className="textarea-control"
          style={{ textAlign: activeTextAlign }}
          placeholder="輸入想留下的回憶文字（支援換行）..."
          value={activeCaption.text}
          onChange={(e) => patchActiveCaption({ text: e.target.value })}
        />
      </div>

      {/* Direct Always-Visible Font Size Control */}
      <div
        id="panel-caption-font-size"
        style={{
          padding: '8px 10px',
          borderRadius: 10,
          background: 'var(--bg-app)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Type size={12} style={{ color: 'var(--accent)' }} />
            字體大小
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              id="btn-caption-size-dec"
              type="button"
              className="chip-btn"
              style={{ padding: '2px 6px' }}
              title="縮小字體"
              onClick={() => setActiveFontSize(activeCaption.fontSize - 4)}
            >
              <Minus size={11} />
            </button>
            <span
              className="field-value tabular"
              style={{ minWidth: 42, textAlign: 'center', fontSize: 12 }}
            >
              {activeCaption.fontSize}px
            </span>
            <button
              id="btn-caption-size-inc"
              type="button"
              className="chip-btn"
              style={{ padding: '2px 6px' }}
              title="放大字體"
              onClick={() => setActiveFontSize(activeCaption.fontSize + 4)}
            >
              <Plus size={11} />
            </button>
          </div>
        </div>

        <input
          id="slider-caption-font-size"
          type="range"
          className="range-slider"
          min={16}
          max={120}
          step={2}
          value={activeCaption.fontSize}
          onChange={(e) => setActiveFontSize(Number(e.target.value))}
        />

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
          {FONT_SIZE_PRESETS.map((preset) => (
            <button
              key={preset.size}
              id={`btn-caption-size-${preset.size}`}
              type="button"
              className={`chip-btn ${
                Math.abs(activeCaption.fontSize - preset.size) <= 2 ? 'active' : ''
              }`}
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => setActiveFontSize(preset.size)}
            >
              {preset.label}
            </button>
          ))}
          {captions.length > 1 && (
            <button
              id="btn-caption-size-apply-all"
              type="button"
              className="chip-btn"
              style={{ padding: '2px 7px', fontSize: 10.5, marginLeft: 'auto' }}
              title="將此字體大小套用到本片段全部字幕"
              onClick={handleApplyFontSizeToAllCaptions}
            >
              套用全部字幕
            </button>
          )}
        </div>
      </div>

      {/* Sub-Accordion 1: Artistic Design Styles, Ornaments & Ornament Color */}
      <AccordionSection
        id="acc-caption-art"
        variant="sub"
        title="藝術設計與裝飾元素"
        icon={<Sparkles size={13} />}
        summary={artStyleLabel}
        isOpen={openArt}
        onToggle={() => setOpenArt((v) => !v)}
      >
        <div className="field-label" style={{ marginBottom: 6 }}>
          <span style={{ fontSize: 11.5 }}>預設藝術設計（12 款）</span>
        </div>
        <div className="option-grid-2">
          {ART_STYLE_OPTIONS.map((st) => (
            <button
              key={st.value}
              id={`btn-cap-style-${st.value}`}
              type="button"
              className={`option-pill ${activeCaption.bgStyle === st.value ? 'active' : ''}`}
              onClick={() => patchActiveCaption({ bgStyle: st.value })}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="field-label" style={{ marginTop: 12, marginBottom: 6 }}>
          <span style={{ fontSize: 11.5 }}>向量裝飾元素</span>
        </div>
        <div className="option-grid-2">
          {ORNAMENT_OPTIONS.map((orn) => (
            <button
              key={orn.value}
              id={`btn-cap-orn-${orn.value}`}
              type="button"
              className={`option-pill ${(activeCaption.ornament ?? 'none') === orn.value ? 'active' : ''}`}
              onClick={() => patchActiveCaption({ ornament: orn.value })}
            >
              {orn.label}
            </button>
          ))}
        </div>

        {(activeCaption.ornament ?? 'none') !== 'none' && (
          <div style={{ marginTop: 10 }} id="panel-ornament-color">
            <div className="field-label" style={{ marginBottom: 6 }}>
              <span style={{ fontSize: 11.5 }}>裝飾元素顏色</span>
              {activeCaption.ornamentColor && (
                <button
                  id="btn-orn-color-auto"
                  type="button"
                  className="chip-btn"
                  style={{ padding: '2px 7px', fontSize: 10.5 }}
                  onClick={() => patchActiveCaption({ ornamentColor: undefined })}
                >
                  恢復自動配色
                </button>
              )}
            </div>
            <div className="color-swatches">
              <button
                type="button"
                className={`chip-btn ${!activeCaption.ornamentColor ? 'active' : ''}`}
                style={{ padding: '2px 7px', fontSize: 11, height: 24 }}
                onClick={() => patchActiveCaption({ ornamentColor: undefined })}
              >
                自動
              </button>
              {ORNAMENT_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.label}
                  className={`color-swatch ${
                    activeCaption.ornamentColor?.toUpperCase() === sw.hex ? 'active' : ''
                  }`}
                  style={{ background: sw.hex }}
                  onClick={() => patchActiveCaption({ ornamentColor: sw.hex })}
                />
              ))}
              <label className="color-custom-picker" title="自訂裝飾顏色">
                <input
                  id="input-orn-color-custom"
                  type="color"
                  value={activeCaption.ornamentColor ?? '#FDE047'}
                  onChange={(e) => patchActiveCaption({ ornamentColor: e.target.value })}
                />
                自訂
              </label>
            </div>
          </div>
        )}
      </AccordionSection>

      {/* Sub-Accordion 2: 9-Grid Position & Fine-Tune Offsets */}
      <AccordionSection
        id="acc-caption-position"
        variant="sub"
        title="九宮格位置與微調"
        icon={<Move size={13} />}
        summary={NINE_GRID_OPTIONS.find((o) => o.value === gridPos)?.label ?? '正下'}
        isOpen={openPos}
        onToggle={() => setOpenPos((v) => !v)}
      >
        <div className="nine-grid-picker" role="group" aria-label="字幕九宮格位置">
          {NINE_GRID_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              id={`btn-pos-${opt.value}`}
              type="button"
              className={`nine-grid-cell ${gridPos === opt.value ? 'active' : ''}`}
              onClick={() => patchActiveCaption({ position: opt.value })}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="finetune-box">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              位置微調
            </span>
            {(offsetX !== 0 || offsetY !== 0) && (
              <button
                id="btn-reset-caption-offset"
                type="button"
                className="chip-btn"
                style={{ padding: '2px 7px', fontSize: 11 }}
                onClick={() => patchActiveCaption({ offsetX: 0, offsetY: 0 })}
              >
                <RotateCcw size={10} />
                重設
              </button>
            )}
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 4 }}>
              <span style={{ fontWeight: 500, fontSize: 11.5 }}>水平微調 X</span>
              <span className="field-value tabular">
                {offsetX > 0 ? `+${offsetX}%` : `${offsetX}%`}
              </span>
            </div>
            <input
              id="slider-caption-offset-x"
              type="range"
              className="range-slider"
              min={-35}
              max={35}
              step={1}
              value={offsetX}
              onChange={(e) => patchActiveCaption({ offsetX: Number(e.target.value) })}
            />
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 4 }}>
              <span style={{ fontWeight: 500, fontSize: 11.5 }}>垂直微調 Y</span>
              <span className="field-value tabular">
                {offsetY > 0 ? `+${offsetY}%` : `${offsetY}%`}
              </span>
            </div>
            <input
              id="slider-caption-offset-y"
              type="range"
              className="range-slider"
              min={-35}
              max={35}
              step={1}
              value={offsetY}
              onChange={(e) => patchActiveCaption({ offsetY: Number(e.target.value) })}
            />
          </div>
        </div>
      </AccordionSection>

      {/* Sub-Accordion 3: Font Family, Text Alignment, Color & Animation */}
      <AccordionSection
        id="acc-caption-typo"
        variant="sub"
        title="字體、對齊、顏色與動畫"
        icon={<Palette size={13} />}
        summary={`${fontLabel} · ${alignLabel}`}
        isOpen={openTypo}
        onToggle={() => setOpenTypo((v) => !v)}
      >
        <div className="field-label" style={{ marginBottom: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
            <Type size={11} />
            字體風格
          </span>
        </div>
        <div className="option-grid-2">
          {FONT_OPTIONS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`option-pill ${activeCaption.font === f.value ? 'active' : ''}`}
              onClick={() => patchActiveCaption({ font: f.value })}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="field-label" style={{ marginTop: 12, marginBottom: 6 }}>
          <span style={{ fontSize: 11.5 }}>文字對齊方式</span>
        </div>
        <div className="option-grid-3" id="panel-caption-align">
          {TEXT_ALIGN_OPTIONS.map((al) => (
            <button
              key={al.value}
              id={`btn-cap-align-${al.value}`}
              type="button"
              className={`option-pill ${activeTextAlign === al.value ? 'active' : ''}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                fontSize: 11,
                padding: '6px 4px',
              }}
              onClick={() => patchActiveCaption({ textAlign: al.value })}
            >
              {al.icon}
              {al.label}
            </button>
          ))}
        </div>

        <div className="field-label" style={{ marginTop: 12, marginBottom: 6 }}>
          <span style={{ fontSize: 11.5 }}>文字顏色</span>
        </div>
        <div className="color-swatches" id="panel-caption-colors">
          {COLOR_SWATCHES.map((sw) => (
            <button
              key={sw.hex}
              type="button"
              title={sw.label}
              className={`color-swatch ${
                activeCaption.color.toUpperCase() === sw.hex ? 'active' : ''
              }`}
              style={{ background: sw.hex }}
              onClick={() => patchActiveCaption({ color: sw.hex })}
            />
          ))}
          <label className="color-custom-picker" title="自訂文字顏色">
            <input
              id="input-caption-color-custom"
              type="color"
              value={activeCaption.color}
              onChange={(e) => patchActiveCaption({ color: e.target.value })}
            />
            自訂
          </label>
        </div>

        <div className="field-label" style={{ marginTop: 12, marginBottom: 6 }}>
          <span style={{ fontSize: 11.5 }}>字幕動畫</span>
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
              type="button"
              className={`option-pill ${activeCaption.animation === anim ? 'active' : ''}`}
              onClick={() => patchActiveCaption({ animation: anim })}
            >
              {label}
            </button>
          ))}
        </div>
      </AccordionSection>
    </div>
  );
};
