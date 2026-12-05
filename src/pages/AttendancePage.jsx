import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, CheckCheck, Download, Search, Users } from 'lucide-react';
import { useData } from '../context/DataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import AttendanceTable from '../components/AttendanceTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { dateLabel } from '../utils/attendance.js';

function exportCsv(records) {
  const rows = [['Student', 'Roll number', 'Subject', 'Date', 'Status'], ...records.map((item) => [item.studentName, item.rollNo, item.subjectName, item.date, item.status])];
  const content = rows.map((row) => row.map((cell) => `"${String(cell || '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  link.download = 'cloudattend-report.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function AttendancePage({ historyOnly = false }) {
  const { user } = useAuth();
  const { students, subjects, attendance, saveMarks, loading } = useData();
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!subjectId && subjects.length) setSubjectId(subjects[0].id);
  }, [subjectId, subjects]);
  const selectedSubject = subjects.find((subject) => subject.id === subjectId);
  const existing = useMemo(() => attendance.filter((item) => item.subjectId === subjectId && item.date === date), [attendance, subjectId, date]);
  const markByStudent = useMemo(() => Object.fromEntries(existing.map((record) => [record.studentId, record.status])), [existing]);
  const roster = students.filter((student) => [student.name, student.rollNo, student.email].join(' ').toLowerCase().includes(search.toLowerCase()));
  const isFaculty = user.role === 'faculty' && !historyOnly;

  async function saveAttendanceForClass() {
    setSaving(true);
    setFeedback('');
    try {
      const records = students.map((student) => {
        const status = marks[student.id] || markByStudent[student.id] || 'absent';
        return {
          id: `${student.id}_${subjectId}_${date}`,
          studentId: student.id,
          studentUserId: student.userId || (student.id === 'stu-01' ? 'demo-student' : ''),
          studentName: student.name,
          rollNo: student.rollNo,
          subjectId,
          subjectName: selectedSubject.name,
          subjectCode: selectedSubject.code,
          date,
          status,
          markedBy: user.uid,
        };
      });
      await saveMarks(records);
      setMarks({});
      setFeedback(`Attendance saved for ${records.length} students.`);
    } catch (error) {
      setFeedback(error.message || 'Could not save attendance.');
    } finally {
      setSaving(false);
    }
  }

  const historyRecords = useMemo(() => {
    if (user.role !== 'faculty') return [...attendance].sort((a, b) => b.date.localeCompare(a.date));
    const assigned = new Set(subjects.map((subject) => subject.id));
    return attendance.filter((record) => assigned.has(record.subjectId)).sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, subjects, user.role]);
  const filteredHistoryRecords = historyRecords.filter((item) => `${item.studentName} ${item.subjectName} ${item.rollNo}`.toLowerCase().includes(search.toLowerCase()));

  if (historyOnly || user.role === 'admin') {
    return <section className="panel history-panel">
      <div className="history-toolbar"><div><div className="management-intro"><span className="management-icon"><CalendarDays size={20} /></span><div><strong>{historyRecords.length} records</strong><small>Search, review and export saved attendance.</small></div></div></div><div className="toolbar-actions"><label className="table-search"><Search size={16} /><input placeholder="Filter by student or subject" value={search} onChange={(event) => setSearch(event.target.value)} /></label><button className="secondary-button export-button" onClick={() => exportCsv(filteredHistoryRecords)} disabled={!filteredHistoryRecords.length}><Download size={16} />Export CSV</button></div></div>
      {filteredHistoryRecords.length ? <div className="table-scroll"><table className="data-table">
        <thead><tr><th>STUDENT</th><th>SUBJECT</th><th>DATE</th><th>STATUS</th></tr></thead>
        <tbody>{filteredHistoryRecords.map((item) => <tr key={item.id}><td><div className="table-person"><span className="mini-avatar">{item.studentName?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{item.studentName}</b><small>{item.rollNo}</small></span></div></td><td>{item.subjectName}</td><td>{dateLabel(item.date)}</td><td><span className={`status-badge ${item.status}`}>{item.status}</span></td></tr>)}</tbody>
      </table></div> : <EmptyState title={historyRecords.length ? 'No matching records' : 'No attendance history'} text={historyRecords.length ? 'Try another student or subject search.' : 'Records will show here after faculty mark attendance.'} />}
    </section>;
  }

  return <>
    {feedback && <div className={`feedback-banner ${feedback.startsWith('Attendance saved') ? 'success' : 'error'}`}><span>{feedback.startsWith('Attendance saved') ? '✓' : '!'}</span>{feedback}</div>}
    <section className="panel attendance-form-panel">
      <div className="panel-heading"><div><h2>Class register</h2><p>Choose a subject and date to mark student attendance.</p></div><div className="register-count"><Users size={16} />{students.length} students</div></div>
      <div className="attendance-controls">
        <label>SUBJECT<select value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setMarks({}); setFeedback(''); }}><option value="">Select subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>)}</select></label>
        <label>CLASS DATE<div className="date-input-wrap"><CalendarDays size={16} /><input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(event) => { setDate(event.target.value); setMarks({}); setFeedback(''); }} /></div></label>
        <label className="roster-search-label">FIND STUDENT<div className="table-search"><Search size={16} /><input placeholder="Name or roll number" value={search} onChange={(event) => setSearch(event.target.value)} /></div></label>
      </div>
      {subjectId && students.length ? <>
        <div className="register-summary">{existing.length ? <><CheckCheck size={16} /><b>Attendance already recorded</b><span>Changes update the existing register for this class date.</span></> : <><CalendarDays size={16} /><b>New class register</b><span>Set each student's status before saving.</span></>}</div>
        <div className="roster-list">
          <div className="roster-header"><span>STUDENT</span><span>STATUS</span></div>
          {roster.map((student) => {
            const selected = marks[student.id] || markByStudent[student.id] || 'absent';
            return <div className="roster-row" key={student.id}><div className="table-person"><span className="mini-avatar">{student.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{student.name}</b><small>{student.rollNo}</small></span></div>
              <div className="mark-actions"><button className={`mark-button present ${selected === 'present' ? 'selected' : ''}`} onClick={() => setMarks({ ...marks, [student.id]: 'present' })}><Check size={15} />Present</button><button className={`mark-button absent ${selected === 'absent' ? 'selected' : ''}`} onClick={() => setMarks({ ...marks, [student.id]: 'absent' })}>Absent</button></div></div>;
          })}
          {!roster.length && <EmptyState title="No students found" text="Adjust your search to see students." />}
        </div>
        <div className="register-footer"><span>{Object.keys(marks).length} changes · {dateLabel(date)}</span><button className="primary-button" onClick={saveAttendanceForClass} disabled={saving || !roster.length || !selectedSubject}>{saving ? 'Saving…' : <><CheckCheck size={17} />Save attendance</>}</button></div>
      </> : <EmptyState title={loading ? 'Loading class roster' : 'Select a subject'} text={loading ? 'Loading your available students and subjects.' : 'Choose a subject above to start taking attendance.'} />}
    </section>
  </>;
}
