import assert from "node:assert/strict";
import { test } from "node:test";
import { restoreSession } from "../src/lib/session.ts";

const noWait = async () => {};

/** Jawaban berurutan: angka = gagal dengan status itu, selain itu = berhasil. */
function server(...replies) {
  const calls = { count: 0 };
  const fetchMe = async () => {
    const reply = replies[Math.min(calls.count++, replies.length - 1)];
    if (typeof reply === "number") throw Object.assign(new Error("gagal"), { status: reply });
    return reply;
  };
  return { calls, fetchMe };
}

test("token ditolak server: langsung dianggap keluar", async () => {
  const { calls, fetchMe } = server(401);
  assert.deepEqual(await restoreSession(fetchMe, noWait), { kind: "unauthorized" });
  assert.equal(calls.count, 1);
});

test("server sempat mati lalu pulih: sesi kembali", async () => {
  const { calls, fetchMe } = server(0, 0, { id: 7 });
  assert.deepEqual(await restoreSession(fetchMe, noWait), { kind: "ok", user: { id: 7 } });
  assert.equal(calls.count, 3);
});

test("server terus gagal: bukan dianggap keluar", async () => {
  const { calls, fetchMe } = server(500);
  assert.deepEqual(await restoreSession(fetchMe, noWait), { kind: "unavailable" });
  assert.equal(calls.count, 3);
});
