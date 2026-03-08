// ============================================================
// AI Focus Mode Assistant — Analytics Engine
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
  "dev.to", "freecodecamp.org", "w3schools.com", "developer.mozilla.org",
  "coursera.org", "udemy.com", "khanacademy.org", "edx.org",
  "linear.app", "trello.com", "figma.com", "codepen.io", "replit.com"
];

function classifyDomain(domain, customDistracting = []) {
  const d = domain.replace(/^www\./, "");
  if ([...DISTRACTING_DOMAINS, ...customDistracting].some(x => d === x || d.endsWith("." + x))) return "distracting";
  if (PRODUCTIVE_DOMAINS.some(x => d === x || d.endsWith("." + x))) return "productive";
  return "neutral";
}

function formatMinutes(mins) {
  if (mins < 1) return "<1m";
  if (mins < 60) return Math.round(mins) + "m";
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function computeDayAnalytics(dayData, customDistracting = []) {
  let productive = 0, distracting = 0, neutral = 0;

  for (const [domain, mins] of Object.entries(dayData || {})) {
    const type = classifyDomain(domain, customDistracting);
    if (type === "productive") productive += mins;
    else if (type === "distracting") distracting += mins;
    else neutral += mins;
  }

  const total = productive + distracting + neutral;
  // Focus Score = 100 - (distraction_minutes * 2), clamped 0–100
  const focusScore = Math.max(0, Math.min(100, Math.round(100 - (distracting * 2))));
  // Focus Ratio = productive / total
  const focusRatio = total > 0 ? Math.round((productive / total) * 100) : 0;

  return { productive, distracting, neutral, total, focusScore, focusRatio };
}

function getLast7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toDateString());
  }
  return days;
}

function getShortDayLabel(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

function computeWeekAnalytics(browsingData, customDistracting = []) {
  const days = getLast7Days();
  return days.map(day => {
    const data = browsingData[day] || {};
    const analytics = computeDayAnalytics(data, customDistracting);
    return { day, label: getShortDayLabel(day), ...analytics };
  });
}
