/**
 * auth/firebase-auth.js
 * UPSC गुरुकुल — single Firebase project
 * One registration → logged in on website + app (same domain)
 */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const FB = {
  apiKey: "AIzaSyBoPtr3d8se-fcGXkzixG8OE7dFvYjPcs4",
  authDomain: "upscstudyhub-github.firebaseapp.com",
  projectId: "upscstudyhub-github",
  storageBucket: "upscstudyhub-github.firebasestorage.app",
  messagingSenderId: "451692540885",
  appId: "1:451692540885:web:b425e85128e5de97c7c35c"
};

const app = getApps().length ? getApp() : initializeApp(FB);\nconst ACCESS_API = "https://upscgurukul-access-control.pratyushkumarswain2005.workers.dev";\nconst ACCESS_CHECK_INTERVAL = 30000;
export const auth = getAuth(app);

// Keep session across tabs/pages (and app WebView on same domain)
// Complete persistence initialisation before any page makes an auth redirect decision.
export const authReady = setPersistence(auth, browserLocalPersistence)
  .catch((error) => {
    console.warn("[UPSC Gurukul auth] Persistent storage unavailable; using Firebase fallback.", error);
  })
  .then(() => auth.authStateReady());

export {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification
};

/** Subscribe to auth state on any page */
export function watchUser(callback) {
  let unsubscribe = () => {};
  let cancelled = false;
  let interval = null;
  let checking = false;
  let lastUid = null;
  const checkedAt = new Map();
  async function verifyAccess(user, force = false) {
    if (!user || cancelled || checking) return;
    const now = Date.now();
    if (!force && now - (checkedAt.get(user.uid) || 0) < ACCESS_CHECK_INTERVAL) return;
    checking = true;
    try {
      const token = await user.getIdToken();
      const response = await fetch(ACCESS_API + "/api/access/check", {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Access status could not be verified");
      const data = await response.json();
      checkedAt.set(user.uid, Date.now());
      if (data.status === "revoked" && auth.currentUser?.uid === user.uid) {
        await signOut(auth);
        if (!cancelled) {
          callback(null);
          location.replace("/access-revoked.html");
        }
      }
    } catch (error) {
      // Do not sign users out because of a temporary network outage.
      console.warn("[UPSC Gurukul access] Status check unavailable; retrying.", error);
    } finally {
      checking = false;
    }
  }
  authReady.then(() => {
    if (cancelled) return;
    unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (cancelled) return;
      if (interval) clearInterval(interval);
      interval = null;
      lastUid = user?.uid || null;
      if (!user) { callback(null); return; }
      await verifyAccess(user, true);
      if (!cancelled && auth.currentUser?.uid === user.uid) {
        callback(user);
        interval = setInterval(() => verifyAccess(auth.currentUser), ACCESS_CHECK_INTERVAL);
      }
    });
  }).catch((error) => {
    console.error("[UPSC Gurukul auth] Could not restore authentication state.", error);
    if (!cancelled) callback(null);
  });
  return () => {
    cancelled = true;
    unsubscribe();
    if (interval) clearInterval(interval);
  };
}

/** Friendly error text for UI */
export function authErrorMessage(error) {
  const map = {
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "No account found. Please sign up.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/email-already-in-use": "This email is already registered. Please log in.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Try again later.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "auth/popup-blocked": "Allow popups and try again.",
    "auth/unauthorized-domain": "Add this domain in Firebase Authorized domains.",
    "auth/network-request-failed": "Network error. Check your connection."
  };
  return map[error?.code] || error?.message || "Authentication failed. Please try again.";
}