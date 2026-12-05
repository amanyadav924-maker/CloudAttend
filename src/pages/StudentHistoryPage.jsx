import AttendanceTable from '../components/AttendanceTable.jsx';
import { useData } from '../context/DataContext.jsx';
import { attendancePercent, subjectAttendance } from '../utils/attendance.js';

export default function StudentHistoryPage() {
  const { attendance, subjects } = useData();
  const rows = subjectAttendance(attendance, subjects);
  return <>
    <div className="history-summary-grid"><div><span>ATTENDANCE RATE</span><strong>{attendancePercent(attendance)}%</strong></div><div><span>CLASSES PRESENT</span><strong>{attendance.filter((item) => item.status === 'present').length}</strong></div><div><span>CLASSES ABSENT</span><strong>{attendance.filter((item) => item.status === 'absent').length}</strong></div></div>
    <section className="panel table-panel"><div className="panel-heading"><div><h2>My attendance record</h2><p>All recorded classes, newest first</p></div></div><AttendanceTable records={attendance.slice().sort((a, b) => b.date.localeCompare(a.date))} showStudent={false} /></section>
    <section className="panel table-panel"><div className="panel-heading"><div><h2>Subject summary</h2><p>Attendance percentage by subject</p></div></div><div className="subject-summary">{rows.map((row) => <div className="subject-summary-row" key={row.id}><span><b>{row.name}</b><small>{row.code} · {row.classes} classes</small></span><div className="progress-track"><span style={{ width: `${row.percentage}%` }} /></div><strong className={row.percentage < 75 ? 'text-warning' : ''}>{row.percentage}%</strong></div>)}</div></section>
  </>;
}
