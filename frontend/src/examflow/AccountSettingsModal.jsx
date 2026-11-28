'use client';
import { useState, useEffect, useRef } from 'react';
import { User, KeyRound, Eye, EyeOff, CheckCircle2, X } from 'lucide-react';
import * as apiModule from './api';
import './examflow-theme.css';

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;

export function AccountSettingsModal({
  open,
  initialTab = 'profile',
  user,
  onClose,
  onUserUpdated,
  onNotify,
}) {
  const [tab, setTab] = useState(initialTab);

  // โปรไฟล์
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  // รหัสผ่าน
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    setTab(initialTab);
    setName(user?.name || '');
    setEmail(user?.email || '');
    setProfileError('');
    setPasswordError('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }, [open, initialTab, user?.name, user?.email]);

  if (!open) return null;

  const pwChecks = [
    { label: 'อย่างน้อย 8 ตัวอักษร', ok: newPassword.length >= 8 },
    { label: 'ตัวพิมพ์ใหญ่ (A–Z)', ok: /[A-Z]/.test(newPassword) },
    { label: 'ตัวพิมพ์เล็ก (a–z)', ok: /[a-z]/.test(newPassword) },
    { label: 'ตัวเลข (0–9)', ok: /\d/.test(newPassword) },
    { label: 'อักขระพิเศษ (!@#$%…)', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];
  const isStrongNewPassword = STRONG_PASSWORD_REGEX.test(newPassword);
  const passwordsMatch = Boolean(confirmPassword) && newPassword === confirmPassword;
  const passedRulesCount = pwChecks.filter((r) => r.ok).length;
  const meterPercent = Math.round((passedRulesCount / pwChecks.length) * 100);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setProfileError('กรุณากรอกชื่อที่ต้องการแสดง');
      return;
    }

    setSavingProfile(true);
    try {
      const fn =
        apiModule?.updateProfile || apiModule?.updateCurrentUser || apiModule?.saveUserProfile;
      let nextUserData = { name: trimmedName, email: trimmedEmail };

      if (typeof fn === 'function') {
        const res = await fn({ name: trimmedName, email: trimmedEmail });
        if (res && typeof res === 'object') {
          nextUserData = { ...nextUserData, ...res };
        }
      } else {
        const res = await fetch('/api/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmedName, email: trimmedEmail }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'ไม่สามารถบันทึกข้อมูลโปรไฟล์ได้');
        }
        nextUserData = {
          ...nextUserData,
          ...(data.user || data || {}),
          name: data.user?.name ?? data?.name ?? trimmedName,
          email: data.user?.email ?? data?.email ?? trimmedEmail,
        };
      }

      const updatedUser = {
        ...(user || {}),
        ...nextUserData,
      };
      onUserUpdated?.(updatedUser);
      onNotify?.('บันทึกข้อมูลโปรไฟล์แล้ว');
      onClose();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกโปรไฟล์');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('กรุณากรอกรหัสผ่านปัจจุบัน');
      return;
    }
    if (!isStrongNewPassword) {
      setPasswordError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร และครบทุกเงื่อนไขความปลอดภัย');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'ไม่สามารถเปลี่ยนรหัสผ่านได้');
      }

      onNotify?.('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div
      className="ef-account-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ef-account-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ef-account-modal">
        <div className="ef-account-head">
          <div className="ef-account-title-wrap">
            <span className="ef-account-badge" aria-hidden="true">
              {tab === 'profile' ? <User size={18} /> : <KeyRound size={18} />}
            </span>
            <div>
              <h2 id="ef-account-modal-title">ตั้งค่าบัญชีผู้ใช้</h2>
              <p>แก้ไขข้อมูลโปรไฟล์หรือเปลี่ยนรหัสผ่านของบัญชี ExamFlow</p>
            </div>
          </div>
          <button
            type="button"
            className="ef-account-close"
            aria-label="ปิดหน้าต่างตั้งค่าบัญชี"
            title="ปิดหน้าต่าง"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="ef-account-tabs" role="tablist" aria-label="ตัวเลือกการตั้งค่าบัญชี">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            className={tab === 'profile' ? 'is-active' : ''}
            onClick={() => setTab('profile')}
          >
            <User size={15} aria-hidden="true" />
            <span>แก้ไขโปรไฟล์</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'password'}
            className={tab === 'password' ? 'is-active' : ''}
            onClick={() => setTab('password')}
          >
            <KeyRound size={15} aria-hidden="true" />
            <span>เปลี่ยนรหัสผ่าน</span>
          </button>
        </div>

        {tab === 'profile' ? (
          <form className="ef-account-form" onSubmit={handleSaveProfile} noValidate>
            <label className="ef-account-field">
              <span className="ef-account-label-row">
                <span>ชื่อที่แสดง</span>
                <span className="ef-account-counter">{name.length}/100</span>
              </span>
              <input
                type="text"
                maxLength={100}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="กรอกชื่อ-นามสกุล หรือชื่อที่ต้องการแสดง"
              />
              <small className="ef-account-hint">
                ชื่อนี้จะแสดงที่แถบโปรไฟล์และใช้เป็นข้อมูลอ้างอิงในระบบ
              </small>
            </label>

            <label className="ef-account-field">
              <span className="ef-account-label-row">
                <span>อีเมล</span>
                <span className="ef-account-counter">{email.length}/160</span>
              </span>
              <input
                type="email"
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </label>

            {profileError && (
              <div role="alert" className="auth-error ef-account-error">
                {profileError}
              </div>
            )}

            <div className="ef-account-actions">
              <button type="button" className="outline ef-btn-cancel" onClick={onClose}>
                ยกเลิก
              </button>
              <button type="submit" className="primary ef-btn-submit" disabled={savingProfile}>
                {savingProfile ? 'กำลังบันทึก…' : 'บันทึกโปรไฟล์'}
              </button>
            </div>
          </form>
        ) : (
          <form className="ef-account-form" onSubmit={handleChangePassword} noValidate>
            <label className="ef-account-field">
              <span>รหัสผ่านปัจจุบัน</span>
              <div className="ef-pw-input-wrap">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านปัจจุบัน"
                />
                <button
                  type="button"
                  aria-label={showCurrent ? 'ซ่อนรหัสผ่านปัจจุบัน' : 'แสดงรหัสผ่านปัจจุบัน'}
                  title={showCurrent ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  onClick={() => setShowCurrent((v) => !v)}
                >
                  {showCurrent ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </div>
            </label>

            <label className="ef-account-field">
              <span className="ef-account-label-row">
                <span>รหัสผ่านใหม่</span>
                <span className="ef-pw-strength-text">
                  {passedRulesCount}/{pwChecks.length} เงื่อนไข
                </span>
              </span>
              <div className="ef-pw-input-wrap">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="อย่างน้อย 8 ตัวอักษร ผสมตัวอักษร ตัวเลข และสัญลักษณ์"
                />
                <button
                  type="button"
                  aria-label={showNew ? 'ซ่อนรหัสผ่านใหม่' : 'แสดงรหัสผ่านใหม่'}
                  title={showNew ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  onClick={() => setShowNew((v) => !v)}
                >
                  {showNew ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </div>
              <div className="ef-pw-meter" aria-hidden="true">
                <span
                  className={`ef-pw-meter-bar ${isStrongNewPassword ? 'is-strong' : ''}`}
                  style={{ width: `${meterPercent}%` }}
                />
              </div>
            </label>

            <ul className="ef-pw-rules" aria-label="เงื่อนไขความปลอดภัยของรหัสผ่าน">
              {pwChecks.map((rule) => (
                <li key={rule.label} className={rule.ok ? 'is-ok' : ''}>
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>

            <label className="ef-account-field">
              <span>ยืนยันรหัสผ่านใหม่</span>
              <div className="ef-pw-input-wrap">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="พิมพ์รหัสผ่านใหม่อีกครั้ง"
                />
                <button
                  type="button"
                  aria-label={showConfirm ? 'ซ่อนการยืนยันรหัสผ่าน' : 'แสดงการยืนยันรหัสผ่าน'}
                  title={showConfirm ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  {showConfirm ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </div>
              {confirmPassword && (
                <small className={passwordsMatch ? 'ef-match-ok' : 'ef-match-err'}>
                  {passwordsMatch ? 'รหัสผ่านตรงกัน' : 'รหัสผ่านยังไม่ตรงกัน'}
                </small>
              )}
            </label>

            {passwordError && (
              <div role="alert" className="auth-error ef-account-error">
                {passwordError}
              </div>
            )}

            <div className="ef-account-actions">
              <button type="button" className="outline ef-btn-cancel" onClick={onClose}>
                ยกเลิก
              </button>
              <button
                type="submit"
                className="primary ef-btn-submit"
                disabled={savingPassword || !isStrongNewPassword || !passwordsMatch}
              >
                {savingPassword ? 'กำลังอัปเดต…' : 'ยืนยันเปลี่ยนรหัสผ่าน'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}