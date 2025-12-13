/* =========================================================
   NextXL Ideathon – Utility Functions
   Used across Registration, Admin, Attendance, Ticket
   ========================================================= */

// -------------------------------
// TEAM ID GENERATION (25XXXX)
// -------------------------------
function generateTeamId() {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return "25" + rand;
}

// -------------------------------
// EMAIL VALIDATION
// -------------------------------
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// -------------------------------
// PHONE VALIDATION (INDIA)
// -------------------------------
function isValidPhone(phone) {
  return /^[6-9]\d{9}$/.test(phone);
}

// -------------------------------
// URL VALIDATION (Video / Drive / YouTube)
// -------------------------------
function isValidUrl(url) {
  if (!url) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// -------------------------------
// MEMBER COUNT (3–5 MEMBERS ONLY)
// -------------------------------
function isValidTeamSize(members) {
  return members.length >= 3 && members.length <= 5;
}

// -------------------------------
// LEADER OBJECT BUILDER
// -------------------------------
function buildLeaderObject(form) {
  return {
    name: form.leaderName,
    email: form.leaderEmail,
    phone: form.leaderPhone,
    college: form.collegeName,
    university: form.universityName,
    department: form.department,
    year: form.year,
    gender: form.gender,
    idProofUrl: form.idProofUrl || "",
  };
}

// -------------------------------
// IDEA OBJECT BUILDER
// -------------------------------
function buildIdeaObject(form) {
  return {
    title: form.ideaTitle,
    description: form.ideaDesc,
    videoLink: form.videoLink,
  };
}

// -------------------------------
// TEAM PAYLOAD BUILDER
// -------------------------------
function buildTeamPayload({ teamId, teamName, leader, members, idea }) {
  return {
    teamId,
    teamName,
    leader,
    members,
    idea,
    status: "pending",        // pending | accepted | rejected
    attendance: false,
    checkedIn: false,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
  };
}

// -------------------------------
// FIRESTORE SAVE
// -------------------------------
async function saveTeamToFirestore(teamData) {
  if (!window.db) throw new Error("Firestore not initialized");
  await db.collection("teams").doc(teamData.teamId).set(teamData);
}

// -------------------------------
// GET TEAM BY ID
// -------------------------------
async function getTeamById(teamId) {
  const doc = await db.collection("teams").doc(teamId).get();
  return doc.exists ? doc.data() : null;
}

// -------------------------------
// ADMIN AUTH HELPERS
// -------------------------------
function isAdminLoggedIn() {
  return localStorage.getItem("admin_logged_in") === "true";
}

function requireAdmin() {
  if (!isAdminLoggedIn()) {
    window.location.href = "admin-login.html";
  }
}

function logoutAdmin() {
  localStorage.removeItem("admin_logged_in");
  window.location.href = "admin-login.html";
}

// -------------------------------
// LOAD EVENT SETTINGS (LOGO, NAME)
// -------------------------------
async function loadEventSettings() {
  try {
    const snap = await db.collection("settings").doc("event").get();
    if (!snap.exists) return null;
    return snap.data();
  } catch (e) {
    console.warn("Failed to load event settings", e);
    return null;
  }
}

// Apply dashboard theme classes to <body>
function applyDashboardTheme(theme) {
  const t = theme || localStorage.getItem("dashboardTheme") || localStorage.getItem("theme");
  document.body.classList.remove("theme-dark", "theme-mirai");
  if (!t || t === "bright") return;
  if (t === "dark") document.body.classList.add("theme-dark");
  if (t === "mirai") document.body.classList.add("theme-mirai");
}

// Apply stored dashboard theme immediately (for admin pages that include utils.js)
// Try to apply on DOMContentLoaded so body exists and CSS rules match
function tryApplyDashboardThemeAtDOMReady() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      try { applyDashboardTheme(); } catch (e) { /* ignore */ }
    });
  } else {
    try { applyDashboardTheme(); } catch (e) { /* ignore */ }
  }
}
tryApplyDashboardThemeAtDOMReady();

// Load public settings (site title, subtitle) and apply to page elements if present
async function loadAndApplyPublicSettings() {
  if (typeof db === "undefined") return;
  try {
    const snap = await db.collection("settings").doc("main").get();
    if (!snap.exists) return;
    const s = snap.data() || {};
    const titleEl = document.getElementById("siteTitle");
    const subtitleEl = document.getElementById("siteSubtitle");
    if (titleEl) titleEl.textContent = s.siteTitle || s.eventName || titleEl.textContent;
    if (subtitleEl) subtitleEl.textContent = s.eventPlace || subtitleEl.textContent;
    // if dashboardTheme saved in settings, persist and apply it
    if (s.dashboardTheme) {
      localStorage.setItem("dashboardTheme", s.dashboardTheme);
      applyDashboardTheme(s.dashboardTheme);
    }
    // also keep ticketTheme in localStorage for qr-ticket fallback
    if (s.ticketTheme) {
      localStorage.setItem("ticketTheme", s.ticketTheme);
    }
  } catch (e) {
    console.warn("Failed to load public settings", e);
  }
}

// attempt to load public settings (non-blocking)
loadAndApplyPublicSettings();
