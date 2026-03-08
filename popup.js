// ============================================================
// AI Focus Mode Assistant — Popup JS
// ============================================================

let weekChartInstance = null;

document.addEventListener("DOMContentLoaded", async () => {
  await loadAll();
  bindTabs();
  bindToggle();
  bindSettings();
});

// ── Load Everything ──────────────────────────────────────────
async function loadAll() {
  const result = await chrome.storage.local.get(["browsingData", "settings"]);
  const bd = result.browsingData || {};
  const settings = result.settings || { enabled: true, thresholds: { reminder: 5, pause: 15, hard: 30 }, customDistracting: [] };

  const today = new Date().toDateString();
  const todayData = bd[today] || {};
  const customDistracting = settings.customDistracting || [];

  // Score card
  const analytics = computeDayAnalytics(todayData, customDistracting);
  renderScoreCard(analytics);

  // Today tab
  renderTodaySites(todayData, customDistracting);

  // Week tab (lazy, only if active)
  renderWeekChart(bd, customDistracting);

  // All sites tab
  renderAllSites(todayData, customDistracting);

  // Settings
  loadSettings(settings);

  // Toggle state
  const toggle = document.getElementById("main-toggle");
  const label = document.getElementById("toggle-label");
  toggle.checked = settings.enabled !== false;
  label.textContent = toggle.checked ? "ON" : "OFF";
}

// ── Score Card ───────────────────────────────────────────────
function renderScoreCard(analytics) {
  const { focusScore, productive, distracting, focusRatio } = analytics;

  document.getElementById("score-value").textContent = focusScore;
  document.getElementById("stat-productive").textContent = formatMinutes(productive);
  document.getElementById("stat-distracting").textContent = formatMinutes(distracting);
  document.getElementById("stat-ratio").textContent = focusRatio + "%";

  // Ring animation
  const ring = document.getElementById("score-ring-fill");
  const circumference = 264;
  const offset = circumference - (focusScore / 100) * circumference;
  setTimeout(() => {
    ring.style.strokeDashoffset = offset;
  }, 100);

  // Ring color
  if (focusScore >= 70) ring.style.stroke = "#22c55e";
  else if (focusScore >= 40) ring.style.stroke = "#f59e0b";
  else ring.style.stroke = "#ef4444";
}

// ── Today Sites ──────────────────────────────────────────────
function renderTodaySites(todayData, customDistracting) {
  const container = document.getElementById("today-sites-list");
  const entries = Object.entries(todayData).sort((a, b) => b[1] - a[1]).slice(0, 8);

  if (entries.length === 0) {
    container.innerHTML = '<div class="empty-state">🌱 No browsing data yet today.</div>';
    return;
  }

  const maxTime = entries[0][1];
  container.innerHTML = entries.map(([domain, mins]) => {
    const type = classifyDomain(domain, customDistracting);
    const pct = Math.round((mins / maxTime) * 100);
    const label = type === "productive" ? "✅ Productive" : type === "distracting" ? "⚠️ Distracting" : "— Neutral";
    return `
      <div class="site-row">
        <div class="site-dot ${type}"></div>
        <div class="site-info">
          <div class="site-name">${domain}</div>
          <div class="site-type">${label}</div>
        </div>
        <div class="site-time-wrap">
          <div class="site-time">${formatMinutes(mins)}</div>
          <div class="site-bar-track">
            <div class="site-bar-fill ${type}" style="width:${pct}%"></div>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

// ── All Sites Tab ────────────────────────────────────────────
function renderAllSites(todayData, customDistracting) {
  const container = document.getElementById("all-sites-list");
  const entries = Object.entries(todayData).sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    container.innerHTML = '<div class="empty-state">🌱 No data yet.</div>';
    return;
  }

  const maxTime = entries[0][1];
  container.innerHTML = entries.map(([domain, mins]) => {
    const type = classifyDomain(domain, customDistracting);
    const pct = Math.round((mins / maxTime) * 100);
    const label = type === "productive" ? "✅ Productive" : type === "distracting" ? "⚠️ Distracting" : "— Neutral";
    return `
      <div class="site-row">
        <div class="site-dot ${type}"></div>
        <div class="site-info">
          <div class="site-name">${domain}</div>
          <div class="site-type">${label}</div>
        </div>
        <div class="site-time-wrap">
          <div class="site-time">${formatMinutes(mins)}</div>
          <div class="site-bar-track">
            <div class="site-bar-fill ${type}" style="width:${pct}%"></div>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

// ── Week Chart ───────────────────────────────────────────────
function renderWeekChart(bd, customDistracting) {
  const weekData = computeWeekAnalytics(bd, customDistracting);
  const labels = weekData.map(d => d.label);
  const focusScores = weekData.map(d => d.focusScore);
  const productive = weekData.map(d => Math.round(d.productive));
  const distracting = weekData.map(d => Math.round(d.distracting));

  const ctx = document.getElementById("weekChart").getContext("2d");
  if (weekChartInstance) weekChartInstance.destroy();

  weekChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Productive (min)",
          data: productive,
          backgroundColor: "rgba(34,197,94,0.7)",
          borderRadius: 6,
          stack: "time"
        },
        {
          label: "Distracting (min)",
          data: distracting,
          backgroundColor: "rgba(239,68,68,0.7)",
          borderRadius: 6,
          stack: "time"
        },
        {
          label: "Focus Score",
          data: focusScores,
          type: "line",
          borderColor: "#2563eb",
          backgroundColor: "rgba(37,99,235,0.1)",
          borderWidth: 2,
          pointBackgroundColor: "#2563eb",
          pointRadius: 4,
          tension: 0.4,
          yAxisID: "y2"
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: true, position: "bottom", labels: { font: { size: 10 }, boxWidth: 10 } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 } } },
        y: {
          stacked: true,
          title: { display: false },
          ticks: { font: { size: 9 } },
          grid: { color: "#f1f5f9" }
        },
        y2: {
          position: "right",
          min: 0, max: 100,
          grid: { display: false },
          ticks: { font: { size: 9 } }
        }
      }
    }
  });

  // Week summary
  const avgScore = Math.round(focusScores.reduce((a, b) => a + b, 0) / 7);
  const totalProd = productive.reduce((a, b) => a + b, 0);
  const totalDist = distracting.reduce((a, b) => a + b, 0);
  const bestDay = labels[focusScores.indexOf(Math.max(...focusScores))];

  document.getElementById("week-summary").innerHTML = `
    <div class="week-stat">
      <div class="week-stat-val" style="color:#2563eb">${avgScore}</div>
      <div class="week-stat-lbl">Avg Focus Score</div>
    </div>
    <div class="week-stat">
      <div class="week-stat-val" style="color:#22c55e">${formatMinutes(totalProd)}</div>
      <div class="week-stat-lbl">Productive Time</div>
    </div>
    <div class="week-stat">
      <div class="week-stat-val" style="color:#ef4444">${formatMinutes(totalDist)}</div>
      <div class="week-stat-lbl">Distraction Time</div>
    </div>
    <div class="week-stat">
      <div class="week-stat-val" style="color:#f59e0b">${bestDay}</div>
      <div class="week-stat-lbl">Best Day</div>
    </div>
  `;
}

// ── Settings ─────────────────────────────────────────────────
function loadSettings(settings) {
  const t = settings.thresholds || { reminder: 5, pause: 15, hard: 30 };
  document.getElementById("thresh-reminder").value = t.reminder || 5;
  document.getElementById("thresh-pause").value = t.pause || 15;
  document.getElementById("thresh-hard").value = t.hard || 30;

  renderCustomSites(settings.customDistracting || []);
}

function renderCustomSites(sites) {
  const list = document.getElementById("custom-sites-list");
  if (sites.length === 0) {
    list.innerHTML = '<div style="font-size:11px;color:#94a3b8">No custom sites added yet.</div>';
    return;
  }
  list.innerHTML = sites.map(s => `
    <div class="custom-site-item">
      <span>${s}</span>
      <button class="remove-site" data-site="${s}" title="Remove">×</button>
    </div>
  `).join("");
  list.querySelectorAll(".remove-site").forEach(btn => {
    btn.addEventListener("click", async () => {
      const site = btn.dataset.site;
      const res = await chrome.storage.local.get("settings");
      const settings = res.settings || {};
      settings.customDistracting = (settings.customDistracting || []).filter(s => s !== site);
      await chrome.storage.local.set({ settings });
      renderCustomSites(settings.customDistracting);
      showToast("Site removed");
    });
  });
}

function bindSettings() {
  document.getElementById("add-site-btn").addEventListener("click", async () => {
    const input = document.getElementById("new-site-input");
    const site = input.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (!site) return;
    const res = await chrome.storage.local.get("settings");
    const settings = res.settings || {};
    settings.customDistracting = settings.customDistracting || [];
    if (!settings.customDistracting.includes(site)) {
      settings.customDistracting.push(site);
      await chrome.storage.local.set({ settings });
      renderCustomSites(settings.customDistracting);
      input.value = "";
      showToast("Site added!");
    }
  });

  document.getElementById("new-site-input").addEventListener("keydown", e => {
    if (e.key === "Enter") document.getElementById("add-site-btn").click();
  });

  document.getElementById("save-settings-btn").addEventListener("click", async () => {
    const res = await chrome.storage.local.get("settings");
    const settings = res.settings || {};
    settings.thresholds = {
      reminder: parseInt(document.getElementById("thresh-reminder").value) || 5,
      pause: parseInt(document.getElementById("thresh-pause").value) || 15,
      hard: parseInt(document.getElementById("thresh-hard").value) || 30
    };
    await chrome.storage.local.set({ settings });
    showToast("✅ Settings saved!");
  });

  document.getElementById("reset-data-btn").addEventListener("click", async () => {
    if (confirm("Clear all browsing data? This cannot be undone.")) {
      await chrome.storage.local.remove(["browsingData", "interventions"]);
      await loadAll();
      showToast("🗑 Data cleared");
    }
  });
}

// ── Tab Switching ────────────────────────────────────────────
function bindTabs() {
  document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("tab-" + tab.dataset.tab).classList.add("active");
    });
  });
}

// ── Toggle ───────────────────────────────────────────────────
function bindToggle() {
  const toggle = document.getElementById("main-toggle");
  const label = document.getElementById("toggle-label");
  toggle.addEventListener("change", async () => {
    const res = await chrome.storage.local.get("settings");
    const settings = res.settings || {};
    settings.enabled = toggle.checked;
    await chrome.storage.local.set({ settings });
    label.textContent = toggle.checked ? "ON" : "OFF";
    showToast(toggle.checked ? "✅ Focus mode enabled" : "⏸ Focus mode paused");
  });
}

// ── Toast ────────────────────────────────────────────────────
function showToast(msg) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
}
