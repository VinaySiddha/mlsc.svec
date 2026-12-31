// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth, type Auth, setPersistence, browserLocalPersistence } from "firebase/auth";

// Helper to clean surrounding quotes that might be injected during deployment
function cleanEnvVar(val: string | undefined): string | undefined {
  if (!val) return val;
  return val.trim().replace(/^["']|["']$/g, '');
}

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: cleanEnvVar(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain: cleanEnvVar(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnvVar(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnvVar(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnvVar(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnvVar(process.env.NEXT_PUBLIC_FIREBASE_APP_ID)
};

// Initialize Firebase safely
const app = !getApps().length
  ? initializeApp(firebaseConfig.projectId ? firebaseConfig : { ...firebaseConfig, projectId: 'mlsc-placeholder' })
  : getApp();

const db = getFirestore(app);
const storage = getStorage(app);

// Auth is initialized lazily and guarded to prevent crashes when Firebase keys are absent
let _auth: Auth | null = null;
function initAuth(): Auth | null {
  if (_auth) return _auth;
  if (!firebaseConfig.apiKey) return null;
  _auth = getAuth(app);
  if (typeof window !== 'undefined') {
    setPersistence(_auth, browserLocalPersistence).catch((err) => {
      console.warn("Firebase Auth persistence setup skipped:", err);
    });
  }
  return _auth;
}

const INTERNAL_OR_NON_AUTH_PROPS = new Set<string | symbol>([
  '_delegate',
  'then',
  '__esModule',
]);

const auth: Auth = new Proxy({} as Auth, {
  get(_target, prop) {
    // Avoid triggering initialization or spoofing Firebase internals / thenables / symbols
    if (typeof prop === 'symbol' || INTERNAL_OR_NON_AUTH_PROPS.has(prop)) {
      return undefined;
    }
    const instance = initAuth();
    if (!instance) {
      if (prop.startsWith('on')) return () => () => {};
      if (prop === 'signOut') return () => Promise.resolve();
      return undefined;
    }
    const value = (instance as any)[prop];
    if (typeof value === 'function') {
      return value.bind(instance);
    }
    return value;
  },
  set(_target, prop, value) {
    const instance = initAuth();
    if (instance) {
      (instance as any)[prop] = value;
    }
    return true;
  },
  has(_target, prop) {
    if (typeof prop === 'symbol' || INTERNAL_OR_NON_AUTH_PROPS.has(prop)) {
      return false;
    }
    return _auth ? prop in _auth : false;
  },
});

export { db, storage, auth };
