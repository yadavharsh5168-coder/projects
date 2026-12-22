import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, ShieldCheck, HardDrive, Share2, History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../utils/format';
import { Logo } from '../components/Logo';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      toast.success('Welcome back to CampusDrive!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-12 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-navy-600/25 blur-3xl" />
        <div className="absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative z-10">
          <Logo light size="lg" />
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-navy-100">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-300" />
            ABES Engineering College • Multi-Tenant SaaS
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Private cloud storage built for campus clubs.
          </h1>
          <p className="text-navy-100/80 text-sm leading-relaxed">
            Every society and department gets an isolated workspace with strict tenant security, version control, expiring share links, and AI-powered PDF insights.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { icon: HardDrive, value: '15 MB', label: 'Per Club' },
              { icon: History, value: '3 Max', label: 'Versions' },
              { icon: Share2, value: '10 Min', label: 'Share TTL' },
            ].map(({ icon: Icon, value, label }) => (
              <div key={label} className="rounded-xl bg-white/10 border border-white/10 p-3.5">
                <Icon className="h-4 w-4 text-blue-300 mb-2" />
                <p className="text-lg font-extrabold">{value}</p>
                <p className="text-[11px] text-navy-200">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-navy-200/70">
          Secured with JWT, bcrypt, PostgreSQL RLS & Supabase Private Buckets.
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center p-6 sm:p-12 bg-slate-50/50">
        <div className="w-full max-w-md space-y-8 animate-slide-up">
          <div className="lg:hidden">
            <Logo size="lg" />
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
              Sign in to your account
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Access your club workspaces, files, and analytics.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-5">
            <div>
              <label className="label">College Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@abes.ac.in"
                  className="input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-center text-sm text-slate-600">
            Don't have an account?{' '}
            <Link to="/signup" className="font-semibold text-navy-700 hover:text-navy-900">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
