/* 婚禮籌備指南 - 應用邏輯 */

const STORAGE_KEY = "weddingPlannerData_v1";

function defaultState() {
  return {
    weddingDate: "",
    checked: {},                       // itemId -> true
    budget: DEFAULT_BUDGET_ITEMS.map(function (it) { return Object.assign({}, it); }),
    guests: [],                        // {name, relation, count, status}
    estimator: { invited: "", rate: 85, perTable: 10 },
    openStages: { s1: true }           // stageId -> bool
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return Object.assign(defaultState(), parsed);
  } catch (e) {
    return defaultState();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ---------- helpers ---------- */
function $(sel) { return document.querySelector(sel); }
function fmt(n) { return Number(n || 0).toLocaleString("zh-Hant-TW"); }
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

/* ---------- nav ---------- */
document.getElementById("nav").addEventListener("click", function (e) {
  const btn = e.target.closest("button[data-page]");
  if (!btn) return;
  document.querySelectorAll("nav button").forEach(function (b) { b.classList.toggle("active", b === btn); });
  document.querySelectorAll(".page").forEach(function (p) { p.classList.remove("active"); });
  document.getElementById("page-" + btn.dataset.page).classList.add("active");
  window.scrollTo({ top: 0 });
});

/* ---------- countdown ---------- */
function renderCountdown() {
  const box = $("#countdown-display");
  $("#wedding-date").value = state.weddingDate || "";
  if (!state.weddingDate) {
    box.innerHTML = '<p class="muted">先設定婚禮日期,倒數就會開始 👇</p>';
    return;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(state.weddingDate + "T00:00:00");
  const days = Math.round((target - today) / 86400000);
  if (isNaN(days)) {
    box.innerHTML = '<p class="muted">日期格式不完整,請重新選擇 👇</p>';
    return;
  }
  if (days > 0) {
    box.innerHTML = '<span class="countdown-num">' + days + '</span><span>天後,就是你們的大日子 🎉</span>';
  } else if (days === 0) {
    box.innerHTML = '<span class="countdown-num">今天</span><span>就是大日子!恭喜你們!💍</span>';
  } else {
    box.innerHTML = '<span class="countdown-num">' + Math.abs(days) + '</span><span>天前完婚,祝你們永遠幸福 ❤️</span>';
  }
}

$("#wedding-date").addEventListener("change", function () {
  state.weddingDate = this.value;
  save();
  renderCountdown();
});

/* ---------- checklist ---------- */
function allItems() {
  return CHECKLIST_STAGES.reduce(function (acc, s) { return acc.concat(s.items); }, []);
}

function renderChecklist() {
  const wrap = $("#stages");
  wrap.innerHTML = "";
  CHECKLIST_STAGES.forEach(function (stage) {
    const done = stage.items.filter(function (it) { return state.checked[it.id]; }).length;
    const total = stage.items.length;
    const pct = total ? Math.round(done / total * 100) : 0;

    const div = document.createElement("div");
    div.className = "stage" + (state.openStages[stage.id] ? " open" : "");
    div.innerHTML =
      '<div class="stage-header" data-stage="' + stage.id + '">' +
        '<span class="timeframe">' + esc(stage.timeframe) + '</span>' +
        '<span class="stage-title">' + esc(stage.title) + '</span>' +
        '<span class="stage-progress">' + done + '/' + total + '</span>' +
        '<span class="chevron">▶</span>' +
      '</div>' +
      '<div class="stage-bar progress-track" style="border-radius:0"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="stage-body">' +
        stage.items.map(function (it) {
          const checked = state.checked[it.id];
          return '<div class="check-item' + (checked ? " done" : "") + '">' +
            '<input type="checkbox" id="' + it.id + '" data-item="' + it.id + '"' + (checked ? " checked" : "") + '>' +
            '<label for="' + it.id + '">' + esc(it.text) +
              (it.tip ? '<span class="tip">💡 ' + esc(it.tip) + '</span>' : "") +
            '</label></div>';
        }).join("") +
      '</div>';
    wrap.appendChild(div);
  });

  updateChecklistSummary();
}

function updateChecklistSummary() {
  const items = allItems();
  const doneCount = items.filter(function (it) { return state.checked[it.id]; }).length;
  $("#checklist-summary").textContent = "已完成 " + doneCount + " / " + items.length + " 項";
}

/* 打勾時就地更新,避免整份清單重繪造成畫面跳動 */
function updateStageProgress(stageEl) {
  const cbs = stageEl.querySelectorAll("input[data-item]");
  let done = 0;
  cbs.forEach(function (c) { if (state.checked[c.dataset.item]) done++; });
  stageEl.querySelector(".stage-progress").textContent = done + "/" + cbs.length;
  const pct = cbs.length ? Math.round(done / cbs.length * 100) : 0;
  stageEl.querySelector(".stage-bar .progress-fill").style.width = pct + "%";
}

$("#stages").addEventListener("click", function (e) {
  const header = e.target.closest(".stage-header");
  if (header) {
    const id = header.dataset.stage;
    state.openStages[id] = !state.openStages[id];
    save();
    renderChecklist();
    return;
  }
  const cb = e.target.closest("input[data-item]");
  if (cb) {
    if (cb.checked) state.checked[cb.dataset.item] = true;
    else delete state.checked[cb.dataset.item];
    save();
    cb.closest(".check-item").classList.toggle("done", cb.checked);
    updateStageProgress(cb.closest(".stage"));
    updateChecklistSummary();
    renderDashboard();
  }
});

$("#expand-all").addEventListener("click", function () {
  CHECKLIST_STAGES.forEach(function (s) { state.openStages[s.id] = true; });
  save(); renderChecklist();
});
$("#collapse-all").addEventListener("click", function () {
  state.openStages = {};
  save(); renderChecklist();
});

/* ---------- budget ---------- */
function renderBudget() {
  const body = $("#budget-body");
  body.innerHTML = "";
  let tBudget = 0, tActual = 0;

  state.budget.forEach(function (row, i) {
    tBudget += Number(row.budget) || 0;
    tActual += Number(row.actual) || 0;
    const diff = (Number(row.budget) || 0) - (Number(row.actual) || 0);
    const tr = document.createElement("tr");
    tr.innerHTML =
      '<td><input type="text" value="' + esc(row.category) + '" data-i="' + i + '" data-field="category" style="min-width:70px"></td>' +
      '<td><input type="text" value="' + esc(row.name) + '" data-i="' + i + '" data-field="name" style="min-width:130px"></td>' +
      '<td class="num-cell"><input type="number" min="0" value="' + (row.budget || "") + '" data-i="' + i + '" data-field="budget" style="text-align:right"></td>' +
      '<td class="num-cell"><input type="number" min="0" value="' + (row.actual || "") + '" data-i="' + i + '" data-field="actual" style="text-align:right"></td>' +
      '<td class="num-cell diff-cell ' + (diff < 0 ? "over-budget" : "under-budget") + '" data-diff="' + i + '">' + (diff < 0 ? "+" + fmt(-diff) : fmt(diff)) + '</td>' +
      '<td><button class="btn danger-text" data-del="' + i + '" title="刪除">✕</button></td>';
    body.appendChild(tr);
  });

  renderBudgetTotals(tBudget, tActual);
}

function renderBudgetTotals(tBudget, tActual) {
  const totalDiff = tBudget - tActual;
  $("#budget-totals").innerHTML =
    '<td colspan="2">合計</td>' +
    '<td class="num-cell">' + fmt(tBudget) + '</td>' +
    '<td class="num-cell">' + fmt(tActual) + '</td>' +
    '<td class="num-cell ' + (totalDiff < 0 ? "over-budget" : "under-budget") + '">' +
      (totalDiff < 0 ? "超支 " + fmt(-totalDiff) : "剩餘 " + fmt(totalDiff)) + '</td><td></td>';
}

/* 編輯時只就地更新差額與合計,避免重繪整表造成輸入框失焦 */
function updateBudgetComputed() {
  let tBudget = 0, tActual = 0;
  state.budget.forEach(function (row, i) {
    const b = Number(row.budget) || 0, a = Number(row.actual) || 0;
    tBudget += b; tActual += a;
    const diff = b - a;
    const cell = document.querySelector('.diff-cell[data-diff="' + i + '"]');
    if (cell) {
      cell.className = "num-cell diff-cell " + (diff < 0 ? "over-budget" : "under-budget");
      cell.textContent = diff < 0 ? "+" + fmt(-diff) : fmt(diff);
    }
  });
  renderBudgetTotals(tBudget, tActual);
}

$("#budget-body").addEventListener("input", function (e) {
  const el = e.target;
  if (!el.dataset.field) return;
  const row = state.budget[Number(el.dataset.i)];
  if (!row) return;
  row[el.dataset.field] = (el.type === "number") ? Number(el.value) || 0 : el.value;
  save();
  if (el.type === "number") { updateBudgetComputed(); renderDashboard(); }
});

$("#budget-body").addEventListener("click", function (e) {
  const del = e.target.closest("button[data-del]");
  if (!del) return;
  state.budget.splice(Number(del.dataset.del), 1);
  save(); renderBudget(); renderDashboard();
});

$("#add-budget-btn").addEventListener("click", function () {
  const cat = $("#new-budget-category").value.trim() || "其他";
  const name = $("#new-budget-name").value.trim();
  if (!name) { $("#new-budget-name").focus(); return; }
  state.budget.push({ category: cat, name: name, budget: 0, actual: 0 });
  $("#new-budget-category").value = "";
  $("#new-budget-name").value = "";
  save(); renderBudget(); renderDashboard();
});

/* ---------- guests ---------- */
const STATUS_OPTIONS = ["未回覆", "出席", "不克出席"];

function renderGuests() {
  const body = $("#guest-body");
  body.innerHTML = "";
  state.guests.forEach(function (g, i) {
    const tr = document.createElement("tr");
    tr.innerHTML =
      '<td>' + esc(g.name) + '</td>' +
      '<td>' + esc(g.relation) + '</td>' +
      '<td class="num-cell">' + fmt(g.count) + '</td>' +
      '<td><select data-gi="' + i + '">' +
        STATUS_OPTIONS.map(function (s) {
          return '<option' + (g.status === s ? " selected" : "") + '>' + s + '</option>';
        }).join("") +
      '</select></td>' +
      '<td><button class="btn danger-text" data-gdel="' + i + '" title="刪除">✕</button></td>';
    body.appendChild(tr);
  });

  const invited = state.guests.reduce(function (a, g) { return a + (Number(g.count) || 0); }, 0);
  const attending = state.guests.filter(function (g) { return g.status === "出席"; })
    .reduce(function (a, g) { return a + (Number(g.count) || 0); }, 0);
  const pending = state.guests.filter(function (g) { return g.status === "未回覆"; })
    .reduce(function (a, g) { return a + (Number(g.count) || 0); }, 0);

  $("#guest-stats").innerHTML =
    '<div class="stat"><div class="num">' + fmt(invited) + '</div><div class="label">名單總人數</div></div>' +
    '<div class="stat"><div class="num">' + fmt(attending) + '</div><div class="label">已確認出席</div></div>' +
    '<div class="stat"><div class="num">' + fmt(pending) + '</div><div class="label">未回覆</div></div>';
}

$("#guest-body").addEventListener("change", function (e) {
  const sel = e.target.closest("select[data-gi]");
  if (!sel) return;
  state.guests[Number(sel.dataset.gi)].status = sel.value;
  save(); renderGuests();
});

$("#guest-body").addEventListener("click", function (e) {
  const del = e.target.closest("button[data-gdel]");
  if (!del) return;
  state.guests.splice(Number(del.dataset.gdel), 1);
  save(); renderGuests();
});

$("#add-guest-btn").addEventListener("click", function () {
  const name = $("#new-guest-name").value.trim();
  if (!name) { $("#new-guest-name").focus(); return; }
  state.guests.push({
    name: name,
    relation: $("#new-guest-relation").value,
    count: Math.max(1, Number($("#new-guest-count").value) || 1),
    status: "未回覆"
  });
  $("#new-guest-name").value = "";
  $("#new-guest-count").value = 1;
  save(); renderGuests();
});

/* ---------- estimator ---------- */
function renderEstimator() {
  $("#est-invited").value = state.estimator.invited;
  $("#est-rate").value = state.estimator.rate;
  $("#est-per-table").value = state.estimator.perTable;

  const invited = Number(state.estimator.invited) || 0;
  const rate = Math.min(100, Math.max(0, Number(state.estimator.rate) || 0));
  const perTable = Math.max(1, Number(state.estimator.perTable) || 10);
  const box = $("#estimate-result");

  if (!invited) {
    box.innerHTML = '<span class="muted">輸入邀請人數,馬上算給你看。</span>';
    return;
  }
  const expected = Math.round(invited * rate / 100);
  const tables = Math.ceil(expected / perTable);
  box.innerHTML =
    '預估出席約 <strong>' + fmt(expected) + '</strong> 人,建議訂 <strong>' + tables + '</strong> 桌' +
    ',另外加開 1~2 桌預備桌更保險。';
}

["est-invited", "est-rate", "est-per-table"].forEach(function (id) {
  document.getElementById(id).addEventListener("input", function () {
    state.estimator = {
      invited: $("#est-invited").value,
      rate: $("#est-rate").value,
      perTable: $("#est-per-table").value
    };
    save(); renderEstimator();
  });
});

/* ---------- dashboard ---------- */
function renderDashboard() {
  const items = allItems();
  const done = items.filter(function (it) { return state.checked[it.id]; }).length;
  const pct = items.length ? Math.round(done / items.length * 100) : 0;
  $("#overall-progress-fill").style.width = pct + "%";
  $("#overall-progress-text").textContent = "已完成 " + done + " / " + items.length + " 項 (" + pct + "%)";

  // 接下來 5 件未完成的事
  const next = [];
  outer:
  for (const stage of CHECKLIST_STAGES) {
    for (const it of stage.items) {
      if (!state.checked[it.id]) {
        next.push({ stage: stage.timeframe, text: it.text });
        if (next.length >= 5) break outer;
      }
    }
  }
  $("#next-tasks").innerHTML = next.length
    ? next.map(function (n) {
        return '<li><span class="stage-tag">' + esc(n.stage) + '</span>' + esc(n.text) + '</li>';
      }).join("")
    : '<li>全部完成了!就等大日子到來 🎉</li>';

  // 預算統計
  let tBudget = 0, tActual = 0;
  state.budget.forEach(function (r) { tBudget += Number(r.budget) || 0; tActual += Number(r.actual) || 0; });
  const diff = tBudget - tActual;
  $("#budget-stats").innerHTML =
    '<div class="stat"><div class="num">' + fmt(tBudget) + '</div><div class="label">總預算</div></div>' +
    '<div class="stat"><div class="num">' + fmt(tActual) + '</div><div class="label">已支出</div></div>' +
    '<div class="stat"><div class="num ' + (diff < 0 ? "over-budget" : "") + '">' + fmt(Math.abs(diff)) + '</div><div class="label">' + (diff < 0 ? "已超支" : "剩餘額度") + '</div></div>';
}

/* ---------- external links ---------- */
function renderLinks() {
  $("#external-links").innerHTML = EXTERNAL_LINKS.map(function (l) {
    return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' +
      '<span class="link-name">' + esc(l.name) + ' ↗</span><br>' +
      '<span class="link-desc">' + esc(l.desc) + '</span></a>';
  }).join("");
}

/* ---------- export / import ---------- */
$("#export-btn").addEventListener("click", function () {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "wedding-planner-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

$("#import-btn").addEventListener("click", function () { $("#import-file").click(); });

$("#import-file").addEventListener("change", function () {
  const file = this.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const data = JSON.parse(reader.result);
      state = Object.assign(defaultState(), data);
      save();
      renderAll();
      alert("匯入成功!");
    } catch (e) {
      alert("匯入失敗:檔案格式不正確");
    }
  };
  reader.readAsText(file);
  this.value = "";
});

/* ---------- init ---------- */
function renderAll() {
  renderCountdown();
  renderChecklist();
  renderBudget();
  renderGuests();
  renderEstimator();
  renderDashboard();
  renderLinks();
}
renderAll();
