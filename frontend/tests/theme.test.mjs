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

/** Luminans relatif WCAG 2 dari warna `#rrggbb`. */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rasio kontras WCAG 2 antara dua warna `#rrggbb`. */
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function tsxFiles() {
  return readdirSync(src, { recursive: true })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => `${src}${file}`);
}

/** Nama file .tsx di `dir` (relatif ke frontend) yang isinya cocok dengan `pattern`. */
function filesMatching(dir, pattern) {
  return tsxFiles()
    .filter((file) => `src/${file.slice(src.length).replaceAll("\\", "/")}`.startsWith(`${dir}/`))
    .filter((file) => pattern.test(readFileSync(file, "utf8")))
    .map((file) => file.slice(src.length));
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

test("cx mengenali token ukuran dan warna sendiri", () => {
  assert.equal(cx("text-ink", "text-2xs"), "text-ink text-2xs");
  assert.equal(cx("text-ink", "text-nav"), "text-ink text-nav");
  assert.equal(cx("text-xs", "text-nav"), "text-nav");
  assert.equal(cx("bg-ink", "bg-confirm"), "bg-confirm");
  assert.equal(cx("hover:bg-ink", "hover:bg-confirm-hover"), "hover:bg-confirm-hover");
});

test("warna tombol cukup kontras", () => {
  const pairs = [
    ["color-surface", "color-confirm", 4.5],
    ["color-surface", "color-confirm-hover", 4.5],
    ["color-surface", "color-danger", 4.5],
    ["color-canvas", "color-ink-muted", 4.5],
    ["color-ink-subtle", "color-surface-strong", 4.5],
    ["color-danger", "color-canvas", 3],
    ["color-confirm", "color-ink", 3],
  ];
  for (const [a, b, min] of pairs) assert.ok(contrast(token(a), token(b)) >= min, `${a} / ${b}`);
});

test("tombol netral tidak berubah merah saat disorot", () => {
  const source = readFileSync(`${src}components/ui/button.tsx`, "utf8");
  assert.doesNotMatch(source, /bg-ink text-canvas[^"]*hover:bg-accent/);
  assert.doesNotMatch(source, /disabled:opacity-50/);
});

test("merah merek tidak dipakai untuk tombol di halaman", () => {
  // Merah merek hanya untuk ajakan "Daftar" di components/Navbar.tsx.
  assert.deepEqual(filesMatching("src/app", /variant="accent"|\bbg-accent px-/), []);
  assert.deepEqual(filesMatching("src", /\bbg-ink\b[^"'`]*(?<!group-)hover:bg-accent\b/), []);
});
