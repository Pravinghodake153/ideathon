// Load Attendance Table
async function loadAttendance() {
    const idVal = document.getElementById("searchId").value.trim();
    const nameVal = document.getElementById("searchName").value.trim().toLowerCase();

    const snapshot = await db.collection("teams").get();
    let list = [];

    snapshot.forEach(doc => {
        const t = doc.data();

        const matchId = idVal && t.teamId.includes(idVal);
        const matchName = nameVal && t.teamName.toLowerCase().includes(nameVal);
        const noSearch = !idVal && !nameVal;

        if (matchId || matchName || noSearch) {
            list.push(t);
        }
    });

    drawTable(list);
}

// Build Table
function drawTable(list) {
    const table = document.getElementById("attendanceTable");
    table.innerHTML = "";

    if (!list.length) {
        table.innerHTML = "<tr><td colspan='6'>No results found</td></tr>";
        return;
    }

    list.forEach(t => {
        table.innerHTML += `
            <tr>
                <td>${t.teamId}</td>
                <td>${t.teamName}</td>
                <td>${t.leaderName}</td>
                <td>${t.status}</td>
                <td>${t.attendance ? "🟢 Present" : "🔴 Absent"}</td>
                <td><button onclick="viewTeam('${t.teamId}')">View</button></td>
            </tr>
        `;
    });
}

// Show Modal Team View
async function viewTeam(teamId) {
    const doc = await db.collection("teams").doc(teamId).get();
    if (!doc.exists) return;

    const t = doc.data();

    document.getElementById("v-teamId").textContent = t.teamId;
    document.getElementById("v-teamName").textContent = t.teamName;
    document.getElementById("v-leader").textContent = t.leaderName;
    document.getElementById("v-status").textContent = t.status;

    const membersBox = document.getElementById("v-members");
    membersBox.innerHTML = "";
    t.members.forEach(m => {
        membersBox.innerHTML += `<li>${m.name} (${m.gender})</li>`;
    });

    document.getElementById("v-att").textContent = t.attendance ? "Present" : "Absent";

    document.getElementById("v-mark").classList.toggle("hidden", t.attendance);
    document.getElementById("v-undo").classList.toggle("hidden", !t.attendance);

    document.getElementById("v-mark").onclick = () => markManual(teamId);
    document.getElementById("v-undo").onclick = () => undoManual(teamId);

    document.getElementById("attModal").classList.remove("hidden");
}

function closeAttModal() {
    document.getElementById("attModal").classList.add("hidden");
}

// Mark Present Manually
async function markManual(id) {
    await db.collection("teams").doc(id).update({
        attendance: true,
        attendanceTime: new Date().toLocaleDateString("en-GB") + " " +
                        new Date().toLocaleTimeString("en-US", {hour:"2-digit", minute:"2-digit"})
    });

    alert("Attendance Marked!");
    closeAttModal();
    loadAttendance();
}

// Undo Attendance
async function undoManual(id) {
    await db.collection("teams").doc(id).update({
        attendance: false,
        attendanceTime: ""
    });

    alert("Attendance Removed!");
    closeAttModal();
    loadAttendance();
}
