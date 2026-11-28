'use client';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import './AuthPage.css';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  // จดจำอีเมลที่เคยเข้าสู่ระบบ
  useEffect(() => {
    try {
      const saved = localStorage.getItem('examflow_email');
      if (saved) setEmail(saved);
    } catch {}
  }, []);

  function switchMode(next) {
    setMode(next);
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || data.detail || 'ไม่สามารถเข้าสู่ระบบได้');
      try {
        if (isLogin && remember) localStorage.setItem('examflow_email', email);
        else localStorage.removeItem('examflow_email');
      } catch {}
      const next = new URLSearchParams(location.search).get('next');
      location.assign(next?.startsWith('/examflow?') ? next : '/examflow');
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <section className="auth-panel">
          <a className="auth-brand" href="/">
            <span className="auth-logo" aria-hidden="true">
              <GraduationCap size={26} strokeWidth={1.65} />
            </span>
            <span>ExamFlow</span>
          </a>

          <div className="auth-content">
            <h1>{isLogin ? 'เข้าสู่ระบบ ExamFlow' : 'สร้างบัญชี ExamFlow'}</h1>
            <p className="auth-subtitle">
              {isLogin
                ? 'กรุณากรอกข้อมูลเพื่อเข้าสู่ระบบ'
                : 'เลือกบทบาทและกรอกข้อมูลเพื่อเริ่มต้นใช้งาน'}
            </p>

            <form onSubmit={submit}>
              {!isLogin && (
                <fieldset>
                  <legend>ฉันเป็น</legend>
                  <div className="auth-roles">
                    <button
                      type="button"
                      className={role === 'student' ? 'active' : ''}
                      onClick={() => setRole('student')}
                    >
                      <BookOpen size={17} />
                      นักเรียน
                    </button>
                    <button
                      type="button"
                      className={role === 'teacher' ? 'active' : ''}
                      onClick={() => setRole('teacher')}
                    >
                      <GraduationCap size={17} />
                      อาจารย์
                    </button>
                  </div>
                </fieldset>
              )}

              <label className="auth-label">
                <span>อีเมล</span>
                <div className="auth-field">
                  <Mail size={20} />
                  <input
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
              </label>

              {(() => {
                const checks = [
                  { label: 'อย่างน้อย 8 ตัวอักษร', ok: password.length >= 8 },
                  { label: 'ตัวพิมพ์ใหญ่ (A–Z)', ok: /[A-Z]/.test(password) },
                  { label: 'ตัวพิมพ์เล็ก (a–z)', ok: /[a-z]/.test(password) },
                  { label: 'ตัวเลข (0–9)', ok: /\d/.test(password) },
                  { label: 'อักขระพิเศษ (!@#$%…)', ok: /[^A-Za-z0-9]/.test(password) },
                ];
                const passedCount = checks.filter((c) => c.ok).length;
                const strongPattern =
                  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;
                const isStrong = strongPattern.test(password);

                const level = !password
                  ? { tier: 'empty', text: '' }
                  : passedCount <= 2
                    ? { tier: 'weak', text: 'อ่อนแอ' }
                    : passedCount <= 4
                      ? { tier: 'medium', text: 'ปานกลาง' }
                      : { tier: 'strong', text: 'แข็งแรงมาก' };

                return (
                  <label className="auth-label">
                    <span>รหัสผ่าน</span>
                    <div className="auth-field">
                      <Lock size={20} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={isLogin ? 1 : 8}
                        maxLength={128}
                        pattern={
                          !isLogin
                            ? '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,128}'
                            : undefined
                        }
                        title={
                          !isLogin
                            ? 'ต้องมีอย่างน้อย 8 ตัวอักษร ประกอบด้วยตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข และอักขระพิเศษ'
                            : undefined
                        }
                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setPassword(nextVal);
                          if (!isLogin) {
                            e.target.setCustomValidity(
                              nextVal && !strongPattern.test(nextVal)
                                ? 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร รวมถึงตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข และอักขระพิเศษ'
                                : ''
                            );
                          } else {
                            e.target.setCustomValidity('');
                          }
                        }}
                        placeholder={
                          isLogin
                            ? 'กรอกรหัสผ่าน'
                            : 'อย่างน้อย 8 ตัวอักษร ผสมตัวอักษร ตัวเลข และสัญลักษณ์'
                        }
                      />
                      <button
                        type="button"
                        className="auth-eye"
                        aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                        onClick={() => setShowPassword((v) => !v)}
                      >
                        {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
                      </button>
                    </div>

                    {!isLogin && (
                      <div className="auth-pw-meter" aria-live="polite">
                        <div className="auth-pw-bars" data-level={level.tier}>
                          <span />
                          <span />
                          <span />
                          <span />
                        </div>
                        <div className="auth-pw-meta">
                          <span className="auth-pw-hint">
                            {isStrong
                              ? 'พร้อมใช้งานตามเกณฑ์ความปลอดภัย'
                              : 'ควรผสมครบทั้ง 5 เงื่อนไขด้านล่าง'}
                          </span>
                          {password && (
                            <strong className={`auth-pw-badge is-${level.tier}`}>
                              {level.text}
                            </strong>
                          )}
                        </div>
                        <ul className="auth-pw-checks">
                          {checks.map((item) => (
                            <li key={item.label} className={item.ok ? 'is-ok' : ''}>
                              <span className="auth-pw-dot" aria-hidden="true" />
                              <span>{item.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </label>
                );
              })()}

              {isLogin && (
                <div className="auth-row">
                  <label className="auth-check">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    <span>จดจำอีเมลไว้ในเครื่องนี้</span>
                  </label>
                </div>
              )}

              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <button className="auth-submit" disabled={busy}>
                {busy ? 'กำลังดำเนินการ…' : isLogin ? 'เข้าสู่ระบบ' : 'สร้างบัญชี'}
                <ArrowRight size={18} />
              </button>
            </form>

            <div className="auth-divider">
              <span>หรือ</span>
            </div>

            <button
              type="button"
              className="auth-switch"
              onClick={() => switchMode(isLogin ? 'register' : 'login')}
            >
              {isLogin ? <UserPlus size={19} /> : <LogIn size={19} />}
              {isLogin ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
            </button>

            <p className="auth-privacy">
              <ShieldCheck size={16} /> ข้อมูลบัญชีจัดเก็บอย่างปลอดภัยในระบบของ ExamFlow
            </p>
          </div>
        </section>

        <aside className="auth-aside">
          <div className="auth-illustration">
            <div className="auth-orbit orbit-one" />
            <div className="auth-orbit orbit-two" />
            <div className="auth-card">
              <span>
                <GraduationCap size={46} strokeWidth={1.6} />
              </span>
              <b>เรียนรู้และสอบ</b>
              <small>ครบทุกขั้นตอนในที่เดียว</small>
              <div />
            </div>
          </div>
          <p>
            พื้นที่สำหรับการเรียนรู้
            <br />
            และการสอบที่โปร่งใส
          </p>
          <small>FOR EDUCATORS</small>
        </aside>
      </div>
    </main>
  );
}