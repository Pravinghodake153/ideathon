/* ===================================================
   QR TICKET LOGIC – PUBLIC VIEW
=================================================== */

// Immediately-available diagnostics and helpers
function logError(msg, err) {
  console.error(msg, err);
  // Only alert for user-visible problems that block functionality
  // For non-fatal problems, prefer console output
}

function ensureDeps() {
  // Check firebase / db
  if (typeof window.firebase === "undefined" || typeof db === "undefined") {
    alert("Firebase is not initialized on this page. Check Firebase initialization (firebase.initializeApp) and that `db` is exported.");
    throw new Error("Firebase/db not initialized");
  }
  // Check firebase apps
  try {
    const apps = firebase.apps || [];
    console.info("Firebase apps count:", apps.length);
  } catch (e) {
    console.warn("Unable to read firebase.apps", e);
  }
  // Check QR lib
  if (typeof QRCode === "undefined") {
    alert("QRCode library is missing. Include the QRCode script.");
    throw new Error("QRCode missing");
  }
  // Check html2canvas
  if (typeof html2canvas === "undefined") {
    console.warn("html2canvas not found. Download/ticket will not work until included.");
  }
}

// Attempt a safe write to detect permission issues (optional, non-destructive)
async function detectWritePermissions() {
  try {
    const testRef = db.collection("__diagnostics__").doc("_test_write");
    await testRef.set({ ts: Date.now() }, { merge: true });
    // Best-effort cleanup
    try { await testRef.delete(); } catch (e) { /* ignore cleanup errors */ }
    return { ok: true };
  } catch (err) {
    // Normalize common Firestore error shapes
    const code = err && (err.code || err.status || "");
    if (code === "permission-denied" || /permission/i.test(String(code)) || /PERMISSION_DENIED/.test(String(err))) {
      console.error("Firestore write blocked by security rules or insufficient auth:", err);
      console.info("Possible fixes: ensure the client is authenticated or update Firestore security rules to allow writes for your use-case.");
      return { ok: false, reason: "permission-denied", error: err };
    }
    console.error("Firestore write test failed (non-permission):", err);
    return { ok: false, reason: "other", error: err };
  }
}

const params = new URLSearchParams(window.location.search);
const teamId = params.get("team");

if (!teamId) {
  alert("Invalid ticket link");
  throw new Error("Team ID missing");
}

// Replace direct getElementById with a guarded reference
const ticketBg = document.getElementById("ticketBg") || null;

/* small helper to format date/time with "at" between them */
function formatDateTime(date, time) {
  if (date && time) return `${date} at ${time}`;
  return (date || time || "").trim();
}

/* --------------------------------
   LOAD EVENT SETTINGS
-------------------------------- */
async function loadSettings() {
  try {
    const doc = await db.collection("settings").doc("main").get();
    if (!doc.exists) return;

    const s = doc.data();

    if (s.eventName) document.getElementById("eventName").textContent = s.eventName;
    if (s.eventPlace) document.getElementById("eventPlace").textContent = s.eventPlace;

    if (s.eventDate || s.eventTime) {
      document.getElementById("eventDateTime").textContent = formatDateTime(s.eventDate, s.eventTime);
    }

    // Ticket background: stack a colorful gradient with optional image (guarded)
    if (ticketBg && ticketBg.style) {
      const grad = "linear-gradient(135deg, rgba(11,92,255,0.12), rgba(111,80,255,0.08))";
      if (s.ticketBgUrl) {
        ticketBg.style.backgroundImage = `${grad}, url(${s.ticketBgUrl})`;
        ticketBg.style.backgroundBlendMode = "overlay, normal";
      } else {
        ticketBg.style.backgroundImage = "linear-gradient(135deg,#e8f1ff,#fff7fb)";
      }
    }

  } catch (err) {
    logError("Failed to load settings from Firestore", err);
    if (err && err.code === "permission-denied") {
      alert("Cannot read settings: Firestore permission denied. Check security rules or authentication.");
    }
  }
}

// Ensure we have a settings reference for realtime + fallback fetch
const SETTINGS_REF = () => (db && db.collection ? db.collection("settings").doc("main") : null);

// Apply ticket theme helper (idempotent)
function applyThemeToTicket(theme) {
  document.body.classList.remove("theme-dark", "theme-mirai");
  const t = theme || localStorage.getItem("ticketTheme") || localStorage.getItem("dashboardTheme") || localStorage.getItem("theme");
  if (!t || t === "bright") return;
  if (t === "dark") document.body.classList.add("theme-dark");
  if (t === "mirai") document.body.classList.add("theme-mirai");
}

// Ensure handleSettingsSnapshot exists (keeps existing logic if present)
async function handleSettingsSnapshot(s) {
  try {
    if (!s.exists) return;
    const sdata = s.data();

    if (sdata.eventName && document.getElementById("eventName")) document.getElementById("eventName").textContent = sdata.eventName;
    if (sdata.eventPlace && document.getElementById("eventPlace")) document.getElementById("eventPlace").textContent = sdata.eventPlace;
    if ((sdata.eventDate || sdata.eventTime) && document.getElementById("eventDateTime")) {
      document.getElementById("eventDateTime").textContent = formatDateTime(sdata.eventDate, sdata.eventTime);
    }

    // Ticket background: use default gradient
    if (ticketBg && ticketBg.style) {
      ticketBg.style.backgroundImage = "linear-gradient(135deg,#e8f1ff,#fff7fb)";
    }

    // Watermark image (small centered logo)
    const wmEl = document.getElementById("ticketWatermark");
    if (wmEl) {
      if (sdata.watermarkUrl) {
        wmEl.src = sdata.watermarkUrl;
      } else {
        wmEl.src = wmEl.getAttribute("data-default") || wmEl.src;
      }
    }

    // Theme: apply ticket-specific theme if present, else fallback to dashboard theme
    applyThemeToTicket(sdata.ticketTheme || sdata.dashboardTheme || sdata.theme);

  } catch (e) {
    console.warn("Failed to apply settings snapshot", e);
  }
}

// small safe-escape for insertion (if not already present)
function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/[&<>"']/g, function(m) {
    return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[m];
  });
}

// render compact members list (excluding leader) into a single line
function renderMembersText(t) {
  try {
    const el = document.getElementById("membersText");
    if (!el) return;
    const members = Array.isArray(t.members) ? t.members.map(m => (m && m.name) ? escapeHtml(m.name) : "").filter(Boolean) : [];
    if (members.length === 0) {
      el.textContent = "—";
      return;
    }
    // join with comma and small spacing; if too long it will wrap naturally
    el.innerHTML = members.join(", ");
  } catch (e) {
    console.warn("Failed to render members text", e);
  }
}

/* --------------------------------
   LOAD TEAM
-------------------------------- */
async function loadTeam() {
  try {
    const doc = await db.collection("teams").doc(teamId).get();
    if (!doc.exists) {
      alert("Team not found");
      return;
    }

    const t = doc.data() || {};

    // update basic fields with guards
    const el = id => document.getElementById(id);
    if (el("teamName")) el("teamName").textContent = t.teamName || "—";
    if (el("teamId")) el("teamId").textContent = t.teamId || t.id || teamId;
    if (el("leaderName")) el("leaderName").textContent = (t.leader && t.leader.name) || "—";
    if (el("collegeName")) el("collegeName").textContent = (t.leader && (t.leader.collegeName || t.leader.college)) || "—";
    if (el("universityName")) el("universityName").textContent = (t.leader && (t.leader.universityName || t.leader.university)) || "—";

    // show compact members list (excluding leader)
    renderMembersText(t);
    updateStatusBadge(t.status);

    // set page title for nicer UX
    if (t.teamName) document.title = `${t.teamName} — Ticket`;

    // generate QR (use teamId if available, else doc id)
    generateQR(t.teamId || t.id || teamId);
  } catch (err) {
    logError("Failed to load team from Firestore", err);
    if (err && err.code === "permission-denied") {
      alert("Cannot read team data: Firestore permission denied. Check security rules or authentication.");
    }
  }
}

/* --------------------------------
   QR CODE (TEAM ID ONLY)
-------------------------------- */
function generateQR(data) {
  try {
    const container = document.getElementById("qrCode");
    if (!container) {
      console.warn("QR container not found; skipping QR generation.");
      return;
    }
    // clear previous QR (some QR libs append a <canvas> or <img>)
    container.innerHTML = "";
    new QRCode(container, {
      text: String(data),
      width: 180,
      height: 180,
      colorDark: "#0b1220",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  } catch (err) {
    logError("Failed to generate QR code", err);
    alert("QR generation failed. Check console for details.");
  }
}

/* --------------------------------
   DOWNLOAD TICKET
-------------------------------- */
async function downloadTicket() {
  try {
    const card = document.getElementById("ticketCard");
    if (typeof html2canvas === "undefined") {
      alert("html2canvas is not loaded. Include html2canvas to enable ticket download.");
      return;
    }
    const canvas = await html2canvas(card, { scale: 2 });
    const link = document.createElement("a");
    link.download = `${teamId}-ticket.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  } catch (err) {
    logError("Failed to download ticket", err);
    alert("Could not generate ticket image. Check console for details.");
  }
}

function updateStatusBadge(status) {
  const badge = document.getElementById("statusBadge");
  if (!badge) return;
  const s = (status || "").toLowerCase();
  badge.className = "status-badge";
  if (s === "accepted") badge.classList.add("status-accepted");
  else if (s === "rejected") badge.classList.add("status-rejected");
  else badge.classList.add("status-pending");
  badge.textContent = (status || "PENDING").toUpperCase();
}

/* --------------------------------
   INIT
-------------------------------- */
(async function init() {
  try {
    ensureDeps();

    // Extra diagnostics: show auth state and config hints
    if (firebase && firebase.auth) {
      firebase.auth().onAuthStateChanged(user => {
        if (user) {
          console.info("Signed-in user:", { uid: user.uid, email: user.email, displayName: user.displayName });
        } else {
          console.info("No user signed in (public view). If writes require auth, registration/admin edits will fail.");
        }
      });
    } else {
      console.warn("firebase.auth() not available - authentication info won't be shown.");
    }

    // Optional: detect write permissions and inform admin if writes will fail
    const writeCheck = await detectWritePermissions();
    if (!writeCheck.ok) {
      console.warn("Write permission detection failed:", writeCheck.reason);
      if (writeCheck.reason === "permission-denied") {
        console.info("Root-cause hint: Firestore security rules may require authentication or restrict writes. Check Firebase console > Firestore > Rules and make sure client is authenticated or rules allow the intended writes.");
      } else {
        console.info("Root-cause hint: verify Firestore initialization, network connectivity, and console errors for more details.");
      }
    } else {
      console.info("Write permission detection OK — client can write to Firestore collections.");
    }

    // Listen for settings changes in real-time (theme, watermark, event info) if possible,
    // and also fetch once immediately as a reliable fallback.
    const sRef = SETTINGS_REF();
    if (sRef && sRef.onSnapshot) {
      sRef.onSnapshot(handleSettingsSnapshot, err => {
        console.warn("Settings snapshot error", err);
      });
      // immediate fetch to ensure theme applied even if snapshot delays
      try {
        const single = await sRef.get();
        await handleSettingsSnapshot(single);
      } catch (e) {
        console.warn("Settings fetch fallback failed", e);
      }
    } else {
      // fallback: attempt existing loadSettings() (if defined)
      try { await loadSettings(); } catch (e) { /* ignore */ }
    }

    await loadTeam();
  } catch (err) {
    logError("Initialization failed", err);
    // If ensureDeps threw, it already alerted.
  }
})();
