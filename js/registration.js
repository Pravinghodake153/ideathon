/* -----------------------------------------------------
   NextXL Ideathon • Registration Script
   Mirai School of Technology • 2025
------------------------------------------------------ */

// Auto-generate Team ID on page load
window.onload = function () {
    document.getElementById("teamId").value = generateTeamID();
};

// Main Submit Function
async function submitForm() {
    let errorBox = document.getElementById("errorBox");
    errorBox.innerHTML = "";
    errorBox.style.display = "none";

    // ----------------------------
    // 1️⃣ Collect TEAM DETAILS
    // ----------------------------
    let teamId = document.getElementById("teamId").value;
    let teamName = document.getElementById("teamName").value.trim();

    if (teamName === "") {
        return showError("Please enter Team Name.");
    }

    // ----------------------------
    // 2️⃣ COLLECT LEADER DETAILS
   
    let leader = {
        name: document.getElementById("leaderName").value.trim(),
        email: document.getElementById("leaderEmail").value.trim(),
        phone: document.getElementById("leaderPhone").value.trim(),
        department: document.getElementById("leaderDept").value,
        year: document.getElementById("leaderYear").value,
        gender: document.getElementById("leaderGender").value,
        linkedin: document.getElementById("leaderLinkedIn").value.trim(),
        github: document.getElementById("leaderGithub").value.trim()
    };

    // Validate Leader
    if (!leader.name || !leader.email || !leader.phone || !leader.department || !leader.year || !leader.gender) {
        return showError("Please fill all * fields in Team Leader section.");
    }
    if (!isValidEmail(leader.email)) return showError("Invalid Leader Email.");
    if (!isValidPhone(leader.phone)) return showError("Invalid Leader Phone number.");
    if (!isValidLinkedIn(leader.linkedin)) return showError("Leader LinkedIn URL is invalid.");

    // ----------------------------
    // 3️⃣ COLLECT MEMBER DETAILS
    // ----------------------------
    let members = [];

    function collectMember(idPrefix) {
        return {
            name: document.getElementById(idPrefix + "Name").value.trim(),
            email: document.getElementById(idPrefix + "Email").value.trim(),
            phone: document.getElementById(idPrefix + "Phone").value.trim(),
            department: document.getElementById(idPrefix + "Dept").value,
            year: document.getElementById(idPrefix + "Year").value,
            gender: document.getElementById(idPrefix + "Gender").value,
            linkedin: document.getElementById(idPrefix + "LinkedIn").value.trim(),
            github: document.getElementById(idPrefix + "Github").value.trim()
        };
    }

    let m1 = collectMember("m1");
    let m2 = collectMember("m2");
    let m3 = collectMember("m3");

    members.push(m1, m2, m3);

    // Validate Members
    for (let i = 0; i < members.length; i++) {
        let m = members[i];
        if (!m.name || !m.email || !m.phone || !m.department || !m.year || !m.gender) {
            return showError(`Please fill all * fields in Member ${i + 1} section.`);
        }
        if (!isValidEmail(m.email)) return showError(`Invalid email for Member ${i + 1}.`);
        if (!isValidPhone(m.phone)) return showError(`Invalid phone number for Member ${i + 1}.`);
        if (!isValidLinkedIn(m.linkedin)) return showError(`Invalid LinkedIn URL for Member ${i + 1}.`);
    }

    // ----------------------------
    // 4️⃣ FEMALE CHECK
    // ----------------------------
    if (!hasAtLeastOneFemale(leader.gender, members)) {
        return showError("Your team must include at least ONE female member.");
    }

    // ----------------------------
    // 5️⃣ IDEA DETAILS
    // ----------------------------
    let ideaTitle = document.getElementById("ideaTitle").value.trim();
    let ideaDesc = document.getElementById("ideaDesc").value.trim();

    if (ideaTitle === "" || ideaDesc === "") {
        return showError("Please enter your Idea Title and Description.");
    }

    // ----------------------------
    // 6️⃣ Prepare Firebase Data
    // ----------------------------
    let teamData = {
        teamId,
        teamName,
        leader,
        members,
        ideaTitle,
        ideaDesc,
        femaleCount: members.filter(m => m.gender === "Female").length + (leader.gender === "Female" ? 1 : 0),
        isFemaleRequirementMet: true,
        status: "pending",
        attendance: false,
        checkedIn: false,
        timestamp: new Date()
    };

    // ----------------------------
    // 7️⃣ Save to Firebase
    // ----------------------------
    try {
        await db.collection("teams").doc(teamId).set(teamData);

        // Show success message
        alert("Registration Successful! Your Team ID: " + teamId);

        // Reset form
        document.querySelector("form")?.reset();
        document.getElementById("teamId").value = generateTeamID();

    } catch (err) {
        showError("Error saving data: " + err.message);
    }
}


// ----------------------------
// Show Error Message
// ----------------------------
function showError(msg) {
    let errorBox = document.getElementById("errorBox");
    errorBox.style.display = "block";
    errorBox.innerHTML = msg;
    return false;
}
