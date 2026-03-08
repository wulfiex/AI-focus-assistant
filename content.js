// ============================================================
// AI Focus Mode Assistant - Content Script
// ============================================================

(function () {
  // Prevent duplicate listener registration on re-injection
  if (document.__focusAssistantLoaded) return;
  document.__focusAssistantLoaded = true;

  let overlayActive = false;

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "intervene" && !overlayActive) {
      showOverlay(msg.level, msg.domain, msg.minutes || 0);
    }
    if (msg.action === "removeOverlay") {
      removeOverlay();
    }
  });

  function showOverlay(level, domain, minutes) {
    overlayActive = true;

    // Blur only the body, not the root — so our overlay (on html) stays sharp
    document.body.style.filter = "blur(6px)";
    document.body.style.pointerEvents = "none";
    document.body.style.userSelect = "none";

    const overlay = document.createElement("div");
    overlay.id = "__focus_overlay__";

    const configs = {
      reminder: {
        emoji: "⏰",
        title: "Gentle Reminder",
        color: "#f59e0b",
        bg: "linear-gradient(135deg, #fef3c7, #fffbeb)",
        message: `You've spent <strong>${minutes} minutes</strong> on <strong>${domain}</strong> today.`,
        sub: "Stay mindful of your time — every minute counts.",
        showContinue: true
      },
      pause: {
        emoji: "🧘",
        title: "Time for a Pause",
        color: "#3b82f6",
        bg: "linear-gradient(135deg, #dbeafe, #eff6ff)",
        message: `You've been on <strong>${domain}</strong> for <strong>${minutes} minutes</strong>.`,
        sub: "Take a deep breath. Is this how you planned to spend your time?",
        showContinue: true
      },
      hard: {
        emoji: "🚫",
        title: "Focus Mode Active",
        color: "#ef4444",
        bg: "linear-gradient(135deg, #fee2e2, #fef2f2)",
        message: `<strong>${domain}</strong> has been visited for <strong>${minutes}+ minutes</strong> today.`,
        sub: "Your focus score is dropping. Consider switching to a productive task.",
        showContinue: true
      }
    };

    const cfg = configs[level];

    overlay.innerHTML = `
      <div id="__focus_card__">
        <div class="fc-emoji">${cfg.emoji}</div>
        <h1 class="fc-title">${cfg.title}</h1>
        <p class="fc-message">${cfg.message}</p>
        <p class="fc-sub">${cfg.sub}</p>
        <div class="fc-quote" id="fc-quote-text">${getMotivationalQuote()}</div>
        <div class="fc-actions">
          <button id="fc-back-btn" class="fc-btn fc-btn-primary">← Go to a Productive Site</button>
          ${cfg.showContinue ? `<button id="fc-continue-btn" class="fc-btn fc-btn-ghost">Continue Anyway</button>` : ""}
        </div>
        <div class="fc-timer-wrap" id="fc-timer-wrap">
          <span class="fc-timer-label">Auto-dismiss in</span>
          <span class="fc-timer" id="fc-countdown">${level === "hard" ? 10 : 5}</span>s
        </div>
      </div>
    `;

    const style = document.createElement("style");
    style.id = "__focus_style__";
    style.textContent = `
      #__focus_overlay__ {
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(0,0,0,0.72); z-index: 2147483647;
        display: flex; align-items: center; justify-content: center;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        animation: fcFadeIn 0.3s ease;
        isolation: isolate;
      }
      #__focus_overlay__ * {
        filter: none !important;
      }
      @keyframes fcFadeIn { from { opacity:0; transform:scale(0.96); } to { opacity:1; transform:scale(1); } }
      #__focus_card__ {
        background: ${cfg.bg}; border-radius: 20px;
        padding: 40px 48px; max-width: 520px; width: 90%;
        text-align: center; box-shadow: 0 24px 60px rgba(0,0,0,0.25);
        border: 2px solid ${cfg.color}22; position: relative;
      }
      .fc-emoji { font-size: 52px; margin-bottom: 12px; line-height: 1; }
      .fc-title { font-size: 26px; font-weight: 700; color: #1e293b; margin: 0 0 12px; }
      .fc-message { font-size: 15px; color: #475569; margin: 0 0 8px; line-height: 1.6; }
      .fc-sub { font-size: 14px; color: #64748b; margin: 0 0 20px; font-style: italic; }
      .fc-quote {
        background: rgba(255,255,255,0.7); border-left: 3px solid ${cfg.color};
        padding: 12px 16px; border-radius: 8px; font-size: 13px;
        color: #334155; margin-bottom: 24px; font-style: italic; line-height: 1.5;
      }
      .fc-actions { display: flex; flex-direction: column; gap: 10px; }
      .fc-btn {
        padding: 13px 24px; border: none; border-radius: 10px;
        font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s;
      }
      .fc-btn-primary {
        background: ${cfg.color}; color: white;
      }
      .fc-btn-primary:hover { opacity: 0.88; transform: translateY(-1px); }
      .fc-btn-ghost {
        background: transparent; color: #94a3b8;
        border: 1.5px solid #e2e8f0; font-size: 13px;
      }
      .fc-btn-ghost:hover { color: #64748b; background: #f8fafc; }
      .fc-timer-wrap {
        margin-top: 16px; font-size: 12px; color: #94a3b8;
      }
      .fc-timer { font-weight: 700; color: ${cfg.color}; }
    `;

    document.head.appendChild(style);
    // Append to <html> so it sits above everything including body's stacking context
    document.documentElement.appendChild(overlay);

    // Countdown timer
    const seconds = level === "hard" ? 10 : 5;
    let count = seconds;
    const countdownEl = document.getElementById("fc-countdown");
    const timer = setInterval(() => {
      count--;
      if (countdownEl) countdownEl.textContent = count;
      if (count <= 0) {
        clearInterval(timer);
        if (level !== "hard") removeOverlay();
        else {
          // Hard block — hide timer, stay blocked
          const tw = document.getElementById("fc-timer-wrap");
          if (tw) tw.style.display = "none";
        }
      }
    }, 1000);

    // Buttons
    document.getElementById("fc-back-btn").onclick = () => {
      clearInterval(timer);
      removeOverlay();
      history.back();
    };
    const continueBtn = document.getElementById("fc-continue-btn");
    if (continueBtn) {
      continueBtn.onclick = () => {
        clearInterval(timer);
        removeOverlay();
      };
    }
  }

  function removeOverlay() {
    overlayActive = false;
    document.body.style.filter = "";
    document.body.style.pointerEvents = "";
    document.body.style.userSelect = "";
    const overlay = document.getElementById("__focus_overlay__");
    const style = document.getElementById("__focus_style__");
    if (overlay) overlay.remove();
    if (style) style.remove();
  }

  function getMotivationalQuote() {
    const quotes = [
      '"The secret of getting ahead is getting started." — Mark Twain',
      '"Focus is the art of knowing what to ignore." — James Clear',
      '"You don\'t have to be great to start, but you have to start to be great." — Zig Ziglar',
      '"Do the hard jobs first. The easy jobs will take care of themselves." — Dale Carnegie',
      '"It\'s not that I\'m so smart, I just stay with problems longer." — Albert Einstein',
      '"Action is the foundational key to all success." — Pablo Picasso',
      '"The future depends on what you do today." — Mahatma Gandhi',
      '"Deep work is the superpower of the 21st century." — Cal Newport'
    ];
    return quotes[Math.floor(Math.random() * quotes.length)];
  }
})();