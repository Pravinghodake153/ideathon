/* ==========================================
   NextXL — SETTINGS LOGIC
   - Event settings
   - PIN update
   - WhatsApp toggle + API test
   - Email settings
=========================================== */

const settingsRef = db.collection("settings").doc("main");

// ---------------------- LOAD SETTINGS ----------------------
async function loadSettings() {
  try {
    const snap = await settingsRef.get();
    if (!snap.exists) return;

    const s = snap.data();

    // EVENT SETTINGS
    document.getElementById("eventName").value = s.eventName || "";
    document.getElementById("eventDate").value = s.eventDate || "";
    document.getElementById("eventTime").value = s.eventTime || "";
    document.getElementById("eventLocation").value = s.eventLocation || "";

    if (s.logoUrl) {
      document.getElementById("logoPreview").src = s.logoUrl;
    }

    // WHATSAPP SETTINGS
    document.getElementById("waToggle").checked = s.whatsappEnabled || false;
    document.getElementById("waInstance").value = s.waInstance || "";
    document.getElementById("waToken").value = s.waToken || "";
    document.getElementById("waNumber").value = s.waNumber || "";

    toggleWAFields();

    // EMAIL SETTINGS
    document.getElementById("emailToggle").checked = s.emailEnabled || false;
    document.getElementById("emailService").value = s.emailService || "";
    document.getElementById("emailTemplate").value = s.emailTemplate || "";
    document.getElementById("emailUser").value = s.emailUser || "";

    toggleEmailFields();

  } catch (err) {
    console.error(err);
  }
}

loadSettings();

// ----------------------------------------------------------
// TOGGLE HANDLERS
// ----------------------------------------------------------
document.getElementById("waToggle").addEventListener("change", toggleWAFields);
document.getElementById("emailToggle").addEventListener("change", toggleEmailFields);

function toggleWAFields() {
  document.getElementById("waFields").style.display =
    document.getElementById("waToggle").checked ? "block" : "none";
}

function toggleEmailFields() {
  document.getElementById("emailFields").style.display =
    document.getElementById("emailToggle").checked ? "block" : "none";
}

// ----------------------------------------------------------
// SAVE EVENT SETTINGS
// ----------------------------------------------------------
async function saveEventSettings() {
  const name = eventName.value.trim();
  const date = eventDate.value;
  const time = eventTime.value;
  const location = eventLocation.value.trim();

  let logoUrl = document.getElementById("logoPreview").src;

  try {
    await settingsRef.set({
      eventName: name,
      eventDate: date,
      eventTime: time,
      eventLocation: location,
      logoUrl: logoUrl
    }, { merge: true });

    document.getElementById("eventMsg").innerText = "Saved ✔";
  } catch (err) {
    document.getElementById("eventMsg").innerText = "Error: " + err.message;
  }
}

// ----------------------------------------------------------
// LOGO UPLOAD (Firebase Storage — Later Step 9)
// ----------------------------------------------------------
// ------------------------------
// FREE LOGO UPLOAD TO IMGBB
// ------------------------------
document.getElementById("logoInput").addEventListener("change", async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    const preview = document.getElementById("logoPreview");
    preview.src = URL.createObjectURL(file);

    // Your provided imgbb API key
    const apiKey = "3d8793976481f65fd23e3e8cd76c23d9";

    let formData = new FormData();
    formData.append("image", file);

    document.getElementById("eventMsg").innerText = "Uploading…";

    try {
        const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
            method: "POST",
            body: formData
        });

        const data = await res.json();

        if (!data.success) {
            document.getElementById("eventMsg").innerText = "❌ Upload failed";
            return;
        }

        const url = data.data.url;

        // Save logo URL in Firestore
        await settingsRef.set({ logoUrl: url }, { merge: true });

        preview.src = url;
        document.getElementById("eventMsg").innerText = "✔ Logo uploaded successfully (Free Hosting)";

    } catch (err) {
        document.getElementById("eventMsg").innerText = "Error: " + err.message;
    }
});


// ----------------------------------------------------------
// UPDATE ADMIN PIN (localStorage-only, not Firebase)
// ----------------------------------------------------------
function updatePin() {
  const oldPin = oldPin.value.trim();
  const newPinVal = newPin.value.trim();

  const savedPin = localStorage.getItem("admin_pin") || "123456";

  if (oldPin !== savedPin) {
    pinMsg.innerText = "❌ Old PIN is incorrect";
    return;
  }
  if (newPinVal.length !== 6 || isNaN(newPinVal)) {
    pinMsg.innerText = "❌ New PIN must be 6-digit number";
    return;
  }

  localStorage.setItem("admin_pin", newPinVal);
  pinMsg.innerText = "✔ PIN updated successfully";
  oldPin.value = "";
  newPin.value = "";
}

// ----------------------------------------------------------
// SAVE WHATSAPP SETTINGS
// ----------------------------------------------------------
async function saveWA() {
  try {
    await settingsRef.set({
      whatsappEnabled: waToggle.checked,
      waInstance: waInstance.value.trim(),
      waToken: waToken.value.trim(),
      waNumber: waNumber.value.trim()
    }, { merge: true });

    waMsg.innerText = "Saved ✔";
  } catch (err) {
    waMsg.innerText = "Error: " + err.message;
  }
}

// TEST WHATSAPP API
async function testWA() {
  waMsg.innerText = "Testing…";

  const ok = await testUltramsgAPI(
    waInstance.value.trim(),
    waNumber.value.trim(),
    waToken.value.trim()
  );

  waMsg.innerText = ok ? "✔ API Working" : "❌ Invalid API";
}

// ----------------------------------------------------------
// SAVE EMAIL SETTINGS
// ----------------------------------------------------------
async function saveEmail() {
  try {
    await settingsRef.set({
      emailEnabled: emailToggle.checked,
      emailService: emailService.value.trim(),
      emailTemplate: emailTemplate.value.trim(),
      emailUser: emailUser.value.trim()
    }, { merge: true });

    emailMsg.innerText = "Saved ✔";
  } catch (err) {
    emailMsg.innerText = "Error: " + err.message;
  }
}

// -------------------------------------------------------
function logoutAdmin() {
  localStorage.removeItem("admin_logged_in");
  window.location.href = "admin-login.html";
}
