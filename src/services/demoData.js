const students = [
  { id: 'stu-01', name: 'Aarav Sharma', email: 'aarav@campus.edu', rollNo: 'CSE-2024-001', department: 'Computer Science', year: '2nd Year' },
  { id: 'stu-02', name: 'Ananya Patel', email: 'ananya@campus.edu', rollNo: 'CSE-2024-002', department: 'Computer Science', year: '2nd Year' },
  { id: 'stu-03', name: 'Ishaan Verma', email: 'ishaan@campus.edu', rollNo: 'CSE-2024-003', department: 'Computer Science', year: '2nd Year' },
  { id: 'stu-04', name: 'Meera Iyer', email: 'meera@campus.edu', rollNo: 'CSE-2024-004', department: 'Computer Science', year: '2nd Year' },
  { id: 'stu-05', name: 'Rohan Desai', email: 'rohan@campus.edu', rollNo: 'CSE-2024-005', department: 'Computer Science', year: '2nd Year' },
  { id: 'stu-06', name: 'Zoya Khan', email: 'zoya@campus.edu', rollNo: 'CSE-2024-006', department: 'Computer Science', year: '2nd Year' },
];

const faculty = [
  { id: 'fac-01', name: 'Dr. Priya Nair', email: 'priya.nair@campus.edu', department: 'Computer Science' },
  { id: 'fac-02', name: 'Prof. Arjun Rao', email: 'arjun.rao@campus.edu', department: 'Computer Science' },
  { id: 'fac-03', name: 'Dr. Neha Kapoor', email: 'neha.kapoor@campus.edu', department: 'Computer Science' },
];

const subjects = [
  { id: 'sub-01', name: 'Data Structures & Algorithms', code: 'CS201', facultyId: 'fac-01', facultyName: 'Dr. Priya Nair' },
  { id: 'sub-02', name: 'Database Management Systems', code: 'CS202', facultyId: 'fac-02', facultyName: 'Prof. Arjun Rao' },
  { id: 'sub-03', name: 'Computer Networks', code: 'CS203', facultyId: 'fac-03', facultyName: 'Dr. Neha Kapoor' },
  { id: 'sub-04', name: 'Web Technologies', code: 'CS204', facultyId: 'fac-01', facultyName: 'Dr. Priya Nair' },
];

function initialAttendance() {
  const records = [];
  const dates = ['2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30', '2026-12-02', '2026-12-04'];
  subjects.forEach((subject, subjectIndex) => {
    dates.forEach((date, dateIndex) => {
      students.forEach((student, studentIndex) => {
        const present = ((subjectIndex * 3 + dateIndex + studentIndex) % 7) !== 0;
        records.push({
          id: `${student.id}_${subject.id}_${date}`,
          studentId: student.id,
          studentUserId: student.userId || '',
          studentName: student.name,
          rollNo: student.rollNo,
          subjectId: subject.id,
          subjectName: subject.name,
          subjectCode: subject.code,
          date,
          status: present ? 'present' : 'absent',
          markedBy: subject.facultyId,
        });
      });
    });
  });
  return records;
}

export const demoUsers = {
  admin: { uid: 'demo-admin', name: 'Olivia Martin', email: 'admin@cloudattend.demo', role: 'admin' },
  faculty: { uid: 'fac-01', name: 'Dr. Priya Nair', email: 'priya.nair@campus.edu', role: 'faculty', facultyId: 'fac-01' },
  student: { uid: 'demo-student', name: 'Aarav Sharma', email: 'aarav@campus.edu', role: 'student', studentId: 'stu-01' },
};

export const demoSeed = {
  students,
  faculty,
  subjects,
  attendance: initialAttendance(),
  users: Object.values(demoUsers).map((user) => ({ id: user.uid, ...user })),
};
