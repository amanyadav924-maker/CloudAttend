import { useState } from 'react';
import { ArrowRight, BarChart3, BookOpenCheck, Cloud, GraduationCap, ShieldCheck, UserRound } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login, loginDemo, busy, error, cloudEnabled } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function submit(event) {
    event.preventDefault();
    await login(email, password);
  }

  return (
    <main className="login-page">
      <section className="login-showcase">
        <div className="showcase-orb orb-one" /><div className="showcase-orb orb-two" />
        <div className="showcase-content">
          <Logo />
          <div className="showcase-copy"><span className="eyebrow"><span /> SMARTER CAMPUS, SIMPLER DAYS</span><h1>Attendance,<br /><em>made clear.</em></h1><p>A calmer way to stay connected to every class, every student, and every milestone.</p>
            <div className="feature-mini"><span className="feature-mini-icon"><BarChart3 size={18} /></span><span><b>One clear view</b><small>Insights that keep your campus moving forward.</small></span></div>
          </div>
          <div className="showcase-bottom"><span>© 2026 CloudAttend</span><span>Built for better learning</span></div>
        </div>
        <div className="floating-card"><div className="floating-head"><span className="floating-icon"><BookOpenCheck size={16} /></span><span><b>Today’s attendance</b><small>All classes</small></span><span className="floating-dots">•••</span></div><strong>92.8%</strong><div className="floating-meter"><span /></div><small className="floating-caption">Looking good this week <i>↗</i></small></div>
      </section>
      <section className="login-panel">
        <div className="login-top-note"><span className="live-dot" /> CAMPUS PORTAL <span className={`auth-mode ${cloudEnabled ? 'is-cloud' : ''}`}><Cloud size={13} />{cloudEnabled ? 'CLOUD' : 'DEMO'}</span></div>
        <div className="login-form-wrap">
          <div className="login-heading"><span className="welcome-icon"><GraduationCap size={22} /></span><span className="eyebrow">WELCOME BACK</span><h2>Sign in to your<br />workspace</h2><p>Enter your university account details to continue.</p></div>
          <form onSubmit={submit} className="login-form">
            <label>Email address<input type="email" placeholder="you@university.edu" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={!cloudEnabled} /></label>
            <label>Password<input type="password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={!cloudEnabled} /></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="primary-button login-submit" type="submit" disabled={!cloudEnabled || busy}>{busy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
          </form>
          {!cloudEnabled && <>
            <div className="login-divider"><span /> <small>QUICK ACCESS · DEMO MODE <span className="demo-tag">LOCAL</span></small> <span /></div>
            <div className="demo-roles">
              <button onClick={() => loginDemo('admin')}><span className="demo-role-icon admin"><ShieldCheck size={16} /></span><span><b>Admin</b><small>Full campus access</small></span><ArrowRight size={15} /></button>
              <button onClick={() => loginDemo('faculty')}><span className="demo-role-icon faculty"><UserRound size={16} /></span><span><b>Faculty</b><small>Manage your classes</small></span><ArrowRight size={15} /></button>
              <button onClick={() => loginDemo('student')}><span className="demo-role-icon student"><GraduationCap size={16} /></span><span><b>Student</b><small>View your attendance</small></span><ArrowRight size={15} /></button>
            </div>
          </>}
          <p className="login-foot"><ShieldCheck size={14} /> Your campus data is private and secure.</p>
        </div>
      </section>
    </main>
  );
}
