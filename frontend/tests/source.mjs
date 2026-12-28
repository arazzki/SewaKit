import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Pembantu tes yang membaca berkas sumber. */
export const src = fileURLToPath(new URL("../src/", import.meta.url));

/** Isi berkas di `src`. */
export const read = (path) => readFileSync(`${src}${path}`, "utf8");

/** Path lengkap semua berkas .tsx di `src`. */
export function tsxFiles() {
  return readdirSync(src, { recursive: true })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => `${src}${file}`);
}

/** Nama file .tsx di `dir` (relatif ke frontend) yang isinya cocok dengan `pattern`. */
export function filesMatching(dir, pattern) {
  return tsxFiles()
    .filter((file) => `src/${file.slice(src.length).replaceAll("\\", "/")}`.startsWith(`${dir}/`))
    .filter((file) => pattern.test(readFileSync(file, "utf8")))
    .map((file) => file.slice(src.length));
}
