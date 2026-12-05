const pendingCollection = 'studentRegistrationPending';

class RegistrationError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function normalized(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function fail(statusCode, code, message) {
  throw new RegistrationError(statusCode, code, message);
}

async function authenticatedRequest(authorization, auth) {
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) fail(401, 'auth/unauthorized', 'Sign in to continue.');
  try {
    return await auth.verifyIdToken(match[1], true);
  } catch {
    fail(401, 'auth/unauthorized', 'Your sign-in has expired. Sign in again.');
  }
}

async function findStudentByAdmissionNumber(db, admissionNumber) {
  const matches = await db.collection('students').where('rollNo', '==', admissionNumber).get();
  if (!matches.size) {
    fail(404, 'student/not-found', 'Student record not found. Please contact your university administrator.');
  }
  if (matches.size !== 1) {
    fail(409, 'student/duplicate-record', 'More than one student record uses this admission number. Please contact your university administrator.');
  }
  return matches.docs[0];
}

function ensureStudentEmail(student, email) {
  if (normalized(student.email) !== normalized(email)) {
    fail(403, 'student/email-mismatch', 'The university email address must match the email on your student record.');
  }
}

async function stageRegistration(db, decodedToken, body, FieldValue) {
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 120) {
    fail(400, 'registration/invalid-name', 'Enter your full name.');
  }
  if (typeof body.admissionNumber !== 'string' || !body.admissionNumber.trim() || body.admissionNumber.trim().length > 80) {
    fail(400, 'registration/invalid-admission-number', 'Enter a valid university admission number.');
  }
  const email = normalized(decodedToken.email);
  if (!email) fail(400, 'registration/missing-email', 'Your Firebase account must have a valid email address.');

  const studentSnapshot = await findStudentByAdmissionNumber(db, body.admissionNumber.trim());
  const student = studentSnapshot.data();
  ensureStudentEmail(student, email);
  if (student.userId && student.userId !== decodedToken.uid) {
    fail(409, 'student/already-linked', 'This student record is already linked to another account. Contact your university administrator.');
  }

  const userRef = db.collection('users').doc(decodedToken.uid);
  const profile = await userRef.get();
  if (profile.exists) {
    fail(409, 'registration/already-provisioned', 'A CloudAttend profile already exists for this account. Sign in instead.');
  }
  const pendingRef = db.collection(pendingCollection).doc(decodedToken.uid);
  await pendingRef.set({
    uid: decodedToken.uid,
    email,
    name: body.name.trim(),
    admissionNumber: body.admissionNumber.trim(),
    studentId: studentSnapshot.id,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { message: 'Registration reserved. Verify your email to complete account setup.' };
}

async function completePendingRegistration(db, decodedToken, FieldValue) {
  if (decodedToken.email_verified !== true) {
    fail(403, 'auth/email-not-verified', 'Verify your email address before accessing CloudAttend.');
  }
  const uid = decodedToken.uid;
  const email = normalized(decodedToken.email);
  if (!email) fail(400, 'registration/missing-email', 'Your Firebase account must have a valid email address.');

  const pendingRef = db.collection(pendingCollection).doc(uid);
  const userRef = db.collection('users').doc(uid);
  const pendingSnapshot = await pendingRef.get();
  if (!pendingSnapshot.exists) {
    const userSnapshot = await userRef.get();
    if (!userSnapshot.exists || userSnapshot.data().role !== 'student' || !userSnapshot.data().studentId) {
      fail(404, 'registration/pending-not-found', 'Student registration was not found. Register using your university admission number or contact your administrator.');
    }

    const studentRef = db.collection('students').doc(userSnapshot.data().studentId);
    await db.runTransaction(async (transaction) => {
      const currentUser = await transaction.get(userRef);
      const currentStudent = await transaction.get(studentRef);
      if (!currentUser.exists || !currentStudent.exists ||
        currentUser.data().role !== 'student' ||
        currentUser.data().studentId !== studentRef.id ||
        currentStudent.data().userId !== uid) {
        fail(409, 'student/profile-link-invalid', 'Your student profile is not correctly linked. Contact your university administrator.');
      }
      if (normalized(currentUser.data().email) !== email ||
        (currentStudent.data().email && normalized(currentStudent.data().email) !== email)) {
        fail(403, 'student/email-mismatch', 'Sign in with the email address linked to your student record.');
      }
      transaction.set(userRef, { uid, email, emailVerified: true }, { merge: true });
    });
    return { message: 'Student profile verified.' };
  }

  const pending = pendingSnapshot.data();
  const studentRef = db.collection('students').doc(pending.studentId);
  await db.runTransaction(async (transaction) => {
    const currentPending = await transaction.get(pendingRef);
    const currentStudent = await transaction.get(studentRef);
    const currentUser = await transaction.get(userRef);
    if (!currentPending.exists) {
      fail(404, 'registration/pending-not-found', 'Student registration was not found. Register using your university admission number or contact your administrator.');
    }
    const activePending = currentPending.data();
    if (activePending.uid !== uid || normalized(activePending.email) !== email ||
      activePending.studentId !== pending.studentId ||
      activePending.admissionNumber !== pending.admissionNumber) {
      fail(403, 'registration/account-mismatch', 'This registration belongs to a different email account.');
    }
    const matchingStudents = await transaction.get(
      db.collection('students').where('rollNo', '==', activePending.admissionNumber),
    );
    if (!currentPending.exists || !currentStudent.exists) {
      fail(404, 'student/not-found', 'Student record not found. Please contact your university administrator.');
    }
    if (matchingStudents.size !== 1 || matchingStudents.docs[0].id !== studentRef.id) {
      fail(409, 'student/duplicate-record', 'The admission number no longer identifies one student record. Contact your university administrator.');
    }

    const student = currentStudent.data();
    if (student.rollNo !== activePending.admissionNumber) {
      fail(409, 'student/record-changed', 'The student record has changed. Contact your university administrator.');
    }
    ensureStudentEmail(student, email);
    if (student.userId && student.userId !== uid) {
      fail(409, 'student/already-linked', 'This student record is already linked to another account. Contact your university administrator.');
    }
    if (currentUser.exists && (
      currentUser.data().role !== 'student' ||
      currentUser.data().studentId !== studentRef.id ||
      normalized(currentUser.data().email) !== email
    )) {
      fail(409, 'registration/profile-exists', 'A different CloudAttend profile already exists for this account.');
    }

    transaction.set(studentRef, { userId: uid }, { merge: true });
    transaction.set(userRef, {
      uid,
      name: typeof student.name === 'string' && student.name.trim() ? student.name.trim() : activePending.name,
      email,
      role: 'student',
      studentId: studentRef.id,
      createdAt: currentUser.exists && currentUser.data().createdAt
        ? currentUser.data().createdAt
        : FieldValue.serverTimestamp(),
      emailVerified: true,
    }, { merge: true });
    transaction.delete(pendingRef);
  });
  return { message: 'Student account linked successfully.' };
}

function jsonResponse(status, body, headers = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

function methodNotAllowed() {
  return jsonResponse(405, {
    code: 'method/not-allowed',
    error: 'Use POST for student registration.',
  }, { Allow: 'POST' });
}

function requestErrorResponse(error) {
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const response = statusCode === 500
    ? { code: 'registration/internal-error', error: 'Student registration could not be completed. Please try again later.' }
    : { code: error.code || 'registration/failed', error: error.message };
  if (statusCode === 500) console.error('CloudAttend student registration failed:', error);
  return jsonResponse(statusCode, response);
}

async function handlePost(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(400, {
      code: 'request/invalid-json',
      error: 'Send a valid JSON request body.',
    });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(400, {
      code: 'request/invalid-body',
      error: 'Send a JSON object in the request body.',
    });
  }
  if (!['stage', 'complete'].includes(body.action)) {
    return jsonResponse(400, {
      code: 'registration/invalid-action',
      error: 'Unsupported student registration action.',
    });
  }

  try {
    const [{ FieldValue }, { getFirebaseAdmin }] = await Promise.all([
      import('firebase-admin/firestore'),
      import('../server/firebaseAdmin.js'),
    ]);
    const { auth, db } = getFirebaseAdmin();
    const decodedToken = await authenticatedRequest(
      request.headers.get('authorization') || '',
      auth,
    );
    let result;
    if (body.action === 'stage') {
      result = await stageRegistration(db, decodedToken, body, FieldValue);
    } else if (body.action === 'complete') {
      result = await completePendingRegistration(db, decodedToken, FieldValue);
    } else {
      result = await completePendingRegistration(db, decodedToken, FieldValue);
    }
    return jsonResponse(200, result);
  } catch (error) {
    return requestErrorResponse(error);
  }
}

export function GET() {
  return methodNotAllowed();
}

export function HEAD() {
  return methodNotAllowed();
}

export function PUT() {
  return methodNotAllowed();
}

export function PATCH() {
  return methodNotAllowed();
}

export function DELETE() {
  return methodNotAllowed();
}

export function OPTIONS() {
  return methodNotAllowed();
}

export function POST(request) {
  return handlePost(request);
}
