"use client";
import { Plus, CalendarDays, Clock, ShieldCheck, X, ArrowRight } from "lucide-react";
import { blankQuestion } from "../constants/examConstants";
import { CourseDropdown } from "../components/Dropdowns";
import { SchedulePicker } from "../components/SchedulePicker";
import { QuestionImage } from "../components/QuestionImage";
import "./teacher-theme.css";

export function TeacherCreateExamView({
  title,
  setTitle,
  courseId,
  setCourseId,
  setSubject,
  courseGroups,
  minutes,
  setMinutes,
  showCourseForm,
  setShowCourseForm,
  courseName,
  setCourseName,
  courseBusy,
  addCourse,
  opensAt,
  setOpensAt,
  closesAt,
  setClosesAt,
  randomQuestions,
  setRandomQuestions,
  questionCount,
  setQuestionCount,
  shuffleOptions,
  setShuffleOptions,
  qs,
  setQs,
  busy,
  create,
  openCourse,
  nav,
  report,
}) {
  return (
    <div className="ef-teacher-scope">
      <div className="page-title">
        <div>
          <div className="eyebrow">EXAM BUILDER</div>
          <h1>สร้างข้อสอบใหม่</h1>
          <p>เพิ่มคำถาม เลือกเฉลย และกำหนดเวลาให้พร้อมก่อนเปิดสอบ</p>
        </div>
        <button
          type="button"
          className="outline"
          onClick={() => (courseId ? openCourse(courseId) : nav("courses"))}
        >
          กลับไปข้อสอบในรายวิชา
        </button>
      </div>

      <div className="form-card exam-builder">
        <h2>ข้อมูลข้อสอบ</h2>
        <div className="form-grid">
          <label>
            ชื่อข้อสอบ
            <input
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แบบทดสอบคณิตศาสตร์ บทที่ 1"
            />
          </label>
          <div className="course-select-field">
            <label htmlFor="exam-course">รายวิชา</label>
            <CourseDropdown
              id="exam-course"
              label="เลือกรายวิชา"
              value={courseId}
              onChange={(value) => {
                setCourseId(value);
                setSubject(courseGroups.find((c) => c.key === value)?.name || "");
              }}
              options={courseGroups}
            />
            <button
              type="button"
              className="course-add-link"
              onClick={() => setShowCourseForm(!showCourseForm)}
            >
              <Plus size={13} />
              เพิ่มรายวิชาใหม่
            </button>
          </div>
          <label>
            เวลาสอบ (นาที)
            <input
              type="number"
              min="1"
              max="180"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
        </div>

        {showCourseForm && (
          <form
            className="course-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              void addCourse();
            }}
          >
            <label>
              ชื่อรายวิชาใหม่
              <input
                autoFocus
                maxLength={120}
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="เช่น คณิตศาสตร์ ม.4"
              />
            </label>
            <button type="submit" className="primary" disabled={courseBusy || !courseName.trim()}>
              {courseBusy ? "กำลังบันทึก…" : "เพิ่มรายวิชา"}
            </button>
            <button type="button" className="outline" onClick={() => setShowCourseForm(false)}>
              ยกเลิก
            </button>
          </form>
        )}

        <section className="schedule-settings">
          <div className="schedule-heading">
            <span className="schedule-calendar-icon">
              <CalendarDays size={20} />
            </span>
            <div>
              <h3>ช่วงเวลาเปิดทำข้อสอบ</h3>
              <p>กำหนดช่วงเวลาที่นักเรียนสามารถเข้าทำข้อสอบได้</p>
            </div>
            <span className="schedule-zone">{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
          </div>
          <div className="schedule-fields">
            <SchedulePicker label="เปิดรับการทำข้อสอบ" value={opensAt} onChange={setOpensAt} />
            <SchedulePicker label="ปิดรับการทำข้อสอบ" value={closesAt} onChange={setClosesAt} />
          </div>
          <div className="schedule-hint">
            <Clock size={15} />
            <p>เว้นว่างเพื่อไม่จำกัดเวลาเปิดหรือปิด · เมื่อถึงเวลาปิด ระบบจะสิ้นสุดการทำข้อสอบอัตโนมัติ</p>
          </div>
        </section>

        <div className="random-settings">
          <label className="check-setting">
            <input
              type="checkbox"
              checked={randomQuestions}
              onChange={(e) => {
                setRandomQuestions(e.target.checked);
                setQuestionCount(Math.min(10, qs.length));
              }}
            />
            สุ่มข้อสอบให้ผู้สอบแต่ละคน
          </label>
          {randomQuestions && (
            <label>
              จำนวนข้อที่ใช้สอบ (จาก {qs.length} ข้อ)
              <input
                type="number"
                min="1"
                max={qs.length}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
              />
            </label>
          )}
          <label className="check-setting">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
            />
            สลับลำดับตัวเลือก
          </label>
        </div>

        <div className="notice">
          <ShieldCheck size={20} />
          <span>ทุกข้อสอบต้องบันทึกทั้งหน้าจอ และบันทึกเหตุการณ์เมื่อออกจากหน้าสอบ</span>
        </div>
      </div>

      {qs.map((q, i) => (
        <div className="form-card question-builder" key={i}>
          <div className="section-head">
            <h2>คำถามที่ {i + 1}</h2>
            {qs.length > 1 && (
              <button
                type="button"
                className="delete-question"
                onClick={() => {
                  setQs(qs.filter((_, j) => j !== i));
                  setQuestionCount((n) => Math.min(n, qs.length - 1));
                }}
              >
                <X size={15} />
                ลบคำถาม
              </button>
            )}
          </div>
          <label>
            คำถาม
            <textarea
              value={q.text}
              maxLength={3e3}
              onChange={(e) => setQs(qs.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
              placeholder="พิมพ์คำถามของคุณ…"
            />
          </label>
          <QuestionImage
            value={q.image}
            onChange={(image) => setQs(qs.map((x, j) => (j === i ? { ...x, image } : x)))}
            onError={report}
          />
          <p className="muted">เลือกวงกลมหน้าตัวเลือกที่เป็นคำตอบถูกต้อง</p>
          <div className="options-grid">
            {q.options.map((o, k) => (
              <label className={"option-edit " + (q.correct === k ? "correct" : "")} key={k}>
                <input
                  type="radio"
                  name={"correct" + i}
                  checked={q.correct === k}
                  onChange={() => setQs(qs.map((x, j) => (j === i ? { ...x, correct: k } : x)))}
                />
                <input
                  aria-label={"ตัวเลือก " + (k + 1)}
                  value={o}
                  maxLength={1e3}
                  placeholder={"ตัวเลือก " + (k + 1)}
                  onChange={(e) =>
                    setQs(
                      qs.map((x, j) =>
                        j === i
                          ? { ...x, options: x.options.map((v, n) => (n === k ? e.target.value : v)) }
                          : x
                      )
                    )
                  }
                />
              </label>
            ))}
          </div>
        </div>
      ))}

      <div className="actions">
        <button
          type="button"
          className="outline"
          disabled={qs.length >= 100}
          onClick={() => setQs([...qs, blankQuestion()])}
        >
          <Plus size={17} />
          เพิ่มคำถาม
        </button>
        <button type="button" className="primary" disabled={busy} onClick={create}>
          {busy ? "กำลังสร้าง…" : "สร้างข้อสอบและรับรหัส"}
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
}
