import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, Bar } from 'recharts';

export function AttendanceChart({ records }) {
  const grouped = records.reduce((acc, item) => {
    const day = item.date.slice(5);
    acc[day] ||= { date: day, present: 0, absent: 0 };
    acc[day][item.status] += 1;
    return acc;
  }, {});
  const data = Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  return (
    <div className="chart-area">
      {data.length ? <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <defs><linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5267e8" stopOpacity={0.19} /><stop offset="95%" stopColor="#5267e8" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="#edf0f6" vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#8b94a7', fontSize: 11 }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: '#8b94a7', fontSize: 11 }} />
          <Tooltip />
          <Area type="monotone" dataKey="present" name="Present" stroke="#5267e8" strokeWidth={2.5} fill="url(#presentFill)" />
          <Area type="monotone" dataKey="absent" name="Absent" stroke="#c4b5fd" strokeWidth={2} fill="transparent" />
        </AreaChart>
      </ResponsiveContainer> : <div className="chart-empty">Attendance trends will appear after records are saved.</div>}
    </div>
  );
}

export function SubjectChart({ rows }) {
  const data = rows.filter((item) => item.classes > 0).map((item) => ({ name: item.code || item.name, attendance: item.percentage }));
  return (
    <div className="subject-chart">
      {data.length ? <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
          <CartesianGrid stroke="#edf0f6" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#8b94a7', fontSize: 11 }} />
          <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: '#8b94a7', fontSize: 11 }} />
          <Tooltip formatter={(value) => [`${value}%`, 'Attendance']} />
          <Bar dataKey="attendance" fill="#9b8af7" radius={[5, 5, 0, 0]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer> : <div className="chart-empty">Subject attendance will appear here.</div>}
    </div>
  );
}
