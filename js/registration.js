/* ==========================================
   REGISTRATION LOGIC – NextXL Ideathon
========================================== */

const IMGBB_API_KEY = "3d8793976481f65fd23e3e8cd76c23d9";

var members = [];
let MAX_MEMBERS = 5;
let MIN_MEMBERS = 3;

// Generate Team ID
const teamId = "25" + Math.floor(1000 + Math.random() * 9000);
document.getElementById("teamIdDisplay").textContent = teamId;

// Elements
const membersContainer = document.getElementById("membersContainer");
const addMemberBtn = document.getElementById("addMemberBtn");
const errorBox = document.getElementById("errorBox");

// Add bindings for all form inputs that were referenced but not declared
const teamIdDisplay = document.getElementById("teamIdDisplay");
const teamName = document.getElementById("teamName");

const leaderName = document.getElementById("leaderName");
const leaderEmail = document.getElementById("leaderEmail");
const leaderPhone = document.getElementById("leaderPhone");
const leaderLinkedIn = document.getElementById("leaderLinkedIn");
const leaderGithub = document.getElementById("leaderGithub");
const leaderStream = document.getElementById("leaderStream");
const leaderYear = document.getElementById("leaderYear");
const leaderGender = document.getElementById("leaderGender");
const leaderCollege = document.getElementById("leaderCollege");
const leaderUniversity = document.getElementById("leaderUniversity");
const leaderIdCard = document.getElementById("leaderIdCard");

const ideaTitle = document.getElementById("ideaTitle");
const ideaDesc = document.getElementById("ideaDesc");
const ideaVideoLink = document.getElementById("ideaVideoLink");

const submitBtn = document.getElementById("submitBtn");

// Minimal diagnostics and helpers (similar to qr-ticket.js)
function logError(msg, err) {
  console.error(msg, err);
}
function ensureDeps() {
  if (typeof window.firebase === "undefined" || typeof db === "undefined") {
    alert("Firebase is not initialized on this page. Check Firebase initialization and that `db` is defined.");
    throw new Error("Firebase/db not initialized");
  }
  if (!teamName || !leaderName || !leaderEmail || !leaderPhone || !leaderIdCard) {
    console.warn("Some form elements are missing from the DOM — registration may not work as expected.");
  }
}
// Call once so missing initialization errors surface early
try { ensureDeps(); } catch (e) { /* ensureDeps already alerted */ }

// Ensure the client has an auth context when Firestore rules require authenticated writes.
async function ensureAuth() {
  if (!firebase || !firebase.auth) {
    console.warn("firebase.auth() not available — cannot ensure auth.");
    return;
  }
  const user = firebase.auth().currentUser;
  if (user) return;
  try {
    await firebase.auth().signInAnonymously();
    console.info("Anonymous auth established for write operations.");
  } catch (err) {
    // Allow the flow to continue; the write will report permission error which we handle
    console.warn("Anonymous sign-in failed:", err && err.message);
  }
}

// ----------------------------------
// MEMBERS UI
// ----------------------------------
function renderMembers() {
  membersContainer.innerHTML = "";

  members.forEach((m, i) => {
    const div = document.createElement("div");
    div.className = "member-card";
    div.innerHTML = `
      <h4>Member ${i + 1}</h4>
      <div class="member-grid">
        <input placeholder="Name *" value="${m.name || ""}" oninput="members[${i}].name=this.value">
        <input placeholder="Email *" value="${m.email || ""}" oninput="members[${i}].email=this.value">
        <input placeholder="Phone *" value="${m.phone || ""}" oninput="members[${i}].phone=this.value">
        <select onchange="members[${i}].gender=this.value">
          <option value="">Gender *</option>
          <option ${m.gender==="Male"?"selected":""}>Male</option>
          <option ${m.gender==="Female"?"selected":""}>Female</option>
          <option ${m.gender==="Other"?"selected":""}>Other</option>
        </select>
      </div>
      <button class="remove-btn" onclick="removeMember(${i})">Remove</button>
    `;
    membersContainer.appendChild(div);
  });

  addMemberBtn.disabled = (members.length + 1) >= MAX_MEMBERS;
}

function addMember() {
  if ((members.length + 1) >= MAX_MEMBERS) return;
  members.push({});
  renderMembers();
}

function removeMember(index) {
  members.splice(index, 1);
  renderMembers();
}

addMemberBtn.addEventListener("click", addMember);

// Initial members (leader + 2 = 3)
members.push({}, {});
renderMembers();

// ----------------------------------
// IMAGE UPLOAD (IMGBB)
// ----------------------------------
async function uploadImage(file) {
  if (!file) throw new Error("No file provided for upload");

  // Basic fetch error handling
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
    method: "POST",
    body: formData
  });

  if (!res.ok) {
    // surface HTTP error + body if available
    let bodyText = "";
    try { bodyText = await res.text(); } catch (e) {}
    throw new Error(`Image upload failed: ${res.status} ${res.statusText} ${bodyText}`);
  }

  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw new Error("Image upload failed: invalid response from imgbb");
  }

  if (!data || !data.success) {
    const msg = (data && (data.error && data.error.message)) || JSON.stringify(data);
    throw new Error("Image upload failed: " + msg);
  }

  // RETURN the uploaded image URL (this was missing and caused undefined leader.idProofUrl)
  return data.data.url;
}

/* ---------------------------
   IMAGE FILE VALIDATION
   --------------------------- */
function isValidIdFile(file) {
  if (!file) return false;
  // allowed MIME types
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  const maxBytes = 5 * 1024 * 1024; // 5 MB
  if (!allowed.includes(file.type)) return { ok: false, reason: "format" };
  if (file.size > maxBytes) return { ok: false, reason: "size" };
  return { ok: true };
}

// ----------------------------------
// SUBMIT
// ----------------------------------
document.getElementById("submitBtn").addEventListener("click", submitForm);

async function submitForm() {
  errorBox.style.display = "none";

  try {
    // Count validation
    const totalMembers = members.length + 1;
    if (totalMembers < MIN_MEMBERS || totalMembers > MAX_MEMBERS) {
      throw new Error("Team must have 3–5 members including leader.");
    }

    // Leader data
    const leader = {
      name: leaderName && leaderName.value ? leaderName.value.trim() : "",
      email: leaderEmail && leaderEmail.value ? leaderEmail.value.trim() : "",
      phone: leaderPhone && leaderPhone.value ? leaderPhone.value.trim() : "",
      linkedIn: leaderLinkedIn && leaderLinkedIn.value ? leaderLinkedIn.value.trim() : "",
      github: leaderGithub && leaderGithub.value ? leaderGithub.value.trim() : "",
      stream: leaderStream && leaderStream.value ? leaderStream.value : "",
      year: leaderYear && leaderYear.value ? leaderYear.value : "",
      gender: leaderGender && leaderGender.value ? leaderGender.value : "",
      collegeName: leaderCollege && leaderCollege.value ? leaderCollege.value.trim() : "",
      universityName: leaderUniversity && leaderUniversity.value ? leaderUniversity.value.trim() : "",
      idProofUrl: ""
    };

    // Validate required leader fields (exclude idProofUrl)
    const requiredLeaderFields = ["name", "email", "phone", "stream", "year", "gender", "collegeName", "universityName"];
    for (const f of requiredLeaderFields) {
      if (!leader[f]) throw new Error("Please fill all required leader details.");
    }

    // Members validation
    // Validate each member and provide precise error messages (member index starts at 1)
    for (let i = 0; i < members.length; i++) {
      const m = members[i] || {};
      const idx = i + 1;
      if (!m.name || !m.name.trim()) throw new Error(`Member ${idx}: name is required`);
      if (!m.email || !m.email.trim()) throw new Error(`Member ${idx}: email is required`);
      if (typeof isValidEmail === "function" && !isValidEmail(m.email.trim())) throw new Error(`Member ${idx}: invalid email`);
      if (!m.phone || !m.phone.trim()) throw new Error(`Member ${idx}: phone is required`);
      if (typeof isValidPhone === "function" && !isValidPhone(m.phone.trim())) throw new Error(`Member ${idx}: invalid phone`);
      if (!m.gender || !m.gender.trim()) throw new Error(`Member ${idx}: gender is required`);
    }

    // Idea
    if (!ideaTitle || !ideaTitle.value || !ideaDesc || !ideaDesc.value || !ideaVideoLink || !ideaVideoLink.value) {
      throw new Error("Idea title, description and video link are required.");
    }

    // Upload ID (do this after validating leader fields)
    let uploaded = false;
    if (!leaderIdCard || !leaderIdCard.files || !leaderIdCard.files[0]) {
      // No file selected — ask user if they want to continue without ID
      if (!confirm("No ID selected. Do you want to submit without uploading college ID/bonafide?")) {
        throw new Error("Upload college ID / bonafide.");
      }
      leader.idProofUrl = "";
      leader.idProofPending = true;
    } else {
      // validate file before attempting upload
      const file = leaderIdCard.files[0];
      const check = isValidIdFile(file);
      if (!check.ok) {
        if (check.reason === "format") throw new Error("ID must be an image: JPG / PNG / WebP");
        if (check.reason === "size") throw new Error("ID image too large — max 5 MB");
        throw new Error("Invalid ID file");
      }
      try {
        leader.idProofUrl = await uploadImage(file);
        uploaded = true;
        leader.idProofPending = false;
      } catch (e) {
        console.warn("ID upload failed", e);
        // Let user decide to retry upload or continue without ID
        const proceed = confirm("ID upload failed (" + (e.message || "network/error") + ").\n\nSelect OK to submit without ID (admin can verify later). Select Cancel to abort and retry upload.");
        if (!proceed) throw new Error("ID upload failed: " + (e.message || e));
        leader.idProofUrl = "";
        leader.idProofPending = true;
      }
    }

    // Save to Firestore
    try {
      // ensure auth (if rules require authenticated client, anonymous sign-in helps)
      await ensureAuth();
      await db.collection("teams").doc(teamId).set({
        teamId,
        teamName: teamName && teamName.value ? teamName.value.trim() : "",
        leader,
        members,
        ideaTitle: ideaTitle.value.trim(),
        ideaDesc: ideaDesc.value.trim(),
        ideaVideoLink: ideaVideoLink.value.trim(),
        status: "pending",
        attendance: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    } catch (err) {
      logError("Firestore write failed", err);
      if (err && (err.code === "permission-denied" || /permission/i.test(String(err.code || err)))) {
        throw new Error("Failed to save registration: Firestore permission denied. Check security rules or authentication.");
      }
      throw new Error("Failed to save registration: " + (err.message || err));
    }

    window.location.href = `qr-ticket.html?team=${teamId}`;

  } catch (err) {
    errorBox.textContent = (err && err.message) ? err.message : String(err);
    errorBox.style.display = "block";
    console.error("Registration error:", err);
  }
}
