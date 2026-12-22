import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function Signup() {
  const navigate = useNavigate();

  // form | otp
  const [step, setStep] = useState("form");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  async function handleSignup(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (password.length < 8 || !/\d/.test(password)) {
      setError(
        "Password must be at least 8 characters and include at least one number."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    setSubmitting(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data?.session) {
      navigate("/dashboard", { replace: true });
      return;
    }

    setStep("otp");
    setResendCooldown(60);
    setNotice(
      `We sent a 6-digit verification code to ${email.trim()}. Check your inbox (and spam folder).`
    );
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otpCode.trim(),
      type: "signup",
    });

    setSubmitting(false);

    if (verifyError) {
      setError(verifyError.message || "Invalid or expired verification code.");
      return;
    }

    navigate("/dashboard", { replace: true });
  }

  async function handleResendCode() {
    if (resendCooldown > 0) return;
    setError("");
    setNotice("");

    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
    });

    if (resendError) {
      setError(resendError.message);
    } else {
      setResendCooldown(60);
      setNotice("A fresh 6-digit verification code has been sent to your email.");
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white p-8 sm:p-10 rounded-3xl border border-navy/10 shadow-sm space-y-6">
        <div className="text-center">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            {step === "otp" ? "Verify Email" : "Get Started"}
          </span>
          <h1 className="text-3xl font-bold text-navy mt-2">
            {step === "otp" ? "Enter Verification Code" : "Create Your Account"}
          </h1>
          <p className="text-sm text-ink/70 mt-1">
            {step === "otp"
              ? "Enter the 6-digit OTP from your email to activate your portal."
              : "Access live classes, video lessons, and direct tutor chat."}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {notice}
          </div>
        )}

        {step === "otp" ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full px-4 py-3 rounded-xl border border-navy/15 font-mono text-lg tracking-[0.35em] text-center focus:outline-none focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || otpCode.length < 6}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
            >
              {submitting ? "Verifying..." : "Verify & Enter Portal"}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={resendCooldown > 0}
                onClick={handleResendCode}
                className="font-bold text-gold hover:underline disabled:opacity-50"
              >
                {resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : "Resend Code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("form");
                  setError("");
                  setNotice("");
                }}
                className="font-semibold text-navy/70 hover:text-navy"
              >
                Change Email
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Tunde Adebayo"
                className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters with a number"
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-navy/50 hover:text-navy transition-colors"
                >
                  {showPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-5 h-5"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-5 h-5"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
            >
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-ink/70">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-gold hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}