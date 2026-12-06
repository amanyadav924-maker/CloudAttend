import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let firebaseAdmin;

function getServiceAccount() {
  const base64ServiceAccount = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_BASE64?.trim();
  const serviceAccountJson = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  let serviceAccount;

  if (base64ServiceAccount || serviceAccountJson) {
    try {
      const decodedJson = base64ServiceAccount
        ? Buffer.from(base64ServiceAccount, 'base64').toString('utf8')
        : serviceAccountJson;
      serviceAccount = JSON.parse(decodedJson);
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
      if (process.env.GOOGLE_APPLICATION_CREDENTIALS) return null;
      const error = new Error('Firebase Admin credentials are not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY, or provide FIREBASE_ADMIN_SERVICE_ACCOUNT.');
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
    private_key: serviceAccount.private_key
      .replace(/\\r\\n/g, '\n')
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n')
      .trim(),
  };
}

export function getFirebaseAdmin() {
  if (firebaseAdmin) return firebaseAdmin;
  const serviceAccount = getServiceAccount();
  try {
    const credential = serviceAccount ? cert(serviceAccount) : applicationDefault();
    const app = getApps().find((candidate) => candidate.name === 'cloudattend-admin');
    const adminApp = app || initializeApp(
      { credential },
      'cloudattend-admin',
    );
    firebaseAdmin = { auth: getAuth(adminApp), db: getFirestore(adminApp) };
    return firebaseAdmin;
  } catch (cause) {
    console.error('Firebase Admin credential initialization failed:', cause?.message || cause);
    const error = new Error('Firebase Admin credentials could not be initialized. Verify that the project ID, client email, and private key belong to the same Firebase service account, then redeploy.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }
}
