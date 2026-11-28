'use client';
import { ChevronRight } from 'lucide-react';
import './BreadcrumbBar.css';

export function BreadcrumbBar({ view, activeCourse, rightSlot = null }) {
  const currentLabel =
    view === 'courses'
      ? 'รายวิชาและข้อสอบ'
      : view === 'summary'
        ? 'สรุปและเช็คนักเรียน'
        : view === 'student_dashboard'
          ? 'Dashboard สรุปการสอบ'
          : view === 'history'
            ? 'ประวัติการสอบ'
            : view === 'student'
              ? 'เข้าสอบ'
              : view === 'create'
                ? 'สร้างข้อสอบ'
                : view === 'results'
                  ? 'ผลการสอบ'
                  : view === 'exams'
                    ? activeCourse?.name || 'ข้อสอบทั้งหมด'
                    : 'ภาพรวม';

  return (
    <div className="ef-top-navbar">
      <div className="breadcrumb" aria-label="ตำแหน่งหน้าปัจจุบัน">
        <span>พื้นที่ทำงาน</span>
        <ChevronRight size={14} aria-hidden="true" />
        <b>{currentLabel}</b>
      </div>
      {rightSlot && <div className="ef-top-navbar-right">{rightSlot}</div>}
    </div>
  );
}