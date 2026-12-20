/**
 * HTTP client của khu client (du khách + đối tác).
 * Tách khỏi services/httpClient của admin: token riêng, và tự làm mới access token một lần khi gặp 401.
 */
import { API_URL, REQUEST_TIMEOUT_MS } from '@/shared/config';

export class ClientApiError extends Error {
  readonly status: number;
  /** Lỗi theo từng trường khi dữ liệu gửi lên không hợp lệ (400) */
  readonly fieldErrors: Record<string, string>;
  /** Thời gian máy chủ yêu cầu chờ (ms) theo header Retry-After, null nếu không có hoặc không đọc được */
  readonly retryAfterMs: number | null;

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string> = {},
    retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'ClientApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Retry-After: số giây hoặc một mốc thời gian HTTP. Trình duyệt chỉ đọc được nếu backend expose header này. */
function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value.trim());
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(0, at - Date.now()) : null;
}

/** Phiên đăng nhập do ClientAuthProvider đăng ký vào */
export interface SessionBinding {
  getAccessToken: () => string | null;
  getSessionVersion: () => number;
  /** Lấy access token mới bằng refresh token; trả false nếu phiên đã hết */
  refresh: () => Promise<boolean>;
  onExpired: () => void;
}

let session: SessionBinding | null = null;

export function bindSession(binding: SessionBinding | null): void {
  session = binding;
}

/** Access token hiện tại (cho luồng realtime — fetch thủ công, không qua clientRequest) */
export function currentAccessToken(): string | null {
  return session?.getAccessToken() ?? null;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: Method;
  body?: unknown;
  /** false: không gửi token (đăng nhập, đăng ký, làm mới token) */
  auth?: boolean;
  /** Ghi đè thời gian chờ (ms), ví dụ khi tải ảnh lên */
  timeoutMs?: number;
}

const NETWORK_ERROR = 'Không kết nối được máy chủ, vui lòng kiểm tra mạng và thử lại';
const TIMEOUT_ERROR = 'Máy chủ phản hồi quá lâu, vui lòng thử lại';
const FALLBACK_ERROR = 'Không thể xử lý yêu cầu, vui lòng thử lại';

function parseError(
  status: number,
  payload: unknown,
  retryAfterMs: number | null = null,
): ClientApiError {
  if (typeof payload === 'object' && payload !== null) {
    const { message, errors } = payload as { message?: unknown; errors?: unknown };
    const fieldErrors =
      typeof errors === 'object' && errors !== null ? (errors as Record<string, string>) : {};
    if (typeof message === 'string' && message.trim()) {
      return new ClientApiError(message, status, fieldErrors, retryAfterMs);
    }
  }
  return new ClientApiError(FALLBACK_ERROR, status, {}, retryAfterMs);
}

async function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const { method = 'GET', body, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': 'vi' };
  // FormData: để trình duyệt tự đặt multipart boundary
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === 'AbortError';
    throw new ClientApiError(aborted ? TIMEOUT_ERROR : NETWORK_ERROR, 0);
  } finally {
    window.clearTimeout(timer);
  }
}

export async function clientRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const binding = options.auth === false ? null : session;
  const version = binding?.getSessionVersion();
  const sentToken = binding?.getAccessToken() ?? null;
  let response = await send(path, options, sentToken);

  if (response.status === 401 && sentToken && binding && binding === session
      && binding.getSessionVersion() === version) {
    const currentToken = binding.getAccessToken();
    if (currentToken === sentToken) await binding.refresh();
    const retryToken = binding.getAccessToken();
    if (binding === session && binding.getSessionVersion() === version
        && retryToken && retryToken !== sentToken) {
      response = await send(path, options, retryToken);
    }
    if (response.status === 401 && binding === session
        && binding.getSessionVersion() === version
        && binding.getAccessToken() === retryToken && retryToken) {
      binding.onExpired();
    }
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : undefined;
  } catch {
    payload = text;
  }
  if (!response.ok) {
    throw parseError(response.status, payload, parseRetryAfter(response.headers.get('Retry-After')));
  }
  return payload as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : FALLBACK_ERROR;
}
