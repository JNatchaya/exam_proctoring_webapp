'use client';
import { ShieldCheck, Monitor, Video } from 'lucide-react';
import { observationLabels } from '../constants/examConstants';
import { ReviewDropdown } from '../components/Dropdowns';
import { AnswerPacingAndSummary, ReviewRisk, ExamEventsChart } from './ProctoringCharts';

export function TeacherAttemptDetail({
  detail,
  selected,
  onBack,
  saveAttemptReview,
  report,
  video,
  setVideo,
  setReviewSeek,
}) {
  return (
    <div className="review-page">
      <div className="page-title">
        <div>
          <div className="eyebrow">ตรวจสอบการสอบ</div>
          <h1>{detail.name}</h1>
          <p>{selected.title}</p>
        </div>
        <button className="outline" onClick={onBack}>
          กลับไปรายชื่อผู้เข้าสอบ
        </button>
      </div>

      <div className="review-summary">
        <div>
          <small>คะแนน</small>
          <strong>
            {detail.submitted
              ? `${detail.score} / ${detail.total ?? selected.questionCount ?? selected.questions.length}`
              : '—'}
          </strong>
        </div>
        <div>
          <small>สถานะการสอบ</small>
          <strong>{detail.submitted ? 'ส่งข้อสอบแล้ว' : 'ยังไม่ส่งข้อสอบ'}</strong>
        </div>
        <div>
          <small>เริ่มสอบ</small>
          <strong>{new Date(detail.started).toLocaleString('th-TH')}</strong>
        </div>
        <div>
          <small>อุปกรณ์</small>
          <strong>{detail.deviceMode === 'mobile' ? 'Mobile · ไม่ใช้กล้อง' : 'PC · กล้อง'}</strong>
        </div>
        <div className="attempt-review">
          <small>ผลพิจารณาโดยอาจารย์</small>
          <ReviewDropdown
            label="ผลพิจารณาการสอบโดยอาจารย์"
            value={detail.review?.status || 'pending'}
            onChange={async (status) => {
              try {
                await saveAttemptReview(status);
              } catch (err) {
                report(err);
              }
            }}
          />
        </div>
      </div>

      <ReviewRisk attempt={detail} />

      <p className="review-note">
        เปอร์เซ็นต์แสดงสัดส่วนคลิปที่แจ้งเตือน ไม่ใช่โอกาสทุจริต สิ่งที่ตรวจพบเป็นข้อมูลประกอบ
        ไม่ยืนยันสาเหตุที่โมเดลให้ระดับความเสี่ยง
      </p>
      <p className="review-note">
        <ShieldCheck size={16} />
        สัญญาณจาก AI และเหตุการณ์เป็นข้อมูลประกอบการตรวจสอบ ไม่ใช่ข้อสรุปว่าทุจริต
      </p>

      <details className="review-log">
        <summary>
          ผลวิเคราะห์จาก AI{' '}
          <span>{detail.proctoringEvents.filter((event) => event.segment >= 0).length} รายการ</span>
        </summary>
        <div className="review-log-content">
          {detail.proctoringEvents.filter((event) => event.segment >= 0).length ? (
            detail.proctoringEvents
              .filter((event) => event.segment >= 0)
              .map((e, i) => (
                <details className="analysis-clip" key={'analysis-' + i}>
                  <summary>
                    <span className="analysis-clip-name">
                      {e.segment >= 0 ? `คลิปที่ ${e.segment + 1}` : 'ช่วงที่ไม่เก็บคลิป'}
                    </span>
                    <span className="analysis-status">
                      {e.status === 'analyzed'
                        ? `${e.prediction === 'risk_flag' ? 'เสี่ยง' : 'ปกติ'} · เฟรมเสี่ยง ${
                            e.riskFrames ?? 0
                          }/5 · วิเคราะห์ทั้งหมด ${e.framesAnalyzed ?? 0} เฟรม · โทรศัพท์ ${
                            e.reviewFlags.some((f) => f.observations?.includes('object_phone'))
                              ? 'พบ'
                              : 'ไม่พบ'
                          }`
                        : 'ยังไม่มีผลวิเคราะห์'}
                    </span>
                    <span className="analysis-expand">ดูรายละเอียด</span>
                  </summary>

                  {e.segment >= 0 && (
                    <video
                      className="analysis-inline-video"
                      controls
                      preload="metadata"
                      src={'/api/camera/' + detail.id + '/' + e.segment}
                      aria-label={'คลิปเว็บแคม ' + (e.segment + 1)}
                    />
                  )}

                  <div className="analysis-table">
                    {e.status === 'analyzed' ? (
                      e.reviewFlags.length ? (
                        <>
                          <p className="analysis-observation-note">
                            สิ่งที่ตรวจพบในภาพเป็นข้อมูลประกอบ ไม่ใช่คำอธิบายยืนยันสาเหตุที่โมเดลให้ระดับความเสี่ยง
                          </p>
                          <div className="analysis-row analysis-table-head">
                            <span>เวลาในคลิป</span>
                            <span>ระดับความเสี่ยง</span>
                            <span>สิ่งที่ตรวจพบ</span>
                            <span>ความมั่นใจของ AI</span>
                          </div>
                          {e.reviewFlags.map((flag, j) => (
                            <div className="analysis-row" key={j}>
                              <span>{flag.time_s.toFixed(1)} วินาที</span>
                              <span>
                                <b
                                  className={
                                    'analysis-badge ' + (flag.label === 'cheating' ? 'risk' : '')
                                  }
                                >
                                  {flag.label === 'cheating' ? 'ความเสี่ยงสูง' : 'ควรตรวจสอบ'}
                                </b>
                              </span>
                              <span className="analysis-observations">
                                {flag.observations?.length ? (
                                  flag.observations.map((code2) => (
                                    <span key={code2}>{observationLabels[code2] || code2}</span>
                                  ))
                                ) : (
                                  <span>
                                    {flag.observations
                                      ? 'ไม่พบสัญญาณเฉพาะที่ระบุได้ในภาพนี้'
                                      : 'คลิปเดิมไม่ได้บันทึกรายละเอียดสิ่งที่ตรวจพบ'}
                                  </span>
                                )}
                              </span>
                              <span>{Math.round(flag.confidence * 100)}%</span>
                            </div>
                          ))}
                        </>
                      ) : (
                        <p className="muted">ไม่พบสัญญาณแจ้งเตือน</p>
                      )
                    ) : (
                      <p className="muted">
                        {e.status === 'processing'
                          ? 'กำลังประมวลผลคลิป'
                          : e.status === 'not_configured'
                            ? 'ยังไม่ได้เชื่อมต่อโมเดล'
                            : e.status === 'model_unavailable'
                              ? 'บริการยังไม่มีโมเดลที่พร้อมใช้งาน'
                              : 'วิเคราะห์ไม่สำเร็จ — ไม่มีคลิปที่บันทึกสำหรับช่วงนี้'}
                      </p>
                    )}
                  </div>
                </details>
              ))
          ) : (
            <p className="muted">ยังไม่มีผลวิเคราะห์จากโมเดล</p>
          )}
        </div>
      </details>

      <ExamEventsChart attempt={detail} />

      <AnswerPacingAndSummary attempt={detail} exam={selected} />

      <section className="form-card review-media">
        <div className="section-head">
          <div>
            <h2>วิดีโอการสอบ</h2>
            <p>เลือกช่วงวิดีโอด้านข้างเพื่อดูบันทึก</p>
          </div>
        </div>
        <div className={'review-media-grid ' + (!video ? 'without-player' : '')}>
          {video && (
            <div className="review-player">
              <video key={video} controls src={video} />
            </div>
          )}
          <div className="review-clips">
            <details open>
              <summary>
                หน้าจอ <span>{detail.recordings.length} ช่วง</span>
              </summary>
              <div className="video-buttons screen-clips">
                {detail.recordings.map((_, i) => (
                  <div key={'screen-' + i}>
                    <button
                      className="outline small"
                      onClick={() => setVideo('/api/video/' + detail.id + '/' + i)}
                    >
                      <Monitor size={14} />
                      ช่วงที่ {i + 1}
                    </button>
                  </div>
                ))}
                {!detail.recordings.length && <p className="muted">ยังไม่มีวิดีโอหน้าจอ</p>}
              </div>
            </details>

            <details open>
              <summary>
                เว็บแคม <span>{detail.cameraRecordings.length} คลิป</span>
              </summary>
              <div className="video-buttons camera-clips">
                {detail.cameraRecordings.map((clipId, i) => (
                  <div key={clipId}>
                    <button
                      className="outline small"
                      onClick={() => {
                        const clipUrl = '/api/camera/' + detail.id + '/' + i;
                        const analysis = detail.proctoringEvents.find(
                          (event) => event.segment === i
                        );
                        const firstFlag = analysis?.reviewFlags?.[0];
                        setReviewSeek(firstFlag ? { url: clipUrl, time: firstFlag.time_s } : null);
                        setVideo(clipUrl);
                      }}
                    >
                      <Video size={14} />
                      คลิปแจ้งเตือน {i + 1}
                    </button>
                  </div>
                ))}
                {!detail.cameraRecordings.length && <p className="muted">ไม่มีคลิปเว็บแคมแจ้งเตือน</p>}
              </div>
            </details>
          </div>
        </div>
      </section>
    </div>
  );
}
