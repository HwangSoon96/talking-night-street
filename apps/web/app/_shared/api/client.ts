import type { Envelope, ErrorCode } from "./types";

export const API_MODE: "mock" | "http" =
  process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000/api";
const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  status: number;
  code: ErrorCode | string;

  constructor(status: number, code: ErrorCode | string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export type Credentials = { spaceId: string; deviceId: string; token: string };

const rejectedCredentials = new WeakMap<ApiError, Credentials>();

export function rejectedCredentialsOf(error: ApiError): Credentials | undefined {
  return rejectedCredentials.get(error);
}

type RequestOptions = { body?: unknown; credentials?: Credentials; signal?: AbortSignal };

type ErrorBody = { code?: unknown; message?: unknown; detail?: unknown };

function buildHeaders(credentials: Credentials | undefined, hasBody: boolean): Headers {
  const headers = new Headers({ Accept: "application/json" });
  if (hasBody) headers.set("Content-Type", "application/json");
  if (!credentials) return headers;
  if (credentials.spaceId) headers.set("X-Space-Id", credentials.spaceId);
  if (credentials.deviceId) headers.set("X-Device-Id", credentials.deviceId);
  if (credentials.token) headers.set("Authorization", `Bearer ${credentials.token}`);
  return headers;
}

function readText(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

async function toApiError(response: Response): Promise<ApiError> {
  const parsed: unknown = await response.json().catch(() => null);
  const body = (typeof parsed === "object" && parsed !== null ? parsed : {}) as ErrorBody;
  const detail = (
    typeof body.detail === "object" && body.detail !== null ? body.detail : {}
  ) as ErrorBody;
  const code =
    response.status === 401
      ? "UNAUTHORIZED"
      : (readText(body.code) ?? readText(detail.code) ?? "HTTP_ERROR");
  const message =
    readText(body.message) ??
    readText(detail.message) ??
    readText(body.detail) ??
    (response.statusText || `요청이 실패했어요 (${response.status})`);
  return new ApiError(response.status, code, message);
}

function withTimeout(signal: AbortSignal | undefined): { signal: AbortSignal; release(): void } {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, TIMEOUT_MS);
  signal?.addEventListener("abort", abort);
  if (signal?.aborted) abort();
  return {
    signal: controller.signal,
    release() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    },
  };
}

async function readEnvelope<T>(response: Response): Promise<Envelope<T>> {
  try {
    return (await response.json()) as Envelope<T>;
  } catch {
    throw new ApiError(0, "NETWORK", "인터넷 연결을 확인해 주세요");
  }
}

export async function request<T>(
  method: "GET" | "POST",
  path: string,
  options: RequestOptions = {},
): Promise<Envelope<T>> {
  const hasBody = options.body !== undefined;
  const guard = withTimeout(options.signal);
  try {
    const init: RequestInit = {
      method,
      headers: buildHeaders(options.credentials, hasBody),
      signal: guard.signal,
    };
    if (hasBody) init.body = JSON.stringify(options.body);
    const response = await fetch(`${API_BASE}${path}`, init).catch(() => {
      throw new ApiError(0, "NETWORK", "인터넷 연결을 확인해 주세요");
    });
    if (!response.ok) {
      const error = await toApiError(response);
      if (options.credentials) rejectedCredentials.set(error, options.credentials);
      throw error;
    }
    return await readEnvelope<T>(response);
  } finally {
    guard.release();
  }
}
