'use client';
import { useMemo, useState } from 'react';
import {
  BarChart3,
  Users,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ArrowUpRight,
} from 'lucide-react';
import { reviewSummary } from '../review-summary.mjs';
import { reviewStatusLabels } from '../constants/examConstants';
import './TeacherAnalyticsSummary.css';

export function TeacherAnalyticsSummary({
  exams = [],
  courseGroups = [],
  attemptsByExam = {},
  onOpenCourse,
  onOpenExamResults,
}) {
  const [selectedCourseKey, setSelectedCourseKey] = useState('all');

  const allAttempts = useMemo(() => {
    const list = [];
    for (const [examId, items] of Object.entries(attemptsByExam || {})) {
      const exam = exams.find((e) => e.id === examId);
      for (const att of items || []) {
        list.push({
          ...att,
          examId,
          examTitle: exam?.title || att.examTitle || 'ข้อสอบ',
          courseId: exam?.courseId || null,
          subject: exam?.subject || att.subject || 'ทั่วไป',
          totalScore: att.total ?? exam?.questionCount ?? exam?.questions?.length ?? 0,
        });
      }
    }
    return list;
  }, [exams, attemptsByExam]);

  const matchesCourse = (courseId, subject, key) => {
    if (key === 'all') return true;
    return courseId ? courseId === key : 'legacy:' + (subject || 'ทั่วไป') === key;
  };

  const filteredExams = useMemo(
    () => exams.filter((e) => matchesCourse(e.courseId, e.subject, selectedCourseKey)),
    [exams, selectedCourseKey]
  );

  const filteredAttempts = useMemo(
    () => allAttempts.filter((a) => matchesCourse(a.courseId, a.subject, selectedCourseKey)),
    [allAttempts, selectedCourseKey]
  );

  const stats = useMemo(() => {
    const submitted = filteredAttempts.filter((a) => a.submitted);
    const scored = submitted.filter((a) => typeof a.score === 'number');
    const meanScore =
      scored.length > 0
        ? (scored.reduce((acc, cur) => acc + cur.score, 0) / scored.length).toFixed(2)
        : '0.00';

    const avgMaxScore =
      scored.length > 0
        ? (
            scored.reduce((acc, cur) => acc + (cur.totalScore || 0), 0) / scored.length
          ).toFixed(1)
        : '0.0';

    const flaggedCount = filteredAttempts.filter((a) => {
      const sum = reviewSummary(a);
      return sum.flagged > 0 || a.events?.length > 0;
    }).length;

    return {
      totalExams: filteredExams.length,
      totalExaminees: filteredAttempts.length,
      submittedCount: submitted.length,
      inProgressCount: filteredAttempts.length - submitted.length,
      meanScore,
      avgMaxScore,
      flaggedCount,
    };
  }, [filteredExams, filteredAttempts]);

  const examChartData = useMemo(() => {
    const rows = filteredExams.map((exam) => {
      const list = attemptsByExam[exam.id] || [];
      const submittedList = list.filter((a) => a.submitted && typeof a.score === 'number');
      const mean =
        submittedList.length > 0
          ? Number(
              (
                submittedList.reduce((sum, item) => sum + item.score, 0) / submittedList.length
              ).toFixed(2)
            )
          : 0;
      const maxScore = exam.questionCount || exam.questions?.length || 0;
      return {
        id: exam.id,
        title: exam.title,
        subject: exam.subject || 'ทั่วไป',
        examineeCount: list.length,
        submittedCount: list.filter((a) => a.submitted).length,
        mean,
        maxScore,
        examObj: exam,
      };
    });

    const maxCount = Math.max(1, ...rows.map((r) => r.examineeCount));
    return rows.map((r) => ({
      ...r,
      barWidthPct: Math.round((r.examineeCount / maxCount) * 100),
      meanPct: r.maxScore > 0 ? Math.min(100, Math.round((r.mean / r.maxScore) * 100)) : 0,
    }));
  }, [filteredExams, attemptsByExam]);

  const studentCheckRows = useMemo(() => {
    return filteredAttempts
      .slice()
      .sort((a, b) => (b.started || 0) - (a.started || 0))
      .map((a) => {
        const sum = reviewSummary(a);
        const hasSignal = sum.flagged > 0 || (a.events?.length || 0) > 0;
        return {
          ...a,
          hasSignal,
          flaggedClips: sum.flagged,
          eventCount: a.events?.length || 0,
          verdict: a.review?.status || 'pending',
        };
      });
  }, [filteredAttempts]);

  return (
    <section className="ef-analytics-wrap" aria-label="สรุปรายวิชา ข้อสอบ สถิติ และเช็คนักเรียน">
      <div className="ef-analytics-toolbar">
        <div>
          <h3>สรุปรายวิชา สถิติผู้เข้าสอบ และเช็คนักเรียน</h3>
          <p>ดูภาพรวมจำนวนคนสอบ ค่าเฉลี่ย (Mean) แยกรายข้อสอบ และตรวจสอบสถานะนักเรียน</p>
        </div>

        <label className="ef-analytics-filter">
          <span>เลือกรายวิชา</span>
          <select
            value={selectedCourseKey}
            onChange={(e) => {
              setSelectedCourseKey(e.target.value);
              onOpenCourse?.(e.target.value);
            }}
          >
            <option value="all">ทุกรายวิชา ({exams.length} ข้อสอบ)</option>
            {courseGroups.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="ef-kpi-grid">
        <div className="ef-kpi-card">
          <span className="ef-kpi-icon navy">
            <BookOpen size={18} />
          </span>
          <div>
            <small>จำนวนข้อสอบ</small>
            <strong>{stats.totalExams}</strong>
          </div>
        </div>

        <div className="ef-kpi-card">
          <span className="ef-kpi-icon teal">
            <Users size={18} />
          </span>
          <div>
            <small>มาสอบทั้งหมด</small>
            <strong>
              {stats.totalExaminees} <span className="ef-kpi-sub">ส่งแล้ว {stats.submittedCount}</span>
            </strong>
          </div>
        </div>

        <div className="ef-kpi-card">
          <span className="ef-kpi-icon amber">
            <BarChart3 size={18} />
          </span>
          <div>
            <small>ค่าเฉลี่ยคะแนน (Mean)</small>
            <strong>
              {stats.meanScore} <span className="ef-kpi-sub">/ {stats.avgMaxScore}</span>
            </strong>
          </div>
        </div>

        <div className="ef-kpi-card">
          <span className="ef-kpi-icon danger">
            <AlertCircle size={18} />
          </span>
          <div>
            <small>ต้องเช็คสัญญาณ / เหตุการณ์</small>
            <strong>{stats.flaggedCount}</strong>
          </div>
        </div>
      </div>

      <div className="ef-chart-panel">
        <div className="ef-panel-head">
          <h4>สถิติจำนวนคนมาสอบ และค่า Mean แยกรายข้อสอบ</h4>
          <span className="ef-legend-note">แท่งหลัก = จำนวนผู้เข้าสอบ · แถบย่อย = สัดส่วนค่า Mean</span>
        </div>

        {examChartData.length === 0 ? (
          <p className="ef-empty-text">ยังไม่มีข้อมูลข้อสอบในรายวิชาที่เลือก</p>
        ) : (
          <div className="ef-exam-bar-list">
            {examChartData.map((row) => (
              <div key={row.id} className="ef-exam-bar-item">
                <div className="ef-exam-bar-meta">
                  <div>
                    <strong>{row.title}</strong>
                    <small>{row.subject}</small>
                  </div>
                  <div className="ef-exam-bar-metrics">
                    <span>มาสอบ {row.examineeCount} คน</span>
                    <b>
                      Mean {row.mean} / {row.maxScore}
                    </b>
                    {onOpenExamResults && (
                      <button
                        type="button"
                        className="ef-mini-link-btn"
                        onClick={() => onOpenExamResults(row.examObj)}
                      >
                        ผลสอบ <ArrowUpRight size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="ef-bar-track" aria-hidden="true">
                  <div className="ef-bar-fill" style={{ width: `${row.barWidthPct}%` }} />
                </div>
                <div className="ef-mean-track" aria-hidden="true">
                  <div className="ef-mean-fill" style={{ width: `${row.meanPct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="ef-check-panel">
        <div className="ef-panel-head">
          <h4>เช็คนักเรียน ({studentCheckRows.length} รายการ)</h4>
        </div>

        {studentCheckRows.length === 0 ? (
          <p className="ef-empty-text">ยังไม่มีรายการเข้าสอบของนักเรียน</p>
        ) : (
          <div className="ef-check-table-wrap">
            <table className="ef-check-table">
              <thead>
                <tr>
                  <th>นักเรียน</th>
                  <th>รายวิชา / ข้อสอบ</th>
                  <th>การส่งข้อสอบ</th>
                  <th>คะแนน</th>
                  <th>เช็คสัญญาณ</th>
                  <th>ผลตรวจ</th>
                </tr>
              </thead>
              <tbody>
                {studentCheckRows.map((stu) => (
                  <tr key={stu.id || `${stu.examId}-${stu.name}-${stu.started}`}>
                    <td>
                      <strong>{stu.name}</strong>
                      <small>{stu.email || 'ไม่ระบุอีเมล'}</small>
                    </td>
                    <td>
                      <span>{stu.examTitle}</span>
                      <small>{stu.subject}</small>
                    </td>
                    <td>
                      <span className={`ef-status-badge ${stu.submitted ? 'ok' : 'wait'}`}>
                        {stu.submitted ? (
                          <>
                            <CheckCircle2 size={13} /> ส่งแล้ว
                          </>
                        ) : (
                          'ยังไม่ส่ง'
                        )}
                      </span>
                    </td>
                    <td>
                      {stu.submitted && typeof stu.score === 'number'
                        ? `${stu.score} / ${stu.totalScore}`
                        : '—'}
                    </td>
                    <td>
                      <span className={`ef-signal-badge ${stu.hasSignal ? 'alert' : 'normal'}`}>
                        {stu.hasSignal
                          ? `แจ้งเตือน ${stu.flaggedClips} · เหตุการณ์ ${stu.eventCount}`
                          : 'ปกติ'}
                      </span>
                    </td>
                    <td>
                      <span className={`ef-verdict-badge ${stu.verdict}`}>
                        {reviewStatusLabels[stu.verdict] || 'รอตรวจสอบ'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}