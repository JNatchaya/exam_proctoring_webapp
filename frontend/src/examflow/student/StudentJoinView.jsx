'use client';
import { ArrowRight, Monitor, ShieldCheck } from 'lucide-react';
import { joinExam } from '../api';
import { scheduleText } from '../constants/examConstants';
import '../examflow-theme.css';

const CHECKLIST_ITEMS = [
  ['01', 'ใช้คอมพิวเตอร์ที่พร้อมสอบ', 'ใช้ Chrome หรือ Edge และเชื่อมต่ออินเทอร์เน็ตให้เสถียร'],
  ['02', 'แชร์ทั้งหน้าจอ', 'เลือก Entire screen ในหน้าต่างขออนุญาต ระบบบันทึกวิดีโอหน้าจอส่งให้อาจารย์ตรวจสอบ'],
  ['03', 'อยู่ในหน้าสอบตลอดเวลา', 'การสลับแท็บหรือเสียโฟกัสจะถูกบันทึกให้อาจารย์ตรวจสอบ'],
  [
    '04',
    'จัดแสงและสถานที่ให้พร้อม',
    'เลือกสถานที่ที่มีแสงสว่างเพียงพอ ให้เห็นใบหน้าชัดเจน และหลีกเลี่ยงบริเวณที่มีคนเดินผ่าน โดยให้มีเฉพาะผู้สอบอยู่ในภาพกล้อง',
  ],
];

function JoinBookIcon() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 4.5C5 3.67157 5.67157 3 6.5 3H18.5C19.3284 3 20 3.67157 20 4.5V19.5C20 20.3284 19.3284 21 18.5 21H6.5C5.67157 21 5 20.3284 5 19.5V4.5Z"
        fill="#f6e3ba"
        stroke="#22324d"
        strokeWidth="1.7"
      />
      <path d="M8.2 3V21" stroke="#22324d" strokeWidth="1.7" />
      <path
        d="M11.2 8H16.5M11.2 11.5H15"
        stroke="#22324d"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StudentJoinView({
  joined,
  setJoined,
  student,
  setStudent,
  code,
  setCode,
  busy,
  setBusy,
  setError,
  report,
  consent,
  setConsent,
  share,
}) {
  return (
    <div className="join-layout ef-join-layout">
      <div className="form-card ef-card ef-join-card">
        {!joined ? (
          <>
            <span className="icon-box ef-join-icon-box">
              <JoinBookIcon />
            </span>
            <h2 className="ef-join-card-title">เข้าสอบด้วยรหัส</h2>
            <p className="muted ef-join-card-desc">ใช้รหัสข้อสอบที่ได้รับจากอาจารย์</p>

            <label className="ef-field">
              <span>ชื่อผู้สอบ</span>
              <input
                className="ef-input"
                value={student}
                maxLength={120}
                onChange={(e) => setStudent(e.target.value)}
                placeholder="กรอกชื่อผู้เข้าสอบ"
              />
            </label>

            <label className="ef-field">
              <span>รหัสข้อสอบ</span>
              <input
                className="code-input ef-input ef-code-input"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setJoined(null);
                }}
                placeholder="กรอกรหัส 10 ตัว"
                maxLength={10}
              />
            </label>

            <button
              type="button"
              className="primary full ef-btn-primary ef-full"
              disabled={busy || !student.trim() || !code.trim()}
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  const found = await joinExam(code);
                  setConsent(false);
                  setJoined(found);
                } catch (e) {
                  report(e);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <span>{busy ? 'กำลังค้นหา…' : 'เริ่มทำข้อสอบ'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <div className="join-summary-header ef-join-summary-head">
              <span className="icon-box ef-join-icon-box">
                <JoinBookIcon />
              </span>
              <span className="join-student ef-join-student">
                ผู้สอบ<strong>{student}</strong>
              </span>
            </div>
            <div className="join-info">
              <h2 className="ef-join-exam-title">{joined.title}</h2>
              <p className="ef-join-meta">
                {joined.count} ข้อ · {joined.minutes} นาที
              </p>
              <p className="ef-join-meta">{scheduleText(joined)}</p>
              <p className="ef-join-device">
                <strong>
                  อุปกรณ์ที่อาจารย์กำหนด:{' '}
                  PC — แชร์ทั้งหน้าจอและเปิดกล้อง
                </strong>
              </p>
              <label className="consent ef-join-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  ข้าพเจ้ายินยอมให้บันทึกการแชร์หน้าจอทั้งหมดและใช้งานกล้องเว็บแคม โดยระบบจะประมวลผลและจัดเก็บเฉพาะคลิปที่ระบบ AI แจ้งเตือนเพื่อประกอบการตรวจสอบของอาจารย์ผู้สอน ทั้งนี้ ผลการวิเคราะห์จาก AI เป็นเพียงข้อมูลสนับสนุนและไม่ใช่การตัดสินผลโดยอัตโนมัติ
                  ระบบบันทึกวิดีโอหน้าจอส่งให้อาจารย์ตรวจสอบ
                </span>
              </label>
              <button
                type="button"
                className="primary full ef-btn-primary ef-full"
                disabled={!consent || busy}
                onClick={() => share(true)}
              >
                <Monitor size={17} aria-hidden="true" />
                <span>
                  แชร์ทั้งหน้าจอและเปิดกล้องเพื่อเริ่มสอบ
                </span>
              </button>
              <button
                type="button"
                className="outline full ef-btn-outline ef-full ef-join-secondary"
                disabled={busy}
                onClick={() => {
                  setJoined(null);
                  setConsent(false);
                  setError('');
                }}
              >
                แก้ไขชื่อหรือรหัสข้อสอบ
              </button>
            </div>
          </>
        )}
      </div>

      <div className="prep">
        <span className="eyebrow ef-eyebrow">BEFORE YOU START</span>
        <h2 className="ef-prep-title">เช็กลิสต์ก่อนเข้าสอบ</h2>
        <div className="ef-prep-list">
          {CHECKLIST_ITEMS.map(([n, t, d]) => (
            <div key={n} className="ef-prep-item">
              <span className="ef-prep-num">{n}</span>
              <section>
                <h3>{t}</h3>
                <p>{d}</p>
              </section>
            </div>
          ))}
        </div>
        <div className="notice ef-prep-notice">
          <ShieldCheck size={22} aria-hidden="true" />
          <p>สัญญาณจาก AI ใช้ช่วยเลือกช่วงให้ครูตรวจ ไม่ใช่หลักฐานยืนยันการทุจริต และไม่ควรใช้ลงโทษโดยอัตโนมัติ</p>
        </div>
      </div>
    </div>
  );
}
