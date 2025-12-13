/* ===================================================
   ADMIN DASHBOARD LOGIC – NextXL Ideathon
=================================================== */

requireAdmin();

// Tolerant element lookups (support different IDs that may exist in HTML)
let tableBody = document.getElementById("teamTableBody")
             || document.getElementById("teamsBody")
             || (function() {
                  const tb = document.querySelector("#teamsTable tbody");
                  if (tb) return tb;
                  // create a tbody fallback so code can render into it
                  const table = document.getElementById("teamsTable");
                  if (table) {
                    const newTb = document.createElement("tbody");
                    table.appendChild(newTb);
                    return newTb;
                  }
                  return null;
                })();

const statusFilter = document.getElementById("statusFilter");

// find export button by modern id or legacy onclick attribute (graceful)
const exportBtn = document.getElementById("exportPdfBtn") || document.querySelector('button[onclick="exportPDF()"]');

let allTeams = [];
let filteredTeams = [];

/* -----------------------------------
   LOAD TEAMS
----------------------------------- */
async function loadTeams() {
  try {
    const snap = await db.collection("teams").orderBy("createdAt", "desc").get();
    allTeams = [];
    snap.forEach(doc => { allTeams.push(doc.data()); });
    applyFilter();
  } catch (e) {
    console.error("Failed to load teams", e);
    if (tableBody) {
      tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#a00;">Failed to load teams. Check console.</td></tr>`;
    }
  }
}

/* -----------------------------------
   FILTER
----------------------------------- */
function applyFilter() {
  const val = statusFilter ? statusFilter.value : "all";

  filteredTeams = allTeams.filter(t => {
    if (val === "all") return true;
    return t.status === val;
  });

  renderTable();
}

if (statusFilter) statusFilter.addEventListener("change", applyFilter);

/* -----------------------------------
   RENDER TABLE
----------------------------------- */
function renderTable() {
  if (!tableBody) {
    console.warn("Table body element not found; cannot render teams.");
    return;
  }

  tableBody.innerHTML = "";

  if (filteredTeams.length === 0) {
    tableBody.innerHTML = `
      <tr><td colspan="7" style="text-align:center;">No teams found.</td></tr>
    `;
    return;
  }

  filteredTeams.forEach(t => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${t.teamId}</td>
      <td>${t.teamName}</td>
      <td>${t.leader && (t.leader.collegeName || t.leader.college) || ""}</td>
      <td>${t.leader && (t.leader.universityName || t.leader.university) || ""}</td>
      <td>${t.status}</td>
      <td>${t.attendance ? "Present" : "Absent"}</td>
      <td>
        <button onclick="viewTeam('${t.teamId}')">View</button>
        <button onclick="updateStatus('${t.teamId}','accepted')">Accept</button>
        <button onclick="updateStatus('${t.teamId}','rejected')">Reject</button>
        <button onclick="deleteTeam('${t.teamId}')" class="danger">Delete</button>
      </td>
    `;

    tableBody.appendChild(tr);
  });
}

/* -----------------------------------
   ACTIONS
----------------------------------- */
function viewTeam(teamId) {
  window.open(`team-details.html?id=${teamId}`, "_blank");
}

async function updateStatus(teamId, status) {
  await db.collection("teams").doc(teamId).update({ status });
  loadTeams();
}

async function deleteTeam(teamId) {
  if (!confirm("Delete this team permanently?")) return;
  await db.collection("teams").doc(teamId).delete();
  loadTeams();
}

/* -----------------------------------
   EXPORT PDF (FILTERED)
----------------------------------- */
if (exportBtn) {
  exportBtn.addEventListener("click", exportPdf);
} else {
  console.warn("Export button not found; PDF export disabled.");
}

function exportPdf() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.text("NextXL Ideathon – Team Report", 14, 14);

  const rows = filteredTeams.map(t => ([
    t.teamId,
    t.teamName,
    (t.leader && (t.leader.name || "")) ,
    t.leader && (t.leader.collegeName || t.leader.college || ""),
    t.leader && (t.leader.universityName || t.leader.university || ""),
    (t.members ? (t.members.length + 1) : 1),
    t.status
  ]));

  doc.autoTable({
    head: [[
      "Team ID",
      "Team Name",
      "Leader",
      "College",
      "University",
      "Members",
      "Status"
    ]],
    body: rows,
    startY: 20
  });

  const statusLabel = (statusFilter ? statusFilter.value : "all").toUpperCase();
  doc.save(`NextXL-${statusLabel}-Teams.pdf`);
}

/* -----------------------------------
   THEME TOGGLE
----------------------------------- */
(function initThemeToggle() {
  const dashSel = document.getElementById("dashboardThemeSelect");
  const ticketSel = document.getElementById("ticketThemeSelect");
  const SETTINGS_REF = db.collection("settings").doc("main");
  if (!dashSel && !ticketSel) return;

  // apply current theme from localStorage first
  const curDash = localStorage.getItem("dashboardTheme") || "bright";
  const curTicket = localStorage.getItem("ticketTheme") || "bright";

  if (dashSel) dashSel.value = curDash;
  if (ticketSel) ticketSel.value = curTicket;

  // try to read persisted settings and override
  SETTINGS_REF.get().then(snap => {
    if (!snap.exists) return;
    const s = snap.data();
    if (s.dashboardTheme && dashSel) {
      dashSel.value = s.dashboardTheme;
      document.body.classList.remove("theme-dark", "theme-mirai");
      if (s.dashboardTheme === "dark") document.body.classList.add("theme-dark");
      if (s.dashboardTheme === "mirai") document.body.classList.add("theme-mirai");
    }
    if (s.ticketTheme && ticketSel) {
      ticketSel.value = s.ticketTheme;
    }
  }).catch(e => console.warn("Failed to read theme settings", e));

  // handlers
  if (dashSel) {
    dashSel.addEventListener("change", async () => {
      const v = dashSel.value || "bright";
      localStorage.setItem("dashboardTheme", v);
      document.body.classList.remove("theme-dark", "theme-mirai");
      if (v === "dark") document.body.classList.add("theme-dark");
      if (v === "mirai") document.body.classList.add("theme-mirai");
      try {
        await SETTINGS_REF.set({ dashboardTheme: v }, { merge: true });
      } catch (e) {
        console.warn("Could not save dashboardTheme to Firestore", e);
      }
    });
  }

  if (ticketSel) {
    ticketSel.addEventListener("change", async () => {
      const v = ticketSel.value || "bright";
      localStorage.setItem("ticketTheme", v);
      try {
        await SETTINGS_REF.set({ ticketTheme: v }, { merge: true });
      } catch (e) {
        console.warn("Could not save ticketTheme to Firestore", e);
      }
    });
  }
})();

/* -----------------------------------
   INIT
----------------------------------- */
loadTeams();
