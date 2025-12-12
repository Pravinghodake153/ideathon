/* -------------------------------------------------
   NextXL Ideathon — QR Ticket Page Logic
-------------------------------------------------- */

(async function () {
  // helper to read query param
  function getQueryParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name);
  }

  const teamId = getQueryParam("team");
  const loadingEl = document.getElementById("loading");
  const ticketWrapper = document.getElementById("ticketWrapper");
  const errorBox = document.getElementById("errorBox");

  const eventNameEl = document.getElementById("eventName");
  const eventWhenEl = document.getElementById("eventWhen");
  const teamNameEl = document.getElementById("teamName");
  const teamIdText = document.getElementById("teamIdText");
  const leaderNameEl = document.getElementById("leaderName");
  const leaderContactEl = document.getElementById("leaderContact");
  const membersListEl = document.getElementById("membersList");
  const ideaTitleEl = document.getElementById("ideaTitle");
  const ideaDescEl = document.getElementById("ideaDesc");
  const statusNotice = document.getElementById("statusNotice");
  const qrContainer = document.getElementById("qrcode");
  const downloadBtn = document.getElementById("downloadBtn");
  const printBtn = document.getElementById("printBtn");
  const regenBtn = document.getElementById("regenBtn");

  // defensive: ensure teamId present
  if (!teamId) {
    showError("No team specified. Open this page with ?team=TEAMID");
    return;
  }

  try {
    // fetch event settings if available (non-blocking)
    let settingsDoc = await db.collection("settings").doc("main").get().catch(()=>null);
    if (settingsDoc && settingsDoc.exists) {
      const s = settingsDoc.data();
      if (s.eventName) eventNameEl.textContent = s.eventName;
      if (s.eventDate || s.eventTime) eventWhenEl.textContent = `${s.eventDate || ''} ${s.eventTime || ''}`.trim();
    }

    // fetch team by id
    const doc = await db.collection("teams").doc(teamId).get();
    if (!doc.exists) {
      showError("Team not found for ID: " + teamId);
      return;
    }
    const team = doc.data();

    // populate ticket
    teamNameEl.textContent = team.teamName || "—";
    teamIdText.textContent = "Team ID: " + (team.teamId || teamId);
    leaderNameEl.textContent = team.leader?.name || "—";
    leaderContactEl.textContent = `${team.leader?.email || '—'} | ${team.leader?.phone || '—'}`;
    ideaTitleEl.textContent = team.ideaTitle || "—";
    ideaDescEl.textContent = team.ideaDesc || "—";

    // members list
    if (Array.isArray(team.members)) {
      membersListEl.innerHTML = team.members.map((m)=> `${escapeHtml(m.name)} (${escapeHtml(m.gender)})`).join(" • ");
    } else {
      membersListEl.textContent = "—";
    }

    // status
    statusNotice.textContent = `Status: ${team.status || 'pending'}`;
    // generate QR (team.qrCode if present, else teamId)
   const qrData = String(team.teamId);  // always clean teamId
generateQRCode(qrData);


    // show ticket
    loadingEl.style.display = "none";
    ticketWrapper.style.display = "block";

    // download action (html2canvas)
    downloadBtn.addEventListener("click", async () => {
      downloadBtn.disabled = true;
      downloadBtn.textContent = "Preparing...";
      try {
        const card = document.getElementById("ticketCard");
        const canvas = await html2canvas(card, { scale: 2, useCORS: true });
        const link = document.createElement("a");
        link.download = `${team.teamName || teamId}-ticket.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      } catch (err) {
        alert("Download failed: " + err.message);
      } finally {
        downloadBtn.disabled = false;
        downloadBtn.textContent = "Download Ticket";
      }
    });

    // print
    printBtn.addEventListener("click", () => {
      window.print();
    });

    // regenerate QR (regenerate on screen)
    regenBtn.addEventListener("click", () => {
      // simple regeneration uses same data; re-render
      qrContainer.innerHTML = "";
      generateQRCode(String(team.teamId));  
    });

  } catch (err) {
    console.error(err);
    showError("Failed to load ticket: " + (err.message || err));
  }

  // ---------- helpers ----------
  function showError(msg) {
    loadingEl.style.display = "none";
    errorBox.style.display = "block";
    errorBox.textContent = msg;
  }

  function escapeHtml(text) {
    if (text === undefined || text === null) return "";
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function generateQRCode(data) {
    try {
      qrContainer.innerHTML = "";
      // QRCode.js usage
      new QRCode(qrContainer, {
        text: data,
        width: 180,
        height: 180,
        colorDark: "#0b1220",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.H
      });
    } catch (err) {
      console.warn("QR generation failed:", err);
      qrContainer.textContent = "QR generation failed.";
    }
  }

})();
