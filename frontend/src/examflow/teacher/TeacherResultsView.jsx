'use client';
import {
  ChevronLeft,
  Copy,
  CalendarDays,
  X,
  Clock,
  ArrowUpRight,
  Search,
  Users,
  RefreshCw,
  FileText,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { availabilityLabels } from '../exam-availability.mjs';
import { reviewSummary } from '../review-summary.mjs';
import { scheduleText, reviewStatusLabels } from '../constants/examConstants';
import { FilterDropdown } from '../components/Dropdowns';
import { SchedulePicker } from '../components/SchedulePicker';
import { ResultsOverview, ReviewRisk } from './ProctoringCharts';
import { TeacherAttemptDetail } from './TeacherAttemptDetail';
import './TeacherResultsView.css';

export function TeacherResultsView({
  selected,
  detail,
  setDetail,
  video,
  setVideo,
  setReviewSeek,
  openCourse,
  showResults,
  setToast,
  report,
  selectedAvailability,
  availabilityBusy,
  configureOpening,
  toggleAvailability,
  openingSettings,
  setOpeningSettings,
  reopenAt,
  setReopenAt,
  recloseAt,
  setRecloseAt,
  results,
  visibleResults,
  resultSearch,
  setResultSearch,
  resultStatus,
  setResultStatus,
  resultSignal,
  setResultSignal,
  resultSort,
  setResultSort,
  saveAttemptReview,
}) {
  if (detail) {
    return (
      <TeacherAttemptDetail
        detail={detail}
        selected={selected}
        onBack={() => {
          setDetail(null);
          setVideo('');
        }}
        saveAttemptReview={saveAttemptReview}
        report={report}
        video={video}
        setVideo={setVideo}
        setReviewSeek={setReviewSeek}
      />
    );
  }

  return (
    <div className="ef-teacher-scope ef-results-view">
      {/* แถบนำทางด้านบนของหน้า */}
      <div className="ef-results-topbar">
        <button
          type="button"
          className="outline small"
          onClick={() =>
            openCourse(selected.courseId || 'legacy:' + (selected.subject || 'ทั่วไป'))
          }
        >
          <ChevronLeft size={16} />
          กลับไปข้อสอบในรายวิชา
        </button>
        <button type="button" className="outline small" onClick={() => showResults(selected)}>
          <RefreshCw size={14} />
          รีเฟรชผลสอบ
        </button>
      </div>

      {/* ส่วนหัวข้อสอบ */}
      <header className="page-title ef-results-header">
        <div className="ef-results-title-block">
          <div className="eyebrow">EXAM DETAILS</div>
          <h1>{selected.title}</h1>
          <div className="ef-results-meta">
            <span className="ef-meta-pill">
              <FileText size={14} />
              {selected.questions.length} ข้อ
            </span>
            <span className="ef-meta-pill">
              <Clock size={14} />
              {selected.minutes} นาที
            </span>
            <span className="ef-meta-pill">{selected.subject}</span>
            <span className="ef-meta-schedule">{scheduleText(selected)}</span>
          </div>
        </div>
      </header>

      {/* โซนควบคุมรหัสเข้าสอบและสถานะรอบสอบ */}
      <section className="ef-results-control-grid" aria-label="ข้อมูลการเข้าสอบและสถานะ">
        <div className="ef-access-card">
          <div className="ef-access-info">
            <span className="ef-access-label">รหัสเข้าสอบ • ส่งให้นักเรียน</span>
            <div className="ef-code-row">
              <strong>{selected.code}</strong>
              <button
                type="button"
                className="outline small"
                onClick={() =>
                  navigator.clipboard
                    .writeText(selected.code)
                    .then(() => setToast('คัดลอกรหัสแล้ว'))
                    .catch(report)
                }
              >
                <Copy size={14} />
                คัดลอกรหัส
              </button>
            </div>
            <p className="ef-access-hint">
              นักเรียนสามารถกรอกรหัสหรือสแกน QR Code เพื่อเข้าห้องสอบได้ทันที
            </p>
          </div>

        </div>

        <div className="exam-admission ef-admission-card">
          <div className="ef-admission-body">
            <h3>
              <span
                className={'admission-dot ' + (selectedAvailability !== 'open' ? 'closed' : '')}
              />
              {availabilityLabels[selectedAvailability]}
            </h3>
            <p>
              {selectedAvailability === 'expired'
                ? 'เลยวันเวลาปิดสอบที่กำหนดแล้ว นักเรียนไม่สามารถเข้าทำข้อสอบได้'
                : selectedAvailability === 'closed'
                  ? 'ระบบส่งข้อสอบให้ผู้สอบแล้ว คะแนนจากคำตอบที่บันทึกไว้ยังคงอยู่'
                  : selectedAvailability === 'scheduled'
                    ? 'ระบบจะเปิดสอบอัตโนมัติเมื่อถึงวันเวลาที่กำหนด'
                    : 'ปิดสอบเพื่อตัดจบและคิดคะแนนจากคำตอบที่บันทึกไว้ทันที'}
            </p>
          </div>

          <div className="admission-actions">
            {selectedAvailability === 'open' || selectedAvailability === 'scheduled' ? (
              <>
                <button
                  type="button"
                  className="outline"
                  disabled={availabilityBusy}
                  onClick={configureOpening}
                >
                  <CalendarDays size={16} />
                  ตั้งเวลาเปิด–ปิด
                </button>
                <button
                  type="button"
                  className="outline admission-toggle admission-close"
                  disabled={availabilityBusy}
                  onClick={() => toggleAvailability(false)}
                >
                  {availabilityBusy ? 'กำลังบันทึก…' : 'ปิดสอบและส่งคำตอบ'}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="primary"
                disabled={availabilityBusy}
                onClick={configureOpening}
              >
                <CalendarDays size={16} />
                เปิดสอบ
              </button>
            )}
          </div>
        </div>
      </section>

      {/* กล่องตั้งเวลาเปิด-ปิดสอบแบบพับเปิด */}
      {openingSettings && (
        <section className="schedule-settings admission-schedule">
          <div className="schedule-heading">
            <span className="schedule-calendar-icon">
              <CalendarDays size={20} />
            </span>
            <div>
              <h3>ตั้งเวลาเปิด–ปิดสอบ</h3>
              <p>เว้นว่างเพื่อเปิดทันทีและไม่จำกัดเวลาปิด</p>
            </div>
            <button
              type="button"
              className="admission-settings-close"
              aria-label="ปิดการตั้งเวลา"
              disabled={availabilityBusy}
              onClick={() => setOpeningSettings(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="schedule-fields">
            <SchedulePicker label="เปิดรับการทำข้อสอบ" value={reopenAt} onChange={setReopenAt} />
            <SchedulePicker label="ปิดรับการทำข้อสอบ" value={recloseAt} onChange={setRecloseAt} />
          </div>
          <div className="schedule-hint">
            <Clock size={15} />
            <p>
              ใช้เวลาท้องถิ่น ({Intl.DateTimeFormat().resolvedOptions().timeZone}) ·
              คะแนนของผู้ที่ส่งข้อสอบแล้วจะยังคงอยู่
            </p>
          </div>
          <div className="admission-settings-actions">
            <button
              type="button"
              className="outline"
              disabled={availabilityBusy}
              onClick={() => setOpeningSettings(false)}
            >
              ยกเลิก
            </button>
            <button
              type="button"
              className="primary"
              disabled={availabilityBusy}
              onClick={() => toggleAvailability(true)}
            >
              {availabilityBusy ? 'กำลังบันทึก…' : 'ยืนยันเปิดสอบ'}
            </button>
          </div>
        </section>
      )}

      {/* กราฟและสถิติภาพรวม */}
      <ResultsOverview attempts={results} />

      {/* ส่วนหัวรายชื่อผู้เข้าสอบ */}
      <div className="section-head ef-examinees-head">
        <h2>
          ผู้เข้าสอบ <span>{results.length}</span>
        </h2>
        <span className="ef-count-badge">
          แสดง {visibleResults.length} / {results.length} คน
        </span>
      </div>

      {/* แถบค้นหาและตัวกรอง */}
      <div className="results-filters ef-results-filters">
        <label className="ef-filter-search">
          <span>ค้นหาผู้สอบ</span>
          <div className="ef-search-input-wrap">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="ชื่อหรืออีเมลผู้สอบ"
              value={resultSearch}
              onChange={(e) => setResultSearch(e.target.value)}
            />
          </div>
        </label>
        <FilterDropdown
          label="สถานะ"
          value={resultStatus}
          onChange={setResultStatus}
          options={[
            ['all', 'ทุกสถานะ'],
            ['submitted', 'ส่งแล้ว'],
            ['pending', 'ยังไม่ส่ง'],
          ]}
        />
        <FilterDropdown
          label="การแจ้งเตือน"
          value={resultSignal}
          onChange={setResultSignal}
          options={[
            ['all', 'ทั้งหมด'],
            ['ai', 'ปกติ'],
            // ['events', 'มีเหตุการณ์ระหว่างสอบ'],
            ['none', 'ยังไม่พบความผิดปกติ'],
          ]}
        />
        <FilterDropdown
          label="เรียงตาม"
          value={resultSort}
          onChange={setResultSort}
          options={[
            ['latest', 'เข้าสอบล่าสุด'],
            ['score_desc', 'คะแนนมากไปน้อย'],
            ['score_asc', 'คะแนนน้อยไปมาก'],
            ['events', 'เหตุการณ์มากที่สุด'],
            ['flags', 'คลิปแจ้งเตือนมากที่สุด'],
          ]}
        />
      </div>

      {/* ตารางรายชื่อผู้เข้าสอบ */}
      <div className="table-wrap">
        <table className="ef-results-table">
          <thead>
            <tr>
              <th>ผู้เข้าสอบ</th>
              <th>คะแนน</th>
              <th>เหตุการณ์</th>
              <th>สรุปการตรวจสอบ</th>
              <th>สถานะ</th>
              <th>ผลพิจารณา</th>
              <th className="ef-col-action">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {visibleResults.map((a) => {
              const summary = reviewSummary(a);
              const verdictKey = a.review?.status || 'pending';
              const totalQuestions = a.total ?? selected.questionCount ?? selected.questions.length;
              return (
                <tr key={a.id}>
                  <td>
                    <div className="ef-student-cell">
                      <strong>{a.name}</strong>
                      <small>{a.email || 'ไม่ระบุอีเมล'}</small>
                      <div className="ef-student-submeta">
                        <span className="ef-device-tag">
                          {a.deviceMode === 'mobile' ? (
                            <>
                              <Smartphone size={12} /> Mobile
                            </>
                          ) : (
                            <>
                              <Monitor size={12} /> PC
                            </>
                          )}
                        </span>
                        <small>{new Date(a.started).toLocaleString('th-TH')}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    {a.submitted ? (
                      <span className="ef-score-text">
                        <strong>{a.score}</strong>
                        <small>/ {totalQuestions}</small>
                      </span>
                    ) : (
                      <span className="ef-score-empty">—</span>
                    )}
                  </td>
                  <td>
                    <span className={`ef-event-count ${a.events.length > 0 ? 'has-events' : ''}`}>
                      {a.events.length} ครั้ง
                    </span>
                  </td>
                  <td>
                    <div className="ef-risk-cell">
                      <ReviewRisk attempt={a} compact />
                      <small>
                        โมเดลแจ้งเตือน {summary.flagged} คลิป · ความเสี่ยงสูง {summary.high} คลิป
                      </small>
                    </div>
                  </td>
                  <td>
                    <span className={`ef-submit-pill ${a.submitted ? 'is-submitted' : 'is-pending'}`}>
                      {a.submitted ? 'ส่งแล้ว' : 'กำลังสอบ / ยังไม่ส่ง'}
                    </span>
                  </td>
                  <td>
                    <span className={`attempt-verdict ${verdictKey}`}>
                      {reviewStatusLabels[verdictKey]}
                    </span>
                  </td>
                  <td className="ef-col-action">
                    <button
                      type="button"
                      className="outline small"
                      onClick={() => {
                        setDetail(a);
                        setVideo('');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      ตรวจสอบ <ArrowUpRight size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {results.length > 0 && !visibleResults.length && (
          <div className="empty">
            <Search size={28} />
            <h3>ไม่พบผู้สอบที่ตรงกับตัวกรอง</h3>
            <p>ลองล้างคำค้นหาหรือปรับตัวกรองสถานะใหม่อีกครั้ง</p>
          </div>
        )}

        {!results.length && (
          <div className="empty">
            <Users size={28} />
            <h3>ยังไม่มีผู้เข้าสอบ</h3>
            <p>ให้นักเรียนเลือกเมนูเข้าสอบ แล้วกรอกรหัสด้านบน</p>
          </div>
        )}
      </div>
    </div>
  );
}
