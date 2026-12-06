import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let firebaseAdmin;

function invalidServiceAccount() {
  const error = new Error('Firebase Admin service account configuration is invalid.');
  error.statusCode = 503;
  error.code = 'registration/service-unavailable';
  return error;
}

function decodeServiceAccountBase64(value) {
  const base64 = value.replace(/\s/g, '');
  const decoded = Buffer.from(base64, 'base64');
  const canonicalBase64 = decoded.toString('base64').replace(/=+$/, '');
  if (
    !base64 ||
    base64.length % 4 === 1 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) ||
    canonicalBase64 !== base64.replace(/=+$/, '')
  ) {
    throw invalidServiceAccount();
  }
  const json = decoded.toString('utf8');
  if (!Buffer.from(json, 'utf8').equals(decoded)) throw invalidServiceAccount();
  return json;
}

function getServiceAccount() {
  const base64ServiceAccount = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_BASE64?.trim();
  const serviceAccountJson = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT?.trim() ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  let serviceAccount;

  if (base64ServiceAccount || serviceAccountJson) {
    try {
      const decodedJson = base64ServiceAccount
        ? decodeServiceAccountBase64(base64ServiceAccount)
        : serviceAccountJson;
      serviceAccount = JSON.parse(decodedJson);
    } catch {
      throw invalidServiceAccount();
    }
    if (!serviceAccount || typeof serviceAccount !== 'object' || Array.isArray(serviceAccount)) {
      throw invalidServiceAccount();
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

  const privateKey = typeof serviceAccount.private_key === 'string'
    ? serviceAccount.private_key
      .replace(/\\r\\n/g, '\n')
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n')
      .trim()
    : '';
  if (
    typeof serviceAccount.project_id !== 'string' ||
    !serviceAccount.project_id.trim() ||
    typeof serviceAccount.client_email !== 'string' ||
    !serviceAccount.client_email.trim() ||
    !privateKey.startsWith('-----BEGIN PRIVATE KEY-----') ||
    !privateKey.endsWith('-----END PRIVATE KEY-----')
  ) {
    const error = new Error('Firebase Admin service account configuration is incomplete or has an invalid private key.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }

  return {
    ...serviceAccount,
    project_id: serviceAccount.project_id.trim(),
    client_email: serviceAccount.client_email.trim(),
    private_key: privateKey,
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
    console.error('Firebase Admin credential initialization failed:', {
      name: typeof cause?.name === 'string' ? cause.name : 'Error',
      code: typeof cause?.code === 'string' || typeof cause?.code === 'number' ? cause.code : 'unknown',
    });
    const error = new Error('Firebase Admin credentials could not be initialized. Verify that the project ID, client email, and private key belong to the same Firebase service account, then redeploy.');
    error.statusCode = 503;
    error.code = 'registration/service-unavailable';
    throw error;
  }
}
