/* Data Engineering Hub — Study Hub, Weak Spots Spaced Repetition, Scaffolding, Tracing, Flashcards, Sprint, Notes & Backup */
(function () {
  "use strict";

  const LEARNING_KEY = "de_hub_learning_v1";
  const BACKUP_KEYS = [
    "de_gym_solved_v3",
    "de_gym_drafts_v2",
    "de_gym_concept_answers_v1",
    "de_gym_current_v2",
    "de_gym_daily_v1",
    LEARNING_KEY
  ];

  let store = {
    records: {},
    notes: {},
    flashcards: { totalReviewed: 0, lastSessionDate: null },
    sprints: { completed: 0, totalCorrect: 0, totalQuestions: 0 },
    activityByDate: {},
    streakFreezes: 1,
    usedFreezeDates: [],
    mocks: { completed: 0, history: [] },
    incidentsCompleted: {},
    architecturesCompleted: {}
  };

  function loadLearningStore() {
    try {
      const raw = localStorage.getItem(LEARNING_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          store.records = parsed.records && typeof parsed.records === "object" ? parsed.records : {};
          store.notes = parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {};
          store.flashcards = parsed.flashcards && typeof parsed.flashcards === "object"
            ? { totalReviewed: Number(parsed.flashcards.totalReviewed) || 0, lastSessionDate: parsed.flashcards.lastSessionDate || null }
            : { totalReviewed: 0, lastSessionDate: null };
          store.sprints = parsed.sprints && typeof parsed.sprints === "object"
            ? {
                completed: Number(parsed.sprints.completed) || 0,
                totalCorrect: Number(parsed.sprints.totalCorrect) || 0,
                totalQuestions: Number(parsed.sprints.totalQuestions) || 0
              }
            : { completed: 0, totalCorrect: 0, totalQuestions: 0 };
          store.activityByDate = parsed.activityByDate && typeof parsed.activityByDate === "object" ? parsed.activityByDate : {};
          store.streakFreezes = typeof parsed.streakFreezes === "number" ? parsed.streakFreezes : 1;
          store.usedFreezeDates = Array.isArray(parsed.usedFreezeDates) ? parsed.usedFreezeDates : [];
          store.mocks = parsed.mocks && typeof parsed.mocks === "object"
            ? { completed: Number(parsed.mocks.completed) || 0, history: Array.isArray(parsed.mocks.history) ? parsed.mocks.history : [] }
            : { completed: 0, history: [] };
          store.incidentsCompleted = parsed.incidentsCompleted && typeof parsed.incidentsCompleted === "object" ? parsed.incidentsCompleted : {};
          store.architecturesCompleted = parsed.architecturesCompleted && typeof parsed.architecturesCompleted === "object" ? parsed.architecturesCompleted : {};
        }
      }
    } catch (_) {}
  }

  function saveLearningStore() {
    try {
      localStorage.setItem(LEARNING_KEY, JSON.stringify(store));
    } catch (_) {}
    updateWeakBadgeUI();
  }

  function getHub() {
    return window.DEHub;
  }

  function todayStr() {
    const hub = getHub();
    return hub ? hub.formatLocalDateKey() : new Date().toISOString().slice(0, 10);
  }

  function addDaysStr(key, delta) {
    const hub = getHub();
    if (hub) return hub.addDaysToKey(key, delta);
    const [y, m, d] = key.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + delta);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function ensureRecord(id) {
    const k = String(id);
    if (!store.records[k]) {
      store.records[k] = {
        attempts: 0,
        wrongCount: 0,
        peekCount: 0,
        firstTryCorrect: false,
        luckyGuessCount: 0,
        priorityCorrection: false,
        inWeakSpots: false,
        reviewStreak: 0,
        reps: 0,
        easeFactor: 2.5,
        intervalDays: 0,
        nextReviewDate: null,
        lastSeenAt: null,
        lastMissedAt: null,
        lastConfidence: null
      };
    } else {
      if (typeof store.records[k].easeFactor !== "number") store.records[k].easeFactor = 2.5;
      if (typeof store.records[k].reps !== "number") store.records[k].reps = store.records[k].reviewStreak || 0;
    }
    return store.records[k];
  }

  function recordActivity(amount = 1) {
    const today = todayStr();
    const prev = store.activityByDate[today] || 0;
    store.activityByDate[today] = prev + amount;
    // Earn 1 freeze every time a 3-day continuous activity milestone is reached (cap 3)
    const streak = computeActiveStudyStreak(today);
    if (prev === 0 && streak > 0 && streak % 3 === 0 && (store.streakFreezes || 0) < 3) {
      store.streakFreezes = (store.streakFreezes || 0) + 1;
    }
    saveLearningStore();
  }

  function computeActiveStudyStreak(today = todayStr()) {
    const frozen = new Set(store.usedFreezeDates || []);
    const isActive = (k) => (store.activityByDate[k] || 0) > 0 || frozen.has(k);
    let cursor = isActive(today) ? today : addDaysStr(today, -1);
    let streak = 0;
    while (streak < 400 && isActive(cursor)) {
      streak += 1;
      cursor = addDaysStr(cursor, -1);
    }
    return streak;
  }

  function applySm2Success(rec, quality = 4) {
    const q = Math.max(3, Math.min(5, quality));
    const oldEf = typeof rec.easeFactor === "number" ? rec.easeFactor : 2.5;
    const newEf = Math.max(1.3, Number((oldEf + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));
    rec.easeFactor = newEf;
    rec.reps = (rec.reps || 0) + 1;
    const ladder = [1, 3, 7, 14, 30];
    if (rec.reps <= ladder.length) {
      rec.intervalDays = ladder[rec.reps - 1];
    } else {
      rec.intervalDays = Math.min(90, Math.round((rec.intervalDays || 30) * newEf));
    }
    return rec.intervalDays;
  }

  function getWeakSpotItems(filter = "all") {
    const hub = getHub();
    const meta = hub ? hub.getMeta() : [];
    const today = todayStr();
    const out = [];
    for (const m of meta) {
      const rec = store.records[String(m.id)];
      if (!rec || !rec.inWeakSpots) continue;
      const isDue = !rec.nextReviewDate || rec.nextReviewDate <= today;
      if (filter === "due" && !isDue) continue;
      if (filter === "priority" && !rec.priorityCorrection) continue;
      out.push({ meta: m, rec, isDue });
    }
    out.sort((a, b) => {
      if (a.rec.priorityCorrection !== b.rec.priorityCorrection) {
        return a.rec.priorityCorrection ? -1 : 1;
      }
      if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
      return (b.rec.wrongCount + b.rec.peekCount) - (a.rec.wrongCount + a.rec.peekCount);
    });
    return out;
  }

  function updateWeakBadgeUI() {
    const badge = document.getElementById("navWeakBadge");
    if (!badge) return;
    const dueCount = getWeakSpotItems("due").length;
    if (dueCount > 0) {
      badge.textContent = String(dueCount);
      badge.classList.remove("hidden");
    } else {
      badge.textContent = "";
      badge.classList.add("hidden");
    }
  }

  function recordAttempt({ prob, correct, confidence = null, source = "practice" }) {
    if (!prob) return { noteSuffix: "" };
    const rec = ensureRecord(prob.id);
    const today = todayStr();
    const wasFresh = rec.attempts === 0 && rec.peekCount === 0 && !rec.inWeakSpots;
    rec.attempts += 1;
    rec.lastSeenAt = today;
    store.activityByDate[today] = (store.activityByDate[today] || 0) + 1;
    if (confidence) rec.lastConfidence = confidence;

    let noteSuffix = "";

    if (!correct) {
      rec.wrongCount += 1;
      rec.inWeakSpots = true;
      rec.reviewStreak = 0;
      rec.reps = 0;
      rec.easeFactor = Math.max(1.3, Number(((rec.easeFactor || 2.5) - 0.2).toFixed(2)));
      rec.intervalDays = 0;
      rec.nextReviewDate = today;
      rec.lastMissedAt = today;
      if (confidence === "certain") {
        rec.priorityCorrection = true;
        noteSuffix = "⚡ High-Confidence Miss (Priority Correction): Correcting a confident misconception builds the strongest memory — added to top of Weak Spots.";
      } else {
        noteSuffix = "🧠 Added to Weak Spots for SM-2 spaced review (unlimited retries stay active).";
      }
      saveLearningStore();
      return { noteSuffix, rec };
    }

    // Correct answer handling
    if (confidence === "guess") {
      rec.luckyGuessCount += 1;
      rec.inWeakSpots = true;
      rec.reviewStreak = 0;
      rec.reps = 0;
      rec.intervalDays = 1;
      rec.nextReviewDate = addDaysStr(today, 1);
      noteSuffix = "😕 Tagged as Guess — saved to Weak Spots to verify tomorrow (SM-2: 1d).";
      saveLearningStore();
      return { noteSuffix, rec };
    }

    if (wasFresh) {
      rec.firstTryCorrect = true;
    }

    if (source === "weak_review" || source === "flashcard_easy") {
      if (rec.inWeakSpots) {
        rec.reviewStreak += 1;
        const iv = applySm2Success(rec, source === "flashcard_easy" ? 5 : 4);
        if (rec.reviewStreak >= 2) {
          rec.inWeakSpots = false;
          rec.priorityCorrection = false;
          rec.nextReviewDate = addDaysStr(today, iv);
          noteSuffix = `🎓 Graduated from Weak Spots! SM-2 scheduled long-term reinforcement in ${iv}d (Ease ${rec.easeFactor}).`;
        } else {
          rec.nextReviewDate = addDaysStr(today, iv);
          noteSuffix = `✅ Review 1/2 passed! SM-2 interval: ${iv}d (Ease ${rec.easeFactor}).`;
        }
      }
    } else if (rec.inWeakSpots && rec.lastMissedAt !== today && (!rec.nextReviewDate || rec.nextReviewDate <= today)) {
      rec.reviewStreak += 1;
      const iv = applySm2Success(rec, 4);
      if (rec.reviewStreak >= 2) {
        rec.inWeakSpots = false;
        rec.priorityCorrection = false;
        rec.nextReviewDate = addDaysStr(today, iv);
      } else {
        rec.nextReviewDate = addDaysStr(today, iv);
      }
    }

    saveLearningStore();
    return { noteSuffix, rec };
  }

  function recordPeek(prob, alreadySolved = false) {
    if (!prob || alreadySolved) return;
    const rec = ensureRecord(prob.id);
    const today = todayStr();
    rec.peekCount += 1;
    rec.lastSeenAt = today;
    rec.inWeakSpots = true;
    rec.reviewStreak = 0;
    rec.intervalDays = 0;
    rec.nextReviewDate = today;
    if (!rec.lastMissedAt) rec.lastMissedAt = today;
    saveLearningStore();
  }

  function markMastered(id) {
    const rec = ensureRecord(id);
    rec.inWeakSpots = false;
    rec.priorityCorrection = false;
    rec.reviewStreak = Math.max(2, rec.reviewStreak);
    rec.nextReviewDate = null;
    saveLearningStore();
  }

  // ==================== 1. CONFIDENCE TAGS ====================
  const confidenceState = {
    daily: { probId: null, value: null },
    practice: { probId: null, value: null },
    weak: { probId: null, value: null },
    sprint: { probId: null, value: null }
  };

  function getConfidence(scope) {
    return confidenceState[scope] ? confidenceState[scope].value : null;
  }

  function renderConfidenceBar(scope, barId, probId) {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const st = confidenceState[scope];
    if (st.probId !== probId) {
      st.probId = probId;
      st.value = null;
    }
    const opts = [
      { key: "guess", label: "😕 Guess" },
      { key: "sure", label: "🤔 Sure-ish" },
      { key: "certain", label: "💪 Certain" }
    ];
    bar.innerHTML = "";
    const tag = document.createElement("span");
    tag.className = "text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mr-1";
    tag.textContent = "Confidence (optional):";
    bar.appendChild(tag);

    opts.forEach((opt) => {
      const active = st.value === opt.key;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.confKey = opt.key;
      btn.className = `text-xs px-2.5 py-1 rounded-full border transition cursor-pointer ${
        active
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold"
          : "border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      }`;
      btn.textContent = opt.label;
      btn.addEventListener("click", () => {
        st.value = st.value === opt.key ? null : opt.key;
        renderConfidenceBar(scope, barId, probId);
      });
      bar.appendChild(btn);
    });
  }

  // ==================== 2. FEYNMAN PERSONAL NOTES ====================
  const noteDebounceTimers = {};

  function syncFeynmanNoteWidget(prefix, prob) {
    if (!prob) return;
    const toggleBtn = document.getElementById(`${prefix}NoteToggle`);
    const panel = document.getElementById(`${prefix}NotePanel`);
    const input = document.getElementById(`${prefix}NoteInput`);
    const status = document.getElementById(`${prefix}NoteStatus`);
    const takeawayBox = document.getElementById(`${prefix}NoteTakeaway`);
    const compareBtn = document.getElementById(`${prefix}NoteCompareBtn`);
    if (!toggleBtn || !panel || !input) return;

    const existing = store.notes[String(prob.id)] || "";
    input.value = existing;
    input.dataset.probId = String(prob.id);
    if (takeawayBox) {
      takeawayBox.classList.add("hidden");
      takeawayBox.textContent = prob.takeaway ? `💡 Golden Takeaway: ${prob.takeaway}` : "";
    }
    if (compareBtn) {
      compareBtn.classList.toggle("hidden", !prob.takeaway);
    }

    const updateLabel = (txt) => {
      const hasNote = Boolean((txt || "").trim());
      toggleBtn.textContent = hasNote ? "📝 My Feynman Note ✓" : "📝 My Feynman Note (Own Words)";
      toggleBtn.classList.toggle("border-emerald-500/40", hasNote);
      toggleBtn.classList.toggle("text-emerald-500", hasNote);
    };
    updateLabel(existing);
    if (status) status.textContent = existing.trim() ? "Saved offline" : "Optional — builds deep recall";

    if (!toggleBtn.dataset.wired) {
      toggleBtn.dataset.wired = "1";
      toggleBtn.addEventListener("click", () => {
        panel.classList.toggle("hidden");
      });
      const persist = () => {
        const pid = input.dataset.probId;
        if (!pid) return;
        const val = input.value;
        if (val.trim()) {
          store.notes[pid] = val;
        } else {
          delete store.notes[pid];
        }
        saveLearningStore();
        updateLabel(val);
        if (status) status.textContent = val.trim() ? "Saved offline ✓" : "Cleared";
      };
      input.addEventListener("input", () => {
        if (status) status.textContent = "Saving...";
        clearTimeout(noteDebounceTimers[prefix]);
        noteDebounceTimers[prefix] = setTimeout(persist, 220);
      });
      input.addEventListener("blur", persist);
      if (compareBtn && takeawayBox) {
        compareBtn.addEventListener("click", () => {
          takeawayBox.classList.toggle("hidden");
        });
      }
    }
  }

  // ==================== 3. MOBILE CODING HELPER BAR ====================
  function insertAtCursor(textarea, snippet, cursorBack = 0) {
    if (!textarea) return;
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const val = textarea.value;
    textarea.value = val.slice(0, start) + snippet + val.slice(end);
    const nextPos = start + snippet.length - cursorBack;
    textarea.selectionStart = textarea.selectionEnd = nextPos;
    textarea.focus();
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function renderMobileHelperBar(containerId, textareaId, mode) {
    const bar = document.getElementById(containerId);
    const editor = document.getElementById(textareaId);
    if (!bar || !editor) return;

    const isSql = mode === "sql";
    const items = isSql
      ? [
          { label: "Tab", insert: "    ", back: 0 },
          { label: "()", insert: "()", back: 1 },
          { label: "''", insert: "''", back: 1 },
          { label: "_", insert: "_", back: 0 },
          { label: "!=", insert: " != ", back: 0 },
          { label: "<=", insert: " <= ", back: 0 },
          { label: ">=", insert: " >= ", back: 0 },
          { label: "SELECT", insert: "SELECT ", back: 0 },
          { label: "FROM", insert: "FROM ", back: 0 },
          { label: "WHERE", insert: "WHERE ", back: 0 },
          { label: "GROUP BY", insert: "GROUP BY ", back: 0 },
          { label: "ORDER BY", insert: "ORDER BY ", back: 0 },
          { label: "OVER ()", insert: "OVER (PARTITION BY )", back: 1 },
          { label: "WITH cte", insert: "WITH cte AS (\n    \n)\n", back: 3 },
          { label: "JOIN ON", insert: "JOIN  ON ", back: 4 }
        ]
      : [
          { label: "Tab", insert: "    ", back: 0 },
          { label: "()", insert: "()", back: 1 },
          { label: "[]", insert: "[]", back: 1 },
          { label: "{}", insert: "{}", back: 1 },
          { label: '""', insert: '""', back: 1 },
          { label: "''", insert: "''", back: 1 },
          { label: "_", insert: "_", back: 0 },
          { label: ":", insert: ":", back: 0 },
          { label: "=", insert: " = ", back: 0 },
          { label: "!=", insert: " != ", back: 0 },
          { label: "->", insert: " -> ", back: 0 },
          { label: 'f""', insert: 'f""', back: 1 },
          { label: "def", insert: "def ():", back: 3 },
          { label: "return", insert: "return ", back: 0 },
          { label: "if:", insert: "if :", back: 1 },
          { label: "for", insert: "for  in :", back: 5 },
          { label: "print()", insert: "print()", back: 1 },
          { label: "try/except", insert: "try:\n    \nexcept Exception as exc:\n    ", back: 0 }
        ];

    bar.innerHTML = "";
    items.forEach((it) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shrink-0 min-h-[32px] px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-mono font-semibold hover:opacity-90 active:scale-95 transition cursor-pointer";
      btn.textContent = it.label;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        insertAtCursor(editor, it.insert, it.back);
      });
      bar.appendChild(btn);
    });
  }

  // ==================== 4. CODE SCAFFOLDING & TRACING ====================
  function seededShuffle(arr, seedNum) {
    const copy = arr.slice();
    let s = (Number(seedNum) || 1) * 9301 + 49297;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.length > 1 && copy.every((item, idx) => item === arr[idx])) {
      [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
    }
    return copy;
  }

  function buildParsonsBlocks(solution, problemId = 1) {
    const rawLines = String(solution || "").replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim().length > 0);
    if (rawLines.length === 0) return [];
    let blocks = [];
    if (rawLines.length <= 10) {
      blocks = rawLines.map((l, idx) => ({ id: idx, text: l }));
    } else {
      // Group long solutions deterministically into 7..10 coherent chunks
      const targetChunks = 8;
      const chunkSize = Math.ceil(rawLines.length / targetChunks);
      for (let i = 0; i < rawLines.length; i += chunkSize) {
        blocks.push({ id: blocks.length, text: rawLines.slice(i, i + chunkSize).join("\n") });
      }
    }
    return {
      ordered: blocks,
      shuffled: seededShuffle(blocks, problemId + 7)
    };
  }

  function buildBlanksSpec(solution, mode) {
    const lines = String(solution || "").replace(/\r\n/g, "\n").split("\n");
    const isSql = mode === "sql";
    const candidates = [];

    const patterns = isSql
      ? [
          /(OVER\s*\([^()\n]+\))/i,
          /(PARTITION\s+BY\s+[^\n)]+)/i,
          /(ORDER\s+BY\s+[^\n;)]+)/i,
          /(WHERE\s+[^\n;]+)/i,
          /(HAVING\s+[^\n;]+)/i,
          /(GROUP\s+BY\s+[^\n;]+)/i,
          /(ON\s+[^\n;]+=\s*[^\n;]+)/i,
          /(CASE\s+WHEN\s+[^\n]+?\s+END)/i
        ]
      : [
          /^(\s*)(return\s+[^\n]+)$/,
          /^(\s*)(raise\s+\w+\([^\n]*\))$/,
          /^(\s*)if\s+([^\n:]+):$/,
          /^(\s*)elif\s+([^\n:]+):$/,
          /^(\s*)except\s+([^\n:]+):$/,
          /^(\s*)[A-Za-z_]\w*(?:\s*:\s*[^=]+)?\s*=\s*([^\n]{4,48})$/
        ];

    lines.forEach((line, li) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("--") || trimmed.startsWith("import ") || trimmed.startsWith("from ")) {
        return;
      }
      for (let pi = 0; pi < patterns.length; pi++) {
        const m = line.match(patterns[pi]);
        if (m) {
          const blankVal = isSql ? m[1] : m[m.length - 1];
          if (blankVal && blankVal.trim().length >= 3 && blankVal.trim().length <= 56) {
            const startCol = line.indexOf(blankVal);
            if (startCol >= 0) {
              candidates.push({ lineIdx: li, startCol, endCol: startCol + blankVal.length, answer: blankVal, priority: pi });
              break;
            }
          }
        }
      }
    });

    // Pick up to 4 well-spaced candidates
    candidates.sort((a, b) => a.priority - b.priority || a.lineIdx - b.lineIdx);
    const chosen = [];
    const usedLines = new Set();
    for (const c of candidates) {
      if (usedLines.has(c.lineIdx)) continue;
      chosen.push(c);
      usedLines.add(c.lineIdx);
      if (chosen.length >= 4) break;
    }

    // Fallback: pick 3 non-trivial trimmed lines if pattern matcher found fewer than 2
    if (chosen.length < 2) {
      const startLine = Math.max(0, Math.floor(lines.length / 4));
      for (let li = startLine; li < lines.length && chosen.length < 3; li++) {
        if (usedLines.has(li)) continue;
        const t = lines[li].trim();
        if (t.length >= 4 && t.length <= 56 && !t.startsWith("import ") && !t.startsWith("from ")) {
          const col = lines[li].indexOf(t);
          chosen.push({ lineIdx: li, startCol: col, endCol: col + t.length, answer: t, priority: 99 });
          usedLines.add(li);
        }
      }
    }

    chosen.sort((a, b) => a.lineIdx - b.lineIdx);
    return { lines, blanks: chosen };
  }

  let currentCodingMode = "scratch";

  function setExpectedOutputCardHidden(hidden) {
    const expBox = document.getElementById("expectedOutputBox");
    if (!expBox) return;
    const card = expBox.parentElement;
    if (card) card.classList.toggle("hidden", hidden);
  }

  function renderCodingScaffoldForProblem({
    prob,
    modeBarId,
    editorSectionId,
    blanksPanelId,
    parsonsPanelId,
    tracePanelId,
    debugPanelId = null,
    runVerifyBtnId,
    hideExpectedCardOnTrace = true,
    source = "practice",
    onSolved = null
  }) {
    const modeBar = document.getElementById(modeBarId);
    const editorSec = document.getElementById(editorSectionId);
    const blanksPanel = document.getElementById(blanksPanelId);
    const parsonsPanel = document.getElementById(parsonsPanelId);
    const tracePanel = document.getElementById(tracePanelId);
    const debugPanel = debugPanelId ? document.getElementById(debugPanelId) : null;
    const runVerifyBtn = runVerifyBtnId ? document.getElementById(runVerifyBtnId) : null;
    if (!modeBar || !editorSec || !blanksPanel || !parsonsPanel || !tracePanel) return;

    const modes = [
      { key: "scratch", label: "💻 From Scratch" },
      { key: "blanks", label: "🩹 Fill Blanks" },
      { key: "parsons", label: "🧩 Reorder Lines" },
      { key: "trace", label: "🔍 Predict Output" }
    ];
    if (debugPanel && window.WorkbenchPro) {
      modes.push({ key: "debug", label: "🐛 Fix the Bug" });
    }

    const renderModeButtons = () => {
      modeBar.innerHTML = "";
      const lbl = document.createElement("span");
      lbl.className = "text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mr-1";
      lbl.textContent = "Mode:";
      modeBar.appendChild(lbl);

      modes.forEach((m) => {
        const active = currentCodingMode === m.key;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.codingMode = m.key;
        btn.className = `text-xs px-2.5 py-1 rounded-lg border transition cursor-pointer ${
          active
            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold"
            : "border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        }`;
        btn.textContent = m.label;
        btn.addEventListener("click", () => {
          currentCodingMode = m.key;
          applyMode();
        });
        modeBar.appendChild(btn);
      });
    };

    const runCodeAndShowResult = async (codeToRun, btnEl) => {
      const hub = getHub();
      if (!hub) return;
      const origTxt = btnEl.textContent;
      btnEl.disabled = true;
      btnEl.textContent = "⏳ Running in Browser (WASM)...";
      try {
        const res = await hub.runCodingVerification(prob, codeToRun);
        const actual = (res.output || "").trim().replace(/\r\n/g, "\n");
        const expected = String(prob.expectedOutput || "").trim().replace(/\r\n/g, "\n");
        const confScope = source === "sprint" ? "sprint" : "practice";
        const conf = getConfidence(confScope);

        if (!res.ok) {
          const { noteSuffix } = recordAttempt({ prob, correct: false, confidence: conf, source });
          hub.openResultModal({
            status: "incorrect",
            title: "❌ Execution / Verification Error",
            subtitle: `Problem #${prob.id} • ${prob.phase}`,
            remark: res.error,
            detailLabel: noteSuffix ? "Study Tracker" : "",
            detailText: noteSuffix,
            showCompare: true,
            actualText: res.output ? `${res.output}\n\n${res.error}` : res.error,
            expectedText: prob.expectedOutput,
            canAdvance: false
          });
          return;
        }

        const isCorrect = res.mode === "offline" || actual === expected;
        if (isCorrect) {
          const { noteSuffix } = recordAttempt({ prob, correct: true, confidence: conf, source });
          if (typeof onSolved === "function") onSolved(prob, codeToRun);
          hub.openResultModal({
            status: "correct",
            title: "✅ Correct! Problem Solved",
            subtitle: `Problem #${prob.id} • ${prob.phase}`,
            remark: res.mode === "offline"
              ? "Verified cleanly in offline token fallback."
              : "Live Execution Output Matches Expected Output!",
            detailLabel: noteSuffix ? "Study Tracker" : "",
            detailText: noteSuffix,
            showCompare: res.mode !== "offline",
            actualText: res.output || "(no output)",
            expectedText: prob.expectedOutput,
            canAdvance: source === "practice" ? undefined : false
          });
        } else {
          const { noteSuffix } = recordAttempt({ prob, correct: false, confidence: conf, source });
          hub.openResultModal({
            status: "warning",
            title: "⚠️ Output Does Not Match Yet",
            subtitle: `Problem #${prob.id} • ${prob.phase}`,
            remark: "Your code ran cleanly, but output differs from expected.",
            detailLabel: noteSuffix ? "Study Tracker" : "",
            detailText: noteSuffix,
            showCompare: true,
            actualText: res.output || "(no output)",
            expectedText: prob.expectedOutput,
            canAdvance: false
          });
        }
      } finally {
        btnEl.disabled = false;
        btnEl.textContent = origTxt;
      }
    };

    const renderBlanks = () => {
      const spec = buildBlanksSpec(prob.solution, prob.mode);
      blanksPanel.innerHTML = "";

      const head = document.createElement("div");
      head.className = "flex items-center justify-between gap-2 flex-wrap";
      head.innerHTML = `<div class="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">🩹 Fill-in-the-Blank Scaffolding (${spec.blanks.length} key blank${spec.blanks.length === 1 ? "" : "s"})</div>`;

      const btnRow = document.createElement("div");
      btnRow.className = "flex items-center gap-2";
      const hintBtn = document.createElement("button");
      hintBtn.type = "button";
      hintBtn.className = "text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer";
      hintBtn.textContent = "💡 Blank Hints";

      const toScratchBtn = document.createElement("button");
      toScratchBtn.type = "button";
      toScratchBtn.className = "text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] cursor-pointer";
      toScratchBtn.textContent = "↗ Copy to Scratch";

      btnRow.appendChild(hintBtn);
      btnRow.appendChild(toScratchBtn);
      head.appendChild(btnRow);
      blanksPanel.appendChild(head);

      const codeWrap = document.createElement("div");
      codeWrap.className = "p-3.5 rounded-lg bg-[var(--content)] border border-[var(--border)] font-mono text-xs space-y-1.5 overflow-x-auto leading-relaxed";

      const blankByLine = new Map(spec.blanks.map((b, bi) => [b.lineIdx, { ...b, idx: bi }]));
      const inputEls = [];

      spec.lines.forEach((line, li) => {
        const row = document.createElement("div");
        row.className = "whitespace-pre flex items-center flex-wrap gap-1";
        const b = blankByLine.get(li);
        if (!b) {
          row.textContent = line === "" ? " " : line;
        } else {
          const before = document.createElement("span");
          before.textContent = line.slice(0, b.startCol);
          const inp = document.createElement("input");
          inp.type = "text";
          inp.autocomplete = "off";
          inp.autocapitalize = "off";
          inp.spellcheck = false;
          inp.placeholder = `___ (${b.answer.trim().length})`;
          const chWidth = Math.min(38, Math.max(12, b.answer.trim().length + 2));
          inp.style.width = `${chWidth}ch`;
          inp.className = "px-2 py-0.5 rounded border border-[var(--primary)] bg-[var(--card)] text-[var(--foreground)] font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]";
          inp.dataset.blankAnswer = b.answer;
          const after = document.createElement("span");
          after.textContent = line.slice(b.endCol);

          row.appendChild(before);
          row.appendChild(inp);
          row.appendChild(after);
          inputEls.push({ lineIdx: li, b, inp });
        }
        codeWrap.appendChild(row);
      });
      blanksPanel.appendChild(codeWrap);

      const hintOut = document.createElement("div");
      hintOut.className = "hidden text-xs text-[var(--muted-foreground)] bg-[var(--card)] border border-[var(--border)] rounded-lg p-2.5";
      blanksPanel.appendChild(hintOut);

      hintBtn.addEventListener("click", () => {
        hintOut.classList.remove("hidden");
        hintOut.textContent = inputEls.map((item, i) => {
          const ans = item.b.answer.trim();
          return `Blank #${i + 1}: starts with "${ans.slice(0, Math.min(4, ans.length))}" (${ans.length} chars)`;
        }).join("  |  ");
      });

      const assembleBlanks = () => {
        const byLine = new Map(inputEls.map((item) => [item.lineIdx, item]));
        return spec.lines.map((line, li) => {
          const item = byLine.get(li);
          if (!item) return line;
          const userVal = item.inp.value || "";
          return line.slice(0, item.b.startCol) + userVal + line.slice(item.b.endCol);
        }).join("\n");
      };

      toScratchBtn.addEventListener("click", () => {
        const assembled = assembleBlanks();
        const ed = document.getElementById(editorSectionId === "codeEditorSection" ? "codeEditor" : "sprintCodeEditor");
        if (ed) {
          ed.value = assembled;
          ed.dispatchEvent(new Event("input", { bubbles: true }));
        }
        currentCodingMode = "scratch";
        applyMode();
      });

      const runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 transition cursor-pointer";
      runBtn.textContent = "▶ Run & Verify Filled Code";
      runBtn.addEventListener("click", () => {
        const assembled = assembleBlanks();
        runCodeAndShowResult(assembled, runBtn);
      });
      blanksPanel.appendChild(runBtn);
    };

    const renderParsons = () => {
      const built = buildParsonsBlocks(prob.solution, prob.id);
      let available = built.shuffled.slice();
      let assembled = [];

      parsonsPanel.innerHTML = "";
      const head = document.createElement("div");
      head.className = "flex items-center justify-between gap-2 flex-wrap";
      head.innerHTML = `<div class="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">🧩 Line-Reorder Mode (Parsons Problem — Great on Phone!)</div>`;
      const actionWrap = document.createElement("div");
      actionWrap.className = "flex items-center gap-2";
      const shufBtn = document.createElement("button");
      shufBtn.type = "button";
      shufBtn.className = "text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer";
      shufBtn.textContent = "🔀 Shuffle";
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] cursor-pointer";
      resetBtn.textContent = "↺ Reset";
      actionWrap.appendChild(shufBtn);
      actionWrap.appendChild(resetBtn);
      head.appendChild(actionWrap);
      parsonsPanel.appendChild(head);

      const grid = document.createElement("div");
      grid.className = "grid grid-cols-1 lg:grid-cols-2 gap-3";

      const leftBox = document.createElement("div");
      leftBox.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-2";
      const leftTitle = document.createElement("div");
      leftTitle.className = "text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]";
      leftTitle.textContent = "Tap a Block to Add →";
      const leftList = document.createElement("div");
      leftList.className = "space-y-1.5";
      leftBox.appendChild(leftTitle);
      leftBox.appendChild(leftList);

      const rightBox = document.createElement("div");
      rightBox.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-2";
      const rightTitle = document.createElement("div");
      rightTitle.className = "text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]";
      rightTitle.textContent = "Your Assembled Solution (Order Matters)";
      const rightList = document.createElement("div");
      rightList.className = "space-y-1.5 min-h-[120px]";
      rightBox.appendChild(rightTitle);
      rightBox.appendChild(rightList);

      grid.appendChild(leftBox);
      grid.appendChild(rightBox);
      parsonsPanel.appendChild(grid);

      const redraw = () => {
        leftList.innerHTML = "";
        if (available.length === 0) {
          const empty = document.createElement("div");
          empty.className = "text-xs text-emerald-500 py-2";
          empty.textContent = "✅ All blocks placed! Run below to verify.";
          leftList.appendChild(empty);
        } else {
          available.forEach((blk, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "w-full text-left p-2 rounded-md border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] font-mono text-xs whitespace-pre-wrap break-words cursor-pointer transition";
            btn.textContent = blk.text;
            btn.addEventListener("click", () => {
              available.splice(idx, 1);
              assembled.push(blk);
              redraw();
            });
            leftList.appendChild(btn);
          });
        }

        rightList.innerHTML = "";
        if (assembled.length === 0) {
          const empty = document.createElement("div");
          empty.className = "text-xs text-[var(--muted-foreground)] py-4 text-center";
          empty.textContent = "Tap blocks on the left (or above on mobile) to assemble the solution in order.";
          rightList.appendChild(empty);
        } else {
          assembled.forEach((blk, idx) => {
            const card = document.createElement("div");
            card.className = "p-2 rounded-md border border-[var(--primary)]/50 bg-[var(--card)] flex items-start justify-between gap-2";

            const codePre = document.createElement("pre");
            codePre.className = "font-mono text-xs whitespace-pre-wrap break-words flex-1 leading-snug";
            codePre.textContent = blk.text;

            const ctrls = document.createElement("div");
            ctrls.className = "flex items-center gap-1 shrink-0";
            const upBtn = document.createElement("button");
            upBtn.type = "button";
            upBtn.disabled = idx === 0;
            upBtn.className = "px-1.5 py-0.5 text-xs rounded border border-[var(--border)] bg-[var(--secondary)] disabled:opacity-30 cursor-pointer";
            upBtn.textContent = "↑";
            upBtn.addEventListener("click", () => {
              if (idx > 0) {
                [assembled[idx - 1], assembled[idx]] = [assembled[idx], assembled[idx - 1]];
                redraw();
              }
            });

            const dnBtn = document.createElement("button");
            dnBtn.type = "button";
            dnBtn.disabled = idx === assembled.length - 1;
            dnBtn.className = "px-1.5 py-0.5 text-xs rounded border border-[var(--border)] bg-[var(--secondary)] disabled:opacity-30 cursor-pointer";
            dnBtn.textContent = "↓";
            dnBtn.addEventListener("click", () => {
              if (idx < assembled.length - 1) {
                [assembled[idx], assembled[idx + 1]] = [assembled[idx + 1], assembled[idx]];
                redraw();
              }
            });

            const rmBtn = document.createElement("button");
            rmBtn.type = "button";
            rmBtn.className = "px-1.5 py-0.5 text-xs rounded border border-rose-500/40 text-rose-500 cursor-pointer";
            rmBtn.textContent = "✕";
            rmBtn.addEventListener("click", () => {
              assembled.splice(idx, 1);
              available.push(blk);
              redraw();
            });

            ctrls.appendChild(upBtn);
            ctrls.appendChild(dnBtn);
            ctrls.appendChild(rmBtn);
            card.appendChild(codePre);
            card.appendChild(ctrls);
            rightList.appendChild(card);
          });
        }
      };

      shufBtn.addEventListener("click", () => {
        available = seededShuffle(available, Date.now() % 10000);
        redraw();
      });
      resetBtn.addEventListener("click", () => {
        available = built.shuffled.slice();
        assembled = [];
        redraw();
      });

      const runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 transition cursor-pointer";
      runBtn.textContent = "▶ Run & Verify Assembled Code";
      runBtn.addEventListener("click", () => {
        const codeText = assembled.map((b) => b.text).join("\n");
        runCodeAndShowResult(codeText, runBtn);
      });
      parsonsPanel.appendChild(runBtn);
      redraw();
    };

    const renderTrace = () => {
      tracePanel.innerHTML = "";
      const head = document.createElement("div");
      head.className = "space-y-1";
      head.innerHTML = `<div class="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">🔍 Code Tracing: Mentally Execute &amp; Predict Exact Output</div>`
        + `<p class="text-xs text-[var(--muted-foreground)]">Expected Output is hidden while tracing. Read the code carefully and type what it prints.</p>`;
      tracePanel.appendChild(head);

      const pre = document.createElement("pre");
      pre.className = "p-3.5 rounded-lg bg-[var(--content)] border border-[var(--border)] font-mono text-xs whitespace-pre-wrap break-words overflow-x-auto leading-relaxed";
      pre.textContent = prob.solution;
      tracePanel.appendChild(pre);

      const ta = document.createElement("textarea");
      ta.id = "traceOutputInput";
      ta.rows = 4;
      ta.spellcheck = false;
      ta.placeholder = "Type your predicted output line-by-line here...";
      ta.className = "w-full font-mono text-base sm:text-xs p-3 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]";
      tracePanel.appendChild(ta);

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 transition cursor-pointer";
      checkBtn.textContent = "✓ Check Output Prediction";
      checkBtn.addEventListener("click", () => {
        const hub = getHub();
        if (!hub) return;
        const norm = (str) => String(str || "").replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();
        const userPred = norm(ta.value);
        const expected = norm(prob.expectedOutput);
        if (!userPred) {
          hub.openResultModal({
            status: "warning",
            title: "⚠️ Prediction Required",
            subtitle: `Code Tracing • Problem #${prob.id}`,
            remark: "Type your predicted output first before checking.",
            canAdvance: false
          });
          return;
        }
        const ok = userPred === expected;
        const conf = getConfidence(source === "sprint" ? "sprint" : "practice");
        const { noteSuffix } = recordAttempt({ prob, correct: ok, confidence: conf, source });
        hub.openResultModal({
          status: ok ? "correct" : "incorrect",
          title: ok ? "✅ Exact Output Predicted!" : "❌ Prediction Differs",
          subtitle: `Code Tracing • Problem #${prob.id}`,
          remark: ok
            ? "Spot-on mental trace! Switch back to Fill Blanks or From Scratch to write it yourself."
            : "Your trace differs from actual output. Compare both boxes below.",
          detailLabel: noteSuffix ? "Study Tracker" : "",
          detailText: noteSuffix,
          showCompare: true,
          actualText: ta.value,
          expectedText: prob.expectedOutput,
          canAdvance: false
        });
      });
      tracePanel.appendChild(checkBtn);
    };

    const applyMode = () => {
      renderModeButtons();
      editorSec.classList.toggle("hidden", currentCodingMode !== "scratch");
      blanksPanel.classList.toggle("hidden", currentCodingMode !== "blanks");
      parsonsPanel.classList.toggle("hidden", currentCodingMode !== "parsons");
      tracePanel.classList.toggle("hidden", currentCodingMode !== "trace");
      if (debugPanel) debugPanel.classList.toggle("hidden", currentCodingMode !== "debug");

      if (hideExpectedCardOnTrace) {
        setExpectedOutputCardHidden(currentCodingMode === "trace");
      }
      if (runVerifyBtn) {
        runVerifyBtn.classList.toggle("hidden", currentCodingMode !== "scratch");
      }

      if (currentCodingMode === "blanks") renderBlanks();
      if (currentCodingMode === "parsons") renderParsons();
      if (currentCodingMode === "trace") renderTrace();
      if (currentCodingMode === "debug" && debugPanel && window.WorkbenchPro) {
        window.WorkbenchPro.renderDebugPanel(prob, debugPanel, { source, onSolved });
      }
    };

    applyMode();
  }

  // ==================== 5. STUDY HUB VIEW & 5 SUB-TABS ====================
  let activeStudyTab = "dashboard";
  let weakFilter = "due";
  let weakReviewQueue = [];
  let weakReviewPos = 0;

  let flashDeck = [];
  let flashIdx = 0;
  let flashFlipped = false;
  let flashPhaseFilter = "All";
  let flashDiffFilter = "All";
  let flashOnlyWeak = false;
  let flashMode = "recall"; // recall | contrast

  let sprintState = null;
  let sprintTimerId = null;

  function renderStudyHub(requestedTab = null) {
    const validTabs = ["dashboard", "tracks", "weak", "flashcards", "labs", "incidents", "sprint", "mock", "notes"];
    if (requestedTab && validTabs.includes(requestedTab)) {
      activeStudyTab = requestedTab;
    }
    const subTabs = [
      { key: "dashboard", label: "📊 Dashboard" },
      { key: "tracks", label: "🗺️ Study Tracks" },
      { key: "weak", label: `🧠 Weak Spots (${getWeakSpotItems("all").length})` },
      { key: "flashcards", label: "🃏 Flashcards" },
      { key: "labs", label: "🎛️ Visual Labs" },
      { key: "incidents", label: "🚨 Incidents & Design" },
      { key: "sprint", label: "⚡ 5-Min Sprint" },
      { key: "mock", label: "⏱️ Mock Exam" },
      { key: "notes", label: `📝 My Notes (${Object.keys(store.notes).length})` }
    ];
    const bar = document.getElementById("studySubTabs");
    if (bar) {
      bar.innerHTML = "";
      subTabs.forEach((st) => {
        const active = activeStudyTab === st.key;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.studyTab = st.key;
        btn.className = `text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
          active
            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
            : "border-[var(--border)] bg-[var(--content)] text-[var(--foreground)] hover:opacity-90"
        }`;
        btn.textContent = st.label;
        btn.addEventListener("click", () => {
          activeStudyTab = st.key;
          if (window.location.hash !== `#study/${st.key}`) {
            history.replaceState(null, "", `#study/${st.key}`);
          }
          renderStudyHub();
        });
        bar.appendChild(btn);
      });
    }

    const panel = document.getElementById("studyTabPanel");
    if (!panel) return;
    if (activeStudyTab === "dashboard") renderDashboardTab(panel);
    else if (activeStudyTab === "tracks" && window.LabsAndTracks) window.LabsAndTracks.renderTracksTab(panel);
    else if (activeStudyTab === "weak") renderWeakSpotsTab(panel);
    else if (activeStudyTab === "flashcards") renderFlashcardsTab(panel);
    else if (activeStudyTab === "labs" && window.LabsAndTracks) window.LabsAndTracks.renderVisualLabsTab(panel);
    else if (activeStudyTab === "incidents" && window.LabsAndTracks) window.LabsAndTracks.renderIncidentsTab(panel);
    else if (activeStudyTab === "sprint") renderSprintTab(panel);
    else if (activeStudyTab === "mock" && window.LabsAndTracks) window.LabsAndTracks.renderMockExamTab(panel);
    else if (activeStudyTab === "notes") renderNotesTab(panel);
  }

  function renderDashboardTab(panel) {
    const hub = getHub();
    if (!hub) return;
    const meta = hub.getMeta();
    const solvedMap = hub.getSolvedMap();
    const phaseMeta = hub.getPhaseMeta();
    const today = todayStr();

    const totalSolved = meta.filter((m) => !!solvedMap[m.id]).length;
    const allWeak = getWeakSpotItems("all");
    const dueWeak = getWeakSpotItems("due");
    const prioWeak = getWeakSpotItems("priority");

    let attemptsSum = 0;
    let firstTrySum = 0;
    for (const id of Object.keys(store.records)) {
      const r = store.records[id];
      if (r.attempts > 0) {
        attemptsSum += 1;
        if (r.firstTryCorrect) firstTrySum += 1;
      }
    }
    const accuracyPct = attemptsSum > 0 ? Math.round((firstTrySum / attemptsSum) * 100) : 0;
    const streak = hub.computeDailyStreak(today);
    const notesCount = Object.keys(store.notes).length;

    panel.innerHTML = "";

    // KPI Cards
    const kpiGrid = document.createElement("div");
    kpiGrid.className = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5";
    const kpis = [
      { label: "Overall Solved", val: `${totalSolved} / ${meta.length}`, cls: "text-[var(--foreground)]" },
      { label: "Daily Streak", val: `🔥 ${streak}d`, cls: "text-amber-500" },
      { label: "1st-Try Accuracy", val: attemptsSum > 0 ? `${accuracyPct}%` : "—", cls: "text-emerald-500" },
      { label: "Weak Spots Due", val: `${dueWeak.length} / ${allWeak.length}`, cls: dueWeak.length > 0 ? "text-rose-500" : "text-emerald-500" },
      { label: "Priority Corrections", val: `${prioWeak.length}`, cls: prioWeak.length > 0 ? "text-amber-500" : "text-[var(--foreground)]" },
      { label: "Feynman Notes", val: `${notesCount}`, cls: "text-[var(--primary)]" }
    ];
    kpis.forEach((k) => {
      const card = document.createElement("div");
      card.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-3 text-center space-y-0.5";
      card.innerHTML = `<div class="text-[11px] text-[var(--muted-foreground)]">${k.label}</div>`
        + `<div class="text-base sm:text-lg font-bold ${k.cls}">${k.val}</div>`;
      kpiGrid.appendChild(card);
    });
    panel.appendChild(kpiGrid);

    // Phase Mastery + Difficulty Split
    const midGrid = document.createElement("div");
    midGrid.className = "grid grid-cols-1 lg:grid-cols-2 gap-4";

    const phaseCard = document.createElement("div");
    phaseCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    phaseCard.innerHTML = `<h3 class="text-sm font-bold text-[var(--foreground)]">📈 Mastery by Phase (1–5)</h3>`;
    phaseMeta.forEach((pm) => {
      const items = meta.filter((m) => m.phase_num === pm.num);
      const solved = items.filter((m) => !!solvedMap[m.id]).length;
      const pct = items.length ? Math.round((solved / items.length) * 100) : 0;
      const row = document.createElement("div");
      row.className = "space-y-1";
      row.innerHTML = `<div class="flex justify-between text-xs"><span class="font-semibold">${pm.short}: ${pm.label}</span><span class="text-[var(--muted-foreground)]">${solved}/${items.length} (${pct}%)</span></div>`
        + `<div class="h-2 rounded-full bg-[var(--content)] overflow-hidden"><div class="h-full bg-[var(--primary)] rounded-full" style="width:${pct}%"></div></div>`;
      phaseCard.appendChild(row);
    });
    midGrid.appendChild(phaseCard);

    const diffCard = document.createElement("div");
    diffCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    diffCard.innerHTML = `<h3 class="text-sm font-bold text-[var(--foreground)]">🎯 Difficulty &amp; Practice Habits</h3>`;
    ["Easy", "Medium", "Hard"].forEach((diff) => {
      const items = meta.filter((m) => m.difficulty === diff);
      const solved = items.filter((m) => !!solvedMap[m.id]).length;
      const pct = items.length ? Math.round((solved / items.length) * 100) : 0;
      const barCls = diff === "Easy" ? "bg-emerald-500" : (diff === "Medium" ? "bg-amber-500" : "bg-rose-500");
      const row = document.createElement("div");
      row.className = "space-y-1";
      row.innerHTML = `<div class="flex justify-between text-xs"><span class="font-semibold">${diff}</span><span class="text-[var(--muted-foreground)]">${solved}/${items.length} (${pct}%)</span></div>`
        + `<div class="h-2 rounded-full bg-[var(--content)] overflow-hidden"><div class="h-full ${barCls} rounded-full" style="width:${pct}%"></div></div>`;
      diffCard.appendChild(row);
    });
    const extraStats = document.createElement("div");
    extraStats.className = "pt-2 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)] flex flex-wrap gap-3";
    extraStats.textContent = `Flashcards Reviewed: ${store.flashcards.totalReviewed} • Sprints: ${store.sprints.completed} • Mocks: ${store.mocks?.completed || 0} • Incidents: ${Object.keys(store.incidentsCompleted || {}).length}`;
    diffCard.appendChild(extraStats);
    midGrid.appendChild(diffCard);
    panel.appendChild(midGrid);

    // 365-Day Activity Heatmap & Streak Freeze
    const activeStudyStreak = computeActiveStudyStreak(today);
    const yesterday = addDaysStr(today, -1);
    const frozenSet = new Set(store.usedFreezeDates || []);
    const canFreezeYesterday = (store.streakFreezes || 0) > 0
      && (store.activityByDate[yesterday] || 0) === 0
      && !frozenSet.has(yesterday)
      && (store.activityByDate[addDaysStr(today, -2)] || 0) > 0;

    const heatCard = document.createElement("div");
    heatCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    const heatHead = document.createElement("div");
    heatHead.className = "flex items-center justify-between gap-2 flex-wrap";
    heatHead.innerHTML = `<div><h3 class="text-sm font-bold text-[var(--foreground)]">📅 365-Day Activity Heatmap</h3>`
      + `<p class="text-[11px] text-[var(--muted-foreground)]">Active Study Streak: <strong>🔥 ${activeStudyStreak}d</strong> • ❄️ Streak Freezes Available: <strong>${store.streakFreezes || 0}</strong> (earn 1 every 3 active days)</p></div>`;

    if (canFreezeYesterday) {
      const freezeBtn = document.createElement("button");
      freezeBtn.type = "button";
      freezeBtn.className = "text-xs font-semibold px-2.5 py-1 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-400 cursor-pointer";
      freezeBtn.textContent = "❄️ Apply Freeze to Yesterday";
      freezeBtn.addEventListener("click", () => {
        if ((store.streakFreezes || 0) <= 0) return;
        store.streakFreezes -= 1;
        store.usedFreezeDates = [...(store.usedFreezeDates || []), yesterday];
        saveLearningStore();
        renderDashboardTab(panel);
      });
      heatHead.appendChild(freezeBtn);
    }
    heatCard.appendChild(heatHead);

    const heatScroll = document.createElement("div");
    heatScroll.className = "overflow-x-auto pb-1";
    const heatGrid = document.createElement("div");
    heatGrid.className = "inline-grid grid-flow-col grid-rows-7 gap-1 min-w-max";
    // Build 364 days ending today (52 weeks x 7 days)
    const startHeatKey = addDaysStr(today, -363);
    for (let i = 0; i < 364; i++) {
      const dk = addDaysStr(startHeatKey, i);
      const cnt = store.activityByDate[dk] || 0;
      const isFrozen = frozenSet.has(dk);
      let cellCls = "bg-[var(--content)] border border-[var(--border)]/50";
      if (isFrozen) cellCls = "bg-sky-500/70 border border-sky-400";
      else if (cnt >= 8) cellCls = "bg-emerald-500";
      else if (cnt >= 4) cellCls = "bg-emerald-500/75";
      else if (cnt >= 1) cellCls = "bg-emerald-500/40";
      const cell = document.createElement("div");
      cell.className = `w-2.5 h-2.5 rounded-[2px] ${cellCls}`;
      cell.title = isFrozen ? `${dk}: ❄️ Streak Freeze` : `${dk}: ${cnt} action(s)`;
      heatGrid.appendChild(cell);
    }
    heatScroll.appendChild(heatGrid);
    heatCard.appendChild(heatScroll);
    const legend = document.createElement("div");
    legend.className = "flex items-center justify-end gap-1.5 text-[10px] text-[var(--muted-foreground)]";
    legend.innerHTML = `<span>Less</span><span class="w-2.5 h-2.5 rounded-[2px] bg-[var(--content)] border border-[var(--border)]/50 inline-block"></span>`
      + `<span class="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/40 inline-block"></span>`
      + `<span class="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/75 inline-block"></span>`
      + `<span class="w-2.5 h-2.5 rounded-[2px] bg-emerald-500 inline-block"></span>`
      + `<span class="ml-2">❄️ Freeze</span><span class="w-2.5 h-2.5 rounded-[2px] bg-sky-500/70 inline-block"></span>`;
    heatCard.appendChild(legend);
    panel.appendChild(heatCard);

    // Weakest Topics Leaderboard
    const topicMap = new Map();
    for (const m of meta) {
      const rec = store.records[String(m.id)];
      if (!rec) continue;
      const score = rec.wrongCount * 2 + rec.peekCount + rec.luckyGuessCount + (rec.priorityCorrection ? 2 : 0);
      if (score <= 0) continue;
      const tName = m.topic || m.phase;
      const prev = topicMap.get(tName) || { topic: tName, score: 0, sampleId: m.id, misses: 0 };
      prev.score += score;
      prev.misses += rec.wrongCount + rec.peekCount + rec.luckyGuessCount;
      topicMap.set(tName, prev);
    }
    const weakestTopics = Array.from(topicMap.values()).sort((a, b) => b.score - a.score).slice(0, 8);

    const weakCard = document.createElement("div");
    weakCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    weakCard.innerHTML = `<div class="flex items-center justify-between gap-2 flex-wrap">`
      + `<h3 class="text-sm font-bold text-[var(--foreground)]">🔥 Weakest Topics (Smart Priority)</h3>`
      + `<span class="text-xs text-[var(--muted-foreground)]">Based on misses, peeks, and lucky guesses</span></div>`;

    if (weakestTopics.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-xs text-[var(--muted-foreground)]";
      empty.textContent = "No weak topics recorded yet! As you practice Daily or Practice questions, any misses, lucky guesses, or peeks show up here automatically.";
      weakCard.appendChild(empty);
    } else {
      const list = document.createElement("div");
      list.className = "grid grid-cols-1 sm:grid-cols-2 gap-2";
      weakestTopics.forEach((wt) => {
        const row = document.createElement("div");
        row.className = "p-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] flex items-center justify-between gap-2";
        const info = document.createElement("div");
        info.className = "min-w-0";
        info.innerHTML = `<div class="text-xs font-semibold text-[var(--foreground)] truncate">${escapeHtml(wt.topic)}</div>`
          + `<div class="text-[11px] text-[var(--muted-foreground)]">${wt.misses} flagged attempt(s)</div>`;
        const jumpBtn = document.createElement("button");
        jumpBtn.type = "button";
        jumpBtn.className = "shrink-0 text-xs font-semibold px-2.5 py-1 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer";
        jumpBtn.textContent = "Practice Topic →";
        jumpBtn.addEventListener("click", () => {
          hub.openPracticeProblem(wt.sampleId, { globalTopic: wt.topic });
        });
        row.appendChild(info);
        row.appendChild(jumpBtn);
        list.appendChild(row);
      });
      weakCard.appendChild(list);
    }
    panel.appendChild(weakCard);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderWeakSpotsTab(panel) {
    const hub = getHub();
    if (!hub) return;
    panel.innerHTML = "";

    const dueCount = getWeakSpotItems("due").length;
    const allCount = getWeakSpotItems("all").length;
    const prioCount = getWeakSpotItems("priority").length;

    const topCard = document.createElement("div");
    topCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    const headFlex = document.createElement("div");
    headFlex.className = "flex items-center justify-between gap-2 flex-wrap";
    headFlex.innerHTML = `<div><h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">🧠 Weak Spots &amp; SM-2 Spaced Repetition</h3>`
      + `<p class="text-xs text-[var(--muted-foreground)]">Unlimited retries stay active. Missed, guessed, or peeked items follow SM-2 scheduling (1d → 3d → 7d → 14d → 30d).</p></div>`;

    const ankiBtn = document.createElement("button");
    ankiBtn.type = "button";
    ankiBtn.id = "exportAnkiCsvBtn";
    ankiBtn.className = "text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] hover:opacity-90 transition cursor-pointer";
    ankiBtn.textContent = "⬇️ Export to Anki (.csv)";
    ankiBtn.addEventListener("click", () => exportWeakSpotsAnkiCsv(hub));
    headFlex.appendChild(ankiBtn);
    topCard.appendChild(headFlex);

    const filterRow = document.createElement("div");
    filterRow.className = "flex items-center gap-2 flex-wrap";
    [
      { key: "due", label: `Due Now (${dueCount})` },
      { key: "all", label: `All Flagged (${allCount})` },
      { key: "priority", label: `⚡ Priority Corrections (${prioCount})` }
    ].forEach((f) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `text-xs px-3 py-1 rounded-full border transition cursor-pointer ${
        weakFilter === f.key
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold"
          : "border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]"
      }`;
      btn.textContent = f.label;
      btn.addEventListener("click", () => {
        weakFilter = f.key;
        weakReviewQueue = getWeakSpotItems(weakFilter);
        weakReviewPos = 0;
        renderWeakSpotsTab(panel);
      });
      filterRow.appendChild(btn);
    });
    topCard.appendChild(filterRow);
    panel.appendChild(topCard);

    weakReviewQueue = getWeakSpotItems(weakFilter);
    if (weakReviewPos >= weakReviewQueue.length) weakReviewPos = 0;

    if (weakReviewQueue.length === 0) {
      const empty = document.createElement("div");
      empty.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 text-center space-y-2";
      empty.innerHTML = `<div class="text-base font-bold text-emerald-500">🎉 Queue Clear!</div>`
        + `<p class="text-xs text-[var(--muted-foreground)]">No weak spots match this filter right now. Keep practicing in Daily or Practice!</p>`;
      panel.appendChild(empty);
      return;
    }

    // Inline Review Runner for the active queued item (if Concept) or Coding quick jump
    const currentEntry = weakReviewQueue[weakReviewPos];
    const reviewBox = document.createElement("div");
    reviewBox.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4";
    panel.appendChild(reviewBox);
    renderWeakReviewRunner(reviewBox, currentEntry, panel);

    // Queue list below
    const listBox = document.createElement("div");
    listBox.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-2";
    listBox.innerHTML = `<div class="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Queue (${weakReviewQueue.length} item${weakReviewQueue.length === 1 ? "" : "s"})</div>`;

    weakReviewQueue.forEach((item, idx) => {
      const m = item.meta;
      const r = item.rec;
      const row = document.createElement("div");
      row.className = `p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
        idx === weakReviewPos ? "border-[var(--primary)] bg-[var(--content)]" : "border-[var(--border)] bg-[var(--background)]"
      }`;
      const tags = [];
      if (r.priorityCorrection) tags.push("⚡ Priority");
      if (r.wrongCount > 0) tags.push(`Missed ${r.wrongCount}x`);
      if (r.luckyGuessCount > 0) tags.push(`Guess ${r.luckyGuessCount}x`);
      if (r.peekCount > 0) tags.push(`Peeked ${r.peekCount}x`);
      tags.push(item.isDue ? "Due Now" : `Next: ${r.nextReviewDate}`);
      tags.push(`SM-2 ${r.intervalDays || 0}d • Ease ${(r.easeFactor || 2.5).toFixed(1)} • Streak ${r.reviewStreak}/2`);

      const left = document.createElement("div");
      left.className = "min-w-0";
      left.innerHTML = `<div class="text-xs font-bold text-[var(--foreground)] truncate">P${m.phase_num} • #${m.id}: ${escapeHtml(m.title)}</div>`
        + `<div class="text-[11px] text-[var(--muted-foreground)]">${tags.join(" • ")}</div>`;

      const right = document.createElement("div");
      right.className = "flex items-center gap-1.5 shrink-0";
      const revBtn = document.createElement("button");
      revBtn.type = "button";
      revBtn.className = "text-xs px-2.5 py-1 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold cursor-pointer";
      revBtn.textContent = "Review";
      revBtn.addEventListener("click", () => {
        weakReviewPos = idx;
        renderWeakSpotsTab(panel);
      });
      const masterBtn = document.createElement("button");
      masterBtn.type = "button";
      masterBtn.className = "text-xs px-2.5 py-1 rounded-md border border-emerald-500/40 text-emerald-500 font-semibold cursor-pointer";
      masterBtn.textContent = "✅ Mastered";
      masterBtn.addEventListener("click", () => {
        markMastered(m.id);
        renderWeakSpotsTab(panel);
      });
      right.appendChild(revBtn);
      right.appendChild(masterBtn);
      row.appendChild(left);
      row.appendChild(right);
      listBox.appendChild(row);
    });
    panel.appendChild(listBox);
  }

  async function exportWeakSpotsAnkiCsv(hub) {
    const items = getWeakSpotItems("all");
    if (!items.length) return;
    const csvCell = (val) => `"${String(val || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().replace(/"/g, '""')}"`;
    const rows = ["Front,Back,Tags"];
    for (const item of items) {
      const prob = await hub.ensureProblemLoaded(item.meta.id);
      if (!prob) continue;
      const front = `[#${prob.id} • ${prob.phase}] ${prob.title} — ${prob.prompt}`;
      let ans = prob.answer || prob.solution || "";
      if (prob.mode === "mcq") {
        const right = (prob.choices || []).find((c) => c.key === prob.correct_choice);
        ans = right ? `${right.key}. ${right.text}` : prob.correct_choice;
      }
      const back = `Answer: ${ans}${prob.takeaway ? " | Takeaway: " + prob.takeaway : ""}`;
      const tags = `de_hub phase_${prob.phase_num} ${prob.difficulty.toLowerCase()} ${(prob.topic || "").replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase()}`;
      rows.push([csvCell(front), csvCell(back), csvCell(tags)].join(","));
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `de-hub-weak-spots-anki-${todayStr()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function renderWeakReviewRunner(container, entry, parentPanel) {
    const hub = getHub();
    const { meta, rec, isDue } = entry;
    container.innerHTML = `<div class="text-xs text-[var(--muted-foreground)]">Loading Problem #${meta.id}...</div>`;
    const prob = await hub.ensureProblemLoaded(meta.id);
    if (!prob) return;

    container.innerHTML = "";
    const topBar = document.createElement("div");
    topBar.className = "flex items-center justify-between gap-2 flex-wrap border-b border-[var(--border)] pb-3";
    topBar.innerHTML = `<div class="space-y-1"><div class="flex items-center gap-1.5 flex-wrap">`
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)]">${escapeHtml(prob.phase)}</span>`
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded border border-[var(--border)] ${hub.getDifficultyStyle(prob.difficulty)}">${prob.difficulty}</span>`
      + (rec.priorityCorrection ? `<span class="text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/40">⚡ Priority Correction</span>` : "")
      + `<span class="text-xs text-[var(--muted-foreground)]">Streak ${rec.reviewStreak}/2 • ${isDue ? "Due Now" : "Next: " + rec.nextReviewDate}</span>`
      + `</div><h4 class="text-base font-bold text-[var(--foreground)]">Problem #${prob.id}: ${escapeHtml(prob.title)}</h4></div>`;

    const navBtns = document.createElement("div");
    navBtns.className = "flex items-center gap-1.5";
    const openPracBtn = document.createElement("button");
    openPracBtn.type = "button";
    openPracBtn.className = "text-xs px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer";
    openPracBtn.textContent = "Open in Practice →";
    openPracBtn.addEventListener("click", () => hub.openPracticeProblem(prob.id));

    const masterBtn = document.createElement("button");
    masterBtn.type = "button";
    masterBtn.className = "text-xs px-2.5 py-1.5 rounded-lg border border-emerald-500/40 text-emerald-500 font-semibold cursor-pointer";
    masterBtn.textContent = "✅ Mark Mastered";
    masterBtn.addEventListener("click", () => {
      markMastered(prob.id);
      renderWeakSpotsTab(parentPanel);
    });
    navBtns.appendChild(openPracBtn);
    navBtns.appendChild(masterBtn);
    topBar.appendChild(navBtns);
    container.appendChild(topBar);

    const promptDiv = document.createElement("div");
    promptDiv.className = "text-sm text-[var(--foreground)] leading-relaxed space-y-2";
    promptDiv.innerHTML = prob.prompt;
    container.appendChild(promptDiv);

    if (hub.getCategory(prob) === "coding") {
      const note = document.createElement("div");
      note.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--muted-foreground)] flex items-center justify-between gap-2 flex-wrap";
      note.innerHTML = `<span>Coding weak spots open directly in the Practice Coding Gym (with Reorder / Fill Blanks / Live WASM).</span>`;
      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "text-xs px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold cursor-pointer";
      goBtn.textContent = "Launch Coding Fix →";
      goBtn.addEventListener("click", () => hub.openPracticeProblem(prob.id));
      note.appendChild(goBtn);
      container.appendChild(note);
      return;
    }

    let selectedAns = "";
    const ansArea = document.createElement("div");
    ansArea.className = "space-y-2";

    if (prob.mode === "mcq") {
      const redrawOpts = () => {
        ansArea.innerHTML = "";
        (prob.choices || []).forEach((ch) => {
          const sel = selectedAns === ch.key;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `w-full text-left p-3 rounded-lg border transition cursor-pointer flex items-start gap-2.5 ${
            sel ? "border-[var(--primary)] bg-[var(--content)] ring-2 ring-[var(--primary)]/30" : "border-[var(--border)] bg-[var(--background)] hover:bg-[var(--content)]"
          }`;
          btn.innerHTML = `<span class="shrink-0 w-6 h-6 rounded flex items-center justify-center text-xs font-bold border ${
            sel ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--secondary)] border-[var(--border)]"
          }">${ch.key}</span><span class="text-sm">${escapeHtml(ch.text)}</span>`;
          btn.addEventListener("click", () => {
            selectedAns = ch.key;
            redrawOpts();
          });
          ansArea.appendChild(btn);
        });
      };
      redrawOpts();
    } else {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = "Type concept term...";
      inp.className = "w-full text-base sm:text-sm p-3 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)]";
      inp.addEventListener("input", () => { selectedAns = inp.value; });
      ansArea.appendChild(inp);
    }
    container.appendChild(ansArea);

    const confBar = document.createElement("div");
    confBar.id = "weakConfidenceBar";
    confBar.className = "flex items-center gap-1.5 flex-wrap";
    container.appendChild(confBar);
    renderConfidenceBar("weak", "weakConfidenceBar", prob.id);

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "min-h-[42px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-semibold cursor-pointer";
    checkBtn.textContent = "✓ Check Spaced Review";
    checkBtn.addEventListener("click", async () => {
      const res = await hub.checkConceptAnswer(prob, selectedAns);
      if (!res.ok) {
        hub.openResultModal({ status: "warning", title: "⚠️ Answer Required", subtitle: `Weak Spot #${prob.id}`, remark: res.feedback, canAdvance: false });
        return;
      }
      const conf = getConfidence("weak");
      const { noteSuffix } = recordAttempt({ prob, correct: res.correct, confidence: conf, source: "weak_review" });
      if (res.correct) {
        hub.getSolvedMap()[prob.id] = true;
        hub.saveState();
      }
      hub.openResultModal({
        status: res.correct ? "correct" : "incorrect",
        title: res.correct ? "✅ Review Passed!" : "❌ Needs Another Review",
        subtitle: `Weak Spot #${prob.id}`,
        remark: `${res.feedback}${noteSuffix ? " — " + noteSuffix : ""}`,
        detailLabel: prob.takeaway ? "💡 Takeaway" : "",
        detailText: prob.takeaway || "",
        canAdvance: res.correct && getWeakSpotItems(weakFilter).length > 0,
        nextLabel: "Next Weak Spot →",
        onNext: () => renderWeakSpotsTab(parentPanel)
      });
      renderWeakSpotsTab(parentPanel);
    });
    container.appendChild(checkBtn);
  }

  // ==================== 6. RAPID FLASHCARDS & CONTRAST MODE ====================
  function rebuildFlashDeck() {
    const hub = getHub();
    if (!hub) return;
    const meta = hub.getMeta().filter((m) => hub.getCategory(m) === "concept");
    const weakSet = new Set(getWeakSpotItems("all").map((x) => x.meta.id));
    flashDeck = meta.filter((m) => {
      if (flashPhaseFilter !== "All" && String(m.phase_num) !== flashPhaseFilter) return false;
      if (flashDiffFilter !== "All" && m.difficulty !== flashDiffFilter) return false;
      if (flashOnlyWeak && !weakSet.has(m.id)) return false;
      if (flashMode === "contrast" && m.mode !== "mcq") return false;
      return true;
    });
    flashIdx = 0;
    flashFlipped = false;
  }

  async function renderFlashcardsTab(panel) {
    const hub = getHub();
    if (!hub) return;
    if (flashDeck.length === 0) rebuildFlashDeck();

    panel.innerHTML = "";
    const controls = document.createElement("div");
    controls.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-2";

    const filters = document.createElement("div");
    filters.className = "flex flex-wrap items-center gap-2";

    const phSel = document.createElement("select");
    phSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]";
    phSel.innerHTML = `<option value="All">All Phases</option>`
      + [1, 2, 3, 4, 5].map((n) => `<option value="${n}">Phase ${n}</option>`).join("");
    phSel.value = flashPhaseFilter;
    phSel.addEventListener("change", () => {
      flashPhaseFilter = phSel.value;
      rebuildFlashDeck();
      renderFlashcardsTab(panel);
    });

    const diffSel = document.createElement("select");
    diffSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]";
    diffSel.innerHTML = `<option value="All">All Difficulties</option><option value="Easy">Easy</option><option value="Medium">Medium</option><option value="Hard">Hard</option>`;
    diffSel.value = flashDiffFilter;
    diffSel.addEventListener("change", () => {
      flashDiffFilter = diffSel.value;
      rebuildFlashDeck();
      renderFlashcardsTab(panel);
    });

    const modeSel = document.createElement("select");
    modeSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]";
    modeSel.innerHTML = `<option value="recall">🧠 Concept Recall</option><option value="contrast">⚔️ Why Options Fail (Contrast)</option>`;
    modeSel.value = flashMode;
    modeSel.addEventListener("change", () => {
      flashMode = modeSel.value;
      rebuildFlashDeck();
      renderFlashcardsTab(panel);
    });

    const weakBtn = document.createElement("button");
    weakBtn.type = "button";
    weakBtn.className = `text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer ${
      flashOnlyWeak ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold" : "border-[var(--border)] bg-[var(--content)]"
    }`;
    weakBtn.textContent = "🧠 Weak Only";
    weakBtn.addEventListener("click", () => {
      flashOnlyWeak = !flashOnlyWeak;
      rebuildFlashDeck();
      renderFlashcardsTab(panel);
    });

    const shufBtn = document.createElement("button");
    shufBtn.type = "button";
    shufBtn.className = "text-xs px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--secondary)] cursor-pointer";
    shufBtn.textContent = "🔀 Shuffle";
    shufBtn.addEventListener("click", () => {
      flashDeck = seededShuffle(flashDeck, Date.now() % 10000);
      flashIdx = 0;
      flashFlipped = false;
      renderFlashcardsTab(panel);
    });

    filters.appendChild(phSel);
    filters.appendChild(diffSel);
    filters.appendChild(modeSel);
    filters.appendChild(weakBtn);
    filters.appendChild(shufBtn);
    controls.appendChild(filters);

    const countSpan = document.createElement("span");
    countSpan.className = "text-xs text-[var(--muted-foreground)] font-medium";
    countSpan.textContent = flashDeck.length > 0 ? `Card ${flashIdx + 1} / ${flashDeck.length}` : "0 matching cards";
    controls.appendChild(countSpan);
    panel.appendChild(controls);

    if (flashDeck.length === 0) {
      const empty = document.createElement("div");
      empty.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 text-center text-xs text-[var(--muted-foreground)]";
      empty.textContent = "No flashcards match this filter (e.g., disable Weak Only or choose All Phases).";
      panel.appendChild(empty);
      return;
    }

    const meta = flashDeck[flashIdx];
    const cardHost = document.createElement("div");
    cardHost.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 space-y-4 shadow-sm";
    panel.appendChild(cardHost);

    const prob = await hub.ensureProblemLoaded(meta.id);
    if (!prob) return;

    const header = document.createElement("div");
    header.className = "flex items-center justify-between gap-2 flex-wrap border-b border-[var(--border)] pb-3";
    header.innerHTML = `<div class="flex items-center gap-1.5 flex-wrap">`
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)]">Phase ${prob.phase_num}</span>`
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded border border-[var(--border)] ${hub.getDifficultyStyle(prob.difficulty)}">${prob.difficulty}</span>`
      + (prob.topic ? `<span class="text-xs px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--content)]">${escapeHtml(prob.topic)}</span>` : "")
      + `</div><span class="text-xs text-[var(--muted-foreground)]">#${prob.id}</span>`;
    cardHost.appendChild(header);

    const titleEl = document.createElement("h4");
    titleEl.className = "text-base font-bold text-[var(--foreground)]";
    titleEl.textContent = prob.title;
    cardHost.appendChild(titleEl);

    const frontPrompt = document.createElement("div");
    frontPrompt.className = "text-sm text-[var(--foreground)] leading-relaxed space-y-2";
    frontPrompt.innerHTML = prob.prompt;
    cardHost.appendChild(frontPrompt);

    if (flashMode === "contrast" && prob.mode === "mcq") {
      const list = document.createElement("div");
      list.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-1.5 text-xs";
      list.innerHTML = `<div class="font-semibold text-[var(--muted-foreground)] uppercase">Diagnose Each Option Before Flipping:</div>`
        + (prob.choices || []).map((c) => `<div><strong>${c.key}.</strong> ${escapeHtml(c.text)}</div>`).join("");
      cardHost.appendChild(list);
    }

    const flipBtn = document.createElement("button");
    flipBtn.type = "button";
    flipBtn.className = "w-full min-h-[42px] px-4 py-2 rounded-lg bg-[var(--secondary)] border border-[var(--border)] text-sm font-semibold cursor-pointer hover:opacity-90";
    flipBtn.textContent = flashFlipped ? "🙈 Hide Answer" : "🃏 Flip Card to Reveal Answer & Contrast";
    flipBtn.addEventListener("click", () => {
      flashFlipped = !flashFlipped;
      renderFlashcardsTab(panel);
    });
    cardHost.appendChild(flipBtn);

    if (flashFlipped) {
      const back = document.createElement("div");
      back.className = "p-4 rounded-xl bg-[var(--content)] border border-emerald-500/40 space-y-3";
      const rightText = prob.mode === "mcq"
        ? (() => {
            const obj = (prob.choices || []).find((c) => c.key === prob.correct_choice);
            return obj ? `${obj.key}. ${obj.text}` : prob.correct_choice;
          })()
        : prob.answer;
      back.innerHTML = `<div><div class="text-xs font-bold uppercase text-emerald-500">✅ Answer</div><div class="text-sm font-semibold mt-0.5">${escapeHtml(rightText)}</div></div>`
        + (prob.takeaway ? `<div><div class="text-xs font-bold uppercase text-[var(--muted-foreground)]">💡 Golden Takeaway</div><div class="text-xs sm:text-sm mt-0.5">${escapeHtml(prob.takeaway)}</div></div>` : "");

      if (prob.mode === "mcq" && prob.choice_analysis) {
        const ca = document.createElement("div");
        ca.className = "space-y-1.5 pt-1 border-t border-[var(--border)]";
        ca.innerHTML = `<div class="text-xs font-bold uppercase text-[var(--muted-foreground)]">⚔️ Why Options Work or Fail</div>`;
        (prob.choices || []).forEach((c) => {
          const isRight = c.key === prob.correct_choice;
          const d = document.createElement("div");
          d.className = `text-xs p-2 rounded border ${isRight ? "border-emerald-500/40 bg-[var(--card)]" : "border-[var(--border)] bg-[var(--card)]"}`;
          d.innerHTML = `<strong class="${isRight ? "text-emerald-500" : "text-rose-500"}">${isRight ? "✅" : "❌"} ${c.key}:</strong> ${escapeHtml(prob.choice_analysis[c.key] || "")}`;
          ca.appendChild(d);
        });
        back.appendChild(ca);
      }
      cardHost.appendChild(back);

      const rateRow = document.createElement("div");
      rateRow.className = "grid grid-cols-3 gap-2 pt-1";
      [
        { key: "again", label: "🔁 Again (Queue)", cls: "border-rose-500/40 text-rose-500 bg-rose-500/10" },
        { key: "hard", label: "🤔 Hard (1d)", cls: "border-amber-500/40 text-amber-500 bg-amber-500/10" },
        { key: "easy", label: "✅ Easy (Got It)", cls: "border-emerald-500/40 text-emerald-500 bg-emerald-500/10" }
      ].forEach((rb) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `min-h-[42px] px-2 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${rb.cls}`;
        btn.textContent = rb.label;
        btn.addEventListener("click", () => {
          store.flashcards.totalReviewed += 1;
          store.flashcards.lastSessionDate = todayStr();
          if (rb.key === "again") {
            recordAttempt({ prob, correct: false, source: "flashcard" });
          } else if (rb.key === "hard") {
            recordAttempt({ prob, correct: true, confidence: "guess", source: "flashcard" });
          } else {
            recordAttempt({ prob, correct: true, confidence: "certain", source: "flashcard_easy" });
            hub.getSolvedMap()[prob.id] = true;
            hub.saveState();
          }
          flashIdx = (flashIdx + 1) % flashDeck.length;
          flashFlipped = false;
          renderFlashcardsTab(panel);
        });
        rateRow.appendChild(btn);
      });
      cardHost.appendChild(rateRow);
    }
  }

  // ==================== 7. INTERLEAVED 5-MIN SMART SPRINT ====================
  function buildSprintSet(length = 5) {
    const hub = getHub();
    const meta = hub.getMeta();
    const chosen = [];
    const chosenIds = new Set();

    // 1. Up to 2 due Weak Spots first
    const dueWeak = getWeakSpotItems("due");
    for (const item of dueWeak) {
      if (item.meta.category === "concept" && !chosenIds.has(item.meta.id)) {
        chosen.push(item.meta);
        chosenIds.add(item.meta.id);
        if (chosen.length >= 2) break;
      }
    }

    // 2. Interleave concepts across different phases until length - 1
    const conceptTarget = length - 1;
    const conceptsByPhase = [1, 2, 3, 4, 5].map((ph) =>
      seededShuffle(meta.filter((m) => m.phase_num === ph && hub.getCategory(m) === "concept"), Date.now() + ph * 17)
    );
    let cursor = 0;
    while (chosen.length < conceptTarget && cursor < 25) {
      const phBucket = conceptsByPhase[cursor % 5];
      const pick = phBucket.find((m) => !chosenIds.has(m.id));
      if (pick) {
        chosen.push(pick);
        chosenIds.add(pick.id);
      }
      cursor += 1;
    }

    // 3. Final item: 1 Coding problem (prioritize unsolved or weak coding problem)
    const codingPool = seededShuffle(meta.filter((m) => hub.getCategory(m) === "coding" && !chosenIds.has(m.id)), Date.now() + 99);
    const solvedMap = hub.getSolvedMap();
    const codingPick = codingPool.find((m) => !solvedMap[m.id]) || codingPool[0];
    if (codingPick) {
      chosen.push(codingPick);
      chosenIds.add(codingPick.id);
    }

    return chosen;
  }

  function formatSec(sec) {
    const s = Math.max(0, sec);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function renderSprintTab(panel) {
    const hub = getHub();
    if (!hub) return;
    panel.innerHTML = "";

    if (!sprintState) {
      if (sprintTimerId) {
        clearInterval(sprintTimerId);
        sprintTimerId = null;
      }
      const launcher = document.createElement("div");
      launcher.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 space-y-4";
      launcher.innerHTML = `<div class="space-y-1">`
        + `<h3 class="text-base font-bold text-[var(--foreground)]">⚡ Interleaved 5-Min Smart Sprint</h3>`
        + `<p class="text-xs sm:text-sm text-[var(--muted-foreground)]">Avoids autopilot by mixing Weak Spots + Concepts across Phases 1–5 + 1 Coding Scaffold/Live drill in a single focused sprint.</p>`
        + `</div>`;
      const btnRow = document.createElement("div");
      btnRow.className = "flex flex-wrap gap-2.5";
      [
        { len: 5, secs: 300, label: "🚀 Start 5-Question Sprint (5 min)" },
        { len: 8, secs: 480, label: "🔥 Start 8-Question Sprint (8 min)" }
      ].forEach((cfg) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "min-h-[42px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs sm:text-sm font-semibold cursor-pointer hover:opacity-90";
        b.textContent = cfg.label;
        b.addEventListener("click", () => {
          const items = buildSprintSet(cfg.len);
          sprintState = {
            items,
            idx: 0,
            totalSecs: cfg.secs,
            remainingSecs: cfg.secs,
            paused: false,
            hideTimer: false,
            results: {}, // id -> true/false
            answers: {},
            finished: false
          };
          if (sprintTimerId) clearInterval(sprintTimerId);
          sprintTimerId = setInterval(() => {
            if (!sprintState || sprintState.paused || sprintState.finished) return;
            sprintState.remainingSecs = Math.max(0, sprintState.remainingSecs - 1);
            const tEl = document.getElementById("sprintTimerReadout");
            if (tEl) tEl.textContent = sprintState.hideTimer ? "Hidden" : formatSec(sprintState.remainingSecs);
          }, 1000);
          renderSprintTab(panel);
        });
        btnRow.appendChild(b);
      });
      launcher.appendChild(btnRow);
      panel.appendChild(launcher);
      return;
    }

    if (sprintState.finished) {
      if (sprintTimerId) {
        clearInterval(sprintTimerId);
        sprintTimerId = null;
      }
      const total = sprintState.items.length;
      const correctCount = sprintState.items.filter((m) => sprintState.results[m.id] === true).length;
      const usedSecs = sprintState.totalSecs - sprintState.remainingSecs;
      const sumCard = document.createElement("div");
      sumCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 space-y-4";
      sumCard.innerHTML = `<h3 class="text-base font-bold text-emerald-500">🎉 Sprint Complete!</h3>`
        + `<div class="text-sm text-[var(--foreground)]">Score: <strong>${correctCount} / ${total}</strong> (${Math.round((correctCount / Math.max(1, total)) * 100)}%) • Time used: <strong>${formatSec(usedSecs)}</strong></div>`
        + `<div class="text-xs text-[var(--muted-foreground)]">Any missed items were automatically queued in 🧠 Weak Spots for spaced review.</div>`;
      const againBtn = document.createElement("button");
      againBtn.type = "button";
      againBtn.className = "min-h-[40px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer";
      againBtn.textContent = "Back to Sprint Launcher";
      againBtn.addEventListener("click", () => {
        sprintState = null;
        renderSprintTab(panel);
      });
      sumCard.appendChild(againBtn);
      panel.appendChild(sumCard);
      return;
    }

    // Active Sprint Header & Stepper
    const header = document.createElement("div");
    header.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-3.5 space-y-3";
    const topRow = document.createElement("div");
    topRow.className = "flex items-center justify-between gap-2 flex-wrap";
    topRow.innerHTML = `<div class="text-xs font-bold text-[var(--foreground)]">⚡ Interleaved Sprint • Question ${sprintState.idx + 1} / ${sprintState.items.length}</div>`;
    const timerBox = document.createElement("div");
    timerBox.className = "flex items-center gap-1.5";
    const tReadout = document.createElement("span");
    tReadout.id = "sprintTimerReadout";
    tReadout.className = "text-xs font-mono font-bold px-2.5 py-1 rounded bg-[var(--content)] border border-[var(--border)]";
    tReadout.textContent = sprintState.hideTimer ? "Hidden" : formatSec(sprintState.remainingSecs);

    const pauseBtn = document.createElement("button");
    pauseBtn.type = "button";
    pauseBtn.className = "text-xs px-2 py-1 rounded border border-[var(--border)] bg-[var(--secondary)] cursor-pointer";
    pauseBtn.textContent = sprintState.paused ? "▶ Resume" : "⏸ Pause";
    pauseBtn.addEventListener("click", () => {
      sprintState.paused = !sprintState.paused;
      pauseBtn.textContent = sprintState.paused ? "▶ Resume" : "⏸ Pause";
    });

    const hideBtn = document.createElement("button");
    hideBtn.type = "button";
    hideBtn.className = "text-xs px-2 py-1 rounded border border-[var(--border)] bg-[var(--secondary)] cursor-pointer";
    hideBtn.textContent = sprintState.hideTimer ? "👁️ Show" : "🙈 Hide";
    hideBtn.addEventListener("click", () => {
      sprintState.hideTimer = !sprintState.hideTimer;
      tReadout.textContent = sprintState.hideTimer ? "Hidden" : formatSec(sprintState.remainingSecs);
      hideBtn.textContent = sprintState.hideTimer ? "👁️ Show" : "🙈 Hide";
    });

    const endBtn = document.createElement("button");
    endBtn.type = "button";
    endBtn.className = "text-xs px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer";
    endBtn.textContent = "Finish Sprint";
    endBtn.addEventListener("click", () => {
      const total = sprintState.items.length;
      const correctCount = sprintState.items.filter((m) => sprintState.results[m.id] === true).length;
      store.sprints.completed += 1;
      store.sprints.totalCorrect += correctCount;
      store.sprints.totalQuestions += total;
      saveLearningStore();
      sprintState.finished = true;
      renderSprintTab(panel);
    });

    timerBox.appendChild(tReadout);
    timerBox.appendChild(pauseBtn);
    timerBox.appendChild(hideBtn);
    timerBox.appendChild(endBtn);
    topRow.appendChild(timerBox);
    header.appendChild(topRow);

    const pills = document.createElement("div");
    pills.className = "flex flex-wrap gap-1.5";
    sprintState.items.forEach((m, i) => {
      const r = sprintState.results[m.id];
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `text-xs px-2.5 py-1 rounded-md border cursor-pointer ${
        i === sprintState.idx ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-bold" : "border-[var(--border)] bg-[var(--content)]"
      }`;
      const icon = r === true ? " ✅" : (r === false ? " ❌" : "");
      pill.textContent = `Q${i + 1} (P${m.phase_num} ${hub.getCategory(m) === "coding" ? "💻" : "🧠"})${icon}`;
      pill.addEventListener("click", () => {
        sprintState.idx = i;
        renderSprintTab(panel);
      });
      pills.appendChild(pill);
    });
    header.appendChild(pills);
    panel.appendChild(header);

    const workCard = document.createElement("div");
    workCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4";
    panel.appendChild(workCard);
    renderSprintQuestion(workCard, sprintState.items[sprintState.idx], panel);
  }

  async function renderSprintQuestion(container, meta, parentPanel) {
    const hub = getHub();
    container.innerHTML = `<div class="text-xs text-[var(--muted-foreground)]">Loading Question #${meta.id}...</div>`;
    const prob = await hub.ensureProblemLoaded(meta.id);
    if (!prob || !sprintState || sprintState.finished) return;

    container.innerHTML = "";
    const isCoding = hub.getCategory(prob) === "coding";
    const head = document.createElement("div");
    head.className = "flex items-center justify-between gap-2 flex-wrap border-b border-[var(--border)] pb-3";
    head.innerHTML = `<div class="space-y-1"><div class="flex items-center gap-1.5 flex-wrap">`
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)]">${escapeHtml(prob.phase)}</span>`
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded border border-[var(--border)] ${hub.getDifficultyStyle(prob.difficulty)}">${prob.difficulty}</span>`
      + `</div><h4 class="text-base font-bold text-[var(--foreground)]">Problem #${prob.id}: ${escapeHtml(prob.title)}</h4></div>`;
    container.appendChild(head);

    const prompt = document.createElement("div");
    prompt.className = "text-sm text-[var(--foreground)] leading-relaxed space-y-2";
    prompt.innerHTML = prob.prompt;
    container.appendChild(prompt);

    if (!isCoding) {
      const ansArea = document.createElement("div");
      ansArea.className = "space-y-2";
      if (prob.mode === "mcq") {
        const redraw = () => {
          ansArea.innerHTML = "";
          const selKey = sprintState.answers[prob.id] || "";
          (prob.choices || []).forEach((ch) => {
            const sel = selKey === ch.key;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer ${
              sel ? "border-[var(--primary)] bg-[var(--content)] ring-2 ring-[var(--primary)]/30" : "border-[var(--border)] bg-[var(--background)]"
            }`;
            btn.innerHTML = `<span class="shrink-0 w-6 h-6 rounded flex items-center justify-center text-xs font-bold border ${
              sel ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--secondary)] border-[var(--border)]"
            }">${ch.key}</span><span class="text-sm">${escapeHtml(ch.text)}</span>`;
            btn.addEventListener("click", () => {
              sprintState.answers[prob.id] = ch.key;
              redraw();
            });
            ansArea.appendChild(btn);
          });
        };
        redraw();
      } else {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.value = sprintState.answers[prob.id] || "";
        inp.placeholder = "Type concept term...";
        inp.className = "w-full text-base sm:text-sm p-3 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)]";
        inp.addEventListener("input", () => { sprintState.answers[prob.id] = inp.value; });
        ansArea.appendChild(inp);
      }
      container.appendChild(ansArea);

      const confBar = document.createElement("div");
      confBar.id = "sprintConfidenceBar";
      confBar.className = "flex items-center gap-1.5 flex-wrap";
      container.appendChild(confBar);
      renderConfidenceBar("sprint", "sprintConfidenceBar", prob.id);

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "min-h-[42px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-semibold cursor-pointer";
      checkBtn.textContent = "✓ Check Sprint Question";
      checkBtn.addEventListener("click", async () => {
        const res = await hub.checkConceptAnswer(prob, sprintState.answers[prob.id] || "");
        if (!res.ok) {
          hub.openResultModal({ status: "warning", title: "⚠️ Answer Required", subtitle: `Sprint #${prob.id}`, remark: res.feedback, canAdvance: false });
          return;
        }
        sprintState.results[prob.id] = res.correct;
        const { noteSuffix } = recordAttempt({ prob, correct: res.correct, confidence: getConfidence("sprint"), source: "sprint" });
        if (res.correct) {
          hub.getSolvedMap()[prob.id] = true;
          hub.saveState();
        }
        const hasNext = sprintState.idx < sprintState.items.length - 1;
        hub.openResultModal({
          status: res.correct ? "correct" : "incorrect",
          title: res.correct ? "✅ Correct!" : "❌ Incorrect",
          subtitle: `Sprint Q${sprintState.idx + 1}/${sprintState.items.length}`,
          remark: `${res.feedback}${noteSuffix ? " — " + noteSuffix : ""}`,
          canAdvance: res.correct && hasNext,
          nextLabel: hasNext ? `Next (Q${sprintState.idx + 2}) →` : "Next →",
          onNext: () => {
            sprintState.idx += 1;
            renderSprintTab(parentPanel);
          }
        });
        renderSprintTab(parentPanel);
      });
      container.appendChild(checkBtn);
      return;
    }

    // Coding inside Sprint (supports Reorder / Blanks / Scratch + Live WASM)
    hub.ensurePyodideReady().catch(() => {});
    const ioBox = document.createElement("div");
    ioBox.className = "grid grid-cols-1 sm:grid-cols-2 gap-3";
    ioBox.innerHTML = `<div class="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]"><div class="text-[11px] font-semibold uppercase text-[var(--muted-foreground)] mb-1">📥 Given Input</div><pre class="text-xs font-mono whitespace-pre-wrap">${escapeHtml(prob.givenInput)}</pre></div>`
      + `<div class="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]"><div class="text-[11px] font-semibold uppercase text-[var(--muted-foreground)] mb-1">🎯 Expected Output</div><pre class="text-xs font-mono whitespace-pre-wrap">${escapeHtml(prob.expectedOutput)}</pre></div>`;
    container.appendChild(ioBox);

    const modeBar = document.createElement("div");
    modeBar.id = "sprintCodingModeBar";
    modeBar.className = "flex items-center gap-1.5 flex-wrap";
    container.appendChild(modeBar);

    const edSec = document.createElement("div");
    edSec.id = "sprintCodeEditorSection";
    edSec.className = "space-y-2";
    const helperBar = document.createElement("div");
    helperBar.id = "sprintMobileHelperBar";
    helperBar.className = "flex items-center gap-1.5 overflow-x-auto pb-1";
    const ed = document.createElement("textarea");
    ed.id = "sprintCodeEditor";
    ed.rows = 8;
    ed.spellcheck = false;
    ed.value = sprintState.answers[prob.id] || "";
    ed.placeholder = "Type your solution or switch to 🧩 Reorder / 🩹 Fill Blanks above...";
    ed.className = "w-full font-mono text-base sm:text-xs p-3 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)]";
    ed.addEventListener("input", () => { sprintState.answers[prob.id] = ed.value; });
    const runScratchBtn = document.createElement("button");
    runScratchBtn.type = "button";
    runScratchBtn.className = "min-h-[42px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-semibold cursor-pointer";
    runScratchBtn.textContent = "▶ Run & Verify Coding Sprint";
    runScratchBtn.addEventListener("click", async () => {
      const orig = runScratchBtn.textContent;
      runScratchBtn.disabled = true;
      runScratchBtn.textContent = "⏳ Running WASM...";
      try {
        const res = await hub.runCodingVerification(prob, ed.value);
        const actual = (res.output || "").trim().replace(/\r\n/g, "\n");
        const expected = String(prob.expectedOutput || "").trim().replace(/\r\n/g, "\n");
        const ok = res.ok && (res.mode === "offline" || actual === expected);
        sprintState.results[prob.id] = ok;
        recordAttempt({ prob, correct: ok, confidence: getConfidence("sprint"), source: "sprint" });
        if (ok) {
          hub.getSolvedMap()[prob.id] = true;
          hub.saveState();
        }
        hub.openResultModal({
          status: ok ? "correct" : "incorrect",
          title: ok ? "✅ Sprint Coding Solved!" : "❌ Output / Execution Error",
          subtitle: `Sprint Coding #${prob.id}`,
          remark: res.error || (ok ? "Matches expected output!" : "Output differs from expected."),
          showCompare: true,
          actualText: res.output || res.error || "",
          expectedText: prob.expectedOutput,
          canAdvance: false
        });
        renderSprintTab(parentPanel);
      } finally {
        runScratchBtn.disabled = false;
        runScratchBtn.textContent = orig;
      }
    });
    edSec.appendChild(helperBar);
    edSec.appendChild(ed);
    edSec.appendChild(runScratchBtn);
    container.appendChild(edSec);

    const spBlanks = document.createElement("div");
    spBlanks.id = "sprintBlanksPanel";
    spBlanks.className = "hidden space-y-3";
    const spParsons = document.createElement("div");
    spParsons.id = "sprintParsonsPanel";
    spParsons.className = "hidden space-y-3";
    const spTrace = document.createElement("div");
    spTrace.id = "sprintTracePanel";
    spTrace.className = "hidden space-y-3";
    container.appendChild(spBlanks);
    container.appendChild(spParsons);
    container.appendChild(spTrace);

    renderMobileHelperBar("sprintMobileHelperBar", "sprintCodeEditor", prob.mode);
    currentCodingMode = "scratch";
    renderCodingScaffoldForProblem({
      prob,
      modeBarId: "sprintCodingModeBar",
      editorSectionId: "sprintCodeEditorSection",
      blanksPanelId: "sprintBlanksPanel",
      parsonsPanelId: "sprintParsonsPanel",
      tracePanelId: "sprintTracePanel",
      runVerifyBtnId: null,
      hideExpectedCardOnTrace: false,
      source: "sprint",
      onSolved: (p) => {
        if (sprintState) sprintState.results[p.id] = true;
        hub.getSolvedMap()[p.id] = true;
        hub.saveState();
      }
    });
  }

  // ==================== 8. MY FEYNMAN NOTES LIBRARY ====================
  let notesSearch = "";

  function renderNotesTab(panel) {
    const hub = getHub();
    if (!hub) return;
    panel.innerHTML = "";

    const header = document.createElement("div");
    header.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-2.5";
    header.innerHTML = `<h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">📝 My Feynman Study Notes</h3>`
      + `<p class="text-xs text-[var(--muted-foreground)]">Your 1-sentence personal explanations across Daily &amp; Practice. Included automatically in JSON Backup.</p>`;

    const searchInp = document.createElement("input");
    searchInp.type = "search";
    searchInp.value = notesSearch;
    searchInp.placeholder = "Search your notes by keyword, phase, or problem title...";
    searchInp.className = "w-full sm:w-96 text-base sm:text-xs px-3 py-2 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)]";
    searchInp.addEventListener("input", () => {
      notesSearch = searchInp.value;
      drawList();
    });
    header.appendChild(searchInp);
    panel.appendChild(header);

    const listWrap = document.createElement("div");
    listWrap.className = "space-y-2.5";
    panel.appendChild(listWrap);

    const drawList = () => {
      listWrap.innerHTML = "";
      const q = notesSearch.trim().toLowerCase();
      const ids = Object.keys(store.notes).sort((a, b) => Number(a) - Number(b));
      const matched = ids.filter((id) => {
        const meta = hub.getMetaById(Number(id));
        const txt = store.notes[id] || "";
        if (!q) return true;
        const hay = `${id} ${meta ? meta.title + " " + (meta.topic || "") + " " + meta.phase : ""} ${txt}`.toLowerCase();
        return hay.includes(q);
      });

      if (matched.length === 0) {
        const empty = document.createElement("div");
        empty.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 text-center text-xs text-[var(--muted-foreground)]";
        empty.textContent = ids.length === 0
          ? "You haven't written any Feynman notes yet! Open any Daily or Practice question and click '📝 My Feynman Note'."
          : "No notes match that search query.";
        listWrap.appendChild(empty);
        return;
      }

      matched.forEach((id) => {
        const numId = Number(id);
        const meta = hub.getMetaById(numId);
        const card = document.createElement("div");
        card.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-2";
        const top = document.createElement("div");
        top.className = "flex items-center justify-between gap-2 flex-wrap";
        top.innerHTML = `<div class="text-xs font-bold text-[var(--foreground)]">Problem #${id}${meta ? `: ${escapeHtml(meta.title)} (P${meta.phase_num})` : ""}</div>`;
        const btns = document.createElement("div");
        btns.className = "flex items-center gap-1.5";
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "text-xs px-2.5 py-1 rounded bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold cursor-pointer";
        openBtn.textContent = "Open →";
        openBtn.addEventListener("click", () => hub.openPracticeProblem(numId));
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "text-xs px-2.5 py-1 rounded border border-rose-500/40 text-rose-500 cursor-pointer";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", () => {
          delete store.notes[id];
          saveLearningStore();
          renderStudyHub();
        });
        btns.appendChild(openBtn);
        btns.appendChild(delBtn);
        top.appendChild(btns);
        card.appendChild(top);

        const ta = document.createElement("textarea");
        ta.rows = 2;
        ta.value = store.notes[id] || "";
        ta.className = "w-full text-xs p-2.5 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)]";
        ta.addEventListener("change", () => {
          if (ta.value.trim()) store.notes[id] = ta.value;
          else delete store.notes[id];
          saveLearningStore();
        });
        card.appendChild(ta);
        listWrap.appendChild(card);
      });
    };

    drawList();
  }

  // ==================== 9. EXPORT / IMPORT BACKUP MODAL ====================
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function buildBackupPayload() {
    const data = {};
    for (const k of BACKUP_KEYS) {
      const raw = localStorage.getItem(k);
      if (raw !== null) {
        try {
          data[k] = k === "de_gym_current_v2" ? raw : JSON.parse(raw);
        } catch (_) {
          data[k] = raw;
        }
      }
    }
    return {
      app: "de-hub",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data
    };
  }

  function validateBackupPayload(obj) {
    if (!obj || typeof obj !== "object" || obj.app !== "de-hub" || typeof obj.data !== "object") {
      throw new Error("Invalid backup format (missing de-hub signature).");
    }
    if (obj.schemaVersion !== 1) {
      throw new Error(`Unsupported backup schemaVersion: ${obj.schemaVersion}`);
    }
    return obj;
  }

  function mergeJsonObjects(existing, incoming) {
    const out = { ...(existing || {}) };
    for (const [k, v] of Object.entries(incoming || {})) {
      if (v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object") {
        out[k] = { ...out[k], ...v };
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  function applyBackupPayload(payload, mode = "merge") {
    const hub = getHub();
    const d = payload.data || {};
    if (mode === "replace") {
      for (const k of BACKUP_KEYS) localStorage.removeItem(k);
      for (const k of BACKUP_KEYS) {
        if (d[k] !== undefined) {
          localStorage.setItem(k, k === "de_gym_current_v2" ? String(d[k]) : JSON.stringify(d[k]));
        }
      }
    } else {
      // Merge solvedMap
      if (d.de_gym_solved_v3) {
        const cur = JSON.parse(localStorage.getItem("de_gym_solved_v3") || "{}");
        localStorage.setItem("de_gym_solved_v3", JSON.stringify({ ...cur, ...d.de_gym_solved_v3 }));
      }
      if (d.de_gym_drafts_v2) {
        const cur = JSON.parse(localStorage.getItem("de_gym_drafts_v2") || "{}");
        localStorage.setItem("de_gym_drafts_v2", JSON.stringify({ ...cur, ...d.de_gym_drafts_v2 }));
      }
      if (d.de_gym_concept_answers_v1) {
        const cur = JSON.parse(localStorage.getItem("de_gym_concept_answers_v1") || "{}");
        localStorage.setItem("de_gym_concept_answers_v1", JSON.stringify({ ...cur, ...d.de_gym_concept_answers_v1 }));
      }
      if (d.de_gym_daily_v1) {
        const cur = JSON.parse(localStorage.getItem("de_gym_daily_v1") || '{"solvedByDate":{},"answersByDate":{}}');
        const mergedDaily = {
          solvedByDate: mergeJsonObjects(cur.solvedByDate, d.de_gym_daily_v1.solvedByDate),
          answersByDate: mergeJsonObjects(cur.answersByDate, d.de_gym_daily_v1.answersByDate)
        };
        localStorage.setItem("de_gym_daily_v1", JSON.stringify(mergedDaily));
      }
      if (d[LEARNING_KEY]) {
        const cur = JSON.parse(localStorage.getItem(LEARNING_KEY) || "{}");
        const inc = d[LEARNING_KEY];
        const mergedRecs = { ...(cur.records || {}) };
        for (const [id, r] of Object.entries(inc.records || {})) {
          const oldR = mergedRecs[id];
          if (!oldR) {
            mergedRecs[id] = r;
          } else {
            mergedRecs[id] = {
              ...oldR,
              attempts: Math.max(oldR.attempts || 0, r.attempts || 0),
              wrongCount: Math.max(oldR.wrongCount || 0, r.wrongCount || 0),
              peekCount: Math.max(oldR.peekCount || 0, r.peekCount || 0),
              firstTryCorrect: Boolean(oldR.firstTryCorrect || r.firstTryCorrect),
              luckyGuessCount: Math.max(oldR.luckyGuessCount || 0, r.luckyGuessCount || 0),
              priorityCorrection: Boolean(oldR.priorityCorrection || r.priorityCorrection),
              inWeakSpots: Boolean(oldR.inWeakSpots || r.inWeakSpots),
              reviewStreak: Math.max(oldR.reviewStreak || 0, r.reviewStreak || 0),
              reps: Math.max(oldR.reps || 0, r.reps || 0),
              easeFactor: oldR.easeFactor || r.easeFactor || 2.5,
              intervalDays: Math.max(oldR.intervalDays || 0, r.intervalDays || 0),
              nextReviewDate: oldR.nextReviewDate || r.nextReviewDate || null
            };
          }
        }
        const mergedActivity = { ...(cur.activityByDate || {}) };
        for (const [dk, cnt] of Object.entries(inc.activityByDate || {})) {
          mergedActivity[dk] = Math.max(mergedActivity[dk] || 0, cnt || 0);
        }
        const mergedFreezes = Array.from(new Set([...(cur.usedFreezeDates || []), ...(inc.usedFreezeDates || [])]));
        const mergedLearn = {
          records: mergedRecs,
          notes: { ...(cur.notes || {}), ...(inc.notes || {}) },
          flashcards: {
            totalReviewed: Math.max(cur.flashcards?.totalReviewed || 0, inc.flashcards?.totalReviewed || 0),
            lastSessionDate: inc.flashcards?.lastSessionDate || cur.flashcards?.lastSessionDate || null
          },
          sprints: {
            completed: Math.max(cur.sprints?.completed || 0, inc.sprints?.completed || 0),
            totalCorrect: Math.max(cur.sprints?.totalCorrect || 0, inc.sprints?.totalCorrect || 0),
            totalQuestions: Math.max(cur.sprints?.totalQuestions || 0, inc.sprints?.totalQuestions || 0)
          },
          activityByDate: mergedActivity,
          streakFreezes: Math.max(cur.streakFreezes ?? 1, inc.streakFreezes ?? 1),
          usedFreezeDates: mergedFreezes,
          mocks: {
            completed: Math.max(cur.mocks?.completed || 0, inc.mocks?.completed || 0),
            history: [...(cur.mocks?.history || []), ...(inc.mocks?.history || [])].slice(-25)
          },
          incidentsCompleted: { ...(cur.incidentsCompleted || {}), ...(inc.incidentsCompleted || {}) },
          architecturesCompleted: { ...(cur.architecturesCompleted || {}), ...(inc.architecturesCompleted || {}) }
        };
        localStorage.setItem(LEARNING_KEY, JSON.stringify(mergedLearn));
      }
    }

    loadLearningStore();
    if (hub) hub.reloadStorageAndRefresh();
    updateWeakBadgeUI();
    renderStudyHub();
  }

  function parseBackupInput(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) throw new Error("Paste a JSON backup or DEHUB1: code first.");
    const jsonText = trimmed.startsWith("DEHUB1:") ? base64ToUtf8(trimmed.slice(7).trim()) : trimmed;
    const obj = JSON.parse(jsonText);
    return validateBackupPayload(obj);
  }

  function openBackupModal() {
    const modal = document.getElementById("backupModal");
    if (!modal) return;
    const hub = getHub();
    const solvedCnt = hub ? Object.keys(hub.getSolvedMap()).length : 0;
    const dailyCnt = hub ? Object.keys((hub.getDailyState().solvedByDate || {})).length : 0;
    const notesCnt = Object.keys(store.notes).length;
    const weakCnt = getWeakSpotItems("all").length;
    const summaryEl = document.getElementById("backupSummaryText");
    if (summaryEl) {
      summaryEl.textContent = `Current device: ${solvedCnt} Practice solved • ${dailyCnt} Daily day(s) • ${weakCnt} Weak Spots • ${notesCnt} Notes`;
    }
    const statusEl = document.getElementById("backupStatusMsg");
    if (statusEl) statusEl.classList.add("hidden");
    modal.classList.remove("hidden");
  }

  function wireBackupModal() {
    const modal = document.getElementById("backupModal");
    if (!modal || modal.dataset.wired) return;
    modal.dataset.wired = "1";

    const close = () => modal.classList.add("hidden");
    const statusEl = document.getElementById("backupStatusMsg");
    const showMsg = (ok, text) => {
      if (!statusEl) return;
      statusEl.classList.remove("hidden");
      statusEl.className = `text-xs font-semibold px-3 py-2 rounded-lg border ${
        ok ? "border-emerald-500/40 text-emerald-500 bg-[var(--content)]" : "border-rose-500/40 text-rose-500 bg-[var(--content)]"
      }`;
      statusEl.textContent = text;
    };

    document.getElementById("backupModalCloseBtn")?.addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

    ["dailyBackupBtn", "practiceBackupBtn", "studyBackupBtn"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", openBackupModal);
    });

    document.getElementById("backupDownloadBtn")?.addEventListener("click", () => {
      const payload = buildBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `de-hub-backup-${todayStr()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showMsg(true, "✅ Downloaded .json backup file!");
    });

    document.getElementById("backupCopyCodeBtn")?.addEventListener("click", async () => {
      const payload = buildBackupPayload();
      const code = "DEHUB1:" + utf8ToBase64(JSON.stringify(payload));
      const ta = document.getElementById("backupCodeInput");
      if (ta) ta.value = code;
      try {
        await navigator.clipboard.writeText(code);
        showMsg(true, "✅ Backup code (DEHUB1:...) copied to clipboard and placed in box below!");
      } catch (_) {
        showMsg(true, "✅ Backup code generated in the box below — select & copy it.");
      }
    });

    document.getElementById("backupFileInput")?.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const text = await file.text();
      const ta = document.getElementById("backupCodeInput");
      if (ta) ta.value = text;
      showMsg(true, `Loaded ${file.name}. Choose Merge or Replace and click Restore.`);
    });

    document.getElementById("backupRestoreBtn")?.addEventListener("click", () => {
      try {
        const ta = document.getElementById("backupCodeInput");
        const modeEl = document.getElementById("backupImportMode");
        const payload = parseBackupInput(ta ? ta.value : "");
        applyBackupPayload(payload, modeEl ? modeEl.value : "merge");
        openBackupModal();
        showMsg(true, `✅ Backup restored (${modeEl && modeEl.value === "replace" ? "Replaced" : "Merged"}) cleanly!`);
      } catch (err) {
        showMsg(false, `❌ Restore failed: ${err.message || err}`);
      }
    });
  }

  // ==================== PUBLIC API & INIT ====================
  function onDailyQuestionRendered(prob) {
    renderConfidenceBar("daily", "dailyConfidenceBar", prob.id);
    syncFeynmanNoteWidget("daily", prob);
  }

  function onPracticeProblemRendered(s) {
    const hub = getHub();
    const isCoding = hub && hub.getCategory(s) === "coding";
    const confBar = document.getElementById("practiceConfidenceBar");
    if (confBar) confBar.classList.remove("hidden");
    renderConfidenceBar("practice", "practiceConfidenceBar", s.id);
    syncFeynmanNoteWidget("practice", s);

    const codingBar = document.getElementById("codingModeBar");
    const blanksPanel = document.getElementById("practiceBlanksPanel");
    const parsonsPanel = document.getElementById("practiceParsonsPanel");
    const tracePanel = document.getElementById("practiceTracePanel");
    const debugPanel = document.getElementById("practiceDebugPanel");

    if (!isCoding) {
      currentCodingMode = "scratch";
      setExpectedOutputCardHidden(false);
      if (codingBar) codingBar.classList.add("hidden");
      if (blanksPanel) blanksPanel.classList.add("hidden");
      if (parsonsPanel) parsonsPanel.classList.add("hidden");
      if (tracePanel) tracePanel.classList.add("hidden");
      if (debugPanel) debugPanel.classList.add("hidden");
      return;
    }

    if (codingBar) codingBar.classList.remove("hidden");
    renderMobileHelperBar("mobileCodeToolbar", "codeEditor", s.mode);

    // Reset coding mode when moving to a different problem
    if (codingBar && codingBar.dataset.lastProbId !== String(s.id)) {
      codingBar.dataset.lastProbId = String(s.id);
      currentCodingMode = "scratch";
    }

    renderCodingScaffoldForProblem({
      prob: s,
      modeBarId: "codingModeBar",
      editorSectionId: "codeEditorSection",
      blanksPanelId: "practiceBlanksPanel",
      parsonsPanelId: "practiceParsonsPanel",
      tracePanelId: "practiceTracePanel",
      debugPanelId: "practiceDebugPanel",
      runVerifyBtnId: "runVerifyBtn",
      hideExpectedCardOnTrace: true,
      source: "practice",
      onSolved: (p) => {
        hub.getSolvedMap()[p.id] = true;
        hub.saveState();
        if (hub.refreshPracticeNav) hub.refreshPracticeNav();
      }
    });
  }

  function init() {
    loadLearningStore();
    wireBackupModal();
    updateWeakBadgeUI();
    renderStudyHub();
  }

  window.StudyHub = {
    init,
    recordAttempt,
    recordPeek,
    recordActivity,
    getConfidence,
    getStore: () => store,
    saveLearningStore,
    onDailyQuestionRendered,
    onPracticeProblemRendered,
    renderStudyHub,
    openBackupModal,
    getWeakSpotItems,
    markMastered,
    renderMobileHelperBar,
    buildParsonsBlocks,
    buildBlanksSpec,
    escapeHtml
  };
})();
