const $ = (id) => document.getElementById(id);
const DEFAULT_BUDGETS = { "reddit.com": 15, "x.com": 15, "instagram.com": 15 };

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

let toastTimer = null;
function toast(m) {
  const t = $("toast");
  t.textContent = m;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

function normalizeDomain(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split(":")[0];
}

function fmtMinutes(sec) {
  if (sec < 60 && sec > 0) return "<1m";
  return `${Math.round(sec / 60)}m`;
}

async function render() {
  const tk = localDateKey();
  const {
    mvBudgets = {},
    mvUsage = {},
    mvExtraSec = {},
    mvBaseline = {},
    mvPausedUntil = 0
  } = await chrome.storage.local.get(["mvBudgets", "mvUsage", "mvExtraSec", "mvBaseline", "mvPausedUntil"]);

  const todayUse = mvUsage[tk] || {};
  const todayBase = mvBaseline[tk] || {};
  const todayExtra = mvExtraSec[tk] || {};

  const paused = mvPausedUntil && Date.now() < mvPausedUntil;
  $("pausedBanner").style.display = paused ? "flex" : "none";
  $("pauseTrackBtn").style.display = paused ? "none" : "inline-flex";
  if (paused) {
    const minsLeft = Math.max(1, Math.ceil((mvPausedUntil - Date.now()) / 60000));
    $("pausedLbl").textContent = `Tracking paused (${minsLeft}m left)`;
  }

  const bl = $("budgetList");
  bl.textContent = "";
  const entries = Object.entries(mvBudgets);
  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No site budgets set yet.";
    bl.appendChild(empty);
  }

  entries.forEach(([dom, mins]) => {
    const totalSec = todayUse[dom] || 0;
    const baseSec = todayBase[dom] || 0;
    const usedSec = Math.max(0, totalSec - baseSec);
    const extraMin = Math.round((todayExtra[dom] || 0) / 60);
    const effMin = mins + extraMin;
    const usedMin = Math.round(usedSec / 60);
    const pct = Math.min(100, Math.round((usedSec / Math.max(1, effMin * 60)) * 100));

    const item = document.createElement("div");
    item.className = "list-item";
    item.style.flexDirection = "column";
    item.style.alignItems = "stretch";

    const top = document.createElement("div");
    top.className = "row";

    const strong = document.createElement("strong");
    strong.className = "truncate";
    strong.textContent = dom;

    const right = document.createElement("div");
    right.className = "row";
    right.style.gap = "4px";

    const lbl = document.createElement("span");
    lbl.className = "tabular";
    lbl.style.cssText = "font-size:11.5px;cursor:pointer";
    lbl.title = "Click to edit budget minutes";
    lbl.textContent = extraMin > 0 ? `${usedMin} / ${mins}m (+${extraMin}m)` : `${usedMin} / ${mins}m`;

    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-ghost";
    editBtn.textContent = "✎";
    editBtn.style.padding = "1px 5px";
    editBtn.title = `Edit ${dom} budget`;

    const startEdit = () => {
      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = "1";
      inp.max = "480";
      inp.value = String(mins);
      inp.className = "input tabular";
      inp.style.cssText = "width:60px;padding:2px 6px;font-size:11.5px";
      let done = false;
      const commit = async (save) => {
        if (done) return;
        done = true;
        const val = Math.max(1, Math.min(480, Math.round(Number(inp.value) || mins)));
        if (save && val !== mins) {
          await chrome.runtime.sendMessage({ type: "SET_BUDGET", domain: dom, minutes: val });
          toast(`Updated ${dom}: ${val}m/day`);
        }
        render();
      };
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") commit(true);
        else if (e.key === "Escape") commit(false);
      });
      inp.addEventListener("blur", () => commit(true));
      right.replaceChild(inp, lbl);
      inp.focus();
      inp.select();
    };

    lbl.addEventListener("click", startEdit);
    editBtn.addEventListener("click", startEdit);

    const del = document.createElement("button");
    del.className = "btn btn-ghost";
    del.textContent = "×";
    del.style.padding = "1px 6px";
    del.title = `Remove ${dom}`;
    del.addEventListener("click", async () => {
      const { mvBudgets: cur = {} } = await chrome.storage.local.get("mvBudgets");
      delete cur[dom];
      await chrome.storage.local.set({ mvBudgets: cur });
      toast(`Removed ${dom}`);
      render();
    });

    right.append(lbl, editBtn, del);
    top.append(strong, right);

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${pct}%`;
    fill.style.background = pct >= 90 ? "#EF4444" : pct >= 70 ? "#F59E0B" : "var(--primary)";
    track.appendChild(fill);
    item.append(top, track);
    bl.appendChild(item);
  });

  const ul = $("usageList");
  ul.textContent = "";
  const topSites = Object.entries(todayUse).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!topSites.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Browsing time will appear here as you surf.";
    ul.appendChild(empty);
  }
  topSites.forEach(([dom, sec]) => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.style.cursor = "pointer";
    row.title = `Click to set budget for ${dom}`;
    const sp = document.createElement("span");
    sp.className = "truncate";
    sp.textContent = dom;
    const pill = document.createElement("span");
    pill.className = "pill muted tabular";
    pill.textContent = fmtMinutes(sec);
    row.append(sp, pill);
    row.addEventListener("click", () => {
      $("domInp").value = dom;
      $("minInp").focus();
      $("minInp").select();
      toast(`Ready to budget ${dom}`);
    });
    ul.appendChild(row);
  });
}

async function addBudget() {
  const dom = normalizeDomain($("domInp").value);
  const mins = Math.max(1, Math.min(480, Math.round(Number($("minInp").value) || 20)));
  if (!dom || !dom.includes(".")) {
    toast("Enter a valid domain (e.g. youtube.com)");
    $("domInp").focus();
    return;
  }
  await chrome.runtime.sendMessage({ type: "SET_BUDGET", domain: dom, minutes: mins });
  $("domInp").value = "";
  toast(`Set ${dom}: ${mins}m/day`);
  render();
}

$("addBtn").addEventListener("click", addBudget);
[$("domInp"), $("minInp")].forEach((inp) => {
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") addBudget(); });
});

$("pauseTrackBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ mvPausedUntil: Date.now() + 15 * 60000 });
  toast("Tracking paused for 15m");
  render();
});

$("resumeTrackBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ mvPausedUntil: 0 });
  toast("Tracking resumed");
  render();
});

$("resetUsageBtn").addEventListener("click", async () => {
  const tk = localDateKey();
  const { mvUsage = {}, mvExtraSec = {}, mvBaseline = {} } = await chrome.storage.local.get(["mvUsage", "mvExtraSec", "mvBaseline"]);
  delete mvUsage[tk];
  delete mvExtraSec[tk];
  delete mvBaseline[tk];
  await chrome.storage.local.set({ mvUsage, mvExtraSec, mvBaseline });
  toast("Today's usage reset");
  render();
});

let clearAllConfirm = false;
let clearAllTimer = null;
$("clearBudgetsBtn").addEventListener("click", async () => {
  if (!clearAllConfirm) {
    clearAllConfirm = true;
    $("clearBudgetsBtn").textContent = "Confirm?";
    clearTimeout(clearAllTimer);
    clearAllTimer = setTimeout(() => {
      clearAllConfirm = false;
      $("clearBudgetsBtn").textContent = "Clear All";
    }, 3000);
    return;
  }
  clearAllConfirm = false;
  clearTimeout(clearAllTimer);
  $("clearBudgetsBtn").textContent = "Clear All";
  await chrome.storage.local.set({ mvBudgets: {} });
  toast("All budgets cleared");
  render();
});

$("restoreDefBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ mvBudgets: { ...DEFAULT_BUDGETS } });
  toast("Default budgets restored");
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.mvBudgets || changes.mvUsage || changes.mvExtraSec || changes.mvPausedUntil)) {
    render();
  }
});

render();
