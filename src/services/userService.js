import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword, deleteUser, getAuth, sendEmailVerification, signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { cloudEnabled, db, firebaseConfig } from '../firebase.js';

function uniqueAppName() {
  const suffix = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `cloudattend-user-provisioner-${suffix}`;
}

export async function provisionUser({ name, email, password, role, studentId, facultyId }) {
  if (!cloudEnabled) throw new Error('Firebase is not configured. User accounts cannot be provisioned.');
  if (!['admin', 'faculty', 'student'].includes(role)) throw new Error('Choose a valid user role.');
  if (!name?.trim()) throw new Error("Enter the user's name.");
  if (!email?.trim()) throw new Error("Enter the user's email address.");
  if (!password || password.length < 8) throw new Error('The temporary password must be at least 8 characters.');
  if (role === 'student' && !studentId) throw new Error('Select a student record for this account.');
  if (role === 'faculty' && !facultyId) throw new Error('Select a faculty record for this account.');

  const secondaryApp = initializeApp(firebaseConfig, uniqueAppName());
  const secondaryAuth = getAuth(secondaryApp);
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(secondaryAuth, email.trim().toLowerCase(), password);
    const profile = {
      uid: credential.user.uid,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      createdAt: serverTimestamp(),
      ...(role === 'student' ? { studentId, emailVerified: false } : {}),
      ...(role === 'faculty' ? { facultyId } : {}),
    };
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', credential.user.uid), profile);
    if (role === 'student') {
      batch.set(doc(db, 'students', studentId), { userId: credential.user.uid }, { merge: true });
    }
    if (role === 'faculty') {
      batch.set(doc(db, 'faculty', facultyId), { userId: credential.user.uid }, { merge: true });
    }
    await batch.commit();
    if (role === 'student') {
      try {
        await sendEmailVerification(credential.user);
      } catch {
        return { id: credential.user.uid, ...profile, emailVerificationSent: false };
      }
    }
    return {
      id: credential.user.uid,
      ...profile,
      ...(role === 'student' ? { emailVerificationSent: true } : {}),
    };
  } catch (cause) {
    if (credential) {
      try {
        await deleteUser(credential.user);
      } catch (rollbackError) {
        throw new Error(`${cause.message || 'Could not provision the account.'} Account cleanup also failed: ${rollbackError.message || 'remove the unlinked Firebase Authentication account manually.'}`);
      }
    }
    throw cause;
  } finally {
    try {
      await signOut(secondaryAuth);
    } finally {
      await deleteApp(secondaryApp);
    }
  }
}
