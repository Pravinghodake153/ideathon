let qrScanner = null;
let cameras = [];
let currentCam = 0;
let lastTeamId = null;

/* -----------------------------
   Helpers: overlay animations
------------------------------*/
const qrOverlay = () => document.getElementById("qr-overlay");
function startScanAnimation() {
  const o = qrOverlay();
  if (!o) return;
  o.classList.remove("flash-success");
  o.classList.add("scanning");
}
function stopScanAnimation() {
  const o = qrOverlay();
  if (!o) return;
  o.classList.remove("scanning");
}
function playSuccessFlash() {
  const o = qrOverlay();
  if (!o) return;
  o.classList.remove("scanning");
  o.classList.add("flash-success");
  // remove after short delay
  setTimeout(() => { o.classList.remove("flash-success"); }, 900);
}

/* -----------------------------
   Start Camera
------------------------------*/
async function startScanner() {
  document.getElementById("scanMsg").textContent = "";

  if (!qrScanner) {
    qrScanner = new Html5Qrcode("qr-reader");
  }

  try {
    cameras = await Html5Qrcode.getCameras();
    if (!cameras.length) {
      showMsg("No camera found", true);
      return;
    }

    if (cameras.length > 1) {
      const sb = document.getElementById("switchBtn");
      if (sb) sb.style.display = "inline-block";
    }

    // Start scanning with responsive constraints
    const config = {
      fps: 12,
      qrbox: function(viewfinderWidth, viewfinderHeight) {
        // qrbox is square; use 70% of smaller dimension, capped
        const side = Math.min(viewfinderWidth, viewfinderHeight) * 0.7;
        return { width: Math.min(480, side), height: Math.min(480, side) };
      },
      aspectRatio: 1.0
    };

    // Start overlay animation
    startScanAnimation();

    await qrScanner.start(
      cameras[currentCam].id,
      config,
      onScanSuccess,
      (error) => {
        // optional per-frame decode errors - ignore
      }
    );
  } catch (err) {
    showMsg("Camera permission denied or unavailable", true);
    stopScanAnimation();
  }
}

/* -----------------------------
   Switch Camera
------------------------------*/
async function switchCamera() {
  if (!cameras.length || !qrScanner) return;

  try {
    await qrScanner.stop();
  } catch (e) { /* ignore stop errors */ }

  currentCam = (currentCam + 1) % cameras.length;
  // restart scanner on new camera
  try {
    await startScanner();
  } catch (e) {
    console.warn("Switch camera failed", e);
  }
}

/* -----------------------------
   QR Success
------------------------------*/
async function onScanSuccess(decodedText) {
  // visual feedback
  playSuccessFlash();

  // keep display message and stop briefly to avoid duplicate reads
  try {
    await qrScanner.pause(true); // pause scanning but keep camera running (Html5Qrcode supports pause/resume)
  } catch (e) {
    try { await qrScanner.stop(); } catch (e2) { /* ignore */ }
  }

  const teamId = decodedText.trim();
  if (!teamId) {
    showMsg("Invalid QR Code", true);
    // resume after short delay
    setTimeout(async () => { try { await qrScanner.resume(); startScanAnimation(); } catch(_){} }, 1200);
    return;
  }

  lastTeamId = teamId;
  // show team details
  loadTeam(teamId);

  // Resume scanning after a short delay so user can act
  setTimeout(async () => {
    try {
      if (qrScanner && qrScanner.getState && qrScanner.getState() === Html5QrcodeScannerState.PAUSED) {
        await qrScanner.resume();
      } else if (qrScanner && qrScanner.getState && qrScanner.getState() === Html5QrcodeScannerState.NOT_STARTED) {
        // no-op
      }
      startScanAnimation();
    } catch (_) {
      // try restart if resume failed
      try { await qrScanner.start(cameras[currentCam].id, { fps:12, qrbox:260 }, onScanSuccess); startScanAnimation(); } catch(__) {}
    }
  }, 1400);
}

/* -----------------------------
   Load Team
------------------------------*/
async function loadTeam(teamId) {
  try {
    const doc = await db.collection("teams").doc(teamId).get();
    if (!doc.exists) {
      showMsg("Team not found", true);
      return;
    }

    const t = doc.data();

    // small helper: pick first available key from object(s)
    const pick = (obj, keys) => {
      if (!obj) return "";
      for (const k of keys) {
        if (typeof obj[k] !== "undefined" && obj[k] !== null && obj[k] !== "") return obj[k];
      }
      return "";
    };
    const pickFrom = (sources, keys) => {
      for (const src of sources) {
        const v = pick(src, keys);
        if (v) return v;
      }
      return "";
    };

    // leader may be nested or fields may be at root — try both
    const leaderObj = t.leader || {};
    const college = pickFrom([leaderObj, t], ["collegeName", "college", "college_name"]);
    const university = pickFrom([leaderObj, t], ["universityName", "university", "university_name"]);

    document.getElementById("t_id").textContent = t.teamId || teamId;
    document.getElementById("t_name").textContent = t.teamName || "--";
    document.getElementById("t_college").textContent = college || "--";
    document.getElementById("t_university").textContent = university || "--";
    document.getElementById("t_status").textContent = t.status || "--";
    document.getElementById("t_att").textContent =
      t.attendance ? "Present" : "Absent";

    showMsg("Team loaded successfully");
  } catch (err) {
    showMsg(err.message, true);
  }
}

/* -----------------------------
   Mark Present
------------------------------*/
async function markPresent() {
  if (!lastTeamId) return showMsg("Scan team first", true);

  await db.collection("teams").doc(lastTeamId).update({
    attendance: true,
    attendanceTime: new Date()
  });

  document.getElementById("t_att").textContent = "Present";
  showMsg("Attendance marked");
}

/* -----------------------------
   Undo Attendance
------------------------------*/
async function undoAttendance() {
  if (!lastTeamId) return;

  await db.collection("teams").doc(lastTeamId).update({
    attendance: false
  });

  document.getElementById("t_att").textContent = "Absent";
  showMsg("Attendance undone");
}

/* -----------------------------
   Reset
------------------------------*/
function resetScanner() {
  lastTeamId = null;
  document.querySelectorAll("#t_id,#t_name,#t_college,#t_university,#t_status,#t_att")
    .forEach(el => el.textContent = "--");

  if (qrScanner) {
    qrScanner.stop().catch(() => {});
  }
}

/* -----------------------------
   Message Helper
------------------------------*/
function showMsg(msg, error = false) {
  const el = document.getElementById("scanMsg");
  el.textContent = msg;
  el.style.color = error ? "#e53935" : "#2e7d32";
}
