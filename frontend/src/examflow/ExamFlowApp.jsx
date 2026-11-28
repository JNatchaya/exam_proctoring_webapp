'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { examAvailability } from './exam-availability.mjs';
import { reducedExamWindow } from './window-check.mjs';
import { reviewSummary } from './review-summary.mjs';
import {
  GraduationCap,
  LayoutDashboard,
  FileText,
  ShieldCheck,
  ArrowRight,
  Clock,
  ChevronDown,
  BookOpen,
  BarChart3,
  AlertTriangle,
  X,
  LogOut,
  Pencil,
} from 'lucide-react';
import {
  createCourse,
  createExam,
  getAttemptStatus,
  getCurrentUser,
  getExamResults,
  getTeacherCourses,
  getTeacherExams,
  reportAttemptEvent,
  reportAttemptUploadFailure,
  saveAttemptAnswers,
  saveTeacherAttemptReview,
  setExamAvailability,
  setSessionUserId,
  startExam,
  submitAttempt,
} from './api';
import { APP_VIEWS, routeUrl, blankQuestion } from './constants/examConstants';
import { TeacherExamsView } from './teacher/TeacherExamsView';
import { TeacherCoursesView } from './teacher/TeacherCoursesView';
import { TeacherCreateExamView } from './teacher/TeacherCreateExamView';
import { TeacherResultsView } from './teacher/TeacherResultsView';
import { TeacherAnalyticsSummary } from './teacher/TeacherAnalyticsSummary';
import { StudentHistory } from './student/StudentHistory';
import { StudentJoinView } from './student/StudentJoinView';
import { StudentExamRoom } from './student/StudentExamRoom';
import { AccountSettingsModal } from './AccountSettingsModal';
import { BreadcrumbBar } from './BreadcrumbBar';
import { StudentDashboard } from './student/StudentDashboard';
import './examflow-theme.css';

const MAX_VISIBLE_COURSES = 5;

export default function ExamApp() {
  const timeoutHandled = useRef(false);
  const restoredResults = useRef('');
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const submitDialog = useRef(null);
  const [statusTime, setStatusTime] = useState(Date.now());
  const [attemptsByExam, setAttemptsByExam] = useState({});

  useEffect(() => {
    const timer = setInterval(() => setStatusTime(Date.now()), 1e3);
    return () => clearInterval(timer);
  }, []);

  const [role, setRole] = useState('');
  const [view, setView] = useState(() => {
    const pathView = window.location.pathname.split('/').filter(Boolean).at(-1);
    const requested =
      pathView && pathView !== 'examflow'
        ? pathView
        : new URLSearchParams(window.location.search).get('page');
    return APP_VIEWS.has(requested) ? requested : 'dashboard';
  });

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  // Teacher Exam Builder & Results State
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [minutes, setMinutes] = useState(30);
  const [qs, setQs] = useState([blankQuestion()]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState([]);
  const [detail, setDetail] = useState(null);
  const [video, setVideo] = useState('');
  const [reviewSeek, setReviewSeek] = useState(null);

  // Student Exam Room State
  const [code, setCode] = useState(
    () => new URLSearchParams(window.location.search).get('exam')?.trim().toUpperCase() || ''
  );
  const [student, setStudent] = useState('');
  const [joined, setJoined] = useState(null);
  const [consent, setConsent] = useState(false);
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [recording, setRecording] = useState(false);
  const [done, setDone] = useState(null);
  const [uploadError, setUploadError] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  // Courses State & Sidebar Topic Dropdown
  const [courseSearch, setCourseSearch] = useState('');
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [courseName, setCourseName] = useState('');
  const [courseBusy, setCourseBusy] = useState(false);
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [topicDropdownOpen, setTopicDropdownOpen] = useState(false);
  const topicMenuRef = useRef(null);
  const topicItemRef = useRef(null);
  const [topicRowHeight, setTopicRowHeight] = useState(38);

  const courseGroups = useMemo(
    () => [
      ...courses.map((c) => ({ ...c, key: c.id })),
      ...Array.from(
        new Set(
          exams
            .filter((e) => !e.courseId && e.subject && e.subject !== 'ทั่วไป')
            .map((e) => e.subject)
        )
      ).map((name2) => ({ id: null, name: name2, key: 'legacy:' + name2 })),
    ],
    [courses, exams]
  );

  const topicOptions = useMemo(
    () => [{ key: 'all', name: 'ทุกรายวิชา' }, ...courseGroups],
    [courseGroups]
  );
  const shouldScrollTopics = topicOptions.length > MAX_VISIBLE_COURSES;

  useEffect(() => {
    if (!topicDropdownOpen) return;
    const onOutside = (e) => {
      if (topicMenuRef.current && !topicMenuRef.current.contains(e.target)) {
        setTopicDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [topicDropdownOpen]);

  useEffect(() => {
    if (!topicDropdownOpen || !topicItemRef.current) return;
    const h = topicItemRef.current.getBoundingClientRect().height;
    if (h > 0) setTopicRowHeight(Math.round(h));
  }, [topicDropdownOpen, topicOptions.length]);

  const visibleCourses = courseGroups.filter((course) =>
    course.name
      .normalize('NFC')
      .toLocaleLowerCase()
      .includes(courseSearch.trim().normalize('NFC').toLocaleLowerCase())
  );

  const matchesCourse = (exam, key) =>
    key === 'all' ||
    (exam.courseId ? exam.courseId === key : 'legacy:' + (exam.subject || 'ทั่วไป') === key);

  const activeCourse = courseGroups.find((course) => course.key === courseFilter);
  const filteredExams = exams.filter(
    (e) =>
      matchesCourse(e, view === 'exams' ? courseFilter : 'all') &&
      (view === 'dashboard' || e.title.toLowerCase().includes(query.toLowerCase()))
  );

  async function addCourse() {
    setCourseBusy(true);
    setError('');
    try {
      const course = await createCourse(courseName);
      setCourses((previous) => [...previous, course]);
      setCourseId(course.id);
      setSubject(course.name);
      setCourseName('');
      setShowCourseForm(false);
      setToast('เพิ่มรายวิชาแล้ว');
    } catch (e) {
      report(e);
    } finally {
      setCourseBusy(false);
    }
  }

  // Schedule, Randomization & Filters
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [randomQuestions, setRandomQuestions] = useState(false);
  const [questionCount, setQuestionCount] = useState(10);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [resultSearch, setResultSearch] = useState('');
  const [resultStatus, setResultStatus] = useState('all');
  const [resultSignal, setResultSignal] = useState('all');
  const [resultSort, setResultSort] = useState('latest');

  // Recording & Upload Refs
  const [pendingUploads, setPendingUploads] = useState(0);
  const pendingCount = useRef(0);
  const finishingClip = useRef(0);
  const lastSwitchEventAt = useRef(0);
  const eventScreenTimer = useRef(null);
  const stream = useRef(null);
  const rec = useRef(null);
  const active = useRef(null);
  const pending = useRef(Promise.resolve());
  const failed = useRef([]);
  const answerQueue = useRef(Promise.resolve());
  const isFinishing = useRef(false);
  const cameraRecordTimer = useRef(null);
  const answersRef = useRef({});
  const cameraStream = useRef(null);
  const cameraRec = useRef(null);
  const [cameraPreviewStream, setCameraPreviewStream] = useState(null);
  const cameraPending = useRef(Promise.resolve());
  const cameraFailed = useRef([]);
  const modalUser = useMemo(() => ({ name, role }), [name, role]);

  // Account Settings State (Profile & Password)
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState('profile');
  const closeAccountModal = () => setAccountModalOpen(false);

  useEffect(() => {
    if (reviewSeek?.url !== video) return;
    const player = document.querySelector('.review-player video');
    if (player) player.currentTime = reviewSeek.time;
  }, [reviewSeek, video]);

  const serverFinished = useRef(null);
  const finishRef = useRef(async () => {});
  const questionEnteredAt = useRef(Date.now());
  const answerDurationsRef = useRef({});

  async function saveAttemptReview(status) {
    const id = detail.id;
    const review = await saveTeacherAttemptReview(id, status);
    setResults((previous) => previous.map((a) => (a.id === id ? { ...a, review } : a)));
    setDetail((previous) => (previous?.id === id ? { ...previous, review } : previous));
    setAttemptsByExam((previous) => {
      const next = { ...previous };
      for (const [exId, list] of Object.entries(next)) {
        next[exId] = (list || []).map((a) => (a.id === id ? { ...a, review } : a));
      }
      return next;
    });
  }

  function report(e) {
    setError(e.message || String(e));
  }

  async function loadAttemptsMap(examList) {
    const entries = await Promise.all(
      (examList || []).map(async (ex) => {
        try {
          const list = await getExamResults(ex.id);
          return [ex.id, Array.isArray(list) ? list : []];
        } catch {
          return [ex.id, []];
        }
      })
    );
    setAttemptsByExam(Object.fromEntries(entries));
  }

  async function refresh() {
    try {
      const [examList, courseList] = await Promise.all([getTeacherExams(), getTeacherCourses()]);
      setExams(examList);
      setCourses(courseList);
      await loadAttemptsMap(examList);
    } catch (e) {
      report(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (role !== 'teacher' || view !== 'results' || !selected || !detail || detail.submitted) return;
    let stopped = false;
    let checking = false;
    const refreshAttempt = async () => {
      if (checking) return;
      checking = true;
      try {
        const latestResults = await getExamResults(selected.id);
        if (stopped) return;
        setResults(latestResults);
        setAttemptsByExam((previous) => ({ ...previous, [selected.id]: latestResults }));
        const latest = latestResults.find((item) => item.id === detail.id);
        if (latest) setDetail((current) => (current?.id === latest.id ? { ...current, ...latest } : current));
      } catch {
        // Keep the last successful snapshot visible while the network is unavailable.
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(refreshAttempt, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [role, view, selected?.id, detail?.id, detail?.submitted]);

  useEffect(() => {
    questionEnteredAt.current = Date.now();
  }, [idx]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const pathView = window.location.pathname.split('/').filter(Boolean).at(-1);
      const requested = pathView && pathView !== 'examflow' ? pathView : params.get('page');
      if (!APP_VIEWS.has(requested)) return;
      if (active.current && !done && requested !== 'student') {
        window.history.forward();
        setToast('กรุณาส่งข้อสอบก่อนออกจากห้องสอบ');
        return;
      }
      setView(requested);
      if (params.has('course')) setCourseFilter(params.get('course'));
      if (requested === 'results' && selected?.id !== params.get('exam')) setSelected(null);
      if (requested !== 'results') {
        setSelected(null);
        restoredResults.current = '';
      }
      setDetail(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [done, selected]);

  useEffect(() => {
    getCurrentUser()
      .then((x) => {
        setSessionUserId(x.id);
        setName(x.name);
        setRole(x.role);

        const examCode = new URLSearchParams(window.location.search).get('exam');
        if (x.role === 'student') {
          if (examCode) {
            setStudent(x.name);
            setBusy(true);
            joinExam(examCode.trim().toUpperCase())
              .then((exam) => {
                setConsent(false);
                setJoined(exam);
              })
              .catch(report)
              .finally(() => setBusy(false));
          }
          const params = new URLSearchParams(window.location.search);
          const pathView = window.location.pathname.split('/').filter(Boolean).at(-1);
          const requestedView = pathView && pathView !== 'examflow' ? pathView : params.get('page');
          const studentView = ['student_dashboard', 'student', 'history'].includes(requestedView)
            ? requestedView
            : examCode
              ? 'student'
              : 'student_dashboard';
          setView(studentView);
          const url = routeUrl(studentView, { exam: params.get('exam') });
          window.history.replaceState({ view: studentView }, '', url);
        }
        if (x.role === 'teacher') refresh();
      })
      .catch(() => {
        const examCode = new URLSearchParams(window.location.search).get('exam');
        const loginUrl = examCode
          ? `/login?next=${encodeURIComponent(`/examflow?exam=${encodeURIComponent(examCode)}`)}`
          : '/login';
        location.assign(loginUrl);
      });
    return () => {
      clearTimeout(eventScreenTimer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
      cameraStream.current?.getTracks().forEach((t) => t.stop());
      setCameraPreviewStream(null);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const examId = params.get('exam');
    if (
      role !== 'teacher' ||
      view !== 'results' ||
      !examId ||
      selected ||
      restoredResults.current === examId
    )
      return;
    restoredResults.current = examId;
    setBusy(true);
    Promise.all([getExamResults(examId), getTeacherExams()])
      .then(([attempts, examList]) => {
        const exam = examList.find((item) => item.id === examId);
        if (!exam) throw Error('ไม่พบข้อสอบนี้หรือไม่มีสิทธิ์เข้าถึง');
        setResults(attempts);
        setAttemptsByExam((prev) => ({ ...prev, [examId]: attempts }));
        setExams(examList);
        setSelected(exam);
        setCourseFilter(exam.courseId || 'legacy:' + (exam.subject || 'ทั่วไป'));
      })
      .catch(report)
      .finally(() => setBusy(false));
  }, [role, view, selected]);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  function event(type) {
    if (!active.current || isFinishing.current) return;
    reportAttemptEvent(active.current.id, type).catch(report);
  }

  useEffect(() => {
    const switchEvent = (type) => {
      const now = Date.now();
      if (now - lastSwitchEventAt.current < 1200) return;
      lastSwitchEventAt.current = now;
      event(type);
      captureScreenSwitchClip();
    };
    const hide = () => {
      if (document.hidden) switchEvent('ออกจากหน้าสอบ / สลับแท็บ');
    };
    const blur = () => {
      if (!document.hidden) switchEvent('หน้าสอบเสียโฟกัส');
    };
    const leave = (e) => {
      if (
        (active.current && !isFinishing.current) ||
        pendingCount.current > 0 ||
        finishingClip.current > 0
      ) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', blur);
    window.addEventListener('beforeunload', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', blur);
      window.removeEventListener('beforeunload', leave);
    };
  }, []);

  useEffect(() => {
    if (!attempt || done) return;
    let candidate = false,
      changedAt = Date.now(),
      reported = false;
    const check = () => {
      if (document.hidden || !active.current || isFinishing.current) return;
      const reduced = reducedExamWindow({
        width: window.outerWidth,
        height: window.outerHeight,
        availableWidth: window.screen.availWidth,
        availableHeight: window.screen.availHeight,
      });
      if (reduced !== candidate) {
        candidate = reduced;
        changedAt = Date.now();
        return;
      }
      if (Date.now() - changedAt < 3e3) return;
      if (!reduced) {
        reported = false;
        return;
      }
      if (!reported) {
        reported = true;
        event('หน้าต่างสอบอาจถูกแบ่งหน้าจอ / ไม่เต็มพื้นที่จอ');
      }
    };
    const timer = setInterval(check, 1e3);
    window.addEventListener('resize', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', check);
    };
  }, [attempt?.id, done]);

  useEffect(() => {
    if (!attempt || done) return;
    const tick = () => {
      const n = Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1e3));
      setRemaining(n);
      if (n === 0 && !isFinishing.current && !timeoutHandled.current) {
        timeoutHandled.current = true;
        finishRef.current(true);
      }
    };
    tick();
    const t = setInterval(tick, 1e3);
    return () => clearInterval(t);
  }, [attempt, done]);

  async function create() {
    if (!courseId || !courseGroups.some((course) => course.key === courseId)) {
      setError('กรุณาเลือกรายวิชาก่อนสร้างข้อสอบ');
      return;
    }
    if (
      (opensAt && !Number.isFinite(new Date(opensAt).getTime())) ||
      (closesAt && !Number.isFinite(new Date(closesAt).getTime()))
    ) {
      setError('วันเวลาเปิด–ปิดสอบไม่ถูกต้อง');
      return;
    }
    if (opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)) {
      setError('เวลาปิดสอบต้องอยู่หลังเวลาเปิดสอบ');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await createExam({
        title,
        subject,
        courseId: courseId && !courseId.startsWith('legacy:') ? courseId : null,
        minutes,
        opensAt: opensAt ? new Date(opensAt).getTime() : null,
        closesAt: closesAt ? new Date(closesAt).getTime() : null,
        questions: qs,
        randomQuestions,
        questionCount: randomQuestions ? questionCount : qs.length,
        shuffleOptions,
      });
      setToast('สร้างข้อสอบแล้ว พร้อมส่งรหัสให้นักเรียน');
      await refresh();
      setCourseFilter(courseId);
      setQuery('');
      setView('exams');
      window.history.replaceState({ view: 'exams' }, '', routeUrl('exams', { course: courseId }));
      setTitle('');
      setOpensAt('');
      setClosesAt('');
      setQs([blankQuestion()]);
      setRandomQuestions(false);
      setShuffleOptions(false);
      setQuestionCount(10);
    } catch (e) {
      report(e);
    } finally {
      setBusy(false);
    }
  }

  const selectedAvailability = selected ? examAvailability(selected, statusTime) : 'open';
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [openingSettings, setOpeningSettings] = useState(false);
  const [reopenAt, setReopenAt] = useState('');
  const [recloseAt, setRecloseAt] = useState('');

  function configureOpening() {
    const local = (timestamp) => {
      const date = new Date(timestamp);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
        date.getDate()
      ).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(
        date.getMinutes()
      ).padStart(2, '0')}`;
    };
    const expired = examAvailability(selected) === 'expired';
    setReopenAt(!expired && selected.opensAt ? local(selected.opensAt) : '');
    setRecloseAt(!expired && selected.closesAt ? local(selected.closesAt) : '');
    setError('');
    setOpeningSettings(true);
  }

  async function toggleAvailability(opening = false) {
    const exam = selected;
    if (!exam || availabilityBusy) return;
    const starts = reopenAt ? new Date(reopenAt).getTime() : null;
    const ends = recloseAt ? new Date(recloseAt).getTime() : null;
    if (opening) {
      if (
        (starts !== null && !Number.isFinite(starts)) ||
        (ends !== null && !Number.isFinite(ends))
      ) {
        setError('วันเวลาเปิด–ปิดสอบไม่ถูกต้อง');
        return;
      }
      if (starts !== null && ends !== null && ends <= starts) {
        setError('เวลาปิดสอบต้องอยู่หลังเวลาเปิดสอบ');
        return;
      }
      if (ends !== null && ends <= Date.now()) {
        setError('กรุณากำหนดเวลาปิดสอบในอนาคต หรือเว้นว่างเพื่อไม่จำกัด');
        return;
      }
    }
    setAvailabilityBusy(true);
    setError('');
    try {
      const updated = await setExamAvailability(
        exam.id,
        opening
          ? { acceptingAttempts: true, opensAt: starts, closesAt: ends }
          : { acceptingAttempts: false }
      );
      setExams((previous) =>
        previous.map((item) => (item.id === exam.id ? { ...item, ...updated } : item))
      );
      setSelected((previous) =>
        previous?.id === exam.id ? { ...previous, ...updated } : previous
      );
      setOpeningSettings(false);
      setToast(
        updated.acceptingAttempts
          ? 'บันทึกการเปิดสอบแล้ว'
          : 'ปิดสอบแล้ว ระบบส่งคำตอบและเก็บคะแนนของผู้สอบทุกคนแล้ว'
      );
      if (!updated.acceptingAttempts) {
        const latest = await getExamResults(exam.id);
        setResults(latest);
        setAttemptsByExam((prev) => ({ ...prev, [exam.id]: latest }));
      }
    } catch (e) {
      report(e);
    } finally {
      setAvailabilityBusy(false);
    }
  }

  async function showResults(e) {
    setOpeningSettings(false);
    setCourseFilter(e.courseId || 'legacy:' + (e.subject || 'ทั่วไป'));
    setSelected(e);
    setView('results');
    window.history.pushState(
      { view: 'results', exam: e.id },
      '',
      routeUrl('results', { exam: e.id })
    );
    setResultSearch('');
    setResultStatus('all');
    setResultSignal('all');
    setBusy(true);
    try {
      const [attempts, examList] = await Promise.all([getExamResults(e.id), getTeacherExams()]);
      setResults(attempts);
      setAttemptsByExam((prev) => ({ ...prev, [e.id]: attempts }));
      setExams(examList);
      setSelected(examList.find((item) => item.id === e.id) || e);
    } catch (e2) {
      report(e2);
    } finally {
      setBusy(false);
    }
  }

  function queueUpload(blob, isCamera = false, attemptId, timing) {
    const id = attemptId || active.current?.id;
    if (!id) return;
    const queue = isCamera ? cameraPending : pending;
    const failedChunks = isCamera ? cameraFailed : failed;
    pendingCount.current++;
    setPendingUploads(pendingCount.current);
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2e4);
        try {
          const r = await fetch('/api/attempt/' + id + (isCamera ? '/camera' : '/record'), {
            method: 'POST',
            headers: {
              'Content-Type': blob.type || 'video/webm',
              ...(timing
                ? { 'X-Clip-Start': String(timing.start), 'X-Clip-End': String(timing.end) }
                : {}),
            },
            body: blob,
            signal: controller.signal,
          });
          if (!r.ok) throw Error('อัปโหลดวิดีโอไม่สำเร็จ');
        } catch {
          failedChunks.current.push(blob);
          setUploadError(true);
          try {
            await reportAttemptUploadFailure(id, isCamera);
          } catch {}
        } finally {
          clearTimeout(timer);
          pendingCount.current = Math.max(0, pendingCount.current - 1);
          setPendingUploads(pendingCount.current);
        }
      });
  }

  function recordSegment(s, isCamera = false) {
    if (!s.active || isFinishing.current) return;
    const mime = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) =>
      MediaRecorder.isTypeSupported(t)
    );
    const recorder = new MediaRecorder(s, {
      ...(mime ? { mimeType: mime } : {}),
      videoBitsPerSecond: 35e4,
    });
    if (isCamera) cameraRec.current = recorder;
    else rec.current = recorder;
    const attemptId = active.current?.id;
    const clipStart = Date.now();
    recorder.ondataavailable = (e) => {
      if (e.data.size)
        queueUpload(e.data, isCamera, attemptId, { start: clipStart, end: Date.now() });
    };
    recorder.onerror = () => {
      setRecording(false);
      event(isCamera ? 'เกิดข้อผิดพลาดในการบันทึกเว็บแคม' : 'เกิดข้อผิดพลาดในการบันทึกหน้าจอ');
    };
    recorder.start();
  }

  function rotateSegment(s, isCamera = false) {
    const recorder = isCamera ? cameraRec.current : rec.current;
    if (recorder?.state === 'recording') {
      recorder.onstop = () => {
        if (s.active && !isFinishing.current) recordSegment(s, isCamera);
      };
      recorder.stop();
    }
  }

  function captureScreenSwitchClip() {
    const screen = stream.current;
    if (
      !screen?.active ||
      !active.current ||
      isFinishing.current ||
      rec.current?.state === 'recording'
    )
      return;
    try {
      const mime = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = new MediaRecorder(screen, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 35e4,
      });
      rec.current = recorder;
      const attemptId = active.current.id;
      const clipStart = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size)
          queueUpload(e.data, false, attemptId, { start: clipStart, end: Date.now() });
      };
      recorder.onerror = () => event('เกิดข้อผิดพลาดในการบันทึกหน้าจอ');
      recorder.start();
      clearTimeout(eventScreenTimer.current);
      eventScreenTimer.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 8e3);
    } catch {
      setUploadError(true);
    }
  }

  async function share(start = false) {
    setError('');
    let screen = null;
    let camera = null;
    try {
      if (!navigator.mediaDevices?.getDisplayMedia)
        throw Error('เบราว์เซอร์นี้ไม่รองรับการแชร์หน้าจอ กรุณาใช้อุปกรณ์และเบราว์เซอร์ที่รองรับ');
      if (typeof MediaRecorder === 'undefined') throw Error('เบราว์เซอร์นี้ไม่รองรับการบันทึกหน้าจอ');
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error('โหมด PC ต้องใช้เบราว์เซอร์ที่รองรับกล้อง');
      screen = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor', frameRate: 5 },
        audio: false,
      });
      const surface = screen.getVideoTracks()[0].getSettings().displaySurface;
      if (surface !== 'monitor')
        throw Error('ต้องเลือก Entire screen เท่านั้น หากเบราว์เซอร์ไม่สามารถยืนยันได้ กรุณาใช้อุปกรณ์ที่รองรับ');
      camera = await navigator.mediaDevices.getUserMedia({
        video: { frameRate: 5, width: 640 },
        audio: false,
      });
      if (start) {
        const a = await startExam({
          exam: joined.id,
          name: student,
          cameraConsent: consent,
        });
        active.current = a;
        serverFinished.current = null;
        timeoutHandled.current = false;
        cameraFailed.current = [];
        failed.current = [];
        setAttempt(a);
        setAnswers(a.answers);
        answersRef.current = a.answers;
        answerDurationsRef.current = a.answerDurationsSec || {};
        questionEnteredAt.current = Date.now();
        setDone(null);
      }
      stream.current = screen;
      cameraStream.current = camera;
      setCameraPreviewStream(camera);
      isFinishing.current = false;
      setRecording(true);
      clearInterval(cameraRecordTimer.current);
      if (camera) recordSegment(camera, true);
      if (camera) cameraRecordTimer.current = setInterval(() => rotateSegment(camera, true), 18e3);

      screen.getVideoTracks()[0].onended = () => {
        clearInterval(cameraRecordTimer.current);
        clearTimeout(eventScreenTimer.current);
        setRecording(false);
        if (rec.current?.state === 'recording') rec.current.stop();
        if (camera) rotateSegment(camera, true);
        camera?.getTracks().forEach((t) => t.stop());
        setCameraPreviewStream(null);
        event('หยุดแชร์หน้าจอ — พักการตอบข้อสอบ');
      };

      if (camera) {
        camera.getVideoTracks()[0].onended = () => {
          clearInterval(cameraRecordTimer.current);
          clearTimeout(eventScreenTimer.current);
          setRecording(false);
          rotateSegment(camera, true);
          if (rec.current?.state === 'recording') rec.current.stop();
          screen.getTracks().forEach((t) => t.stop());
          setCameraPreviewStream(null);
          event('หยุดกล้องเว็บแคม — พักการตอบข้อสอบ');
        };
      }
    } catch (e) {
      screen?.getTracks().forEach((t) => t.stop());
      camera?.getTracks().forEach((t) => t.stop());
      setCameraPreviewStream(null);
      report(e);
    }
  }

  function answer(v) {
    const next = { ...answersRef.current, [idx]: v };
    const now = Date.now();
    const elapsedSec = Math.max(0, (now - questionEnteredAt.current) / 1000);
    const nextDurations = {
      ...answerDurationsRef.current,
      [idx]: (Number(answerDurationsRef.current[idx]) || 0) + elapsedSec,
    };
    answerDurationsRef.current = nextDurations;
    questionEnteredAt.current = now;
    answersRef.current = next;
    setAnswers(next);
    setSaveStatus('กำลังบันทึก…');
    answerQueue.current = answerQueue.current
      .catch(() => {})
      .then(() => saveAttemptAnswers(active.current.id, next, nextDurations))
      .then(() => setSaveStatus('บันทึกคำตอบแล้ว'))
      .catch((e) => {
        setSaveStatus('บันทึกไม่สำเร็จ กรุณากดตัวเลือกอีกครั้ง');
        report(e);
      });
  }

  async function finish(auto = false) {
    if (isFinishing.current) return;
    if (!auto) {
      setConfirmSubmit(true);
      return;
    }
    setConfirmSubmit(false);
    isFinishing.current = true;
    setBusy(true);
    setError('');
    try {
      await answerQueue.current;
      if (!serverFinished.current && Date.now() < active.current.deadline) {
        try {
          await saveAttemptAnswers(active.current.id, answersRef.current, answerDurationsRef.current);
        } catch (e) {
          const status = await getAttemptStatus(active.current.id);
          if (status.submitted == null) throw e;
          serverFinished.current = status;
        }
      }
      clearTimeout(eventScreenTimer.current);
      clearInterval(cameraRecordTimer.current);
      for (const r of [rec.current, cameraRec.current])
        if (r?.state === 'recording') {
          finishingClip.current++;
          r.onstop = () => {
            finishingClip.current = Math.max(0, finishingClip.current - 1);
          };
          r.stop();
        }
      const analysisIncomplete = cameraFailed.current.length > 0 || failed.current.length > 0;
      const result =
        serverFinished.current || (await submitAttempt(active.current.id, { analysisIncomplete }));
      setDone({ ...result, analysisIncomplete });
      active.current = null;
      stream.current?.getTracks().forEach((t) => t.stop());
      cameraStream.current?.getTracks().forEach((t) => t.stop());
      setCameraPreviewStream(null);
      setRecording(false);
    } catch (e) {
      report(e);
      isFinishing.current = false;
      setRecording(false);
      stream.current?.getTracks().forEach((t) => t.stop());
      cameraStream.current?.getTracks().forEach((t) => t.stop());
      setCameraPreviewStream(null);
    } finally {
      setBusy(false);
    }
  }

  finishRef.current = finish;

  useEffect(() => {
    if (!attempt || done) return;
    let stopped = false,
      checking = false;
    const check = async () => {
      if (checking || isFinishing.current) return;
      checking = true;
      try {
        const status = await getAttemptStatus(attempt.id);
        if (!stopped && status.submitted != null && !isFinishing.current) {
          serverFinished.current = status;
          setRecording(false);
          setRemaining(0);
          await finishRef.current(true);
        }
      } catch {
      } finally {
        checking = false;
      }
    };
    void check();
    const timer = setInterval(check, 2e3);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [attempt, done]);

  useEffect(() => {
    if (confirmSubmit && attempt && !done) submitDialog.current?.showModal();
    else submitDialog.current?.close();
  }, [confirmSubmit, attempt, done]);

  const visibleResults = results
    .filter((a) => {
      const text = (a.name + ' ' + (a.email || '')).toLowerCase();
      const summary = reviewSummary(a);
      return (
        text.includes(resultSearch.trim().toLowerCase()) &&
        (resultStatus === 'all' || (resultStatus === 'submitted' ? !!a.submitted : !a.submitted)) &&
        (resultSignal === 'all' ||
          (resultSignal === 'ai'
            ? summary.flagged > 0
            : resultSignal === 'events'
              ? summary.browserEvents > 0
              : summary.flagged === 0 && summary.browserEvents === 0))
      );
    })
    .sort((a, b) =>
      resultSort === 'score_desc'
        ? (b.score ?? -1) - (a.score ?? -1)
        : resultSort === 'score_asc'
          ? (a.score ?? Infinity) - (b.score ?? Infinity)
          : resultSort === 'events'
            ? b.events.length - a.events.length
            : resultSort === 'flags'
              ? reviewSummary(b).flagged - reviewSummary(a).flagged
              : b.started - a.started
    );

  function openCourse(key) {
    setCourseFilter(key);
    setQuery('');
    nav('exams', { course: key });
  }

  function createInCourse(key) {
    const course = courseGroups.find((c) => c.key === key);
    setCourseId(course?.key || '');
    setSubject(course?.name || '');
    nav('create', { course: key });
  }

  const nav = (v, extras = {}) => {
    if (
      (role === 'teacher' && v === 'student') ||
      (role === 'student' && !['student_dashboard', 'student', 'history'].includes(v))
    )
      return;
    if (active.current && !done && v !== 'student') {
      setToast('กรุณาส่งข้อสอบก่อนออกจากห้องสอบ');
      return;
    }
    setView(v);
    window.history.pushState({ view: v }, '', routeUrl(v, extras));
    setError('');
    setDetail(null);
    if (v !== 'results') {
      setSelected(null);
      restoredResults.current = '';
    }
  };

  const totalQ = attempt?.questions.length || 0;
  const answeredQ = Object.keys(answers).length;
  const unansweredQ = Math.max(0, totalQ - answeredQ);
  const hasUnanswered = unansweredQ > 0;

  if (!role) return <div className="auth-loading">กำลังตรวจสอบบัญชี…</div>;

  return (
    <div className="app ef-app-shell">
      <aside>
        <a className="brand" href="/">
          <span className="brand-icon">
            <GraduationCap size={25} />
          </span>
          Exam<span>Flow</span>
          <small>FOR EDUCATION</small>
        </a>

        <nav>
          {role === 'teacher' ? (
            <>
              <button
                className={view === 'dashboard' ? 'active' : ''}
                onClick={() => nav('dashboard')}
              >
                <LayoutDashboard />
                ภาพรวม
              </button>

              <div ref={topicMenuRef} className="ef-sidebar-topic-group">
                <div className="ef-sidebar-topic-row">
                  <button
                    type="button"
                    className={
                      ['courses', 'exams', 'create', 'results'].includes(view) ? 'active' : ''
                    }
                    onClick={() => nav('courses')}
                  >
                    <BookOpen />
                    รายวิชาและข้อสอบ<span>{exams.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`ef-topic-toggle ${topicDropdownOpen ? 'is-open' : ''}`}
                    aria-label="เลือกหัวข้อรายวิชา"
                    aria-expanded={topicDropdownOpen}
                    onClick={() => setTopicDropdownOpen((prev) => !prev)}
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>

                {topicDropdownOpen && (
                  <ul
                    className="ef-topic-dropdown-list"
                    role="listbox"
                    aria-label="หัวข้อรายวิชา"
                    style={{
                      maxHeight: shouldScrollTopics
                        ? topicRowHeight * MAX_VISIBLE_COURSES + 8
                        : 'none',
                    }}
                  >
                    {topicOptions.map((opt, idx) => (
                      <li
                        key={opt.key}
                        ref={idx === 0 ? topicItemRef : null}
                        role="option"
                        aria-selected={courseFilter === opt.key}
                        className={`ef-topic-dropdown-item ${courseFilter === opt.key ? 'is-active' : ''}`}
                        onClick={() => {
                          setTopicDropdownOpen(false);
                          openCourse(opt.key);
                        }}
                      >
                        <span>{opt.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                className={view === 'summary' ? 'active' : ''}
                onClick={() => nav('summary')}
              >
                <BarChart3 />
                สรุปและเช็คนักเรียน
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={view === 'student_dashboard' ? 'active' : ''}
                onClick={() => nav('student_dashboard')}
              >
                <LayoutDashboard />
                Dashboard
              </button>
              <button
                type="button"
                className={view === 'student' ? 'active' : ''}
                onClick={() => nav('student')}
              >
                <BookOpen />
                เข้าสอบ
              </button>
              <button
                type="button"
                className={view === 'history' ? 'active' : ''}
                onClick={() => nav('history')}
              >
                <Clock />
                ประวัติการสอบ
              </button>
            </>
          )}
        </nav>

        <div className="profile ef-profile-wrap">
          <button
            type="button"
            className="ef-profile-trigger"
            onClick={() => {
              setAccountModalTab('profile');
              setAccountModalOpen(true);
            }}
            aria-label="แก้ไขโปรไฟล์"
            title="แก้ไขโปรไฟล์"
          >
            <div className="avatar" aria-hidden="true">
              {name ? name.trim().charAt(0).toUpperCase() : 'E'}
            </div>
            <div className="ef-profile-meta">
              <strong>{name || 'บัญชีผู้ใช้งาน'}</strong>
              <small>
                <Pencil size={11} aria-hidden="true" />
                แก้ไขโปรไฟล์
              </small>
            </div>
          </button>
          <a
            className="ef-logout-btn"
            aria-label="ออกจากระบบ"
            title="ออกจากระบบ"
            href="/api/auth/logout"
            target="_top"
          >
            <LogOut size={17} aria-hidden="true" />
          </a>
        </div>
      </aside>

      <div className="main">
        <header>
          <BreadcrumbBar
            view={view}
            activeCourse={activeCourse}
            rightSlot={
              <div className="role-badge">
                <GraduationCap size={16} aria-hidden="true" />
                <span>{role === 'teacher' ? 'อาจารย์' : 'นักเรียน'}</span>
              </div>
            }
          />
        </header>

        <main>
          {error && (
            <div role="alert" className="error ef-alert-error">
              <AlertTriangle size={18} />
              <span>{error}</span>
              {error.includes('เข้าสู่ระบบ') && <a href="/login">เข้าสู่ระบบ</a>}
              <button aria-label="ปิด" onClick={() => setError('')}>
                <X size={16} />
              </button>
            </div>
          )}

          {['dashboard', 'exams'].includes(view) && (
            <TeacherExamsView
              view={view}
              exams={exams}
              loading={loading}
              statusTime={statusTime}
              activeCourse={activeCourse}
              courseFilter={courseFilter}
              setCourseFilter={setCourseFilter}
              courseGroups={courseGroups}
              filteredExams={filteredExams}
              query={query}
              setQuery={setQuery}
              nav={nav}
              createInCourse={createInCourse}
              showResults={showResults}
              setCourseId={setCourseId}
              setSubject={setSubject}
            />
          )}

          {view === 'courses' && (
            <TeacherCoursesView
              exams={exams}
              courseGroups={courseGroups}
              visibleCourses={visibleCourses}
              courseSearch={courseSearch}
              setCourseSearch={setCourseSearch}
              showCourseForm={showCourseForm}
              setShowCourseForm={setShowCourseForm}
              courseName={courseName}
              setCourseName={setCourseName}
              courseBusy={courseBusy}
              addCourse={addCourse}
              openCourse={openCourse}
              createInCourse={createInCourse}
              setCourseFilter={setCourseFilter}
              matchesCourse={matchesCourse}
            />
          )}

          {view === 'summary' && role === 'teacher' && (
            <TeacherAnalyticsSummary
              exams={exams}
              courseGroups={courseGroups}
              attemptsByExam={attemptsByExam}
              onOpenCourse={(key) => openCourse(key)}
              onOpenExamResults={showResults}
            />
          )}

          {view === 'student_dashboard' && role === 'student' && (
            <StudentDashboard
              studentName={name || student || 'นักเรียน'}
              onGoJoin={() => nav('student')}
              onGoHistory={() => nav('history')}
            />
          )}

          {view === 'create' && (
            <TeacherCreateExamView
              title={title}
              setTitle={setTitle}
              courseId={courseId}
              setCourseId={setCourseId}
              setSubject={setSubject}
              courseGroups={courseGroups}
              minutes={minutes}
              setMinutes={setMinutes}
              showCourseForm={showCourseForm}
              setShowCourseForm={setShowCourseForm}
              courseName={courseName}
              setCourseName={setCourseName}
              courseBusy={courseBusy}
              addCourse={addCourse}
              opensAt={opensAt}
              setOpensAt={setOpensAt}
              closesAt={closesAt}
              setClosesAt={setClosesAt}
              randomQuestions={randomQuestions}
              setRandomQuestions={setRandomQuestions}
              questionCount={questionCount}
              setQuestionCount={setQuestionCount}
              shuffleOptions={shuffleOptions}
              setShuffleOptions={setShuffleOptions}
              qs={qs}
              setQs={setQs}
              busy={busy}
              create={create}
              openCourse={openCourse}
              nav={nav}
              report={report}
            />
          )}

          {view === 'results' && selected && (
            <TeacherResultsView
              selected={selected}
              detail={detail}
              setDetail={setDetail}
              video={video}
              setVideo={setVideo}
              setReviewSeek={setReviewSeek}
              openCourse={openCourse}
              showResults={showResults}
              setToast={setToast}
              report={report}
              selectedAvailability={selectedAvailability}
              availabilityBusy={availabilityBusy}
              configureOpening={configureOpening}
              toggleAvailability={toggleAvailability}
              openingSettings={openingSettings}
              setOpeningSettings={setOpeningSettings}
              reopenAt={reopenAt}
              setReopenAt={setReopenAt}
              recloseAt={recloseAt}
              setRecloseAt={setRecloseAt}
              results={results}
              visibleResults={visibleResults}
              resultSearch={resultSearch}
              setResultSearch={setResultSearch}
              resultStatus={resultStatus}
              setResultStatus={setResultStatus}
              resultSignal={resultSignal}
              setResultSignal={setResultSignal}
              resultSort={resultSort}
              setResultSort={setResultSort}
              saveAttemptReview={saveAttemptReview}
            />
          )}

          {view === 'history' && role === 'student' && <StudentHistory />}

          {view === 'student' &&
            (attempt || done ? (
              <StudentExamRoom
                attempt={attempt}
                done={done}
                joined={joined}
                recording={recording}
                cameraStream={cameraPreviewStream}
                remaining={remaining}
                uploadError={uploadError}
                pendingUploads={pendingUploads}
                busy={busy}
                share={share}
                answers={answers}
                idx={idx}
                setIdx={setIdx}
                answer={answer}
                saveStatus={saveStatus}
                finish={finish}
                resetAfterDone={() => {
                  setAttempt(null);
                  setDone(null);
                  setJoined(null);
                  setConsent(false);
                  setCode('');
                  setIdx(0);
                }}
              />
            ) : (
              <StudentJoinView
                joined={joined}
                setJoined={setJoined}
                student={student}
                setStudent={setStudent}
                code={code}
                setCode={setCode}
                busy={busy}
                setBusy={setBusy}
                setError={setError}
                report={report}
                consent={consent}
                setConsent={setConsent}
                share={share}
              />
            ))}
        </main>
      </div>

      <AccountSettingsModal
        open={accountModalOpen}
        initialTab={accountModalTab}
        user={modalUser}
        onClose={closeAccountModal}
        onUserUpdated={(updatedUser) => {
          if (updatedUser?.name) {
            setName(updatedUser.name);
            if (role === 'student' && !joined) {
              setStudent(updatedUser.name);
            }
          }
        }}
        onNotify={(msg) => setToast(msg)}
      />

      <dialog
        ref={submitDialog}
        className={`submit-dialog ef-submit-dialog ${hasUnanswered ? 'is-incomplete' : 'is-complete'}`}
        aria-labelledby="submit-title"
        aria-describedby="submit-description"
        onCancel={() => setConfirmSubmit(false)}
      >
        <span
          className={`icon-box ef-join-icon-box ef-submit-icon-box ${hasUnanswered ? 'is-alert' : ''}`}
        >
          {hasUnanswered ? (
            <AlertTriangle size={28} aria-hidden="true" />
          ) : (
            <FileText size={28} aria-hidden="true" />
          )}
        </span>

        <h2 id="submit-title" className="ef-submit-title">
          {hasUnanswered ? `ยังตอบไม่ครบ! เหลืออีก ${unansweredQ} ข้อ` : 'ยืนยันส่งข้อสอบ?'}
        </h2>

        <p id="submit-description" className="ef-submit-desc">
          {hasUnanswered
            ? 'คุณยังมีข้อสอบที่ยังไม่ได้ตอบหรืออาจเผลอลืมกดเลือกคำตอบ หากส่งตอนนี้จะไม่สามารถแก้ไขได้อีก'
            : 'คุณตอบครบทุกข้อแล้ว หลังส่งข้อสอบแล้วคุณจะไม่สามารถเปลี่ยนคำตอบได้'}
        </p>

        <div
          className={`submit-progress ef-submit-progress ${hasUnanswered ? 'is-alert' : 'is-ok'}`}
        >
          <div className="ef-submit-progress-main">
            ตอบแล้ว{' '}
            <strong>
              {answeredQ} / {totalQ}
            </strong>{' '}
            ข้อ
          </div>
          {hasUnanswered ? (
            <span className="ef-submit-unanswered-badge">
              <AlertTriangle size={15} aria-hidden="true" />
              ยังไม่ได้ตอบ {unansweredQ} ข้อ
            </span>
          ) : (
            <span className="ef-submit-complete-badge">ตอบครบทุกข้อแล้ว</span>
          )}
        </div>

        <div className="submit-actions ef-submit-actions">
          <button
            type="button"
            className="outline ef-btn-outline ef-submit-back-btn"
            autoFocus
            onClick={() => setConfirmSubmit(false)}
          >
            กลับไปตรวจคำตอบ
          </button>
          <button
            type="button"
            className={`ef-btn-primary ef-submit-confirm-btn ${hasUnanswered ? 'is-danger' : 'primary'}`}
            disabled={busy}
            onClick={() => finish(true)}
          >
            {hasUnanswered ? 'ยังยืนยันส่งข้อสอบ' : 'ยืนยันส่งข้อสอบ'}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </dialog>

      {toast && (
        <div role="status" className="toast ef-toast">
          <ShieldCheck size={19} />
          {toast}
        </div>
      )}
    </div>
  );
}
