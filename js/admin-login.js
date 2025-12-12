/* --------------------------------------------------
   NextXL Ideathon - Admin Login Script
   PIN Login System (Default PIN: 123456)
--------------------------------------------------- */

// Default PIN (if nothing in localStorage yet)
const DEFAULT_PIN = "123456";

// Load stored PIN or set default
let storedPin = localStorage.getItem("admin_pin");
if (!storedPin) {
    localStorage.setItem("admin_pin", DEFAULT_PIN);
    storedPin = DEFAULT_PIN;
}

// MAIN LOGIN FUNCTION
function verifyPin() {
    let enteredPin = document.getElementById("adminPin").value.trim();
    let error = document.getElementById("errorMsg");

    // Empty input check
    if (enteredPin === "") {
        error.style.display = "block";
        error.innerHTML = "Please enter the PIN.";
        return;
    }

    // Validate PIN length
    if (enteredPin.length !== 6) {
        error.style.display = "block";
        error.innerHTML = "PIN must be exactly 6 digits.";
        return;
    }

    // Check PIN
    if (enteredPin === storedPin) {
        // Store login session
        localStorage.setItem("admin_logged_in", "true");

        // Redirect to dashboard
        window.location.href = "admin-dashboard.html";
    } else {
        error.style.display = "block";
        error.innerHTML = "Invalid PIN. Try again.";
    }
}
