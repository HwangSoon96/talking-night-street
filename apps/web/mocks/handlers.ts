import { http, HttpResponse, type HttpHandler } from "msw";
import { handle, type MockRequest } from "./engine";
import { readMock, withoutOtherTabs, writeMock } from "./store";

const DEFAULT_BASE = "http://localhost:8000/api";

export function apiBase(): string {
  return process.env.NEXT_PUBLIC_API_BASE ?? DEFAULT_BASE;
}

async function bodyOf(request: Request): Promise<unknown> {
  if (request.method === "GET") return null;
  const text = await request.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function respond(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const basePath = new URL(apiBase()).pathname.replace(/\/$/, "");
  const path = url.pathname.startsWith(basePath)
    ? url.pathname.slice(basePath.length)
    : url.pathname;
  const mockRequest: MockRequest = {
    method: request.method === "GET" ? "GET" : "POST",
    path,
    query: url.searchParams,
    body: await bodyOf(request),
    headers: request.headers,
  };
  const response = await withoutOtherTabs(() => {
    const handled = handle(readMock(), mockRequest);
    writeMock(handled.state);
    return handled.response;
  });
  return HttpResponse.json(response.body as Record<string, unknown>, { status: response.status });
}

export const handlers: HttpHandler[] = [
  http.get(`${apiBase()}/*`, ({ request }) => respond(request)),
  http.post(`${apiBase()}/*`, ({ request }) => respond(request)),
];
