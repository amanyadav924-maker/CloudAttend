import { useMemo } from 'react';
import { ArrowUpRight, BookOpen, ClipboardCheck, GraduationCap, Users } from 'lucide-react';
import StatCard from '../components/StatCard.jsx';
import { AttendanceChart, SubjectChart } from '../components/Charts.jsx';
import AttendanceTable from '../components/AttendanceTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useData } from '../context/DataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { attendancePercent, subjectAttendance } from '../utils/attendance.js';

export default function OverviewPage({ onNavigate }) {
  const { user } = useAuth();
  const { students, faculty, subjects, attendance } = useData();
  const isStudent = user.role === 'student';
  const myRecords = isStudent
    ? attendance
    : user.role === 'faculty'
      ? attendance.filter((record) => subjects.some((subject) => subject.id === record.subjectId))
      : attendance;
  const mySubjects = useMemo(() => subjectAttendance(myRecords, subjects), [myRecords, subjects]);
  const overall = attendancePercent(myRecords);
  const studentOverall = attendancePercent(myRecords);

  if (isStudent) {
    return <>
      {studentOverall < 75 && <div className="warning-banner"><span>!</span><div><b>Attendance needs attention</b><p>Your attendance is below the 75% requirement. Attend upcoming classes to get back on track.</p></div></div>}
      <div className="stats-grid student-stats">
        <StatCard label="My attendance" value={`${studentOverall}%`} note="Across all subjects" icon={ClipboardCheck} tone={studentOverall < 75 ? 'orange' : 'blue'} />
        <StatCard label="Classes attended" value={String(myRecords.filter((item) => item.status === 'present').length)} note="This semester" icon={GraduationCap} tone="purple" />
        <StatCard label="Classes missed" value={String(myRecords.filter((item) => item.status === 'absent').length)} note="Keep it consistent" icon={BookOpen} tone="orange" />
      </div>
      <div className="content-grid student-content">
        <section className="panel subject-overview"><div className="panel-heading"><div><h2>Subject attendance</h2><p>Your progress by subject</p></div><button className="text-button" onClick={() => onNavigate('history')}>View history <ArrowUpRight size={15} /></button></div>
          {mySubjects.length ? <div className="student-subject-list">{mySubjects.map((subject) => <div className="student-subject" key={subject.id}><span className="subject-mark">{subject.code?.slice(0, 2)}</span><div className="student-subject-detail"><div><b>{subject.name}</b><small>{subject.classes} classes conducted</small></div><strong className={subject.percentage < 75 ? 'text-warning' : ''}>{subject.percentage}%</strong></div><div className="progress-track"><span style={{ width: `${subject.percentage}%` }} className={subject.percentage < 75 ? 'progress-warning' : ''} /></div></div>)}</div> : <EmptyState title="No subjects yet" />}
        </section>
        <section className="panel student-trend"><div className="panel-heading"><div><h2>Attendance trend</h2><p>Your recent class activity</p></div></div><AttendanceChart records={myRecords} /></section>
      </div>
      <section className="panel table-panel"><div className="panel-heading"><div><h2>Recent classes</h2><p>Your latest attendance records</p></div><button className="text-button" onClick={() => onNavigate('history')}>See all <ArrowUpRight size={15} /></button></div><AttendanceTable records={myRecords} showStudent={false} /></section>
    </>;
  }

  return <>
    <div className="welcome-banner"><div className="welcome-copy"><span className="banner-eyebrow">CAMPUS AT A GLANCE</span><h2>Good {new Date().getHours() < 12 ? 'morning' : 'afternoon'}, {user.name.split(' ')[0]} <span>✦</span></h2><p>Here’s your campus attendance snapshot for this semester.</p></div><div className="banner-graphic"><div className="banner-ring ring-a" /><div className="banner-ring ring-b" /><div className="banner-cap"><GraduationCap size={34} /></div></div></div>
    <div className="stats-grid">
      {user.role === 'admin' && <StatCard label="Total students" value={students.length.toLocaleString()} note="Enrolled this semester" icon={Users} tone="blue" />}
      {user.role === 'admin' && <StatCard label="Total faculty" value={faculty.length.toLocaleString()} note="Across departments" icon={GraduationCap} tone="purple" />}
      <StatCard label="Attendance records" value={myRecords.length.toLocaleString()} note="Classes recorded" icon={ClipboardCheck} tone="green" />
      <StatCard label="Overall attendance" value={`${overall}%`} note="Across all subjects" icon={BookOpen} tone="orange" />
    </div>
    <div className="content-grid analytics-grid">
      <section className="panel"><div className="panel-heading"><div><h2>Attendance analytics</h2><p>Daily present and absent records</p></div><span className="chart-legend"><i /> Present <i className="legend-purple" /> Absent</span></div><AttendanceChart records={myRecords} /></section>
      <section className="panel"><div className="panel-heading"><div><h2>By subject</h2><p>Attendance percentage</p></div></div><SubjectChart rows={mySubjects} /></section>
    </div>
    <section className="panel table-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Latest attendance marked across campus</p></div><button className="text-button" onClick={() => onNavigate(user.role === 'faculty' ? 'history' : 'attendance')}>View all <ArrowUpRight size={15} /></button></div><AttendanceTable records={myRecords} /></section>
  </>;
}
