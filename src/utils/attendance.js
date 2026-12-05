export function attendancePercent(records) {
  if (!records.length) return 0;
  return Math.round((records.filter((record) => record.status === 'present').length / records.length) * 100);
}

export function subjectAttendance(records, subjects) {
  return subjects.map((subject) => {
    const subjectRecords = records.filter((record) => record.subjectId === subject.id);
    return { ...subject, percentage: attendancePercent(subjectRecords), classes: subjectRecords.length };
  });
}

export function dateLabel(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
