import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, reload,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword,
  signOut, updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, cloudEnabled, db } from '../firebase.js';

const AuthContext = createContext(null);
const validRoles = new Set(['admin', 'faculty', 'student']);
const verificationRequiredCode = 'cloudattend/email-not-verified';

function makeError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function callStudentRegistrationApi(action, token, body = {}) {
  const response = await fetch('/api/student-registration', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...body }),
  });
  let result;
  try {
    const responseText = await response.text();
    result = JSON.parse(responseText);
  } catch {
    const requestId = response.headers.get('x-vercel-id');
    const requestInfo = requestId ? ` Reference: ${requestId}.` : '';
    throw makeError(
      'cloudattend/non-json-response',
      `The student registration service returned a non-JSON response (HTTP ${response.status}). Try again later or contact your administrator.${requestInfo}`,
    );
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw makeError(
      'cloudattend/invalid-response',
      `The student registration service returned an invalid response (HTTP ${response.status}).`,
    );
  }
  if (!response.ok) {
    throw makeError(result.code || 'cloudattend/registration-failed', result.error || 'Student registration failed.');
  }
  return result;
}

async function completeServerStudentRegistration(firebaseUser) {
  const token = await firebaseUser.getIdToken(true);
  return callStudentRegistrationApi('complete', token);
}

async function loadCloudProfile(firebaseUser) {
  let snapshot = await getDoc(doc(db, 'users', firebaseUser.uid));
  if (!snapshot.exists()) {
    if (!firebaseUser.emailVerified) {
      throw makeError(verificationRequiredCode, 'Verify your email address before accessing CloudAttend.');
    }
    await completeServerStudentRegistration(firebaseUser);
    snapshot = await getDoc(doc(db, 'users', firebaseUser.uid));
  }
  if (!snapshot.exists()) {
    throw new Error('Your account has no CloudAttend role profile. Ask an administrator to provision it.');
  }

  let profile = snapshot.data();
  if (!validRoles.has(profile.role) || typeof profile.name !== 'string' || !profile.name.trim()) {
    throw new Error('Your CloudAttend role profile is invalid. Ask an administrator to review it.');
  }
  if ((profile.role === 'student' && (typeof profile.studentId !== 'string' || !profile.studentId.trim())) ||
    (profile.role === 'faculty' && (typeof profile.facultyId !== 'string' || !profile.facultyId.trim()))) {
    throw new Error('Your CloudAttend profile is missing its student or faculty record link. Ask an administrator to review it.');
  }
  if (profile.role === 'student') {
    if (!firebaseUser.emailVerified) {
      throw makeError(verificationRequiredCode, 'Verify your email address before accessing CloudAttend.');
    }
    if (profile.emailVerified !== true) {
      await completeServerStudentRegistration(firebaseUser);
      snapshot = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (!snapshot.exists()) {
        throw new Error('Your student profile could not be loaded. Contact your university administrator.');
      }
      profile = snapshot.data();
    }
    if (profile.role !== 'student' || profile.emailVerified !== true) {
      throw new Error('Your student profile is not fully verified. Contact your university administrator.');
    }
    await firebaseUser.getIdToken(true);
    const studentSnapshot = await getDoc(doc(db, 'students', profile.studentId));
    if (!studentSnapshot.exists() || studentSnapshot.data().userId !== firebaseUser.uid) {
      throw new Error('Your student record is not correctly linked to this account. Contact your university administrator.');
    }
  }
  return { ...profile, uid: firebaseUser.uid, email: firebaseUser.email || profile.email || '' };
}

function registrationErrorMessage(error) {
  if (error.code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Sign in or reset your password.';
  }
  if (error.code === 'auth/weak-password') {
    return 'Choose a stronger password with at least 8 characters.';
  }
  if (error.code === 'auth/invalid-email') return 'Enter a valid university email address.';
  return error.message || 'Could not create your account.';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(cloudEnabled);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');

  useEffect(() => {
    if (!cloudEnabled) return undefined;
    let active = true;
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      const currentGeneration = ++generation;
      if (!firebaseUser) {
        setUser(null);
        setVerificationEmail('');
        setBusy(false);
        return;
      }

      setBusy(true);
      try {
        const profile = await loadCloudProfile(firebaseUser);
        if (active && currentGeneration === generation) {
          setUser(profile);
          setVerificationEmail('');
          setError('');
        }
      } catch (cause) {
        if (active && currentGeneration === generation) {
          setUser(null);
          if (cause.code === verificationRequiredCode) {
            setVerificationEmail(firebaseUser.email || '');
            setError('Verify your email address to continue. You can resend the verification email below.');
          } else {
            setError(cause.message || 'Unable to load your CloudAttend account.');
          }
        }
        if (cause.code !== verificationRequiredCode && auth.currentUser?.uid === firebaseUser.uid) {
          await signOut(auth);
        }
      } finally {
        if (active && currentGeneration === generation) setBusy(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function login(email, password) {
    if (!cloudEnabled) {
      setError('Firebase is not configured. Contact the application administrator.');
      return false;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await loadCloudProfile(credential.user);
      setUser(profile);
      setVerificationEmail('');
      return true;
    } catch (cause) {
      if (cause.code === verificationRequiredCode) {
        setVerificationEmail(auth.currentUser?.email || email.trim());
        try {
          if (auth.currentUser && !auth.currentUser.emailVerified) {
            await sendEmailVerification(auth.currentUser);
            setNotice('A verification email has been sent. Verify your email, then choose “I have verified”.');
          }
        } catch (sendError) {
          setError(`Email verification is required. Could not send the email: ${sendError.message || 'try again later.'}`);
        }
        if (!auth.currentUser || auth.currentUser.emailVerified) setError(cause.message);
      } else {
        const message = cause.code === 'auth/invalid-credential' || cause.code === 'auth/wrong-password'
          ? 'Email or password is incorrect.'
          : cause.code === 'auth/user-not-found'
            ? 'No account exists for this email address. Students can create an account from the registration page.'
            : cause.code === 'auth/too-many-requests'
              ? 'Too many sign-in attempts. Wait a few minutes and try again.'
              : cause.message || 'Unable to sign in right now.';
        if (auth.currentUser) await signOut(auth);
        setError(message);
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function registerStudent({ name, email, password, confirmPassword }) {
    if (!cloudEnabled) {
      setError('Firebase is not configured. Contact the application administrator.');
      return false;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = name.trim();
    if (!normalizedName || !normalizedEmail || !password || !confirmPassword) {
      setError('Complete every registration field.');
      return false;
    }
    if (normalizedName.length > 120) {
      setError('Your full name must be 120 characters or fewer.');
      return false;
    }
    if (password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return false;
    }
    if (auth.currentUser) {
      setError('A Firebase account is already signed in. Verify or sign out of that account before registering another.');
      return false;
    }

    setBusy(true);
    setError('');
    setNotice('');
    let credential;
    let profileCreated = false;
    let registrationStep = 'create-auth-account';
    try {
      credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      await updateProfile(credential.user, { displayName: normalizedName });
      registrationStep = 'create-firestore-profile-batch';
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', credential.user.uid), {
        uid: credential.user.uid,
        name: normalizedName,
        email: normalizedEmail,
        role: 'student',
        studentId: credential.user.uid,
        createdAt: serverTimestamp(),
        emailVerified: false,
      });
      batch.set(doc(db, 'students', credential.user.uid), {
        name: normalizedName,
        email: normalizedEmail,
        userId: credential.user.uid,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      profileCreated = true;
      setVerificationEmail(normalizedEmail);
      try {
        await sendEmailVerification(credential.user);
      } catch (sendError) {
        setError(`Your account is created and signed in, but the verification email could not be sent: ${sendError.message || 'try again below.'}`);
        return true;
      }
      setNotice('Account created and signed in. Verify your email, then choose “I have verified” to open your student dashboard.');
      return true;
    } catch (cause) {
      let message = cause.code === 'permission-denied' && registrationStep === 'create-firestore-profile-batch'
        ? 'Firestore denied the registration profile batch. Deploy the current firestore.rules to the Firebase project used by this app.'
        : registrationErrorMessage(cause);
      if (credential && !profileCreated) {
        try {
          await deleteUser(credential.user);
        } catch (rollbackError) {
          message += ` Account cleanup failed: ${rollbackError.message || 'contact your administrator before retrying.'}`;
        }
      }
      setError(message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    const currentUser = auth?.currentUser;
    if (!currentUser) {
      setError('Sign in with the account awaiting verification before requesting another email.');
      return false;
    }
    if (currentUser.emailVerified) return completeEmailVerification();
    setBusy(true);
    setError('');
    try {
      await sendEmailVerification(currentUser);
      setNotice(`A new verification email has been sent to ${currentUser.email}.`);
      return true;
    } catch (cause) {
      setError(cause.message || 'Could not resend the verification email.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function completeEmailVerification() {
    const currentUser = auth?.currentUser;
    if (!currentUser) {
      setError('Sign in again after verifying your email to continue.');
      return false;
    }
    setBusy(true);
    setError('');
    try {
      await reload(currentUser);
      if (!currentUser.emailVerified) {
        setError('Email verification is not complete yet. Open the link in your inbox, then try again.');
        return false;
      }
      const profile = await loadCloudProfile(currentUser);
      setUser(profile);
      setVerificationEmail('');
      setNotice('');
      return true;
    } catch (cause) {
      setError(cause.message || 'Could not complete student registration.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(email) {
    if (!cloudEnabled) {
      setError('Firebase is not configured. Contact the application administrator.');
      return false;
    }
    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setError('Enter your registered email address.');
      return false;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      setNotice('If an account exists for this address, password reset instructions have been sent.');
      return true;
    } catch (cause) {
      setError(cause.message || 'Could not send password reset email.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (cloudEnabled && auth.currentUser) await signOut(auth);
    setUser(null);
    setVerificationEmail('');
    setNotice('');
    setError('');
  }

  const value = useMemo(() => ({
    user,
    busy,
    error,
    notice,
    verificationEmail,
    cloudEnabled,
    login,
    registerStudent,
    resetPassword,
    resendVerification,
    completeEmailVerification,
    logout,
    clearError: () => setError(''),
  }), [user, busy, error, notice, verificationEmail]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
