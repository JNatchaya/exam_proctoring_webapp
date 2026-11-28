'use client';
import { ArrowRight, Search, X, Plus, BookOpen } from 'lucide-react';
import './teacher-theme.css';

export function TeacherCoursesView({
  exams,
  courseGroups,
  visibleCourses,
  courseSearch,
  setCourseSearch,
  showCourseForm,
  setShowCourseForm,
  courseName,
  setCourseName,
  courseBusy,
  addCourse,
  openCourse,
  createInCourse,
  setCourseFilter,
  matchesCourse,
}) {
  return (
    <div className="ef-teacher-scope">
      <div className="page-title">
        <div>
          <div className="eyebrow">COURSES & EXAMS</div>
          <h1>รายวิชาและข้อสอบ</h1>
        </div>
        <button type="button" className="outline" onClick={() => openCourse('all')}>
          ดูข้อสอบทั้งหมด
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="course-search-bar">
        <div className="course-page-search">
          <Search size={17} />
          <input
            aria-label="ค้นหาชื่อรายวิชา"
            placeholder="ค้นหาชื่อรายวิชา…"
            value={courseSearch}
            onChange={(e) => setCourseSearch(e.target.value)}
          />
          {courseSearch && (
            <button type="button" aria-label="ล้างคำค้นรายวิชา" onClick={() => setCourseSearch('')}>
              <X size={15} />
            </button>
          )}
        </div>
        <button
          type="button"
          className="primary course-add-compact"
          aria-expanded={showCourseForm}
          onClick={() => setShowCourseForm(!showCourseForm)}
        >
          <Plus size={16} />
          เพิ่มรายวิชา
        </button>
        {/* <span className="course-result-count" role="status">
          {courseSearch.trim()
            ? `พบ ${visibleCourses.length} จาก ${courseGroups.length} รายวิชา`
            : `ทั้งหมด ${courseGroups.length} รายวิชา`}
        </span> */}
      </div>

      {showCourseForm && (
        <form
          className="course-inline-form course-hub-form"
          onSubmit={(e) => {
            e.preventDefault();
            void addCourse();
          }}
        >
          <label>
            ชื่อรายวิชา
            <input
              autoFocus
              maxLength={120}
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="เช่น คณิตศาสตร์ ม.4"
            />
          </label>
          <button type="submit" className="primary" disabled={courseBusy || !courseName.trim()}>
            {courseBusy ? 'กำลังบันทึก…' : 'บันทึกรายวิชา'}
          </button>
          <button type="button" className="outline" onClick={() => setShowCourseForm(false)}>
            ยกเลิก
          </button>
        </form>
      )}

      <div className="course-card-grid">
        {visibleCourses.map((c) => (
          <article className="course-card" key={c.key}>
            <span className="course-card-icon">
              <BookOpen size={23} />
            </span>
            <h2>{c.name}</h2>
            <p>{exams.filter((e) => matchesCourse(e, c.key)).length} ชุดข้อสอบ</p>
            <div>
              <button
                type="button"
                className="text-button course-open-button"
                aria-label={'ดูข้อสอบรายวิชา ' + c.name}
                onClick={() => openCourse(c.key)}
              >
                ดูข้อสอบ
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="outline small course-create-shortcut"
                onClick={() => {
                  setCourseFilter(c.key);
                  createInCourse(c.key);
                }}
              >
                <Plus size={14} />
                สร้างข้อสอบ
              </button>
            </div>
          </article>
        ))}
      </div>

      {courseGroups.length > 0 && !visibleCourses.length && (
        <div className="empty">
          <Search size={28} />
          <h3>ไม่พบรายวิชาที่ค้นหา</h3>
          <p>ลองใช้ชื่อวิชาหรือคำค้นอื่น</p>
          <button type="button" className="outline" onClick={() => setCourseSearch('')}>
            แสดงรายวิชาทั้งหมด
          </button>
        </div>
      )}

      {!courseGroups.length && (
        <div className="empty">
          <BookOpen size={30} />
          <h3>เริ่มต้นด้วยรายวิชาแรกของคุณ</h3>
          <p>กดเพิ่มรายวิชา แล้วเริ่มสร้างข้อสอบได้เลย</p>
        </div>
      )}
    </div>
  );
}