'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Video, Gauge, CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import {
  reviewSummary,
  observationClips,
  eventScreenClips,
  FEATURE_GROUPS,
} from '../review-summary.mjs';
import { observationLabels, observationColors } from '../constants/examConstants';

export function IncidentVideo({ src, time, leadIn = 1, stop = null }) {
  const video = useRef(null);

  const seekAndPlay = () => {
    const player = video.current;
    if (!player || player.readyState < 1) return;
    const target = Math.max(0, time - leadIn);
    player.currentTime = Number.isFinite(player.duration)
      ? Math.min(target, Math.max(0, player.duration - 0.1))
      : target;
    void player.play().catch(() => {});
  };

  useEffect(seekAndPlay, [src, time, leadIn]);

  return (
    <video
      ref={video}
      className="observation-player"
      controls
      preload="auto"
      src={src}
      onLoadedMetadata={seekAndPlay}
      onTimeUpdate={(e) => {
        if (stop !== null && e.currentTarget.currentTime >= stop) e.currentTarget.pause();
      }}
    />
  );
}

export function ObservationChart({ observations, attempt }) {
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const highlighted = hovered || selected;
  const [playing, setPlaying] = useState(null);
  const playerArea = useRef(null);
  const [seekRequest, setSeekRequest] = useState(0);

  useEffect(() => {
    if (playing) playerArea.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [playing]);

  useEffect(() => {
    setSelected(null);
    setPlaying(null);
  }, [attempt.id]);

  const total = observations.reduce((sum, [, count]) => sum + count, 0);
  const clips = selected ? observationClips(attempt, selected) : [];
  const choose = (code) => {
    setSelected(code);
    setPlaying(null);
  };

  let offset = 0;

  return (
    <div className={'observation-chart' + (selected ? ' has-selection' : '')}>
      <div className="observation-pie" role="group" aria-label="เลือกประเภทสิ่งที่ตรวจพบ">
        <svg viewBox="0 0 120 120">
          {observations.map(([code, count], i) => {
            const share = (count / total) * 100;
            const start = offset;
            offset += share;
            return (
              <circle
                key={code}
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke={observationColors[i % observationColors.length]}
                strokeWidth={highlighted === code ? 28 : 24}
                opacity={highlighted && highlighted !== code ? 0.35 : 1}
                onMouseEnter={() => setHovered(code)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(code)}
                onBlur={() => setHovered(null)}
                pathLength="100"
                strokeDasharray={`${share} ${100 - share}`}
                strokeDashoffset={-start}
                transform="rotate(-90 60 60)"
                role="button"
                tabIndex={0}
                aria-label={`${observationLabels[code] || code} ${count} คลิป`}
                aria-pressed={selected === code}
                onClick={() => choose(code)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    choose(code);
                  }
                }}
              />
            );
          })}
        </svg>
        <div>
          <strong>{total}</strong>
          <small>รายการตรวจพบ</small>
        </div>
      </div>

      {!selected && (
        <ul className="observation-legend">
          {observations.map(([code, count], i) => (
            <li key={code}>
              <button
                type="button"
                aria-pressed={highlighted === code}
                onMouseEnter={() => setHovered(code)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(code)}
                onBlur={() => setHovered(null)}
                onClick={() => choose(code)}
              >
                <span>
                  <i style={{ background: observationColors[i % observationColors.length] }} />
                  {observationLabels[code] || code}
                </span>
                <strong>
                  {count} คลิป <small>({Math.round((count / total) * 100)}%)</small>
                </strong>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="muted observation-caption">
        กดสีในชาร์ตหรือชื่อรายการเพื่อดูเหตุการณ์และคลิป สัดส่วนคำนวณจากยอดรวมทุกรายการ คลิปเดียวอาจพบหลายรายการได้
      </p>

      {selected && (
        <section className="observation-drilldown" aria-label="เหตุการณ์ที่เลือก">
          <div className="section-head">
            <h3>
              {observationLabels[selected] || selected} · {clips.length} คลิป
            </h3>
            <button
              type="button"
              className="outline small"
              onClick={() => {
                setSelected(null);
                setPlaying(null);
              }}
            >
              ล้างตัวกรอง
            </button>
          </div>

          <div className="observation-events">
            {clips.map((clip) => (
              <article key={clip.index}>
                <h4>
                  {clip.playable
                    ? `คลิปแจ้งเตือน ${clip.segment + 1}`
                    : `ผลวิเคราะห์รายการ ${clip.index + 1}`}
                </h4>
                <p>
                  {clip.flags.length} จุดที่ตรวจพบ ·{' '}
                  {clip.playable ? 'มีคลิปให้ตรวจสอบ' : 'ไม่มีคลิปที่เปิดดูได้'}
                </p>
                <div>
                  {clip.flags.map((flag, i) => (
                    <button
                      type="button"
                      key={i}
                      className="outline small"
                      disabled={!clip.playable}
                      title="เล่นก่อนเหตุการณ์ 1 วินาที"
                      onClick={() => {
                        setPlaying({ segment: clip.segment, time: Math.max(0, flag.time_s) });
                        setSeekRequest((n) => n + 1);
                      }}
                    >
                      <Video size={14} />
                      ทั้งคลิป 5 วินาที · {flag.label === 'cheating' ? 'ความเสี่ยงสูง' : 'ควรตรวจสอบ'}
                    </button>
                  ))}
                </div>
                {playing && playing.segment === clip.segment && (
                  <div ref={playerArea} className="observation-player-area">
                    <IncidentVideo
                      key={`${attempt.id}-${playing.segment}-${seekRequest}`}
                      src={`/api/camera/${attempt.id}/${playing.segment}`}
                      time={playing.time}
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function formatOffsetClock(totalSec) {
  const safe = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getClipTiming(attempt, event) {
  const started = Number(attempt.started) || 0;
  const fallbackOffsetSec = Math.max(0, (Number(event.segment) || 0) * 18);
  const startMs =
    Number(event.clipStart) ||
    Number(event.timestamp) ||
    Number(event.createdAt) ||
    (started ? started + fallbackOffsetSec * 1000 : 0);
  const endMs = Number(event.clipEnd) || (startMs ? startMs + 18000 : 0);

  const offsetStartSec =
    started && startMs ? Math.max(0, Math.floor((startMs - started) / 1000)) : fallbackOffsetSec;
  const durationSec =
    startMs && endMs && endMs > startMs ? Math.max(1, Math.round((endMs - startMs) / 1000)) : 18;

  const wallClock = startMs
    ? new Date(startMs).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }) + ' น.'
    : null;

  return {
    startMs,
    endMs,
    offsetStartSec,
    offsetEndSec: offsetStartSec + durationSec,
    durationSec,
    wallClock,
  };
}

export function ClipFeatureCharts({ attempt }) {
  const clips = (attempt.proctoringEvents || [])
    .filter((event) => event.status === 'analyzed' && event.segment >= 0)
    .sort((a, b) => (Number(a.segment) || 0) - (Number(b.segment) || 0));

  const [openVideo, setOpenVideo] = useState(null);
  const [seekTime, setSeekTime] = useState(null);
  const [openClip, setOpenClip] = useState(null);

  useEffect(() => {
    setOpenVideo(null);
    setSeekTime(null);
    setOpenClip(null);
  }, [attempt.id]);

  if (!clips.length) return null;

  const enrichedClips = clips.map((event) => {
    const timing = getClipTiming(attempt, event);
    const flags = Array.isArray(event.reviewFlags) ? event.reviewFlags : [];
    const isHigh = flags.some((f) => f.label === 'cheating');
    return { event, timing, flags, isHigh };
  });

  const endAttemptMs = Number(attempt.submitted) || Number(attempt.deadline) || 0;
  const startedMs = Number(attempt.started) || 0;
  const maxClipOffset = Math.max(...enrichedClips.map((c) => c.timing.offsetEndSec), 60);
  const totalExamSec =
    startedMs && endAttemptMs > startedMs
      ? Math.max(maxClipOffset, Math.ceil((endAttemptMs - startedMs) / 1000))
      : maxClipOffset;

  const jumpToClip = (segment, timeInClip = 0) => {
    setOpenClip(segment);
    setOpenVideo(segment);
    setSeekTime(Math.max(0, Number(timeInClip) || 0));
    setTimeout(() => {
      const el = document.getElementById(`clip-item-${attempt.id}-${segment}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  return (
    <section className="clip-feature-charts" aria-label="ผลวิเคราะห์จาก AI ตามช่วงเวลา">
      <div className="section-head">
        <div>
          <h3>ผลวิเคราะห์จาก AI (Time-Series & Timestamp)</h3>
          <p>แสดงช่วงเวลาที่ตรวจพบตลอดการสอบ กดจุดบนไทม์ไลน์หรือปุ่มเวลาเพื่อเปิดดูคลิปทันที</p>
        </div>
      </div>

      {/* กราฟ Time-Series ตลอดระยะเวลาสอบ */}
      <div className="ef-ai-timeseries-card" role="group" aria-label="ไทม์ไลน์การแจ้งเตือนระหว่างสอบ">
        <div className="ef-ai-ts-header">
          <span>
            เริ่มสอบ 00:00
            {startedMs
              ? ` (${new Date(startedMs).toLocaleTimeString('th-TH', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                })} น.)`
              : ''}
          </span>
          <span>รวม {enrichedClips.length} ช่วงที่ตรวจพบ</span>
          <span>สิ้นสุด {formatOffsetClock(totalExamSec)}</span>
        </div>

        <div className="ef-ai-ts-track">
          {enrichedClips.map(({ event, timing, flags, isHigh }) => {
            const leftPct = Math.min(97, Math.max(1, (timing.offsetStartSec / totalExamSec) * 100));
            const widthPct = Math.max(1.5, (timing.durationSec / totalExamSec) * 100);
            const firstFlagTime = flags[0]?.time_s ?? 0;
            const isExpanded = openClip === event.segment;
            return (
              <button
                key={event.id || event.segment}
                type="button"
                className={`ef-ai-ts-marker ${isHigh ? 'is-high' : 'is-medium'} ${
                  isExpanded ? 'is-selected' : ''
                }`}
                style={{ left: `${leftPct}%`, width: `${Math.min(widthPct, 100 - leftPct)}%` }}
                title={`คลิปที่ ${event.segment + 1} · นาทีที่ ${formatOffsetClock(timing.offsetStartSec)}${
                  timing.wallClock ? ` (${timing.wallClock})` : ''
                }`}
                onClick={() => jumpToClip(event.segment, firstFlagTime)}
              >
                <span className="ef-ai-ts-dot" />
                <span className="ef-ai-ts-tag">{formatOffsetClock(timing.offsetStartSec)}</span>
              </button>
            );
          })}
        </div>

        <div className="ef-ai-ts-legend">
          <span>
            <i className="dot high" /> เสี่ยงสูง (คลิกจุดเพื่อดูคลิป)
          </span>
          <span>
            <i className="dot medium" /> ควรตรวจสอบ
          </span>
        </div>
      </div>

      {/* รายการแต่ละคลิปพร้อมปุ่ม เปิด / ซ่อน ตามสถานะจริง */}
      {enrichedClips.map(({ event, timing, flags, isHigh }) => {
        const stats = event.featureStats || {};
        const frames = Number(stats.frames) || Number(event.framesAnalyzed) || 0;
        const hits = stats.hits || {};
        const isVideoOpen = openVideo === event.segment;
        const isExpanded = openClip === event.segment;

        return (
          <details
            id={`clip-item-${attempt.id}-${event.segment}`}
            className="clip-feature-item"
            key={event.id || event.segment}
            open={isExpanded}
            onToggle={(e) => {
              const nextOpen = e.currentTarget.open;
              setOpenClip(nextOpen ? event.segment : null);
            }}
          >
            <summary>
              <div className="ef-clip-summary-main">
                <strong>คลิปที่ {event.segment + 1}</strong>
                <span className="ef-clip-timestamp-pill">
                  นาทีที่ {formatOffsetClock(timing.offsetStartSec)} –{' '}
                  {formatOffsetClock(timing.offsetEndSec)}
                  {timing.wallClock ? ` · เวลา ${timing.wallClock}` : ''}
                </span>
              </div>
              <span className={`ef-clip-risk-badge ${isHigh ? 'is-high' : 'is-medium'}`}>
                {isHigh ? 'เสี่ยงสูง' : 'ควรตรวจสอบ'}
              </span>
              <em>{isExpanded ? 'ซ่อน' : 'เปิด'}</em>
            </summary>

            {/* แถบ Timestamp ย่อยภายในคลิป */}
            {flags.length > 0 && (
              <div className="ef-clip-flag-timestamps">
                <span className="ef-clip-flag-label">จุดเวลาในคลิป:</span>
                {flags.map((flag, i) => {
                  const secInClip = Math.max(0, Number(flag.time_s) || 0);
                  const examAtSec = timing.offsetStartSec + Math.floor(secInClip);
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`ef-ts-chip ${flag.label === 'cheating' ? 'is-high' : ''}`}
                      onClick={() => jumpToClip(event.segment, secInClip)}
                    >
                      +{secInClip.toFixed(1)}s (นาทีที่ {formatOffsetClock(examAtSec)}) ·{' '}
                      {observationLabels[flag.code] ||
                        (flag.label === 'cheating' ? 'เสี่ยงสูง' : 'ควรตรวจสอบ')}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="outline small clip-feature-video-button"
              onClick={() => {
                if (isVideoOpen) {
                  setOpenVideo(null);
                  setSeekTime(null);
                  setOpenClip(null);
                } else {
                  setOpenClip(event.segment);
                  setOpenVideo(event.segment);
                  setSeekTime(flags[0]?.time_s ?? 0);
                }
              }}
            >
              <Video size={14} />
              {isVideoOpen ? 'ซ่อนคลิป' : 'ดูช่วงเหตุการณ์'}
            </button>

            {isVideoOpen && (
              <video
                key={`${attempt.id}-${event.segment}-${seekTime ?? 0}`}
                className="analysis-inline-video clip-feature-video"
                controls
                autoPlay
                preload="metadata"
                src={`/api/camera/${attempt.id}/${event.segment}`}
                onLoadedMetadata={(e) => {
                  const time = seekTime ?? flags[0]?.time_s;
                  if (Number.isFinite(time)) {
                    e.currentTarget.currentTime = Math.max(0, time - 1);
                  }
                }}
                aria-label={`คลิปเว็บแคม ${event.segment + 1}`}
              />
            )}

            <div className="clip-feature-bars">
              {FEATURE_GROUPS.map((feature) => {
                const hitCount =
                  feature.code === 'head_turn'
                    ? (Number(hits.head_turned) || 0) + (Number(hits.head_turned_strong) || 0)
                    : Number(hits[feature.code]) || 0;
                const percent = frames ? Math.round((hitCount / frames) * 100) : 0;
                const featureFlags = flags.filter((flag) => {
                  const observations = Array.isArray(flag.observations) ? flag.observations : [];
                  if (feature.code === 'head_turn') {
                    return observations.some((code) =>
                      ['head_turned', 'head_turned_strong', 'prolonged_head_turn'].includes(code)
                    );
                  }
                  return observations.includes(feature.code) || flag.code === feature.code;
                });
                const featureSeries = Array.isArray(stats.series)
                  ? stats.series.filter((frame) => {
                      const observations = Array.isArray(frame.observations) ? frame.observations : [];
                      if (feature.code === 'head_turn') {
                        return observations.some((code) =>
                          ['head_turned', 'head_turned_strong', 'prolonged_head_turn'].includes(code)
                        );
                      }
                      return observations.includes(feature.code);
                    })
                  : [];
                const markerTimes = featureSeries.length
                  ? featureSeries.map((frame) => Number(frame.time_s) || 0)
                  : featureFlags.map((flag) => Number(flag.time_s) || 0);
                return (
                  <div className="clip-feature-row" key={feature.code}>
                    <span>{feature.label}</span>
                    <div className="clip-feature-track" aria-label={`${feature.label} ${percent}%`}>
                      <i style={{ width: `${Math.min(100, percent)}%` }} />
                      {markerTimes.map((seconds, index) => {
                        const safeSeconds = Math.max(0, seconds);
                        const position = Math.min(100, (safeSeconds / Math.max(1, timing.durationSec)) * 100);
                        return (
                          <button
                            type="button"
                            className="clip-feature-marker is-risk"
                            key={`${feature.code}-${index}-${safeSeconds}`}
                            style={{ left: `${position}%` }}
                            title={`${formatOffsetClock(timing.offsetStartSec + safeSeconds)} · ${feature.label}`}
                            aria-label={`เปิดเหตุการณ์ ${feature.label} ที่ ${safeSeconds.toFixed(1)} วินาที`}
                            onClick={() => jumpToClip(event.segment, safeSeconds)}
                          />
                        );
                      })}
                    </div>
                    <b>
                      {hitCount}/{frames} ({percent}%)
                    </b>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </section>
  );
}

function formatDurationSec(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(Number(sec))) return '—';
  const s = Math.max(0, Number(sec));
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)} วินาที`;
  const mins = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return `${mins} นาที ${rem} วิ`;
}

function resolveCorrectIndex(q) {
  if (!q || typeof q !== 'object') return null;
  if (typeof q.correctIndex === 'number') return q.correctIndex;
  if (typeof q.correct === 'number') return q.correct;
  if (typeof q.answer === 'number') return q.answer;
  if (Array.isArray(q.options)) {
    if (typeof q.correct === 'string') {
      const idx = q.options.findIndex((opt) => String(opt) === q.correct);
      if (idx >= 0) return idx;
    }
    if (typeof q.correctAnswer === 'string') {
      const idx = q.options.findIndex((opt) => String(opt) === q.correctAnswer);
      if (idx >= 0) return idx;
    }
  }
  return null;
}

function formatOptionLabel(q, choice) {
  if (choice === undefined || choice === null || choice === '') return 'ไม่ได้ตอบ';
  const options = Array.isArray(q?.options) ? q.options : null;
  if (typeof choice === 'number' && options && options[choice] !== undefined) {
    const letter = String.fromCharCode(65 + choice);
    return `${letter}. ${options[choice]}`;
  }
  if (typeof choice === 'string' && options) {
    const upper = choice.trim().toUpperCase();
    const letterIdx = upper.length === 1 ? upper.charCodeAt(0) - 65 : -1;
    if (letterIdx >= 0 && options[letterIdx] !== undefined) {
      return `${upper}. ${options[letterIdx]}`;
    }
  }
  return String(choice);
}

function isChoiceCorrect(q, choice) {
  if (choice === undefined || choice === null || choice === '') return null;
  if (typeof q?.isCorrect === 'boolean') return q.isCorrect;
  const correctIdx = resolveCorrectIndex(q);
  if (correctIdx === null) return null;

  if (typeof choice === 'number') return choice === correctIdx;
  if (typeof choice === 'string' && Array.isArray(q?.options)) {
    const trimmed = choice.trim();
    const letterIdx =
      trimmed.toUpperCase().length === 1 ? trimmed.toUpperCase().charCodeAt(0) - 65 : -1;
    if (letterIdx >= 0) return letterIdx === correctIdx;
    const optionIdx = q.options.findIndex((opt) => String(opt).trim() === trimmed);
    if (optionIdx >= 0) return optionIdx === correctIdx;
  }
  return false;
}

export function AnswerPacingAndSummary({ attempt, exam = null }) {
  const [filterMode, setFilterMode] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const analysis = useMemo(() => {
    const questions =
      Array.isArray(attempt?.questions) && attempt.questions.length > 0
        ? attempt.questions
        : Array.isArray(exam?.questions)
          ? exam.questions
          : [];
    const answers = attempt?.answers && typeof attempt.answers === 'object' ? attempt.answers : {};
    const startedMs = Number(attempt?.started) || 0;
    const submittedMs = Number(attempt?.submitted) || 0;

    const explicitTimes = attempt?.answerDurationsSec || attempt?.questionDurationsSec || null;
    const rawLogs = Array.isArray(attempt?.answerLogs)
      ? attempt.answerLogs
      : Array.isArray(attempt?.answerHistory)
        ? attempt.answerHistory
        : [];

    const eventTimeByIndex = new Map();
    if (Array.isArray(attempt?.events)) {
      for (const ev of attempt.events) {
        const idxMatch =
          typeof ev?.questionIndex === 'number'
            ? ev.questionIndex
            : typeof ev?.index === 'number'
              ? ev.index
              : null;
        if (idxMatch !== null && Number(ev?.time) > 0) {
          eventTimeByIndex.set(idxMatch, Number(ev.time));
        }
      }
    }
    for (const log of rawLogs) {
      const idxMatch =
        typeof log?.questionIndex === 'number'
          ? log.questionIndex
          : typeof log?.index === 'number'
            ? log.index
            : null;
      if (idxMatch !== null && Number(log?.time || log?.timestamp || log?.at) > 0) {
        eventTimeByIndex.set(idxMatch, Number(log.time || log.timestamp || log.at));
      }
    }

    const timedEntries = [...eventTimeByIndex.entries()].sort((a, b) => a[1] - b[1]);
    const prevTimeMap = new Map();
    if (startedMs > 0 && timedEntries.length > 0) {
      prevTimeMap.set(timedEntries[0][0], startedMs);
      for (let i = 1; i < timedEntries.length; i++) {
        prevTimeMap.set(timedEntries[i][0], timedEntries[i - 1][1]);
      }
    }

    const totalCount = Math.max(
      questions.length,
      Number(attempt?.total) || 0,
      Object.keys(answers).length
    );
    const rows = [];

    for (let i = 0; i < totalCount; i++) {
      const q = questions[i] || { text: `ข้อที่ ${i + 1}`, options: [] };
      const chosen = answers[i] !== undefined ? answers[i] : answers[String(i)];
      const hasAnswered = chosen !== undefined && chosen !== null && chosen !== '';
      const correctStatus = isChoiceCorrect(q, chosen);
      const correctIdx = resolveCorrectIndex(q);

      let durationSec = null;
      if (
        explicitTimes &&
        explicitTimes[i] !== undefined &&
        Number.isFinite(Number(explicitTimes[i]))
      ) {
        durationSec = Math.max(0, Number(explicitTimes[i]));
      } else if (eventTimeByIndex.has(i) && prevTimeMap.has(i)) {
        durationSec = Math.max(0, (eventTimeByIndex.get(i) - prevTimeMap.get(i)) / 1000);
      }

      const status = !hasAnswered
        ? 'unanswered'
        : correctStatus === true
          ? 'correct'
          : correctStatus === false
            ? 'wrong'
            : 'recorded';

      rows.push({
        index: i,
        number: i + 1,
        prompt: q.text || q.prompt || q.question || `คำถามข้อที่ ${i + 1}`,
        chosenLabel: formatOptionLabel(q, chosen),
        correctLabel: correctIdx !== null ? formatOptionLabel(q, correctIdx) : null,
        hasAnswered,
        status,
        durationSec,
      });
    }

    const measured = rows.filter((r) => r.durationSec !== null);
    const answeredCount = rows.filter((r) => r.hasAnswered).length;
    const elapsedEndMs =
      submittedMs > startedMs ? submittedMs : startedMs > 0 && attempt?.submitted == null ? Date.now() : 0;
    const totalElapsedSec =
      startedMs > 0 && elapsedEndMs > startedMs ? (elapsedEndMs - startedMs) / 1000 : null;
    const avgSec =
      measured.length > 0
        ? measured.reduce((sum, r) => sum + r.durationSec, 0) / measured.length
        : totalElapsedSec !== null && answeredCount > 0
          ? totalElapsedSec / answeredCount
          : null;

    const fastestRow =
      measured.length > 0
        ? measured.reduce(
            (best, cur) => (cur.durationSec < best.durationSec ? cur : best),
            measured[0]
          )
        : null;

    const slowestRow =
      measured.length > 0
        ? measured.reduce(
            (best, cur) => (cur.durationSec > best.durationSec ? cur : best),
            measured[0]
          )
        : null;

    const wrongRows = rows.filter((r) => r.status === 'wrong');
    const unansweredRows = rows.filter((r) => r.status === 'unanswered');
    const correctRows = rows.filter((r) => r.status === 'correct');

    return {
      rows,
      avgSec,
      fastestRow,
      slowestRow,
      wrongCount: wrongRows.length,
      unansweredCount: unansweredRows.length,
      correctCount: correctRows.length,
      hasPerQuestionTiming: measured.length > 0,
      measuredCount: measured.length,
      answeredCount,
      totalElapsedSec,
      slowestRows: [...measured].sort((a, b) => b.durationSec - a.durationSec).slice(0, 5),
    };
  }, [attempt, exam]);

  const filteredRows = analysis.rows.filter((r) => {
    if (filterMode === 'wrong') return r.status === 'wrong';
    if (filterMode === 'unanswered') return r.status === 'unanswered';
    if (filterMode === 'correct') return r.status === 'correct';
    return true;
  });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const activePage = Math.min(currentPage, pageCount);
  const pageRows = filteredRows.slice((activePage - 1) * pageSize, activePage * pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterMode, attempt?.id]);

  useEffect(() => {
    if (currentPage > pageCount) setCurrentPage(pageCount);
  }, [currentPage, pageCount]);

  if (!analysis.rows.length) return null;

  return (
    <div className="ef-answer-insights">
      {/* ส่วนที่ 1: ความเร็วในการเลือกคำตอบ */}
      <section className="form-card ef-pacing-card" aria-label="ความเร็วในการเลือกคำตอบ">
        <div className="section-head">
          <div>
            <h3>
              <Gauge size={17} className="ef-inline-icon" aria-hidden="true" />
              ความเร็วในการเลือกคำตอบ
            </h3>
            <p className="muted">
              {analysis.hasPerQuestionTiming
                ? `บันทึกเวลาแยกรายข้อ ${analysis.measuredCount} ข้อ`
                : attempt?.submitted == null
                  ? 'ใช้เวลาที่ผ่านไปหารด้วยจำนวนข้อที่ตอบ เป็นค่าเฉลี่ยโดยประมาณ'
                  : 'ใช้เวลาเริ่ม–ส่งหารด้วยจำนวนข้อที่ตอบ เป็นค่าเฉลี่ยโดยประมาณ'}
            </p>
          </div>
        </div>

        <div className="ef-pacing-stats">
          <div className="ef-pacing-stat">
            <span>{analysis.hasPerQuestionTiming ? 'เวลาเฉลี่ยต่อข้อ' : 'เฉลี่ยโดยประมาณต่อข้อ'}</span>
            <strong>{formatDurationSec(analysis.avgSec)}</strong>
          </div>
          {analysis.hasPerQuestionTiming ? (
            <>
              <div className="ef-pacing-stat">
                <span>ตอบเร็วที่สุด</span>
                <strong>
                  {analysis.fastestRow
                    ? `ข้อ ${analysis.fastestRow.number} · ${formatDurationSec(analysis.fastestRow.durationSec)}`
                    : 'ยังไม่มีข้อมูล'}
                </strong>
              </div>
              <div className="ef-pacing-stat">
                <span>ใช้เวลานานที่สุด</span>
                <strong>
                  {analysis.slowestRow
                    ? `ข้อ ${analysis.slowestRow.number} · ${formatDurationSec(analysis.slowestRow.durationSec)}`
                    : 'ยังไม่มีข้อมูล'}
                </strong>
              </div>
            </>
          ) : (
            <>
              <div className="ef-pacing-stat">
                <span>{attempt?.submitted == null ? 'เวลาที่ใช้ไป' : 'เวลาทำข้อสอบรวม'}</span>
                <strong>{formatDurationSec(analysis.totalElapsedSec)}</strong>
              </div>
              <div className="ef-pacing-stat">
                <span>ตอบแล้ว</span>
                <strong>{analysis.answeredCount} / {analysis.rows.length} ข้อ</strong>
              </div>
            </>
          )}
        </div>

        <div className="ef-pacing-coverage" aria-label="จำนวนข้อที่ตอบแล้ว">
          <div className="ef-pacing-coverage-label">
            <span>{analysis.hasPerQuestionTiming ? 'เวลาที่บันทึกได้' : 'ความคืบหน้าการตอบ'}</span>
            <strong>
              {analysis.hasPerQuestionTiming
                ? `${analysis.measuredCount} / ${analysis.answeredCount} ข้อ`
                : `${analysis.answeredCount} / ${analysis.rows.length} ข้อ`}
            </strong>
          </div>
          <div
            className="ef-pacing-coverage-track"
            role="img"
            aria-label={
              analysis.hasPerQuestionTiming
                ? `บันทึกเวลาได้ ${analysis.measuredCount} จาก ${analysis.answeredCount} ข้อที่ตอบแล้ว`
                : `ตอบแล้ว ${analysis.answeredCount} จาก ${analysis.rows.length} ข้อ`
            }
          >
            <i
              style={{
                width: `${Math.min(
                  100,
                  ((analysis.hasPerQuestionTiming ? analysis.measuredCount : analysis.answeredCount) /
                    Math.max(1, analysis.hasPerQuestionTiming ? analysis.answeredCount : analysis.rows.length)) *
                    100
                )}%`,
              }}
            />
          </div>
        </div>

        {analysis.hasPerQuestionTiming && (
          <div className="ef-pacing-slowest" aria-label="ข้อที่ใช้เวลานานที่สุด">
            <div className="ef-pacing-slowest-title">ข้อที่ใช้เวลานาน</div>
            {analysis.slowestRows.map((row) => (
              <div className="ef-pacing-bar-row" key={row.index}>
                <span>ข้อ {row.number}</span>
                <div className="ef-pacing-bar-track">
                  <i
                    style={{
                      width: `${Math.max(4, (row.durationSec / Math.max(1, analysis.slowestRows[0]?.durationSec)) * 100)}%`,
                    }}
                  />
                </div>
                <strong>{formatDurationSec(row.durationSec)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ส่วนที่ 2: สรุปว่าผิดข้อไหน ตอบอะไรได้ */}
      <section className="form-card ef-wrong-summary-card" aria-label="สรุปข้อผิดและคำตอบที่ผู้สอบเลือก">
        <div className="section-head">
          <div>
            <h3>สรุปข้อผิดและคำตอบที่ผู้สอบเลือก</h3>
            <p className="muted">
              {!attempt?.submitted && 'กำลังสอบ · อัปเดตคำตอบอัตโนมัติทุก 2 วินาที · '}
              ผิด {analysis.wrongCount} ข้อ · ยังไม่ตอบ {analysis.unansweredCount} ข้อ · ถูก{' '}
              {analysis.correctCount} ข้อ
            </p>
          </div>
          <div className="ef-answer-filter-pills" role="group" aria-label="กรองรายการคำตอบ">
            <button
              type="button"
              className={`outline small ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => {
                setFilterMode('all');
                setCurrentPage(1);
              }}
            >
              ทั้งหมด ({analysis.rows.length})
            </button>
            <button
              type="button"
              className={`outline small ${filterMode === 'wrong' ? 'active' : ''}`}
              onClick={() => {
                setFilterMode('wrong');
                setCurrentPage(1);
              }}
            >
              ตอบผิด ({analysis.wrongCount})
            </button>
            <button
              type="button"
              className={`outline small ${filterMode === 'unanswered' ? 'active' : ''}`}
              onClick={() => {
                setFilterMode('unanswered');
                setCurrentPage(1);
              }}
            >
              ไม่ได้ตอบ ({analysis.unansweredCount})
            </button>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <p className="muted">ไม่มีข้อสอบในหมวดที่เลือก</p>
        ) : (
          <ul className="ef-answer-summary-list">
            {pageRows.map((row) => (
              <li key={row.index} className={`ef-answer-row is-${row.status}`}>
                <div className="ef-answer-row-head">
                  <span className="ef-q-badge">ข้อ {row.number}</span>
                  <span className={`ef-q-verdict is-${row.status}`}>
                    {row.status === 'wrong' && (
                      <>
                        <XCircle size={14} aria-hidden="true" /> ผิด
                      </>
                    )}
                    {row.status === 'unanswered' && (
                      <>
                        <HelpCircle size={14} aria-hidden="true" /> ไม่ได้ตอบ
                      </>
                    )}
                    {row.status === 'correct' && (
                      <>
                        <CheckCircle2 size={14} aria-hidden="true" /> ถูก
                      </>
                    )}
                    {row.status === 'recorded' && 'บันทึกคำตอบแล้ว'}
                  </span>
                  {row.durationSec !== null && (
                    <span className="ef-q-speed">ใช้เวลา {formatDurationSec(row.durationSec)}</span>
                  )}
                </div>

                <div className="ef-q-prompt">{row.prompt}</div>

                <div className="ef-q-choices">
                  <span>
                    ผู้สอบตอบ: <strong>{row.chosenLabel}</strong>
                  </span>
                  {row.correctLabel && row.status === 'wrong' && (
                    <span className="ef-q-correct-ans">
                      เฉลย: <strong>{row.correctLabel}</strong>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {filteredRows.length > 0 && (
          <nav className="ef-answer-pagination" aria-label="เปลี่ยนหน้ารายการคำตอบ">
            <span className="muted">
              แสดง {(activePage - 1) * pageSize + 1}–{Math.min(activePage * pageSize, filteredRows.length)} จาก {filteredRows.length} ข้อ
            </span>
            <div className="ef-answer-pagination-controls">
              <button
                type="button"
                className="outline small"
                disabled={activePage === 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              >
                ก่อนหน้า
              </button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                <button
                  type="button"
                  className={`outline small ${activePage === page ? 'active' : ''}`}
                  aria-current={activePage === page ? 'page' : undefined}
                  aria-label={`หน้า ${page}`}
                  key={page}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                className="outline small"
                disabled={activePage === pageCount}
                onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              >
                ถัดไป
              </button>
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}

export function LegacyReviewRisk({ attempt, compact = false, onReview }) {
  const s = reviewSummary(attempt);
  const label =
    s.analyzed || s.browserEvents
      ? s.priority === 'high'
        ? 'ควรตรวจเป็นลำดับแรก'
        : s.priority === 'medium'
          ? 'ควรตรวจสอบ'
          : 'ยังไม่พบสัญญาณแจ้งเตือน'
      : 'ข้อมูลยังไม่เพียงพอ';

  return (
    <section
      className={'risk-panel ' + s.priority + (compact ? ' compact' : '')}
      aria-label="สรุปการตรวจสอบ"
    >
      <div className="risk-heading">
        <strong>{s.percent === null ? '—' : s.percent + '%'}</strong>
        <span>
          คลิปที่แนะนำให้ตรวจ<small>{label}</small>
        </span>
      </div>
      <p>
        {s.flagged} / {s.analyzed} คลิปที่วิเคราะห์สำเร็จมีสัญญาณแจ้งเตือน
      </p>

      {!compact && (
        <>
          <div className="risk-facts">
            <span>
              สัญญาณความเสี่ยงสูง <b>{s.high} คลิป</b>
            </span>
            <span>
              เหตุการณ์ระหว่างสอบ <b>{s.browserEvents} ครั้ง</b>
            </span>
          </div>
          <h3>สิ่งที่ตรวจพบในคลิปแจ้งเตือน</h3>
          {s.observations.length ? (
            <ObservationChart observations={s.observations} attempt={attempt} onReview={onReview} />
          ) : (
            <p>
              {s.flagged ? 'คลิปแจ้งเตือนเดิมไม่มีรายละเอียดสิ่งที่ตรวจพบ' : 'ยังไม่มีสิ่งที่ตรวจพบจากคลิปแจ้งเตือน'}
            </p>
          )}
        </>
      )}

      {(s.processing > 0 || s.unavailable > 0) && (
        <p className="risk-incomplete">
          กำลังวิเคราะห์ {s.processing} ช่วง · ไม่มีผลวิเคราะห์ {s.unavailable} ช่วง — สรุปยังไม่ครบ
        </p>
      )}
      {attempt.deviceMode === 'mobile' && (
        <p className="risk-incomplete">โหมดมือถือไม่มีการวิเคราะห์เว็บแคม</p>
      )}
    </section>
  );
}

export function ReviewRisk({ attempt, compact = false, onReview }) {
  const summary = reviewSummary(attempt);
  if (compact) return <LegacyReviewRisk attempt={attempt} compact onReview={onReview} />;

  return (
    <>
      <LegacyReviewRisk attempt={attempt} onReview={onReview} />
      <ClipFeatureCharts attempt={attempt} />
      <section className="feature-frame-summary" aria-label="สัดส่วนเฟรมที่ตรวจพบ">
        <div className="section-head">
          <div>
            <h3>สัดส่วนเฟรมของฟีเจอร์ที่ตรวจจับ</h3>
            <p>นับจากเฟรมที่วิเคราะห์ทั้งหมดของคลิปกล้อง</p>
          </div>
        </div>
        <div className="feature-frame-grid">
          {FEATURE_GROUPS.map((feature) => {
            const stat = summary.featureFrames?.[feature.code] || { hits: 0, frames: 0 };
            const percent = stat.frames ? Math.round((stat.hits / stat.frames) * 100) : 0;
            return (
              <div className="feature-frame-card" key={feature.code}>
                <strong>{feature.label}</strong>
                <span>
                  {stat.hits} / {stat.frames} เฟรม
                </span>
                <b>{percent}%</b>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function EventVideo({ attempt, event }) {
  const matching = eventScreenClips(attempt, event.time);
  const [choice, setChoice] = useState(null);
  const [seekRequest, setSeekRequest] = useState(0);
  const playerArea = useRef(null);

  const choose = (index) => {
    setChoice(index);
    setSeekRequest((n) => n + 1);
  };

  useEffect(() => {
    setChoice(null);
  }, [attempt.id, event.time, event.type]);

  useEffect(() => {
    if (choice !== null)
      playerArea.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [choice, seekRequest]);

  const timing = matching.find((t) => t.index === choice);
  const start = timing ? Math.max(0, (event.time - timing.start) / 1e3 - 1) : 0;
  const stop = timing
    ? Math.min((timing.end - timing.start) / 1e3, (event.time - timing.start) / 1e3 + 10)
    : null;

  return (
    <div>
      <div className="event-video-buttons">
        {matching.some((t) => t.estimated) && (
          <p className="muted">
            ประมาณจากรอบบันทึกทุก 15 วินาที เวลาอาจคลาดเคลื่อนหากหยุดแชร์หรืออัปโหลดคลิปไม่สำเร็จ
          </p>
        )}
        {matching.length ? (
          matching.map((t) => (
            <button
              type="button"
              className="outline small"
              key={t.id}
              title="เล่นก่อนเหตุการณ์ 1 วินาที"
              onClick={() => choose(t.index)}
            >
              <Video size={14} />
              {t.estimated ? 'ดูช่วงที่คาดว่าเกิดเหตุ' : 'ดูช่วงเกิดเหตุ'} · หน้าจอช่วงที่ {t.index + 1} ·{' '}
              {Math.max(0, (event.time - t.start) / 1e3 - 1).toFixed(0)}–
              {Math.min((t.end - t.start) / 1e3, (event.time - t.start) / 1e3 + 10).toFixed(0)} วินาที
            </button>
          ))
        ) : (
          <>
            <p className="muted">
              {attempt.recordings?.length
                ? 'คลิปเดิมไม่มีเวลาบันทึก กรุณาเลือกช่วงหน้าจอเพื่อดูด้วยตนเอง'
                : 'ยังไม่มีคลิปหน้าจอสำหรับเหตุการณ์นี้'}
            </p>
            {!!attempt.recordings?.length && (
              <select
                aria-label="เลือกคลิปหน้าจอ"
                value={choice ?? ''}
                onChange={(e) => choose(e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">เลือกช่วงหน้าจอ</option>
                {attempt.recordings.map((_, i) => (
                  <option key={i} value={i}>
                    ช่วงที่ {i + 1}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
      </div>
      {choice !== null && (
        <div ref={playerArea} className="observation-player-area">
          <IncidentVideo
            key={`${attempt.id}-${choice}-${seekRequest}`}
            src={`/api/video/${attempt.id}/${choice}`}
            time={start}
            leadIn={0}
            stop={stop}
          />
        </div>
      )}
    </div>
  );
}

export function ExamEventsChart({ attempt }) {
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    setSelected(null);
    setHovered(null);
  }, [attempt.id]);

  const events = attempt.events || [];
  const counts = new Map();
  for (const event of events) counts.set(event.type, (counts.get(event.type) || 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const highlight = hovered || selected;
  let offset = 0;

  if (!events.length) {
    return (
      <section className="form-card">
        <h2>เหตุการณ์ระหว่างสอบ</h2>
        <p className="muted">ไม่มีเหตุการณ์ที่บันทึกไว้</p>
      </section>
    );
  }

  return (
    <section className="form-card">
      <h2>
        เหตุการณ์ระหว่างสอบ <small>({events.length} ครั้ง)</small>
      </h2>
      <div className={'observation-chart' + (selected ? ' has-selection' : '')}>
        <div className="observation-pie" role="group" aria-label="เลือกประเภทเหตุการณ์ระหว่างสอบ">
          <svg viewBox="0 0 120 120">
            {groups.map(([type, count], i) => {
              const share = (count / events.length) * 100;
              const start = offset;
              offset += share;
              return (
                <circle
                  key={type}
                  cx="60"
                  cy="60"
                  r="44"
                  fill="none"
                  stroke={observationColors[i % observationColors.length]}
                  strokeWidth={highlight === type ? 28 : 24}
                  opacity={highlight && highlight !== type ? 0.35 : 1}
                  pathLength="100"
                  strokeDasharray={`${share} ${100 - share}`}
                  strokeDashoffset={-start}
                  transform="rotate(-90 60 60)"
                  role="button"
                  tabIndex={0}
                  aria-label={`${type} ${count} ครั้ง`}
                  aria-pressed={selected === type}
                  onMouseEnter={() => setHovered(type)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(type)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setSelected(type)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(type);
                    }
                  }}
                />
              );
            })}
          </svg>
          <div>
            <strong>{events.length}</strong>
            <small>เหตุการณ์</small>
          </div>
        </div>

        {!selected ? (
          <ul className="observation-legend">
            {groups.map(([type, count], i) => (
              <li key={type}>
                <button
                  type="button"
                  aria-pressed={highlight === type}
                  onMouseEnter={() => setHovered(type)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(type)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setSelected(type)}
                >
                  <span>
                    <i style={{ background: observationColors[i % observationColors.length] }} />
                    {type}
                  </span>
                  <strong>
                    {count} ครั้ง <small>({Math.round((count / events.length) * 100)}%)</small>
                  </strong>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <section className="observation-drilldown">
            <div className="section-head">
              <h3>
                {selected} · {counts.get(selected)} ครั้ง
              </h3>
              <button
                className="outline small"
                type="button"
                onClick={() => {
                  setSelected(null);
                  setHovered(null);
                }}
              >
                ล้างตัวกรอง
              </button>
            </div>
            <div className="observation-events">
              {events
                .filter((e) => e.type === selected)
                .sort((a, b) => a.time - b.time)
                .map((event, i) => {
                  const elapsed = Math.max(0, Math.floor((event.time - attempt.started) / 1e3));
                  return (
                    <article key={i}>
                      <h4>{selected}</h4>
                      <p>
                        {new Date(event.time).toLocaleTimeString('th-TH')} · นาทีที่{' '}
                        {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')} หลังเริ่มสอบ
                      </p>
                      <EventVideo attempt={attempt} event={event} />
                    </article>
                  );
                })}
            </div>
          </section>
        )}

        <p className="muted observation-caption">
          กดประเภทเพื่อดูเวลาเกิดเหตุ สัดส่วนคิดจากจำนวนเหตุการณ์ทั้งหมด คลิปที่มีเวลาบันทึกสามารถเปิดช่วงก่อนเหตุ 1
          วินาทีและหลังเหตุ 10 วินาทีได้ ภายในคลิปนั้น
        </p>
      </div>
    </section>
  );
}

export function ResultsOverview({ attempts }) {
  const PASS_RATIO = 0.5;

  const submittedAttempts = attempts.filter((a) => a.submitted);
  let passedCount = 0;
  let failedCount = 0;

  for (const a of submittedAttempts) {
    const total = Number(a.total) || 0;
    const score = Number(a.score) || 0;
    const pct = total > 0 ? score / total : 0;
    if (pct >= PASS_RATIO) {
      passedCount += 1;
    } else {
      failedCount += 1;
    }
  }

  return (
    <section className="results-overview" aria-label="ภาพรวมผลการสอบ">
      <div className="risk-stats">
        <div>
          <span>มีผู้เข้าสอบทั้งหมด</span>
          <strong>
            {attempts.length}
            <small> คน</small>
          </strong>
        </div>
        <div>
          <span>มีผู้สอบผ่านทั้งหมด</span>
          <strong>
            {passedCount}
            <small> คน</small>
          </strong>
        </div>
        <div>
          <span>มีผู้สอบไม่ผ่านทั้งหมด</span>
          <strong>
            {failedCount}
            <small> คน</small>
          </strong>
        </div>
      </div>
      <p className="muted">
        เกณฑ์สอบผ่านคิดจากผู้ที่ส่งข้อสอบแล้วและได้คะแนนตั้งแต่ {Math.round(PASS_RATIO * 100)}% ขึ้นไป
      </p>
    </section>
  );
}
