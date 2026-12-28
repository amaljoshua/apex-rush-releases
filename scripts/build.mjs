import { mkdir, copyFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist");
const files = ["index.html", "site.css", "app.js", "logo.jpg"];
const html = await readFile(join(root, "index.html"), "utf8");
for (const file of files.slice(1)) {
  if (!html.includes(`"${file}"`)) throw new Error(`Missing asset reference: ${file}`);
}
await mkdir(output, { recursive: true });
for (const file of files) await copyFile(join(root, file), join(output, file));
console.log(`Static production bundle written to ${output}`);
