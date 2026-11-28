import { api } from "./client";
export function getCurrentUser() {
  return api("me");
}
