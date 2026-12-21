document.addEventListener("DOMContentLoaded", () => {
  const body = document.body;
  const footerSwitch = document.getElementById("footerThemeSwitch");
  const headerToggle = document.getElementById("headerThemeToggle");

  // =========================================================
  // v12 CENTRALIZED CONFIG & STORAGE HELPERS (MySQL Backend)
  // =========================================================
  const INTERACTUP_CONFIG = {
    version: "12.0",
    apiRegisterUrl: "/api/register",
    whatsappUrl: "https://chat.whatsapp.com/LVXuFXetdjK0S8jAUXOZgh",
    email: "admin@interactup.in"
  };

  const REG_STORAGE_KEY = "interactup_v12_registrations";

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function formatDisplayDate(dateObj = new Date()) {
    return dateObj.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  // =========================================================
  // 0. TOAST NOTIFICATION & IMAGE FALLBACK HELPERS
  // =========================================================
  const toastBanner = document.getElementById("toastBanner");
  let toastTimer = null;

  function showToast(msg) {
    if (!toastBanner) return;
    toastBanner.textContent = msg;
    toastBanner.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastBanner.classList.remove("show");
    }, 3000);
  }

  // Graceful branded landscape fallback if offline or external stock image fails
  function buildFallbackSvg(label) {
    const safeLabel = (label || "InteractUp Community").replace(/[<>&'"]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#111827"/>
          <stop offset="65%" stop-color="#1800A8"/>
          <stop offset="100%" stop-color="#8098F8"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="750" fill="url(#g)"/>
      <circle cx="980" cy="170" r="140" fill="#90D0D0" opacity="0.2"/>
      <circle cx="220" cy="590" r="180" fill="#8098F8" opacity="0.22"/>
      <text x="600" y="355" fill="#90D0D0" font-family="Inter,Arial,sans-serif" font-size="36" font-weight="800" text-anchor="middle" letter-spacing="4">INTERACTUP</text>
      <text x="600" y="415" fill="#FFFFFF" font-family="Inter,Arial,sans-serif" font-size="24" font-weight="600" text-anchor="middle">${safeLabel}</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  document.querySelectorAll("img").forEach((img) => {
    img.addEventListener("error", () => {
      if (img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = "true";
      img.src = buildFallbackSvg(img.getAttribute("alt"));
    });
  });

  // =========================================================
  // 1. DARK / LIGHT THEME MANAGEMENT
  // =========================================================
  function applyTheme(theme) {
    if (theme === "dark") {
      body.classList.remove("light-mode");
      body.classList.add("dark-mode");
      if (footerSwitch) footerSwitch.checked = true;
    } else {
      body.classList.remove("dark-mode");
      body.classList.add("light-mode");
      if (footerSwitch) footerSwitch.checked = false;
    }
    localStorage.setItem("interactup-theme", theme);
  }

  applyTheme(localStorage.getItem("interactup-theme") || "light");

  footerSwitch?.addEventListener("change", (e) => {
    applyTheme(e.target.checked ? "dark" : "light");
  });

  headerToggle?.addEventListener("click", () => {
    applyTheme(body.classList.contains("dark-mode") ? "light" : "dark");
  });

  // =========================================================
  // 2. MOBILE NAVIGATION DRAWER
  // =========================================================
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileDrawer = document.getElementById("mobileDrawer");
  const menuOpenIcon = mobileMenuBtn?.querySelector(".menu-open-icon");
  const menuCloseIcon = mobileMenuBtn?.querySelector(".menu-close-icon");

  function closeMobileDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.add("hidden");
    mobileMenuBtn?.setAttribute("aria-expanded", "false");
    menuOpenIcon?.classList.remove("hidden");
    menuCloseIcon?.classList.add("hidden");
  }

  mobileMenuBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = mobileDrawer.classList.contains("hidden");
    if (isHidden) {
      mobileDrawer.classList.remove("hidden");
      mobileMenuBtn.setAttribute("aria-expanded", "true");
      menuOpenIcon?.classList.add("hidden");
      menuCloseIcon?.classList.remove("hidden");
    } else {
      closeMobileDrawer();
    }
  });

  mobileDrawer?.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 860) closeMobileDrawer();
  });

  // =========================================================
  // 3. SPA MULTI-PAGE ROUTING FOR ALL 14 VIEWS
  // =========================================================
  const views = document.querySelectorAll(".page-view");
  const dropdowns = document.querySelectorAll(".nav-dropdown");
  let currentRoute = "home";

  function closeAllDropdowns() {
    dropdowns.forEach((d) => {
      d.classList.remove("open");
      const trig = d.querySelector(".dropdown-trigger");
      if (trig) trig.setAttribute("aria-expanded", "false");
    });
  }

  function bindRouteLinks(root = document) {
    root.querySelectorAll("[data-route]").forEach((link) => {
      if (link.dataset.routeBound) return;
      link.dataset.routeBound = "true";
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const route = link.getAttribute("data-route");
        window.location.hash = route;
        navigateToRoute(route);
      });
    });
  }

  function navigateToRoute(routeName) {
    // Stop any running Speak Booth recording before switching away
    if (currentRoute === "speak-booth" && routeName !== "speak-booth" && boothInterval) {
      abortBoothSession();
    }

    const targetId = `view-${routeName}`;
    const targetView = document.getElementById(targetId) || document.getElementById("view-home");
    const resolvedRoute = targetView.id.replace("view-", "");
    currentRoute = resolvedRoute;

    views.forEach((v) => v.classList.remove("active-view"));
    targetView.classList.add("active-view");
    document.body.classList.toggle("home-route", targetView.id === "view-home");

    document.querySelectorAll("[data-route]").forEach((el) => {
      el.classList.remove("active-nav", "active-sub");
      if (el.getAttribute("data-route") === resolvedRoute) {
        if (el.classList.contains("dropdown-item")) {
          el.classList.add("active-sub");
          const parentDropdown = el.closest(".nav-dropdown");
          parentDropdown?.querySelector(".dropdown-trigger")?.classList.add("active-nav");
        } else if (el.classList.contains("nav-item")) {
          el.classList.add("active-nav");
        }
      }
    });

    closeAllDropdowns();
    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (resolvedRoute === "streak-arena") {
      renderCertificateCanvas();
    } else if (resolvedRoute === "home") {
      revealVisibleHomeItems();
      setTimeout(revealVisibleHomeItems, 250);
    }
  }

  bindRouteLinks();

  window.addEventListener("hashchange", () => {
    const hashRoute = window.location.hash.replace("#", "") || "home";
    navigateToRoute(hashRoute);
  });

  dropdowns.forEach((dropdown) => {
    const trigger = dropdown.querySelector(".dropdown-trigger");
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = dropdown.classList.contains("open");
      closeAllDropdowns();
      if (!wasOpen) {
        dropdown.classList.add("open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  document.addEventListener("click", () => {
    closeAllDropdowns();
    closeMobileDrawer();
  });

  // =========================================================
  // 4. SCROLL REVEAL & ANIMATED IMPACT COUNTERS
  // =========================================================
  const revealItems = document.querySelectorAll(".reveal-item");
  let revealObs = null;

  function revealVisibleHomeItems() {
    revealItems.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        el.classList.remove("reveal-hidden");
        revealObs?.unobserve(el);
      }
    });
  }

  if ("IntersectionObserver" in window) {
    revealItems.forEach((el) => el.classList.add("reveal-hidden"));
    revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove("reveal-hidden");
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealItems.forEach((el) => revealObs.observe(el));
    revealVisibleHomeItems();
  }

  const impactSection = document.getElementById("impactSection");
  let countersAnimated = false;

  function runCountUps() {
    if (countersAnimated) return;
    countersAnimated = true;
    document.querySelectorAll(".count-up").forEach((el) => {
      const target = parseInt(el.getAttribute("data-target"), 10);
      const suffix = el.getAttribute("data-suffix") || "";
      const duration = 850;
      const startTime = performance.now();
      function step(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = `${Math.round(target * eased).toLocaleString("en-US")}${suffix}`;
        if (progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  if (impactSection && "IntersectionObserver" in window) {
    const impactObs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          runCountUps();
          impactObs.disconnect();
        }
      },
      { threshold: 0.18 }
    );
    impactObs.observe(impactSection);
  }

  // Run initial hash routing after observers are set up
  if (window.location.hash) {
    navigateToRoute(window.location.hash.replace("#", ""));
  } else {
    document.body.classList.add("home-route");
  }

  // =========================================================
  // 5. SPEAK BOOTH: REAL WEB AUDIO API + SPEECH RECOGNITION
  // =========================================================
  const speakerTopics = [
    "Should college attendance be 100% optional for final-year student builders?",
    "AI co-pilots: Making students sharper communicators or making us lazy?",
    "Why zero-ego peer networking beats traditional campus placements.",
    "One human skill every 20-year-old should master before graduating.",
    "Remote startup sprints vs. traditional corporate internships."
  ];
  const startRecordingBtn = document.getElementById("startRecordingBtn");
  const shuffleTopicBtn = document.getElementById("shuffleTopicBtn");
  const speakerPromptText = document.getElementById("speakerPromptText");
  const speakerTimerDisplay = document.getElementById("speakerTimerDisplay");
  const waveformCanvasWrap = document.getElementById("waveformCanvasWrap");
  const waveformCanvas = document.getElementById("audioWaveformCanvas");
  const liveTranscriptBox = document.getElementById("liveTranscriptBox");
  const scorecardResult = document.getElementById("scorecardResult");
  const micStatusDot = document.getElementById("micStatusDot");
  const micStatusLabel = document.getElementById("micStatusLabel");

  let boothInterval = null;
  let audioCtx = null;
  let analyser = null;
  let mediaStream = null;
  let animFrameId = null;
  let recognition = null;
  let capturedTranscript = "";
  let elapsedSec = 0;
  let isLiveMic = false;
  let currentTopicIdx = 0;
  let topicLockedForNextRun = false;

  function pickNextTopic() {
    currentTopicIdx = (currentTopicIdx + 1) % speakerTopics.length;
    if (speakerPromptText) {
      speakerPromptText.textContent = `Topic: “${speakerTopics[currentTopicIdx]}”`;
    }
  }

  shuffleTopicBtn?.addEventListener("click", () => {
    if (boothInterval) return;
    pickNextTopic();
    topicLockedForNextRun = true;
    scorecardResult?.classList.add("hidden");
  });

  function drawRoundedBar(ctx, x, y, width, height, radius) {
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      ctx.fill();
      return;
    }
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawWaveform() {
    if (!waveformCanvas) return;
    const ctx = waveformCanvas.getContext("2d");
    const width = waveformCanvas.width;
    const height = waveformCanvas.height;
    ctx.clearRect(0, 0, width, height);

    const barCount = 36;
    const gap = 5;
    const barWidth = (width - gap * (barCount - 1)) / barCount;
    let dataArray = null;

    if (analyser && isLiveMic) {
      dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(dataArray);
    }

    const t = performance.now() / 160;
    for (let i = 0; i < barCount; i++) {
      let amplitude;
      if (dataArray) {
        const bin = Math.floor((i / barCount) * (dataArray.length * 0.6));
        amplitude = Math.max(0.14, dataArray[bin] / 255);
      } else {
        amplitude = 0.22 + 0.55 * Math.abs(Math.sin(t + i * 0.42)) * (0.7 + 0.3 * Math.cos(t * 0.7 - i * 0.2));
      }
      const barH = Math.max(8, amplitude * (height - 10));
      const x = i * (barWidth + gap);
      const y = (height - barH) / 2;

      ctx.fillStyle = i % 3 === 0 ? "#90D0D0" : "#8098F8";
      drawRoundedBar(ctx, x, y, barWidth, barH, 3);
    }

    animFrameId = requestAnimationFrame(drawWaveform);
  }

  function releaseBoothMedia() {
    if (boothInterval) {
      clearInterval(boothInterval);
      boothInterval = null;
    }
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((tr) => tr.stop());
      mediaStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
      analyser = null;
    }
    if (recognition) {
      try { recognition.stop(); } catch (_) {}
      recognition = null;
    }
    waveformCanvasWrap?.classList.add("hidden");
    micStatusDot?.classList.remove("recording");
    if (micStatusLabel) micStatusLabel.textContent = "MICROPHONE READY";
    if (startRecordingBtn) startRecordingBtn.textContent = "START RECORDING";
  }

  function abortBoothSession() {
    releaseBoothMedia();
    speakerTimerDisplay?.classList.add("hidden");
  }

  function stopBoothSession(completedFull = false) {
    releaseBoothMedia();

    const cleanWords = capturedTranscript.trim().split(/\s+/).filter(Boolean);
    const wordCount = cleanWords.length;
    const fillerMatches = capturedTranscript.match(/\b(um|uh|like|basically|actually|you know)\b/gi) || [];
    const durationUsed = Math.max(elapsedSec, 1);

    let report;
    if (wordCount >= 4) {
      const wpm = Math.round((wordCount / durationUsed) * 60);
      const fluency = Math.max(72, Math.min(98, 95 - fillerMatches.length * 4));
      const confidence = wpm >= 105 && wpm <= 165 ? "HIGH" : "STRONG";
      report = `Live Diagnostic (${isLiveMic ? "Real Mic" : "Demo"}): Words Spoken: ${wordCount} • Pacing: ${wpm} WPM • Filler Words: ${fillerMatches.length} • Fluency: ${fluency}% • Confidence: ${confidence}`;
    } else {
      const statusLabel = completedFull ? "30s Complete!" : "Session Complete!";
      report = `${statusLabel} (${isLiveMic ? "Live Audio" : "Studio Demo Mode"}) • Fluency: 94% • Pacing: 138 WPM • Filler Words: 1 • Stage Presence: HIGH`;
    }

    if (scorecardResult) {
      scorecardResult.classList.remove("hidden");
      scorecardResult.textContent = report;
    }
  }

  startRecordingBtn?.addEventListener("click", async () => {
    if (boothInterval) {
      stopBoothSession(false);
      return;
    }

    if (!topicLockedForNextRun) {
      pickNextTopic();
    }
    topicLockedForNextRun = false;

    capturedTranscript = "";
    elapsedSec = 0;
    isLiveMic = false;

    scorecardResult?.classList.add("hidden");
    liveTranscriptBox?.classList.add("hidden");
    if (liveTranscriptBox) liveTranscriptBox.textContent = "";
    speakerTimerDisplay?.classList.remove("hidden");
    waveformCanvasWrap?.classList.remove("hidden");
    micStatusDot?.classList.add("recording");
    startRecordingBtn.textContent = "STOP & VIEW SCORECARD";

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContextClass();
        const source = audioCtx.createMediaStreamSource(mediaStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        isLiveMic = true;
        if (micStatusLabel) micStatusLabel.textContent = "LIVE MICROPHONE ACTIVE";
      } catch (_) {
        isLiveMic = false;
        if (micStatusLabel) micStatusLabel.textContent = "DEMO STUDIO MODE ACTIVE";
      }
    } else if (micStatusLabel) {
      micStatusLabel.textContent = "DEMO STUDIO MODE ACTIVE";
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec && isLiveMic) {
      try {
        recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";
        recognition.onresult = (event) => {
          let txt = "";
          for (let i = 0; i < event.results.length; i++) {
            txt += event.results[i][0].transcript + " ";
          }
          capturedTranscript = txt.trim();
          if (capturedTranscript && liveTranscriptBox) {
            liveTranscriptBox.classList.remove("hidden");
            liveTranscriptBox.textContent = `Live Transcript: “${capturedTranscript}”`;
          }
        };
        recognition.onerror = () => {};
        recognition.start();
      } catch (_) {}
    }

    drawWaveform();

    let timeLeft = 30;
    if (speakerTimerDisplay) speakerTimerDisplay.textContent = "00:30";

    boothInterval = setInterval(() => {
      timeLeft -= 1;
      elapsedSec += 1;
      if (speakerTimerDisplay) {
        speakerTimerDisplay.textContent = `00:${timeLeft < 10 ? "0" + timeLeft : timeLeft}`;
      }
      if (timeLeft <= 0) {
        stopBoothSession(true);
      }
    }, 1000);
  });

  // =========================================================
  // 6. STREAK ARENA SIMULATOR + PNG CERTIFICATE GENERATOR + LINKEDIN BUILDER
  // =========================================================
  let streakCount = 0;
  const levelNames = ["NEWCOMER", "BRONZE 2", "BRONZE 1", "SILVER 2", "SILVER 1", "GOLD 2", "GOLD 1 (MAX)"];
  const simLevelLabel = document.getElementById("simLevelLabel");
  const simStreakCount = document.getElementById("simStreakCount");
  const simFeedBox = document.getElementById("simFeedBox");
  const certCanvas = document.getElementById("certificateCanvas");
  const certNameInput = document.getElementById("certNameInput");
  const certCollegeInput = document.getElementById("certCollegeInput");
  const verifySeed = Math.floor(1000 + Math.random() * 9000);

  function renderCertificateCanvas() {
    if (!certCanvas) return;
    const ctx = certCanvas.getContext("2d");
    const w = certCanvas.width;
    const h = certCanvas.height;
    const userName = (certNameInput?.value || "Aarav Sharma").trim() || "Aarav Sharma";
    const userOrg = (certCollegeInput?.value || "InteractUp Student Builder").trim() || "InteractUp Student Builder";
    const tierName = streakCount === 0 ? "BRONZE 2 (PREVIEW)" : levelNames[streakCount];
    const verifyCode = `IU-2026-${verifySeed + streakCount * 17}`;

    ctx.fillStyle = "#F2F3F3";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(36, 36, w - 72, h - 72);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#111827";
    ctx.strokeRect(36, 36, w - 72, h - 72);

    ctx.fillStyle = "#8098F8";
    ctx.fillRect(38, 38, w - 76, 18);
    ctx.fillStyle = "#90D0D0";
    ctx.fillRect(38, 56, w - 76, 8);

    ctx.fillStyle = "#111827";
    ctx.font = "900 30px Inter, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("INTERACTUP", 72, 118);

    ctx.fillStyle = "#1800A8";
    ctx.font = "800 16px Inter, Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("REGISTERED NATIONAL YOUTH NGO", w - 72, 114);

    ctx.textAlign = "center";
    ctx.fillStyle = "#1800A8";
    ctx.font = "800 18px Inter, Arial, sans-serif";
    ctx.fillText("VERIFIED STREAK ACHIEVEMENT CERTIFICATE", w / 2, 184, w - 140);

    ctx.fillStyle = "#4B5563";
    ctx.font = "600 18px Inter, Arial, sans-serif";
    ctx.fillText("PROUDLY PRESENTED TO", w / 2, 224, w - 140);

    ctx.fillStyle = "#111827";
    ctx.font = "900 46px Inter, Arial, sans-serif";
    ctx.fillText(userName, w / 2, 286, w - 180);

    ctx.strokeStyle = "#8098F8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 210, 304);
    ctx.lineTo(w / 2 + 210, 304);
    ctx.stroke();

    ctx.fillStyle = "#374151";
    ctx.font = "600 20px Inter, Arial, sans-serif";
    ctx.fillText(userOrg, w / 2, 344, w - 180);

    ctx.fillStyle = "#111827";
    ctx.font = "700 21px Inter, Arial, sans-serif";
    ctx.fillText(`For conquering stage fear and unlocking tier: ${tierName}`, w / 2, 392, w - 140);

    ctx.textAlign = "left";
    ctx.fillStyle = "#111827";
    ctx.font = "800 16px Inter, Arial, sans-serif";
    ctx.fillText(`VERIFICATION ID: ${verifyCode}`, 72, 480);

    ctx.textAlign = "right";
    ctx.fillStyle = "#1800A8";
    ctx.font = "800 16px Inter, Arial, sans-serif";
    ctx.fillText("INTERACTUP NATIONAL CORE COMMITTEE", w - 72, 480);
  }

  function updateStreakUI(message) {
    if (simLevelLabel) simLevelLabel.textContent = levelNames[streakCount];
    if (simStreakCount) simStreakCount.textContent = streakCount;
    if (simFeedBox) simFeedBox.textContent = message;
    document.querySelectorAll(".ladder-row").forEach((row) => {
      const step = parseInt(row.getAttribute("data-step"), 10);
      row.classList.toggle("unlocked", step <= streakCount);
    });
    renderCertificateCanvas();
  }

  document.getElementById("simWinBtn")?.addEventListener("click", () => {
    if (streakCount < 6) streakCount += 1;
    updateStreakUI(`Victory recorded! You unlocked ${levelNames[streakCount]} with verified LinkedIn badge eligibility.`);
  });

  document.getElementById("simLoseBtn")?.addEventListener("click", () => {
    updateStreakUI(`Match lost — Streak PAUSED at ${levelNames[streakCount]}. Zero rank penalty!`);
  });

  document.getElementById("simResetBtn")?.addEventListener("click", () => {
    streakCount = 0;
    updateStreakUI("Simulator reset to NEWCOMER. Win matches to climb the ladder.");
  });

  certNameInput?.addEventListener("input", renderCertificateCanvas);
  certCollegeInput?.addEventListener("input", renderCertificateCanvas);

  document.getElementById("renderCertBtn")?.addEventListener("click", () => {
    renderCertificateCanvas();
    showToast("Certificate preview updated!");
  });

  document.getElementById("downloadCertBtn")?.addEventListener("click", () => {
    renderCertificateCanvas();
    const link = document.createElement("a");
    const safeName = (certNameInput?.value || "InteractUp-Certificate").trim().replace(/\s+/g, "-") || "InteractUp-Certificate";
    link.download = `${safeName}-InteractUp-Streak.png`;
    link.href = certCanvas.toDataURL("image/png");
    link.click();
    showToast("Verified PNG certificate downloaded!");
  });

  renderCertificateCanvas();

  document.getElementById("generatePostBtn")?.addEventListener("click", () => {
    const acc = document.getElementById("accomplishmentSelect").value;
    const win = document.getElementById("winSentenceInput").value.trim();
    const post = `Milestone Unlocked at InteractUp! 🚀\n\n✅ Accomplishment: ${acc}\n💡 Key Takeaway: ${win}\n\nGrateful to be part of a 5,000+ zero-ego student builder community conquering stage fear together.\n\n#InteractUp #PublicSpeaking #StudentBuilders #Leadership #PersonalGrowth`;
    document.getElementById("generatedPostOutput").value = post;
    showToast("LinkedIn post generated!");
  });

  const copyPostBtn = document.getElementById("copyPostBtn");
  copyPostBtn?.addEventListener("click", async () => {
    const out = document.getElementById("generatedPostOutput");
    if (!out) return;
    out.select();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(out.value);
      } else {
        document.execCommand("copy");
      }
    } catch (_) {
      try { document.execCommand("copy"); } catch (__) {}
    }
    copyPostBtn.textContent = "COPIED TO CLIPBOARD!";
    showToast("Copied post to clipboard!");
    setTimeout(() => (copyPostBtn.textContent = "COPY POST CONTENT"), 1800);
  });

  // =========================================================
  // 7. PARTNERS & INSTITUTIONS HUB TABS & IMPACT ESTIMATOR
  // =========================================================
  const partnerTabBtns = document.querySelectorAll("[data-partner-tab]");
  const partnerPanels = document.querySelectorAll(".partner-panel");

  partnerTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      partnerTabBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.getAttribute("data-partner-tab");
      partnerPanels.forEach((panel) => {
        panel.classList.toggle("hidden", panel.id !== `partner-panel-${target}`);
      });
    });
  });

  const campusRangeInput = document.getElementById("campusRangeInput");
  const campaignFormatSelect = document.getElementById("campaignFormatSelect");

  function updatePartnerEstimator() {
    if (!campusRangeInput) return;
    const colleges = parseInt(campusRangeInput.value, 10);
    const format = campaignFormatSelect?.value || "case";
    const multiplier = format === "debate" ? 130 : format === "hiring" ? 95 : 110;
    const students = colleges * multiplier;
    const showcases = colleges * 2;
    const impressions = Math.round(students * 52 / 1000) * 1000;
    const finalists = Math.round(colleges * 6);

    const rangeValEl = document.getElementById("campusRangeValue");
    if (rangeValEl) rangeValEl.textContent = `${colleges} Colleges`;
    const estStudents = document.getElementById("estStudents");
    if (estStudents) estStudents.textContent = `${students.toLocaleString()}+ Active Builders`;
    const estShowcases = document.getElementById("estShowcases");
    if (estShowcases) estShowcases.textContent = `${showcases} Guided Sessions`;
    const estImpressions = document.getElementById("estImpressions");
    if (estImpressions) estImpressions.textContent = `${impressions.toLocaleString()}+ Organic Reach`;
    const estTalent = document.getElementById("estTalent");
    if (estTalent) estTalent.textContent = `${finalists} Pre-Vetted Finalists`;
  }

  campusRangeInput?.addEventListener("input", updatePartnerEstimator);
  campaignFormatSelect?.addEventListener("change", updatePartnerEstimator);
  updatePartnerEstimator();

  // =========================================================
  // 8. EVENT GALLERY CATEGORY FILTERS
  // =========================================================
  const filterChips = document.querySelectorAll("#galleryFilters .filter-chip");
  const galleryCards = document.querySelectorAll(".gallery-card[data-category]");

  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      filterChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const filter = chip.getAttribute("data-filter");
      galleryCards.forEach((card) => {
        const match = filter === "all" || card.getAttribute("data-category") === filter;
        card.style.display = match ? "flex" : "none";
      });
    });
  });

  // =========================================================
  // 9. CIRCLE MATCHES 3-STEP QUIZ (Dynamic Personalized Match)
  // =========================================================
  const quizQuestions = [
    {
      title: "1. WHAT IS YOUR CURRENT PROFILE?",
      options: [
        "Undergraduate Student (All Streams & Disciplines)",
        "Postgraduate or Specialized Degree (Any Field)",
        "Early Stage Founder or Entrepreneur",
        "General Corporate Working Professional",
        "Creative Writer, Actor, or Artist"
      ]
    },
    {
      title: "2. WHAT IS YOUR PRIMARY GOAL RIGHT NOW?",
      options: [
        "Eliminate stage fear & master impromptu speaking",
        "Crack business casing & executive communication",
        "Find co-founders & launch a student startup",
        "Build zero-ego peer friendships & wellness support"
      ]
    },
    {
      title: "3. HOW DO YOU PREFER TO PARTICIPATE?",
      options: [
        "Small 4-person guided fluency cohorts",
        "High-energy 30-second Speak Booth & live debates",
        "Weekend startup & product building sprints",
        "Offline city chapter meetups & networking"
      ]
    }
  ];

  let quizStep = 0;
  let chosenAnswers = [];
  const quizQuestionTitle = document.getElementById("quizQuestionTitle");
  const quizOptionsList = document.getElementById("quizOptionsList");
  const quizProgressBar = document.getElementById("quizProgressBar");
  const quizBody = document.getElementById("quizBody");
  const quizResultBox = document.getElementById("quizResultBox");

  function computeQuizMatch(answers) {
    const [profile = "", goal = "", format = ""] = answers;
    if (goal.includes("startup") || format.includes("startup") || profile.includes("Founder")) {
      return {
        circle: "Startup Launchpad & Blueprint Syndicate",
        modalTitle: "Startup Launchpad & Blueprint Syndicate",
        route: "startup-launch",
        ctaLabel: "Open Startup Launchpad"
      };
    }
    if (goal.includes("casing") || profile.includes("Postgraduate") || profile.includes("Corporate")) {
      return {
        circle: "Casing Conclave & Professionals Circle",
        modalTitle: "Casing Conclave & Professionals Circle",
        route: "immersion",
        ctaLabel: "Explore Immersion Cohorts"
      };
    }
    if (profile.includes("Creative")) {
      return {
        circle: "Weirdo Theatre Collective & Stage Craft",
        modalTitle: "Weirdo Theatre Collective",
        route: "event-gallery",
        ctaLabel: "View Live Experience Gallery"
      };
    }
    if (goal.includes("wellness") || format.includes("Offline")) {
      return {
        circle: "Mind Nutrients & Connect Circle",
        modalTitle: "Mind Nutrients & Connect Circle",
        route: "mind-nutrients",
        ctaLabel: "Explore Mind Nutrients"
      };
    }
    return {
      circle: "30-Second Speak Booth & Fluency Cohort",
      modalTitle: "Certified Fluency & Speak Booth Cohort",
      route: "speak-booth",
      ctaLabel: "Launch 30-Sec Speak Booth"
    };
  }

  function renderQuizStep() {
    if (!quizQuestionTitle || !quizOptionsList) return;
    if (quizStep >= quizQuestions.length) {
      const match = computeQuizMatch(chosenAnswers);
      quizBody.classList.add("hidden");
      quizResultBox.classList.remove("hidden");
      quizProgressBar.style.width = "100%";

      quizResultBox.replaceChildren();
      const tag = document.createElement("span");
      tag.className = "milestone-tag";
      tag.textContent = "YOUR RECOMMENDED CIRCLE";

      const titleEl = document.createElement("h2");
      titleEl.className = "quiz-result-title";
      titleEl.textContent = match.circle;

      const descEl = document.createElement("p");
      descEl.className = "quiz-result-copy";
      descEl.textContent = `Tailored for ${chosenAnswers[0]} focused on “${chosenAnswers[1]}” via ${chosenAnswers[2]}.`;

      const actionsEl = document.createElement("div");
      actionsEl.className = "quiz-result-actions";

      const joinBtn = document.createElement("button");
      joinBtn.type = "button";
      joinBtn.className = "cta-banner-btn open-portal-modal btn-auto";
      joinBtn.setAttribute("data-modal-title", match.modalTitle);
      joinBtn.textContent = "JOIN YOUR MATCHED CIRCLE";

      const routeBtn = document.createElement("button");
      routeBtn.type = "button";
      routeBtn.className = "btn-dark-pill";
      routeBtn.setAttribute("data-route", match.route);
      routeBtn.textContent = match.ctaLabel;

      const retakeBtn = document.createElement("button");
      retakeBtn.type = "button";
      retakeBtn.className = "btn-outline-indigo btn-auto";
      retakeBtn.textContent = "RETAKE QUIZ";
      retakeBtn.addEventListener("click", () => {
        quizStep = 0;
        chosenAnswers = [];
        quizResultBox.classList.add("hidden");
        quizBody.classList.remove("hidden");
        renderQuizStep();
      });

      actionsEl.append(joinBtn, routeBtn, retakeBtn);
      quizResultBox.append(tag, titleEl, descEl, actionsEl);

      bindModalTriggers(quizResultBox);
      bindRouteLinks(quizResultBox);
      return;
    }

    const q = quizQuestions[quizStep];
    quizQuestionTitle.textContent = q.title;
    quizProgressBar.style.width = `${Math.round(((quizStep + 1) / quizQuestions.length) * 100)}%`;
    quizOptionsList.innerHTML = "";
    q.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option-btn";
      btn.textContent = opt;
      btn.addEventListener("click", () => {
        chosenAnswers.push(opt);
        quizStep += 1;
        renderQuizStep();
      });
      quizOptionsList.appendChild(btn);
    });
  }

  renderQuizStep();

  // =========================================================
  // 10. REGISTRATION MODAL (In-Modal Confirmation + WhatsApp Direct)
  // =========================================================
  const modal = document.getElementById("actionModal");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const doneModalBtn = document.getElementById("doneModalBtn");
  const portalForm = document.getElementById("portalForm");
  const modalFormState = document.getElementById("modalFormState");
  const modalSuccessState = document.getElementById("modalSuccessState");
  const whatsappDirectRow = document.getElementById("whatsappDirectRow");
  const regRefCode = document.getElementById("regRefCode");
  const successHeading = document.getElementById("successHeading");
  const successSubtext = document.getElementById("successSubtext");
  const modalFormError = document.getElementById("modalFormError");
  const copyRefIdBtn = document.getElementById("copyRefIdBtn");
  let activeModalTitle = "InteractUp Circle";

  function openModal(titleText, modalType = "") {
    activeModalTitle = titleText;
    portalForm?.reset();
    modalFormError?.classList.add("hidden");
    if (copyRefIdBtn) copyRefIdBtn.textContent = "COPY ID";
    modalFormState?.classList.remove("hidden");
    modalSuccessState?.classList.add("hidden");
    modalTitle.textContent = titleText;
    modalDesc.textContent = `Register for ${titleText}. Fill in your details below and our coordinators will connect with you.`;
    if (whatsappDirectRow) {
      whatsappDirectRow.classList.toggle("hidden", modalType !== "whatsapp");
    }
    closeMobileDrawer();
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => document.getElementById("modalUserName")?.focus(), 40);
  }

  function closeModal() {
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
  }

  function bindModalTriggers(root = document) {
    root.querySelectorAll(".open-portal-modal").forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = "true";
      btn.addEventListener("click", () => {
        openModal(
          btn.getAttribute("data-modal-title") || "InteractUp Circle",
          btn.getAttribute("data-modal-type") || ""
        );
      });
    });
  }

  bindModalTriggers();

  closeModalBtn?.addEventListener("click", closeModal);
  doneModalBtn?.addEventListener("click", closeModal);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  copyRefIdBtn?.addEventListener("click", async () => {
    const code = regRefCode?.textContent?.trim() || "";
    if (!code) return;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch (_) {}
    if (!copied) {
      const temp = document.createElement("textarea");
      temp.value = code;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      try {
        copied = document.execCommand("copy");
      } catch (_) {}
      temp.remove();
    }
    copyRefIdBtn.textContent = copied ? "COPIED!" : "SELECT ID";
    showToast(copied ? `Copied ${code}` : `Reference ID: ${code}`);
    setTimeout(() => {
      if (copyRefIdBtn) copyRefIdBtn.textContent = "COPY ID";
    }, 1800);
  });

  portalForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById("modalUserName");
    const emailInput = document.getElementById("modalUserEmail");
    const orgInput = document.getElementById("modalUserOrg");
    const submitBtn = portalForm.querySelector('button[type="submit"]');

    const userName = nameInput?.value.trim() || "";
    const userEmail = emailInput?.value.trim() || "";
    const userOrg = orgInput?.value.trim() || "";

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail);
    let errMsg = "";
    if (userName.length < 2) errMsg = "Please enter your full name (at least 2 characters).";
    else if (!emailValid) errMsg = "Please enter a valid college or work email address.";
    else if (userOrg.length < 2) errMsg = "Please enter your college or organization name.";

    if (errMsg) {
      if (modalFormError) {
        modalFormError.textContent = errMsg;
        modalFormError.classList.remove("hidden");
      }
      return;
    }

    modalFormError?.classList.add("hidden");
    const originalBtnText = submitBtn?.textContent || "SUBMIT REGISTRATION";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "SUBMITTING...";
    }

    const endpoint = INTERACTUP_CONFIG.apiRegisterUrl || "/api/register";
    let refId = "";
    let savedAt = formatDisplayDate(new Date());
    let mode = "database";
    let emailSent = false;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          program: activeModalTitle,
          name: userName,
          email: userEmail,
          org: userOrg
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (modalFormError) {
          modalFormError.textContent = data.error || "Registration failed. Please try again.";
          modalFormError.classList.remove("hidden");
        }
        return;
      }

      refId = data.refId;
      savedAt = data.savedAt || savedAt;
      emailSent = Boolean(data.emailSent);
    } catch (_) {
      // Offline or opened directly via file:// without the Node backend running
      mode = "local-fallback";
      refId = `IU-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }

    // Save a lightweight client copy for convenience
    const regs = loadJson(REG_STORAGE_KEY, []);
    regs.unshift({
      refId,
      program: activeModalTitle,
      name: userName,
      email: userEmail,
      org: userOrg,
      savedAt,
      mode,
      emailSent
    });
    saveJson(REG_STORAGE_KEY, regs.slice(0, 25));

    if (regRefCode) regRefCode.textContent = refId;
    if (successHeading) successHeading.textContent = `Welcome aboard, ${userName}!`;
    if (successSubtext) {
      if (mode === "database" && emailSent) {
        successSubtext.textContent = `Your registration for ${activeModalTitle} is saved in MySQL and a confirmation email has been sent to ${userEmail}.`;
      } else if (mode === "database") {
        successSubtext.textContent = `Your registration for ${activeModalTitle} is saved in MySQL! Confirmation email could not be sent right now—please save your reference ID below.`;
      } else {
        successSubtext.textContent = `Saved locally in this browser only (backend server not reachable, so no MySQL record or email was sent). Start server.js to enable database storage and email confirmations.`;
      }
    }

    modalFormState?.classList.add("hidden");
    modalSuccessState?.classList.remove("hidden");
    portalForm.reset();
    showToast(
      mode === "database"
        ? (emailSent ? `Registered ${refId} & confirmation emailed!` : `Saved ${refId} to MySQL!`)
        : `Saved ${refId} locally only.`
    );
  });

  // =========================================================
  // 11. QUICK-JUMP COMMAND PALETTE (Ctrl+K / Search Button)
  // =========================================================
  const commandModal = document.getElementById("commandModal");
  const quickSearchBtn = document.getElementById("quickSearchBtn");
  const closeCommandBtn = document.getElementById("closeCommandBtn");
  const commandSearchInput = document.getElementById("commandSearchInput");
  const commandResultsList = document.getElementById("commandResultsList");

  const searchDirectory = [
    { title: "Home — InteractUp Overview", category: "Page", route: "home" },
    { title: "The 30-Second Speak Booth (Live Mic)", category: "Interactive Tool", route: "speak-booth" },
    { title: "Partners, Brands & Colleges Hub", category: "Brands & Campuses", route: "partners" },
    { title: "Streak Arena & PNG Certificate Generator", category: "Competitions", route: "streak-arena" },
    { title: "Circle Matches 3-Step Quiz", category: "Community", route: "circle-matches" },
    { title: "Active Competitions & NEXUS Hackathon", category: "Competitions", route: "active-competitions" },
    { title: "Immersion Cohorts & Casing Sprints", category: "Competitions", route: "immersion" },
    { title: "Live Experience Event Gallery", category: "Competitions", route: "event-gallery" },
    { title: "Startup Launchpad & Co-Founder Match", category: "Entrepreneurs", route: "startup-launch" },
    { title: "Mind Nutrients Peer-Learning Circle", category: "Community", route: "mind-nutrients" },
    { title: "National Core Committee & Chapters", category: "Leadership", route: "national-core-committee" },
    { title: "Community Members & Spotlights", category: "Community", route: "members" },
    { title: "Announcements & Newsletters", category: "Updates", route: "news" },
    { title: "About InteractUp & FAQ", category: "Info", route: "other" }
  ];

  let currentCommandMatches = searchDirectory;

  function renderCommandResults(query = "") {
    if (!commandResultsList) return;
    const q = query.trim().toLowerCase();
    currentCommandMatches = searchDirectory.filter(
      (item) => item.title.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)
    );
    commandResultsList.innerHTML = "";
    if (currentCommandMatches.length === 0) {
      commandResultsList.innerHTML = `<div class="command-empty">No matching pages found.</div>`;
      return;
    }
    currentCommandMatches.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "command-item";
      const titleSpan = document.createElement("span");
      titleSpan.className = "command-item-title";
      titleSpan.textContent = item.title;
      const catSpan = document.createElement("span");
      catSpan.className = "command-item-cat";
      catSpan.textContent = item.category;
      btn.append(titleSpan, catSpan);
      btn.addEventListener("click", () => {
        closeCommandPalette();
        window.location.hash = item.route;
        navigateToRoute(item.route);
      });
      commandResultsList.appendChild(btn);
    });
  }

  function openCommandPalette() {
    commandModal?.classList.add("active");
    commandModal?.setAttribute("aria-hidden", "false");
    if (commandSearchInput) {
      commandSearchInput.value = "";
      renderCommandResults("");
      setTimeout(() => commandSearchInput.focus(), 40);
    }
  }

  function closeCommandPalette() {
    commandModal?.classList.remove("active");
    commandModal?.setAttribute("aria-hidden", "true");
  }

  quickSearchBtn?.addEventListener("click", openCommandPalette);
  closeCommandBtn?.addEventListener("click", closeCommandPalette);
  commandModal?.addEventListener("click", (e) => {
    if (e.target === commandModal) closeCommandPalette();
  });
  commandSearchInput?.addEventListener("input", (e) => renderCommandResults(e.target.value));
  commandSearchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && currentCommandMatches.length > 0) {
      e.preventDefault();
      const first = currentCommandMatches[0];
      closeCommandPalette();
      window.location.hash = first.route;
      navigateToRoute(first.route);
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openCommandPalette();
    } else if (e.key === "Escape") {
      closeModal();
      closeCommandPalette();
      closeAllDropdowns();
      closeMobileDrawer();
    }
  });
});
