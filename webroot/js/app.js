/* Recovery Flasher & Auto-Rollback Guard — Offline Console SPA */
(function () {
  "use strict";

  const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    rollback: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
  };

  const VIEW_META = {
    overview: { title: "Overview", subtitle: "Real-time early-boot protection & partition telemetry" },
    flash: { title: "Flash & Backup", subtitle: "Select partition, flash image, stock backup & run pre-flight gate" },
    files: { title: "Files & Images", subtitle: "Manage flash/ & stock/ images, inspect binary headers & import" },
    reports: { title: "Crash Reports", subtitle: "Forensic pstore, ramoops, dmesg, logcat & rollback timelines" },
    settings: { title: "Guard & Settings", subtitle: "Watchdog timing, fast dd engine, diagnostics & fastboot recovery" },
    logs: { title: "Activity Log", subtitle: "Full audit trail of flashes, backups, rollbacks & guard events" }
  };

  const App = {
    view: "overview",
    status: null,
    partitions: [],
    files: { flash: [], stock: [] },
    reports: [],
    history: [],
    selftest: null,

    // Flash workspace selections
    selPart: "",
    selFlash: "",
    selStock: "",
    preflight: null,
    preflightLoading: false,
    execResult: null,
    execStages: null,

    // Files view state
    filesTab: "flash",
    filesQuery: "",

    // Reports view state
    selectedReportId: "",
    reportDetail: null,
    reportTab: "summary",
    reportFilter: "all",

    // Logs view state
    logFilter: "all",
    logQuery: "",

    // Busy flag
    busy: false
  };

  // -------------------------------------------------------------------------
  // Utilities (strict XSS escaping everywhere)
  // -------------------------------------------------------------------------

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return "0 B";
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + " GB";
    if (n >= 1048576) return (n / 1048576).toFixed(n % 1048576 === 0 ? 0 : 1) + " MB";
    if (n >= 1024) return (n / 1024).toFixed(1) + " KB";
    return n + " B";
  }

  function fmtTime(iso) {
    if (!iso) return "—";
    return String(iso).replace("T", " ").replace("Z", " UTC");
  }

  function fmtEpoch(ep) {
    const n = Number(ep) || 0;
    if (!n) return "—";
    try {
      return new Date(n * 1000).toISOString().replace("T", " ").slice(0, 16);
    } catch (_) { return "—"; }
  }

  function shortHash(h) {
    if (!h) return "—";
    return h.length > 14 ? h.slice(0, 12) + "…" : h;
  }

  function modeMeta(mode) {
    switch (mode) {
      case "ARMED_BOOT":
        return { label: "ARMED · BOOT GUARD", short: "ARMED", tone: "amber", pill: "pill-amber", dot: "dot-amber dot-pulse", desc: "Critical boot partition guard is armed. post-fs-data + live watchdog will restore stock automatically if boot crashes or times out." };
      case "ARMED_RECOVERY":
        return { label: "ARMED · RECOVERY TEST", short: "REC GUARD", tone: "amber", pill: "pill-amber", dot: "dot-amber dot-pulse", desc: "Standalone recovery test is active. If a crash bootreason, pstore panic, or recovery crash log is detected on return to Android, stock recovery restores silently." };
      case "ROLLING_BACK":
        return { label: "ROLLING BACK…", short: "ROLLBACK", tone: "crimson", pill: "pill-crimson", dot: "dot-crimson dot-pulse", desc: "Emergency dd restore of stock backup is currently executing." };
      case "ROLLED_BACK":
        return { label: "CRASH RECOVERED · ROLLED BACK", short: "RECOVERED", tone: "crimson", pill: "pill-crimson", dot: "dot-crimson", desc: "A failure was detected and the verified stock/ backup was restored automatically. Review the crash report before retrying." };
      case "VERIFIED":
        return { label: "VERIFIED · DISARMED", short: "VERIFIED", tone: "emerald", pill: "pill-emerald", dot: "dot-emerald", desc: "The last flashed image booted cleanly and passed verification. Auto-rollback guard is safely disarmed." };
      case "ERROR":
        return { label: "GUARD ERROR", short: "ERROR", tone: "crimson", pill: "pill-crimson", dot: "dot-crimson", desc: "The previous flash or rollback encountered an error. Inspect details and verify stock backup before rebooting." };
      default:
        return { label: "IDLE · READY", short: "IDLE", tone: "accent", pill: "pill-muted", dot: "dot-muted", desc: "No active boot guard. Select a partition, target flash/ image, and verified stock/ backup to stage a protected flash." };
    }
  }

  function toast(message, type) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = "toast " + (type || "info");
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.2s";
      setTimeout(() => el.remove(), 220);
    }, 3600);
  }

  async function copyText(text, label) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast((label || "Text") + " copied to clipboard", "ok");
        return;
      }
    } catch (_) {}
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast((label || "Text") + " copied", "ok"); }
    catch (_) { toast("Copy not supported in this WebView", "warn"); }
    ta.remove();
  }

  function hydrateIcons(container) {
    (container || document).querySelectorAll("[data-icon]").forEach(el => {
      const k = el.getAttribute("data-icon");
      if (ICONS[k]) el.innerHTML = ICONS[k];
    });
  }

  function highlightLog(text) {
    if (!text || !text.trim()) {
      return '<div class="empty-state" style="padding:26px"><div class="empty-desc" style="margin:0">No log data captured for this source.</div></div>';
    }
    const lines = text.split(/\r?\n/);
    const errRe = /kernel panic|unable to handle|internal error|oops|bug:|call trace|watchdog|sigsegv|sigabrt|dm-verity|failed|error:|fatal/i;
    const warnRe = /warning|warn|skipped|mismatch|retry|timeout|unrecognized/i;
    const okRe = /success|verified|restored cleanly|match\b/i;
    return lines.map((line, i) => {
      let cls = "";
      if (errRe.test(line)) cls = "hl-err";
      else if (warnRe.test(line)) cls = "hl-warn";
      else if (okRe.test(line)) cls = "hl-ok";
      return `<div class="log-line ${cls}"><span class="log-ln">${i + 1}</span><span class="log-txt">${esc(line)}</span></div>`;
    }).join("");
  }

  // -------------------------------------------------------------------------
  // Data Loading
  // -------------------------------------------------------------------------

  async function refreshAll(silent) {
    try {
      const [st, pt, fl, rp, hi] = await Promise.all([
        RFBridge.call("status"),
        RFBridge.call("partitions"),
        RFBridge.call("files"),
        RFBridge.call("reports"),
        RFBridge.call("history")
      ]);
      App.status = st;
      App.partitions = (pt && pt.partitions) || [];
      App.files = { flash: (fl && fl.flash) || [], stock: (fl && fl.stock) || [] };
      App.reports = (rp && rp.reports) || [];
      App.history = (hi && hi.events) || [];

      // Keep sensible default selections on first load
      if (!App.selPart && App.partitions.length) {
        const activeBoot = App.partitions.find(p => p.name === "boot_a" || (p.base === "recovery") || p.is_active);
        App.selPart = activeBoot ? activeBoot.name : App.partitions[0].name;
      }
      if (App.selFlash && !App.files.flash.some(f => f.name === App.selFlash)) App.selFlash = "";
      if (App.selStock && !App.files.stock.some(s => s.name === App.selStock)) App.selStock = "";

      if (!App.selectedReportId && App.reports.length) {
        App.selectedReportId = App.reports[0].id;
      }
      if (App.selectedReportId && !App.reports.some(r => r.id === App.selectedReportId)) {
        App.selectedReportId = App.reports[0] ? App.reports[0].id : "";
        App.reportDetail = null;
      }

      updateChrome();
      render();
      if (!silent) toast("Telemetry refreshed", "ok");
    } catch (err) {
      toast("Failed loading telemetry: " + err.message, "err");
      document.getElementById("view-root").innerHTML = `
        <div class="alert alert-crimson">
          <div class="alert-icon">${ICONS.alert}</div>
          <div class="alert-body">
            <div class="alert-title">Could not reach rfctl backend</div>
            <div>${esc(err.message)}</div>
          </div>
        </div>`;
    }
  }

  async function runPreflight() {
    if (!App.selPart || !App.selFlash || !App.selStock) {
      App.preflight = null;
      if (App.view === "flash") render();
      return;
    }
    App.preflightLoading = true;
    if (App.view === "flash") render();
    try {
      App.preflight = await RFBridge.call("preflight", [App.selPart, App.selFlash, App.selStock]);
    } catch (err) {
      toast("Preflight check failed: " + err.message, "err");
      App.preflight = null;
    } finally {
      App.preflightLoading = false;
      if (App.view === "flash") render();
    }
  }

  async function loadReportDetail(id) {
    if (!id) { App.reportDetail = null; return; }
    App.selectedReportId = id;
    try {
      const res = await RFBridge.call("report", [id]);
      if (res && res.ok) {
        App.reportDetail = res;
        // Sync read status locally
        const row = App.reports.find(r => r.id === id);
        if (row) row.read = true;
        if (App.status && App.status.counts) {
          App.status.counts.unread_reports = App.reports.filter(r => !r.read).length;
        }
        updateChrome();
      } else {
        toast((res && res.error) || "Could not load crash report", "err");
      }
    } catch (err) {
      toast("Failed loading report: " + err.message, "err");
    }
    if (App.view === "reports") render();
  }

  // -------------------------------------------------------------------------
  // Chrome (Sidebar, Topbar, Bottom Nav, Preview Banner)
  // -------------------------------------------------------------------------

  function updateChrome() {
    if (!App.status) return;
    const st = App.status;
    const mm = modeMeta(st.mode);
    const meta = VIEW_META[App.view] || VIEW_META.overview;

    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.subtitle;

    document.getElementById("sidebar-version").textContent = "Auto-Rollback Guard · v" + st.version;
    document.getElementById("sidebar-guard-dot").className = "dot " + mm.dot;
    document.getElementById("sidebar-guard-state").textContent = mm.short;
    document.getElementById("sidebar-guard-meta").textContent =
      st.active && st.active.partition ? `${st.active.partition} · ${st.active.stock_file || "no stock"}` : "No active transaction";

    document.getElementById("top-guard-pill").className = "status-pill " + mm.pill;
    document.getElementById("top-guard-dot").className = "dot " + mm.dot;
    document.getElementById("top-guard-text").textContent = mm.short;

    document.getElementById("sd-model").textContent = st.device.model || st.device.codename || "Android";
    document.getElementById("sd-slot").textContent = st.device.slot_suffix ? `${st.device.slot_suffix} (A/B)` : "A-only";
    document.getElementById("sd-root").textContent = st.root_framework || "Root";
    document.getElementById("sd-pstore").textContent = st.capabilities.pstore_readable ? "Readable" : "Unavailable";

    const unread = Number((st.counts && st.counts.unread_reports) || 0);
    ["nav-unread-badge", "bnav-unread-badge"].forEach(id => {
      const el = document.getElementById(id);
      if (unread > 0) {
        el.textContent = unread > 9 ? "9+" : String(unread);
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    });

    document.querySelectorAll("[data-view]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === App.view);
    });
  }

  function navigate(view) {
    if (!VIEW_META[view]) return;
    App.view = view;
    updateChrome();
    render();
    window.scrollTo({ top: 0, behavior: "instant" });
    if (view === "reports" && App.selectedReportId && (!App.reportDetail || App.reportDetail.summary.id !== App.selectedReportId)) {
      loadReportDetail(App.selectedReportId);
    }
    if (view === "flash" && App.selPart && App.selFlash && App.selStock && !App.preflight) {
      runPreflight();
    }
  }

  // -------------------------------------------------------------------------
  // Modal Engine
  // -------------------------------------------------------------------------

  function closeModal() {
    const root = document.getElementById("modal-root");
    root.classList.add("hidden");
    root.innerHTML = "";
  }

  function openModal({ title, bodyHtml, footerHtml, large }) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal ${large ? "modal-lg" : ""}">
        <div class="modal-head">
          <h2 class="modal-title">${esc(title)}</h2>
          <button class="btn btn-ghost btn-icon" id="modal-close-btn" aria-label="Close">${ICONS.x}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ""}
      </div>`;
    root.classList.remove("hidden");
    root.querySelector("#modal-close-btn").onclick = closeModal;
    root.onclick = (e) => { if (e.target === root) closeModal(); };
    return root;
  }

  // -------------------------------------------------------------------------
  // View 1: Overview
  // -------------------------------------------------------------------------

  function renderOverview() {
    const st = App.status;
    const act = st.active || {};
    const mm = modeMeta(st.mode);
    const isArmed = st.mode === "ARMED_BOOT" || st.mode === "ARMED_RECOVERY";
    const latest = st.latest_report;

    // Pipeline stage highlights
    const s1 = act.partition ? "is-done" : "";
    const s2 = act.armed_at ? "is-done" : "";
    const s3 = act.flash_ms > 0 ? "is-done" : "";
    const s4 = isArmed ? "is-active" : (st.mode === "VERIFIED" || st.mode === "ROLLED_BACK" ? "is-done" : "");
    const s5 = st.mode === "VERIFIED" ? "is-done" : (st.mode === "ROLLED_BACK" || st.mode === "ERROR" ? "is-crash" : "");

    return `
      <div class="stack">
        ${latest && !latest.read ? `
          <div class="alert alert-crimson">
            <div class="alert-icon">${ICONS.alert}</div>
            <div class="alert-body">
              <div class="alert-title">New Crash Report · Automatic Rollback Triggered</div>
              <div>${esc(latest.summary)} — Restored <span class="mono">stock/${esc(latest.stock_file)}</span> to <span class="mono">${esc(latest.partition)}</span> in <strong>${esc(latest.rollback_ms)} ms</strong> (${latest.rollback_verified ? "SHA-256 verified" : "unverified"}).</div>
            </div>
            <button class="btn btn-danger btn-sm" data-open-report="${esc(latest.id)}">Inspect Report</button>
          </div>
        ` : ""}

        <section class="hero-card tone-${mm.tone}">
          <div class="hero-top">
            <div>
              <div class="hero-eyebrow"><span class="dot ${mm.dot}"></span><span>${esc(mm.label)}</span></div>
              <h2 class="hero-title">${act.partition ? esc(act.partition) : "Ready to Protect Next Flash"}</h2>
              <p class="hero-text">${esc(mm.desc)}</p>
            </div>
            <div class="hero-actions">
              <button class="btn btn-primary" data-goto="flash">${ICONS.zap}<span>Flash &amp; Backup</span></button>
              ${isArmed ? `
                <button class="btn btn-emerald" id="btn-hero-disarm">${ICONS.check}<span>Mark Verified</span></button>
                <button class="btn btn-danger" id="btn-hero-rollback">${ICONS.rollback}<span>Rollback Now</span></button>
              ` : (act.stock_file && act.partition ? `
                <button class="btn btn-danger" id="btn-hero-rollback">${ICONS.rollback}<span>Restore Stock</span></button>
              ` : "")}
            </div>
          </div>
          <div class="hero-meta-grid">
            <div class="hm-item">
              <div class="hm-k">Target Partition</div>
              <div class="hm-v">${esc(act.partition || "None")} ${act.block_path ? `<span class="muted">(${esc(act.block_path)})</span>` : ""}</div>
            </div>
            <div class="hm-item">
              <div class="hm-k">Flash Image</div>
              <div class="hm-v">${esc(act.flash_file || "—")}</div>
            </div>
            <div class="hm-item">
              <div class="hm-k">Stock Backup</div>
              <div class="hm-v">${esc(act.stock_file || "—")}</div>
            </div>
            <div class="hm-item">
              <div class="hm-k">Attempts / Trigger</div>
              <div class="hm-v">${esc(act.attempt_count || 0)} / ${esc(act.max_attempts || st.config.MAX_BOOT_ATTEMPTS)}${act.last_trigger ? ` · ${esc(act.last_trigger)}` : ""}</div>
            </div>
          </div>
        </section>

        <section class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label"><span>Layout &amp; Slot</span><span class="badge badge-indigo">${st.device.slot_suffix ? "A/B" : "A-only"}</span></div>
            <div class="kpi-value">${esc(st.device.slot_suffix || "Single")}</div>
            <div class="kpi-sub">Android ${esc(st.device.android || "?")} · ${st.device.dynamic_partitions === "true" ? "Dynamic" : "Standard"}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Last dd Speed</span><span class="text-accent">${ICONS.zap}</span></div>
            <div class="kpi-value">${act.flash_mbps && act.flash_mbps !== "0" ? esc(act.flash_mbps) + " MB/s" : "—"}</div>
            <div class="kpi-sub">${act.flash_ms ? `Write ${act.flash_ms} ms · Verify ${act.verify_ms || 0} ms` : `Block size ${Math.round(st.config.DD_BLOCK_SIZE / 1048576)} MiB`}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Stored Images</span><span class="text-emerald">${ICONS.folder}</span></div>
            <div class="kpi-value">${st.counts.flash} / ${st.counts.stock}</div>
            <div class="kpi-sub">flash/ vs stock/ · ${fmtBytes(st.capabilities.free_bytes)} free</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Crash Reports</span><span class="${st.counts.unread_reports > 0 ? "text-crimson" : "muted"}">${ICONS.alert}</span></div>
            <div class="kpi-value">${st.counts.reports}</div>
            <div class="kpi-sub">${st.counts.unread_reports > 0 ? `${st.counts.unread_reports} unread alert(s)` : "All reports reviewed"} · max ${st.config.MAX_REPORTS}</div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${ICONS.shield}<span>Auto-Rollback Protection Pipeline</span></h3>
              <p class="card-desc">Ultra-fast idle boot (&lt;5 ms when disarmed). Stock restoration always runs before report serialization.</p>
            </div>
            <span class="badge ${st.capabilities.pstore_readable ? "badge-emerald" : "badge-amber"}">pstore: ${st.capabilities.pstore_readable ? "ready" : "unavailable"}</span>
          </div>
          <div class="pipeline">
            <div class="pipe-step ${s1}">
              <div class="pipe-num">STAGE 01</div>
              <div class="pipe-title">Pre-Flight Gate</div>
              <div class="pipe-desc">Magic, sparse block, size fit, stock SHA-256 &amp; root-loss check</div>
            </div>
            <div class="pipe-step ${s2}">
              <div class="pipe-num">STAGE 02</div>
              <div class="pipe-title">Baseline Snapshot</div>
              <div class="pipe-desc">Hashes /sys/fs/pstore &amp; recovery logs before touching disk</div>
            </div>
            <div class="pipe-step ${s3}">
              <div class="pipe-num">STAGE 03</div>
              <div class="pipe-title">Fast dd Flash</div>
              <div class="pipe-desc">Aligned ${Math.round(st.config.DD_BLOCK_SIZE / 1048576)} MiB write + sync + optional readback verify</div>
            </div>
            <div class="pipe-step ${s4}">
              <div class="pipe-num">STAGE 04</div>
              <div class="pipe-title">Early-Boot Guard</div>
              <div class="pipe-desc">post-fs-data panic/attempt check + ${st.config.WATCHDOG_TIMEOUT_SEC}s watchdog</div>
            </div>
            <div class="pipe-step ${s5}">
              <div class="pipe-num">STAGE 05</div>
              <div class="pipe-title">Verify or Rollback</div>
              <div class="pipe-desc">Disarms on healthy boot or flashes stock/ back &amp; saves report</div>
            </div>
          </div>
        </section>

        <div class="grid-2">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Activity</h3>
                <p class="card-desc">Latest guard, backup &amp; flash events</p>
              </div>
              <button class="btn btn-ghost btn-sm" data-goto="logs">View All</button>
            </div>
            <div class="event-list">
              ${App.history.length ? App.history.slice(0, 5).map(ev => `
                <div class="event-row">
                  <span class="dot ${ev.status === "ok" ? "dot-emerald" : ev.status === "error" ? "dot-crimson" : "dot-accent"}" style="margin-top:6px"></span>
                  <div class="event-body">
                    <div class="event-msg">${esc(ev.message)}</div>
                    <div class="event-meta"><span>${esc(ev.type.toUpperCase())}</span><span>${esc(fmtTime(ev.ts))}</span>${ev.partition ? `<span>${esc(ev.partition)}</span>` : ""}</div>
                  </div>
                </div>
              `).join("") : '<div class="muted" style="font-size:13px">No events recorded yet.</div>'}
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Safety Architecture &amp; Limits</h3>
                <p class="card-desc">What early-boot Magisk/KSU protection guarantees</p>
              </div>
              <button class="btn btn-ghost btn-sm" id="btn-quick-selftest">Run Self-Test</button>
            </div>
            <div class="alert alert-amber" style="margin-bottom:12px">
              <div class="alert-icon">${ICONS.info}</div>
              <div class="alert-body">
                <div class="alert-title">Bootloader / Kernel Hard-Crash Boundary</div>
                <div>No Magisk module can run before Linux mounts <span class="mono">/data</span> (<span class="mono">post-fs-data.sh</span>). Always keep a valid <span class="mono">stock/</span> image ready for <span class="mono">fastboot</span> when testing <span class="mono">boot</span>, <span class="mono">init_boot</span>, or <span class="mono">vendor_boot</span>.</div>
              </div>
            </div>
            <div class="kv-grid">
              <div class="kv-item"><div class="kv-k">Boot Reason</div><div class="kv-v">${esc(st.device.bootreason || "normal")}</div></div>
              <div class="kv-item"><div class="kv-k">Kernel</div><div class="kv-v truncate" title="${esc(st.device.kernel)}">${esc(st.device.kernel || "—")}</div></div>
              <div class="kv-item"><div class="kv-k">Last kmsg</div><div class="kv-v">${st.capabilities.last_kmsg_readable ? "Readable" : "Not exposed"}</div></div>
              <div class="kv-item"><div class="kv-k">Module Path</div><div class="kv-v truncate" title="${esc(st.moddir)}">${esc(st.moddir)}</div></div>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 2: Flash & Backup (Core Workflow)
  // -------------------------------------------------------------------------

  function imageBadges(img) {
    const out = [];
    if (img.is_sparse) out.push('<span class="badge badge-crimson">SPARSE BLOCKED</span>');
    else if (img.valid_magic) out.push(`<span class="badge badge-accent">${esc(img.format)}</span>`);
    else out.push(`<span class="badge badge-amber">UNKNOWN MAGIC</span>`);

    if (img.root_hint === "magisk" || img.root_hint === "kernelsu" || img.root_hint === "apatch") {
      out.push(`<span class="badge badge-emerald">${esc(img.root_hint)}</span>`);
    }
    if (img.os_version) out.push(`<span class="badge badge-muted">Android ${esc(img.os_version)}</span>`);
    if (img.is_armed) out.push('<span class="badge badge-amber">ARMED</span>');
    return out.join("");
  }

  function renderFlash() {
    const pf = App.preflight;
    const partObj = App.partitions.find(p => p.name === App.selPart);

    const execHtml = App.execResult ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title ${App.execResult.ok ? "text-emerald" : "text-crimson"}">
              ${App.execResult.ok ? ICONS.check : ICONS.alert}
              <span>${App.execResult.ok ? "Flash Complete & Guard Armed" : "Flash Failed"}</span>
            </h3>
            <p class="card-desc">${App.execResult.ok ? `Wrote flash/${esc(App.execResult.flash_file)} to ${esc(App.execResult.partition)} and armed ${esc(App.execResult.mode)}` : esc(App.execResult.error)}</p>
          </div>
          ${App.execResult.ok ? `<span class="badge badge-emerald">${esc(App.execResult.mbps)} MB/s</span>` : ""}
        </div>
        ${App.execResult.ok ? `
          <div class="grid-4" style="margin-bottom:14px">
            <div class="kv-item"><div class="kv-k">Write Time</div><div class="kv-v">${esc(App.execResult.flash_ms)} ms</div></div>
            <div class="kv-item"><div class="kv-k">Verify Time</div><div class="kv-v">${esc(App.execResult.verify_ms)} ms</div></div>
            <div class="kv-item"><div class="kv-k">SHA-256 Readback</div><div class="kv-v">${App.execResult.verified ? '<span class="text-emerald">VERIFIED MATCH</span>' : '<span class="text-amber">SKIPPED</span>'}</div></div>
            <div class="kv-item"><div class="kv-k">Guard Mode</div><div class="kv-v">${esc(App.execResult.mode)}</div></div>
          </div>
          <div class="row">
            ${App.execResult.mode === "ARMED_RECOVERY" ? `<button class="btn btn-primary" data-reboot="recovery">${ICONS.power}<span>Reboot to Recovery</span></button>` : ""}
            <button class="btn btn-amber" data-reboot="system">${ICONS.power}<span>Reboot System</span></button>
            <button class="btn btn-ghost" id="btn-exec-disarm">${ICONS.check}<span>Disarm Guard</span></button>
          </div>
        ` : ""}
      </div>
    ` : "";

    return `
      <div class="stack">
        ${execHtml}

        <!-- Step 1: Partition -->
        <section class="card">
          <div class="row-between" style="margin-bottom:12px">
            <div class="step-header" style="margin:0">
              <div class="step-num">1</div>
              <div>
                <h3 class="step-title">Select Target Partition</h3>
                <div class="step-sub">Detected <span class="mono">recovery</span>, <span class="mono">boot</span>, <span class="mono">init_boot</span>, and <span class="mono">vendor_boot</span> nodes</div>
              </div>
            </div>
            ${partObj ? `<button class="btn btn-ghost btn-sm" id="btn-dump-selected">${ICONS.download}<span>Dump ${esc(partObj.name)} to stock/</span></button>` : ""}
          </div>
          ${App.partitions.length ? `
            <div class="part-grid">
              ${App.partitions.map(p => `
                <button class="pick-card ${App.selPart === p.name ? "selected" : ""}" data-pick-part="${esc(p.name)}">
                  <div class="pick-top">
                    <span class="pick-name">${esc(p.name)}</span>
                    ${p.is_active ? '<span class="badge badge-emerald">ACTIVE</span>' : (p.slot ? `<span class="badge badge-muted">SLOT ${esc(p.slot.toUpperCase())}</span>` : '<span class="badge badge-muted">STANDALONE</span>')}
                  </div>
                  <div class="pick-meta">${esc(p.real_path)} · ${fmtBytes(p.size)}</div>
                  <div class="pick-badges">
                    ${p.is_critical ? '<span class="badge badge-amber">Critical Boot</span>' : '<span class="badge badge-accent">Recovery Only</span>'}
                  </div>
                </button>
              `).join("")}
            </div>
          ` : '<div class="alert alert-amber"><div class="alert-icon">' + ICONS.alert + '</div><div class="alert-body">No supported partitions found under <span class="mono">/dev/block/by-name</span>.</div></div>'}
        </section>

        <!-- Step 2 & 3: Flash & Stock Selectors -->
        <div class="grid-2">
          <section class="card">
            <div class="row-between" style="margin-bottom:12px">
              <div class="step-header" style="margin:0">
                <div class="step-num">2</div>
                <div>
                  <h3 class="step-title">Flash Image (<span class="mono">flash/</span>)</h3>
                  <div class="step-sub">Raw image to write via <span class="mono">dd</span></div>
                </div>
              </div>
              <button class="btn btn-ghost btn-sm" data-import-to="flash">${ICONS.upload}<span>Import</span></button>
            </div>
            ${App.files.flash.length ? `
              <div class="img-list">
                ${App.files.flash.map(f => `
                  <div class="img-row ${App.selFlash === f.name ? "selected" : ""}" data-pick-flash="${esc(f.name)}">
                    <div class="img-radio"></div>
                    <div class="img-main">
                      <div class="img-name" title="${esc(f.name)}">${esc(f.name)}</div>
                      <div class="img-sub">
                        <span class="mono">${fmtBytes(f.size)}</span>
                        <span class="mono">${shortHash(f.sha256)}</span>
                      </div>
                      <div class="pick-badges" style="margin-top:5px">${imageBadges(f)}</div>
                    </div>
                  </div>
                `).join("")}
              </div>
            ` : `
              <div class="empty-state">
                ${ICONS.file}
                <div class="empty-title">No flash images yet</div>
                <div class="empty-desc">Place raw <span class="mono">.img</span> files in <span class="mono">flash/</span> or import from device storage.</div>
                <button class="btn btn-sm" data-import-to="flash">${ICONS.upload}<span>Browse /sdcard</span></button>
              </div>
            `}
          </section>

          <section class="card">
            <div class="row-between" style="margin-bottom:12px">
              <div class="step-header" style="margin:0">
                <div class="step-num">3</div>
                <div>
                  <h3 class="step-title">Stock Backup (<span class="mono">stock/</span>)</h3>
                  <div class="step-sub">Kept safe &amp; restored on crash</div>
                </div>
              </div>
              <div class="row" style="gap:6px">
                <button class="btn btn-ghost btn-sm" id="btn-open-dump">${ICONS.download}<span>Dump Live</span></button>
                <button class="btn btn-ghost btn-sm" data-import-to="stock">${ICONS.upload}<span>Import</span></button>
              </div>
            </div>
            ${App.files.stock.length ? `
              <div class="img-list">
                ${App.files.stock.map(s => `
                  <div class="img-row ${App.selStock === s.name ? "selected" : ""}" data-pick-stock="${esc(s.name)}">
                    <div class="img-radio"></div>
                    <div class="img-main">
                      <div class="img-name" title="${esc(s.name)}">${esc(s.name)}</div>
                      <div class="img-sub">
                        <span class="mono">${fmtBytes(s.size)}</span>
                        <span class="mono">${shortHash(s.sha256)}</span>
                      </div>
                      <div class="pick-badges" style="margin-top:5px">${imageBadges(s)}</div>
                    </div>
                  </div>
                `).join("")}
              </div>
            ` : `
              <div class="empty-state">
                ${ICONS.shield}
                <div class="empty-title">No stock backup yet</div>
                <div class="empty-desc">Dump the live partition or import a known-good stock <span class="mono">.img</span> before flashing.</div>
                <button class="btn btn-primary btn-sm" id="btn-empty-dump">${ICONS.download}<span>Dump Live Partition</span></button>
              </div>
            `}
          </section>
        </div>

        <!-- Step 4: Pre-flight Gate -->
        <section class="card">
          <div class="row-between" style="margin-bottom:14px">
            <div class="step-header" style="margin:0">
              <div class="step-num">4</div>
              <div>
                <h3 class="step-title">Pre-Flight Safety Gate &amp; Execute</h3>
                <div class="step-sub">Automatically verifies magic, sparse format, size fit, backup integrity &amp; root markers</div>
              </div>
            </div>
            <div class="row">
              ${App.selPart && App.selFlash && App.selStock ? `<button class="btn btn-ghost btn-sm" id="btn-rerun-preflight">${ICONS.refresh}<span>Re-check</span></button>` : ""}
              <button class="btn btn-primary btn-lg" id="btn-open-flash-modal" ${(!pf || !pf.can_flash || App.preflightLoading || App.busy) ? "disabled" : ""}>
                ${ICONS.zap}<span>${pf && pf.warn_count > 0 ? "Review Warnings & Flash" : "Flash & Arm Guard"}</span>
              </button>
            </div>
          </div>

          ${App.preflightLoading ? `
            <div class="loading-state" style="padding:28px"><div class="spinner"></div><div>Running pre-flight checks &amp; SHA-256 verification…</div></div>
          ` : !pf ? `
            <div class="alert alert-accent">
              <div class="alert-icon">${ICONS.info}</div>
              <div class="alert-body">Select a <strong>target partition</strong>, a <strong>flash image</strong>, and a <strong>stock backup</strong> above to run live safety validation.</div>
            </div>
          ` : `
            <div class="grid-3" style="margin-bottom:14px">
              <div class="kv-item">
                <div class="kv-k">Gate Verdict</div>
                <div class="kv-v ${pf.can_flash ? (pf.warn_count > 0 ? "text-amber" : "text-emerald") : "text-crimson"}">
                  ${pf.can_flash ? (pf.warn_count > 0 ? `PASS WITH ${pf.warn_count} WARNING(S)` : "ALL CHECKS PASSED") : `BLOCKED (${pf.fail_count} FAIL)`}
                </div>
              </div>
              <div class="kv-item">
                <div class="kv-k">Est. Flash Speed</div>
                <div class="kv-v">~${pf.est_flash_ms} ms write (${fmtBytes(pf.flash_size)})</div>
              </div>
              <div class="kv-item">
                <div class="kv-k">Est. Rollback Speed</div>
                <div class="kv-v">~${pf.est_rollback_ms} ms restore (${fmtBytes(pf.stock_size)})</div>
              </div>
            </div>
            <div class="check-list">
              ${pf.checks.map(c => `
                <div class="check-item lvl-${esc(c.level)}">
                  <span class="check-dot">${esc(c.level)}</span>
                  <div>
                    <div class="check-title">${esc(c.title)}</div>
                    <div class="check-detail">${esc(c.detail)}</div>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </section>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 3: Files & Images
  // -------------------------------------------------------------------------

  function renderFiles() {
    const dir = App.filesTab;
    const list = (App.files[dir] || []).filter(item =>
      !App.filesQuery || item.name.toLowerCase().includes(App.filesQuery.toLowerCase())
    );

    return `
      <div class="stack">
        <section class="card">
          <div class="row-between" style="margin-bottom:12px">
            <div class="tabs" style="border:none;margin:0">
              <button class="tab-btn ${dir === "flash" ? "active" : ""}" data-files-tab="flash">flash/ (${App.files.flash.length})</button>
              <button class="tab-btn ${dir === "stock" ? "active" : ""}" data-files-tab="stock">stock/ (${App.files.stock.length})</button>
            </div>
            <div class="row">
              <button class="btn btn-ghost btn-sm" id="btn-files-dump">${ICONS.download}<span>Dump Partition</span></button>
              <button class="btn btn-primary btn-sm" data-import-to="${esc(dir)}">${ICONS.upload}<span>Import to ${esc(dir)}/</span></button>
            </div>
          </div>

          <div class="row" style="margin-bottom:12px">
            <input class="input input-full" id="files-search" placeholder="Filter ${esc(dir)}/ images by filename…" value="${esc(App.filesQuery)}" style="max-width:360px" />
            <span class="spacer"></span>
            <span class="muted mono" style="font-size:12px">${fmtBytes(App.status.capabilities.free_bytes)} free</span>
          </div>

          ${list.length ? `
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Filename</th>
                    <th>Format / Magic</th>
                    <th>Size</th>
                    <th>SHA-256</th>
                    <th>Modified</th>
                    <th style="text-align:right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${list.map(f => `
                    <tr>
                      <td>
                        <div class="mono" style="font-weight:600;max-width:260px;overflow:hidden;text-overflow:ellipsis">${esc(f.name)}</div>
                        <div class="pick-badges" style="margin-top:4px">${imageBadges(f)}</div>
                      </td>
                      <td class="mono secondary">${esc(f.format)}<br><span class="muted" style="font-size:11px">${esc(f.magic)}</span></td>
                      <td class="mono">${fmtBytes(f.size)}</td>
                      <td>
                        <button class="btn btn-ghost btn-sm mono" data-copy-hash="${esc(f.sha256)}" title="Copy full SHA-256">${shortHash(f.sha256)}</button>
                      </td>
                      <td class="mono secondary" style="font-size:11.5px">${fmtEpoch(f.mtime)}</td>
                      <td style="text-align:right;white-space:nowrap">
                        <button class="btn btn-ghost btn-sm" data-inspect-dir="${esc(dir)}" data-inspect-name="${esc(f.name)}">Inspect</button>
                        <button class="btn btn-sm" data-use-file-dir="${esc(dir)}" data-use-file-name="${esc(f.name)}">Use</button>
                        <button class="btn btn-danger btn-sm btn-icon" data-del-dir="${esc(dir)}" data-del-name="${esc(f.name)}" title="Delete" ${f.is_armed ? "disabled" : ""}>${ICONS.trash}</button>
                      </td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="empty-state">
              ${ICONS.folder}
              <div class="empty-title">No matching files in ${esc(dir)}/</div>
              <div class="empty-desc">Import a raw <span class="mono">.img</span> from <span class="mono">/sdcard</span> or dump a live partition.</div>
            </div>
          `}
        </section>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 4: Crash Reports
  // -------------------------------------------------------------------------

  function renderReports() {
    const filtered = App.reports.filter(r => {
      if (App.reportFilter === "all") return true;
      const trig = (r.trigger || "").toLowerCase();
      const sig = (r.signals || "").toLowerCase();
      if (App.reportFilter === "panic") return sig.includes("panic") || sig.includes("bootreason");
      if (App.reportFilter === "watchdog") return trig.includes("watchdog") || trig.includes("zygote") || trig.includes("attempt");
      if (App.reportFilter === "recovery") return trig.includes("recovery") || r.base_part === "recovery";
      if (App.reportFilter === "manual") return trig.includes("manual");
      return true;
    });

    const d = App.reportDetail;
    const sum = d ? d.summary : null;
    const totalMs = sum ? Math.max(1, (sum.rollback_ms || 0) + (sum.rollback_verify_ms || 0)) : 1;
    const writePct = sum ? Math.round((sum.rollback_ms || 0) / totalMs * 100) : 0;

    return `
      <div class="stack">
        <div class="row-between">
          <div class="chip-bar">
            ${[
              ["all", "All (" + App.reports.length + ")"],
              ["panic", "Boot Panic"],
              ["watchdog", "Watchdog / Attempts"],
              ["recovery", "Recovery"],
              ["manual", "Manual"]
            ].map(([k, lbl]) => `<button class="chip ${App.reportFilter === k ? "active" : ""}" data-rfilter="${k}">${lbl}</button>`).join("")}
          </div>
          <span class="muted" style="font-size:12px">Auto-rotated at ${App.status.config.MAX_REPORTS} reports</span>
        </div>

        ${App.reports.length === 0 ? `
          <section class="card">
            <div class="empty-state">
              ${ICONS.check}
              <div class="empty-title">No crash reports recorded</div>
              <div class="empty-desc">Whenever a boot panic, watchdog timeout, failed boot attempt, or recovery crash occurs, the full forensic bundle (pstore, last_kmsg, dmesg, logcat, props &amp; timeline) appears here automatically.</div>
            </div>
          </section>
        ` : `
          <div class="reports-split">
            <div class="stack" style="gap:10px">
              ${filtered.map(r => `
                <div class="report-card ${App.selectedReportId === r.id ? "selected" : ""} ${!r.read ? "unread" : ""}" data-open-report="${esc(r.id)}">
                  <div class="row-between">
                    <span class="badge ${r.rollback_ok ? "badge-emerald" : "badge-crimson"}">${r.rollback_ok ? "RESTORED" : "FAILED"}</span>
                    <span class="mono muted" style="font-size:11px">${esc(r.partition || "—")}</span>
                  </div>
                  <div style="font-weight:700;font-size:13px">${esc(r.summary || r.trigger)}</div>
                  <div class="row-between" style="font-size:11px">
                    <span class="mono muted">${esc(fmtTime(r.ts))}</span>
                    <span class="mono text-accent">${esc(r.rollback_ms || 0)} ms</span>
                  </div>
                </div>
              `).join("")}
            </div>

            <section class="card" style="min-width:0">
              ${!d ? `
                <div class="loading-state" style="padding:36px"><div class="spinner"></div><div>Loading forensic report bundle…</div></div>
              ` : `
                <div class="card-header">
                  <div>
                    <h3 class="card-title">${esc(sum.id)}</h3>
                    <p class="card-desc">${esc(sum.summary)} · ${esc(fmtTime(sum.ts))}</p>
                  </div>
                  <div class="row" style="gap:6px">
                    <button class="btn btn-sm" id="btn-export-report">${ICONS.download}<span>Export</span></button>
                    <button class="btn btn-ghost btn-sm" id="btn-copy-report">${ICONS.copy}<span>Copy</span></button>
                    <button class="btn btn-danger btn-sm btn-icon" id="btn-delete-report" title="Delete report">${ICONS.trash}</button>
                  </div>
                </div>

                <div class="tabs">
                  ${[
                    ["summary", "Summary"],
                    ["pstore", `Pstore (${(d.pstore || []).length})`],
                    ["kernel", "Kernel / dmesg"],
                    ["logs", "Logcat & Recovery"],
                    ["timeline", "Props & Timeline"]
                  ].map(([k, lbl]) => `<button class="tab-btn ${App.reportTab === k ? "active" : ""}" data-rtab="${k}">${lbl}</button>`).join("")}
                </div>

                ${App.reportTab === "summary" ? `
                  <div class="stack" style="gap:12px">
                    <div class="grid-3">
                      <div class="kv-item"><div class="kv-k">Trigger Signal</div><div class="kv-v text-amber">${esc(sum.trigger)}</div></div>
                      <div class="kv-item"><div class="kv-k">Boot Reason</div><div class="kv-v text-crimson">${esc(sum.bootreason || "unknown")}</div></div>
                      <div class="kv-item"><div class="kv-k">Rollback Status</div><div class="kv-v ${sum.rollback_ok ? "text-emerald" : "text-crimson"}">${sum.rollback_ok ? (sum.rollback_verified ? "OK · SHA-256 VERIFIED" : "OK · UNVERIFIED") : "FAILED"}</div></div>
                    </div>

                    <div class="kv-item">
                      <div class="row-between" style="margin-bottom:6px">
                        <span class="kv-k">Rollback Latency Breakdown</span>
                        <span class="mono" style="font-size:12px">Write ${sum.rollback_ms || 0} ms (${esc(sum.rollback_mbps || "0")} MB/s) · Verify ${sum.rollback_verify_ms || 0} ms</span>
                      </div>
                      <div class="timing-bar">
                        <div class="tb-write" style="width:${writePct}%"></div>
                        <div class="tb-verify" style="width:${100 - writePct}%"></div>
                      </div>
                    </div>

                    <div class="kv-grid">
                      <div class="kv-item"><div class="kv-k">Partition &amp; Node</div><div class="kv-v">${esc(sum.partition)} (${esc(sum.block_path)})</div></div>
                      <div class="kv-item"><div class="kv-k">Detected Signals</div><div class="kv-v">${esc(sum.signals || "—")}</div></div>
                      <div class="kv-item"><div class="kv-k">Flashed Image (Failed)</div><div class="kv-v">${esc(sum.flash_file || "—")}<br><span class="muted" style="font-size:11px">${shortHash(sum.flash_sha256)}</span></div></div>
                      <div class="kv-item"><div class="kv-k">Stock Restored</div><div class="kv-v">${esc(sum.stock_file || "—")}<br><span class="muted" style="font-size:11px">${shortHash(sum.stock_sha256)}</span></div></div>
                      <div class="kv-item"><div class="kv-k">Device / Android</div><div class="kv-v">${esc(sum.device_model || sum.device_code || "Android")} · Android ${esc(sum.android_version || "?")}</div></div>
                      <div class="kv-item"><div class="kv-k">Boot Attempts</div><div class="kv-v">${esc(sum.attempt_count || 0)} / ${esc(sum.max_attempts || 1)}</div></div>
                    </div>
                  </div>
                ` : App.reportTab === "pstore" ? `
                  <div class="stack" style="gap:12px">
                    ${(d.pstore && d.pstore.length) ? d.pstore.map(p => `
                      <div>
                        <div class="row-between" style="margin-bottom:6px">
                          <span class="mono" style="font-weight:700;font-size:12.5px">${esc(p.name)}</span>
                          <span class="muted mono" style="font-size:11.5px">${fmtBytes(p.size)}</span>
                        </div>
                        <div class="log-viewer">${highlightLog(p.content)}</div>
                      </div>
                    `).join("") : '<div class="empty-state" style="padding:24px"><div class="empty-desc" style="margin:0">No /sys/fs/pstore files were captured during this crash.</div></div>'}
                  </div>
                ` : App.reportTab === "kernel" ? `
                  <div class="stack" style="gap:12px">
                    <div>
                      <div class="field-label">dmesg snapshot</div>
                      <div class="log-viewer">${highlightLog(d.dmesg)}</div>
                    </div>
                    <div>
                      <div class="field-label">/proc/last_kmsg</div>
                      <div class="log-viewer">${highlightLog(d.last_kmsg)}</div>
                    </div>
                  </div>
                ` : App.reportTab === "logs" ? `
                  <div class="stack" style="gap:12px">
                    <div>
                      <div class="field-label">Boot logcat (main, system, crash)</div>
                      <div class="log-viewer">${highlightLog(d.logcat)}</div>
                    </div>
                    ${(d.recovery_logs && d.recovery_logs.length) ? d.recovery_logs.map(rl => `
                      <div>
                        <div class="field-label">Recovery log: ${esc(rl.name)}</div>
                        <div class="log-viewer">${highlightLog(rl.content)}</div>
                      </div>
                    `).join("") : '<div class="muted" style="font-size:12.5px">No /cache/recovery logs changed during this event.</div>'}
                  </div>
                ` : `
                  <div class="stack" style="gap:12px">
                    <div>
                      <div class="field-label">Rollback Micro-Timeline</div>
                      <div class="log-viewer">${highlightLog(d.timeline)}</div>
                    </div>
                    <div>
                      <div class="field-label">Captured System Properties</div>
                      <div class="log-viewer">${highlightLog(d.props)}</div>
                    </div>
                  </div>
                `}
              `}
            </section>
          </div>
        `}
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 5: Guard & Settings
  // -------------------------------------------------------------------------

  function renderSettings() {
    const c = App.status.config;
    const targetPart = App.selPart || (App.status.active && App.status.active.partition) || "boot_a";
    const targetStock = App.selStock || (App.status.active && App.status.active.stock_file) || "stock_boot.img";
    const fastbootCmd = `adb reboot bootloader\nfastboot flash ${targetPart} /path/to/${targetStock}\nfastboot reboot`;

    return `
      <div class="stack">
        <div class="grid-2">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Early-Boot Guard &amp; Watchdog</h3>
                <p class="card-desc">Controls crash detection sensitivity &amp; auto-rollback behavior</p>
              </div>
            </div>
            <div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Max Boot Attempts</div>
                  <div class="setting-desc">1 = immediate rollback on first uncompleted boot (safest).</div>
                </div>
                <select class="select mono" data-cfg="MAX_BOOT_ATTEMPTS">
                  ${[1, 2, 3, 4, 5].map(v => `<option value="${v}" ${Number(c.MAX_BOOT_ATTEMPTS) === v ? "selected" : ""}>${v} attempt${v > 1 ? "s" : ""}</option>`).join("")}
                </select>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Watchdog Timeout</div>
                  <div class="setting-desc">Rollback if <span class="mono">sys.boot_completed</span> is still 0 past this limit.</div>
                </div>
                <div class="range-wrap">
                  <input type="range" min="30" max="600" step="15" value="${c.WATCHDOG_TIMEOUT_SEC}" data-cfg-range="WATCHDOG_TIMEOUT_SEC" />
                  <span class="mono" id="lbl-WATCHDOG_TIMEOUT_SEC" style="min-width:44px;text-align:right">${c.WATCHDOG_TIMEOUT_SEC}s</span>
                </div>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Post-Boot Settle Delay</div>
                  <div class="setting-desc">Wait after boot completes before disarming guard (catches immediate crash loops).</div>
                </div>
                <select class="select mono" data-cfg="SETTLE_DELAY_SEC">
                  ${[0, 5, 10, 15, 30, 60].map(v => `<option value="${v}" ${Number(c.SETTLE_DELAY_SEC) === v ? "selected" : ""}>${v}s</option>`).join("")}
                </select>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Auto-Reboot on Boot Rollback</div>
                  <div class="setting-desc">Reboots once into restored stock <span class="mono">boot/init_boot/vendor_boot</span>. Loop-protected.</div>
                </div>
                <label class="switch"><input type="checkbox" data-cfg-bool="AUTO_REBOOT_ON_ROLLBACK" ${c.AUTO_REBOOT_ON_ROLLBACK ? "checked" : ""} /><span class="switch-track"></span></label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Strict Recovery Auto-Rollback</div>
                  <div class="setting-desc">For standalone <span class="mono">recovery</span>, roll back on Android boot unless a clean recovery banner log was written.</div>
                </div>
                <label class="switch"><input type="checkbox" data-cfg-bool="STRICT_RECOVERY_ROLLBACK" ${c.STRICT_RECOVERY_ROLLBACK ? "checked" : ""} /><span class="switch-track"></span></label>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Fast dd Engine &amp; Crash Reporting</h3>
                <p class="card-desc">Throughput, readback verification &amp; report storage limits</p>
              </div>
            </div>
            <div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">dd Block Size</div>
                  <div class="setting-desc">4 MiB is optimal for modern UFS 3.1/4.0 erase blocks.</div>
                </div>
                <select class="select mono" data-cfg="DD_BLOCK_SIZE">
                  <option value="1048576" ${Number(c.DD_BLOCK_SIZE) === 1048576 ? "selected" : ""}>1 MiB</option>
                  <option value="4194304" ${Number(c.DD_BLOCK_SIZE) === 4194304 ? "selected" : ""}>4 MiB (Default)</option>
                  <option value="8388608" ${Number(c.DD_BLOCK_SIZE) === 8388608 ? "selected" : ""}>8 MiB</option>
                </select>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Verify Forward Flash (SHA-256)</div>
                  <div class="setting-desc">Reads back written bytes immediately after <span class="mono">dd</span>; rolls back on mismatch.</div>
                </div>
                <label class="switch"><input type="checkbox" data-cfg-bool="VERIFY_FLASH_WRITE" ${c.VERIFY_FLASH_WRITE ? "checked" : ""} /><span class="switch-track"></span></label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Verify Emergency Rollback</div>
                  <div class="setting-desc">Verifies restored stock image hash and retries once if mismatched.</div>
                </div>
                <label class="switch"><input type="checkbox" data-cfg-bool="VERIFY_ROLLBACK_WRITE" ${c.VERIFY_ROLLBACK_WRITE ? "checked" : ""} /><span class="switch-track"></span></label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Capture Boot Logcat</div>
                  <div class="setting-desc">Includes bounded <span class="mono">main,system,crash</span> tail inside crash reports.</div>
                </div>
                <label class="switch"><input type="checkbox" data-cfg-bool="CAPTURE_LOGCAT" ${c.CAPTURE_LOGCAT ? "checked" : ""} /><span class="switch-track"></span></label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Max Stored Crash Reports</div>
                  <div class="setting-desc">Oldest bundles are auto-pruned beyond this count.</div>
                </div>
                <select class="select mono" data-cfg="MAX_REPORTS">
                  ${[5, 10, 15, 25, 50].map(v => `<option value="${v}" ${Number(c.MAX_REPORTS) === v ? "selected" : ""}>${v} reports</option>`).join("")}
                </select>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-title">Mirror Summary to /sdcard/Download</div>
                  <div class="setting-desc">Copies <span class="mono">summary.json</span> to Download/RecoveryFlasher after rollback.</div>
                </div>
                <label class="switch"><input type="checkbox" data-cfg-bool="MIRROR_REPORTS_SDCARD" ${c.MIRROR_REPORTS_SDCARD ? "checked" : ""} /><span class="switch-track"></span></label>
              </div>
            </div>
          </section>
        </div>

        <div class="grid-2">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Non-Destructive Diagnostic &amp; Benchmark</h3>
                <p class="card-desc">Measures read throughput &amp; verifies required tools &amp; panic sensors</p>
              </div>
              <button class="btn btn-primary btn-sm" id="btn-run-selftest">${ICONS.activity}<span>Run Benchmark</span></button>
            </div>
            ${App.selftest ? `
              <div class="stack" style="gap:10px">
                <div class="grid-3">
                  <div class="kv-item"><div class="kv-k">Tested Node</div><div class="kv-v">${esc(App.selftest.tested_partition || "—")}</div></div>
                  <div class="kv-item"><div class="kv-k">Read Speed</div><div class="kv-v text-emerald">${esc(App.selftest.read_mbps)} MB/s</div></div>
                  <div class="kv-item"><div class="kv-k">Probe Time</div><div class="kv-v">${esc(App.selftest.read_ms)} ms</div></div>
                </div>
                <div class="row" style="gap:6px">
                  ${Object.entries(App.selftest.tools || {}).map(([k, ok]) => `<span class="badge ${ok ? "badge-emerald" : "badge-crimson"}">${esc(k)}: ${ok ? "ok" : "missing"}</span>`).join("")}
                  ${Object.entries(App.selftest.signals || {}).map(([k, ok]) => `<span class="badge ${ok ? "badge-accent" : "badge-amber"}">${esc(k)}: ${ok ? "ready" : "off"}</span>`).join("")}
                </div>
              </div>
            ` : '<div class="muted" style="font-size:13px">Click <strong>Run Benchmark</strong> to probe non-destructive <span class="mono">dd</span> read speed and sensor availability.</div>'}
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Emergency Fastboot Cheat-Sheet</h3>
                <p class="card-desc">Pre-filled for your selected partition &amp; stock backup</p>
              </div>
              <button class="btn btn-ghost btn-sm" id="btn-copy-fastboot">${ICONS.copy}<span>Copy</span></button>
            </div>
            <div class="code-box">${esc(fastbootCmd)}</div>
            <div class="row" style="margin-top:14px">
              <button class="btn btn-ghost btn-sm" data-reboot="system">${ICONS.power}<span>Reboot System</span></button>
              <button class="btn btn-ghost btn-sm" data-reboot="recovery">${ICONS.power}<span>Recovery</span></button>
              <button class="btn btn-ghost btn-sm" data-reboot="bootloader">${ICONS.power}<span>Bootloader</span></button>
              <button class="btn btn-ghost btn-sm" data-reboot="fastboot">${ICONS.power}<span>Fastbootd</span></button>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 6: Activity Log
  // -------------------------------------------------------------------------

  function renderLogs() {
    const events = App.history.filter(e => {
      if (App.logFilter !== "all" && e.type !== App.logFilter) return false;
      if (App.logQuery) {
        const hay = `${e.message} ${e.partition} ${e.detail} ${e.type}`.toLowerCase();
        if (!hay.includes(App.logQuery.toLowerCase())) return false;
      }
      return true;
    });

    return `
      <div class="stack">
        <section class="card">
          <div class="row-between" style="margin-bottom:14px">
            <div class="chip-bar">
              ${["all", "flash", "rollback", "backup", "verify", "boot_guard", "import", "config", "reboot"].map(t =>
                `<button class="chip ${App.logFilter === t ? "active" : ""}" data-lfilter="${t}">${t.replace("_", " ")}</button>`
              ).join("")}
            </div>
            <input class="input" id="log-search" placeholder="Search events…" value="${esc(App.logQuery)}" style="max-width:240px;width:100%" />
          </div>
          ${events.length ? `
            <div class="event-list">
              ${events.map(ev => `
                <div class="event-row">
                  <span class="badge ${ev.status === "ok" ? "badge-emerald" : ev.status === "error" ? "badge-crimson" : "badge-accent"}" style="min-width:74px;justify-content:center">${esc(ev.type)}</span>
                  <div class="event-body">
                    <div class="event-msg">${esc(ev.message)}</div>
                    <div class="event-meta">
                      <span>${esc(fmtTime(ev.ts))}</span>
                      ${ev.partition ? `<span>part=${esc(ev.partition)}</span>` : ""}
                      ${ev.detail ? `<span>${esc(ev.detail)}</span>` : ""}
                    </div>
                  </div>
                </div>
              `).join("")}
            </div>
          ` : '<div class="empty-state"><div class="empty-title">No matching events</div><div class="empty-desc">Try clearing the filter or search query.</div></div>'}
        </section>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // Interactive Modals (Flash Confirm, Dump Live, /sdcard Browser, Inspector)
  // -------------------------------------------------------------------------

  function openFlashConfirmModal() {
    const pf = App.preflight;
    if (!pf || !pf.can_flash) return;
    const needsAck = pf.warn_count > 0;
    const root = openModal({
      title: `Confirm Flash -> ${pf.partition}`,
      large: true,
      bodyHtml: `
        <div class="stack" style="gap:12px">
          <div class="alert ${pf.is_critical ? "alert-amber" : "alert-accent"}">
            <div class="alert-icon">${ICONS.shield}</div>
            <div class="alert-body">
              <div class="alert-title">${pf.is_critical ? "Critical Boot Partition · Guard ARMED_BOOT" : "Standalone Recovery · Guard ARMED_RECOVERY"}</div>
              <div>Baseline pstore &amp; recovery logs are snapshotted right before writing. If the next boot fails, crashes, or times out, <span class="mono">stock/${esc(pf.stock_file)}</span> restores automatically.</div>
            </div>
          </div>
          <div class="kv-grid">
            <div class="kv-item"><div class="kv-k">Block Device</div><div class="kv-v">${esc(pf.block_path)}</div></div>
            <div class="kv-item"><div class="kv-k">Estimated Timing</div><div class="kv-v">~${pf.est_flash_ms} ms write · ~${pf.est_rollback_ms} ms rollback</div></div>
            <div class="kv-item"><div class="kv-k">Flash Image</div><div class="kv-v">${esc(pf.flash_file)}<br><span class="muted" style="font-size:11px">${fmtBytes(pf.flash_size)} · ${shortHash(pf.flash_sha256)}</span></div></div>
            <div class="kv-item"><div class="kv-k">Stock Backup</div><div class="kv-v">${esc(pf.stock_file)}<br><span class="muted" style="font-size:11px">${fmtBytes(pf.stock_size)} · ${shortHash(pf.stock_sha256)}</span></div></div>
          </div>
          ${needsAck ? `
            <div class="check-list">
              ${pf.checks.filter(c => c.level === "warn").map(c => `
                <div class="check-item lvl-warn"><span class="check-dot">warn</span><div><div class="check-title">${esc(c.title)}</div><div class="check-detail">${esc(c.detail)}</div></div></div>
              `).join("")}
            </div>
            <label class="checkbox-row">
              <input type="checkbox" id="chk-ack-warns" />
              <span>I understand the ${pf.warn_count} warning(s) above and confirm I have verified the stock backup for <strong>${esc(pf.partition)}</strong>.</span>
            </label>
          ` : ""}
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="btn-cf-cancel">Cancel</button>
        <button class="btn btn-primary" id="btn-cf-go" ${needsAck ? "disabled" : ""}>${ICONS.zap}<span>Execute Fast dd Flash</span></button>
      `
    });
    root.querySelector("#btn-cf-cancel").onclick = closeModal;
    const goBtn = root.querySelector("#btn-cf-go");
    const chk = root.querySelector("#chk-ack-warns");
    if (chk) chk.onchange = () => { goBtn.disabled = !chk.checked; };
    goBtn.onclick = async () => {
      closeModal();
      App.busy = true;
      toast(`Flashing ${pf.flash_file} to ${pf.partition}…`, "info");
      try {
        const args = [pf.partition, pf.flash_file, pf.stock_file];
        if (needsAck) args.push("--force");
        const res = await RFBridge.call("flash", args, 120000);
        App.execResult = res;
        if (res.ok) {
          toast(`Flashed in ${res.flash_ms} ms (${res.mbps} MB/s) & armed ${res.mode}`, "ok");
          RFBridge.toast(`Flashed ${pf.partition} (${res.flash_ms}ms)`);
        } else {
          toast("Flash failed: " + (res.error || "Unknown error"), "err");
        }
        await refreshAll(true);
      } catch (err) {
        App.execResult = { ok: false, error: err.message };
        toast("Flash error: " + err.message, "err");
        render();
      } finally {
        App.busy = false;
      }
    };
  }

  function openDumpModal(defaultPart) {
    const partName = defaultPart || App.selPart || (App.partitions[0] && App.partitions[0].name) || "boot_a";
    const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
    const root = openModal({
      title: "Dump Live Partition to stock/",
      bodyHtml: `
        <div class="stack" style="gap:12px">
          <div>
            <label class="field-label" for="dump-part">Source Partition</label>
            <select class="select input-full mono" id="dump-part">
              ${App.partitions.map(p => `<option value="${esc(p.name)}" ${p.name === partName ? "selected" : ""}>${esc(p.name)} (${fmtBytes(p.size)} · ${esc(p.real_path)})</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="field-label" for="dump-name">Backup Filename (saved in <span class="mono">stock/</span>)</label>
            <input class="input input-full input-mono" id="dump-name" value="stock_${esc(partName)}_${stamp}.img" />
          </div>
          <label class="checkbox-row" style="background:var(--bg-elevated);border-color:var(--border);color:var(--text-secondary)">
            <input type="checkbox" id="dump-force" style="accent-color:var(--accent)" />
            <span>Overwrite if a backup file with the same name already exists</span>
          </label>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="btn-dm-cancel">Cancel</button>
        <button class="btn btn-primary" id="btn-dm-go">${ICONS.download}<span>Dump Backup</span></button>
      `
    });
    const partEl = root.querySelector("#dump-part");
    const nameEl = root.querySelector("#dump-name");
    partEl.onchange = () => { nameEl.value = `stock_${partEl.value}_${stamp}.img`; };
    root.querySelector("#btn-dm-cancel").onclick = closeModal;
    root.querySelector("#btn-dm-go").onclick = async () => {
      const p = partEl.value;
      const n = nameEl.value.trim();
      const force = root.querySelector("#dump-force").checked;
      closeModal();
      toast(`Dumping ${p} to stock/${n}…`, "info");
      try {
        const args = [p, n];
        if (force) args.push("--force");
        const res = await RFBridge.call("backup", args, 120000);
        if (res.ok) {
          App.selStock = res.image.name;
          toast(`Backup saved in ${res.elapsed_ms} ms (${res.mbps} MB/s)`, "ok");
          await refreshAll(true);
          runPreflight();
        } else {
          toast("Backup failed: " + res.error, "err");
        }
      } catch (err) {
        toast("Backup error: " + err.message, "err");
      }
    };
  }

  async function openBrowseModal(targetDir, startPath) {
    const root = openModal({
      title: `Import .img into ${targetDir}/`,
      large: true,
      bodyHtml: `<div class="loading-state" style="padding:28px"><div class="spinner"></div><div>Scanning storage…</div></div>`,
      footerHtml: `<button class="btn btn-ghost" id="btn-br-cancel">Close</button>`
    });
    root.querySelector("#btn-br-cancel").onclick = closeModal;

    async function loadDir(p) {
      const body = root.querySelector(".modal-body");
      body.innerHTML = `<div class="loading-state" style="padding:28px"><div class="spinner"></div><div>Reading ${esc(p || "storage")}…</div></div>`;
      try {
        const res = await RFBridge.call("browse-dir", p ? [p] : []);
        if (!res.ok) {
          body.innerHTML = `<div class="alert alert-crimson"><div class="alert-icon">${ICONS.alert}</div><div class="alert-body">${esc(res.error)}</div></div>`;
          return;
        }
        body.innerHTML = `
          <div class="row-between" style="margin-bottom:10px">
            <span class="mono muted" style="font-size:12px;word-break:break-all">${esc(res.path)}</span>
            ${res.parent ? `<button class="btn btn-ghost btn-sm" id="btn-br-up">.. Parent</button>` : ""}
          </div>
          <div style="border:1px solid var(--border);border-radius:var(--radius-md);overflow:hidden">
            ${res.entries.length ? res.entries.map(e => `
              <div class="browse-row" data-br-type="${esc(e.type)}" data-br-path="${esc(e.path)}" data-br-name="${esc(e.name)}">
                <span class="${e.type === "dir" ? "text-accent" : "text-emerald"}">${e.type === "dir" ? ICONS.folder : ICONS.file}</span>
                <div style="flex:1;min-width:0">
                  <div class="mono truncate" style="font-size:13px">${esc(e.name)}</div>
                  ${e.type === "file" ? `<div class="mono muted" style="font-size:11px">${fmtBytes(e.size)}</div>` : '<div class="muted" style="font-size:11px">Folder</div>'}
                </div>
                ${e.type === "file" ? `<button class="btn btn-primary btn-sm">Import</button>` : ""}
              </div>
            `).join("") : '<div class="empty-state" style="padding:24px"><div class="empty-desc" style="margin:0">No folders or .img/.bin files in this directory.</div></div>'}
          </div>
        `;
        const up = body.querySelector("#btn-br-up");
        if (up) up.onclick = () => loadDir(res.parent);
        body.querySelectorAll(".browse-row").forEach(row => {
          row.onclick = async () => {
            const type = row.getAttribute("data-br-type");
            const path = row.getAttribute("data-br-path");
            const name = row.getAttribute("data-br-name");
            if (type === "dir") return loadDir(path);
            closeModal();
            toast(`Importing ${name} into ${targetDir}/…`, "info");
            try {
              const ir = await RFBridge.call("import-file", [targetDir, path, name], 120000);
              if (ir.ok) {
                if (targetDir === "flash") App.selFlash = ir.image.name;
                else App.selStock = ir.image.name;
                toast(`Imported ${ir.image.name} into ${targetDir}/`, "ok");
                await refreshAll(true);
                runPreflight();
              } else {
                toast("Import failed: " + ir.error, "err");
              }
            } catch (err) {
              toast("Import error: " + err.message, "err");
            }
          };
        });
      } catch (err) {
        body.innerHTML = `<div class="alert alert-crimson"><div class="alert-icon">${ICONS.alert}</div><div class="alert-body">${esc(err.message)}</div></div>`;
      }
    }
    loadDir(startPath || "");
  }

  function openInspectorModal(dir, name) {
    const img = (App.files[dir] || []).find(f => f.name === name);
    if (!img) return;
    const root = openModal({
      title: `Header Inspector · ${name}`,
      large: true,
      bodyHtml: `
        <div class="stack" style="gap:12px">
          <div class="pick-badges">${imageBadges(img)}</div>
          <div class="kv-grid">
            <div class="kv-item"><div class="kv-k">Directory</div><div class="kv-v">${esc(dir)}/</div></div>
            <div class="kv-item"><div class="kv-k">Exact Size</div><div class="kv-v">${fmtBytes(img.size)} (${img.size.toLocaleString()} B)</div></div>
            <div class="kv-item"><div class="kv-k">Header Magic</div><div class="kv-v">${esc(img.magic)}</div></div>
            <div class="kv-item"><div class="kv-k">Format / Version</div><div class="kv-v">${esc(img.format)} (v${img.header_version})</div></div>
            <div class="kv-item"><div class="kv-k">Page Size</div><div class="kv-v">${img.page_size ? img.page_size + " B" : "—"}</div></div>
            <div class="kv-item"><div class="kv-k">Root Marker Hint</div><div class="kv-v">${esc(img.root_hint)}</div></div>
            <div class="kv-item"><div class="kv-k">Kernel Size</div><div class="kv-v">${img.kernel_size ? fmtBytes(img.kernel_size) : "—"}</div></div>
            <div class="kv-item"><div class="kv-k">Ramdisk Size</div><div class="kv-v">${img.ramdisk_size ? fmtBytes(img.ramdisk_size) : "—"}</div></div>
            <div class="kv-item"><div class="kv-k">OS Version</div><div class="kv-v">${esc(img.os_version || "—")}</div></div>
            <div class="kv-item"><div class="kv-k">Security Patch</div><div class="kv-v">${esc(img.patch_level || "—")}</div></div>
          </div>
          <div class="kv-item">
            <div class="row-between">
              <span class="kv-k">Full SHA-256 Digest</span>
              <button class="btn btn-ghost btn-sm" id="btn-ins-copy">${ICONS.copy}<span>Copy</span></button>
            </div>
            <div class="kv-v" style="margin-top:4px">${esc(img.sha256 || "—")}</div>
          </div>
        </div>
      `,
      footerHtml: `<button class="btn btn-ghost" id="btn-ins-close">Close</button>`
    });
    root.querySelector("#btn-ins-copy").onclick = () => copyText(img.sha256, "SHA-256");
    root.querySelector("#btn-ins-close").onclick = closeModal;
  }

  function confirmAction({ title, message, confirmLabel, danger, onConfirm }) {
    const root = openModal({
      title,
      bodyHtml: `<div style="font-size:13.5px;color:var(--text-secondary)">${message}</div>`,
      footerHtml: `
        <button class="btn btn-ghost" id="btn-ca-cancel">Cancel</button>
        <button class="btn ${danger ? "btn-danger-solid" : "btn-primary"}" id="btn-ca-ok">${esc(confirmLabel || "Confirm")}</button>
      `
    });
    root.querySelector("#btn-ca-cancel").onclick = closeModal;
    root.querySelector("#btn-ca-ok").onclick = async () => { closeModal(); await onConfirm(); };
  }

  // -------------------------------------------------------------------------
  // Main Render & Event Binding
  // -------------------------------------------------------------------------

  function render() {
    const root = document.getElementById("view-root");
    if (!App.status) return;
    if (App.view === "overview") root.innerHTML = renderOverview();
    else if (App.view === "flash") root.innerHTML = renderFlash();
    else if (App.view === "files") root.innerHTML = renderFiles();
    else if (App.view === "reports") root.innerHTML = renderReports();
    else if (App.view === "settings") root.innerHTML = renderSettings();
    else if (App.view === "logs") root.innerHTML = renderLogs();
    bindViewEvents(root);
  }

  function bindViewEvents(root) {
    root.querySelectorAll("[data-goto]").forEach(el => {
      el.onclick = () => navigate(el.getAttribute("data-goto"));
    });
    root.querySelectorAll("[data-open-report]").forEach(el => {
      el.onclick = () => {
        const id = el.getAttribute("data-open-report");
        App.view = "reports";
        App.reportTab = "summary";
        updateChrome();
        loadReportDetail(id);
      };
    });
    root.querySelectorAll("[data-import-to]").forEach(el => {
      el.onclick = () => openBrowseModal(el.getAttribute("data-import-to"));
    });
    root.querySelectorAll("[data-reboot]").forEach(el => {
      el.onclick = () => {
        const target = el.getAttribute("data-reboot");
        confirmAction({
          title: `Reboot to ${target}?`,
          message: `The module will flush disk buffers (<span class="mono">sync</span>) and request <span class="mono">reboot ${esc(target === "system" ? "" : target)}</span>.`,
          confirmLabel: `Reboot (${target})`,
          danger: target === "bootloader" || target === "fastboot",
          onConfirm: async () => {
            const res = await RFBridge.call("reboot", [target]);
            toast(res.ok ? (RFBridge.isPreview ? `Preview: reboot(${target}) simulated` : `Rebooting to ${target}…`) : res.error, res.ok ? "ok" : "err");
          }
        });
      };
    });

    // Overview actions
    const disarmBtn = root.querySelector("#btn-hero-disarm") || root.querySelector("#btn-exec-disarm");
    if (disarmBtn) disarmBtn.onclick = () => confirmAction({
      title: "Disarm Boot Guard?",
      message: "Mark the current flashed image as verified and disarm automatic rollback.",
      confirmLabel: "Mark Verified",
      onConfirm: async () => {
        const res = await RFBridge.call("disarm");
        toast(res.ok ? "Boot guard verified & disarmed" : res.error, res.ok ? "ok" : "err");
        await refreshAll(true);
      }
    });

    const rbBtn = root.querySelector("#btn-hero-rollback");
    if (rbBtn) rbBtn.onclick = () => confirmAction({
      title: "Restore Stock Backup Now?",
      message: `Immediately flash <span class="mono">stock/${esc(App.status.active.stock_file)}</span> back to <span class="mono">${esc(App.status.active.partition)}</span> via <span class="mono">dd</span> and record a rollback report.`,
      confirmLabel: "Restore Stock Backup",
      danger: true,
      onConfirm: async () => {
        toast("Restoring stock backup via fast dd…", "warn");
        const res = await RFBridge.call("rollback", ["--reason", "manual_rollback", "--no-reboot"], 120000);
        toast(res.ok ? `Stock restored in ${res.rollback_ms} ms!` : ("Rollback failed: " + res.error), res.ok ? "ok" : "err");
        await refreshAll(true);
      }
    });

    const runSelfTest = async () => {
      toast("Running non-destructive dd benchmark & sensor probe…", "info");
      try {
        const res = await RFBridge.call("selftest");
        if (res.ok) {
          App.selftest = res;
          toast(`Read speed: ${res.read_mbps} MB/s (${res.read_ms} ms)`, "ok");
          navigate("settings");
        }
      } catch (err) { toast("Self-test failed: " + err.message, "err"); }
    };
    const qst = root.querySelector("#btn-quick-selftest"); if (qst) qst.onclick = runSelfTest;
    const rst = root.querySelector("#btn-run-selftest"); if (rst) rst.onclick = runSelfTest;

    // Flash workspace selectors
    root.querySelectorAll("[data-pick-part]").forEach(el => {
      el.onclick = () => { App.selPart = el.getAttribute("data-pick-part"); App.execResult = null; runPreflight(); };
    });
    root.querySelectorAll("[data-pick-flash]").forEach(el => {
      el.onclick = () => { App.selFlash = el.getAttribute("data-pick-flash"); App.execResult = null; runPreflight(); };
    });
    root.querySelectorAll("[data-pick-stock]").forEach(el => {
      el.onclick = () => { App.selStock = el.getAttribute("data-pick-stock"); App.execResult = null; runPreflight(); };
    });
    const rpf = root.querySelector("#btn-rerun-preflight"); if (rpf) rpf.onclick = runPreflight;
    const ofm = root.querySelector("#btn-open-flash-modal"); if (ofm) ofm.onclick = openFlashConfirmModal;
    ["#btn-dump-selected", "#btn-open-dump", "#btn-empty-dump", "#btn-files-dump"].forEach(sel => {
      const b = root.querySelector(sel); if (b) b.onclick = () => openDumpModal(App.selPart);
    });

    // Files view
    root.querySelectorAll("[data-files-tab]").forEach(el => {
      el.onclick = () => { App.filesTab = el.getAttribute("data-files-tab"); render(); };
    });
    const fsearch = root.querySelector("#files-search");
    if (fsearch) fsearch.oninput = (e) => {
      App.filesQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const nf = document.getElementById("files-search");
      if (nf) { nf.focus(); nf.setSelectionRange(pos, pos); }
    };
    root.querySelectorAll("[data-copy-hash]").forEach(el => {
      el.onclick = () => copyText(el.getAttribute("data-copy-hash"), "SHA-256");
    });
    root.querySelectorAll("[data-inspect-dir]").forEach(el => {
      el.onclick = () => openInspectorModal(el.getAttribute("data-inspect-dir"), el.getAttribute("data-inspect-name"));
    });
    root.querySelectorAll("[data-use-file-dir]").forEach(el => {
      el.onclick = () => {
        const d = el.getAttribute("data-use-file-dir");
        const n = el.getAttribute("data-use-file-name");
        if (d === "flash") App.selFlash = n; else App.selStock = n;
        navigate("flash");
        runPreflight();
      };
    });
    root.querySelectorAll("[data-del-dir]").forEach(el => {
      el.onclick = () => {
        const d = el.getAttribute("data-del-dir");
        const n = el.getAttribute("data-del-name");
        confirmAction({
          title: `Delete ${d}/${n}?`,
          message: d === "stock" ? "You are deleting a <strong>stock backup</strong> image. This cannot be undone." : `Remove <span class="mono">${esc(d)}/${esc(n)}</span> from module storage.`,
          confirmLabel: "Delete File",
          danger: true,
          onConfirm: async () => {
            const args = [d, n];
            if (d === "stock") args.push("--force");
            const res = await RFBridge.call("delete-file", args);
            toast(res.ok ? `Deleted ${d}/${n}` : res.error, res.ok ? "ok" : "err");
            await refreshAll(true);
          }
        });
      };
    });

    // Reports view
    root.querySelectorAll("[data-rfilter]").forEach(el => {
      el.onclick = () => { App.reportFilter = el.getAttribute("data-rfilter"); render(); };
    });
    root.querySelectorAll("[data-rtab]").forEach(el => {
      el.onclick = () => { App.reportTab = el.getAttribute("data-rtab"); render(); };
    });
    const expBtn = root.querySelector("#btn-export-report");
    if (expBtn && App.reportDetail) expBtn.onclick = async () => {
      const res = await RFBridge.call("export-report", [App.reportDetail.summary.id]);
      toast(res.ok ? `Exported to ${res.path}` : res.error, res.ok ? "ok" : "err");
    };
    const cpyBtn = root.querySelector("#btn-copy-report");
    if (cpyBtn && App.reportDetail) cpyBtn.onclick = () => copyText(JSON.stringify(App.reportDetail.summary, null, 2), "Crash summary");
    const delRep = root.querySelector("#btn-delete-report");
    if (delRep && App.reportDetail) delRep.onclick = () => confirmAction({
      title: "Delete Crash Report?",
      message: `Remove bundle <span class="mono">${esc(App.reportDetail.summary.id)}</span> permanently?`,
      confirmLabel: "Delete Report",
      danger: true,
      onConfirm: async () => {
        const res = await RFBridge.call("delete-report", [App.reportDetail.summary.id]);
        if (res.ok) {
          App.reportDetail = null;
          App.selectedReportId = "";
          toast("Crash report deleted", "ok");
          await refreshAll(true);
        } else toast(res.error, "err");
      }
    });

    // Settings view
    root.querySelectorAll("[data-cfg]").forEach(el => {
      el.onchange = async () => {
        const k = el.getAttribute("data-cfg");
        const v = el.value;
        const res = await RFBridge.call("config-set", [k, v]);
        if (res.ok) { App.status.config = res.config; toast(`Saved ${k}`, "ok"); }
        else toast(res.error, "err");
      };
    });
    root.querySelectorAll("[data-cfg-bool]").forEach(el => {
      el.onchange = async () => {
        const k = el.getAttribute("data-cfg-bool");
        const v = el.checked ? "1" : "0";
        const res = await RFBridge.call("config-set", [k, v]);
        if (res.ok) { App.status.config = res.config; toast(`Saved ${k}`, "ok"); }
        else toast(res.error, "err");
      };
    });
    root.querySelectorAll("[data-cfg-range]").forEach(el => {
      const k = el.getAttribute("data-cfg-range");
      const lbl = root.querySelector("#lbl-" + k);
      el.oninput = () => { if (lbl) lbl.textContent = el.value + "s"; };
      el.onchange = async () => {
        const res = await RFBridge.call("config-set", [k, el.value]);
        if (res.ok) { App.status.config = res.config; toast(`Saved ${k}=${el.value}s`, "ok"); }
        else toast(res.error, "err");
      };
    });
    const cfb = root.querySelector("#btn-copy-fastboot");
    if (cfb) cfb.onclick = () => {
      const part = App.selPart || (App.status.active && App.status.active.partition) || "boot_a";
      const stock = App.selStock || (App.status.active && App.status.active.stock_file) || "stock_boot.img";
      copyText(`adb reboot bootloader\nfastboot flash ${part} /path/to/${stock}\nfastboot reboot`, "Fastboot commands");
    };

    // Logs view
    root.querySelectorAll("[data-lfilter]").forEach(el => {
      el.onclick = () => { App.logFilter = el.getAttribute("data-lfilter"); render(); };
    });
    const lsearch = root.querySelector("#log-search");
    if (lsearch) lsearch.oninput = (e) => {
      App.logQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const nl = document.getElementById("log-search");
      if (nl) { nl.focus(); nl.setSelectionRange(pos, pos); }
    };
  }

  // -------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------

  document.addEventListener("DOMContentLoaded", () => {
    hydrateIcons(document);

    if (RFBridge.isPreview) {
      document.getElementById("preview-banner").classList.remove("hidden");
    }

    document.querySelectorAll("[data-view]").forEach(btn => {
      btn.addEventListener("click", () => navigate(btn.getAttribute("data-view")));
    });

    document.getElementById("btn-refresh").addEventListener("click", () => refreshAll(false));

    refreshAll(true);
  });
})();
