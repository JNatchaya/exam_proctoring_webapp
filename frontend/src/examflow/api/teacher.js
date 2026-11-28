import { api } from "./client";
export function getTeacherCourses() {
  return api("courses");
}
export function createCourse(name) {
  return api("courses", { name });
}
export function getTeacherExams() {
  return api("exams");
}
export function createExam(exam) {
  return api("exams", exam);
}
export function setExamAvailability(examId, availability) {
  return api("exams/" + examId + "/availability", availability);
}
export function getExamResults(examId) {
  return api("results/" + examId);
}
export function saveTeacherAttemptReview(attemptId, status) {
  return api("review/" + attemptId, { status });
}
