/* Offline-First Service Worker for Data Engineering Hub PWA */
const CACHE_NAME = "de-hub-pwa-v3";

const CORE_ASSETS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/styles.css",
  "assets/pyodide-worker.js",
  "assets/study-hub.js",
  "assets/workbench-pro.js",
  "assets/labs-and-tracks.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "data/meta.json",
  "data/daily_schedule.json",
  "data/chunk_p1_coding.json",
  "data/chunk_p1_concept.json",
  "data/chunk_p2_coding.json",
  "data/chunk_p2_concept.json",
  "data/chunk_p3_coding.json",
  "data/chunk_p3_concept.json",
  "data/chunk_p4_coding.json",
  "data/chunk_p4_concept.json",
  "data/chunk_p5_coding.json",
  "data/chunk_p5_concept.json"
];

const OFFLINE_PACK_ASSETS = [
  "vendor/pyodide/pyodide.js",
  "vendor/pyodide/pyodide.asm.js",
  "vendor/pyodide/pyodide.asm.wasm",
  "vendor/pyodide/python_stdlib.zip",
  "vendor/pyodide/pyodide-lock.json",
  "vendor/pyodide/sqlite3-1.0.0-cp313-cp313-pyodide_2025_0_wasm32.whl",
  "vendor/tailwindcss-3.4.17.js",
  "vendor/chart-4.4.1.umd.min.js",
  "vendor/lucide-0.460.0.min.js",
  "vendor/confetti-1.9.3.min.js",
  "vendor/fonts/fonts.css",
  "vendor/fonts/inter-var-latin.woff2",
  "vendor/fonts/jetbrains-mono-var-latin.woff2",
  "vendor/fontawesome/css/all.min.css",
  "vendor/fontawesome/webfonts/fa-brands-400.woff2",
  "vendor/fontawesome/webfonts/fa-regular-400.woff2",
  "vendor/fontawesome/webfonts/fa-solid-900.woff2",
  "vendor/fontawesome/webfonts/fa-v4compatibility.woff2",
  "readings/phase1_python_ingestion_site.html",
  "readings/phase_2_sql_dimensional_modeling_guide.html",
  "readings/phase_3_docker_compose_minio_data_lake_duckdb.html",
  "readings/phase_4_cloud_warehouse_bigquery_dbt_core_showcase.html",
  "readings/phase_5_airflow_ci_cd_hub.html",
  "readings/production_style_python_ingestion_pipeline_zero_to_production.html",
  "readings/relational_databases_advanced_sql_dimensional_modeling.html",
  "readings/storage_engines_data_lakes_docker_file_formats_zero_to_production.html",
  "readings/cloud_data_warehouses_dbt_explained_zero_to_production.html",
  "readings/apache_airflow_terraform_iac_ci_cd_explained_zero_to_production.html",
  "readings/apache_spark_pyspark_real_time_streaming_kafka_structured_streaming.html"
];

function scopeUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

function resolveVendorAsset(reqUrl) {
  const host = reqUrl.hostname;
  const path = reqUrl.pathname;

  if (host === "cdn.tailwindcss.com") {
    return { path: "vendor/tailwindcss-3.4.17.js", mime: "application/javascript; charset=utf-8" };
  }
  if (host === "cdn.jsdelivr.net" && /\/chart\.js/.test(path)) {
    return { path: "vendor/chart-4.4.1.umd.min.js", mime: "application/javascript; charset=utf-8" };
  }
  if (host === "cdn.jsdelivr.net" && /\/canvas-confetti/.test(path)) {
    return { path: "vendor/confetti-1.9.3.min.js", mime: "application/javascript; charset=utf-8" };
  }
  if (host === "unpkg.com" && /\/lucide/.test(path)) {
    return { path: "vendor/lucide-0.460.0.min.js", mime: "application/javascript; charset=utf-8" };
  }
  if (host === "cdnjs.cloudflare.com" && /\/all\.min\.css$/.test(path)) {
    return { path: "vendor/fontawesome/css/all.min.css", mime: "text/css; charset=utf-8" };
  }
  if (host === "cdnjs.cloudflare.com") {
    const wfMatch = path.match(/\/font-awesome\/[^/]+\/webfonts\/([^/?#]+)$/);
    if (wfMatch) {
      const fn = wfMatch[1];
      if (fn.endsWith(".woff2")) {
        return { path: `vendor/fontawesome/webfonts/${fn}`, mime: "font/woff2" };
      }
      if (fn.endsWith(".ttf")) {
        return { path: `vendor/fontawesome/webfonts/${fn}`, mime: "font/ttf" };
      }
    }
  }
  if (host === "fonts.googleapis.com") {
    return { path: "vendor/fonts/fonts.css", mime: "text/css; charset=utf-8" };
  }
  if (host === "fonts.gstatic.com" && path.endsWith("/inter-var-latin.woff2")) {
    return { path: "vendor/fonts/inter-var-latin.woff2", mime: "font/woff2" };
  }
  if (host === "fonts.gstatic.com" && path.endsWith("/jetbrains-mono-var-latin.woff2")) {
    return { path: "vendor/fonts/jetbrains-mono-var-latin.woff2", mime: "font/woff2" };
  }
  return null;
}

function guessMimeForPath(pathname, fallbackType) {
  if (pathname.endsWith(".wasm")) return "application/wasm";
  if (pathname.endsWith(".woff2")) return "font/woff2";
  if (pathname.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
  if (pathname.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (pathname.endsWith(".css")) return "text/css; charset=utf-8";
  if (pathname.endsWith(".json")) return "application/json; charset=utf-8";
  if (pathname.endsWith(".html") || pathname.endsWith("/")) return "text/html; charset=utf-8";
  return fallbackType || "application/octet-stream";
}

async function buildCorsVendorResponse(cache, relPath, mime) {
  const localUrl = scopeUrl(relPath);
  let res = await cache.match(localUrl);
  if (!res || !res.ok) {
    try {
      const netRes = await fetch(localUrl, { cache: "no-cache" });
      if (netRes && netRes.ok) {
        await cache.put(localUrl, netRes.clone());
        res = netRes;
      }
    } catch (_) {}
  }
  if (!res || !res.ok) {
    return new Response("Offline vendor asset not cached yet.", {
      status: 504,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
  const buf = await res.arrayBuffer();
  return new Response(buf, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=31536000"
    }
  });
}

async function normalizeSameOriginResponse(res, pathname) {
  const ct = res.headers.get("Content-Type") || "";
  if (pathname.endsWith(".wasm") && !ct.includes("application/wasm")) {
    const headers = new Headers(res.headers);
    headers.set("Content-Type", "application/wasm");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
  if (pathname.endsWith(".woff2") && !ct.includes("font/woff2")) {
    const headers = new Headers(res.headers);
    headers.set("Content-Type", "font/woff2");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
  return res;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = CORE_ASSETS.map(scopeUrl);
    await Promise.all(urls.map(async (u) => {
      const req = new Request(u, { cache: "reload" });
      const res = await fetch(req);
      if (!res.ok) throw new Error(`Failed precache ${u}: HTTP ${res.status}`);
      await cache.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Intercept external CDN calls from the 11 untouched reading guides
  if (url.origin !== self.location.origin) {
    const mapped = resolveVendorAsset(url);
    if (!mapped) return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return buildCorsVendorResponse(cache, mapped.path, mapped.mime);
    })());
    return;
  }

  // Same-origin cache-first strategy
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const isNav = req.mode === "navigate";
    const scopePath = new URL(self.registration.scope).pathname;

    // Normalize root URL ("./") vs "index.html"
    let lookupUrl = url.href.split("#")[0];
    if (url.pathname === scopePath || url.pathname === scopePath.replace(/\/$/, "")) {
      lookupUrl = scopeUrl("./");
    }

    let cached = await cache.match(lookupUrl, { ignoreSearch: isNav || lookupUrl === scopeUrl("./") });
    if (!cached && lookupUrl === scopeUrl("./")) {
      cached = await cache.match(scopeUrl("index.html"), { ignoreSearch: true });
    }
    if (cached) {
      return normalizeSameOriginResponse(cached, url.pathname);
    }

    try {
      const netRes = await fetch(req);
      if (netRes && netRes.ok) {
        await cache.put(lookupUrl, netRes.clone());
      }
      return normalizeSameOriginResponse(netRes, url.pathname);
    } catch (_) {
      if (isNav) {
        if (url.pathname.includes("/readings/") && url.pathname.endsWith(".html")) {
          const readingHit = await cache.match(url.origin + url.pathname, { ignoreSearch: true });
          if (readingHit) return readingHit;
        }
        const fallback = (await cache.match(scopeUrl("./"))) || (await cache.match(scopeUrl("index.html")));
        if (fallback) return fallback;
      }
      return new Response("Offline — asset not cached yet. Connect once to sync offline pack.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});

async function getOfflineStatus(cache) {
  const all = CORE_ASSETS.concat(OFFLINE_PACK_ASSETS);
  let cachedCount = 0;
  for (const rel of all) {
    const hit = await cache.match(scopeUrl(rel));
    if (hit && hit.ok) cachedCount++;
  }
  return {
    cached: cachedCount,
    total: all.length,
    ready: cachedCount === all.length
  };
}

async function broadcastToClients(msg) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
  for (const client of clients) {
    client.postMessage(msg);
  }
}

let cachingPackPromise = null;

async function cacheOfflinePack() {
  if (cachingPackPromise) return cachingPackPromise;
  cachingPackPromise = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const all = CORE_ASSETS.concat(OFFLINE_PACK_ASSETS);
    const missing = [];
    let cachedCount = 0;

    for (const rel of all) {
      const u = scopeUrl(rel);
      const hit = await cache.match(u);
      if (hit && hit.ok) {
        cachedCount++;
      } else {
        missing.push(rel);
      }
    }

    await broadcastToClients({
      type: "OFFLINE_PROGRESS",
      cached: cachedCount,
      total: all.length,
      ready: cachedCount === all.length,
      failed: 0
    });

    if (missing.length === 0) {
      return { cached: cachedCount, total: all.length, ready: true, failed: 0 };
    }

    let idx = 0;
    let failed = 0;
    const concurrency = 3;

    async function worker() {
      while (idx < missing.length) {
        const curIdx = idx++;
        const rel = missing[curIdx];
        const u = scopeUrl(rel);
        try {
          const res = await fetch(u, { cache: "no-cache" });
          if (res && res.ok) {
            await cache.put(u, res);
            cachedCount++;
          } else {
            failed++;
          }
        } catch (_) {
          failed++;
        }
        await broadcastToClients({
          type: "OFFLINE_PROGRESS",
          cached: cachedCount,
          total: all.length,
          ready: cachedCount === all.length,
          failed
        });
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    const status = await getOfflineStatus(cache);
    await broadcastToClients({
      type: "OFFLINE_PROGRESS",
      cached: status.cached,
      total: status.total,
      ready: status.ready,
      failed
    });
    return { ...status, failed };
  })();

  try {
    return await cachingPackPromise;
  } finally {
    cachingPackPromise = null;
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "GET_OFFLINE_STATUS") {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      const status = await getOfflineStatus(cache);
      await broadcastToClients({
        type: "OFFLINE_PROGRESS",
        cached: status.cached,
        total: status.total,
        ready: status.ready,
        failed: 0
      });
    })());
  } else if (data.type === "CACHE_OFFLINE_PACK") {
    event.waitUntil(cacheOfflinePack());
  } else if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
