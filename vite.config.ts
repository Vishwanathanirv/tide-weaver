import { createHash } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";

/**
 * Writes dist/sw.js with the exact list of files this build produced, so the game is fully
 * playable offline after the first visit. The cache name is a hash of that list: a new build
 * replaces the old cache on activation.
 */
function offline(): Plugin {
  return {
    name: "tide-weaver-offline",
    apply: "build",
    generateBundle(_, bundle) {
      const files = ["./", ...Object.keys(bundle).filter((f) => !f.endsWith(".map")).map((f) => "./" + f), "./favicon.svg", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
      const list = [...new Set(files)].sort();
      const version = createHash("sha256").update(list.join("\n")).digest("hex").slice(0, 12);
      const source = `const CACHE = "tide-weaver-${version}";
const FILES = ${JSON.stringify(list)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("tide-weaver-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    // Fresh page when online, so updates land; the cached game when not.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("./", copy));
          }
          return res;
        })
        .catch(() => caches.match("./", { ignoreSearch: true })),
    );
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

/**
 * A portal build is self-contained: no studio shell, no outside analytics, no canonical or share
 * links, no install files. For CrazyGames it loads the host SDK before the game.
 */
function portal(): Plugin {
  return {
    name: "tide-weaver-portal",
    apply: "build",
    transformIndexHtml(html) {
      if (process.env.VITE_PORTAL_BUILD !== "true") return html;
      let out = html
        .replace(/\s*<script src="\.\/coralctrl\.js"><\/script>/, "")
        .replace(/\s*<link rel="canonical"[^>]*>/, "")
        .replace(/\s*<meta (property="og:|name="twitter:)[^>]*>/g, "")
        .replace(/\s*<link rel="manifest"[^>]*>/, "")
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, "");
      if (process.env.VITE_PORTAL === "crazygames") out = out.replace("<title>", '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n    <title>');
      return out;
    },
    writeBundle(opts) {
      if (process.env.VITE_PORTAL_BUILD !== "true" || !opts.dir) return;
      // Copied from public/: the studio shell and the install files have no place in a portal build.
      for (const f of ["coralctrl.js", "_headers", "preview.png", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable.png"]) rmSync(join(opts.dir, f), { force: true });
    },
  };
}

export default defineConfig(({ mode }) => {
  if (mode === "crazygames") {
    process.env.VITE_PORTAL_BUILD = "true";
    process.env.VITE_PORTAL = "crazygames";
  }
  return {
    base: "./",
    build: { target: "es2022", assetsInlineLimit: 0, outDir: mode === "crazygames" ? "dist-crazygames" : "dist" },
    // Set here, not in an env file, so the build is the same on any machine.
    define: mode === "crazygames" ? { "import.meta.env.VITE_PORTAL_BUILD": JSON.stringify("true") } : {},
    plugins: mode === "crazygames" ? [portal()] : [offline(), portal()],
  };
});
