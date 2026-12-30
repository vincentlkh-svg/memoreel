import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface AccordionSectionProps {
  id?: string;
  title: string;
  icon?: React.ReactNode;
  summary?: string;
  defaultOpen?: boolean;
  isOpen?: boolean;
  onToggle?: () => void;
  variant?: 'main' | 'sub';
  children: React.ReactNode;
}

export const AccordionSection: React.FC<AccordionSectionProps> = ({
  id,
  title,
  icon,
  summary,
  defaultOpen = false,
  isOpen: controlledOpen,
  onToggle,
  variant = 'main',
  children,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    if (onToggle) onToggle();
    else setInternalOpen((v) => !v);
  };

  return (
    <div className={`acc-section acc-${variant} ${open ? 'open' : ''}`}>
      <button
        id={id}
        type="button"
        className={`acc-trigger acc-trigger-${variant}`}
        aria-expanded={open}
        onClick={handleToggle}
      >
        <span className="acc-title-group">
          <span className="acc-chevron">
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          {icon && <span className="acc-icon">{icon}</span>}
          <span className="acc-title">{title}</span>
        </span>
        {summary && <span className="acc-summary">{summary}</span>}
      </button>

      {open && <div className={`acc-body acc-body-${variant}`}>{children}</div>}
    </div>
  );
};
