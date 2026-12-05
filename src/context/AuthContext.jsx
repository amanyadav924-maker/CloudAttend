import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, cloudEnabled, db } from '../firebase.js';
import { demoUsers } from '../services/demoData.js';

const AuthContext = createContext(null);
const SESSION_KEY = 'cloudattend.session';
const validRoles = new Set(['admin', 'faculty', 'student']);

function cachedDemoSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

async function loadCloudProfile(firebaseUser) {
  const profile = await getDoc(doc(db, 'users', firebaseUser.uid));
  if (!profile.exists()) {
    throw new Error('Your account has no CloudAttend role profile. Ask an administrator to provision it.');
  }
  const data = profile.data();
  if (!validRoles.has(data.role) || typeof data.name !== 'string' || !data.name.trim()) {
    throw new Error('Your CloudAttend role profile is invalid. Ask an administrator to review it.');
  }
  if ((data.role === 'student' && typeof data.studentId !== 'string') ||
    (data.role === 'faculty' && typeof data.facultyId !== 'string')) {
    throw new Error('Your CloudAttend profile is missing its student or faculty record link. Ask an administrator to review it.');
  }
  return { ...data, uid: firebaseUser.uid, email: firebaseUser.email || data.email || '' };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => cloudEnabled ? null : cachedDemoSession());
  const [busy, setBusy] = useState(cloudEnabled);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!cloudEnabled) return undefined;
    let active = true;
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      const currentGeneration = ++generation;
      if (!firebaseUser) {
        setUser(null);
        setBusy(false);
        return;
      }

      setBusy(true);
      try {
        const profile = await loadCloudProfile(firebaseUser);
        if (active && currentGeneration === generation) {
          setUser(profile);
          setError('');
        }
      } catch (cause) {
        let message = cause.message || 'Unable to load your CloudAttend account.';
        if (active && currentGeneration === generation) {
          setUser(null);
          setError(message);
        }
        if (auth.currentUser?.uid === firebaseUser.uid) {
          try {
            await signOut(auth);
          } catch (signOutError) {
            message += ` Sign-out also failed: ${signOutError.message || 'please reload the page.'}`;
            if (active) setError(message);
          }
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
    if (!cloudEnabled) return false;
    setBusy(true);
    setError('');
    let signedInUid = '';
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      signedInUid = credential.user.uid;
      const next = await loadCloudProfile(credential.user);
      setUser(next);
      return true;
    } catch (cause) {
      let message = cause.code === 'auth/invalid-credential' || cause.code === 'auth/user-not-found'
        ? 'Email or password is incorrect.'
        : cause.message || 'Unable to sign in right now.';
      if (signedInUid && auth.currentUser?.uid === signedInUid) {
        try {
          await signOut(auth);
        } catch (signOutError) {
          message += ` Sign-out also failed: ${signOutError.message || 'please reload the page.'}`;
        }
      }
      setError(message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function loginDemo(role) {
    if (cloudEnabled) return;
    const next = demoUsers[role];
    if (!next) return;
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setError('');
    setUser(next);
  }

  async function logout() {
    if (cloudEnabled && auth.currentUser) await signOut(auth);
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }

  const value = useMemo(() => ({
    user, busy, error, cloudEnabled, login, loginDemo, logout,
    clearError: () => setError(''),
  }), [user, busy, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
