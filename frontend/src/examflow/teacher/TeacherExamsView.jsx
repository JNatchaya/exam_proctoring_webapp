'use client';
import {
  ChevronLeft,
  Plus,
  ArrowRight,
  FileText,
  BookOpen,
  Search,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import { examAvailability, availabilityLabels } from '../exam-availability.mjs';
import { scheduleText } from '../constants/examConstants';
import { CourseDropdown } from '../components/Dropdowns';
import './TeacherExamsView.css';

function formatScheduleLines(exam) {
  if (!exam?.opensAt && !exam?.closesAt) {
    return { openLine: scheduleText(exam), closeLine: '' };
  }
  const fmt = (ts) =>
    new Date(ts).toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  return {
    openLine: exam.opensAt ? `เปิด: ${fmt(exam.opensAt)}` : 'เปิด: ทันที',
    closeLine: exam.closesAt ? `ปิด: ${fmt(exam.closesAt)}` : 'ปิด: ไม่จำกัดเวลา',
  };
}

export function TeacherExamsView({
  view,
  exams,
  loading,
  statusTime,
  activeCourse,
  courseFilter,
  setCourseFilter,
  courseGroups,
  filteredExams,
  query,
  setQuery,
  nav,
  createInCourse,
  showResults,
  setCourseId,
  setSubject,
}) {
  const openExams = exams.filter((e) => examAvailability(e, statusTime) === 'open');
  const dashboardExams = view === 'dashboard' ? openExams : filteredExams;

  return (
    <div className="ef-teacher-scope ef-exams-view">
      <div className="page-title">
        <div>
          <div className="eyebrow">{view === 'exams' ? 'COURSE EXAMS' : 'EXAM WORKSPACE'}</div>
          {view === 'exams' && (
            <>
              <button type="button" className="course-back-link" onClick={() => nav('courses')}>
                <ChevronLeft size={16} />
                รายวิชาและข้อสอบ
              </button>
              <h1>{activeCourse?.name || 'ข้อสอบทั้งหมด'}</h1>
            </>
          )}
        </div>
        <button
          type="button"
          className="primary ef-create-exam-btn"
          onClick={() => createInCourse(view === 'exams' ? courseFilter : '')}
        >
          <Plus size={19} />
          สร้างข้อสอบใหม่
        </button>
      </div>

      {view === 'dashboard' && (
        <section className="stats">
          <div>
            <span className="stat-icon violet">
              <FileText size={22} />
            </span>
            <div>
              <p>ข้อสอบทั้งหมด</p>
              <strong>
                {exams.length}
                <small>ชุดข้อสอบ</small>
              </strong>
            </div>
          </div>
          <div>
            <span className="stat-icon mint">
              <BookOpen size={22} />
            </span>
            <div>
              <p>ข้อสอบที่พร้อมใช้งาน</p>
              <strong>
                {openExams.length}
                <small>ชุดข้อสอบ</small>
              </strong>
            </div>
          </div>
        </section>
      )}

      <section className="exam-section">
        <div className={view === 'dashboard' ? 'section-head' : 'exam-toolbar-spacer'}>
          {view === 'dashboard' && (
            <div>
              <h2>
                ข้อสอบที่เปิดสอบอยู่ <span>{openExams.length}</span>
              </h2>
            </div>
          )}
          {view === 'dashboard' && (
            <button type="button" className="text-button" onClick={() => nav('courses')}>
              ดูรายวิชาและข้อสอบ <ArrowRight size={17} />
            </button>
          )}
        </div>

        {view === 'exams' && (
          <div className="course-filter-bar">
            <CourseDropdown
              label="กรองตามรายวิชา"
              value={courseFilter}
              onChange={setCourseFilter}
              options={[{ key: 'all', name: 'ทุกรายวิชา' }, ...courseGroups]}
            />
            <label className="search">
              <Search size={18} />
              <input
                placeholder="ค้นหาชื่อข้อสอบ"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <span>{filteredExams.length} ชุดข้อสอบ</span>
          </div>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ชื่อข้อสอบ</th>
                <th>จำนวนข้อ</th>
                <th>ระยะเวลา</th>
                <th>สถานะและวันเวลา</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {dashboardExams.slice(0, view === 'dashboard' ? 4 : 100).map((e, i) => {
                const { openLine, closeLine } = formatScheduleLines(e);
                return (
                  <tr key={e.id}>
                    <td>
                      <div className="exam-title">
                        <span className={'exam-icon color' + (i % 3)}>
                          <FileText size={21} />
                        </span>
                        <div>
                          <strong>{e.title}</strong>
                          <small>
                            {e.subject} ·{' '}
                            {new Date(e.created).toLocaleDateString('th-TH', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>{e.questions.length} ข้อ</td>
                    <td>
                      <span className="inline">
                        <Clock size={15} />
                        {e.minutes} นาที
                      </span>
                    </td>
                    <td>
                      <span className="status">
                        <i />
                        {availabilityLabels[examAvailability(e, statusTime)]}
                      </span>
                      <div className="ef-schedule-lines">
                        <small>{openLine}</small>
                        {closeLine && <small>{closeLine}</small>}
                      </div>
                    </td>
                    <td>
                      <button type="button" className="outline small" onClick={() => showResults(e)}>
                        ดูรายละเอียด <ArrowUpRight size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {exams.length > 0 && !dashboardExams.length && (
            <div className="empty">
              <Search size={28} />
              <h3>
                {view === 'dashboard'
                  ? 'ยังไม่มีข้อสอบที่เปิดสอบอยู่ในขณะนี้'
                  : query.trim()
                    ? 'ไม่พบข้อสอบที่ค้นหา'
                    : 'รายวิชานี้ยังไม่มีข้อสอบ'}
              </h3>
              <p>
                {view === 'dashboard'
                  ? 'เปิดรอบสอบในหน้ารายวิชาและข้อสอบ หรือสร้างข้อสอบชุดใหม่ได้เลย'
                  : query.trim()
                    ? 'ลองเปลี่ยนคำค้น หรือสร้างข้อสอบใหม่'
                    : 'สร้างข้อสอบชุดแรกในรายวิชานี้ได้เลย'}
              </p>
              <button
                type="button"
                className="outline"
                onClick={() => {
                  const course = courseGroups.find((c) => c.key === courseFilter);
                  setCourseId(course?.key || '');
                  setSubject(course?.name || '');
                  nav('create');
                }}
              >
                <Plus size={17} />
                สร้างข้อสอบ
              </button>
            </div>
          )}

          {!exams.length && (
            <div className="empty">
              <span>
                <FileText size={28} />
              </span>
              <h3>{loading ? 'กำลังโหลดข้อสอบ…' : 'พื้นที่สำหรับข้อสอบชุดแรกของคุณ'}</h3>
              <p>เริ่มสร้างคำถาม กำหนดเวลา แล้วส่งรหัสให้นักเรียนได้เลย</p>
              <button type="button" className="outline" onClick={() => createInCourse(courseFilter)}>
                <Plus size={17} />
                สร้างข้อสอบ
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}