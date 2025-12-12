/* =======================================================
   NextXL Ideathon – Utility Functions
   Mirai School of Technology, Bengaluru
========================================================= */


/* -------------------------------------------------------
   1) Generate Auto Team ID (25xxxx)
-------------------------------------------------------- */
function generateTeamID() {
    let randomNum = Math.floor(1000 + Math.random() * 9000);
    return "25" + randomNum;
}


/* -------------------------------------------------------
   2) Validate Email
-------------------------------------------------------- */
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}


/* -------------------------------------------------------
   3) Validate Phone (10 digits India)
-------------------------------------------------------- */
function isValidPhone(phone) {
    return /^[6-9]\d{9}$/.test(phone);
}


/* -------------------------------------------------------
   4) Validate LinkedIn URL (must be valid)
-------------------------------------------------------- */
function isValidLinkedIn(url) {
    return /^https?:\/\/(www\.)?linkedin\.com\/.+$/.test(url);
}


/* -------------------------------------------------------
   5) Validate at least 1 Female Member
-------------------------------------------------------- */
function hasAtLeastOneFemale(leaderGender, members) {
    if (leaderGender === "Female") return true;

    for (let m of members) {
        if (m.gender === "Female") return true;
    }
    return false;
}


/* -------------------------------------------------------
   6) Validate EXACT 4 members total (1 leader + 3 members)
-------------------------------------------------------- */
function validateTeamSize(members) {
    return members.length === 3;
}


/* -------------------------------------------------------
   7) Save Setting (localStorage)
-------------------------------------------------------- */
function saveSetting(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}


/* -------------------------------------------------------
   8) Load Setting (localStorage)
-------------------------------------------------------- */
function getSetting(key, defaultValue = null) {
    let stored = localStorage.getItem(key);
    if (!stored) return defaultValue;
    return JSON.parse(stored);
}


/* =======================================================
   9) Load Event Logo (Global Dynamic Logo Loader)
========================================================= */

async function loadEventLogo() {
    try {
        const snap = await db.collection("settings").doc("main").get();
        if (!snap.exists) return;

        const data = snap.data();
        if (!data.logoUrl) return;

        // Set logo everywhere with class "dynamic-logo"
        document.querySelectorAll(".dynamic-logo").forEach(img => {
            img.src = data.logoUrl;
        });

    } catch (err) {
        console.warn("Logo load failed:", err);
    }
}


/* =======================================================
   10) ADMIN LOGIN CHECK (PIN SECURITY)
========================================================= */

function isAdminLoggedIn() {
    return localStorage.getItem("admin_logged_in") === "true";
}

function requireAdmin() {
    if (!isAdminLoggedIn()) {
        location.href = "admin-login.html";
    }
}

function logoutAdmin() {
    localStorage.removeItem("admin_logged_in");
    location.href = "admin-login.html";
}


/* =======================================================
   11) WhatsApp API – UltraMsg Test
========================================================= */

async function testUltramsgAPI(instance, token, number) {
    try {
        let res = await fetch(`https://api.ultramsg.com/${instance}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                token: token,
                to: number,
                body: "Test message from NextXL Ideathon"
            })
        });

        let data = await res.json();
        if (data.error) {
            throw new Error(data.error.message || "Invalid API credentials");
        }

        return true;
    } catch (err) {
        console.error("WhatsApp API Error:", err);
        throw err;
    }
}
