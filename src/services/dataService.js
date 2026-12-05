import {
  collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where,
  writeBatch,
} from 'firebase/firestore';
import { cloudEnabled, db } from '../firebase.js';

const collections = new Set(['users', 'students', 'faculty', 'subjects']);

function requireCloud() {
  if (!cloudEnabled || !db) {
    throw new Error('Firebase is not configured. CloudAttend data is unavailable until an administrator configures Firebase.');
  }
}

function asRecords(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

async function getCollection(name, ...constraints) {
  const snapshot = await getDocs(query(collection(db, name), ...constraints));
  return asRecords(snapshot);
}

async function getAttendanceForSubjects(subjects) {
  const results = await Promise.all(subjects.map((subject) =>
    getCollection('attendance', where('subjectId', '==', subject.id))));
  return results.flat();
}

export async function loadData(user) {
  requireCloud();
  if (!user?.uid || !['admin', 'faculty', 'student'].includes(user.role)) {
    throw new Error('A valid authenticated CloudAttend profile is required.');
  }

  if (user.role === 'admin') {
    const [users, students, faculty, subjects, attendance] = await Promise.all([
      getCollection('users'),
      getCollection('students'),
      getCollection('faculty'),
      getCollection('subjects'),
      getCollection('attendance'),
    ]);
    return { users, students, faculty, subjects, attendance };
  }

  if (user.role === 'faculty') {
    const assignedSubjects = await getCollection(
      'subjects',
      where('facultyId', '==', user.facultyId),
    );
    const [students, faculty, attendance] = await Promise.all([
      getCollection('students'),
      getAttendanceForSubjects(assignedSubjects),
    ]);
    return { users: [], students, faculty: [], subjects: assignedSubjects, attendance };
  }

  const [studentSnapshot, attendance] = await Promise.all([
    getDoc(doc(db, 'students', user.studentId)),
    getCollection('attendance', where('studentId', '==', user.studentId)),
  ]);
  if (!studentSnapshot.exists() || studentSnapshot.data().userId !== user.uid) {
    throw new Error('Your student record is not linked to this account. Contact your university administrator.');
  }
  const student = { id: studentSnapshot.id, ...studentSnapshot.data() };
  const subjectsById = new Map();
  for (const record of attendance) {
    if (record.subjectId) {
      subjectsById.set(record.subjectId, {
        id: record.subjectId,
        name: record.subjectName || record.subjectId,
        code: record.subjectCode || '',
      });
    }
  }
  return { users: [], students: [student], faculty: [], subjects: [...subjectsById.values()], attendance };
}

export async function saveRecord(type, value, id) {
  requireCloud();
  if (!collections.has(type)) throw new Error('This record type cannot be managed.');
  const recordId = id || value?.id;
  if (!recordId || typeof recordId !== 'string') throw new Error('A valid record ID is required.');
  if (!value || typeof value !== 'object') throw new Error('A valid record is required.');
  const { id: ignoredId, ...record } = value;
  await setDoc(doc(db, type, recordId), record, { merge: true });
  return { id: recordId, ...record };
}

export async function removeRecord(type, id) {
  requireCloud();
  if (!collections.has(type)) throw new Error('This record type cannot be deleted.');
  if (!id || typeof id !== 'string') throw new Error('A valid record ID is required.');
  await deleteDoc(doc(db, type, id));
}

export async function saveAttendance(records) {
  requireCloud();
  if (!Array.isArray(records) || !records.length) throw new Error('Select at least one attendance record to save.');

  const seen = new Set();
  for (const record of records) {
    if (!record?.studentId || !record.subjectId || !record.date || !['present', 'absent'].includes(record.status)) {
      throw new Error('An attendance record is missing required fields.');
    }
    const expectedId = `${record.studentId}_${record.subjectId}_${record.date}`;
    if (record.id !== expectedId || seen.has(expectedId)) {
      throw new Error('Attendance contains a duplicate or invalid student, subject, and date record.');
    }
    seen.add(expectedId);
  }

  const batch = writeBatch(db);
  for (const record of records) {
    const { id, ...data } = record;
    batch.set(doc(db, 'attendance', id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  }
  await batch.commit();
}
