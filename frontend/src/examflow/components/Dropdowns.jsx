'use client';
import { useState, useEffect, useRef } from 'react';
import { ChevronRight, Check, BookOpen, Search } from 'lucide-react';
import { reviewStatusLabels } from '../constants/examConstants';

export function FilterDropdown({ value, onChange, label, options }) {
  const trigger = useRef(null);
  const popup = useRef(null);

  function close() {
    popup.current?.hidePopover();
  }

  function open() {
    const rect = trigger.current.getBoundingClientRect();
    const el = popup.current;
    el.style.width = rect.width + 'px';
    el.style.left = Math.min(rect.left, window.innerWidth - rect.width - 8) + 'px';
    const height = options.length * 42 + 12;
    el.style.top =
      (rect.bottom + height > window.innerHeight
        ? Math.max(8, rect.top - height - 6)
        : rect.bottom + 6) + 'px';
    el.showPopover();
    requestAnimationFrame(() => {
      el.querySelector('[aria-selected="true"]')?.focus();
    });
  }

  useEffect(() => {
    const dismiss = () => close();
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, []);

  return (
    <div className="filter-dropdown">
      <span className="filter-label">{label}</span>
      <button
        ref={trigger}
        type="button"
        className="filter-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            open();
          }
        }}
      >
        <span>{options.find(([key]) => key === value)?.[1]}</span>
        <ChevronRight size={16} />
      </button>
      <div
        ref={popup}
        popover="auto"
        role="listbox"
        aria-label={label}
        className="filter-options"
        onKeyDown={(e) => {
          const buttons = Array.from(popup.current.querySelectorAll('[role="option"]'));
          const index = buttons.indexOf(document.activeElement);
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
            e.preventDefault();
            buttons[
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? buttons.length - 1
                  : (index + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
            ]?.focus();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            close();
            trigger.current?.focus();
          }
        }}
      >
        {options.map(([key, text]) => (
          <button
            type="button"
            role="option"
            aria-selected={value === key}
            key={key}
            onClick={() => {
              onChange(key);
              close();
              trigger.current?.focus();
            }}
          >
            <span>{text}</span>
            {value === key && <Check size={16} />}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CourseDropdown({ value, onChange, options, label, id }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const visible = options.filter((option) =>
    option.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  );

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      className="course-dropdown"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault();
          const items = Array.from(root.current?.querySelectorAll('[role="menuitemradio"]') || []);
          const index = items.indexOf(document.activeElement);
          items[
            (index + (e.key === 'ArrowDown' ? 1 : items.length - 1) + items.length) % items.length
          ]?.focus();
        }
      }}
    >
      <button
        type="button"
        id={id}
        ref={trigger}
        className={'course-dropdown-trigger ' + (open ? 'is-open' : '')}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setSearch('');
          setOpen(!open);
        }}
      >
        <BookOpen size={17} />
        <span>{options.find((option) => option.key === value)?.name || label}</span>
        <ChevronRight size={15} className={open ? 'turned' : ''} />
      </button>

      {open && (
        <div className="course-dropdown-panel">
          <div className="course-dropdown-search">
            <Search size={15} />
            <input
              autoFocus
              aria-label="ค้นหารายวิชา"
              placeholder="ค้นหารายวิชา…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && visible.length) {
                  e.preventDefault();
                  onChange(visible[0].key);
                  close();
                }
              }}
            />
          </div>
          <div className="course-dropdown-options" role="menu" aria-label={label}>
            {visible.map((option) => (
              <button
                type="button"
                role="menuitemradio"
                aria-checked={value === option.key}
                className={value === option.key ? 'selected' : ''}
                key={option.key}
                onClick={() => {
                  onChange(option.key);
                  close();
                }}
              >
                <span className="course-option-icon">
                  <BookOpen size={15} />
                </span>
                <span>{option.name}</span>
                {value === option.key && <Check size={15} />}
              </button>
            ))}
            {!visible.length && <p>ไม่พบรายวิชาที่ค้นหา</p>}
          </div>
          <div className="course-dropdown-footer">{options.length} รายการ</div>
        </div>
      )}
    </div>
  );
}

export function ReviewDropdown({ value, label, onChange }) {
  const popup = useRef(null);
  const trigger = useRef(null);
  const [saving, setSaving] = useState(false);

  const options = [
    ['pending', 'รอตรวจ'],
    ['normal', 'ปกติ'],
    ['misconduct', 'พบการทุจริต'],
    ...(['reviewed', 'needs_followup'].includes(value) ? [[value, reviewStatusLabels[value]]] : []),
  ];

  return (
    <div className="review-dropdown">
      <button
        ref={trigger}
        type="button"
        className={'review-status-trigger ' + value}
        aria-label={label}
        aria-haspopup="true"
        disabled={saving}
        onClick={() => {
          const rect = trigger.current.getBoundingClientRect();
          const el = popup.current;
          el.style.width = rect.width + 'px';
          el.style.left = rect.left + 'px';
          el.style.top =
            (rect.bottom + 148 > window.innerHeight
              ? Math.max(8, rect.top - 148)
              : rect.bottom + 6) + 'px';
          el.showPopover();
        }}
      >
        <i />
        {saving ? 'กำลังบันทึก…' : options.find((o) => o[0] === value)?.[1]}
        <ChevronRight size={13} />
      </button>
      <div ref={popup} popover="auto" className="review-status-menu">
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            className={value === key ? 'selected' : ''}
            aria-pressed={value === key}
            onClick={async () => {
              popup.current?.hidePopover();
              trigger.current?.focus();
              setSaving(true);
              try {
                await onChange(key);
              } finally {
                setSaving(false);
              }
            }}
          >
            <i className={key} />
            <span>{text}</span>
            {value === key && <Check size={14} />}
          </button>
        ))}
      </div>
    </div>
  );
}
