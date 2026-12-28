import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn, Mail, ArrowLeft } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useToast } from "../lib/ToastContext";
import TurnstileWidget from "../components/TurnstileWidget";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const turnstileEnabled = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);
  const redirectTo = location.state?.from?.pathname || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [needsVerify, setNeedsVerify] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Cloudflare Turnstile single-use tokens (login + resend)
  const [captchaToken, setCaptchaToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [resendCaptchaToken, setResendCaptchaToken] = useState("");
  const [resendResetKey, setResendResetKey] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  function resetLoginCaptcha() {
    setCaptchaToken("");
    setTurnstileResetKey((k) => k + 1);
  }

  async function handleLogin(e) {
    e.preventDefault();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      toast.warning("Enter your email and password.", "Missing Credentials");
      return;
    }

    if (turnstileEnabled && !captchaToken) {
      toast.warning(
        "Please complete the security verification check below.",
        "Security Check Required"
      );
      return;
    }

    setNeedsVerify(false);
    setSubmitting(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
        ...(captchaToken ? { options: { captchaToken } } : {}),
      });

      if (signInError) {
        resetLoginCaptcha();
        if (signInError.message.toLowerCase().includes("email not confirmed")) {
          setEmail(cleanEmail);
          setOtpCode("");
          setResendCaptchaToken("");
          setNeedsVerify(true);
          toast.info(
            "Your email isn't verified yet. Enter the 6-digit code from your inbox or request a new one below.",
            "Verification Needed",
            5500
          );
          return;
        }
        toast.error(
          signInError.message || "Invalid email or password.",
          "Login Failed"
        );
        return;
      }

      toast.success("Signed in cleanly. Welcome back!", "Signed In");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      resetLoginCaptcha();
      toast.error(
        err.message || "Could not sign in right now. Please try again.",
        "Login Failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    const cleanCode = otpCode.trim();
    if (cleanCode.length < 6) {
      toast.warning("Enter all 6 digits from your email.", "Incomplete Code");
      return;
    }

    setSubmitting(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: cleanCode,
        type: "signup",
      });

      if (verifyError) {
        toast.error(
          verifyError.message || "Invalid or expired verification code.",
          "Verification Failed"
        );
        return;
      }

      toast.success(
        "Email verified! Entering your Efficient Tutors portal.",
        "Verified"
      );
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(
        err.message || "Could not verify your code.",
        "Verification Failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendCode() {
    if (resendCooldown > 0 || resending) return;

    if (turnstileEnabled && !resendCaptchaToken) {
      toast.warning(
        "Complete the security check below before requesting a new code.",
        "Security Check Required"
      );
      return;
    }

    setResending(true);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        ...(resendCaptchaToken
          ? { options: { captchaToken: resendCaptchaToken } }
          : {}),
      });

      setResendCaptchaToken("");
      setResendResetKey((k) => k + 1);

      if (resendError) {
        toast.error(
          resendError.message || "Could not resend verification code.",
          "Resend Failed"
        );
        return;
      }

      setResendCooldown(60);
      toast.success(
        `A fresh 6-digit verification code has been sent to ${email.trim()}.`,
        "Code Resent"
      );
    } catch (err) {
      setResendCaptchaToken("");
      setResendResetKey((k) => k + 1);
      toast.error(
        err.message || "Could not resend verification code.",
        "Resend Failed"
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-16">
      <div className="bg-white p-7 sm:p-10 rounded-3xl border border-navy/10 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto mb-2">
            {needsVerify ? (
              <Mail className="w-5 h-5" />
            ) : (
              <LogIn className="w-5 h-5" />
            )}
          </div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            {needsVerify ? "Verify Email" : "Welcome Back"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            {needsVerify ? "Enter Verification Code" : "Portal Login"}
          </h1>
          <p className="text-xs sm:text-sm text-ink/70">
            {needsVerify ? (
              <>
                Confirm <strong className="text-navy">{email.trim()}</strong> to
                enter your Efficient Tutors dashboard.
              </>
            ) : (
              "Sign in to enter your Efficient Tutors dashboard."
            )}
          </p>
        </div>

        {needsVerify ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) =>
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="123456"
                className="w-full px-4 py-3.5 rounded-xl border border-navy/15 font-mono text-xl font-bold tracking-[0.4em] text-center text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || otpCode.length < 6}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-55"
            >
              {submitting ? "Verifying..." : "Verify & Log In"}
            </button>

            {turnstileEnabled && resendCooldown === 0 && (
              <div className="pt-2">
                <p className="text-[11px] text-center text-ink/60 mb-2">
                  Need a fresh code? Complete the quick check below, then click
                  Resend Code.
                </p>
                <TurnstileWidget
                  resetKey={resendResetKey}
                  onVerify={setResendCaptchaToken}
                  onExpire={() => setResendCaptchaToken("")}
                />
              </div>
            )}

            <div className="flex items-center justify-between text-xs pt-2 border-t border-navy/10">
              <button
                type="button"
                disabled={
                  resendCooldown > 0 ||
                  resending ||
                  (turnstileEnabled && !resendCaptchaToken)
                }
                onClick={handleResendCode}
                className="font-bold text-gold hover:underline disabled:opacity-45"
              >
                {resending
                  ? "Sending..."
                  : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : "Resend Code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNeedsVerify(false);
                  setOtpCode("");
                  resetLoginCaptcha();
                }}
                className="inline-flex items-center gap-1 font-semibold text-navy/70 hover:text-navy"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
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
                className="w-full px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-semibold text-navy">
                  Password
                </label>
                <Link
                  to="/reset-password"
                  className="text-xs font-bold text-gold hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-navy/50 hover:text-navy transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {turnstileEnabled && (
              <div className="pt-1">
                <TurnstileWidget
                  resetKey={turnstileResetKey}
                  onVerify={setCaptchaToken}
                  onExpire={() => setCaptchaToken("")}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (turnstileEnabled && !captchaToken)}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-55"
            >
              {submitting ? "Signing in..." : "Log In"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-ink/70">
          New to Efficient Tutors?{" "}
          <Link to="/signup" className="font-bold text-gold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}