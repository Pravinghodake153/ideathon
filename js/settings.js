/* ===================================================
   SETTINGS LOGIC – NextXL Ideathon
=================================================== */

requireAdmin();

const SETTINGS_DOC = db.collection("settings").doc("main");
const IMGBB_API_KEY = "3d8793976481f65fd23e3e8cd76c23d9";

/* -----------------------------
   APPLY THEME ON LOAD
----------------------------- */
(function applyTheme() {
  const t = localStorage.getItem("theme") || "bright";
  document.body.classList.remove("theme-dark", "theme-mirai");
  if (t === "dark") document.body.classList.add("theme-dark");
  if (t === "mirai") document.body.classList.add("theme-mirai");
})();

/* -----------------------------
   LOAD SETTINGS
----------------------------- */
async function loadSettings() {
  const doc = await SETTINGS_DOC.get();
  if (!doc.exists) return;

  const s = doc.data();

  // site title (page header)
  if (s.siteTitle && document.getElementById("siteTitle")) {
    document.getElementById("siteTitle").value = s.siteTitle;
  }

  eventName.value = s.eventName || "";
  eventDate.value = s.eventDate || "";
  eventTime.value = s.eventTime || "";
  eventPlace.value = s.eventPlace || "";

  // load dashboard/ticket themes
  if (s.dashboardTheme && document.getElementById("dashboardThemeSelect")) {
    document.getElementById("dashboardThemeSelect").value = s.dashboardTheme;
    localStorage.setItem("dashboardTheme", s.dashboardTheme);
    // apply immediately to admin/settings UI
    document.body.classList.remove("theme-dark", "theme-mirai");
    if (s.dashboardTheme === "dark") document.body.classList.add("theme-dark");
    if (s.dashboardTheme === "mirai") document.body.classList.add("theme-light-blue");
  }
  if (s.ticketTheme && document.getElementById("ticketThemeSelect")) {
    document.getElementById("ticketThemeSelect").value = s.ticketTheme;
    localStorage.setItem("ticketTheme", s.ticketTheme);
  }
}

loadSettings();

/* -----------------------------
   SAVE EVENT DETAILS
----------------------------- */
async function saveEventDetails() {
  await SETTINGS_DOC.set({
    siteTitle: (document.getElementById("siteTitle") && document.getElementById("siteTitle").value) || "",
    eventName: eventName.value,
    eventDate: eventDate.value,
    eventTime: eventTime.value,
    eventPlace: eventPlace.value
  }, { merge: true });

  alert("Event details saved");
}

/* -----------------------------
   SAVE THEME
----------------------------- */
async function saveTheme() {
  const dash = (document.getElementById("dashboardThemeSelect") && document.getElementById("dashboardThemeSelect").value) || "bright";
  const ticket = (document.getElementById("ticketThemeSelect") && document.getElementById("ticketThemeSelect").value) || "bright";
  // persist locally and in Firestore
  localStorage.setItem("dashboardTheme", dash);
  localStorage.setItem("ticketTheme", ticket);
  try {
    await SETTINGS_DOC.set({ dashboardTheme: dash, ticketTheme: ticket }, { merge: true });
    // apply immediately to this admin page
    document.body.classList.remove("theme-dark", "theme-mirai");
    if (dash === "dark") document.body.classList.add("theme-dark");
    if (dash === "mirai") document.body.classList.add("theme-mirai");
    alert("Themes saved");
  } catch (e) {
    console.error("Failed to save themes", e);
    alert("Could not save themes. Check console.");
  }
}

/* Apply dashboard theme live preview when changing selector */
if (typeof document !== "undefined") {
  const dsel = document.getElementById("dashboardThemeSelect");
  if (dsel) {
    dsel.addEventListener("change", () => {
      const v = dsel.value;
      document.body.classList.remove("theme-dark", "theme-mirai");
      if (v === "dark") document.body.classList.add("theme-dark");
      if (v === "mirai") document.body.classList.add("theme-mirai");
    });
  }
}

/* -----------------------------
   UPLOAD TICKET WATERMARK
   (small center/logo image shown on ticket)
----------------------------- */
async function uploadTicketWatermark() {
  const file = ticketWatermarkFile.files[0];
  if (!file) return alert("Select a watermark image first");

  const fd = new FormData();
  fd.append("image", file);

  try {
    const res = await fetch(
      `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
      { method: "POST", body: fd }
    );

    const data = await res.json();
    if (!data.success) {
      alert("Watermark upload failed");
      return;
    }

    await SETTINGS_DOC.set({
      watermarkUrl: data.data.url
    }, { merge: true });

    alert("Ticket watermark updated");
  } catch (e) {
    console.error("Watermark upload error", e);
    alert("Watermark upload failed. Check console.");
  }
}
