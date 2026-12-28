/** Klien kecil untuk REST API Laravel. Dipakai dari komponen client. */

export const BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api'
).replace(/\/$/, '');

/**
 * Kunci localStorage tempat token login disimpan.
 * Fitur login (fitur 1) cukup menyimpan token di sini setelah berhasil masuk.
 */
export const TOKEN_KEY = 'sewakit_token';

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 berarti server tidak bisa dihubungi. */
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Abaikan jika storage tidak tersedia.
  }
}

export function clearToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Abaikan jika storage tidak tersedia.
  }
}

/** Ambil pesan yang layak ditampilkan; validasi Laravel (422) punya pesan per kolom. */
function extractMessage(status: number, body: unknown): string {
  if (status === 401) return 'Silakan masuk terlebih dahulu.';
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi nanti.';

  const data = body as {
    message?: string;
    errors?: Record<string, string[]>;
  } | null;
  const firstFieldError = data?.errors && Object.values(data.errors)[0]?.[0];

  return firstFieldError ?? data?.message ?? 'Permintaan gagal diproses.';
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: FormData | object } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
    });
  } catch {
    throw new ApiError('Server tidak bisa dihubungi. Pastikan backend menyala.', 0);
  }

  const data: unknown =
    response.status === 204 ? null : await response.json().catch(() => undefined);

  if (!response.ok) {
    throw new ApiError(extractMessage(response.status, data), response.status);
  }

  // Halaman galat PHP bisa datang dengan status 200; itu bukan jawaban API.
  if (data === undefined) {
    throw new ApiError(extractMessage(502, null), 502);
  }

  return data as T;
}

export function toApiError(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError('Terjadi kesalahan. Coba lagi.', -1);
}