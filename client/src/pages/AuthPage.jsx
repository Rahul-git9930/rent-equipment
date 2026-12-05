import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

function Field({ label, name, type = 'text', value, onChange, required = true }) {
  return <label className="field"><span>{label}</span><input name={name} type={type} value={value} onChange={onChange} required={required} /></label>;
}

function FormShell({ eyebrow, title, children, error, success }) {
  return <main className="auth-shell"><section className="auth-copy"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lede">Secure access for the people who grow, operate, and support India&apos;s farms.</p></section><section className="auth-card">{error && <p className="form-message form-error">{error}</p>}{success && <p className="form-message form-success">{success}</p>}{children}</section></main>;
}

function responseError(error, fallback) {
  const details = error.response?.data?.details;
  const messages = details && typeof details === 'object' ? Object.values(details).filter((message) => typeof message === 'string') : [];
  return messages.length ? messages.join(' ') : error.response?.data?.message || fallback;
}

export function LoginPage() {
  const { establishSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [state, setState] = useState({ error: '', busy: false });
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  async function submit(event) {
    event.preventDefault();
    setState({ error: '', busy: true });
    try { const { data } = await api.post('/auth/login', form); establishSession(data); navigate('/dashboard'); }
    catch (error) { setState({ error: error.response?.data?.message || 'Unable to sign in.', busy: false }); }
  }
  return <FormShell eyebrow="Krushihub / Sign in" title="Welcome back." error={state.error}><form onSubmit={submit}><Field label="Email" name="email" type="email" value={form.email} onChange={update} /><Field label="Password" name="password" type="password" value={form.password} onChange={update} /><button className="primary-button" disabled={state.busy}>{state.busy ? 'Signing in...' : 'Sign in'}</button></form><p className="form-links"><Link to="/forgot-password">Forgot password?</Link><Link to="/register">Create an account</Link></p></FormShell>;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '', role: 'farmer', village: '', district: '', state: '', pinCode: '' });
  const [state, setState] = useState({ error: '', busy: false });
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  async function submit(event) {
    event.preventDefault();
    setState({ error: '', busy: true });
    try { const { data } = await api.post('/auth/register', { ...form, address: { village: form.village, district: form.district, state: form.state, pinCode: form.pinCode } }); navigate('/verify-email', { state: { userId: data.userId, email: form.email, verificationCode: data.verificationCode, message: data.message } }); }
    catch (error) { setState({ error: responseError(error, 'Unable to create account.'), busy: false }); }
  }
  return <FormShell eyebrow="Krushihub / Join" title="Start with the right role." error={state.error}><form onSubmit={submit}><div className="role-grid"><label className={form.role === 'farmer' ? 'role-option selected' : 'role-option'}><input type="radio" name="role" value="farmer" checked={form.role === 'farmer'} onChange={update} /><strong>Farmer</strong><small>Find tools, services, and markets.</small></label><label className={form.role === 'equipment_owner' ? 'role-option selected' : 'role-option'}><input type="radio" name="role" value="equipment_owner" checked={form.role === 'equipment_owner'} onChange={update} /><strong>Equipment owner</strong><small>Rent out machinery and earn.</small></label><label className={form.role === 'labour_worker' ? 'role-option selected' : 'role-option'}><input type="radio" name="role" value="labour_worker" checked={form.role === 'labour_worker'} onChange={update} /><strong>Labour worker</strong><small>Share your skills and find farm work.</small></label></div><Field label="Full name" name="fullName" value={form.fullName} onChange={update} /><Field label="Email" name="email" type="email" value={form.email} onChange={update} /><Field label="Phone number" name="phone" value={form.phone} onChange={update} /><div className="form-grid"><Field label="Password" name="password" type="password" value={form.password} onChange={update} /><Field label="Confirm password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={update} /></div><div className="form-grid"><Field label="Village" name="village" value={form.village} onChange={update} required={false} /><Field label="District" name="district" value={form.district} onChange={update} required={false} /><Field label="State" name="state" value={form.state} onChange={update} required={false} /><Field label="PIN code" name="pinCode" value={form.pinCode} onChange={update} required={false} /></div><button className="primary-button" disabled={state.busy}>{state.busy ? 'Creating account...' : 'Create account'}</button></form><p className="form-links"><Link to="/login">Already have an account?</Link></p></FormShell>;
}

export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { establishSession } = useAuth();
  const [form, setForm] = useState({ userId: location.state?.userId || '', code: location.state?.verificationCode || '' });
  const [state, setState] = useState({ error: '', busy: false });
  async function submit(event) { event.preventDefault(); setState({ error: '', busy: true }); try { const { data } = await api.post('/auth/verify-email', form); establishSession(data); navigate('/profile'); } catch (error) { setState({ error: error.response?.data?.message || 'Unable to verify email.', busy: false }); } }
  return <FormShell eyebrow="Krushihub / Verify" title="Confirm your email." error={state.error} success={location.state?.message}><form onSubmit={submit}><Field label="Verification code" name="code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /><button className="primary-button" disabled={state.busy}>{state.busy ? 'Verifying...' : 'Verify email'}</button></form><p className="form-links"><Link to="/login">Return to sign in</Link></p></FormShell>;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ error: '', success: '', busy: false });
  async function submit(event) { event.preventDefault(); setState({ error: '', success: '', busy: true }); try { const { data } = await api.post('/auth/forgot-password', { email }); setState({ error: '', success: data.message, busy: false }); } catch (error) { setState({ error: error.response?.data?.message || 'Unable to request reset.', success: '', busy: false }); } }
  return <FormShell eyebrow="Krushihub / Recovery" title="Reset your password." error={state.error} success={state.success}><form onSubmit={submit}><Field label="Account email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><button className="primary-button" disabled={state.busy}>{state.busy ? 'Sending...' : 'Send reset link'}</button></form><p className="form-links"><Link to="/login">Return to sign in</Link></p></FormShell>;
}

export function ResetPasswordPage() {
  const token = new URLSearchParams(useLocation().search).get('token') || '';
  const navigate = useNavigate();
  const [form, setForm] = useState({ token, password: '', confirmPassword: '' });
  const [state, setState] = useState({ error: '', busy: false });
  async function submit(event) { event.preventDefault(); setState({ error: '', busy: true }); try { await api.post('/auth/reset-password', form); navigate('/login'); } catch (error) { setState({ error: error.response?.data?.message || 'Unable to reset password.', busy: false }); } }
  return <FormShell eyebrow="Krushihub / Recovery" title="Choose a new password."><form onSubmit={submit}><Field label="New password" name="password" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><Field label="Confirm password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} /><button className="primary-button" disabled={state.busy}>{state.busy ? 'Updating...' : 'Update password'}</button></form></FormShell>;
}
