// MinuteVault — Gradual Grayscale Wind-Down & Mindful Lock
(() => {
  if (window.__mvGuardInjected) return;
  window.__mvGuardInjected = true;

  const HOST = location.hostname.replace(/^www\./, "").toLowerCase();
  let lockHost = null;
  let windOverlay = null;
  let isLocked = false;
  let countdownIv = null;

  function clearWindOverlay() {
    if (windOverlay) {
      windOverlay.remove();
      windOverlay = null;
    }
  }

  function clearLockCurtain() {
    isLocked = false;
    if (countdownIv) {
      clearInterval(countdownIv);
      countdownIv = null;
    }
    if (lockHost) {
      lockHost.remove();
      lockHost = null;
    }
  }

  function ensureWindOverlay(pct) {
    if (!windOverlay) {
      windOverlay = document.createElement("div");
      windOverlay.id = "mv-winddown-overlay";
      windOverlay.style.cssText = [
        "position:fixed",
        "inset:0",
        "pointer-events:none",
        "z-index:2147483645",
        "transition:backdrop-filter 0.8s ease, -webkit-backdrop-filter 0.8s ease"
      ].join(";");
      (document.body || document.documentElement).appendChild(windOverlay);
    }
    const dimPct = Math.max(75, 100 - Math.round(pct * 0.25));
    const filterVal = `grayscale(${pct}%) brightness(${dimPct}%)`;
    windOverlay.style.backdropFilter = filterVal;
    windOverlay.style.webkitBackdropFilter = filterVal;
  }

  document.addEventListener("play", (e) => {
    if (!isLocked) return;
    const t = e.target;
    if (t && (t.tagName === "VIDEO" || t.tagName === "AUDIO")) {
      t.pause();
    }
  }, true);

  function mountLockCurtain() {
    isLocked = true;
    clearWindOverlay();
    document.querySelectorAll("video, audio").forEach((m) => {
      try { m.pause(); } catch {}
    });
    if (lockHost) return;

    lockHost = document.createElement("div");
    const sh = lockHost.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      .curtain{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,0.94);backdrop-filter:blur(16px);
        color:#F8FAFC;display:grid;place-items:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;}
      .card{max-width:420px;text-align:center;background:#1E293B;padding:30px;border-radius:20px;border:1px solid #334155;}
      h2{margin:0 0 8px;font-size:21px;} p{color:#94A3B8;font-size:13.5px;margin:0 0 18px;}
      button{border:none;border-radius:9999px;padding:9px 18px;font-weight:700;cursor:pointer;font-size:13px;margin:4px;}
      .pri{background:#10B981;color:#052E16;} .sec{background:#334155;color:#F8FAFC;}
      button:disabled{opacity:0.65;cursor:default;}
    `;

    const curtain = document.createElement("div");
    curtain.className = "curtain";
    const card = document.createElement("div");
    card.className = "card";

    const h2 = document.createElement("h2");
    h2.textContent = `Daily Budget Complete for ${HOST}`;
    const p = document.createElement("p");
    p.textContent = "You've hit your planned allowance for today. Fresh minutes unlock at midnight.";

    const closeBtn = document.createElement("button");
    closeBtn.className = "pri";
    closeBtn.textContent = "Close & Move On";
    closeBtn.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "CLOSE_TAB" }).catch(() => { location.href = "about:blank"; });
    });

    const extraBtn = document.createElement("button");
    extraBtn.className = "sec";
    extraBtn.textContent = "Wait 10s for +5 Min";
    extraBtn.addEventListener("click", () => {
      extraBtn.disabled = true;
      let sec = 10;
      extraBtn.textContent = `Breathing pause (${sec}s)...`;
      countdownIv = setInterval(async () => {
        sec--;
        if (sec > 0) {
          extraBtn.textContent = `Breathing pause (${sec}s)...`;
        } else {
          clearInterval(countdownIv);
          countdownIv = null;
          await chrome.runtime.sendMessage({ type: "GRANT_5M", host: HOST }).catch(() => {});
          clearLockCurtain();
        }
      }, 1000);
    });

    card.append(h2, p, closeBtn, extraBtn);
    curtain.appendChild(card);
    sh.append(style, curtain);
    document.documentElement.appendChild(lockHost);
  }

  function applyStatus(remSec) {
    if (remSec > 120) {
      clearWindOverlay();
      clearLockCurtain();
      return;
    }
    if (remSec > 0) {
      clearLockCurtain();
      const pct = Math.round(((120 - remSec) / 120) * 100);
      ensureWindOverlay(pct);
      return;
    }
    mountLockCurtain();
  }

  function checkNow() {
    try {
      chrome.runtime.sendMessage({ type: "CHECK_HOST", host: HOST }, (res) => {
        if (chrome.runtime.lastError) return;
        if (res?.budgeted) applyStatus(res.remSec);
        else {
          clearWindOverlay();
          clearLockCurtain();
        }
      });
    } catch {}
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "MV_STATUS" && msg.host === HOST) applyStatus(msg.remSec);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes.mvBudgets || changes.mvExtraSec || changes.mvBaseline || changes.mvPausedUntil || changes.mvUsage)) {
      checkNow();
    }
  });

  checkNow();
})();
