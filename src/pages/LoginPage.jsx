import { useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, BookOpenCheck, Cloud, GraduationCap, MailCheck, ShieldCheck } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const {
    login, registerStudent, resetPassword, resendVerification, completeEmailVerification,
    logout, busy, error, notice, verificationEmail, cloudEnabled, clearError,
  } = useAuth();
  const [view, setView] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (view === 'login') {
      await login(email, password);
    } else if (view === 'register') {
      const created = await registerStudent({ name, email, admissionNumber, password, confirmPassword });
      if (created) setView('verify');
    } else if (view === 'reset') {
      await resetPassword(email);
    }
  }

  function changeView(nextView) {
    clearError();
    setView(nextView);
  }

  const currentView = verificationEmail ? 'verify' : view;
  const heading = {
    login: { eyebrow: 'WELCOME BACK', title: <>Sign in to your<br />workspace</>, description: 'Enter your university account details to continue.' },
    register: { eyebrow: 'STUDENT REGISTRATION', title: <>Create your<br />student account</>, description: 'Use the details on your university student record.' },
    reset: { eyebrow: 'ACCOUNT RECOVERY', title: <>Reset your<br />password</>, description: 'We’ll email you a secure password reset link.' },
    verify: { eyebrow: 'EMAIL VERIFICATION', title: <>Verify your<br />university email</>, description: `Open the verification link sent to ${verificationEmail || email}.` },
  }[currentView];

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
        <div className="login-top-note"><span className="live-dot" /> CAMPUS PORTAL <span className={`auth-mode ${cloudEnabled ? 'is-cloud' : ''}`}><Cloud size={13} />{cloudEnabled ? 'CLOUD' : 'CONFIG REQUIRED'}</span></div>
        <div className="login-form-wrap">
          <div className="login-heading"><span className="welcome-icon">{currentView === 'verify' ? <MailCheck size={22} /> : <GraduationCap size={22} />}</span><span className="eyebrow">{heading.eyebrow}</span><h2>{heading.title}</h2><p>{heading.description}</p></div>
          {!cloudEnabled && <div className="form-error config-warning" role="status">Firebase is not configured. Set the Vite Firebase environment variables and deploy the server-side Firebase Admin secret to enable real accounts.</div>}
          {currentView === 'verify' ? <div className="verify-panel">
            {notice && <div className="form-success" role="status">{notice}</div>}
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="verification-actions">
              <button className="primary-button login-submit" type="button" onClick={completeEmailVerification} disabled={!cloudEnabled || busy}>{busy ? 'Checking…' : 'I have verified'}<ArrowRight size={17} /></button>
              <button className="text-button" type="button" onClick={resendVerification} disabled={!cloudEnabled || busy}>Resend verification email</button>
              <button className="text-button" type="button" disabled={!cloudEnabled || busy} onClick={async () => { const address = verificationEmail || email; await logout(); setEmail(address); changeView('reset'); }}>Forgot password?</button>
              <button className="text-button back-link" type="button" onClick={async () => { await logout(); setEmail(''); changeView('login'); }}> <ArrowLeft size={14} /> Back to sign in</button>
            </div>
          </div> : <form onSubmit={submit} className="login-form">
            {currentView === 'register' && <>
              <label>Full name<input type="text" autoComplete="name" placeholder="Your full name" value={name} onChange={(event) => setName(event.target.value)} required disabled={!cloudEnabled} /></label>
            </>}
            <label>University email address<input type="email" autoComplete="email" placeholder="you@university.edu" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={!cloudEnabled} /></label>
            {currentView === 'register' && <label>Admission number / Student ID<input type="text" autoComplete="off" placeholder="Your university admission number" value={admissionNumber} onChange={(event) => setAdmissionNumber(event.target.value)} required disabled={!cloudEnabled} /></label>}
            {currentView !== 'reset' && <label>Password<input type="password" autoComplete={currentView === 'register' ? 'new-password' : 'current-password'} placeholder={currentView === 'register' ? 'At least 8 characters' : 'Enter your password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={currentView === 'register' ? 8 : undefined} required disabled={!cloudEnabled} /></label>}
            {currentView === 'register' && <label>Confirm password<input type="password" autoComplete="new-password" placeholder="Enter your password again" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required disabled={!cloudEnabled} /></label>}
            {notice && <div className="form-success" role="status">{notice}</div>}
            {error && <div className="form-error" role="alert">{error}</div>}
            {currentView === 'login' && <button className="text-button forgot-link" type="button" onClick={() => changeView('reset')}>Forgot password?</button>}
            <button className="primary-button login-submit" type="submit" disabled={!cloudEnabled || busy}>{busy ? 'Please wait…' : currentView === 'login' ? 'Sign in' : currentView === 'register' ? 'Create account' : 'Send reset link'}<ArrowRight size={17} /></button>
            <div className="auth-switch">
              {currentView === 'login' ? <>New student? <button type="button" onClick={() => changeView('register')}>Create an account</button></> :
                currentView === 'register' ? <>Already registered? <button type="button" onClick={() => changeView('login')}>Sign in</button></> :
                  <>Remembered your password? <button type="button" onClick={() => changeView('login')}>Sign in</button></>}
            </div>
          </form>}
          <p className="login-foot"><ShieldCheck size={14} /> Your campus data is private and secure.</p>
        </div>
      </section>
    </main>
  );
}
