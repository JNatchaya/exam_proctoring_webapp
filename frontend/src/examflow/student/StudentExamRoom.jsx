"use client";
import { ShieldCheck, Check, Clock, AlertTriangle, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "../examflow-theme.css";

export function StudentExamRoom({
  attempt,
  done,
  joined,
  recording,
  cameraStream,
  remaining,
  uploadError,
  pendingUploads,
  busy,
  share,
  answers,
  idx,
  setIdx,
  answer,
  saveStatus,
  finish,
  resetAfterDone,
}) {
  const webcamVideo = useRef(null);
  const [showWebcamPreview, setShowWebcamPreview] = useState(true);
  const [webcamStatus, setWebcamStatus] = useState('idle');

  useEffect(() => {
    const video = webcamVideo.current;
    if (!video) return undefined;
    if (!cameraStream) {
      video.srcObject = null;
      setWebcamStatus('idle');
      return undefined;
    }

    let disposed = false;
    const tracks = cameraStream.getVideoTracks();
    const markReady = () => {
      if (!disposed && video.videoWidth > 0 && video.videoHeight > 0) setWebcamStatus('ready');
    };
    const markEnded = () => {
      if (!disposed) setWebcamStatus('error');
    };

    setWebcamStatus(tracks.some((track) => track.readyState === 'live') ? 'loading' : 'error');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = cameraStream;
    video.addEventListener('loadeddata', markReady);
    video.addEventListener('canplay', markReady);
    tracks.forEach((track) => track.addEventListener('ended', markEnded));
    void video.play().then(markReady).catch(markEnded);

    return () => {
      disposed = true;
      video.removeEventListener('loadeddata', markReady);
      video.removeEventListener('canplay', markReady);
      tracks.forEach((track) => track.removeEventListener('ended', markEnded));
      video.pause();
      video.srcObject = null;
    };
  }, [cameraStream]);

  useEffect(() => {
    if (cameraStream) setShowWebcamPreview(true);
  }, [cameraStream]);

  if (done) {
    return (
      <div className="success-card ef-card ef-success-card">
        <span className="ef-success-icon">
          <Check size={32} aria-hidden="true" />
        </span>
        <h2>{done.forcedSubmitted ? "อาจารย์ปิดสอบแล้ว" : "ส่งข้อสอบเรียบร้อยแล้ว"}</h2>
        {done.forcedSubmitted && <p>ระบบส่งข้อสอบอัตโนมัติ และเก็บคะแนนจากคำตอบที่บันทึกไว้แล้ว</p>}
        {pendingUploads > 0 && (
          <p role="status">
            กำลังอัปโหลดคลิปหน้าจอและกล้องอีก {pendingUploads} ช่วง กรุณาเปิดหน้านี้ค้างไว้จนส่งเสร็จ
          </p>
        )}
        {uploadError && <p role="alert">คลิปบางช่วงส่งไม่สำเร็จ กรุณาแจ้งอาจารย์</p>}
        {done.analysisIncomplete && <p role="alert">การวิเคราะห์คลิปบางช่วงไม่สำเร็จ ระบบแจ้งอาจารย์แล้ว</p>}
        <strong className="ef-success-score">
          {done.score}
          <small> / {done.total} คะแนน</small>
        </strong>
        <button type="button" className="primary ef-btn-primary" onClick={resetAfterDone}>
          กลับไปหน้าเข้าสอบ
        </button>
      </div>
    );
  }

  return (
    <>
      {recording && !done && showWebcamPreview && (
        <aside className="ef-webcam-preview" aria-label="ตัวอย่างภาพกล้องเว็บแคม">
          <div className="ef-webcam-preview-head">
            <span>กล้องของคุณ</span>
            <button
              type="button"
              onClick={() => setShowWebcamPreview(false)}
              aria-label="ซ่อนภาพกล้อง"
              title="ซ่อนภาพกล้อง"
            >
              ×
            </button>
          </div>
          {cameraStream && <video ref={webcamVideo} autoPlay muted playsInline />}
          {webcamStatus !== 'ready' && (
            <p className="ef-webcam-status" role="status">
              {webcamStatus === 'loading'
                ? 'กำลังเชื่อมต่อกล้อง…'
                : 'ไม่พบสัญญาณภาพจากกล้อง กรุณาแชร์หน้าจออีกครั้ง'}
            </p>
          )}
        </aside>
      )}
      {recording && !done && !showWebcamPreview && (
        <button
          type="button"
          className="ef-webcam-preview-toggle"
          onClick={() => setShowWebcamPreview(true)}
        >
          เปิดภาพกล้อง
        </button>
      )}
      <div className="page-title ef-page-header">
        <div>
          <div className="eyebrow ef-eyebrow">STUDENT EXAM ROOM</div>
          <h1 className="ef-page-title">ห้องสอบของคุณ</h1>
        </div>
        <ShieldCheck className="big-shield" size={34} aria-hidden="true" />
      </div>

      <div className="exam-bar ef-card ef-exam-bar">
        <div>
          <h2>{joined?.title}</h2>
          <span className={recording ? "record-dot ef-record-dot" : "danger ef-record-dot is-paused"}>
            {recording ? "● กำลังแชร์หน้าจอ" : "● หยุดแชร์หน้าจอหรือเว็บแคม"}
          </span>
        </div>
        <div className={"timer ef-timer " + (remaining < 60 ? "danger is-danger" : "")}>
          <Clock size={19} aria-hidden="true" />
          <span className="sr-only">เวลาที่เหลือ</span>
          {Math.floor(remaining / 60).toString().padStart(2, "0")}:
          {(remaining % 60).toString().padStart(2, "0")}
        </div>
      </div>

      {uploadError && (
        <div className="error ef-alert-error">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>วิเคราะห์คลิปบางช่วงไม่สำเร็จ คุณยังสามารถส่งข้อสอบได้ ระบบจะแจ้งอาจารย์</span>
        </div>
      )}

      {!recording && (
        <div className="notice warning ef-warning-banner">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>พักการตอบข้อสอบ กรุณาแชร์หน้าจอและเปิดกล้องอีกครั้ง เวลาเดินต่อเนื่อง</span>
          <button
            type="button"
            className="primary ef-btn-primary"
            disabled={busy || remaining === 0}
            onClick={() => share()}
          >
            แชร์หน้าจออีกครั้ง
          </button>
        </div>
      )}

      <div className="exam-progress-panel ef-card ef-progress-panel" aria-label="ความคืบหน้าการทำข้อสอบ">
        <div className="exam-progress-label ef-progress-label">
          <strong>ความคืบหน้า</strong>
          <span>
            ตอบแล้ว {Object.keys(answers).length} / {attempt.questions.length} ข้อ
          </span>
        </div>
        <div
          className="exam-progress-track ef-progress-track"
          role="progressbar"
          aria-label="จำนวนข้อที่ตอบแล้ว"
          aria-valuemin={0}
          aria-valuemax={attempt.questions.length}
          aria-valuenow={Object.keys(answers).length}
        >
          <span
            style={{
              width: `${(Object.keys(answers).length / attempt.questions.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <div
        className="exam-layout protected-exam ef-exam-layout"
        onCopy={(e) => e.preventDefault()}
        onCut={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="form-card ef-card ef-question-card">
          <span className="eyebrow ef-eyebrow">
            QUESTION {idx + 1} / {attempt.questions.length}
          </span>
          <h2 className="question ef-question-text">{attempt.questions[idx].text}</h2>
          {attempt.questions[idx].image && (
            <img
              className="exam-question-image ef-question-img"
              src={attempt.questions[idx].image}
              alt="รูปประกอบคำถาม"
            />
          )}
          {attempt.questions[idx].options.map((o, k) => (
            <button
              type="button"
              disabled={!recording || remaining === 0 || busy}
              key={k}
              className={"answer ef-answer-btn " + (answers[idx] === k ? "selected" : "")}
              onClick={() => answer(k)}
            >
              <span className="ef-answer-letter">{String.fromCharCode(65 + k)}</span>
              <span>{o}</span>
            </button>
          ))}
          <div className="actions ef-exam-actions">
            <button
              type="button"
              className="outline ef-btn-outline"
              disabled={idx === 0}
              onClick={() => setIdx(idx - 1)}
            >
              ข้อก่อนหน้า
            </button>
            {idx < attempt.questions.length - 1 && (
              <button
                type="button"
                className="primary ef-btn-primary"
                onClick={() => setIdx(idx + 1)}
              >
                <span>ข้อถัดไป</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="muted" role="status" aria-live="polite">
            {saveStatus || "เลือกคำตอบเพื่อบันทึกอัตโนมัติ"}
          </p>
        </div>

        <div className="form-card question-nav ef-card ef-nav-card">
          <h3>ภาพรวมคำตอบ</h3>
          <p className="muted">
            ตอบแล้ว {Object.keys(answers).length} / {attempt.questions.length} ข้อ
          </p>
          <div className="question-nav-legend ef-nav-legend" aria-label="สัญลักษณ์สถานะข้อสอบ">
            <span>
              <i className="legend-dot answered-dot ef-legend-dot answered" /> ตอบแล้ว
            </span>
            <span>
              <i className="legend-dot unanswered-dot ef-legend-dot unanswered" /> ยังไม่ตอบ
            </span>
          </div>
          <div className="ef-nav-grid">
            {attempt.questions.map((_, i) => (
              <button
                type="button"
                aria-label={`ข้อ ${i + 1}${answers[i] !== undefined ? " ตอบแล้ว" : " ยังไม่ได้ตอบ"}`}
                aria-current={idx === i ? "step" : undefined}
                className={(answers[i] !== undefined ? "answered " : "") + (idx === i ? "current" : "")}
                key={i}
                onClick={() => setIdx(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="primary ef-btn-primary ef-full"
            disabled={busy}
            onClick={() => finish()}
          >
            {busy ? "กำลังส่ง…" : "ส่งข้อสอบ"}
          </button>
        </div>
      </div>
    </>
  );
}
