import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck, TrainFront, User } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/StatusUI';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('admin@railguard.io');
  const [password, setPassword] = useState('Admin@123');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Operations');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get('/auth/demo-accounts').then((r) => setDemoAccounts(r.data)).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ email, password, fullName, department });
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed. Check credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Left Command Info Panel */}
        <div className="p-8 bg-gradient-to-br from-[#0F172A] to-[#111827] border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 flex items-center justify-center">
                <TrainFront className="w-6 h-6 text-[#38BDF8]" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-wide">RAILGUARD 2.0</h1>
                <p className="text-xs text-[#38BDF8] uppercase tracking-wider">Operations Command Centre</p>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Intelligent Railway Safety Monitoring, Risk Assessment &amp; Predictive Maintenance Platform powered by
              Spring Boot, Isolation Forest ML, and persistent telemetry simulation.
            </p>
            <div className="space-y-2.5 text-xs text-slate-400">
              <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#22C55E]" /> Real-time 3–5s simulated corridor telemetry</div>
              <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#38BDF8]" /> Explainable health &amp; weighted risk engine</div>
              <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#F59E0B]" /> Academic simulation only · No physical railway control</div>
            </div>
          </div>

          <div className="mt-8">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">
              Quick-Fill Demo Accounts
            </div>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setEmail(acc.email);
                    setPassword(acc.password);
                  }}
                  className="text-left p-2.5 rounded-lg bg-[#1E293B] hover:bg-slate-700/70 border border-slate-700/60 transition"
                >
                  <div className="text-[11px] font-mono text-[#38BDF8] font-semibold">{acc.role}</div>
                  <div className="text-xs text-slate-200 truncate">{acc.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 flex flex-col justify-center">
          <div className="flex gap-2 mb-6 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition ${
                mode === 'login' ? 'bg-[#38BDF8] text-[#0B1120]' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition ${
                mode === 'register' ? 'bg-[#38BDF8] text-[#0B1120]' : 'text-slate-400 hover:text-white'
              }`}
            >
              Register Viewer
            </button>
          </div>

          <ErrorBanner error={error} onDismiss={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-4 mt-3">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Ananya Rao"
                      className="cmd-input w-full pl-9"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="cmd-input w-full"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="cmd-input w-full pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="cmd-input w-full pl-9"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#38BDF8] hover:bg-sky-400 text-[#0B1120] font-semibold text-sm transition disabled:opacity-60"
            >
              {submitting ? 'Authenticating...' : mode === 'login' ? 'Enter Command Centre' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
