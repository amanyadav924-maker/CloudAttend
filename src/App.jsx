import { useEffect, useState } from 'react';
import DashboardLayout from './components/DashboardLayout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useData } from './context/DataContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import ManagementPage from './pages/ManagementPage.jsx';
import AttendancePage from './pages/AttendancePage.jsx';
import StudentHistoryPage from './pages/StudentHistoryPage.jsx';
import UsersPage from './pages/UsersPage.jsx';

export default function App() {
  const { user, logout, cloudEnabled } = useAuth();
  const { error, loading } = useData();
  const [active, setActive] = useState('overview');
  useEffect(() => setActive('overview'), [user?.uid]);
  if (!user) return <LoginPage />;

  let page;
  if (active === 'overview') page = <OverviewPage onNavigate={setActive} />;
  else if (['students', 'faculty', 'subjects'].includes(active) && user.role === 'admin') page = <ManagementPage type={active} />;
  else if (active === 'users' && user.role === 'admin') page = <UsersPage />;
  else if (active === 'attendance' && user.role !== 'student') page = <AttendancePage />;
  else if (active === 'history' && user.role === 'student') page = <StudentHistoryPage />;
  else if (active === 'history' || (active === 'attendance' && user.role === 'admin')) page = <AttendancePage historyOnly />;
  else page = <OverviewPage onNavigate={setActive} />;

  return <DashboardLayout user={user} active={active} onNavigate={setActive} onLogout={logout} cloudMode={cloudEnabled}>
    {error && <div className="feedback-banner error"><span>!</span>{error}<button onClick={() => window.location.reload()}>Reload</button></div>}
    {loading && <div className="loading-strip"><i /> Syncing campus data…</div>}
    {page}
  </DashboardLayout>;
}
