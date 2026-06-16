import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Shield, Lock, Mail, User, KeyRound, Eye, EyeOff } from 'lucide-react';
import loginCyberLightBg from '../assets/login_cyber_light_bg.png';

const sendOtpEmail = async (email, name, otp) => {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID || window.EMAILJS_SERVICE_ID || 'service_default';
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID || window.EMAILJS_TEMPLATE_ID || 'template_default';
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY || window.EMAILJS_PUBLIC_KEY || 'public_key_default';

  console.log("DEBUG EmailJS - serviceId:", serviceId);
  console.log("DEBUG EmailJS - templateId:", templateId);
  console.log("DEBUG EmailJS - publicKey:", publicKey);

  const isConfigured =
    serviceId && serviceId !== 'service_default' && serviceId !== 'your_emailjs_service_id_here' && serviceId !== 'your_service_id' &&
    templateId && templateId !== 'template_default' && templateId !== 'your_template_id_here' && templateId !== 'your_template_id' &&
    publicKey && publicKey !== 'public_key_default' && publicKey !== 'your_public_key_here' && publicKey !== 'your_public_key';

  console.log("DEBUG EmailJS - isConfigured:", isConfigured);

  if (!isConfigured) {
    console.log(`[EmailJS Mock Fallback] Sending OTP: ${otp} to ${email}`);
    return { success: true, mocked: true };
  }

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_email: email,
          email: email,
          user_email: email,
          to: email,
          reply_to: email,
          receiver: email,
          recipient: email,
          recipient_email: email,
          user: email,
          contact_email: email,
          destination_email: email,
          send_to: email,
          to_name: name || email,
          name: name || email,
          otp_code: otp,
          otp: otp,
          message: `Your ICD Security Gateway login verification OTP is: ${otp}`
        }
      })
    });

    if (response.ok) {
      return { success: true };
    } else {
      const text = await response.text();
      throw new Error(text || 'EmailJS failed to send.');
    }
  } catch (err) {
    console.error('EmailJS Error:', err);
    return { success: false, error: err.message };
  }
};

const Login = () => {
  const { register, completeLogin } = useAuth();
  const navigate = useNavigate();

  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('analyst');

  // OTP States
  const [showOtp, setShowOtp] = useState(false);
  const [otpVal, setOtpVal] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [tempAuthData, setTempAuthData] = useState(null);
  const [otpSentNotice, setOtpSentNotice] = useState('');
  const [isMocked, setIsMocked] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    // Save current theme to restore it when leaving
    const currentTheme = localStorage.getItem('theme') || 'dark';

    // Force light mode
    document.documentElement.classList.add('light');

    return () => {
      // Restore theme when leaving login page
      if (currentTheme === 'dark') {
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.add('light');
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (isLogin) {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        setLoading(false);

        if (data.success) {
          // Generate 6-digit OTP
          const otp = Math.floor(100000 + Math.random() * 900000).toString();
          console.log("DEBUG OTP:", otp);
          setGeneratedOtp(otp);
          setTempAuthData(data);

          // Dispatch email via EmailJS
          const emailJsRes = await sendOtpEmail(email, data.user?.name, otp);
          setShowOtp(true);

          if (emailJsRes.mocked) {
            setIsMocked(true);
            setOtpSentNotice(`[Demo/Fallback Mode] EmailJS not configured. OTP sent to developer console: ${otp}`);
          } else if (emailJsRes.success) {
            setIsMocked(false);
            setOtpSentNotice(`An OTP verification code was sent to ${email}.`);
          } else {
            setIsMocked(true);
            setOtpSentNotice(`EmailJS dispatch failed: ${emailJsRes.error}. Fallback OTP logged to console: ${otp}`);
          }
        } else {
          setError(data.error || 'Login failed');
        }
      } catch (err) {
        setLoading(false);
        setError('Network error. Could not connect to authentication server.');
      }
    } else {
      if (password !== confirmPassword) {
        setLoading(false);
        return setError('Passwords do not match');
      }
      const res = await register(name, email, password, role);
      setLoading(false);
      if (res.success) {
        setIsLogin(true);
        setSuccess('Registration successful! Please sign in with your new credentials.');
      } else {
        setError(res.error);
      }
    }
  };

  const handleOtpSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (otpVal.trim() === generatedOtp) {
      // Complete auth
      completeLogin(tempAuthData.token, tempAuthData.user);
      navigate('/');
    } else {
      setError('Invalid One-Time Password. Please try again.');
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-cover bg-center bg-no-repeat px-4 py-12 sm:px-6 lg:px-8 relative"
      style={{ backgroundImage: `url(${loginCyberLightBg})` }}
    >
      {/* High-tech soft light glass overlay */}
      <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px]"></div>

      <div className="w-full max-w-md space-y-6 glass-panel p-8 rounded-3xl shadow-2xl relative z-10">

        {/* Header */}
        <div className="flex flex-col items-center">
          <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/30 mb-3">
            <Shield className="h-5.5 w-5.5 text-blue-500" />
          </div>
          <h2 className="text-center text-3xl font-extrabold tracking-tight mb-1">
            {showOtp ? 'Verification' : isLogin ? 'Login' : 'Register'}
          </h2>
          <p className="text-center text-xs text-slate-500">
            {showOtp ? 'Multi-Factor Verification' : isLogin ? 'Sign in to access cyber operations' : 'Register a new defense credential'}
          </p>
        </div>

        {success && (
          <div className="p-3.5 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-full text-xs font-mono text-center">
            ✅ {success}
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-rose-100 border border-rose-300 text-rose-800 rounded-full text-xs font-mono text-center">
            ⚠️ {error}
          </div>
        )}

        {/* OTP Input Form */}
        {showOtp ? (
          <form className="mt-6 space-y-5" onSubmit={handleOtpSubmit}>
            <div className="space-y-4">
              <div className="p-3 bg-[#0a0f1d]/5 border border-slate-200 rounded-2xl text-center text-xs font-mono text-slate-600">
                <p className={isMocked ? "text-amber-600 font-bold" : "text-blue-600"}>
                  {otpSentNotice}
                </p>
              </div>

              <div className="relative">
                <input
                  type="text"
                  required
                  value={otpVal}
                  onChange={(e) => setOtpVal(e.target.value)}
                  placeholder="Enter 6-Digit OTP"
                  maxLength="6"
                  className="w-full px-5 py-3 rounded-full text-center tracking-widest font-mono text-lg font-bold"
                />
                <KeyRound className="absolute right-4 top-3.5 h-4.5 w-4.5 text-slate-400" />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-full transition-all cursor-pointer shadow-lg shadow-blue-500/20 text-sm"
              >
                Verify Code & Enter
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOtp(false);
                  setOtpVal('');
                  setError('');
                }}
                className="w-full py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-full transition"
              >
                Back to Login
              </button>
            </div>
          </form>
        ) : (
          /* Normal Credentials / Signup Form */
          <>
            <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
              <div className="space-y-4">
                {!isLogin && (
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full pl-5 pr-12 py-3 rounded-full text-sm transition-all"
                    />
                    <User className="absolute right-4 top-3.5 h-4.5 w-4.5 text-slate-400" />
                  </div>
                )}

                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full pl-5 pr-12 py-3 rounded-full text-sm transition-all"
                  />
                  <Mail className="absolute right-4 top-3.5 h-4.5 w-4.5 text-slate-400" />
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-5 pr-12 py-3 rounded-full text-sm transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-3.5 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>

                {!isLogin && (
                  <>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm Password"
                        className="w-full pl-5 pr-12 py-3 rounded-full text-sm transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-4 top-3.5 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                      </button>
                    </div>

                    <div className="px-2">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 pl-2">
                        Select Operations Role
                      </label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-full text-sm cursor-pointer"
                      >
                        <option value="analyst">SOC Analyst</option>
                        <option value="viewer">Security Viewer</option>
                      </select>
                    </div>
                  </>
                )}

                {isLogin && (
                  <div className="flex items-center justify-between text-xs text-slate-600 px-3">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="w-3.5 h-3.5 rounded border-slate-300 bg-white text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <span>Remember Me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => alert('MFA reset or credentials recovery is managed by your system administrator.')}
                      className="hover:underline text-slate-600 font-medium"
                    >
                      Forget Password?
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 mt-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold rounded-full transition-all cursor-pointer shadow-lg shadow-blue-500/20 text-sm"
              >
                {loading ? 'Verifying Authorization...' : isLogin ? 'Login' : 'Register'}
              </button>
            </form>

            {/* Toggle Mode */}
            <div className="text-center mt-4">
              <button
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError('');
                  setSuccess('');
                  setShowPassword(false);
                  setShowConfirmPassword(false);
                }}
                className="text-xs text-slate-600 hover:underline cursor-pointer bg-transparent border-none outline-none"
              >
                {isLogin ? (
                  <span>Don't have an account? <strong className="text-blue-600 font-semibold">Register</strong></span>
                ) : (
                  <span>Already authorized? <strong className="text-blue-600 font-semibold">Sign In</strong></span>
                )}
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
};

export default Login;
