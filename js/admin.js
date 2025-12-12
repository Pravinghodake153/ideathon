/* -------------------------------------------------
   NextXL Ideathon — Admin Dashboard Logic (admin.js)
   - Loads teams from Firestore
   - Renders table
   - Approve / Reject / Generate QR token
   - View full details (modal)
   - Safe email trigger placeholder (EmailJS)
-------------------------------------------------- */

let teamsCache = [];   // holds teams
const teamsTbody = document.getElementById ? document.getElementById("teamsTbody") : null;
const searchInput = document.getElementById ? document.getElementById("searchInput") : null;
const statusFilter = document.getElementById ? document.getElementById("statusFilter") : null;

if (searchInput) {
  searchInput.addEventListener("input", () => renderTable());
}
if (statusFilter) {
  statusFilter.addEventListener("change", () => renderTable());
}

// reload on start
reloadTeams();

// ---------- Load teams from Firestore ----------
async function reloadTeams() {
  try {
    // show loading (simple)
    if (teamsTbody) teamsTbody.innerHTML = `<tr><td colspan="7">Loading...</td></tr>`;

    const snapshot = await db.collection("teams").orderBy("timestamp", "desc").get();
    teamsCache = [];
    snapshot.forEach(doc => {
      let data = doc.data();
      teamsCache.push(data);
    });

    renderTable();
  } catch (err) {
    console.error("Error loading teams:", err);
    if (teamsTbody) teamsTbody.innerHTML = `<tr><td colspan="7">Error loading data: ${err.message}</td></tr>`;
  }
}

// ---------- Render table ----------
function renderTable() {
  if (!teamsTbody) return;
  const q = (searchInput?.value || "").toLowerCase();
  const status = (statusFilter?.value || "all");

  const filtered = teamsCache.filter(t => {
    if (status !== "all" && t.status !== status) return false;
    if (!q) return true;

    // search fields: teamId, teamName, leader name, member names, idea title
    if ((t.teamId || "").toLowerCase().includes(q)) return true;
    if ((t.teamName || "").toLowerCase().includes(q)) return true;
    if ((t.leader?.name || "").toLowerCase().includes(q)) return true;
    if ((t.ideaTitle || "").toLowerCase().includes(q)) return true;
    // members
    if (Array.isArray(t.members)) {
      for (let m of t.members) {
        if ((m.name || "").toLowerCase().includes(q)) return true;
      }
    }
    return false;
  });

  if (filtered.length === 0) {
    teamsTbody.innerHTML = `<tr><td colspan="7">No teams found.</td></tr>`;
    return;
  }

  const rows = filtered.map(t => {
    const statusHtml = t.status === "pending"
      ? `<span class="status-pending">Pending</span>`
      : t.status === "selected"
        ? `<span class="status-selected">Selected</span>`
        : `<span class="status-rejected">Rejected</span>`;

    return `<tr>
      <td>${escapeHtml(t.teamId)}</td>
      <td>${escapeHtml(t.teamName)}</td>
      <td>${escapeHtml(t.leader?.name || "")}</td>
      <td>${escapeHtml(t.leader?.phone || "")}</td>
      <td>${escapeHtml(t.ideaTitle || "")}</td>
      <td>${statusHtml}</td>
      <td>
        <div class="right-actions">
          <button class="btn btn-ghost" onclick="viewDetails('${t.teamId}')">View</button>
          ${t.status === 'pending' ? `<button class="btn btn-primary" onclick="approveTeam('${t.teamId}')">Approve</button>` : ''}
          ${t.status === 'selected' ? `<button class="btn btn-ghost" onclick="rejectTeam('${t.teamId}')">Reject</button>` : ''}
          <button class="btn btn-ghost" onclick="generateQR('${t.teamId}')">Generate QR</button>
        </div>
      </td>
    </tr>`;
  }).join("");

  teamsTbody.innerHTML = rows;
}

// ---------- View Details (modal) ----------
async function viewDetails(teamId) {
  const modal = document.getElementById("detailsModal");
  const content = document.getElementById("modalContent");
  modal.style.display = "flex";
  content.innerHTML = "<div>Loading...</div>";

  try {
    const doc = await db.collection("teams").doc(teamId).get();
    if (!doc.exists) {
      content.innerHTML = "<div>Team not found.</div>";
      return;
    }
    const t = doc.data();

    // Build HTML
    let html = `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <h4 style="margin:0">${escapeHtml(t.teamName)}</h4>
          <div style="color:#475569">Team ID: ${escapeHtml(t.teamId)}</div>
        </div>
        <div style="text-align:right">
          <div>Status: ${t.status === 'pending' ? '<span class="status-pending">Pending</span>' : t.status === 'selected' ? '<span class="status-selected">Selected</span>' : '<span class="status-rejected">Rejected</span>'}</div>
          <div style="margin-top:8px">Female members: ${t.femaleCount || 0}</div>
        </div>
      </div>

      <hr style="margin:12px 0">

      <div class="grid">
        <div class="row">
          <strong>Leader</strong><br>
          ${escapeHtml(t.leader.name)}<br>
          ${escapeHtml(t.leader.email)}<br>
          ${escapeHtml(t.leader.phone)}<br>
          Dept: ${escapeHtml(t.leader.department)} | Year: ${escapeHtml(t.leader.year)}<br>
          LinkedIn: <a href="${escapeHtml(t.leader.linkedin)}" target="_blank">Profile</a><br>
          GitHub: ${t.leader.github ? `<a href="${escapeHtml(t.leader.github)}" target="_blank">Repo</a>` : '—'}
        </div>

        <div class="row">
          <strong>Idea</strong><br>
          <div style="font-weight:600">${escapeHtml(t.ideaTitle)}</div>
          <div style="margin-top:8px">${escapeHtml(t.ideaDesc)}</div>
        </div>

        <div class="row" style="grid-column:1 / -1;">
          <strong>Members</strong><br>
          ${Array.isArray(t.members) ? t.members.map((m, idx) => `
            <div style="padding:6px 0;border-top:1px dashed #e6eefc">
              <div><strong>Member ${idx+1}:</strong> ${escapeHtml(m.name)} (${escapeHtml(m.gender)})</div>
              <div>${escapeHtml(m.email)} | ${escapeHtml(m.phone)}</div>
              <div>Dept: ${escapeHtml(m.department)} | Year: ${escapeHtml(m.year)}</div>
              <div>LinkedIn: <a href="${escapeHtml(m.linkedin)}" target="_blank">Profile</a> | GitHub: ${m.github ? `<a href="${escapeHtml(m.github)}" target="_blank">Repo</a>` : '—'}</div>
            </div>
          `).join('') : 'No members'}
        </div>

        <div class="row">Registration Time:<br>${t.timestamp ? new Date(t.timestamp.seconds ? t.timestamp.seconds*1000 : t.timestamp).toLocaleString() : '—'}</div>
        <div class="row">Attendance: ${t.attendance ? 'Present' : 'Absent'} <br> Checked-in: ${t.checkedIn ? 'Yes' : 'No'}</div>
      </div>

      <div style="margin-top:12px; text-align:right">
        ${t.status === 'pending' ? `<button class="btn btn-primary" onclick="approveTeam('${t.teamId}')">Approve</button>` : ''}
        ${t.status === 'selected' ? `<button class="btn btn-ghost" onclick="rejectTeam('${t.teamId}')">Reject</button>` : ''}
        <button class="btn btn-ghost" onclick="generateQR('${t.teamId}')">Generate QR</button>
      </div>
    `;

    content.innerHTML = html;

  } catch (err) {
    console.error(err);
    content.innerHTML = `<div>Error: ${escapeHtml(err.message)}</div>`;
  }
}

function closeModal() {
  const modal = document.getElementById("detailsModal");
  modal.style.display = "none";
}

// ---------- Approve team ----------
async function approveTeam(teamId) {
  if (!confirm("Approve this team?")) return;
  try {
    await db.collection("teams").doc(teamId).update({ status: "selected" });

    // Optionally generate QR token (store it)
    await db.collection("teams").doc(teamId).update({ qrCode: teamId });

    // Update local cache quickly
    const t = teamsCache.find(x => x.teamId === teamId);
    if (t) t.status = "selected";

    renderTable();

    // If EmailJS is configured, attempt to send approval email (safe)
    try {
      await sendApprovalEmailIfConfigured(teamId);
    } catch (e) {
      console.warn("Email send failed (safe):", e);
    }

    alert("Team approved.");
  } catch (err) {
    alert("Error approving team: " + err.message);
  }
}

// ---------- Reject team ----------
async function rejectTeam(teamId) {
  if (!confirm("Reject this team?")) return;
  try {
    await db.collection("teams").doc(teamId).update({ status: "rejected" });

    const t = teamsCache.find(x => x.teamId === teamId);
    if (t) t.status = "rejected";
    renderTable();

    // Optionally send rejection email (not implemented by default)
    alert("Team rejected.");
  } catch (err) {
    alert("Error rejecting team: " + err.message);
  }
}

// ---------- Generate QR (store qrCode field) ----------
async function generateQR(teamId) {
  try {
    // store qrCode (simple: store teamId as qr)
    await db.collection("teams").doc(teamId).update({ qrCode: teamId });

    // show ticket page in new tab (admin-only)
    const url = `qr-ticket.html?team=${encodeURIComponent(teamId)}`;
    window.open(url, "_blank");

  } catch (err) {
    alert("Error generating QR: " + err.message);
  }
}

// ---------- Safe email placeholder (EmailJS or Email config) ----------
async function sendApprovalEmailIfConfigured(teamId) {
  // Attempt to read email settings from Firestore settings/main or localStorage
  try {
    let settingsDoc = await db.collection("settings").doc("main").get();
    let settings = settingsDoc.exists ? settingsDoc.data() : null;

    // If EmailJS keys exist in settings or localStorage, attempt sending
    const serviceId = (settings && settings.emailjs_service) || getSetting("emailjs_service");
    const templateId = (settings && settings.emailjs_template_approval) || getSetting("emailjs_template_approval");
    const userId = (settings && settings.emailjs_user) || getSetting("emailjs_user");

    if (!serviceId || !templateId || !userId) {
      // Not configured — skip silently
      return;
    }

    // Load team data
    const doc = await db.collection("teams").doc(teamId).get();
    if (!doc.exists) return;
    const team = doc.data();

    // Use EmailJS if available (emailjs-com needs to be added to page if you actually want this)
    if (window.emailjs && typeof window.emailjs.send === "function") {
      const templateParams = {
        team_name: team.teamName,
        team_id: team.teamId,
        leader_name: team.leader.name,
        leader_email: team.leader.email,
        event_name: settings?.eventName || "NextXL Ideathon",
        ticket_url: `qr-ticket.html?team=${encodeURIComponent(team.teamId)}`
      };

      await window.emailjs.send(serviceId, templateId, templateParams, userId);
    } else {
      // EmailJS not available — skip
      console.log("EmailJS not configured or loaded. Skipping email.");
    }
  } catch (err) {
    // Don't break dashboard if email fails
    console.warn("Email send attempt failed:", err);
  }
}

// ---------- Utility: escape HTML ----------
function escapeHtml(text) {
  if (text === undefined || text === null) return "";
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ---------- Logout helper ----------
function logoutAdmin() {
  localStorage.removeItem("admin_logged_in");
  window.location.href = "admin-login.html";
}
