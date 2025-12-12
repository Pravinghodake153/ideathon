let qrScanner;
let cameraList = [];
let currentCameraId = null;
let lastTeamId = null;

// Start real-time scanner
async function startScanner() {

    // DO NOT HIDE START BUTTON ANYMORE
    // document.getElementById("startCamBtn").classList.add("hidden");

    // Hide retry (only if needed)
    document.getElementById("retryBtn").classList.add("hidden");

    if (!qrScanner)
        qrScanner = new Html5Qrcode("qr-reader");

    try {
        cameraList = await Html5Qrcode.getCameras();
        if (!cameraList.length) {
            alert("No camera found.");
            return;
        }

        // Pick the first camera if no selection exists
        if (!currentCameraId)
            currentCameraId = cameraList[0].id;

        // ALWAYS SHOW switch camera button
        document.getElementById("switchCamBtn").classList.remove("hidden");

        await qrScanner.start(
            currentCameraId,
            {
                fps: 12,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0
            },
            decodedText => handleQR(decodedText),
            errorMessage => {}
        );

    } catch (err) {
        console.error(err);

        // Show retry + allow restart
        document.getElementById("retryBtn").classList.remove("hidden");

        alert("Camera permission denied or unavailable.");
    }
}


// Stop scanner before loading details
function stopScanner() {
    if (qrScanner) {
        qrScanner.stop().catch(() => {});
    }
}

// Switch between front/back camera
async function switchCamera() {
    if (cameraList.length < 2) {
        alert("Only one camera available.");
        return;
    }

    currentCameraId =
        currentCameraId === cameraList[0].id
            ? cameraList[1].id
            : cameraList[0].id;

    stopScanner();
    startScanner();
}

// QR decode handler
function handleQR(data) {

    stopScanner();

    let teamId = null;

    // CASE 1: QR contains only the team id as string
    if (!isNaN(data)) {
        teamId = data.trim();
    }

    // CASE 2: QR contains JSON (future-proof)
    else {
        try {
            const json = JSON.parse(data);
            if (json.teamId) teamId = json.teamId;
        } catch (e) {}
    }

    if (!teamId) {
        alert("Invalid QR Code Format");
        startScanner();
        return;
    }

    lastTeamId = teamId;
    loadTeamDetailsFromQR(teamId);
}



// Load full team details from Firestore
async function loadTeamDetailsFromQR(teamId) {
    const doc = await db.collection("teams").doc(teamId).get();

    if (!doc.exists) {
        alert("Team not found!");
        startScanner();
        return;
    }

    const t = doc.data();

    document.getElementById("t_id").textContent = t.teamId;
    document.getElementById("t_name").textContent = t.teamName;
    document.getElementById("t_leader").textContent = t.leaderName;
    document.getElementById("t_status").textContent = t.status;
    document.getElementById("t_att").textContent = t.attendance ? "Present" : "Absent";
}

// Mark Present
async function markPresent() {
    if (!lastTeamId) return alert("Scan a team first.");

    await db.collection("teams").doc(lastTeamId).update({
        attendance: true
    });

    document.getElementById("t_att").textContent = "Present";
    alert("Attendance marked!");
}

// Undo attendance
async function undoAttendance() {
    if (!lastTeamId) return;

    await db.collection("teams").doc(lastTeamId).update({
        attendance: false
    });

    document.getElementById("t_att").textContent = "Absent";
    alert("Attendance reset.");
}

// Reset UI and restart scanner
function resetView() {
    document.getElementById("t_id").textContent = "--";
    document.getElementById("t_name").textContent = "--";
    document.getElementById("t_leader").textContent = "--";
    document.getElementById("t_status").textContent = "--";
    document.getElementById("t_att").textContent = "--";

    lastTeamId = null;
    startScanner();
}
