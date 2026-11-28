'use client';
import { useState, useEffect, useRef } from 'react';
import { CalendarDays, ChevronRight, ChevronLeft, Clock, Check } from 'lucide-react';

export function SchedulePicker({ label, value, onChange }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const today = new Date();
  const selected = value ? new Date(value) : null;
  const [month, setMonth] = useState(
    () => new Date((selected || today).getFullYear(), (selected || today).getMonth(), 1)
  );
  const [draftDate, setDraftDate] = useState('');
  const [hour, setHour] = useState('09');
  const [minute, setMinute] = useState('00');

  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

  function toggle() {
    if (!open) {
      const date = selected || today;
      setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      setDraftDate(dateKey(date));
      setHour(selected ? pad(selected.getHours()) : '09');
      setMinute(selected ? pad(selected.getMinutes()) : '00');
    }
    setOpen(!open);
  }

  const offset = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  return (
    <div
      className="schedule-field"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setOpen(false);
          root.current?.querySelector('button')?.focus();
        }
      }}
    >
      <span className="schedule-label">
        {label}
        <span>ไม่บังคับ</span>
      </span>
      <button
        type="button"
        className={'schedule-trigger ' + (open ? 'is-open' : '')}
        aria-expanded={open}
        aria-label={label}
        onClick={toggle}
      >
        <span className="schedule-calendar-icon">
          <CalendarDays size={19} />
        </span>
        <span className="schedule-value">
          {selected ? (
            <>
              <strong>
                {selected.toLocaleDateString('th-TH', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </strong>
              <small>
                เวลา {pad(selected.getHours())}:{pad(selected.getMinutes())} น.
              </small>
            </>
          ) : (
            <span className="schedule-placeholder">เลือกวันที่และเวลา</span>
          )}
        </span>
        <ChevronRight size={16} className={open ? 'turned' : ''} />
      </button>

      {open && (
        <div className="schedule-popover" role="dialog" aria-label={label}>
          <div className="schedule-month">
            <button
              type="button"
              aria-label="เดือนก่อนหน้า"
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            >
              <ChevronLeft size={18} />
            </button>
            <strong>{month.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}</strong>
            <button
              type="button"
              aria-label="เดือนถัดไป"
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="schedule-days">
            {['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map((day) => (
              <span key={day}>{day}</span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={'blank' + i} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
              const key = dateKey(date);
              return (
                <button
                  type="button"
                  key={key}
                  aria-label={date.toLocaleDateString('th-TH')}
                  aria-pressed={draftDate === key}
                  className={
                    (draftDate === key ? 'selected ' : '') + (dateKey(today) === key ? 'today' : '')
                  }
                  onClick={() => setDraftDate(key)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          <div className="schedule-time">
            <span>
              <Clock size={16} />
              เวลาสอบ
            </span>
            <div className="schedule-time-display">
              {[
                { value: hour, set: setHour, max: 24, label: 'ชั่วโมง' },
                { value: minute, set: setMinute, max: 60, label: 'นาที' },
              ].map((part, i) => (
                <div className="schedule-time-part" key={part.label}>
                  {i === 1 && <span className="schedule-time-colon">:</span>}
                  <button
                    type="button"
                    aria-label={'เพิ่ม' + part.label}
                    onClick={() => part.set(pad((Number(part.value) + 1) % part.max))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <input
                    aria-label={part.label}
                    inputMode="numeric"
                    maxLength={2}
                    value={part.value}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (/^\d{0,2}$/.test(next) && Number(next) < part.max) part.set(next);
                    }}
                    onBlur={() => part.set(pad(Number(part.value)))}
                  />
                  <button
                    type="button"
                    aria-label={'ลด' + part.label}
                    onClick={() => part.set(pad((Number(part.value) + part.max - 1) % part.max))}
                  >
                    <ChevronRight size={16} />
                  </button>
                  <small>{part.label}</small>
                </div>
              ))}
            </div>
            <span className="schedule-time-caption">รูปแบบ 24 ชั่วโมง</span>
          </div>

          <div className="schedule-picker-actions">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              ล้างค่า
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftDate(dateKey(today));
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
              }}
            >
              วันนี้
            </button>
            <button
              type="button"
              className="schedule-apply"
              onClick={() => {
                onChange(`${draftDate}T${hour}:${minute}`);
                setOpen(false);
              }}
            >
              ยืนยัน
              <Check size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
