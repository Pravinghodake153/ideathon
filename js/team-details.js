function getTeamId() {
    return new URLSearchParams(window.location.search).get("id");
}

async function loadTeamDetails() {
    const id = getTeamId();
    if (!id) return showError("Invalid team ID");

    const doc = await db.collection("teams").doc(id).get();
    if (!doc.exists) return showError("Team not found");

    const t = doc.data();

    const card = document.getElementById("t-info");

    let membersHTML = "";
    t.members.forEach((m, i) => {
        membersHTML += `
            <p><b>${i === 0 ? "Leader" : "Member " + i}:</b> ${m.name} (${m.gender})<br>
            <a href="${m.linkedin}" target="_blank">LinkedIn</a></p><br>
        `;
    });

    card.innerHTML = `
        <h2>${t.teamName}</h2>
        <p><b>Team ID:</b> ${t.teamId}</p>
        <p><b>Status:</b> ${t.status}</p>
        <p><b>Attendance:</b> ${t.attendance ? "Present" : "Absent"}</p>
        <p><b>Attendance Time:</b> ${t.attendanceTime || "Not Marked"}</p>

        <h3>Members</h3>
        ${membersHTML}

        <h3>Idea Details</h3>
        <p><b>Theme:</b> ${t.theme}</p>
        <p><b>Idea Summary:</b> ${t.idea}</p>

        <div style="margin-top:20px;">
            <button class="green" onclick="markPresent('${id}')">Mark Present</button>
            <button class="orange" onclick="undo('${id}')">Undo</button>
            <button class="blue" onclick="setStatus('${id}', 'Selected')">Mark Selected</button>
            <button class="red" onclick="setStatus('${id}', 'Pending')">Mark Pending</button>
        </div>
    `;
}

function showError(msg) {
    document.getElementById("t-info").innerHTML = msg;
}

async function markPresent(id) {
    await db.collection("teams").doc(id).update({
        attendance: true,
        attendanceTime: new Date().toLocaleDateString("en-GB") +
            " " + new Date().toLocaleTimeString("en-US", { hour:"2-digit", minute:"2-digit" })
    });
    alert("Attendance Marked");
    loadTeamDetails();
}

async function undo(id) {
    await db.collection("teams").doc(id).update({
        attendance: false,
        attendanceTime: ""
    });
    alert("Attendance Removed");
    loadTeamDetails();
}

async function setStatus(id, st) {
    await db.collection("teams").doc(id).update({ status: st });
    alert("Status Updated");
    loadTeamDetails();
}
