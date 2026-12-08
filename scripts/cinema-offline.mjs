import { createHash } from "node:crypto";
import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const route = "/blog/istoriya-kino/";

export async function writeCinemaOffline(output) {
  const manifestPath = path.join(output, ".vite/manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const resources = new Set([
    route,
    "/blog-index.json",
    "/brand/landing-logo.svg",
    "/brand/tyter-logo.svg",
    "/brand/fonts/manrope-cyrillic-wght-normal.woff2",
    "/brand/fonts/manrope-latin-wght-normal.woff2",
  ]);
  const visited = new Set();
  function addChunk(key) {
    if (visited.has(key)) return;
    const chunk = manifest[key];
    if (!chunk) throw new Error(`Missing cinema bundle: ${key}`);
    visited.add(key);
    for (const file of [
      chunk.file,
      ...(chunk.css ?? []),
      ...(chunk.assets ?? []),
    ]) {
      resources.add("/" + file);
    }
    for (const dependency of chunk.imports ?? []) addChunk(dependency);
  }
  for (const key of [
    "index.html",
    "src/BlogPage.jsx",
    "src/CinemaTimeline.jsx",
  ])
    addChunk(key);

  for (const name of await readdir(path.join(output, "brand/cinema-history"))) {
    if (/\.(?:webp|gif|mp4)$/.test(name))
      resources.add("/brand/cinema-history/" + name);
  }
  const template = await readFile(
    new URL("./cinema-worker.js", import.meta.url),
    "utf8",
  );
  const range = await readFile(
    new URL("./worker-video-range.js", import.meta.url),
    "utf8",
  );
  const version = createHash("sha256").update(template).update(range);
  for (const resource of resources) {
    const file = resource === route ? route + "index.html" : resource;
    version.update(file);
    version.update(await readFile(path.join(output, file.slice(1))));
  }
  await writeFile(
    path.join(output, route.slice(1), "cinema-sw.js"),
    `const CACHE = "tyter-cinema-${version.digest("hex").slice(0, 16)}";\nconst RESOURCES = ${JSON.stringify([...resources])};\n${range}\n${template}`,
  );
  await unlink(manifestPath);
}
