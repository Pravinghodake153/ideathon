let lastMarkedTeamId = null;
let attendanceList = []; // holds loaded teams
let filteredList = [];

// store last displayed doc id
let lastDisplayedDocId = null;

/* ------------------------------
   Switch Attendance Mode
--------------------------------*/
function switchMode(mode) {
  document.getElementById("mode-id").classList.add("hidden");
  document.getElementById("mode-name").classList.add("hidden");

  document.getElementById(`mode-${mode}`).classList.remove("hidden");
  clearStatus();
}

/* ------------------------------
   Redirect to QR Scanner
--------------------------------*/
function goToQR() {
  // open scanner in a new window/tab; scanner is expected to redirect back with ?team=TEAMID
  window.location.href = "qr-scanner.html";
}

/* ------------------------------
   Load & Render Attendance List
--------------------------------*/
async function loadAttendanceList() {
  const tbody = document.getElementById("attendanceTableBody");
  if (tbody) tbody.innerHTML = `<tr><td colspan="6">Loading...</td></tr>`;
  try {
    const snap = await db.collection("teams").orderBy("teamId").get();
    attendanceList = [];
    snap.forEach(doc => {
      const data = doc.data();
      // ensure teamId present
      data.__docId = doc.id;
      data.teamId = data.teamId || doc.id;
      attendanceList.push(data);
    });
    filteredList = attendanceList.slice();
    renderAttendanceTable();
  } catch (err) {
    console.error("Failed to load attendance list", err);
    if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="color:#a00">Failed to load teams. Check console.</td></tr>`;
  }
}

function renderAttendanceTable() {
  const tbody = document.getElementById("attendanceTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  if (!filteredList || filteredList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">No teams found.</td></tr>`;
    return;
  }

  filteredList.forEach(t => {
    const tr = document.createElement("tr");
    const present = !!t.attendance;
    tr.innerHTML = `
      <td>${t.teamId}</td>
      <td>${t.teamName || ""}</td>
      <td>${t.leader && t.leader.name || ""}</td>
      <td>${t.leader && (t.leader.collegeName || t.leader.college) || ""}</td>
      <td>${present ? "Present" : "Absent"}</td>
      <td>
        <button onclick="markPresent('${t.teamId}')" ${present ? 'disabled' : ''}>Mark Present</button>
        <button onclick="undoPresent('${t.teamId}')" ${present ? '' : 'disabled'}>Undo</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/* ------------------------------
   Filtering
--------------------------------*/
function filterAttendanceList() {
  const q = (document.getElementById("attendanceSearch").value || "").toLowerCase().trim();
  if (!q) {
    filteredList = attendanceList.slice();
  } else {
    filteredList = attendanceList.filter(t => {
      return String(t.teamId).toLowerCase().includes(q) ||
             (t.teamName && t.teamName.toLowerCase().includes(q));
    });
  }
  renderAttendanceTable();
}

/* ------------------------------
   Load Team Details (by doc id or by teamId field)
--------------------------------*/
async function loadTeamDetailsById(teamIdOrDocId) {
  const card = document.getElementById("attendanceTeamCard");
  // try doc get first (doc id)
  try {
    let doc = await db.collection("teams").doc(teamIdOrDocId).get();
    if (!doc.exists) {
      // fallback: search by teamId field
      const snap = await db.collection("teams").where("teamId", "==", teamIdOrDocId).limit(1).get();
      if (snap.empty) {
        showStatus("Team not found", true);
        if (card) card.style.display = "none";
        return null;
      }
      doc = snap.docs[0];
    }
    const data = doc.data();
    showTeamDetails(data, doc.id);
    return { data, id: doc.id };
  } catch (err) {
    showStatus(err.message || "Failed to fetch team", true);
    if (card) card.style.display = "none";
    return null;
  }
}

async function loadTeamDetailsByName(teamName) {
  const card = document.getElementById("attendanceTeamCard");
  try {
    const snap = await db.collection("teams").where("teamName", "==", teamName).limit(1).get();
    if (snap.empty) {
      showStatus("Team not found", true);
      if (card) card.style.display = "none";
      return null;
    }
    const doc = snap.docs[0];
    const data = doc.data();
    showTeamDetails(data, doc.id);
    return { data, id: doc.id };
  } catch (err) {
    showStatus(err.message || "Failed to fetch team", true);
    if (card) card.style.display = "none";
    return null;
  }
}

/* ------------------------------
   Render Team Details in Panel
--------------------------------*/
function showTeamDetails(t, docId) {
  lastDisplayedDocId = docId;
  document.getElementById("td_teamId").textContent = t.teamId || docId || "—";
  document.getElementById("td_teamName").textContent = t.teamName || "—";
  document.getElementById("td_leaderName").textContent = (t.leader && t.leader.name) || "—";
  const leader = t.leader || {};
  const college = leader.collegeName || leader.college || (t.collegeName || "");
  const uni = leader.universityName || leader.university || (t.university || "");
  document.getElementById("td_college").textContent = college || "—";
  document.getElementById("td_university").textContent = uni || "—";
  document.getElementById("td_status").textContent = t.status || "—";
  document.getElementById("td_att").textContent = t.attendance ? "Present" : "Absent";

  // show panel
  const card = document.getElementById("attendanceTeamCard");
  if (card) card.style.display = "block";

  // wire buttons
  const markBtn = document.getElementById("teamMarkBtn");
  const undoBtn = document.getElementById("teamUndoBtn");
  if (markBtn) {
    markBtn.onclick = async () => {
      if (!lastDisplayedDocId) return showStatus("No team selected", true);
      await markPresent(lastDisplayedDocId);
      // refresh details
      const doc = await db.collection("teams").doc(lastDisplayedDocId).get();
      if (doc.exists) showTeamDetails(doc.data(), doc.id);
    };
  }
  if (undoBtn) {
    undoBtn.onclick = async () => {
      if (!lastDisplayedDocId) return showStatus("No team selected", true);
      await undoPresent(lastDisplayedDocId);
      const doc = await db.collection("teams").doc(lastDisplayedDocId).get();
      if (doc.exists) showTeamDetails(doc.data(), doc.id);
    };
  }

  // clear any messages
  clearStatus();
}

/* ------------------------------
   Mark by Team ID (now: show details)
--------------------------------*/
async function markByTeamId() {
  const teamId = document.getElementById("teamIdInput").value.trim();
  if (!teamId) return showStatus("Enter Team ID", true);
  await loadTeamDetailsById(teamId);
}

/* ------------------------------
   Mark by Team Name (now: show details)
--------------------------------*/
async function markByTeamName() {
  const teamName = document.getElementById("teamNameInput").value.trim();
  if (!teamName) return showStatus("Enter Team Name", true);
  await loadTeamDetailsByName(teamName);
}

/* ------------------------------
   Mark / Undo (table actions)
   (markPresent/undoPresent exist and expect document id)
--------------------------------*/
async function markPresent(teamDocId) {
  try {
    const ref = db.collection("teams").doc(teamDocId);
    await ref.update({ attendance: true, attendanceTime: new Date() });
    lastMarkedTeamId = teamDocId;
    showStatus(`Attendance marked for ${teamDocId}`);
    await loadAttendanceList();
  } catch (err) {
    showStatus(err.message || "Error marking attendance", true);
  }
}

async function undoPresent(teamDocId) {
  try {
    const ref = db.collection("teams").doc(teamDocId);
    await ref.update({ attendance: false });
    showStatus(`Attendance undone for ${teamDocId}`);
    if (lastMarkedTeamId === teamDocId) lastMarkedTeamId = null;
    await loadAttendanceList();
  } catch (err) {
    showStatus(err.message || "Error undoing attendance", true);
  }
}

/* ------------------------------
   Undo Attendance (legacy button)
--------------------------------*/
async function undoAttendance() {
  if (!lastMarkedTeamId)
    return showStatus("No attendance to undo", true);

  try {
    await db.collection("teams").doc(lastMarkedTeamId).update({
      attendance: false
    });

    showStatus("Attendance undone");
    lastMarkedTeamId = null;
    await loadAttendanceList();
  } catch (err) {
    showStatus(err.message || "Error undoing attendance", true);
  }
}

/* ------------------------------
   Auto-mark via QR param (?team=TEAMID)
--------------------------------*/
async function autoMarkFromQuery() {
  try {
    const params = new URLSearchParams(window.location.search);
    const team = params.get("team");
    if (!team) return;
    // Optional: ask for confirmation via simple confirm
    if (!confirm(`Mark attendance for Team ${team}?`)) return;
    await markPresent(team);
    // remove query param from URL so reloading won't repeat
    history.replaceState({}, document.title, window.location.pathname);
  } catch (e) {
    console.error("Auto mark failed", e);
  }
}

/* ------------------------------
   UI Helpers
--------------------------------*/
function showStatus(msg, error = false) {
  const el = document.getElementById("statusMsg");
  el.textContent = msg;
  el.style.color = error ? "#e53935" : "#2e7d32";
}

function clearStatus() {
  document.getElementById("statusMsg").textContent = "";
}

/* ------------------------------
   INIT
--------------------------------*/
(async function initAttendance() {
  try {
    // load list and check query param
    await loadAttendanceList();
    await autoMarkFromQuery();
  } catch (e) {
    console.error("Attendance init failed", e);
  }
})();
