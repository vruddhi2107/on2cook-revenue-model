import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Eye, EyeOff, BarChart3, Zap, Shield, RefreshCw } from 'lucide-react';

export default function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ email: '', password: '', fullName: '', confirmPassword: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mode === 'register') {
        if (form.password !== form.confirmPassword) {
          toast.error('Passwords do not match');
          return;
        }
        if (form.password.length < 8) {
          toast.error('Password must be at least 8 characters');
          return;
        }
        const { error } = await register(form.email, form.password, form.fullName);
        if (error) { toast.error(error.message); return; }
        toast.success('Account created! Check your email to confirm.');
      } else {
        const { error } = await login(form.email, form.password);
        if (error) { toast.error('Invalid credentials. Please try again.'); return; }
        toast.success('Welcome back!');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg-base)' }}>
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0d1526 0%, #0a1830 50%, #071020 100%)' }}>
        {/* Grid background */}
        <div className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: 'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
            backgroundSize: '40px 40px'
          }} />

        {/* Glow */}
        <div className="absolute top-1/3 left-1/3 w-96 h-96 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #f5a623 0%, transparent 70%)', transform: 'translate(-50%,-50%)' }} />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--accent)', boxShadow: '0 0 20px rgba(245,166,35,0.4)' }}>
              <BarChart3 size={18} style={{ color: '#070c18' }} />
            </div>
            <span className="text-xl font-bold" style={{ fontFamily: 'Syne, sans-serif', color: 'var(--text-primary)' }}>
              DataPortal
            </span>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Live Excel Intelligence Platform</p>
        </div>

        <div className="relative z-10 space-y-8">
          <div>
            <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '2.8rem', lineHeight: 1.1, color: 'var(--text-primary)', fontWeight: 800 }}>
              Your Excel,<br />
              <span style={{ color: 'var(--accent)' }}>Now Live.</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Upload your spreadsheets, keep all formulas intact, and collaborate in real-time. Changes cascade instantly across every tab.
            </p>
          </div>

          <div className="space-y-4">
            {[
              { icon: Zap, label: 'Live Formula Engine', desc: 'All Excel formulas recalculate instantly' },
              { icon: Shield, label: 'Enterprise Security', desc: 'Row-level security with Supabase Auth' },
              { icon: RefreshCw, label: 'Real-time Sync', desc: 'Changes sync across sessions live' },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{ background: 'var(--accent-dim)', border: '1px solid rgba(245,166,35,0.2)' }}>
                  <Icon size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div>
                  <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{label}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs" style={{ color: 'var(--text-muted)' }}>
          © 2025 DataPortal. All data encrypted at rest.
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md animate-slide-up">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--accent)' }}>
              <BarChart3 size={16} style={{ color: '#070c18' }} />
            </div>
            <span className="text-lg font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>DataPortal</span>
          </div>

          <div className="mb-8">
            <h2 style={{ fontFamily: 'Syne, sans-serif', fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {mode === 'login'
                ? 'Access your DataPortal workspace'
                : 'Set up your secure workspace'}
            </p>
          </div>

          {/* Toggle */}
          <div className="flex rounded-lg p-1 mb-8" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
            {['login', 'register'].map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className="flex-1 py-2 rounded-md text-sm font-medium transition-all duration-200"
                style={{
                  background: mode === m ? 'var(--accent)' : 'transparent',
                  color: mode === m ? '#070c18' : 'var(--text-muted)',
                  fontWeight: mode === m ? 600 : 400,
                }}>
                {m === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Full Name
                </label>
                <input className="input-field" name="fullName" type="text"
                  placeholder="Your name" value={form.fullName}
                  onChange={handleChange} required={mode === 'register'} />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Email Address
              </label>
              <input className="input-field" name="email" type="email"
                placeholder="you@company.com" value={form.email}
                onChange={handleChange} required autoComplete="email" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Password
              </label>
              <div className="relative">
                <input className="input-field" name="password"
                  type={showPwd ? 'text' : 'password'}
                  placeholder={mode === 'register' ? 'Min. 8 characters' : 'Your password'}
                  value={form.password} onChange={handleChange} required
                  style={{ paddingRight: '44px' }} />
                <button type="button" onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}>
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Confirm Password
                </label>
                <input className="input-field" name="confirmPassword"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="Repeat password" value={form.confirmPassword}
                  onChange={handleChange} required={mode === 'register'} />
              </div>
            )}

            <button type="submit" className="btn-primary w-full justify-center mt-6"
              disabled={loading}
              style={{ opacity: loading ? 0.7 : 1, cursor: loading ? 'wait' : 'pointer' }}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : mode === 'login' ? 'Sign In to Portal' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
            {mode === 'login'
              ? "Don't have an account? "
              : 'Already have an account? '}
            <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              style={{ color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
              {mode === 'login' ? 'Register here' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
