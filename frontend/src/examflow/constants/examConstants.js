export const APP_VIEWS = new Set([
  'dashboard',
  'courses',
  'exams',
  'create',
  'results',
  'summary',
  'student',
  'history',
]);

export function routeUrl(view, extras = {}) {
  const url = new URL(window.location.href);
  url.pathname = `/examflow/${view}`;
  url.searchParams.delete('page');
  if (view !== 'student' && extras.exam === undefined) url.searchParams.delete('exam');
  if (!['exams', 'create'].includes(view) && extras.course === undefined) {
    url.searchParams.delete('course');
  }
  for (const [key, value] of Object.entries(extras)) {
    if (value === null || value === undefined || value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  return url;
}

export const scheduleText = (exam) =>
  `เปิด: ${exam.opensAt ? new Date(exam.opensAt).toLocaleString('th-TH') : 'ไม่จำกัด'} · ปิด: ${
    exam.closesAt ? new Date(exam.closesAt).toLocaleString('th-TH') : 'ไม่จำกัด'
  }`;

export const blankQuestion = () => ({
  text: '',
  options: ['', '', '', ''],
  correct: 0,
});

export const observationLabels = {
  multiple_people: 'พบหลายคน',
  no_face: 'ไม่พบใบหน้า',
  prolonged_head_turn: 'หันหน้าออกด้านข้างต่อเนื่อง',
  head_turned_strong: 'หันหน้าออกด้านข้างมาก',
  head_turned: 'หันหน้าออกด้านข้าง',
  head_tilted: 'ก้มหรือเงยหน้าจากค่าฐาน',
  gaze_away: 'สายตาเบนจากค่าฐาน',
  hand_near_mouth: 'มือใกล้ปาก',
  hand_near_face: 'มือใกล้ใบหน้า',
  object_phone: 'พบโทรศัพท์',
  object_book: 'พบหนังสือ',
  object_laptop: 'พบแล็ปท็อป',
  object_tv: 'พบจอทีวี',
  object_remote: 'พบรีโมต',
};

export const observationColors = [
  '#7c63d5',
  '#e99a55',
  '#579fb3',
  '#cf7197',
  '#83a56b',
  '#b79a53',
  '#6681c6',
];

export const reviewStatusLabels = {
  pending: 'รอตรวจ',
  normal: 'ปกติ',
  misconduct: 'พบการทุจริต',
  reviewed: 'ตรวจแล้ว (สถานะเดิม)',
  needs_followup: 'ต้องติดตาม (สถานะเดิม)',
};
