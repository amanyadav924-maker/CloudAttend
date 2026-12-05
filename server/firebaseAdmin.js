import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let firebaseAdmin;

function getServiceAccount() {
  const serviceAccountJson = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  let serviceAccount;

  if (serviceAccountJson) {
    try {
      serviceAccount = JSON.parse(serviceAccountJson);
    } catch {
      const error = new Error('Firebase Admin service account configuration is invalid.');
      error.statusCode = 503;
      error.code = 'registration/service-unavailable';
      throw error;
    }
    if (!serviceAccount || typeof serviceAccount !== 'object' || Array.isArray(serviceAccount)) {
      const error = new Error('Firebase Admin service account configuration is invalid.');
      error.statusCode = 503;
      error.code = 'registration/service-unavailable';
      throw error;
    }
  } else {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    if (!projectId && !clientEmail && !privateKey) {
      const error = new Error('Firebase Admin service account is not configured.');
      error.statusCode = 503;
      error.code = 'registration/service-unavailable';
      throw error;
    }
    serviceAccount = {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey,
    };
  }

  if (
    typeof serviceAccount.project_id !== 'string' ||
    !serviceAccount.project_id.trim() ||
    typeof serviceAccount.client_email !== 'string' ||
    !serviceAccount.client_email.trim() ||
    typeof serviceAccount.private_key !== 'string' ||
    !serviceAccount.private_key.trim()
  ) {
    const error = new Error('Firebase Admin service account configuration is incomplete.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }

  return {
    ...serviceAccount,
    private_key: serviceAccount.private_key.replace(/\\n/g, '\n'),
  };
}

export function getFirebaseAdmin() {
  if (firebaseAdmin) return firebaseAdmin;
  const serviceAccount = getServiceAccount();
  try {
    const app = getApps().find((candidate) => candidate.name === 'cloudattend-admin');
    const adminApp = app || initializeApp(
      { credential: cert(serviceAccount) },
      'cloudattend-admin',
    );
    firebaseAdmin = { auth: getAuth(adminApp), db: getFirestore(adminApp) };
    return firebaseAdmin;
  } catch {
    const error = new Error('Firebase Admin credentials could not be initialized. Check the service-account JSON and project.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }
}
