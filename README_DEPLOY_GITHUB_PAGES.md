# Host Data Engineering Hub as a 100% Offline Mobile App (PWA) on GitHub Pages

Your `github_pages_deploy/` folder is now a **fast, 100% offline-capable Progressive Web App (PWA)** for both **Android** and **iPhone** — running at **$0** on GitHub Pages with **zero internet required** once cached.

### What Was Built for Speed, Offline Use & Deep Learning
- **⚡ Instant Startup:** Pre-compiled minified CSS (`assets/styles.css`) + **lazy per-phase JSON chunks** (`data/`), so **📅 Daily** opens instantly.
- **🐍 Dedicated Web Worker WASM + Live SQL Workbench:** **Python 3.13 + SQLite 3.39.0 (Pyodide v0.29.0)** runs locally in `assets/pyodide-worker.js` with **📊 Inspect Live Tables**, **🧪 Test Scratch Query**, **🌲 Visual `EXPLAIN QUERY PLAN`**, and **Line-by-Line Output Diff** across all 77 SQL problems.
- **🧠 Study Hub, Visual Labs & 6 Learning Techniques:**
  - **SM-2 Spaced Repetition (`🧠 Weak Spots` + Anki `.csv` Export):** Unlimited retries stay active while missed/guessed/peeked items schedule via SM-2 (`1d → 3d → 7d → 14d → 30d`), plus **⚡ Priority Corrections** and **⬇️ Export to Anki (.csv)**.
  - **Mastery Analytics & 365-Day Heatmap (`📊 Dashboard`):** Overall progress `/600`, Daily & Study streaks, **❄️ Streak Freezes**, 365-day activity heatmap, Phase/Difficulty bars, and **Weakest Topics** jump links.
  - **🗺️ Study Tracks & ⏱️ Timed Mock Exams:** 5 curated playlists (including *DE SQL 50* & *7-Day Cram*) and 20/45-min timed mock interviews with locked hints and Readiness Scorecard.
  - **🎛️ Interactive Visual Labs & 🚨 3 AM Incidents / Architecture Builder:** Window Frame `ROWS` vs `RANGE` Explorer, JOIN Fan-Out Revenue Simulator, SCD Type 2 Time-Travel Slider, 6 multi-step PagerDuty incidents, and 3 System Design builders.
  - **5 Coding Modes + Mobile Helper + Direct Reading Links:** **💻 From Scratch**, **🩹 Fill Blanks**, **🧩 Reorder Lines (Parsons)**, **🔍 Predict Output**, **🐛 Fix the Bug**, **🌐 All Phases** global search, **📖 Read Related Guide** pills, **☀️/🌙 Theme Toggle**, and **💾 JSON / `DEHUB1:` Backup**.
- **📶 True Offline Mode (`sw.js` + `manifest.webmanifest`):** Caches all **53 offline assets** (App Shell + Workers + 600 Problems + 365-Day Schedule + Pyodide WASM + all **11 untouched HTML Reading Guides** and local libraries/fonts in `vendor/`). Wait for **`✅ Offline Ready`** next to Today's badge, and it works even in **Airplane Mode**.

---

## Folder Structure Inside `github_pages_deploy/`

Everything inside `github_pages_deploy/` belongs in the **root** of your GitHub repository:
- `index.html` — Lightweight app shell (~144 KB)
- `manifest.webmanifest` — PWA metadata so Android & iPhone install it full-screen
- `sw.js` — Offline Service Worker + CORS-safe proxy for the 11 reading guides
- `.nojekyll` — Tells GitHub Pages to serve files directly without Jekyll
- `assets/` — Minified `styles.css`, `pyodide-worker.js`, `study-hub.js`, `workbench-pro.js`, and `labs-and-tracks.js`
- `data/` — `meta.json`, `daily_schedule.json`, and 10 lazy `chunk_p{1..5}_{coding,concept}.json` files
- `icons/` — App icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`)
- `vendor/` — Local Pyodide v0.29.0 runtime (`vendor/pyodide/`) + local Tailwind, Chart.js, Lucide, Canvas Confetti, Font Awesome & fonts
- `readings/` — All **11 untouched HTML reading guides**

*(The largest single file is `vendor/pyodide/pyodide.asm.wasm` at ~8.6 MB — well under GitHub's 25 MB web upload limit and 100 MB Git limit.)*

---

## How to Deploy / Update on GitHub Pages

### Recommended Method: `git push` (Easiest for Folders Like `assets/`, `data/`, `vendor/`)
GitHub's browser drag-and-drop can struggle with deeply nested folders (`vendor/pyodide/`, `vendor/fontawesome/webfonts/`). Pushing with Git takes 10 seconds and uploads every subfolder cleanly:

1. Open **PowerShell** (or Terminal) inside `github_pages_deploy/`:
   ```powershell
   cd "c:\Users\ranniereramirez\Downloads\DataEngineering\practice_problems_online\github_pages_deploy"
   ```
2. If this folder isn't initialized with your repo yet:
   ```powershell
   git init -b main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   ```
   *(If updating an existing repo you already cloned, copy the contents of `github_pages_deploy/` into that repo folder instead.)*
3. Stage, commit, and push everything:
   ```powershell
   git add -A
   git commit -m "Upgrade Data Engineering Hub to fast 100% offline PWA"
   git push -u origin main
   ```
   *(Note: if pushing into an older GitHub repo with prior web commits and `git push` rejects due to history, run `git pull --rebase origin main` first, or push from a fresh `git clone` of your repo after replacing its files.)*
4. Check your repo's **Settings &rarr; Pages**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)`
5. Wait **1–2 minutes** until the **Actions** tab shows a green checkmark (`pages build and deployment`), then open `https://<your-username>.github.io/<repo-name>/`.

*(If you ever need to force a fresh upload via the GitHub web UI instead, upload the root files and each folder while keeping its exact folder structure.)*

---

## How to Install & Use Offline on Your Phone

### Step 1: Sync the Offline Pack Once (While Connected)
1. Open your GitHub Pages URL in **Chrome** (Android) or **Safari** (iPhone).
2. Look at the pill next to `Today` in the **📅 Daily** header:
   - It automatically changes from `⏳ Checking offline...` &rarr; `⬇️ Caching offline (X/53)...` &rarr; **`✅ Offline Ready`**.
   - *(Tip: if it says `⬇️ Cache Offline`, just tap it once while connected so Pyodide WASM and all 11 reading guides finish downloading.)*

### Step 2: Install as a Full-Screen Mobile App
- **Android (Chrome):**
  - Tap the **`📲 Install App`** pill if shown, **or** tap **`⋮`** (top-right) &rarr; **Add to home screen** &rarr; **Install**.
- **iPhone / iPad (Safari):**
  - Open in **Safari** (not an in-app browser) &rarr; tap **Share** (square with up arrow) &rarr; **Add to Home Screen** &rarr; **Add**.

### Step 3: Verify Airplane Mode
1. Turn on **Airplane Mode** (Wi-Fi + Mobile Data OFF).
2. Open **DE Hub** from your phone's Home Screen.
3. Solve Daily challenges, run Python & SQLite code in **🏋️ Practice**, and read any of the 11 guides in **📚 Reading** with **0 internet**.

> **Note for iOS/Safari:** Safari may evict cached website data if an app goes unused for several weeks. Launching it once from the Home Screen keeps storage active; adding it to your Home Screen also protects it far better than a regular browser tab.
