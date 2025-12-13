/* ===================================================
   TEAM DETAILS LOGIC – Admin View
=================================================== */

requireAdmin();

/* -------------------------------
   THEME APPLY
-------------------------------- */
(function applyTheme() {
  const t = localStorage.getItem("theme") || "bright";
  document.body.classList.remove("theme-dark", "theme-mirai");
  if (t === "dark") document.body.classList.add("theme-dark");
  if (t === "mirai") document.body.classList.add("theme-mirai");
})();

/* -------------------------------
   GET TEAM ID
-------------------------------- */
const params = new URLSearchParams(window.location.search);
const teamId = params.get("id");

if (!teamId) {
  alert("Invalid team ID");
  location.href = "admin-dashboard.html";
}

const teamRef = db.collection("teams").doc(teamId);

/* -------------------------------
   LOAD DATA
-------------------------------- */
async function loadTeam() {
  try {
    const doc = await teamRef.get();
    if (!doc.exists) {
      alert("Team not found");
      return;
    }

    const t = doc.data();

    // Helper: pick first available key from a list
    const pick = (obj, keys) => {
      if (!obj) return "";
      for (const k of keys) {
        if (typeof obj[k] !== "undefined" && obj[k] !== null && obj[k] !== "") return obj[k];
      }
      return "";
    };

    // Helper: try multiple sources in order (leader object first, then root document)
    const pickFrom = (sources, keys) => {
      for (const src of sources) {
        const v = pick(src, keys);
        if (v) return v;
      }
      return "";
    };
    
    // Basic
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value || "—";
    };
    
    setText("teamId", pick(t, ["teamId", "__docId", "id"]));
    setText("teamName", pick(t, ["teamName", "name"]));
    setText("status", pick(t, ["status"]));
    setText("attendance", t.attendance ? "Present" : "Absent");

    // Leader (use multiple possible field names)
    const L = t.leader || {};
    // prefer leader.* but fallback to root-level fields in the document (some records are flattened)
    setText("leaderName", pickFrom([L, t], ["name", "fullName"]));
    setText("leaderEmail", pickFrom([L, t], ["email"]));
    setText("leaderPhone", pickFrom([L, t], ["phone", "mobile"]));
    setText("leaderGender", pickFrom([L, t], ["gender"]));
    setText("leaderYear", pickFrom([L, t], ["year"]));
    setText("leaderStream", pickFrom([L, t], ["stream", "department"]));
    // college/university fallback keys (check leader then root document)
    setText("leaderCollege", pickFrom([L, t], ["collegeName", "college", "college_name"]));
    setText("leaderUniversity", pickFrom([L, t], ["universityName", "university", "university_name"]));

    // Links
    const linkedInEl = document.getElementById("leaderLinkedIn");
    const githubEl = document.getElementById("leaderGithub");
    if (linkedInEl) linkedInEl.href = pickFrom([L, t], ["linkedIn", "linkedin", "linkedinUrl"]) || "#";
    if (githubEl) githubEl.href = pickFrom([L, t], ["github", "githubUrl"]) || "#";

    // ID view button
    const viewIdBtn = document.getElementById("viewIdBtn");
    if (viewIdBtn) {
      viewIdBtn.onclick = () => {
        const url = pickFrom([L, t], ["idProofUrl", "id_url", "idUrl"]);
        if (!url) return alert("No ID uploaded");
        window.open(url, "_blank");
      };
    }

    // Members (guarded)
    const list = document.getElementById("membersList");
    if (list) {
      list.innerHTML = "";
      const members = Array.isArray(t.members) ? t.members : [];
      if (members.length === 0) {
        list.innerHTML = "<p class=\"muted\">No additional members recorded.</p>";
      } else {
        members.forEach((m, i) => {
          const name = pick(m, ["name", "fullName"]) || `Member ${i + 1}`;
          const email = pick(m, ["email"]);
          const phone = pick(m, ["phone", "mobile"]);
          const gender = pick(m, ["gender"]);
          const div = document.createElement("div");
          div.className = "member-row";
          div.innerHTML = `
            <p><b>Member ${i + 1}</b></p>
            <p>${name} ${email ? " | " + email : ""} ${phone ? " | " + phone : ""} ${gender ? " | " + gender : ""}</p>
            <hr>
          `;
          list.appendChild(div);
        });
      }
    }

    // Idea (guarded)
    if (document.getElementById("ideaTitle")) document.getElementById("ideaTitle").textContent = pick(t, ["ideaTitle", "idea && idea.title"]) || "";
    if (document.getElementById("ideaDesc")) document.getElementById("ideaDesc").textContent = pick(t, ["ideaDesc", "idea && idea.description"]) || "";
    if (document.getElementById("ideaVideo")) {
      const vid = pick(t, ["ideaVideoLink", "idea && idea.videoLink"]);
      document.getElementById("ideaVideo").href = vid || "#";
    }

  } catch (err) {
    console.error(err);
    alert("Failed to load team details");
  }
}

/* -------------------------------
   ATTENDANCE
-------------------------------- */
async function markPresent() {
  await teamRef.update({ attendance: true });
  document.getElementById("attendance").textContent = "Present";
}

async function undoAttendance() {
  await teamRef.update({ attendance: false });
  document.getElementById("attendance").textContent = "Absent";
}

/* -------------------------------
   TICKET
-------------------------------- */
function openTicket() {
  window.open(`qr-ticket.html?team=${teamId}`, "_blank");
}

/* -------------------------------
   INIT
-------------------------------- */
loadTeam();
