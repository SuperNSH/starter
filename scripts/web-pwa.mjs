#!/usr/bin/env node
// Turn the static site `nsh package --target web` wrote into an offline-capable PWA, in place:
//   node scripts/web-pwa.mjs <site dir>        e.g. .nsh/out/nsh-starter
//   FAST=1 node scripts/web-pwa.mjs <dir>      quicker compression levels, for PR builds
// 1. Completes NSH's manifest.webmanifest (description, orientation, the icons' purpose).
// 2. Writes sw.js, a service worker that precaches the app shell, and sw-register.js, which the
//    page loads. Every file but index.html and the manifest carries a content digest in its name,
//    so those are served cache-first and the rest network-first; a new deploy changes index.html,
//    hence the build version in sw.js, hence the worker, which drops the old caches.
// 3. Precompresses to .gz and .br siblings, for servers that serve them (nginx gzip_static and
//    brotli_static, Caddy's precompressed, most CDNs): the files this script wrote or changed,
//    whose siblings from nsh would be stale, and any text or wasm file nsh left without them.
// Zero dependencies: Node 18 or later. Re-running on the same directory is a no-op.
import { createHash } from "node:crypto";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import zlib from "node:zlib";

const gzip = promisify(zlib.gzip);
const brotli = promisify(zlib.brotliCompress);

const site = process.argv[2];
if (!site) {
  console.error("usage: node scripts/web-pwa.mjs <site dir from nsh package --target web>");
  process.exit(2);
}
const FAST = process.env.FAST === "1";
// Audio and video are cached the first time they play; everything else (the fonts the page
// fetches before the worker controls it included) is precached, so a second visit works offline.
const LAZY = /^assets\/.*\.(mp4|webm|mov|wav|mp3|ogg|oga|m4a|flac)$/i;
const COMPRESSIBLE = /\.(js|mjs|wasm|html|css|json|webmanifest|svg|txt|map|ttf|otf|bin)$/;
// Smaller files gain nothing a server's own compression would not.
const MIN_COMPRESS = 1024;
const GENERATED = new Set(["sw.js", "sw-register.js"]);

async function files(dir, prefix = "") {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) out.push(...(await files(path.join(dir, entry.name), rel + "/")));
    else if (!/\.(gz|br)$/.test(entry.name)) out.push(rel);
  }
  return out.sort();
}

async function completeManifest() {
  const file = path.join(site, "manifest.webmanifest");
  const manifest = JSON.parse(await readFile(file, "utf8"));
  manifest.description ??= `${manifest.name}, installable and offline-capable.`;
  manifest.orientation ??= "any";
  manifest.icons = (manifest.icons ?? []).map((icon) => ({ purpose: "any", ...icon }));
  if (manifest.icons.length === 0) throw new Error("manifest.webmanifest has no icons: set icon in nsh.json");
  await writeFile(file, JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}

function worker(version, cacheName, shell) {
  return `// Written by scripts/web-pwa.mjs; regenerate rather than edit.
"use strict";
const VERSION = ${JSON.stringify(version)};
const CACHE = ${JSON.stringify(cacheName)} + "-" + VERSION;
const SHELL = ${JSON.stringify(shell, null, 2)};
// Only index.html and the manifest change in place; every other file has a digest in its name.
const MUTABLE = new Set(["", "index.html", "manifest.webmanifest"]);

const scope = new URL(self.registration.scope);
const rel = (url) => url.pathname.slice(scope.pathname.length);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((p) => new Request(p, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const hit = (await cache.match(request, { ignoreSearch: true })) ||
      (request.mode === "navigate" ? await cache.match("index.html") : undefined);
    if (hit) return hit;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  // 206 (a Range answer for audio and video) cannot be cached.
  if (response.status === 200) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = rel(url);
  event.respondWith(request.mode === "navigate" || MUTABLE.has(path) ? networkFirst(request) : cacheFirst(request));
});
`;
}

const REGISTER = `// Written by scripts/web-pwa.mjs: registers the offline service worker next to the page.
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("service worker:", error));
  });
}
`;

async function injectRegistration() {
  const file = path.join(site, "index.html");
  let html = await readFile(file, "utf8");
  const tag = '<script src="./sw-register.js" defer></script>';
  if (!html.includes(tag)) {
    if (!html.includes("</head>")) throw new Error("index.html has no </head> to add the service worker to");
    html = html.replace("</head>", `${tag}\n</head>`);
    await writeFile(file, html);
  }
  return html;
}

async function precompress(all, changed) {
  let raw = 0, gz = 0, br = 0, count = 0;
  for (const rel of all) {
    const abs = path.join(site, rel);
    if (!changed.has(rel)) {
      if (!COMPRESSIBLE.test(rel)) continue;
      if (await stat(abs + ".br").catch(() => null)) continue;
    }
    const data = await readFile(abs);
    if (data.length < MIN_COMPRESS && !changed.has(rel)) continue;
    const g = await gzip(data, { level: FAST ? 6 : 9 });
    const b = await brotli(data, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: FAST ? 5 : 11,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length,
      },
    });
    await writeFile(abs + ".gz", g);
    await writeFile(abs + ".br", b);
    raw += data.length; gz += g.length; br += b.length; count += 1;
  }
  const mb = (n) => (n / 1048576).toFixed(2) + " MB";
  console.log(`precompressed ${count} files: ${mb(raw)} -> gzip ${mb(gz)}, brotli ${mb(br)}`);
}

async function main() {
  if (!(await stat(path.join(site, "index.html")).catch(() => null))) {
    throw new Error(`${site}/index.html not found: pass the directory nsh package --target web wrote`);
  }
  const manifest = await completeManifest();
  const html = await injectRegistration();
  await writeFile(path.join(site, "sw-register.js"), REGISTER);

  const all = (await files(site)).filter((f) => !GENERATED.has(f));
  const shell = ["./", ...all.filter((f) => !LAZY.test(f))];
  // index.html names every digested file, so its bytes (with the manifest's) identify the build.
  const version = createHash("sha256")
    .update(html)
    .update(await readFile(path.join(site, "manifest.webmanifest")))
    .digest("hex")
    .slice(0, 16);
  const cacheName = String(manifest.id ?? manifest.name).replace(/[^\w.-]/g, "-");
  await writeFile(path.join(site, "sw.js"), worker(version, cacheName, shell));
  console.log(`sw.js: build ${version}, ${shell.length} files precached, ${all.length - shell.length + 1} cached on use`);

  const changed = new Set(["index.html", "manifest.webmanifest", ...GENERATED]);
  await precompress([...all, ...GENERATED], changed);
}

main().catch((error) => {
  console.error(`web-pwa: ${error.message}`);
  process.exit(1);
});
