// Firebase Config (from your console)
var firebaseConfig = {
    apiKey: "AIzaSyDDac9PZf-nf1uxeE3ci2TDSZyrfgQiNEY",
    authDomain: "ideathine-project.firebaseapp.com",
    projectId: "ideathine-project",
    // correct storageBucket host (use appspot.com)
    storageBucket: "ideathine-project.firebasestorage.app",
    messagingSenderId: "649477800120",
    appId: "1:649477800120:web:5f5419089a199af61bb44d"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize Firestore
var db = firebase.firestore();

// Initialize Auth (optional anonymous sign-in to satisfy Firestore rules that require auth)

