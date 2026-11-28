let sessionUserId = "";
export function setSessionUserId(userId) {
  sessionUserId = userId;
}
export async function api(path, body) {
  const headers = {};
  if (sessionUserId && path !== "me") {
    headers["X-Examflow-User"] = sessionUserId;
  }
  if (body !== void 0) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch("/api/" + path, {
    headers,
    cache: "no-store",
    ...body === void 0 ? {} : { method: "POST", body: JSON.stringify(body) }
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 409 && data.detail === "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E42\u0E2B\u0E25\u0E14\u0E2B\u0E19\u0E49\u0E32\u0E43\u0E2B\u0E21\u0E48") {
      location.assign("/login");
    }
    throw Error(data.error || data.detail || "\u0E40\u0E01\u0E34\u0E14\u0E02\u0E49\u0E2D\u0E1C\u0E34\u0E14\u0E1E\u0E25\u0E32\u0E14");
  }
  return data;
}
