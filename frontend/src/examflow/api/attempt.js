import { api } from "./client";
export function startExam(details) {
  return api("start", details);
}
export function getAttemptStatus(attemptId) {
  return api("attempt/" + attemptId + "/status");
}
export function saveAttemptAnswers(attemptId, answers, answerDurationsSec) {
  return api("attempt/" + attemptId + "/answers", { answers, answerDurationsSec });
}
export function submitAttempt(attemptId, details) {
  return api("attempt/" + attemptId + "/submit", details);
}
export function reportAttemptEvent(attemptId, type) {
  return api("attempt/" + attemptId + "/event", { type });
}
export function reportAttemptUploadFailure(attemptId, isCamera) {
  const action = isCamera ? "camera-failure" : "record-failure";
  return api("attempt/" + attemptId + "/" + action, {});
}
