'use client';
import { useState, useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';

export function QuestionImage({ value, onChange, onError }) {
  const input = useRef(null);
  const [filename, setFilename] = useState('');

  useEffect(() => {
    if (!value) setFilename('');
  }, [value]);

  return (
    <div className="question-image-field">
      <span className="upload-label">รูปประกอบคำถาม</span>
      <div className="image-upload-row">
        <button
          type="button"
          className="image-upload-button"
          onClick={() => input.current?.click()}
        >
          <Plus size={17} />
          {value ? 'เปลี่ยนรูปภาพ' : 'เลือกรูปภาพ'}
        </button>
        <span className="upload-filename">
          {value ? filename || 'แนบรูปภาพแล้ว' : 'PNG, JPG หรือ WebP · ไม่เกิน 1 MB'}
        </span>
        <input
          ref={input}
          className="image-upload-input"
          type="file"
          aria-label="เลือกรูปประกอบคำถาม"
          accept="image/png,image/jpeg,image/webp"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1e6) {
              onError(Error('เลือกรูป PNG, JPEG หรือ WebP ขนาดไม่เกิน 1 MB'));
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              setFilename(file.name);
              onChange(String(reader.result));
            };
            reader.onerror = () => onError(Error('อ่านรูปภาพไม่สำเร็จ'));
            reader.readAsDataURL(file);
          }}
        />
      </div>
      {value && (
        <div className="uploaded-image-preview">
          <img src={value} alt="รูปประกอบคำถาม" />
          <button type="button" className="text-button" onClick={() => onChange('')}>
            ลบรูป
          </button>
        </div>
      )}
    </div>
  );
}
