import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let firebaseAdmin;

export function getFirebaseAdmin() {
  if (firebaseAdmin) return firebaseAdmin;
  const serviceAccountJson = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT;
  if (!serviceAccountJson) {
    const error = new Error('Firebase Admin service account is not configured.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(serviceAccountJson);
  } catch {
    const error = new Error('Firebase Admin service account configuration is invalid.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }
  if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
    const error = new Error('Firebase Admin service account configuration is incomplete.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }

  try {
    const app = getApps().find((candidate) => candidate.name === 'cloudattend-admin') ||
      initializeApp({ credential: cert(serviceAccount) }, 'cloudattend-admin');
    firebaseAdmin = { auth: getAuth(app), db: getFirestore(app) };
    return firebaseAdmin;
  } catch {
    const error = new Error('Firebase Admin credentials could not be initialized. Check the service-account JSON and project.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }
}
