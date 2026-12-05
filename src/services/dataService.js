import {
  addDoc, collection, deleteDoc, doc, getDocs, query, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { cloudEnabled, db } from './firebase.js';
import { demoSeed } from './demoData.js';

const STORE = 'cloudattend.demo.v1';
const collectionNames = ['users', 'students', 'faculty', 'subjects', 'attendance'];

function readDemo() {
  try {
    const stored = localStorage.getItem(STORE);
    if (stored) {
      const data = JSON.parse(stored);
      if (!Array.isArray(data.users)) {
        data.users = structuredClone(demoSeed.users);
        writeDemo(data);
      }
      return data;
    }
  } catch (error) {
    console.error('Could not read CloudAttend demo data:', error);
  }
  const fresh = structuredClone(demoSeed);
  writeDemo(fresh);
  return fresh;
}

function writeDemo(data) {
  localStorage.setItem(STORE, JSON.stringify(data));
}

async function fetchCollection(name, user) {
  let ref = collection(db, name);
  if (name === 'attendance' && user.role === 'student') {
    ref = query(ref, where('studentId', '==', user.studentId));
  }
  if (name === 'students' && user.role === 'student') {
    ref = query(ref, where('userId', '==', user.uid));
  }
  if (name === 'subjects' && user.role === 'faculty') {
    ref = query(ref, where('facultyId', '==', user.facultyId || user.uid));
  }
  const snapshot = await getDocs(ref);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function loadData(user) {
  if (!cloudEnabled) {
    const data = readDemo();
    if (user.role !== 'admin') data.users = [];
    if (user.role === 'student') {
      data.attendance = data.attendance.filter((record) => record.studentId === user.studentId);
      data.students = data.students.filter((student) => student.id === user.studentId);
    }
    if (user.role === 'faculty') {
      data.subjects = data.subjects.filter((subject) => subject.facultyId === user.facultyId);
      const subjectIds = new Set(data.subjects.map((subject) => subject.id));
      data.attendance = data.attendance.filter((record) => subjectIds.has(record.subjectId));
    }
    return data;
  }
  if (user.role === 'faculty') {
    const [students, faculty, subjects] = await Promise.all(
      ['students', 'faculty', 'subjects'].map((name) => fetchCollection(name, user)),
    );
    const attendanceBySubject = await Promise.all(subjects.map(async (subject) => {
      const snapshot = await getDocs(query(collection(db, 'attendance'), where('subjectId', '==', subject.id)));
      return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    }));
    return {
      users: [],
      students,
      faculty,
      subjects,
      attendance: attendanceBySubject.flat(),
    };
  }
  const availableCollections = user.role === 'student'
    ? ['students', 'subjects', 'attendance']
    : collectionNames;
  const entries = await Promise.all(availableCollections.map(async (name) => [name, await fetchCollection(name, user)]));
  return Object.fromEntries([...entries, ...collectionNames.filter((name) => !availableCollections.includes(name)).map((name) => [name, []])]);
}

export async function saveRecord(type, value, id) {
  if (!cloudEnabled) {
    const data = readDemo();
    const list = data[type];
    if (!list) throw new Error(`Unknown data collection: ${type}`);
    const index = list.findIndex((item) => item.id === (id || value.id));
    if (index >= 0) list[index] = { ...list[index], ...value };
    else list.push({ ...value, id: value.id || `${type}-${Date.now()}` });
    writeDemo(data);
    return list.find((item) => item.id === (id || value.id)) || list[list.length - 1];
  }
  const collectionRef = collection(db, type);
  if (id || value.id) {
    const recordId = id || value.id;
    await setDoc(doc(db, type, recordId), value, { merge: true });
    return { ...value, id: recordId };
  }
  const result = await addDoc(collectionRef, value);
  return { ...value, id: result.id };
}

export async function removeRecord(type, id) {
  if (!cloudEnabled) {
    const data = readDemo();
    data[type] = data[type].filter((item) => item.id !== id);
    if (type === 'students') data.attendance = data.attendance.filter((item) => item.studentId !== id);
    writeDemo(data);
    return;
  }
  if (type === 'students') {
    const records = await getDocs(query(collection(db, 'attendance'), where('studentId', '==', id)));
    for (let index = 0; index < records.docs.length; index += 499) {
      const batch = writeBatch(db);
      records.docs.slice(index, index + 499).forEach((record) => batch.delete(record.ref));
      if (index + 499 >= records.docs.length) batch.delete(doc(db, type, id));
      await batch.commit();
    }
    if (!records.docs.length) await deleteDoc(doc(db, type, id));
    return;
  }
  await deleteDoc(doc(db, type, id));
}

export async function saveAttendance(records) {
  if (!cloudEnabled) {
    const data = readDemo();
    records.forEach((record) => {
      const index = data.attendance.findIndex((existing) => existing.id === record.id);
      if (index >= 0) data.attendance[index] = { ...data.attendance[index], ...record };
      else data.attendance.push(record);
    });
    writeDemo(data);
    return;
  }
  await Promise.all(records.map((record) => setDoc(doc(db, 'attendance', record.id), record, { merge: true })));
}
