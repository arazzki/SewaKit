import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { cx } from "../src/utils/cx.ts";

const src = fileURLToPath(new URL("../src/", import.meta.url));
const css = readFileSync(`${src}app/globals.css`, "utf8");

/** Nilai `--name` di globals.css. */
function token(name) {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  assert.ok(match, `token --${name} tidak ada di globals.css`);
  return match[1].trim();
}

function tsxFiles() {
  return readdirSync(src, { recursive: true })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => `${src}${file}`);
}

test("skala teks", () => {
  assert.deepEqual(
    ["text-2xs", "text-xs", "text-sm", "text-base", "text-nav"].map(token),
    ["0.75rem", "0.8125rem", "0.9375rem", "1.0625rem", "0.875rem"],
  );
});

test("tidak ada teks di bawah 12px", () => {
  const tinyTexts = tsxFiles().flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)]
      .filter(([, px]) => Number(px) < 12)
      .map(([className]) => `${file.slice(src.length)}: ${className}`),
  );
  assert.deepEqual(tinyTexts, []);
});

test("cx menganggap text-2xs dan text-nav sebagai ukuran, bukan warna", () => {
  assert.equal(cx("text-ink", "text-2xs"), "text-ink text-2xs");
  assert.equal(cx("text-ink", "text-nav"), "text-ink text-nav");
  assert.equal(cx("text-xs", "text-nav"), "text-nav");
});
