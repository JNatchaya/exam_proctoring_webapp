import { api } from "./client";
export function getStudentHistory() {
  return api("student/history");
}
export function joinExam(code) {
  return api("join", { code });
}
