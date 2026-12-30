import assert from "node:assert/strict";
import { test } from "node:test";
import { filesMatching, read } from "./source.mjs";

test("dialog konfirmasi terpasang di layout", () => {
  assert.match(read("app/layout.tsx"), /<ConfirmDialog \/>/);
});

test("keluar akun selalu lewat konfirmasi", () => {
  // Halaman login mengeluarkan akun yang salah peran, jadi tidak perlu bertanya.
  const files = filesMatching("src", /\blogout\b[^}=]*\} = useRentalSession/);
  assert.deepEqual(files.map((file) => file.replaceAll("\\", "/")), ["app/login/page.tsx"]);
});
