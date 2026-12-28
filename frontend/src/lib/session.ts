export type RestoreResult<T> =
  | { kind: "ok"; user: T }
  /** Token ditolak server, jadi pengguna memang harus masuk ulang. */
  | { kind: "unauthorized" }
  /** Server mati atau galat. Tokennya mungkin masih sah, jadi jangan dihapus. */
  | { kind: "unavailable" };

/** Pulihkan sesi dari token. Dicoba lagi saat server gagal, kecuali tokennya ditolak. */
export async function restoreSession<T>(
  fetchMe: () => Promise<T>,
  wait: () => Promise<void>,
  attempts = 3,
): Promise<RestoreResult<T>> {
  for (let attempt = 1; ; attempt++) {
    try {
      return { kind: "ok", user: await fetchMe() };
    } catch (error) {
      if ((error as { status?: number }).status === 401) return { kind: "unauthorized" };
      if (attempt >= attempts) return { kind: "unavailable" };
      await wait();
    }
  }
}
