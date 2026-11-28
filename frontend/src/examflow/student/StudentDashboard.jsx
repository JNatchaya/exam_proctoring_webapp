'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Award,
  Medal,
  CheckCircle2,
  ArrowRight,
  RotateCw,
  X,
  Printer,
} from 'lucide-react';
import { getStudentHistory } from '../api';
import '../examflow-theme.css';

function computeBadge(submittedCount, avgPct) {
  if (submittedCount >= 5 && avgPct >= 80) {
    return {
      tier: 'Gold Scholar',
      thLabel: 'ตราเกียรตินิยมทอง',
      desc: 'สอบเสร็จแล้ว 5 ชุดขึ้นไป และทำคะแนนเฉลี่ยได้ตั้งแต่ 80% ขึ้นไป',
      accent: 'gold',
    };
  }
  if (submittedCount >= 3 && avgPct >= 65) {
    return {
      tier: 'Silver Achiever',
      thLabel: 'ตราสัมฤทธิผลเงิน',
      desc: 'สอบเสร็จแล้ว 3 ชุดขึ้นไป และทำคะแนนเฉลี่ยได้ตั้งแต่ 65% ขึ้นไป',
      accent: 'silver',
    };
  }
  if (submittedCount >= 1) {
    return {
      tier: 'Bronze Starter',
      thLabel: 'ตราเริ่มต้นทองแดง',
      desc: 'เริ่มต้นเข้าสอบและส่งข้อสอบสำเร็จแล้ว',
      accent: 'bronze',
    };
  }
  return {
    tier: 'New Learner',
    thLabel: 'ยังไม่มีตรา',
    desc: 'เข้าสอบและส่งข้อสอบอย่างน้อย 1 ชุดเพื่อรับตราแรก',
    accent: 'muted',
  };
}

export function StudentDashboard({
  studentName = 'นักเรียน',
  onGoJoin,
  onGoHistory,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCert, setSelectedCert] = useState(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await getStudentHistory();
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'โหลดข้อมูลสรุปไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const summary = useMemo(() => {
    const totalAttempts = items.length;
    const submittedItems = items.filter(
      (a) => a.status === 'submitted' || a.submitted != null
    );
    const scoredItems = submittedItems.filter(
      (a) => typeof a.score === 'number' && typeof a.total === 'number' && a.total > 0
    );

    const avgPct =
      scoredItems.length > 0
        ? Math.round(
            scoredItems.reduce((acc, cur) => acc + (cur.score / cur.total) * 100, 0) /
              scoredItems.length
          )
        : 0;

    // จัดกลุ่มรายวิชาที่มีการเข้าสอบหรือสอบไปแล้ว
    const courseMap = new Map();
    for (const att of items) {
      const subj = (att.subject || 'ทั่วไป').trim() || 'ทั่วไป';
      if (!courseMap.has(subj)) {
        courseMap.set(subj, {
          subject: subj,
          examCount: 0,
          submittedCount: 0,
          scoredSumPct: 0,
          scoredCount: 0,
          lastDate: 0,
        });
      }
      const entry = courseMap.get(subj);
      entry.examCount += 1;
      const isSub = att.status === 'submitted' || att.submitted != null;
      if (isSub) entry.submittedCount += 1;
      if (typeof att.score === 'number' && typeof att.total === 'number' && att.total > 0) {
        entry.scoredSumPct += (att.score / att.total) * 100;
        entry.scoredCount += 1;
      }
      const ts = Math.max(Number(att.submitted) || 0, Number(att.started) || 0);
      if (ts > entry.lastDate) entry.lastDate = ts;
    }

    const subjects = Array.from(courseMap.values())
      .map((c) => ({
        ...c,
        avgPct: c.scoredCount > 0 ? Math.round(c.scoredSumPct / c.scoredCount) : null,
      }))
      .sort((a, b) => b.lastDate - a.lastDate);

    // รายการใบ Cer (ออกให้เมื่อส่งข้อสอบแล้วและได้คะแนน >= 60% หรือส่งข้อสอบเสร็จแล้ว)
    const certificates = submittedItems.map((att) => {
      const pct =
        typeof att.score === 'number' && typeof att.total === 'number' && att.total > 0
          ? Math.round((att.score / att.total) * 100)
          : null;
      const passed = pct === null ? true : pct >= 60;
      return {
        id: att.id || `${att.title}-${att.started}`,
        title: att.title || 'แบบทดสอบ',
        subject: att.subject || 'ทั่วไป',
        scoreText:
          typeof att.score === 'number' ? `${att.score} / ${att.total ?? '—'}` : 'บันทึกแล้ว',
        pct,
        passed,
        issuedAt: att.submitted || att.started || Date.now(),
      };
    });

    const earnedCerts = certificates.filter((c) => c.passed);
    const badge = computeBadge(submittedItems.length, avgPct);

    return {
      totalAttempts,
      submittedCount: submittedItems.length,
      avgPct,
      badge,
      subjects,
      certificates,
      earnedCertsCount: earnedCerts.length,
    };
  }, [items]);

  return (
    <section className="ef-student-dash" aria-label="Dashboard สรุปการสอบของนักเรียน">
      <div className="page-title ef-page-header">
        <div>
          <div className="eyebrow ef-eyebrow">STUDENT DASHBOARD</div>
          <h1 className="ef-page-title">ภาพรวมการสอบของฉัน</h1>
          <p className="ef-page-subtitle">
            สรุปจำนวนครั้งที่สอบ รายวิชาที่เข้าสอบ ตราความสำเร็จ และใบ Certificate
          </p>
        </div>
        <div className="ef-dash-header-actions">
          <button
            type="button"
            className="outline ef-btn-outline"
            disabled={loading}
            onClick={load}
          >
            <RotateCw size={15} className={loading ? 'ef-spin' : ''} aria-hidden="true" />
            <span>{loading ? 'กำลังโหลด…' : 'รีเฟรช'}</span>
          </button>
          <button
            type="button"
            className="primary ef-btn-primary"
            onClick={() => onGoJoin?.()}
          >
            <span>ไปหน้าเข้าสอบ</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div className="error ef-alert-error" role="alert">
          {error}
        </div>
      )}

      {/* การ์ดสรุป 4 ช่อง */}
      <div className="ef-stu-kpi-grid">
        <div className="ef-card ef-stu-kpi-card">
          <span className="ef-stu-kpi-icon navy">
            <LayoutDashboard size={19} />
          </span>
          <div>
            <small>สอบไปแล้ว (ส่งแล้ว / เข้าสอบ)</small>
            <strong>
              {summary.submittedCount} <span className="ef-stu-kpi-sub">/ {summary.totalAttempts} ครั้ง</span>
            </strong>
          </div>
        </div>

        <div className="ef-card ef-stu-kpi-card">
          <span className="ef-stu-kpi-icon teal">
            <BookOpen size={19} />
          </span>
          <div>
            <small>รายวิชาที่มีการเข้าสอบ</small>
            <strong>{summary.subjects.length} รายวิชา</strong>
          </div>
        </div>

        <div className="ef-card ef-stu-kpi-card">
          <span className={`ef-stu-kpi-icon badge-${summary.badge.accent}`}>
            <Medal size={19} />
          </span>
          <div>
            <small>ตราที่ได้</small>
            <strong>{summary.badge.thLabel}</strong>
            <span className="ef-stu-kpi-hint">คะแนนเฉลี่ย {summary.avgPct}%</span>
          </div>
        </div>

        <div className="ef-card ef-stu-kpi-card">
          <span className="ef-stu-kpi-icon amber">
            <Award size={19} />
          </span>
          <div>
            <small>ใบ Certificate</small>
            <strong>{summary.earnedCertsCount} ใบ</strong>
            <span className="ef-stu-kpi-hint">เกณฑ์ผ่านตั้งแต่ 60% ขึ้นไป</span>
          </div>
        </div>
      </div>

      {/* รายวิชาที่สอบไปแล้วหรือมีการเข้าสอบ */}
      <div className="ef-card ef-stu-panel">
        <div className="ef-stu-panel-head">
          <div>
            <h2>รายวิชาที่มีการเข้าสอบ</h2>
            <p className="muted">แสดงเฉพาะรายวิชาที่คุณเคยเข้าสอบหรือส่งข้อสอบแล้ว</p>
          </div>
          {onGoHistory && (
            <button type="button" className="outline small" onClick={onGoHistory}>
              ดูประวัติทั้งหมด
            </button>
          )}
        </div>

        {loading ? (
          <p className="muted">กำลังสรุปรายวิชา…</p>
        ) : summary.subjects.length === 0 ? (
          <div className="ef-stu-empty-box">
            <p className="muted">ยังไม่มีรายวิชาที่คุณเคยเข้าสอบ</p>
            <button type="button" className="primary small" onClick={() => onGoJoin?.()}>
              เริ่มเข้าสอบครั้งแรก
            </button>
          </div>
        ) : (
          <div className="ef-stu-subject-grid">
            {summary.subjects.map((sub) => (
              <div key={sub.subject} className="ef-stu-subject-card">
                <div className="ef-stu-subject-top">
                  <strong>{sub.subject}</strong>
                  <span className="ef-stu-pill">เข้าสอบ {sub.examCount} ครั้ง</span>
                </div>
                <div className="ef-stu-subject-stats">
                  <span>ส่งแล้ว {sub.submittedCount} ชุด</span>
                  <span>
                    {sub.avgPct !== null ? `เฉลี่ย ${sub.avgPct}%` : 'รอผลคะแนน'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ตราความสำเร็จ & ใบ Certificate */}
      <div className="ef-stu-two-col">
        <div className="ef-card ef-stu-panel">
          <div className="ef-stu-panel-head">
            <div>
              <h2>ตราความสำเร็จ (Badges)</h2>
              <p className="muted">ปลดล็อกตามจำนวนชุดที่ส่งและคะแนนเฉลี่ย</p>
            </div>
          </div>
          <div className="ef-badge-showcase">
            <div className={`ef-badge-main is-${summary.badge.accent}`}>
              <Medal size={26} aria-hidden="true" />
              <div>
                <strong>{summary.badge.thLabel}</strong>
                <small>{summary.badge.tier}</small>
              </div>
            </div>
            <p className="ef-badge-desc">{summary.badge.desc}</p>
          </div>
        </div>

        <div className="ef-card ef-stu-panel">
          <div className="ef-stu-panel-head">
            <div>
              <h2>ใบ Certificate ({summary.earnedCertsCount})</h2>
              <p className="muted">กดดูเพื่อเปิดใบรับรองและพิมพ์เก็บไว้ได้</p>
            </div>
          </div>

          {summary.certificates.length === 0 ? (
            <p className="muted">ส่งข้อสอบที่ผ่านเกณฑ์เพื่อรับใบ Certificate</p>
          ) : (
            <ul className="ef-cert-list">
              {summary.certificates.map((cert) => (
                <li key={cert.id} className="ef-cert-item">
                  <div className="ef-cert-meta">
                    <strong>{cert.title}</strong>
                    <small>
                      {cert.subject} · คะแนน {cert.scoreText}
                      {cert.pct !== null ? ` (${cert.pct}%)` : ''}
                    </small>
                  </div>
                  {cert.passed ? (
                    <button
                      type="button"
                      className="outline small ef-cert-btn"
                      onClick={() => setSelectedCert(cert)}
                    >
                      <CheckCircle2 size={14} />
                      ดูใบ Cer
                    </button>
                  ) : (
                    <span className="ef-cert-locked">ไม่ถึงเกณฑ์ 60%</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* โมดอลใบ Certificate */}
      {selectedCert && (
        <div
          className="ef-cert-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="ใบรับรองผลการสอบ"
          onClick={() => setSelectedCert(null)}
        >
          <div className="ef-cert-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ef-cert-close"
              aria-label="ปิดหน้าต่างใบรับรอง"
              onClick={() => setSelectedCert(null)}
            >
              <X size={18} />
            </button>
            <div className="ef-cert-sheet">
              <span className="ef-cert-kicker">CERTIFICATE OF COMPLETION • EXAMFLOW</span>
              <h3>ใบรับรองการผ่านแบบทดสอบ</h3>
              <p className="ef-cert-sub">ขอมอบใบรับรองฉบับนี้ให้แก่</p>
              <div className="ef-cert-recipient">{studentName}</div>
              <p className="ef-cert-course">
                สำหรับรายวิชา <strong>{selectedCert.subject}</strong> — ชุดข้อสอบ{' '}
                <strong>{selectedCert.title}</strong>
              </p>
              <div className="ef-cert-foot">
                <span>คะแนน: {selectedCert.scoreText}</span>
                <span>
                  วันที่ออก:{' '}
                  {new Date(selectedCert.issuedAt).toLocaleDateString('th-TH', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            </div>
            <div className="ef-cert-actions">
              <button
                type="button"
                className="outline"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                พิมพ์ใบรับรอง
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => setSelectedCert(null)}
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}