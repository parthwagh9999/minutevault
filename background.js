// MinuteVault — Active-Tab Time Budget Tracker
const DEFAULT_BUDGETS = { "reddit.com": 15, "x.com": 15, "instagram.com": 15 };

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hostOf(url = "") {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function matchBudgetKey(host, mvBudgets = {}) {
  if (!host) return null;
  if (mvBudgets[host]) return host;
  return Object.keys(mvBudgets).find((d) => {
    const clean = d.toLowerCase();
    return host === clean || host.endsWith("." + clean);
  }) || null;
}

function pruneOldDates(obj = {}, keepDays = 14) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - keepDays);
  const cutoffKey = localDateKey(cutoff);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k >= cutoffKey) out[k] = v;
  }
  return out;
}

async function backfillContentScripts() {
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const t of tabs) {
      if (!t.id) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: t.id },
          files: ["content/budget_guard.js"]
        });
      } catch {}
    }
  } catch {}
}

function computeRemaining(bKey, tk, mvBudgets, mvUsage, mvExtraSec, mvBaseline, mvPausedUntil) {
  const limitMin = mvBudgets[bKey];
  if (!limitMin) return { budgeted: false, remSec: Infinity };
  if (mvPausedUntil && Date.now() < mvPausedUntil) return { budgeted: true, remSec: 999999, paused: true };
  const totalUsedSec = (mvUsage[tk] || {})[bKey] || 0;
  const baseSec = (mvBaseline[tk] || {})[bKey] || 0;
  const usedTowardBudget = Math.max(0, totalUsedSec - baseSec);
  const extraSec = (mvExtraSec[tk] || {})[bKey] || 0;
  const totalAllowedSec = limitMin * 60 + extraSec;
  return {
    budgeted: true,
    remSec: Math.max(0, totalAllowedSec - usedTowardBudget),
    usedTowardBudget,
    extraSec
  };
}

let flushQueue = Promise.resolve();
function flushElapsed() {
  flushQueue = flushQueue.then(_flushElapsed).catch(() => {});
  return flushQueue;
}

async function _flushElapsed() {
  const now = Date.now();
  const tk = localDateKey();
  const data = await chrome.storage.local.get([
    "mvUsage", "mvBudgets", "mvExtraSec", "mvBaseline", "mvSession", "mvPausedUntil", "mvLastPruned"
  ]);
  let mvUsage = data.mvUsage || {};
  const mvBudgets = data.mvBudgets || {};
  let mvExtraSec = data.mvExtraSec || {};
  let mvBaseline = data.mvBaseline || {};
  const mvPausedUntil = data.mvPausedUntil || 0;
  const sess = data.mvSession || { lastHost: "", lastTickAt: now };

  if (data.mvLastPruned !== tk) {
    mvUsage = pruneOldDates(mvUsage, 14);
    mvExtraSec = pruneOldDates(mvExtraSec, 14);
    mvBaseline = pruneOldDates(mvBaseline, 14);
  }

  const idleState = await chrome.idle.queryState(60);
  const trackingPaused = mvPausedUntil && now < mvPausedUntil;
  const win = await chrome.windows.getLastFocused().catch(() => null);
  let activeTab = null;
  if (win && win.focused) {
    const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
    activeTab = tab || null;
  }
  const activeHost = activeTab ? hostOf(activeTab.url) : "";

  if (idleState === "active" && !trackingPaused && sess.lastHost && sess.lastTickAt) {
    const elapsedSec = Math.min(90, Math.max(0, Math.round((now - sess.lastTickAt) / 1000)));
    if (elapsedSec > 0) {
      const prevKey = matchBudgetKey(sess.lastHost, mvBudgets) || sess.lastHost;
      mvUsage[tk] = mvUsage[tk] || {};
      mvUsage[tk][prevKey] = (mvUsage[tk][prevKey] || 0) + elapsedSec;
    }
  }

  const nextSess = {
    lastHost: (idleState === "active" && win && win.focused) ? activeHost : "",
    lastTickAt: now
  };

  await chrome.storage.local.set({
    mvUsage,
    mvExtraSec,
    mvBaseline,
    mvSession: nextSess,
    mvLastPruned: tk
  });

  if (activeTab && activeHost) {
    const bKey = matchBudgetKey(activeHost, mvBudgets);
    if (bKey) {
      const status = computeRemaining(bKey, tk, mvBudgets, mvUsage, mvExtraSec, mvBaseline, mvPausedUntil);
      chrome.tabs.sendMessage(activeTab.id, { type: "MV_STATUS", host: activeHost, remSec: status.remSec }).catch(() => {});
      if (status.remSec > 0 && status.remSec <= 30 && !trackingPaused) {
        chrome.alarms.create("mv_lock_check", { when: Date.now() + status.remSec * 1000 });
      }
    }
  }
}

async function initAlarmsAndBackfill() {
  await chrome.alarms.create("mv_tick", { periodInMinutes: 0.5 });
  await backfillContentScripts();
}

chrome.runtime.onInstalled.addListener(async () => {
  const { mvBudgets } = await chrome.storage.local.get("mvBudgets");
  if (!mvBudgets) {
    await chrome.storage.local.set({
      mvBudgets: { ...DEFAULT_BUDGETS },
      mvUsage: {},
      mvExtraSec: {},
      mvBaseline: {},
      mvPausedUntil: 0
    });
  }
  await initAlarmsAndBackfill();
});

chrome.runtime.onStartup.addListener(async () => {
  await initAlarmsAndBackfill();
  await flushElapsed();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "mv_tick" || alarm.name === "mv_lock_check") {
    await flushElapsed();
  }
});

chrome.tabs.onActivated.addListener(() => { flushElapsed(); });
chrome.tabs.onUpdated.addListener((_tabId, info) => {
  if (info.url || info.status === "complete") flushElapsed();
});
chrome.windows.onFocusChanged.addListener(() => { flushElapsed(); });
chrome.idle.onStateChanged.addListener(() => { flushElapsed(); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    const tk = localDateKey();
    if (msg.type === "CHECK_HOST") {
      await flushElapsed();
      const data = await chrome.storage.local.get(["mvUsage", "mvBudgets", "mvExtraSec", "mvBaseline", "mvPausedUntil"]);
      const mvBudgets = data.mvBudgets || {};
      const bKey = matchBudgetKey(msg.host, mvBudgets);
      if (!bKey) return sendResponse({ budgeted: false });
      const status = computeRemaining(bKey, tk, mvBudgets, data.mvUsage || {}, data.mvExtraSec || {}, data.mvBaseline || {}, data.mvPausedUntil || 0);
      sendResponse({ budgeted: true, remSec: status.remSec });
    } else if (msg.type === "GRANT_5M") {
      await flushElapsed();
      const data = await chrome.storage.local.get(["mvUsage", "mvBudgets", "mvExtraSec", "mvBaseline"]);
      const mvBudgets = data.mvBudgets || {};
      const mvUsage = data.mvUsage || {};
      const mvExtraSec = data.mvExtraSec || {};
      const mvBaseline = data.mvBaseline || {};
      const bKey = matchBudgetKey(msg.host, mvBudgets) || msg.host;
      const limitMin = mvBudgets[bKey] || 0;
      const totalUsedSec = (mvUsage[tk] || {})[bKey] || 0;
      const baseSec = (mvBaseline[tk] || {})[bKey] || 0;
      const usedTowardBudget = Math.max(0, totalUsedSec - baseSec);
      const curExtra = (mvExtraSec[tk] || {})[bKey] || 0;
      const deficit = Math.max(0, usedTowardBudget - (limitMin * 60 + curExtra));
      mvExtraSec[tk] = mvExtraSec[tk] || {};
      mvExtraSec[tk][bKey] = curExtra + deficit + 300;
      await chrome.storage.local.set({ mvExtraSec });
      sendResponse({ ok: true, remSec: 300 });
    } else if (msg.type === "SET_BUDGET") {
      await flushElapsed();
      const dom = String(msg.domain || "").trim().toLowerCase();
      const mins = Math.max(1, Math.min(480, Math.round(Number(msg.minutes) || 20)));
      const data = await chrome.storage.local.get(["mvBudgets", "mvUsage", "mvBaseline"]);
      const mvBudgets = data.mvBudgets || {};
      const mvUsage = data.mvUsage || {};
      const mvBaseline = data.mvBaseline || {};
      const isNew = !(dom in mvBudgets);
      mvBudgets[dom] = mins;
      if (isNew) {
        const priorUsed = (mvUsage[tk] || {})[dom] || 0;
        if (priorUsed > 0) {
          mvBaseline[tk] = mvBaseline[tk] || {};
          mvBaseline[tk][dom] = priorUsed;
        }
      }
      await chrome.storage.local.set({ mvBudgets, mvBaseline });
      sendResponse({ ok: true });
    } else if (msg.type === "CLOSE_TAB" && sender.tab?.id) {
      const tabs = await chrome.tabs.query({ windowId: sender.tab.windowId });
      if (tabs.length > 1) await chrome.tabs.remove(sender.tab.id).catch(() => {});
      else await chrome.tabs.update(sender.tab.id, { url: "chrome://newtab/" }).catch(() => {});
      sendResponse({ ok: true });
    }
  })();
  return true;
});
