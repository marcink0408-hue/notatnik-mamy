import {
  initializeApp,
  type FirebaseOptions,
} from "firebase/app";

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyPLACEHOLDER",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    "notatnik-mamy.firebaseapp.com",
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    "https://notatnik-mamy-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || "notatnik-mamy",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    "notatnik-mamy.appspot.com",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID || "1:123456789:web:abcdef",
};

let app: any = null;

export function getFirebaseApp(): any {
  if (!app) {
    app = initializeApp(firebaseConfig);
  }
  return app;
}

export { firebaseConfig };
