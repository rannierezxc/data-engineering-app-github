/* Data Engineering Hub — SQL Workbench Pro, Output Diff, Debug Mode, Related Guide Links, Theme & Update Toast */
(function () {
  "use strict";

  const THEME_KEY = "de_hub_theme_v1";

  function getHub() {
    return window.DEHub;
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== 1. MANUAL LIGHT / DARK THEME TOGGLE ====================
  function getEffectiveTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (_) {}
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(mode) {
    const html = document.documentElement;
    html.classList.remove("theme-light", "theme-dark");
    if (mode === "light") html.classList.add("theme-light");
    if (mode === "dark") html.classList.add("theme-dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "dark" ? "#0b1120" : "#f8fafc");

    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.textContent = mode === "dark" ? "☀️" : "🌙";
      btn.title = mode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
      btn.setAttribute("aria-label", btn.title);
    }
  }

  function wireThemeToggle() {
    applyTheme(getEffectiveTheme());
    const btn = document.getElementById("themeToggleBtn");
    if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = "1";
    btn.addEventListener("click", () => {
      const next = getEffectiveTheme() === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (_) {}
      applyTheme(next);
    });
  }

  // ==================== 2. LINE-BY-LINE SMART OUTPUT DIFF ====================
  function renderOutputDiff(containerEl, actualText, expectedText) {
    if (!containerEl) return;
    const norm = (s) => String(s || "").replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd());
    const actLines = norm(actualText);
    const expLines = norm(expectedText);
    const actStr = actLines.join("\n").trim();
    const expStr = expLines.join("\n").trim();

    if (!expStr || actStr === expStr) {
      containerEl.classList.add("hidden");
      containerEl.innerHTML = "";
      return;
    }

    const maxLen = Math.max(actLines.length, expLines.length);
    const rowsHtml = [];
    let mismatchCount = 0;
    for (let i = 0; i < Math.min(maxLen, 30); i++) {
      const a = i < actLines.length ? actLines[i] : null;
      const e = i < expLines.length ? expLines[i] : null;
      if (a === e) {
        rowsHtml.push(`<div class="px-2 py-0.5 text-emerald-500/90"><span class="opacity-60 select-none mr-1.5">L${i + 1} ✓</span>${esc(a)}</div>`);
      } else {
        mismatchCount++;
        if (a !== null) {
          rowsHtml.push(`<div class="px-2 py-0.5 bg-rose-500/15 text-rose-400"><span class="font-bold select-none mr-1.5">L${i + 1} -</span>${esc(a === "" ? "(empty line)" : a)}</div>`);
        }
        if (e !== null) {
          rowsHtml.push(`<div class="px-2 py-0.5 bg-emerald-500/15 text-emerald-400"><span class="font-bold select-none mr-1.5">L${i + 1} +</span>${esc(e === "" ? "(empty line)" : e)}</div>`);
        }
      }
    }

    containerEl.classList.remove("hidden");
    containerEl.innerHTML = `<div class="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">🔍 Line-by-Line Output Diff (${mismatchCount} mismatched line${mismatchCount === 1 ? "" : "s"})</div>`
      + `<div class="max-h-36 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--card)] font-mono text-[11px] divide-y divide-[var(--border)]/40">${rowsHtml.join("")}</div>`;
  }

  // ==================== 3. LIVE SQL WORKBENCH SUPERPOWERS ====================
  function renderSchemaTableHtml(tables) {
    if (!tables || !tables.length) {
      return `<div class="text-xs text-[var(--muted-foreground)]">No tables found in this problem's schema.</div>`;
    }
    return tables.map((t) => {
      const colsHtml = t.columns.map((c) =>
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] text-[11px] font-mono">`
        + `${c.pk ? '<span class="text-amber-500 font-bold">PK</span>' : ""}`
        + `<span class="font-semibold">${esc(c.name)}</span>`
        + `<span class="text-[var(--muted-foreground)]">${esc(c.type)}</span></span>`
      ).join(" ");
      const fkHtml = (t.foreignKeys || []).map((fk) =>
        `<span class="text-[11px] text-sky-400 font-mono">${esc(fk.from)} → ${esc(fk.toTable)}.${esc(fk.toCol)}</span>`
      ).join(" • ");
      const idxHtml = (t.indexes || []).length
        ? `<div class="text-[11px] text-emerald-500 font-mono">Indexes: ${t.indexes.map(esc).join(", ")}</div>`
        : "";
      let sampleHtml = "";
      if (t.sampleHeaders && t.sampleHeaders.length && t.sampleRows && t.sampleRows.length) {
        const ths = t.sampleHeaders.map((h) => `<th class="px-2 py-1 text-left border-b border-[var(--border)] font-semibold">${esc(h)}</th>`).join("");
        const trs = t.sampleRows.map((row) =>
          `<tr class="border-b border-[var(--border)]/40">${row.map((cell) => `<td class="px-2 py-1 whitespace-nowrap">${esc(cell)}</td>`).join("")}</tr>`
        ).join("");
        sampleHtml = `<div class="overflow-x-auto rounded border border-[var(--border)] bg-[var(--card)] mt-1.5">`
          + `<table class="w-full text-[11px] font-mono"><thead><tr class="bg-[var(--secondary)]/60">${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
      }
      return `<div class="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-1.5">`
        + `<div class="flex items-center justify-between gap-2 flex-wrap">`
        + `<span class="text-xs font-bold font-mono text-[var(--foreground)]">🗃️ ${esc(t.name)} <span class="text-[11px] font-normal text-[var(--muted-foreground)]">(${esc(t.type)})</span></span>`
        + `<span class="text-[11px] px-2 py-0.5 rounded-full bg-[var(--card)] border border-[var(--border)]">${t.rowCount} row${t.rowCount === 1 ? "" : "s"}</span></div>`
        + `<div class="flex flex-wrap gap-1">${colsHtml}</div>`
        + (fkHtml ? `<div class="text-[11px]">FK: ${fkHtml}</div>` : "")
        + idxHtml
        + sampleHtml
        + `</div>`;
    }).join("");
  }

  function renderExplainTreeHtml(nodes, sqliteVersion) {
    const kindStyle = {
      covering: { badge: "⚡ COVERING INDEX", cls: "border-emerald-500/50 bg-emerald-500/10 text-emerald-500" },
      index: { badge: "✅ INDEX", cls: "border-sky-500/50 bg-sky-500/10 text-sky-400" },
      scan: { badge: "⚠️ TABLE SCAN", cls: "border-amber-500/50 bg-amber-500/10 text-amber-500" },
      temp: { badge: "🔄 TEMP B-TREE", cls: "border-purple-500/50 bg-purple-500/10 text-purple-400" },
      other: { badge: "• STEP", cls: "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]" }
    };
    const items = (nodes || []).map((n) => {
      const st = kindStyle[n.kind] || kindStyle.other;
      return `<div class="p-2.5 rounded-lg border ${st.cls} flex items-center justify-between gap-2 flex-wrap">`
        + `<span class="font-mono text-xs">${esc(n.detail)}</span>`
        + `<span class="text-[10px] font-bold px-2 py-0.5 rounded border border-current shrink-0">${st.badge}</span>`
        + `</div>`;
    }).join("");
    return `<div class="flex items-center justify-between gap-2 mb-2">`
      + `<span class="text-xs font-bold text-[var(--foreground)]">🌲 SQLite Query Execution Plan (v${esc(sqliteVersion || "3.39.0")})</span>`
      + `<span class="text-[11px] text-[var(--muted-foreground)]">${(nodes || []).length} node(s)</span></div>`
      + `<div class="space-y-1.5">${items}</div>`;
  }

  function syncSqlWorkbench(prob) {
    const bar = document.getElementById("sqlWorkbenchBar");
    const schemaPanel = document.getElementById("sqlSchemaPanel");
    const scratchPanel = document.getElementById("sqlScratchOutputPanel");
    const explainPanel = document.getElementById("sqlExplainPanel");
    if (!bar) return;

    const isSql = prob && prob.mode === "sql";
    bar.classList.toggle("hidden", !isSql);
    if (schemaPanel) { schemaPanel.classList.add("hidden"); schemaPanel.innerHTML = ""; }
    if (scratchPanel) { scratchPanel.classList.add("hidden"); scratchPanel.innerHTML = ""; }
    if (explainPanel) { explainPanel.classList.add("hidden"); explainPanel.innerHTML = ""; }
    if (!isSql) return;

    bar.dataset.probId = String(prob.id);
    if (bar.dataset.wired) return;
    bar.dataset.wired = "1";

    const getActiveProb = async () => {
      const hub = getHub();
      const pid = Number(bar.dataset.probId);
      return hub ? hub.ensureProblemLoaded(pid) : null;
    };

    const getEditorSql = () => {
      const ed = document.getElementById("codeEditor");
      return ed ? ed.value : "";
    };

    document.getElementById("sqlInspectSchemaBtn")?.addEventListener("click", async () => {
      const p = await getActiveProb();
      const hub = getHub();
      if (!p || !hub || !schemaPanel) return;
      if (!schemaPanel.classList.contains("hidden") && schemaPanel.dataset.loadedFor === String(p.id)) {
        schemaPanel.classList.add("hidden");
        return;
      }
      schemaPanel.classList.remove("hidden");
      schemaPanel.innerHTML = `<div class="text-xs text-[var(--muted-foreground)]">⏳ Inspecting live SQLite schema...</div>`;
      try {
        const res = await hub.runWorkbenchAction("inspect_schema", { problemJson: JSON.stringify(p) });
        if (!res.ok) {
          schemaPanel.innerHTML = `<div class="text-xs text-rose-500">❌ ${esc(res.error)}</div>`;
          return;
        }
        schemaPanel.dataset.loadedFor = String(p.id);
        schemaPanel.innerHTML = `<div class="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">📊 Live Database Tables &amp; Sample Rows</div>`
          + `<div class="space-y-2.5">${renderSchemaTableHtml(res.tables)}</div>`;
      } catch (err) {
        schemaPanel.innerHTML = `<div class="text-xs text-amber-500">⚠️ WASM Worker unavailable offline right now (${esc(err.message || err)}).</div>`;
      }
    });

    document.getElementById("sqlExplainBtn")?.addEventListener("click", async () => {
      const p = await getActiveProb();
      const hub = getHub();
      if (!p || !hub || !explainPanel) return;
      const sqlCode = getEditorSql();
      explainPanel.classList.remove("hidden");
      explainPanel.innerHTML = `<div class="text-xs text-[var(--muted-foreground)]">⏳ Analyzing EXPLAIN QUERY PLAN...</div>`;
      try {
        const res = await hub.runWorkbenchAction("explain_sql", { problemJson: JSON.stringify(p), userCode: sqlCode });
        if (!res.ok) {
          explainPanel.innerHTML = `<div class="text-xs text-amber-500">⚠️ ${esc(res.error)}</div>`;
          return;
        }
        explainPanel.innerHTML = renderExplainTreeHtml(res.nodes, res.sqliteVersion);
      } catch (err) {
        explainPanel.innerHTML = `<div class="text-xs text-amber-500">⚠️ WASM Worker error: ${esc(err.message || err)}</div>`;
      }
    });

    document.getElementById("sqlScratchRunBtn")?.addEventListener("click", async () => {
      const p = await getActiveProb();
      const hub = getHub();
      if (!p || !hub || !scratchPanel) return;
      const sqlCode = getEditorSql();
      scratchPanel.classList.remove("hidden");
      scratchPanel.innerHTML = `<div class="text-xs text-[var(--muted-foreground)]">⏳ Running scratch query (not graded)...</div>`;
      try {
        const res = await hub.runWorkbenchAction("run_scratch", { problemJson: JSON.stringify(p), userCode: sqlCode });
        if (!res.ok) {
          scratchPanel.innerHTML = `<div class="text-xs text-rose-500 font-mono">❌ ${esc(res.error)}</div>`;
          return;
        }
        if (!res.headers || !res.headers.length) {
          scratchPanel.innerHTML = `<div class="text-xs text-emerald-500">✅ ${esc(res.message || "Executed cleanly.")}</div>`;
          return;
        }
        const ths = res.headers.map((h) => `<th class="px-2 py-1 text-left border-b border-[var(--border)] font-semibold">${esc(h)}</th>`).join("");
        const trs = res.rows.map((r) => `<tr class="border-b border-[var(--border)]/40">${r.map((c) => `<td class="px-2 py-1 whitespace-nowrap">${esc(c)}</td>`).join("")}</tr>`).join("");
        scratchPanel.innerHTML = `<div class="flex items-center justify-between gap-2 mb-1.5"><span class="text-xs font-bold text-emerald-500">🧪 Scratch Query Output (${res.rowCount} row${res.rowCount === 1 ? "" : "s"}${res.truncated ? ", showing first 50" : ""}) — Does NOT affect score</span></div>`
          + `<div class="overflow-x-auto rounded border border-[var(--border)] bg-[var(--card)]"><table class="w-full text-xs font-mono"><thead><tr class="bg-[var(--secondary)]/60">${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
      } catch (err) {
        scratchPanel.innerHTML = `<div class="text-xs text-amber-500">⚠️ WASM Worker error: ${esc(err.message || err)}</div>`;
      }
    });
  }

  // ==================== 4. "FIX THE BROKEN PIPELINE" DEBUG MODE ====================
  function generateBuggyCode(prob) {
    const sol = String(prob.solution || "").replace(/\r\n/g, "\n");
    const isSql = prob.mode === "sql";

    const sqlRules = [
      [/\bLEFT\s+JOIN\b/i, "INNER JOIN", "Bug class: Unmatched row loss (INNER vs LEFT JOIN)"],
      [/\bDENSE_RANK\s*\(/i, "RANK(", "Bug class: Tied rank gap bug (RANK vs DENSE_RANK)"],
      [/\bROW_NUMBER\s*\(/i, "RANK(", "Bug class: Duplicate tie rank instead of unique sequence"],
      [/\bUNION\s+ALL\b/i, "UNION", "Bug class: Unintended distinct deduplication / set collapse"],
      [/\bROWS\s+BETWEEN\b/i, "RANGE BETWEEN", "Bug class: Frame unit bug (RANGE groups peer ties together)"],
      [/\bIS\s+NOT\s+NULL\b/i, "IS NULL", "Bug class: Inverted NULL guard"],
      [/\bIS\s+NULL\b/i, "IS NOT NULL", "Bug class: Inverted NULL filter"],
      [/\bSUM\s*\(/i, "COUNT(", "Bug class: Wrong aggregation function (COUNT vs SUM)"],
      [/\bCOUNT\s*\(/i, "MAX(", "Bug class: Wrong aggregate metric"],
      [/\bDESC\b/i, "ASC", "Bug class: Reversed sort order in ORDER BY"],
      [/\bASC\b/i, "DESC", "Bug class: Inverted ascending sort order"],
      [/>=/, ">", "Bug class: Off-by-one boundary (>= changed to >)"],
      [/<=/, "<", "Bug class: Off-by-one boundary (<= changed to <)"],
      [/\bCOALESCE\s*\(/i, "NULLIF(", "Bug class: Null fallback inverted"],
      [/!=/, "=", "Bug class: Negated equality condition"],
      [/<>/, "=", "Bug class: Negated inequality condition"]
    ];

    const pyRules = [
      [/\bTypeError\b/, "ValueError", "Bug class: Wrong exception class raised on invalid type"],
      [/\bValueError\b/, "KeyError", "Bug class: Wrong exception type raised on domain violation"],
      [/\bis not None\b/, "is None", "Bug class: Inverted None existence check"],
      [/\bis None\b/, "is not None", "Bug class: Inverted None check"],
      [/>=/, ">", "Bug class: Off-by-one boundary (>= changed to >)"],
      [/<=/, "<", "Bug class: Off-by-one boundary (<= changed to <)"],
      [/reverse\s*=\s*True/, "reverse=False", "Bug class: Inverted sort order"],
      [/reverse\s*=\s*False/, "reverse=True", "Bug class: Inverted sort order"],
      [/!=/, "==", "Bug class: Equality operator inverted"],
      [/\bround\(([^,\n]+),\s*2\)/, "round($1, 0)", "Bug class: Wrong rounding precision"],
      [/\+\s*1\b/, "+ 2", "Bug class: Off-by-one index / counter shift"],
      [/-\s*1\b/, "+ 1", "Bug class: Boundary sign error"],
      [/\breturn\s+True\b/, "return False", "Bug class: Inverted boolean return"],
      [/\breturn\s+False\b/, "return True", "Bug class: Inverted boolean return"],
      [/\bmin\s*\(/, "max(", "Bug class: Wrong extremum aggregator (max vs min)"],
      [/\bmax\s*\(/, "min(", "Bug class: Wrong extremum aggregator (min vs max)"],
      [/\bsum\s*\(/, "len(", "Bug class: Count vs Sum aggregation bug"],
      [/\.lower\(\)/, ".upper()", "Bug class: String case normalization mismatch"],
      [/\.upper\(\)/, ".lower()", "Bug class: String case normalization mismatch"]
    ];

    const rules = isSql ? sqlRules : pyRules;
    for (const [pat, repl, hint] of rules) {
      if (pat.test(sol)) {
        const mutated = sol.replace(pat, repl);
        if (mutated !== sol) {
          return { buggyCode: mutated, hint };
        }
      }
    }

    // Fallback structural mutation so every coding problem always gets a real bug
    if (isSql) {
      const mLim = sol.match(/\bLIMIT\s+(\d+)\b/i);
      if (mLim) {
        const n = Math.max(1, Number(mLim[1]) - 1);
        const mutated = sol.replace(/\bLIMIT\s+\d+\b/i, `LIMIT ${n === Number(mLim[1]) ? n + 1 : n}`);
        if (mutated !== sol) return { buggyCode: mutated, hint: "Bug class: Truncated LIMIT row count" };
      }
      const lines = sol.split("\n");
      const lastIdx = lines.length - 1;
      lines[lastIdx] = lines[lastIdx].replace(/;\s*$/, "") + " -- FIXME: check filter / ordering;\nSELECT 'WRONG_BUGGY_RESULT' AS bug;";
      return { buggyCode: lines.join("\n"), hint: "Bug class: Trailing broken query / placeholder override" };
    } else {
      // Flip numeric literal or comment out final print line with placeholder bug
      const lines = sol.split("\n");
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].includes("print(")) {
          lines[i] = lines[i].replace(/print\(/, "print('BUG:', ");
          return { buggyCode: lines.join("\n"), hint: "Bug class: Corrupted output formatting at print boundary" };
        }
      }
      return { buggyCode: sol + "\nprint('BUG_EXTRA_LINE')", hint: "Bug class: Unexpected extra output emitted" };
    }
  }

  function renderDebugPanel(prob, container, { source = "practice", onSolved = null } = {}) {
    const hub = getHub();
    if (!hub || !container) return;
    const bugSpec = generateBuggyCode(prob);

    container.innerHTML = "";
    const head = document.createElement("div");
    head.className = "flex items-center justify-between gap-2 flex-wrap";
    head.innerHTML = `<div class="text-xs font-semibold uppercase tracking-wider text-rose-500">🐛 Debug the Broken Pipeline (Find &amp; Fix the Production Bug)</div>`;

    const actions = document.createElement("div");
    actions.className = "flex items-center gap-2";
    const hintBtn = document.createElement("button");
    hintBtn.type = "button";
    hintBtn.className = "text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer";
    hintBtn.textContent = "💡 Bug Symptom Hint";

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] cursor-pointer";
    resetBtn.textContent = "↺ Reset Buggy Code";
    actions.appendChild(hintBtn);
    actions.appendChild(resetBtn);
    head.appendChild(actions);
    container.appendChild(head);

    const hintBox = document.createElement("div");
    hintBox.className = "hidden text-xs p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-500";
    hintBox.textContent = bugSpec.hint;
    container.appendChild(hintBox);
    hintBtn.addEventListener("click", () => hintBox.classList.toggle("hidden"));

    const helperBar = document.createElement("div");
    helperBar.id = "debugMobileHelperBar";
    helperBar.className = "flex items-center gap-1.5 overflow-x-auto pb-1";
    container.appendChild(helperBar);

    const ta = document.createElement("textarea");
    ta.id = "debugCodeEditor";
    ta.rows = 10;
    ta.spellcheck = false;
    ta.autocapitalize = "off";
    ta.autocomplete = "off";
    ta.value = bugSpec.buggyCode;
    ta.className = "w-full font-mono text-base sm:text-xs p-3.5 rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-rose-500/40 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] leading-relaxed resize-y";
    container.appendChild(ta);

    if (window.StudyHub && window.StudyHub.renderMobileHelperBar) {
      window.StudyHub.renderMobileHelperBar("debugMobileHelperBar", "debugCodeEditor", prob.mode);
    }

    resetBtn.addEventListener("click", () => {
      ta.value = bugSpec.buggyCode;
    });

    const runBtn = document.createElement("button");
    runBtn.type = "button";
    runBtn.className = "w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 transition cursor-pointer";
    runBtn.textContent = "▶ Run & Verify Bug Fix";
    runBtn.addEventListener("click", async () => {
      const orig = runBtn.textContent;
      runBtn.disabled = true;
      runBtn.textContent = "⏳ Running in Browser (WASM)...";
      try {
        const res = await hub.runCodingVerification(prob, ta.value);
        const actual = (res.output || "").trim().replace(/\r\n/g, "\n");
        const expected = String(prob.expectedOutput || "").trim().replace(/\r\n/g, "\n");
        const ok = res.ok && (res.mode === "offline" || actual === expected);
        const conf = window.StudyHub ? window.StudyHub.getConfidence(source === "sprint" ? "sprint" : "practice") : null;
        const track = window.StudyHub
          ? window.StudyHub.recordAttempt({ prob, correct: ok, confidence: conf, source })
          : { noteSuffix: "" };

        if (ok && typeof onSolved === "function") onSolved(prob, ta.value);

        hub.openResultModal({
          status: ok ? "correct" : (res.ok ? "warning" : "incorrect"),
          title: ok ? "✅ Bug Fixed & Verified!" : (res.ok ? "⚠️ Bug Still Affects Output" : "❌ Execution Error"),
          subtitle: `Debug Mode • Problem #${prob.id}`,
          remark: `${ok ? "Cleanly fixed! Output matches production expectation." : (res.error || "Compare actual vs expected output below.")}${track.noteSuffix ? "\n" + track.noteSuffix : ""}`,
          showCompare: true,
          actualText: res.ok ? (res.output || "(no output)") : (res.output ? `${res.output}\n\n${res.error}` : res.error),
          expectedText: prob.expectedOutput,
          canAdvance: ok && source === "practice" ? undefined : false
        });
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = orig;
      }
    });
    container.appendChild(runBtn);
  }

  // ==================== 5. DIRECT "READ RELATED GUIDE" LINKS ====================
  function getRelatedGuidesForProblem(prob) {
    const hub = getHub();
    if (!prob || !hub || !hub.getReadingGuides) return [];
    const guides = hub.getReadingGuides();
    const bySlug = Object.fromEntries(guides.map((g) => [g.slug, g]));

    const phaseMap = {
      1: ["phase-1-python-ingestion", "deep-dive-python-ingestion"],
      2: ["phase-2-sql-dimensional-modeling", "deep-dive-relational-sql-modeling"],
      3: ["phase-3-docker-minio-duckdb", "deep-dive-storage-engines-lakes"],
      4: ["phase-4-bigquery-dbt-core", "deep-dive-cloud-warehouses-dbt"],
      5: ["phase-5-airflow-cicd-hub", "deep-dive-airflow-terraform-cicd"]
    };

    const slugs = [...(phaseMap[prob.phase_num] || [])];
    const hay = `${prob.title || ""} ${prob.topic || ""} ${prob.language || ""}`.toLowerCase();
    if (/(spark|pyspark|kafka|stream|watermark|consumer|offset|shuffle|partition|skew)/.test(hay)) {
      if (!slugs.includes("deep-dive-spark-kafka-streaming")) slugs.push("deep-dive-spark-kafka-streaming");
    }
    return slugs.map((sl) => bySlug[sl]).filter(Boolean);
  }

  function renderRelatedGuideLinks(containerId, prob) {
    const el = document.getElementById(containerId);
    const hub = getHub();
    if (!el || !hub) return;
    const list = getRelatedGuidesForProblem(prob);
    if (!list.length) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    el.classList.remove("hidden");
    el.innerHTML = `<span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mr-1">📖 Read Related Guide:</span>`;
    list.forEach((g) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--primary)]/40 bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)] transition cursor-pointer";
      btn.textContent = `📚 ${g.shortLabel} →`;
      btn.addEventListener("click", () => {
        hub.setAppMode("reading", g.slug);
      });
      el.appendChild(btn);
    });
  }

  // ==================== 6. PWA UPDATE TOAST ====================
  function showUpdateToast(onUpdateClick) {
    const toast = document.getElementById("pwaUpdateToast");
    const btn = document.getElementById("pwaUpdateRefreshBtn");
    const dismiss = document.getElementById("pwaUpdateDismissBtn");
    if (!toast || !btn) return;
    toast.classList.remove("hidden");
    btn.onclick = () => {
      if (typeof onUpdateClick === "function") onUpdateClick();
      else window.location.reload();
    };
    if (dismiss) {
      dismiss.onclick = () => toast.classList.add("hidden");
    }
  }

  function init() {
    wireThemeToggle();
  }

  window.WorkbenchPro = {
    init,
    applyTheme,
    renderOutputDiff,
    syncSqlWorkbench,
    renderDebugPanel,
    generateBuggyCode,
    renderRelatedGuideLinks,
    showUpdateToast
  };
})();
