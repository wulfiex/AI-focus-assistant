// ============================================================
// AI Focus Mode Assistant - Background Service Worker
// ============================================================

const DISTRACTING_DOMAINS = [
  "youtube.com", "instagram.com", "twitter.com", "x.com",
  "reddit.com", "tiktok.com", "facebook.com", "snapchat.com",
  "pinterest.com", "tumblr.com", "twitch.tv", "netflix.com",
  "primevideo.com", "disneyplus.com", "9gag.com", "buzzfeed.com"
];

const PRODUCTIVE_DOMAINS = [
  "github.com", "gitlab.com", "leetcode.com", "hackerrank.com",
  "docs.google.com", "stackoverflow.com", "notion.so", "medium.com",
  "dev.to", "freecodecamp.org", "w3schools.com", "mdn.mozilla.org",
  "coursera.org", "udemy.com", "khanacademy.org", "edx.org",
  "linear.app", "jira.atlassian.com", "trello.com", "figma.com",
  "codepen.io", "replit.com", "codesandbox.io"
];

// ── Setup alarms on install/startup ─────────────────────────
// Chrome alarms are the ONLY reliable way to wake a sleeping service worker.
// setTimeout/setInterval die when the SW goes idle (usually after ~30 seconds).
chrome.runtime.onInstalled.addListener(setupAlarms);
chrome.runtime.onStartup.addListener(setupAlarms);

function setupAlarms() {
  chrome.alarms.create("periodicCheck", { periodInMinutes: 1 });
  chrome.alarms.create("dailyReset", { periodInMinutes: 1440 });
}

// ── Alarm handler ────────────────────────────────────────────
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "periodicCheck") {
    await tickSaveAndCheck();
  }
  if (alarm.name === "dailyReset") {
    await chrome.storage.local.set({ interventions: {} });
  }
});

// ── Called every minute by the alarm ─────────────────────────
async function tickSaveAndCheck() {
  await saveActiveTabTime();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) return;
    const urlObj = new URL(tab.url);
    if (!["http:", "https:"].includes(urlObj.protocol)) return;

    const domain = urlObj.hostname.replace(/^www\./, "");

    // Re-sync tracker in case SW was sleeping and lost in-memory state
    if (!activeTab.domain || activeTab.tabId !== tab.id) {
      activeTab = { domain, startTime: Date.now(), tabId: tab.id };
    }

    await checkInterventionNeeded(domain, tab.id);
  } catch (e) {
    console.warn("tickSaveAndCheck error:", e);
  }
}

// ── In-memory active tab ─────────────────────────────────────
let activeTab = { domain: null, startTime: null, tabId: null };

// ── Tab Listeners ────────────────────────────────────────────
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab.url) await handleTabChange(tab.url, tabId);
  } catch (e) {}
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) {
    await handleTabChange(tab.url, tabId);
  }
});

chrome.tabs.onRemoved.addListener(async () => {
  await saveActiveTabTime();
  activeTab = { domain: null, startTime: null, tabId: null };
});

// ── Core Tab Handler ─────────────────────────────────────────
async function handleTabChange(url, tabId) {
  await saveActiveTabTime();

  try {
    const urlObj = new URL(url);
    if (!["http:", "https:"].includes(urlObj.protocol)) {
      activeTab = { domain: null, startTime: null, tabId: null };
      return;
    }
    const domain = urlObj.hostname.replace(/^www\./, "");
    activeTab = { domain, startTime: Date.now(), tabId };
    await checkInterventionNeeded(domain, tabId);
  } catch {
    activeTab = { domain: null, startTime: null, tabId: null };
  }
}

// ── Save Time ────────────────────────────────────────────────
async function saveActiveTabTime() {
  if (!activeTab.domain || !activeTab.startTime) return;

  const elapsed = (Date.now() - activeTab.startTime) / 1000 / 60;
  if (elapsed < 0.05) return;

  const today = getTodayKey();
  const result = await chrome.storage.local.get("browsingData");
  const bd = result.browsingData || {};

  if (!bd[today]) bd[today] = {};
  bd[today][activeTab.domain] = (bd[today][activeTab.domain] || 0) + elapsed;

  const keys = Object.keys(bd).sort();
  while (keys.length > 7) delete bd[keys.shift()];

  await chrome.storage.local.set({ browsingData: bd });

  // Reset clock so next save doesn't double-count
  activeTab.startTime = Date.now();
}

// ── Intervention Check ───────────────────────────────────────
async function checkInterventionNeeded(domain, tabId) {
  if (!isDistracting(domain)) return;

  const today = getTodayKey();
  const result = await chrome.storage.local.get(["browsingData", "interventions", "settings"]);
  const bd = result.browsingData || {};
  const interventions = result.interventions || {};
  const settings = result.settings || {};

  if (settings.enabled === false) return;

  const thresholds = settings.thresholds || { reminder: 5, pause: 15, hard: 30 };
  const timeOnSite = bd[today]?.[domain] || 0;
  const key = `${today}_${domain}`;

  console.log(`[FocusAssistant] ${domain} → ${timeOnSite.toFixed(1)} min`);

  // Each level fires independently (not else-if) so all due levels trigger
  if (timeOnSite >= thresholds.hard && !interventions[key + "_hard"]) {
    interventions[key + "_hard"] = true;
    interventions[key + "_pause"] = true;   // suppress lower levels once hard fires
    interventions[key + "_reminder"] = true;
    await chrome.storage.local.set({ interventions });
    await sendInterventionToTab(tabId, "hard", domain, Math.round(timeOnSite));

  } else if (timeOnSite >= thresholds.pause && !interventions[key + "_pause"]) {
    interventions[key + "_pause"] = true;
    interventions[key + "_reminder"] = true; // suppress reminder once pause fires
    await chrome.storage.local.set({ interventions });
    await sendInterventionToTab(tabId, "pause", domain, Math.round(timeOnSite));

  } else if (timeOnSite >= thresholds.reminder && !interventions[key + "_reminder"]) {
    interventions[key + "_reminder"] = true;
    await chrome.storage.local.set({ interventions });
    chrome.notifications.create(`notif_${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon48.png",
      title: "⏰ Stay Focused!",
      message: `You've spent ${Math.round(timeOnSite)} min on ${domain}. Check your focus score!`,
      priority: 2
    });
  }
}

// ── Send Overlay to Tab ──────────────────────────────────────
async function sendInterventionToTab(tabId, level, domain, minutes) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  } catch (e) {}

  await new Promise(r => setTimeout(r, 300));

  try {
    await chrome.tabs.sendMessage(tabId, { action: "intervene", level, domain, minutes });
  } catch (err) {
    console.warn("sendMessage failed:", err);
  }
}

// ── Force Check (manual testing via SW console) ──────────────
async function forceCheckActiveTab() {
  try {
    // SW console has no "currentWindow" — query all windows as fallback
    let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs.length) tabs = await chrome.tabs.query({ active: true });
    if (!tabs.length) { console.warn("[Focus] No active tab found"); return; }

    const tab = tabs.find(t => t.url && t.url.startsWith("http")) || tabs[0];
    if (!tab || !tab.url) { console.warn("[Focus] Tab has no URL"); return; }

    const urlObj = new URL(tab.url);
    if (!["http:", "https:"].includes(urlObj.protocol)) {
      console.warn("[Focus] Not an http page:", tab.url); return;
    }
    const domain = urlObj.hostname.replace(/^www\./, "");
    console.log("[Focus] forceCheck tabId:", tab.id, "domain:", domain);

    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    } catch (e) {}

    await new Promise(r => setTimeout(r, 400));
    await checkInterventionNeeded(domain, tab.id);
  } catch (e) {
    console.error("forceCheck error:", e);
  }
}

// ── Helpers ──────────────────────────────────────────────────
function isDistracting(domain) {
  return DISTRACTING_DOMAINS.some(d => domain === d || domain.endsWith("." + d));
}

function isProductive(domain) {
  return PRODUCTIVE_DOMAINS.some(d => domain === d || domain.endsWith("." + d));
}

function getTodayKey() {
  return new Date().toDateString();
}

// ── Message Listener ─────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "classify") {
    const domain = msg.domain;
    if (isDistracting(domain)) sendResponse({ type: "distracting" });
    else if (isProductive(domain)) sendResponse({ type: "productive" });
    else sendResponse({ type: "neutral" });
    return true;
  }
  if (msg.action === "saveTime") {
    saveActiveTabTime().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.action === "getActive") {
    sendResponse({ domain: activeTab.domain });
    return true;
  }
  if (msg.action === "forceCheck") {
    chrome.storage.local.remove("interventions").then(() => {
      forceCheckActiveTab().then(() => sendResponse({ ok: true }));
    });
    return true;
  }
});