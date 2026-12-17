// 요청과 오류를 한 곳에서 처리한다 (PRD 6절). NEXT_PUBLIC_API_MODE=mock | http
import agentRespondShowAlternative from "./mocks/agent_respond_show_alternative.json";
import nightSummary from "./mocks/night_summary.json";

export const API_MODE = process.env.NEXT_PUBLIC_API_MODE ?? "mock";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000/api";

export type Envelope<T> = { epoch: number; version: number; now: string; data: T };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const mocks: Record<string, unknown> = {
  "POST /agent/respond": agentRespondShowAlternative,
  "GET /night-summary": nightSummary,
};

type Session = { spaceId?: string; deviceId?: string; token?: string };

export async function api<T>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  session: Session = {},
): Promise<Envelope<T>> {
  if (API_MODE === "mock") {
    const data = mocks[`${method} ${path.split("?")[0]}`];
    if (data === undefined) throw new ApiError(404, "NO_MOCK", `mock 없음: ${method} ${path}`);
    return { epoch: 1, version: 1, now: new Date().toISOString(), data: data as T };
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session.spaceId && { "X-Space-Id": session.spaceId }),
      ...(session.deviceId && { "X-Device-Id": session.deviceId }),
      ...(session.token && { Authorization: `Bearer ${session.token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, json?.code ?? "HTTP_ERROR", json?.message ?? res.statusText);
  return json as Envelope<T>;
}
// TODO(C): 활성 탭 5초 폴링, 낮은 epoch·version 응답 폐기
