import React, { useEffect, useState } from 'react';

interface NumericInputProps {
  id?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  unit?: string;
  width?: number;
  ariaLabel?: string;
  onCommit: (next: number) => void;
}

/**
 * Compact inline numeric input paired with sliders so users can type exact
 * seconds or pixel values without the controlled value fighting mid-typing.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  id,
  value,
  min,
  max,
  step = 0.1,
  decimals = 1,
  unit = 's',
  width = 58,
  ariaLabel,
  onCommit,
}) => {
  const formatVal = (n: number) => (decimals > 0 ? n.toFixed(decimals) : String(Math.round(n)));
  const [draft, setDraft] = useState<string>(() => formatVal(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatVal(value));
    }
  }, [value, decimals, focused]);

  const commitDraft = (raw: string) => {
    const parsed = Number.parseFloat(raw.trim());
    if (!Number.isFinite(parsed)) {
      setDraft(formatVal(value));
      return;
    }
    const safeMin = Math.min(min, max);
    const safeMax = Math.max(min, max);
    const clamped = Math.max(safeMin, Math.min(safeMax, parsed));
    const rounded = Number(clamped.toFixed(decimals));
    setDraft(formatVal(rounded));
    if (Math.abs(rounded - value) > 1e-6) {
      onCommit(rounded);
    }
  };

  return (
    <span className="num-input-wrap tabular">
      <input
        id={id}
        type="number"
        className="num-input"
        style={{ width }}
        min={min}
        max={max}
        step={step}
        value={draft}
        aria-label={ariaLabel}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          // Live-update when user clicks native number steppers or enters an in-range number
          const parsed = Number.parseFloat(next);
          if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
            const rounded = Number(parsed.toFixed(decimals));
            if (Math.abs(rounded - value) > 1e-6) {
              onCommit(rounded);
            }
          }
        }}
        onBlur={() => {
          setFocused(false);
          commitDraft(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitDraft(draft);
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(formatVal(value));
            setFocused(false);
            e.currentTarget.blur();
          }
        }}
      />
      {unit && <span className="num-input-unit">{unit}</span>}
    </span>
  );
};
