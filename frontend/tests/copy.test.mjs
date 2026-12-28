import assert from "node:assert/strict";
import { test } from "node:test";
import { filesMatching, read } from "./source.mjs";

/** Teks yang ditangkap `pattern` di berkas `path` dan lebih panjang dari `max` karakter. */
function longerThan(path, pattern, max) {
  const texts = [...read(path).matchAll(pattern)].map(([, text]) => text);
  assert.ok(texts.length > 0, `tidak ada teks yang cocok di ${path}`);
  return texts.filter((text) => text.length > max);
}

test("footer hanya berisi info penting", () => {
  const footer = read("components/Footer.tsx");
  assert.doesNotMatch(footer, /COD:|rekening bersama/);
  assert.equal(footer.match(/href="/g).length, 5);
});

test("jawaban bantuan dan langkah cara kerja singkat", () => {
  assert.deepEqual(longerThan("app/bantuan/page.tsx", /content:\s*"([^"]+)"/g, 110), []);
  assert.deepEqual(longerThan("app/cara-kerja/page.tsx", /detail:\s*"([^"]+)"/g, 80), []);
});

test("tidak ada janji deposit kembali 100%", () => {
  assert.deepEqual(filesMatching("src", /100%.{0,40}(alat|barang)|[Dd]eposit[^"]{0,60}100%/), []);
});
