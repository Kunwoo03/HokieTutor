// 본인의 Render 백엔드 주소로 바꿔주세요!
export const API_BASE_URL = "http://localhost:8080";

export async function pushAssignmentsToBackend(vtEmail, assignments) {
  const res = await fetch(`${API_BASE_URL}/api/assignments/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vtEmail, assignments })
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.message || `HTTP ${res.status}`);
  }
  return body;
}