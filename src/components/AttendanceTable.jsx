import { dateLabel } from '../utils/attendance.js';
import EmptyState from './EmptyState.jsx';

export default function AttendanceTable({ records, showStudent = true }) {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (!sorted.length) return <EmptyState title="No attendance records" text="Saved attendance records will show up here." />;
  return (
    <div className="table-scroll"><table className="data-table">
      <thead><tr>{showStudent && <th>STUDENT</th>}<th>SUBJECT</th><th>DATE</th><th>STATUS</th></tr></thead>
      <tbody>{sorted.map((record) => <tr key={record.id}>
        {showStudent && <td><div className="table-person"><span className="mini-avatar">{(record.studentName || '?').split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{record.studentName}</b><small>{record.rollNo}</small></span></div></td>}
        <td><span className="subject-cell">{record.subjectName}</span></td><td>{dateLabel(record.date)}</td><td><span className={`status-badge ${record.status}`}>{record.status}</span></td>
      </tr>)}</tbody>
    </table></div>
  );
}
