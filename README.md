# AI-focus-assistant
A google chrome extension to help be more mindful and productive
# 🧠 AI Focus Mode Assistant
### A Productivity Browser Extension for Chrome

---

## 📦 Installation

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer Mode** (toggle in top-right corner)
3. Click **"Load unpacked"**
4. Select the `ai-focus-assistant` folder
5. The extension icon will appear in your toolbar — click it to open the dashboard!

---

## ✨ Features

### 🔍 Browsing Activity Tracking
- Monitors active tabs in real-time
- Tracks time spent per domain
- Logs visit frequency and session data

### 📊 Productivity Classification
Automatically classifies sites as:
- ✅ **Productive** — GitHub, LeetCode, Stack Overflow, Notion, Coursera, etc.
- ⚠️ **Distracting** — YouTube, Instagram, Twitter, Reddit, TikTok, Netflix, etc.
- — **Neutral** — Everything else

### 🚦 3-Stage Intervention System
| Level | Trigger | Action |
|-------|---------|--------|
| 🔔 Reminder | 5 min on distracting site | Browser notification |
| 🧘 Pause Prompt | 15 min on distracting site | Overlay with blur + motivational quote |
| 🚫 Hard Block | 30 min on distracting site | Full page block overlay |

### 📈 Analytics Dashboard
- **Focus Score** = `100 − (Distraction Minutes × 2)`
- **Focus Ratio** = `Productive Time ÷ Total Time`
- 7-day weekly chart (bar + line combo)
- Per-site time breakdown with progress bars

### ⚙️ Settings
- Customize intervention thresholds (minutes)
- Add your own custom distracting sites
- Enable/disable focus mode with one click
- Clear all data

---

## 🗂 Project Structure

```
ai-focus-assistant/
├── manifest.json        Chrome Extension Manifest V3
├── background.js        Service Worker — tracking, classification, interventions
├── content.js           Content Script — blur overlay injected into pages
├── popup.html           Dashboard popup UI
├── popup.css            Popup styles
├── popup.js             Dashboard logic
├── analytics.js         Focus score & ratio computation
├── chart.min.js         Chart.js (bundled minimal build)
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 🔧 Customization

### Change Intervention Thresholds
In the extension popup → **Settings** tab → adjust minutes for each level.

### Add Custom Distracting Sites
In Settings → type a domain (e.g. `news.ycombinator.com`) → click **Add**.

### Add More Productive/Distracting Domains
Edit the `DISTRACTING_DOMAINS` and `PRODUCTIVE_DOMAINS` arrays in both `background.js` and `analytics.js`.

---

## 🚀 Future AI Integration (Planned)
- Intent detection via OpenAI / Gemini API
- NLP content classification
- Adaptive intervention timing
- AI-generated productivity coaching

---

## 🛠 Tech Stack
- JavaScript ES6+ / Chrome Extension Manifest V3
- Chrome Tabs API, Storage API, Notifications API, Scripting API
- HTML5 / CSS3
- Chart.js (bundled)

---

*Built as a cognitive productivity assistant — not just a blocker.*
