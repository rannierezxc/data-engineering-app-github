/* Data Engineering Hub — Visual Labs, 3AM Incidents, Pipeline Architecture Builder, Curated Study Tracks & Timed Mock Exams */
(function () {
  "use strict";

  function getHub() { return window.DEHub; }
  function getStudy() { return window.StudyHub; }
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== 1. INTERACTIVE VISUAL LABS ====================
  let activeLab = "window"; // window | join | scd2

  // Window Lab State
  const WIN_ROWS = [
    { id: 1, dept: "Eng", name: "Ana", salary: 120 },
    { id: 2, dept: "Eng", name: "Ben", salary: 100 },
    { id: 3, dept: "Eng", name: "Cara", salary: 100 },
    { id: 4, dept: "Eng", name: "Dan", salary: 80 },
    { id: 5, dept: "Sales", name: "Eli", salary: 110 },
    { id: 6, dept: "Sales", name: "Faye", salary: 110 },
    { id: 7, dept: "Sales", name: "Gus", salary: 70 }
  ];
  let winFn = "SUM"; // ROW_NUMBER | RANK | DENSE_RANK | LAG | SUM
  let winPart = true;
  let winUnit = "ROWS"; // ROWS | RANGE
  let winFrame = "PRECEDING_CURRENT"; // PRECEDING_CURRENT | SLIDING_1 | UNBOUNDED_ALL
  let winSelectedRow = 2; // id=3 (Cara, salary tie 100!)

  // JOIN Lab State
  let joinPreset = "dup_payments"; // clean | dup_payments | cartesian | null_trap
  let joinType = "LEFT"; // INNER | LEFT | RIGHT | FULL
  let joinWhereTrap = false;

  // SCD2 Lab State
  const SCD_INITIAL = [
    { sk: 1, id: "C101", city: "Manila", tier: "Silver", from: "2026-01-01", to: "2026-05-31", current: false },
    { sk: 2, id: "C101", city: "Cebu", tier: "Gold", from: "2026-06-01", to: "9999-12-31", current: true }
  ];
  let scdRows = JSON.parse(JSON.stringify(SCD_INITIAL));
  let scdAsOf = "2026-04-15";

  function renderVisualLabsTab(panel) {
    panel.innerHTML = "";
    const top = document.createElement("div");
    top.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    top.innerHTML = `<div><h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">🎛️ Interactive Data Engineering Visual Labs</h3>`
      + `<p class="text-xs text-[var(--muted-foreground)]">Manipulate rows, window frames, joins, and timelines directly to build instant intuition.</p></div>`;
    const tabs = document.createElement("div");
    tabs.className = "flex flex-wrap gap-2";
    [
      { key: "window", label: "🪟 Window Frame Explorer" },
      { key: "join", label: "💥 JOIN Fan-Out Simulator" },
      { key: "scd2", label: "⏳ SCD Type 2 Time-Travel" }
    ].forEach((t) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.labKey = t.key;
      b.className = `text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer transition ${
        activeLab === t.key
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
          : "border-[var(--border)] bg-[var(--content)] text-[var(--foreground)]"
      }`;
      b.textContent = t.label;
      b.addEventListener("click", () => { activeLab = t.key; renderVisualLabsTab(panel); });
      tabs.appendChild(b);
    });
    top.appendChild(tabs);
    panel.appendChild(top);

    const body = document.createElement("div");
    body.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4";
    panel.appendChild(body);

    if (activeLab === "window") drawWindowLab(body);
    else if (activeLab === "join") drawJoinLab(body);
    else drawScd2Lab(body);
  }

  function drawWindowLab(body) {
    body.innerHTML = "";
    const ctrls = document.createElement("div");
    ctrls.className = "flex flex-wrap items-center gap-2";

    const fnSel = document.createElement("select");
    fnSel.id = "labWinFnSelect";
    fnSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    fnSel.innerHTML = `<option value="SUM">SUM(salary) OVER (...)</option><option value="ROW_NUMBER">ROW_NUMBER()</option><option value="RANK">RANK()</option><option value="DENSE_RANK">DENSE_RANK()</option><option value="LAG">LAG(salary)</option>`;
    fnSel.value = winFn;
    fnSel.addEventListener("change", () => { winFn = fnSel.value; drawWindowLab(body); });

    const partBtn = document.createElement("button");
    partBtn.type = "button";
    partBtn.className = `text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer ${winPart ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold" : "border-[var(--border)] bg-[var(--content)]"}`;
    partBtn.textContent = winPart ? "PARTITION BY dept: ON" : "PARTITION BY dept: OFF";
    partBtn.addEventListener("click", () => { winPart = !winPart; drawWindowLab(body); });

    const unitSel = document.createElement("select");
    unitSel.id = "labWinUnitSelect";
    unitSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    unitSel.innerHTML = `<option value="ROWS">ROWS (Physical Row Offset)</option><option value="RANGE">RANGE (Logical Peer Ties)</option>`;
    unitSel.value = winUnit;
    unitSel.disabled = winFn !== "SUM";
    unitSel.addEventListener("change", () => { winUnit = unitSel.value; drawWindowLab(body); });

    const frameSel = document.createElement("select");
    frameSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    frameSel.innerHTML = `<option value="PRECEDING_CURRENT">UNBOUNDED PRECEDING TO CURRENT ROW</option><option value="SLIDING_1">1 PRECEDING TO 1 FOLLOWING</option><option value="UNBOUNDED_ALL">UNBOUNDED PRECEDING TO UNBOUNDED FOLLOWING</option>`;
    frameSel.value = winFrame;
    frameSel.disabled = winFn !== "SUM";
    frameSel.addEventListener("change", () => { winFrame = frameSel.value; drawWindowLab(body); });

    ctrls.appendChild(fnSel);
    ctrls.appendChild(partBtn);
    ctrls.appendChild(unitSel);
    ctrls.appendChild(frameSel);
    body.appendChild(ctrls);

    // Group rows by partition and compute window outputs
    const partitions = winPart ? ["Eng", "Sales"] : ["ALL"];
    const computed = [];
    partitions.forEach((pKey) => {
      const partRows = WIN_ROWS
        .filter((r) => !winPart || r.dept === pKey)
        .slice()
        .sort((a, b) => b.salary - a.salary || a.id - b.id);

      let lastSal = null;
      let dense = 0;
      partRows.forEach((r, idx) => {
        if (r.salary !== lastSal) { dense++; lastSal = r.salary; }
        let frameIdxs = [idx];
        if (winFn === "SUM") {
          if (winFrame === "UNBOUNDED_ALL") {
            frameIdxs = partRows.map((_, k) => k);
          } else if (winFrame === "PRECEDING_CURRENT") {
            if (winUnit === "ROWS") {
              frameIdxs = partRows.map((_, k) => k).filter((k) => k <= idx);
            } else {
              frameIdxs = partRows.map((_, k) => k).filter((k) => partRows[k].salary >= r.salary);
            }
          } else {
            if (winUnit === "ROWS") {
              frameIdxs = partRows.map((_, k) => k).filter((k) => k >= idx - 1 && k <= idx + 1);
            } else {
              frameIdxs = partRows.map((_, k) => k).filter((k) => Math.abs(partRows[k].salary - r.salary) <= 10);
            }
          }
        }
        let val = "";
        if (winFn === "ROW_NUMBER") val = String(idx + 1);
        else if (winFn === "RANK") {
          const firstTie = partRows.findIndex((x) => x.salary === r.salary);
          val = String(firstTie + 1);
        } else if (winFn === "DENSE_RANK") val = String(dense);
        else if (winFn === "LAG") val = idx > 0 ? String(partRows[idx - 1].salary) : "NULL";
        else val = String(frameIdxs.reduce((acc, k) => acc + partRows[k].salary, 0));

        const frameRowIds = new Set(frameIdxs.map((k) => partRows[k].id));
        computed.push({ ...r, val, frameRowIds, partRowIds: new Set(partRows.map((x) => x.id)) });
      });
    });

    const activeObj = computed.find((c) => c.id === winSelectedRow) || computed[0];
    const clause = winFn === "SUM"
      ? `${winUnit} BETWEEN ${winFrame === "UNBOUNDED_ALL" ? "UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING" : (winFrame === "SLIDING_1" ? (winUnit === "ROWS" ? "1 PRECEDING AND 1 FOLLOWING" : "10 PRECEDING AND 10 FOLLOWING") : "UNBOUNDED PRECEDING AND CURRENT ROW")}`
      : "";
    const sqlPreview = document.createElement("pre");
    sqlPreview.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] font-mono text-xs overflow-x-auto";
    sqlPreview.textContent = `SELECT dept, name, salary,\n  ${winFn === "SUM" ? "SUM(salary)" : (winFn === "LAG" ? "LAG(salary)" : `${winFn}()`)} OVER (${winPart ? "PARTITION BY dept " : ""}ORDER BY salary DESC${clause ? "\n    " + clause : ""}) AS result\nFROM emp_salaries;`;
    body.appendChild(sqlPreview);

    const explainBox = document.createElement("div");
    explainBox.className = "p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-xs";
    explainBox.innerHTML = `<strong>Inspecting Row:</strong> <code>${activeObj.name}</code> (dept=${activeObj.dept}, salary=${activeObj.salary}) → Result = <strong>${activeObj.val}</strong>. Highlighted green rows are included inside this row's active window frame (${activeObj.frameRowIds.size} row(s)). <em>Tap any row to inspect!</em>`;
    body.appendChild(explainBox);

    const tbl = document.createElement("div");
    tbl.className = "overflow-x-auto rounded-lg border border-[var(--border)]";
    const rowsHtml = computed.map((r) => {
      const isSel = r.id === activeObj.id;
      const inFrame = activeObj.frameRowIds.has(r.id);
      const rowCls = isSel
        ? "bg-[var(--primary)]/20 ring-1 ring-inset ring-[var(--primary)]"
        : (inFrame ? "bg-emerald-500/15" : "bg-[var(--card)]");
      return `<tr data-win-id="${r.id}" class="${rowCls} border-b border-[var(--border)]/50 cursor-pointer hover:opacity-90">`
        + `<td class="px-3 py-2 font-mono text-xs">${esc(r.dept)}</td>`
        + `<td class="px-3 py-2 font-mono text-xs">${esc(r.name)}${isSel ? " 👈" : ""}</td>`
        + `<td class="px-3 py-2 font-mono text-xs">${r.salary}</td>`
        + `<td class="px-3 py-2 font-mono text-xs font-bold text-emerald-500">${r.val}</td>`
        + `<td class="px-3 py-2 text-[11px] text-[var(--muted-foreground)]">${inFrame ? "In Frame ✅" : (activeObj.partRowIds.has(r.id) ? "Same Partition" : "Other Partition")}</td>`
        + `</tr>`;
    }).join("");
    tbl.innerHTML = `<table class="w-full text-left"><thead class="bg-[var(--content)] text-[11px] uppercase text-[var(--muted-foreground)]"><tr><th class="px-3 py-2">dept</th><th class="px-3 py-2">name</th><th class="px-3 py-2">salary</th><th class="px-3 py-2">window_val</th><th class="px-3 py-2">status</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
    tbl.querySelectorAll("tr[data-win-id]").forEach((tr) => {
      tr.addEventListener("click", () => { winSelectedRow = Number(tr.dataset.winId); drawWindowLab(body); });
    });
    body.appendChild(tbl);
  }

  function drawJoinLab(body) {
    body.innerHTML = "";
    const presets = {
      clean: {
        label: "1:1 Clean",
        left: [{ k: "O1", rev: 100 }, { k: "O2", rev: 50 }],
        right: [{ k: "O1", pay: "Card" }, { k: "O2", pay: "Cash" }]
      },
      dup_payments: {
        label: "1:N Duplicate Payments (Fan-Out Bug)",
        left: [{ k: "O1", rev: 100 }, { k: "O2", rev: 50 }],
        right: [{ k: "O1", pay: "Partial-1", status: "paid" }, { k: "O1", pay: "Partial-2", status: "paid" }, { k: "O1", pay: "Retry-Void", status: "failed" }]
      },
      cartesian: {
        label: "M×N Key Explosion",
        left: [{ k: "A", rev: 40 }, { k: "A", rev: 60 }],
        right: [{ k: "A", pay: "P1", status: "paid" }, { k: "A", pay: "P2", status: "paid" }, { k: "A", pay: "P3", status: "paid" }]
      },
      null_trap: {
        label: "NULL Key Trap",
        left: [{ k: "O1", rev: 100 }, { k: "NULL", rev: 80 }],
        right: [{ k: "O1", pay: "Card", status: "paid" }, { k: "NULL", pay: "Orphan", status: "paid" }]
      }
    };

    const ctrls = document.createElement("div");
    ctrls.className = "flex flex-wrap items-center gap-2";
    const pSel = document.createElement("select");
    pSel.id = "labJoinPresetSelect";
    pSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    pSel.innerHTML = Object.entries(presets).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("");
    pSel.value = joinPreset;
    pSel.addEventListener("change", () => { joinPreset = pSel.value; drawJoinLab(body); });

    const jSel = document.createElement("select");
    jSel.id = "labJoinTypeSelect";
    jSel.className = "text-xs px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    jSel.innerHTML = ["INNER", "LEFT", "RIGHT", "FULL"].map((t) => `<option value="${t}">${t} JOIN</option>`).join("");
    jSel.value = joinType;
    jSel.addEventListener("change", () => { joinType = jSel.value; drawJoinLab(body); });

    const trapBtn = document.createElement("button");
    trapBtn.type = "button";
    trapBtn.className = `text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer ${joinWhereTrap ? "border-rose-500/50 bg-rose-500/15 text-rose-500 font-semibold" : "border-[var(--border)] bg-[var(--content)]"}`;
    trapBtn.textContent = joinWhereTrap ? "WHERE b.status='paid': ON (Trap!)" : "WHERE b.status='paid': OFF";
    trapBtn.addEventListener("click", () => { joinWhereTrap = !joinWhereTrap; drawJoinLab(body); });

    ctrls.appendChild(pSel);
    ctrls.appendChild(jSel);
    ctrls.appendChild(trapBtn);
    body.appendChild(ctrls);

    const ds = presets[joinPreset];
    const joined = [];
    const matchedR = new Set();
    ds.left.forEach((l) => {
      const matches = [];
      ds.right.forEach((r, ri) => {
        if (l.k !== "NULL" && r.k !== "NULL" && l.k === r.k) {
          matches.push({ r, ri });
        }
      });
      if (matches.length > 0) {
        matches.forEach(({ r, ri }) => {
          matchedR.add(ri);
          joined.push({ lk: l.k, rev: l.rev, rk: r.k, pay: r.pay, status: r.status || "paid" });
        });
      } else if (joinType === "LEFT" || joinType === "FULL") {
        joined.push({ lk: l.k, rev: l.rev, rk: "NULL", pay: "NULL", status: "NULL" });
      }
    });
    if (joinType === "RIGHT" || joinType === "FULL") {
      ds.right.forEach((r, ri) => {
        if (!matchedR.has(ri)) {
          joined.push({ lk: "NULL", rev: null, rk: r.k, pay: r.pay, status: r.status || "paid" });
        }
      });
    }

    const filtered = joinWhereTrap ? joined.filter((row) => row.status === "paid") : joined;
    const trueRev = ds.left.reduce((acc, l) => acc + l.rev, 0);
    const joinRev = filtered.reduce((acc, row) => acc + (row.rev || 0), 0);
    const inflated = joinRev > trueRev;

    const alertBox = document.createElement("div");
    alertBox.className = `p-3 rounded-lg border text-xs space-y-1 ${
      inflated ? "border-rose-500/50 bg-rose-500/10 text-rose-400" : (joinRev < trueRev ? "border-amber-500/50 bg-amber-500/10 text-amber-400" : "border-emerald-500/50 bg-emerald-500/10 text-emerald-400")
    }`;
    alertBox.innerHTML = `<div><strong>True Orders Revenue:</strong> $${trueRev} (${ds.left.length} row(s)) &nbsp;|&nbsp; <strong>Joined Output SUM(rev):</strong> $${joinRev} (${filtered.length} row(s))</div>`
      + (inflated ? `<div>🚨 <strong>FAN-OUT INFLATION:</strong> <code>SUM(orders.rev)</code> multiplied from $${trueRev} → $${joinRev}! Fix by pre-aggregating payments in a CTE before joining.</div>`
      : (joinRev < trueRev ? `<div>⚠️ <strong>ROW LOSS:</strong> Unmatched rows (or NULLs filtered by WHERE) dropped revenue from $${trueRev} → $${joinRev}.</div>`
      : `<div>✅ Clean join cardinality — zero fan-out inflation or unexpected row loss.</div>`));
    body.appendChild(alertBox);

    const outTbl = document.createElement("div");
    outTbl.className = "overflow-x-auto rounded-lg border border-[var(--border)]";
    outTbl.innerHTML = `<table class="w-full text-left font-mono text-xs"><thead class="bg-[var(--content)] text-[11px] text-[var(--muted-foreground)]"><tr><th class="px-3 py-1.5">orders.id</th><th class="px-3 py-1.5">orders.rev</th><th class="px-3 py-1.5">pay.order_id</th><th class="px-3 py-1.5">pay.method</th><th class="px-3 py-1.5">pay.status</th></tr></thead>`
      + `<tbody>${filtered.length ? filtered.map((r) => `<tr class="border-t border-[var(--border)]/50"><td class="px-3 py-1.5">${esc(r.lk)}</td><td class="px-3 py-1.5">${r.rev === null ? "NULL" : r.rev}</td><td class="px-3 py-1.5">${esc(r.rk)}</td><td class="px-3 py-1.5">${esc(r.pay)}</td><td class="px-3 py-1.5">${esc(r.status)}</td></tr>`).join("") : `<tr><td colspan="5" class="px-3 py-3 text-center text-[var(--muted-foreground)]">0 rows returned</td></tr>`}</tbody></table>`;
    body.appendChild(outTbl);
  }

  function drawScd2Lab(body) {
    body.innerHTML = "";
    const form = document.createElement("div");
    form.className = "flex flex-wrap items-end gap-2 p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    form.innerHTML = `<div><label class="block text-[10px] text-[var(--muted-foreground)]">New City</label><input id="scdCityInp" type="text" value="Singapore" class="text-xs px-2.5 py-1.5 rounded bg-[var(--card)] border border-[var(--border)] w-28" /></div>`
      + `<div><label class="block text-[10px] text-[var(--muted-foreground)]">New Tier</label><select id="scdTierSel" class="text-xs px-2.5 py-1.5 rounded bg-[var(--card)] border border-[var(--border)]"><option>Bronze</option><option>Silver</option><option>Gold</option><option selected>Platinum</option></select></div>`
      + `<div><label class="block text-[10px] text-[var(--muted-foreground)]">Effective Date</label><input id="scdDateInp" type="date" value="2026-09-15" class="text-xs px-2.5 py-1.5 rounded bg-[var(--card)] border border-[var(--border)]" /></div>`;
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.id = "scdApplyChangeBtn";
    applyBtn.className = "text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer";
    applyBtn.textContent = "+ Apply Type 2 Update";
    applyBtn.addEventListener("click", () => {
      const city = document.getElementById("scdCityInp").value.trim() || "Tokyo";
      const tier = document.getElementById("scdTierSel").value;
      const eff = document.getElementById("scdDateInp").value || "2026-09-15";
      const curRow = scdRows.find((r) => r.current);
      if (curRow && eff > curRow.from) {
        const dt = new Date(eff + "T00:00:00");
        dt.setDate(dt.getDate() - 1);
        curRow.to = dt.toISOString().slice(0, 10);
        curRow.current = false;
        scdRows.push({ sk: scdRows.length + 1, id: "C101", city, tier, from: eff, to: "9999-12-31", current: true });
        scdAsOf = eff;
        drawScd2Lab(body);
      }
    });
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "text-xs px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--secondary)] cursor-pointer";
    resetBtn.textContent = "↺ Reset";
    resetBtn.addEventListener("click", () => {
      scdRows = JSON.parse(JSON.stringify(SCD_INITIAL));
      scdAsOf = "2026-04-15";
      drawScd2Lab(body);
    });
    form.appendChild(applyBtn);
    form.appendChild(resetBtn);
    body.appendChild(form);

    // Point-in-Time Time-Travel Slider (2026-01-01..2026-12-31 as day-of-year 0..364)
    const sliderWrap = document.createElement("div");
    sliderWrap.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-1.5";
    const toDayNum = (ds) => Math.max(0, Math.min(364, Math.round((new Date(ds + "T00:00:00") - new Date("2026-01-01T00:00:00")) / 86400000)));
    const fromDayNum = (n) => {
      const d = new Date("2026-01-01T00:00:00");
      d.setDate(d.getDate() + Number(n));
      return d.toISOString().slice(0, 10);
    };
    sliderWrap.innerHTML = `<div class="flex items-center justify-between text-xs"><span class="font-bold">🕰️ Point-in-Time Query: <code class="text-[var(--primary)]">WHERE '${scdAsOf}' BETWEEN valid_from AND valid_to</code></span><span id="scdSliderDate" class="font-mono">${scdAsOf}</span></div>`;
    const slider = document.createElement("input");
    slider.id = "scdTimeSlider";
    slider.type = "range";
    slider.min = "0";
    slider.max = "364";
    slider.value = String(toDayNum(scdAsOf));
    slider.className = "w-full cursor-pointer";
    slider.addEventListener("input", () => {
      scdAsOf = fromDayNum(slider.value);
      drawScd2Lab(body);
    });
    sliderWrap.appendChild(slider);
    body.appendChild(sliderWrap);

    const tbl = document.createElement("div");
    tbl.className = "overflow-x-auto rounded-lg border border-[var(--border)]";
    const rowsHtml = scdRows.map((r) => {
      const activeAsOf = scdAsOf >= r.from && scdAsOf <= r.to;
      return `<tr class="${activeAsOf ? "bg-emerald-500/15 ring-1 ring-inset ring-emerald-500/50" : "bg-[var(--card)]"} border-b border-[var(--border)]/50 font-mono text-xs">`
        + `<td class="px-3 py-2">${r.sk}</td>`
        + `<td class="px-3 py-2">${r.id}</td>`
        + `<td class="px-3 py-2 font-semibold">${esc(r.city)}</td>`
        + `<td class="px-3 py-2">${esc(r.tier)}</td>`
        + `<td class="px-3 py-2">${r.from}</td>`
        + `<td class="px-3 py-2">${r.to}</td>`
        + `<td class="px-3 py-2">${r.current ? "✅ TRUE" : "FALSE"}</td>`
        + `<td class="px-3 py-2">${activeAsOf ? "🎯 Matched AS OF" : "—"}</td></tr>`;
    }).join("");
    tbl.innerHTML = `<table class="w-full text-left"><thead class="bg-[var(--content)] text-[11px] uppercase text-[var(--muted-foreground)] font-mono"><tr><th class="px-3 py-2">sk</th><th class="px-3 py-2">cust_id</th><th class="px-3 py-2">city</th><th class="px-3 py-2">tier</th><th class="px-3 py-2">valid_from</th><th class="px-3 py-2">valid_to</th><th class="px-3 py-2">is_current</th><th class="px-3 py-2">as_of</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
    body.appendChild(tbl);
  }

  // ==================== 2. 3 AM INCIDENTS & SYSTEM DESIGN BUILDER ====================
  const INCIDENTS = [
    {
      id: "inc-dup-rev",
      title: "🚨 Doubled Revenue After Airflow Auto-Retry",
      severity: "SEV-1",
      summary: "Finance reports 2026-12-10 daily revenue is exactly 2.00x normal after an Airflow task timed out at 03:14 and retried cleanly at 03:17.",
      telemetry: {
        logs: "[03:14:02] INFO Loading 48,120 rows into fact_orders via INSERT INTO\n[03:14:49] ERROR BigQuery read timeout after commit\n[03:17:10] INFO Airflow retry #1 running daily_orders_load(ds='2026-12-10')\n[03:17:45] INFO Loaded 48,120 rows -> SUCCESS",
        metrics: "fact_orders rows for ds=2026-12-10: 96,240 (expected ~48,120)\nDISTINCT order_id count: 48,120",
        sql: "INSERT INTO mart.fact_orders SELECT * FROM stg_orders WHERE order_date = '{{ ds }}';"
      },
      stages: [
        { q: "1. Root Cause: Why did revenue double cleanly despite zero errors on retry #1?", choices: ["Worker timezone shifted to UTC+8", "Non-idempotent INSERT INTO ran twice for ds='2026-12-10' after the first commit succeeded", "Source API sent yesterday's currency conversion", "Warehouse auto-scaling ran 2 workers concurrently"], correct: 1, why: "Because INSERT INTO blindly appended without deleting/replacing or MERGEing the logical partition, retry #1 inserted all 48,120 rows a second time." },
        { q: "2. Best Long-Term Architectural Fix?", choices: ["Set Airflow retries=0 so failed tasks stop immediately", "Replace INSERT INTO with idempotent DELETE+INSERT per partition or atomic MERGE/INSERT OVERWRITE on ds", "Add DISTINCT on every downstream BI chart", "Switch batch interval from daily to weekly"], correct: 1, why: "Partition overwrite / DELETE+INSERT / MERGE guarantees safe retries: running ds=2026-12-10 once or ten times always produces 48,120 rows." }
      ]
    },
    {
      id: "inc-bq-bill",
      title: "🚨 14× Cloud Warehouse Scan Spike ($1,800 Overnight)",
      severity: "SEV-2",
      summary: "Monthly BigQuery slot/bytes alert fired after a new Looker dashboard went live scanning 42 TB overnight instead of 3 TB.",
      telemetry: {
        logs: "Job 8821: scanned 4.2 TB per dashboard load x 10 users",
        metrics: "Table events_raw: 4.2 TB, partitioned by DATE(event_ts), clustered by country",
        sql: "SELECT user_id, COUNT(*) FROM events_raw WHERE CAST(event_ts AS STRING) LIKE '2026-12-10%' GROUP BY 1;"
      },
      stages: [
        { q: "1. Why did BigQuery scan the full 4.2 TB table?", choices: ["Clustering by country disabled partitioning", "Wrapping the partition column event_ts in CAST(... AS STRING) LIKE disabled partition pruning", "COUNT(*) always requires a full table scan", "Looker forgot LIMIT 100"], correct: 1, why: "Applying functions/casts to a partitioned column breaks predicate pushdown, forcing a full scan across every historical partition." },
        { q: "2. Fix the query to restore single-day partition pruning?", choices: ["Use event_ts >= '2026-12-10' AND event_ts < '2026-12-11' directly on raw partition column", "Move LIKE into HAVING clause", "Add ORDER BY event_ts DESC", "Change COUNT(*) to COUNT(1)"], correct: 0, why: "Direct range predicates on the bare partition column let the engine read only the 2026-12-10 partition." }
      ]
    },
    {
      id: "inc-spark-skew",
      title: "🚨 Spark Job Stuck at 99% (199/200 Tasks) & OOM",
      severity: "SEV-1",
      summary: "Daily user_id enrichment job finishes 199 tasks in 40 seconds, then task #187 hangs for 45 minutes and crashes with ExecutorLostFailure (OOM).",
      telemetry: {
        logs: "Executor 4: java.lang.OutOfMemoryError: GC overhead limit exceeded\nShuffle spill (disk): 48.2 GB on Task 187 alone",
        metrics: "99.9% of users have 1-50 events; customer_id=NULL has 620,000,000 rows",
        sql: "events.join(dim_users, on='customer_id', how='left')"
      },
      stages: [
        { q: "1. What is causing task #187 to OOM while 199 tasks finish instantly?", choices: ["Spark driver memory is too small", "Data skew on customer_id (anonymous NULLs/hot key) hashing 620M rows to 1 partition", "Parquet compression ratio is too high", "Left join cannot run in parallel"], correct: 1, why: "Hash partitioning sends every identical NULL/hot key to the exact same reducer task, exhausting its memory." },
        { q: "2. Cleanest way to eliminate skew if dim_users is only 45 MB?", choices: ["Broadcast join broadcast(dim_users) (or filter NULLs / salt the hot key)", "Increase spark.sql.shuffle.partitions from 200 to 20,000", "Replace LEFT JOIN with CROSS JOIN", "Disable adaptive query execution"], correct: 0, why: "Broadcasting the tiny 45 MB dimension avoids shuffling the 620M-row events table completely." }
      ]
    },
    {
      id: "inc-kafka-lag",
      title: "🚨 Kafka Consumer Group Lag Climbing Despite Scaling to 12 Pods",
      severity: "SEV-2",
      summary: "On-call scaled Kubernetes consumer pods from 4 to 12 during Black Friday traffic, yet Kafka lag continues climbing and CPU on 8 pods stays at 1%.",
      telemetry: {
        logs: "ConsumerGroupMetadata: group=click-ingestor, activeMembers=12, assignedPartitions=[4 pods hold 1 each, 8 pods idle]",
        metrics: "Topic clicks-prod: partitions=4, replication=3, msg/sec=140,000",
        sql: "partition_count(topic='clicks-prod') == 4 < consumer_instances == 12"
      },
      stages: [
        { q: "1. Why are 8 out of 12 pods sitting idle with 0 messages?", choices: ["Kafka only delivers each partition to at most ONE consumer inside the same consumer group", "Kubernetes autoscaler blocked network egress", "Replication factor 3 caps consumers to 3", "JSON deserialization paused polling"], correct: 0, why: "Max parallelism within a Kafka consumer group equals the topic's partition count (4)." },
        { q: "2. Immediate architectural fix to scale throughput beyond 4 pods?", choices: ["Add 20 more pods anyway", "Increase topic partitions (e.g. 4 → 16) matching desired consumer concurrency + switch to batch inserts", "Create 3 consumer groups with the same group.id", "Reduce retention.ms to 1 hour"], correct: 1, why: "Increasing partitions unlocks parallel assignment across more consumer instances in the group." }
      ]
    },
    {
      id: "inc-watermark",
      title: "🚨 Mobile Telemetry Revenue Drops 18% Every Weekend",
      severity: "SEV-2",
      summary: "Subway riders lose cell signal and upload purchase events 4 hours late. Your Spark Structured Streaming hourly aggregation drops those events silently.",
      telemetry: {
        logs: "withWatermark('event_time', '15 minutes') -> dropping late rows > 15m behind max event_time",
        metrics: "Subway offline sync delay p95: 3.8 hours",
        sql: "stream.withWatermark('event_time', '15 minutes').groupBy(window('event_time', '1 hour')).sum('amount')"
      },
      stages: [
        { q: "1. Why are late mobile purchases silently missing from the Silver table?", choices: ["Event time watermark is too tight (15 min < 4 hr offline subway delay), evicting window state early", "Spark dropped null timestamps", "Kafka deleted offsets", "Processing time windows run twice"], correct: 0, why: "Once the watermark advances past a window's end + 15m threshold, Spark finalizes state and silently drops delayed records." },
        { q: "2. Best production pattern without keeping infinite streaming state?", choices: ["Increase streaming watermark to 7 days in RAM", "Capture late arrivals into a Bronze/late-events table via allowed lateness & run a periodic batch backfill/MERGE", "Switch from event_time to processing_time", "Reject offline mobile purchases"], correct: 1, why: "Keep streaming state bounded while landing raw events into Bronze so a scheduled backfill MERGE reconciles late arrivals accurately." }
      ]
    },
    {
      id: "inc-schema-break",
      title: "🚨 Upstream Service Changed `status` Int to String & Broke Finance",
      severity: "SEV-1",
      summary: "Payment microservice deployed at 02:10 changing status from integer 200 to string 'PAID'. Bronze succeeded, but 6 morning Finance dashboards failed with cast errors.",
      telemetry: {
        logs: "dbt run ERROR: Could not cast string 'PAID' to INT64 in model int_payments_clean",
        metrics: "0 Schema Registry validation on producer; 6 downstream marts impacted",
        sql: "WHERE status = 200  -- fails when JSON sends 'PAID'"
      },
      stages: [
        { q: "1. How do you stop breaking changes BEFORE they corrupt warehouse tables?", choices: ["Enforce Schema Contracts (Schema Registry compatibility + Bronze Quarantine DLQ for invalid records)", "Cast everything as STRING everywhere", "Disable dbt not_null tests", "Email backend teams once a month"], correct: 0, why: "Data contracts at producer/ingestion boundaries plus quarantining malformed rows prevent bad schemas from crashing downstream finance marts." },
        { q: "2. How should `int_payments_clean` recover today safely?", choices: ["Delete yesterday's data", "Handle both legacy code '200' and 'PAID' via normalized mapping in staging + add accepted_values dbt test", "Turn off dashboards until backend reverts", "Rename table"], correct: 1, why: "Staging layers isolate upstream churn by normalizing legacy + new enum values while dbt schema tests guard marts." }
      ]
    }
  ];

  const ARCH_SCENARIOS = [
    {
      id: "arch-gdpr-lake",
      title: "🏗️ Scenario 1: Analytics Warehouse with GDPR Right-to-Delete & Time Travel",
      constraints: "Requirements: 5 TB daily events, analysts query via SQL, legally must hard-delete individual user_id rows within 24h AND support 30-day time-travel audits.",
      layers: [
        { name: "Ingestion", opts: [{ id: "kafka_cdc", label: "Kafka + Debezium CDC / Event Collector", pts: 20, why: "Captures reliable ordered streams cleanly." }, { id: "ftp_csv", label: "Daily Uncompressed FTP CSV", pts: 5, why: "No schema enforcement or streaming durability." }] },
        { name: "Storage Format", opts: [{ id: "iceberg", label: "Apache Iceberg / Delta Lake (ACID Table Format over Parquet)", pts: 25, why: "Provides row-level MERGE/DELETE + 30-day snapshot time-travel!" }, { id: "raw_json", label: "Gzipped JSON Lines on S3", pts: 5, why: "Cannot efficiently delete single user_ids without rewriting whole day files." }] },
        { name: "Partitioning", opts: [{ id: "day_bucket", label: "Daily Partition (event_date) + Z-Order/Bucket by user_id", pts: 20, why: "Balances file sizes while pruning directly to deleted users." }, { id: "uid_part", label: "Partition Folders by user_id (1M+ folders)", pts: 0, why: "Creates millions of tiny metadata files (small-files nightmare)." }] },
        { name: "Transform", opts: [{ id: "dbt_inc", label: "dbt Incremental MERGE Models + Data Quality Tests", pts: 20, why: "Handles updates/deletes cleanly with built-in contracts." }, { id: "cron_py", label: "Ad-hoc Python script rewriting full 5 TB table daily", pts: 5, why: "Massive cost and SLA miss." }] },
        { name: "Serving", opts: [{ id: "mart_sec", label: "Governed Warehouse Marts + Row/Column Masking", pts: 15, why: "Isolates PII cleanly for analytics." }, { id: "s3_open", label: "Direct BI access to Raw Bronze PII JSONs", pts: 0, why: "Security & governance violation." }] }
      ]
    },
    {
      id: "arch-fraud",
      title: "🏗️ Scenario 2: Sub-Second Card Fraud Scoring + Historical ML Features",
      constraints: "Requirements: < 300ms fraud decision on swipe, plus exact 7-day rolling velocity features synced cleanly with offline ML training (avoid training/serving skew).",
      layers: [
        { name: "Ingestion", opts: [{ id: "kafka", label: "Apache Kafka Partitioned by card_id", pts: 20, why: "Strict per-card ordering under sub-100ms latency." }, { id: "s3_batch", label: "Hourly Batch Export to S3", pts: 0, why: "Hour delay misses real-time fraud completely." }] },
        { name: "Stream Compute", opts: [{ id: "flink_spark", label: "Flink / Structured Streaming Stateful Window (Event Time + Watermark)", pts: 25, why: "Maintains exact per-card rolling windows in real time." }, { id: "airflow_1h", label: "Airflow SQL running every 15 minutes", pts: 5, why: "Far too slow for 300ms SLA." }] },
        { name: "Feature Store", opts: [{ id: "dual_store", label: "Online KV Store (Redis/DynamoDB) + Offline Parquet/Warehouse", pts: 25, why: "Same transformation logic serves <10ms online lookups and consistent offline training." }, { id: "pg_only", label: "Single Unindexed OLTP Postgres for Analytics & Serving", pts: 5, why: "Heavy analytic scans contend with live checkout." }] },
        { name: "Schema Safety", opts: [{ id: "registry", label: "Schema Registry (BACKWARD Compatible) + Dead Letter Queue", pts: 15, why: "Stops malformed swipe payloads without halting pipeline." }, { id: "ignore_err", label: "try/except pass dropping errors silently", pts: 0, why: "Silent fraud blindspots." }] },
        { name: "Audit Trail", opts: [{ id: "append_bronze", label: "Immutable Bronze Append Log of Every Decision & Feature Snapshot", pts: 15, why: "Essential for regulatory & ML feature debugging." }, { id: "overwrite_mem", label: "Overwrite scores in Redis with no log", pts: 0, why: "Zero auditability." }] }
      ]
    },
    {
      id: "arch-iot-lakehouse",
      title: "🏗️ Scenario 3: Cost-Efficient IoT Factory Telemetry (500K Sensors)",
      constraints: "Requirements: Bursty spikes when factory Wi-Fi reconnects; optimize storage cost & BI query speed over 2 years of history.",
      layers: [
        { name: "Ingestion", opts: [{ id: "queue_buf", label: "Managed Queue (Kinesis/PubSub) + Micro-Batch Buffered Writer", pts: 20, why: "Absorbs reconnect bursts safely without overwhelming storage." }, { id: "direct_db", label: "500K sensors opening direct DB connections", pts: 0, why: "Exhausts database connection pool immediately." }] },
        { name: "Storage Format", opts: [{ id: "parquet_comp", label: "Columnar Parquet + ZSTD Compression + Compaction Job", pts: 25, why: "Achieves 8–12× compression and skips unread columns." }, { id: "csv_uncomp", label: "Uncompressed Row-Based CSV Files", pts: 0, why: "Bloated storage and full-row I/O." }] },
        { name: "Partitioning", opts: [{ id: "hour_dev", label: "Date Partition + Periodic Compaction (~128 MB files)", pts: 20, why: "Prevents tiny-file explosion during bursty reconnects." }, { id: "sec_part", label: "Partition by second (yyyy/mm/dd/hh/mm/ss)", pts: 0, why: "Creates millions of 2 KB files." }] },
        { name: "Late Data", opts: [{ id: "upsert_silver", label: "Bronze Immutable Log + Watermarked Silver + Daily MERGE Backfill", pts: 20, why: "Handles Wi-Fi disconnect delays cleanly without dropping rows." }, { id: "drop_late", label: "Drop anything > 60 seconds late", pts: 5, why: "Loses offline factory telemetry." }] },
        { name: "Gold Serving", opts: [{ id: "preagg_mart", label: "Hourly Pre-Aggregated Gold Rollup Marts", pts: 15, why: "Sub-second dashboards without rescanning billions of raw ticks." }, { id: "raw_bi", label: "BI queries scanning raw ticks live", pts: 5, why: "Slow & expensive." }] }
      ]
    }
  ];

  let incSubMode = "incidents"; // incidents | arch
  let activeIncIdx = 0;
  let incStageSelections = {}; // { incId: [chosenIdx0, chosenIdx1] }
  let incTelemetryTab = "logs";

  let activeArchIdx = 0;
  let archSelections = {}; // { archId: { layerName: optId } }
  let archEvaluated = false;

  function renderIncidentsTab(panel) {
    panel.innerHTML = "";
    const head = document.createElement("div");
    head.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
    head.innerHTML = `<div><h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">🚨 3 AM Incident Simulator &amp; System Architecture Builder</h3>`
      + `<p class="text-xs text-[var(--muted-foreground)]">Practice real production debugging and end-to-end architecture trade-offs.</p></div>`;
    const subRow = document.createElement("div");
    subRow.className = "flex flex-wrap gap-2";
    [
      { key: "incidents", label: `🔥 3 AM Production Incidents (${INCIDENTS.length})` },
      { key: "arch", label: `🏗️ Architecture Trade-Off Builder (${ARCH_SCENARIOS.length})` }
    ].forEach((m) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.incSub = m.key;
      b.className = `text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
        incSubMode === m.key ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]" : "border-[var(--border)] bg-[var(--content)]"
      }`;
      b.textContent = m.label;
      b.addEventListener("click", () => { incSubMode = m.key; renderIncidentsTab(panel); });
      subRow.appendChild(b);
    });
    head.appendChild(subRow);
    panel.appendChild(head);

    if (incSubMode === "incidents") drawIncidentSimulator(panel);
    else drawArchitectureBuilder(panel);
  }

  function drawIncidentSimulator(panel) {
    const study = getStudy();
    const completedMap = study ? (study.getStore().incidentsCompleted || {}) : {};

    const selCard = document.createElement("div");
    selCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2";
    INCIDENTS.forEach((inc, idx) => {
      const done = !!completedMap[inc.id];
      const b = document.createElement("button");
      b.type = "button";
      b.className = `text-left p-2.5 rounded-lg border cursor-pointer transition ${
        idx === activeIncIdx ? "border-[var(--primary)] bg-[var(--content)] ring-1 ring-[var(--primary)]" : "border-[var(--border)] bg-[var(--background)] hover:bg-[var(--content)]"
      }`;
      b.innerHTML = `<div class="flex items-center justify-between text-[11px] font-bold"><span class="text-rose-500">${inc.severity}</span><span>${done ? "✅ Resolved" : "⏳ Open"}</span></div>`
        + `<div class="text-xs font-semibold text-[var(--foreground)] truncate mt-0.5">${esc(inc.title.replace(/^🚨\s*/, ""))}</div>`;
      b.addEventListener("click", () => { activeIncIdx = idx; renderIncidentsTab(panel); });
      selCard.appendChild(b);
    });
    panel.appendChild(selCard);

    const inc = INCIDENTS[activeIncIdx];
    const work = document.createElement("div");
    work.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4";
    work.innerHTML = `<div><div class="text-xs font-bold text-rose-500">${inc.severity} ON-CALL ALERT</div>`
      + `<h4 class="text-base font-bold text-[var(--foreground)] mt-0.5">${esc(inc.title)}</h4>`
      + `<p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">${esc(inc.summary)}</p></div>`;

    // Telemetry Inspector Tabs
    const telBox = document.createElement("div");
    telBox.className = "rounded-xl border border-[var(--border)] bg-[var(--content)] overflow-hidden";
    const telTabs = document.createElement("div");
    telTabs.className = "flex border-b border-[var(--border)] bg-[var(--card)]/50 px-2 pt-2 gap-1.5";
    [
      { key: "logs", label: "📜 Logs" },
      { key: "metrics", label: "📈 Metrics" },
      { key: "sql", label: "💻 Pipeline Code" }
    ].forEach((t) => {
      const tb = document.createElement("button");
      tb.type = "button";
      tb.className = `text-xs font-semibold px-3 py-1.5 rounded-t-lg border-t border-l border-r cursor-pointer ${
        incTelemetryTab === t.key ? "bg-[var(--content)] border-[var(--border)] text-[var(--foreground)]" : "border-transparent text-[var(--muted-foreground)]"
      }`;
      tb.textContent = t.label;
      tb.addEventListener("click", () => { incTelemetryTab = t.key; renderIncidentsTab(panel); });
      telTabs.appendChild(tb);
    });
    const telPre = document.createElement("pre");
    telPre.className = "p-3.5 font-mono text-xs whitespace-pre-wrap break-words overflow-x-auto leading-relaxed";
    telPre.textContent = inc.telemetry[incTelemetryTab] || "";
    telBox.appendChild(telTabs);
    telBox.appendChild(telPre);
    work.appendChild(telBox);

    // 2 Decision Stages
    const selArr = incStageSelections[inc.id] || [];
    let allRight = true;
    inc.stages.forEach((st, si) => {
      const stDiv = document.createElement("div");
      stDiv.className = "p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] space-y-2";
      stDiv.innerHTML = `<div class="text-xs sm:text-sm font-bold text-[var(--foreground)]">${esc(st.q)}</div>`;
      const chosen = selArr[si];
      if (chosen !== st.correct) allRight = false;

      st.choices.forEach((ch, ci) => {
        const isPicked = chosen === ci;
        const isRight = ci === st.correct;
        const btn = document.createElement("button");
        btn.type = "button";
        let cls = "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]";
        if (isPicked) {
          cls = isRight ? "border-emerald-500 bg-emerald-500/15 text-emerald-400 font-semibold" : "border-rose-500 bg-rose-500/15 text-rose-400";
        }
        btn.className = `w-full text-left text-xs p-2.5 rounded-lg border transition cursor-pointer ${cls}`;
        btn.textContent = `${isPicked ? (isRight ? "✅ " : "❌ ") : ""}${ch}`;
        btn.addEventListener("click", () => {
          if (!incStageSelections[inc.id]) incStageSelections[inc.id] = [];
          incStageSelections[inc.id][si] = ci;
          const allCorrectNow = inc.stages.every((s, k) => incStageSelections[inc.id][k] === s.correct);
          if (study) {
            if (allCorrectNow) {
              study.getStore().incidentsCompleted[inc.id] = true;
            }
            study.recordActivity(1);
          }
          renderIncidentsTab(panel);
        });
        stDiv.appendChild(btn);
      });

      if (chosen !== undefined) {
        const fb = document.createElement("div");
        fb.className = `text-xs p-2 rounded-lg ${chosen === st.correct ? "text-emerald-500 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10"}`;
        fb.textContent = chosen === st.correct ? `✅ ${st.why}` : "❌ Not the root mechanism here — inspect the Telemetry tab above and try another option.";
        stDiv.appendChild(fb);
      }
      work.appendChild(stDiv);
    });

    if (allRight) {
      const win = document.createElement("div");
      win.className = "p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-500";
      win.textContent = "🎉 Incident Resolved! Postmortem verified cleanly.";
      work.appendChild(win);
    }
    panel.appendChild(work);
  }

  function drawArchitectureBuilder(panel) {
    const study = getStudy();
    const archSel = document.createElement("div");
    archSel.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-3.5 flex flex-wrap gap-2";
    ARCH_SCENARIOS.forEach((sc, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
        idx === activeArchIdx ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]" : "border-[var(--border)] bg-[var(--content)]"
      }`;
      b.textContent = sc.title.replace(/^🏗️\s*/, "");
      b.addEventListener("click", () => { activeArchIdx = idx; archEvaluated = false; renderIncidentsTab(panel); });
      archSel.appendChild(b);
    });
    panel.appendChild(archSel);

    const sc = ARCH_SCENARIOS[activeArchIdx];
    if (!archSelections[sc.id]) archSelections[sc.id] = {};
    const curMap = archSelections[sc.id];

    const work = document.createElement("div");
    work.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4";
    work.innerHTML = `<div><h4 class="text-base font-bold text-[var(--foreground)]">${esc(sc.title)}</h4>`
      + `<p class="text-xs text-[var(--muted-foreground)] mt-1">${esc(sc.constraints)}</p></div>`;

    // Live interactive flow diagram
    const flow = document.createElement("div");
    flow.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] flex flex-wrap items-center gap-1.5 text-xs";
    sc.layers.forEach((layer, li) => {
      const opt = layer.opts.find((o) => o.id === curMap[layer.name]);
      const chip = document.createElement("span");
      chip.className = `px-2 py-1 rounded border font-mono text-[11px] ${opt ? "border-[var(--primary)] bg-[var(--card)] text-[var(--foreground)]" : "border-dashed border-[var(--border)] text-[var(--muted-foreground)]"}`;
      chip.textContent = `${layer.name}: ${opt ? opt.label.split(" ")[0] : "?"}`;
      flow.appendChild(chip);
      if (li < sc.layers.length - 1) {
        const arr = document.createElement("span");
        arr.className = "text-[var(--muted-foreground)]";
        arr.textContent = "→";
        flow.appendChild(arr);
      }
    });
    work.appendChild(flow);

    sc.layers.forEach((layer) => {
      const box = document.createElement("div");
      box.className = "p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-2";
      box.innerHTML = `<div class="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">${esc(layer.name)}</div>`;
      const row = document.createElement("div");
      row.className = "grid grid-cols-1 sm:grid-cols-2 gap-2";
      layer.opts.forEach((opt) => {
        const picked = curMap[layer.name] === opt.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `text-left text-xs p-2.5 rounded-lg border cursor-pointer transition ${
          picked ? "border-[var(--primary)] bg-[var(--primary)]/15 font-semibold text-[var(--foreground)] ring-1 ring-[var(--primary)]" : "border-[var(--border)] bg-[var(--card)]"
        }`;
        btn.textContent = opt.label;
        btn.addEventListener("click", () => {
          curMap[layer.name] = opt.id;
          archEvaluated = false;
          renderIncidentsTab(panel);
        });
        row.appendChild(btn);
      });
      box.appendChild(row);
      work.appendChild(box);
    });

    const evalBtn = document.createElement("button");
    evalBtn.type = "button";
    evalBtn.id = "archEvaluateBtn";
    evalBtn.className = "min-h-[42px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-semibold cursor-pointer";
    evalBtn.textContent = "⚖️ Evaluate Architecture Score";
    evalBtn.addEventListener("click", () => {
      archEvaluated = true;
      let score = 0;
      sc.layers.forEach((l) => {
        const opt = l.opts.find((o) => o.id === curMap[l.name]);
        if (opt) score += opt.pts;
      });
      if (study) {
        study.getStore().architecturesCompleted[sc.id] = Math.max(study.getStore().architecturesCompleted[sc.id] || 0, score);
        study.recordActivity(1);
      }
      renderIncidentsTab(panel);
    });
    work.appendChild(evalBtn);

    if (archEvaluated) {
      let score = 0;
      const notes = [];
      sc.layers.forEach((l) => {
        const opt = l.opts.find((o) => o.id === curMap[l.name]);
        if (opt) {
          score += opt.pts;
          notes.push(`${opt.pts >= 15 ? "✅" : "⚠️"} <strong>${esc(l.name)}:</strong> ${esc(opt.why)} (+${opt.pts} pts)`);
        } else {
          notes.push(`❌ <strong>${esc(l.name)}:</strong> Not selected (+0 pts)`);
        }
      });
      const resBox = document.createElement("div");
      resBox.id = "archScorecardResult";
      resBox.className = `p-4 rounded-xl border space-y-2 text-xs ${score >= 85 ? "border-emerald-500/50 bg-emerald-500/10" : "border-amber-500/50 bg-amber-500/10"}`;
      resBox.innerHTML = `<div class="text-sm font-bold">${score >= 85 ? "🏆 Production-Grade Architecture" : "🔧 Needs Trade-Off Tuning"}: ${score} / 100</div>`
        + `<div class="space-y-1">${notes.map((n) => `<div>${n}</div>`).join("")}</div>`;
      work.appendChild(resBox);
    }

    panel.appendChild(work);
  }

  // ==================== 3. CURATED GUIDED STUDY TRACKS ====================
  let expandedTrackId = null;

  function buildCuratedTracks(meta) {
    const p2Sql = meta.filter((m) => m.phase_num === 2 && m.mode === "sql").slice(0, 50).map((m) => m.id);
    const p1Py = meta.filter((m) => m.phase_num === 1 && m.category === "coding").map((m) => m.id);
    const modelingLake = meta.filter((m) => (m.phase_num === 2 || m.phase_num === 3) && m.category === "concept").slice(0, 40).map((m) => m.id);
    const cloudOrch = meta.filter((m) => (m.phase_num === 4 || m.phase_num === 5)).slice(0, 45).map((m) => m.id);
    // 7-Day Interview Cram: 7 problems from each phase = 35 total
    const cramIds = [];
    [1, 2, 3, 4, 5].forEach((ph) => {
      const cod = meta.filter((m) => m.phase_num === ph && m.category === "coding").slice(0, 3).map((m) => m.id);
      const con = meta.filter((m) => m.phase_num === ph && m.category === "concept").slice(0, 4).map((m) => m.id);
      cramIds.push(...cod, ...con);
    });

    return [
      { id: "cram-35", title: "⚡ 7-Day Data Engineer Interview Cram (35 Qs)", desc: "High-yield cross-phase sprint: 3 Coding + 4 Concepts from every Phase (1–5).", ids: cramIds },
      { id: "de-sql-50", title: "🗃️ DE SQL 50 (Core Queries, Windows & Optimization)", desc: "The essential 50 SQLite/PostgreSQL hands-on queries from Phase 2.", ids: p2Sql },
      { id: "py-ingest-20", title: "🐍 Production Python Ingestion 20", desc: "Guard clauses, backoff retries, Pydantic-style contracts, streaming & deduplication.", ids: p1Py },
      { id: "modeling-lake-40", title: "🧱 Data Modeling & Lakehouse Mastery (40 Qs)", desc: "Star schemas, SCD Type 2, Parquet internals, Iceberg/Delta, MinIO & DuckDB.", ids: modelingLake },
      { id: "cloud-orch-45", title: "☁️ Cloud Warehouse, dbt & Airflow CI/CD (45 Qs)", desc: "BigQuery partitioning, dbt incremental models, Airflow determinism & Kafka/Spark.", ids: cloudOrch }
    ];
  }

  function renderTracksTab(panel) {
    const hub = getHub();
    if (!hub) return;
    const meta = hub.getMeta();
    const solvedMap = hub.getSolvedMap();
    const tracks = buildCuratedTracks(meta);

    panel.innerHTML = "";
    const header = document.createElement("div");
    header.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4";
    header.innerHTML = `<h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">🗺️ Curated Study Tracks</h3>`
      + `<p class="text-xs text-[var(--muted-foreground)] mt-0.5">Structured playlists inspired by LeetCode SQL 50 — pick a path and resume with 1 tap.</p>`;
    panel.appendChild(header);

    tracks.forEach((tr) => {
      const total = tr.ids.length;
      const solved = tr.ids.filter((id) => !!solvedMap[id]).length;
      const pct = total ? Math.round((solved / total) * 100) : 0;
      const nextUnsolved = tr.ids.find((id) => !solvedMap[id]) || tr.ids[0];

      const card = document.createElement("div");
      card.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3";
      const top = document.createElement("div");
      top.className = "flex flex-col sm:flex-row sm:items-center justify-between gap-2";
      top.innerHTML = `<div><div class="text-sm font-bold text-[var(--foreground)]">${esc(tr.title)}</div>`
        + `<div class="text-xs text-[var(--muted-foreground)]">${esc(tr.desc)}</div></div>`;

      const btns = document.createElement("div");
      btns.className = "flex items-center gap-2 shrink-0";
      const resumeBtn = document.createElement("button");
      resumeBtn.type = "button";
      resumeBtn.className = "text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer";
      resumeBtn.textContent = solved === total ? "Review Track →" : "Resume Next →";
      resumeBtn.addEventListener("click", () => hub.openPracticeProblem(nextUnsolved));

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "text-xs px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--secondary)] cursor-pointer";
      toggleBtn.textContent = expandedTrackId === tr.id ? "▲ Hide List" : `▼ View (${total})`;
      toggleBtn.addEventListener("click", () => {
        expandedTrackId = expandedTrackId === tr.id ? null : tr.id;
        renderTracksTab(panel);
      });
      btns.appendChild(resumeBtn);
      btns.appendChild(toggleBtn);
      top.appendChild(btns);
      card.appendChild(top);

      const prog = document.createElement("div");
      prog.className = "space-y-1";
      prog.innerHTML = `<div class="flex justify-between text-xs"><span class="text-[var(--muted-foreground)]">Progress</span><span class="font-bold">${solved} / ${total} (${pct}%)</span></div>`
        + `<div class="h-2 rounded-full bg-[var(--content)] overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div>`;
      card.appendChild(prog);

      if (expandedTrackId === tr.id) {
        const list = document.createElement("div");
        list.className = "grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-[var(--border)] max-h-60 overflow-y-auto";
        tr.ids.forEach((pid) => {
          const m = hub.getMetaById(pid);
          if (!m) return;
          const ok = !!solvedMap[pid];
          const item = document.createElement("button");
          item.type = "button";
          item.className = "text-left text-xs p-2 rounded border border-[var(--border)] bg-[var(--content)] hover:border-[var(--primary)] truncate cursor-pointer";
          item.textContent = `${ok ? "✅" : "⬜"} P${m.phase_num} #${m.id}: ${m.title}`;
          item.addEventListener("click", () => hub.openPracticeProblem(pid));
          list.appendChild(item);
        });
        card.appendChild(list);
      }
      panel.appendChild(card);
    });
  }

  // ==================== 4. TIMED MOCK INTERVIEW SIMULATOR ====================
  let mockState = null;
  let mockTimerId = null;

  function buildMockProblems(conceptCount, sqlCount, pyCount) {
    const hub = getHub();
    const meta = hub.getMeta();
    const seed = Date.now();
    const shuffle = (arr, s) => {
      const c = arr.slice();
      for (let i = c.length - 1; i > 0; i--) {
        const j = Math.floor(((Math.sin(s + i * 31) + 1) * 0.5) * (i + 1)) % (i + 1);
        [c[i], c[j]] = [c[j], c[i]];
      }
      return c;
    };
    const concepts = shuffle(meta.filter((m) => hub.getCategory(m) === "concept"), seed).slice(0, conceptCount);
    const sqls = shuffle(meta.filter((m) => m.mode === "sql"), seed + 13).slice(0, sqlCount);
    const pys = shuffle(meta.filter((m) => m.category === "coding" && m.mode !== "sql"), seed + 29).slice(0, pyCount);
    return [...concepts, ...sqls, ...pys];
  }

  function fmtMinSec(sec) {
    const s = Math.max(0, sec);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function renderMockExamTab(panel) {
    const hub = getHub();
    const study = getStudy();
    if (!hub || !study) return;
    panel.innerHTML = "";

    if (!mockState) {
      if (mockTimerId) { clearInterval(mockTimerId); mockTimerId = null; }
      const launcher = document.createElement("div");
      launcher.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 space-y-4";
      launcher.innerHTML = `<div><h3 class="text-base font-bold text-[var(--foreground)]">⏱️ Timed Data Engineer Mock Interview</h3>`
        + `<p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">Simulates real interview constraints: Hints and Answer Explanations stay locked until you submit the exam, ending with a Readiness Scorecard.</p></div>`;

      const row = document.createElement("div");
      row.className = "flex flex-wrap gap-2.5";
      [
        { label: "🎯 20-Min Tech Screen (6 Concepts + 1 SQL + 1 Python)", secs: 1200, c: 6, s: 1, p: 1 },
        { label: "🏆 45-Min Full DE Onsite (10 Concepts + 2 SQL + 1 Python)", secs: 2700, c: 10, s: 2, p: 1 }
      ].forEach((cfg) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "min-h-[42px] px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs sm:text-sm font-semibold cursor-pointer";
        b.textContent = cfg.label;
        b.addEventListener("click", () => {
          const items = buildMockProblems(cfg.c, cfg.s, cfg.p);
          mockState = {
            title: cfg.label,
            items,
            idx: 0,
            totalSecs: cfg.secs,
            remainingSecs: cfg.secs,
            answers: {},
            codingPassed: {},
            submitted: false,
            results: {}
          };
          if (mockTimerId) clearInterval(mockTimerId);
          mockTimerId = setInterval(() => {
            if (!mockState || mockState.submitted) return;
            mockState.remainingSecs = Math.max(0, mockState.remainingSecs - 1);
            const el = document.getElementById("mockTimerReadout");
            if (el) el.textContent = fmtMinSec(mockState.remainingSecs);
            if (mockState.remainingSecs === 0) {
              submitMockExam(panel);
            }
          }, 1000);
          renderMockExamTab(panel);
        });
        row.appendChild(b);
      });
      launcher.appendChild(row);

      const hist = (study.getStore().mocks?.history || []);
      if (hist.length > 0) {
        const hBox = document.createElement("div");
        hBox.className = "pt-3 border-t border-[var(--border)] space-y-1.5";
        hBox.innerHTML = `<div class="text-xs font-bold text-[var(--muted-foreground)] uppercase">Past Mock Exam Attempts</div>`
          + hist.slice(-5).reverse().map((h) => `<div class="text-xs">${esc(h.date)} • <strong>${h.pct}%</strong> (${h.correct}/${h.total}) — ${esc(h.level)}</div>`).join("");
        launcher.appendChild(hBox);
      }
      panel.appendChild(launcher);
      return;
    }

    if (mockState.submitted) {
      const total = mockState.items.length;
      const correct = mockState.items.filter((m) => mockState.results[m.id]).length;
      const pct = Math.round((correct / Math.max(1, total)) * 100);
      const level = pct >= 85 ? "Senior DE Ready" : (pct >= 65 ? "Mid-Level Ready" : "Foundational — Review Weak Spots");

      const resCard = document.createElement("div");
      resCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 space-y-4";
      resCard.innerHTML = `<h3 class="text-base font-bold ${pct >= 65 ? "text-emerald-500" : "text-amber-500"}">📊 Mock Interview Scorecard: ${pct}% (${correct} / ${total})</h3>`
        + `<div class="text-sm font-semibold">Readiness Band: <span class="text-[var(--primary)]">${level}</span> • Time Used: ${fmtMinSec(mockState.totalSecs - mockState.remainingSecs)}</div>`
        + `<p class="text-xs text-[var(--muted-foreground)]">All missed questions were automatically added to 🧠 Weak Spots.</p>`;

      const breakdown = document.createElement("div");
      breakdown.className = "space-y-1.5";
      mockState.items.forEach((m, i) => {
        const ok = !!mockState.results[m.id];
        const row = document.createElement("div");
        row.className = "p-2 rounded border border-[var(--border)] bg-[var(--content)] flex items-center justify-between gap-2 text-xs";
        row.innerHTML = `<span class="truncate">${ok ? "✅" : "❌"} Q${i + 1} (P${m.phase_num} #${m.id}): ${esc(m.title)}</span>`;
        const openB = document.createElement("button");
        openB.type = "button";
        openB.className = "shrink-0 text-xs px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer";
        openB.textContent = "Review →";
        openB.addEventListener("click", () => hub.openPracticeProblem(m.id));
        row.appendChild(openB);
        breakdown.appendChild(row);
      });
      resCard.appendChild(breakdown);

      const doneBtn = document.createElement("button");
      doneBtn.type = "button";
      doneBtn.className = "min-h-[40px] px-4 py-2 rounded-lg bg-[var(--secondary)] border border-[var(--border)] text-xs font-semibold cursor-pointer";
      doneBtn.textContent = "Back to Mock Exam Launcher";
      doneBtn.addEventListener("click", () => { mockState = null; renderMockExamTab(panel); });
      resCard.appendChild(doneBtn);
      panel.appendChild(resCard);
      return;
    }

    // Active Mock Exam UI
    const topBar = document.createElement("div");
    topBar.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-3.5 space-y-3";
    topBar.innerHTML = `<div class="flex items-center justify-between gap-2 flex-wrap">`
      + `<div class="text-xs font-bold">⏱️ ${esc(mockState.title)} • Hints &amp; Solutions Locked</div>`
      + `<div class="flex items-center gap-2"><span id="mockTimerReadout" class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[var(--content)] border border-[var(--border)]">${fmtMinSec(mockState.remainingSecs)}</span>`
      + `<button id="mockSubmitBtn" type="button" class="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer">Submit Exam &amp; Grade</button></div></div>`;

    const pills = document.createElement("div");
    pills.className = "flex flex-wrap gap-1.5";
    mockState.items.forEach((m, i) => {
      const answered = Boolean(mockState.answers[m.id] || mockState.codingPassed[m.id]);
      const pBtn = document.createElement("button");
      pBtn.type = "button";
      pBtn.className = `text-xs px-2.5 py-1 rounded-md border cursor-pointer ${
        i === mockState.idx ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] font-bold" : "border-[var(--border)] bg-[var(--content)]"
      }`;
      pBtn.textContent = `Q${i + 1}${answered ? " •" : ""}`;
      pBtn.addEventListener("click", () => { mockState.idx = i; renderMockExamTab(panel); });
      pills.appendChild(pBtn);
    });
    topBar.appendChild(pills);
    panel.appendChild(topBar);
    document.getElementById("mockSubmitBtn")?.addEventListener("click", () => submitMockExam(panel));

    const qCard = document.createElement("div");
    qCard.className = "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4";
    panel.appendChild(qCard);
    drawMockQuestion(qCard, mockState.items[mockState.idx]);
  }

  async function drawMockQuestion(container, meta) {
    const hub = getHub();
    container.innerHTML = `<div class="text-xs text-[var(--muted-foreground)]">Loading Question #${meta.id}...</div>`;
    const prob = await hub.ensureProblemLoaded(meta.id);
    if (!prob || !mockState || mockState.submitted) return;

    container.innerHTML = `<div class="border-b border-[var(--border)] pb-3"><span class="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)]">${esc(prob.phase)}</span> `
      + `<span class="text-xs font-semibold px-2 py-0.5 rounded border border-[var(--border)]">${prob.difficulty}</span>`
      + `<h4 class="text-base font-bold mt-1.5">Q${mockState.idx + 1}: Problem #${prob.id}: ${esc(prob.title)}</h4></div>`
      + `<div class="text-sm leading-relaxed space-y-2">${prob.prompt}</div>`;

    if (hub.getCategory(prob) === "concept") {
      if (prob.mode === "mcq") {
        const wrap = document.createElement("div");
        wrap.className = "space-y-2";
        const redraw = () => {
          wrap.innerHTML = "";
          const sel = mockState.answers[prob.id] || "";
          (prob.choices || []).forEach((ch) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer ${
              sel === ch.key ? "border-[var(--primary)] bg-[var(--content)] ring-2 ring-[var(--primary)]/30" : "border-[var(--border)] bg-[var(--background)]"
            }`;
            btn.innerHTML = `<span class="shrink-0 w-6 h-6 rounded flex items-center justify-center text-xs font-bold border ${
              sel === ch.key ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--secondary)] border-[var(--border)]"
            }">${ch.key}</span><span class="text-sm">${esc(ch.text)}</span>`;
            btn.addEventListener("click", () => { mockState.answers[prob.id] = ch.key; redraw(); });
            wrap.appendChild(btn);
          });
        };
        redraw();
        container.appendChild(wrap);
      } else {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.value = mockState.answers[prob.id] || "";
        inp.placeholder = "Type answer...";
        inp.className = "w-full text-base sm:text-sm p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]";
        inp.addEventListener("input", () => { mockState.answers[prob.id] = inp.value; });
        container.appendChild(inp);
      }
      return;
    }

    // Coding inside Mock Exam
    hub.ensurePyodideReady().catch(() => {});
    const io = document.createElement("div");
    io.className = "grid grid-cols-1 sm:grid-cols-2 gap-3";
    io.innerHTML = `<div class="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]"><div class="text-[11px] font-semibold uppercase text-[var(--muted-foreground)] mb-1">Given Input</div><pre class="text-xs font-mono whitespace-pre-wrap">${esc(prob.givenInput)}</pre></div>`
      + `<div class="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]"><div class="text-[11px] font-semibold uppercase text-[var(--muted-foreground)] mb-1">Expected Output</div><pre class="text-xs font-mono whitespace-pre-wrap">${esc(prob.expectedOutput)}</pre></div>`;
    container.appendChild(io);

    const ta = document.createElement("textarea");
    ta.rows = 8;
    ta.spellcheck = false;
    ta.value = mockState.answers[prob.id] || "";
    ta.placeholder = "Write your solution here and test before submitting...";
    ta.className = "w-full font-mono text-base sm:text-xs p-3 rounded-lg bg-[var(--content)] border border-[var(--border)]";
    ta.addEventListener("input", () => { mockState.answers[prob.id] = ta.value; });
    container.appendChild(ta);

    const testBtn = document.createElement("button");
    testBtn.type = "button";
    testBtn.className = "min-h-[40px] px-4 py-2 rounded-lg bg-[var(--secondary)] border border-[var(--border)] text-xs font-semibold cursor-pointer";
    testBtn.textContent = mockState.codingPassed[prob.id] ? "✅ Solution Verified — Test Again" : "▶ Run Test in WASM";
    const outPre = document.createElement("pre");
    outPre.className = "hidden p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] font-mono text-xs whitespace-pre-wrap";
    testBtn.addEventListener("click", async () => {
      testBtn.disabled = true;
      testBtn.textContent = "⏳ Running WASM...";
      try {
        const res = await hub.runCodingVerification(prob, ta.value);
        const ok = res.ok && (res.mode === "offline" || (res.output || "").trim().replace(/\r\n/g, "\n") === String(prob.expectedOutput || "").trim().replace(/\r\n/g, "\n"));
        mockState.codingPassed[prob.id] = ok;
        outPre.classList.remove("hidden");
        outPre.textContent = ok ? `✅ Matches Expected!\n${res.output || ""}` : `❌ Output / Error:\n${res.error || res.output || "(empty)"}`;
        testBtn.textContent = ok ? "✅ Solution Verified — Test Again" : "▶ Run Test in WASM";
      } finally {
        testBtn.disabled = false;
      }
    });
    container.appendChild(testBtn);
    container.appendChild(outPre);
  }

  async function submitMockExam(panel) {
    if (!mockState || mockState.submitted) return;
    if (mockTimerId) { clearInterval(mockTimerId); mockTimerId = null; }
    const hub = getHub();
    const study = getStudy();
    const subBtn = document.getElementById("mockSubmitBtn");
    if (subBtn) { subBtn.disabled = true; subBtn.textContent = "Grading..."; }

    for (const m of mockState.items) {
      const prob = await hub.ensureProblemLoaded(m.id);
      if (!prob) continue;
      let ok = false;
      if (hub.getCategory(prob) === "concept") {
        const res = await hub.checkConceptAnswer(prob, mockState.answers[m.id] || "");
        ok = res.ok && res.correct;
      } else {
        if (mockState.codingPassed[m.id]) {
          ok = true;
        } else if ((mockState.answers[m.id] || "").trim()) {
          const res = await hub.runCodingVerification(prob, mockState.answers[m.id]);
          ok = res.ok && (res.mode === "offline" || (res.output || "").trim().replace(/\r\n/g, "\n") === String(prob.expectedOutput || "").trim().replace(/\r\n/g, "\n"));
        }
      }
      mockState.results[m.id] = ok;
      if (study) study.recordAttempt({ prob, correct: ok, source: "mock" });
    }

    const total = mockState.items.length;
    const correct = mockState.items.filter((m) => mockState.results[m.id]).length;
    const pct = Math.round((correct / Math.max(1, total)) * 100);
    const level = pct >= 85 ? "Senior DE Ready" : (pct >= 65 ? "Mid-Level Ready" : "Foundational");

    if (study) {
      const st = study.getStore();
      st.mocks.completed = (st.mocks.completed || 0) + 1;
      st.mocks.history.push({ date: hub.formatLocalDateKey(), correct, total, pct, level });
      study.saveLearningStore();
    }

    mockState.submitted = true;
    renderMockExamTab(panel);
  }

  window.LabsAndTracks = {
    renderVisualLabsTab,
    renderIncidentsTab,
    renderTracksTab,
    renderMockExamTab
  };
})();
