import { useState } from 'react';
import { supabase } from '../utils/supabaseClient';
import { LogIn, UserPlus, Ship, ShieldAlert, Mail, Lock, CheckCircle } from 'lucide-react';

export default function Auth({ onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        
        // Supabase sends a confirmation email by default unless configured otherwise
        if (data?.user && data.session === null) {
          setSuccessMsg('Registration successful! Please check your email for a confirmation link.');
        } else {
          setSuccessMsg('Registration successful! Logging you in...');
          if (onAuthSuccess && data.session) {
            onAuthSuccess(data.session.user);
          }
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        
        if (onAuthSuccess && data.session) {
          onAuthSuccess(data.session.user);
        }
      }
    } catch (err) {
      setError(err.message || 'An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.authContainer} className="animate-fade-in">
      <div style={styles.authCard} className="glass-panel">
        <div style={styles.header}>
          <div style={styles.logoContainer}>
            <Ship size={36} color="#00f2fe" style={styles.logoIcon} />
            <h1 style={styles.title} className="gradient-text">ShipTrack</h1>
          </div>
          <p style={styles.subtitle}>Logistics Shipment Tracking Portal</p>
        </div>

        <form onSubmit={handleAuth} style={styles.form}>
          {error && (
            <div style={styles.alertError}>
              <ShieldAlert size={18} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div style={styles.alertSuccess}>
              <CheckCircle size={18} />
              <span>{successMsg}</span>
            </div>
          )}

          <div style={styles.inputGroup}>
            <label htmlFor="email">Work Email</label>
            <div style={styles.inputWrapper}>
              <Mail size={18} style={styles.inputIcon} />
              <input
                id="email"
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={styles.inputWithIcon}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label htmlFor="password">Password</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} style={styles.inputIcon} />
              <input
                id="password"
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={styles.inputWithIcon}
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary" style={styles.submitBtn}>
            {loading ? (
              <span style={styles.spinner}></span>
            ) : isSignUp ? (
              <>
                <UserPlus size={18} /> Create Account
              </>
            ) : (
              <>
                <LogIn size={18} /> Sign In
              </>
            )}
          </button>
        </form>

        <div style={styles.toggleContainer}>
          <p style={styles.toggleText}>
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}
            <button
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError(null);
                setSuccessMsg(null);
              }}
              style={styles.toggleBtn}
            >
              {isSignUp ? 'Sign In' : 'Sign Up'}
            </button>
          </p>
        </div>

        {/* Demo Credentials Notice */}
        <div style={styles.demoBox}>
          <p style={styles.demoTitle}>💡 Setup Tip</p>
          <p style={styles.demoText}>
            If this is your first time, click **Sign Up** to create an account, or use existing Supabase accounts. Be sure to run the SQL schema script in your Supabase dashboard to enable data tracking!
          </p>
        </div>
      </div>
    </div>
  );
}

const styles = {
  authContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    padding: '20px',
  },
  authCard: {
    width: '100%',
    maxWidth: '420px',
    padding: '40px 30px',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  header: {
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  logoContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
  },
  logoIcon: {
    filter: 'drop-shadow(0 0 8px rgba(0, 242, 254, 0.4))',
  },
  title: {
    fontSize: '2.25rem',
    fontWeight: '800',
    letterSpacing: '-0.02em',
  },
  subtitle: {
    color: 'var(--text-secondary)',
    fontSize: '0.9rem',
    fontWeight: '500',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: '14px',
    color: 'var(--text-muted)',
    pointerEvents: 'none',
  },
  inputWithIcon: {
    paddingLeft: '44px',
  },
  submitBtn: {
    width: '100%',
    height: '46px',
    marginTop: '8px',
  },
  toggleContainer: {
    textAlign: 'center',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
  },
  toggleText: {
    display: 'inline-flex',
    gap: '6px',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-primary)',
    fontWeight: '600',
    cursor: 'pointer',
    padding: '0',
    fontFamily: 'inherit',
    textDecoration: 'underline',
  },
  alertError: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '8px',
    color: 'var(--color-danger)',
    fontSize: '0.85rem',
    lineHeight: '1.4',
  },
  alertSuccess: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid rgba(16, 185, 129, 0.3)',
    borderRadius: '8px',
    color: 'var(--color-success)',
    fontSize: '0.85rem',
    lineHeight: '1.4',
  },
  spinner: {
    width: '20px',
    height: '20px',
    border: '2px solid rgba(6, 9, 19, 0.3)',
    borderTop: '2px solid #060913',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  demoBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    border: '1px dashed var(--border-light)',
    borderRadius: '8px',
    padding: '14px',
    fontSize: '0.78rem',
    color: 'var(--text-muted)',
    lineHeight: '1.5',
  },
  demoTitle: {
    fontWeight: '600',
    color: 'var(--text-secondary)',
    marginBottom: '4px',
  },
  demoText: {
    margin: '0',
  }
};
