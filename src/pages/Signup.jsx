import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ShieldCheck, Mail, ArrowLeft } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useToast } from "../lib/ToastContext";
import TurnstileWidget from "../components/TurnstileWidget";

export default function Signup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const turnstileEnabled = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

  // form | otp
  const [step, setStep] = useState("form");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Cloudflare Turnstile state (separate token for signup & resend since tokens are single-use)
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

  function resetSignupCaptcha() {
    setCaptchaToken("");
    setTurnstileResetKey((k) => k + 1);
  }

  async function handleSignup(e) {
    e.preventDefault();

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      toast.warning("Please enter your full name.", "Missing Name");
      return;
    }

    if (password.length < 8 || !/\d/.test(password)) {
      toast.warning(
        "Password must be at least 8 characters and include at least one number.",
        "Weak Password"
      );
      return;
    }

    if (password !== confirmPassword) {
      toast.warning("Passwords do not match.", "Password Mismatch");
      return;
    }

    if (turnstileEnabled && !captchaToken) {
      toast.warning(
        "Please complete the quick security verification check below.",
        "Security Check Required"
      );
      return;
    }

    setSubmitting(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
          },
          ...(captchaToken ? { captchaToken } : {}),
        },
      });

      if (signUpError) {
        resetSignupCaptcha();
        toast.error(
          signUpError.message || "Could not create your account.",
          "Signup Failed"
        );
        return;
      }

      // Supabase returns empty identities array when email is already registered (anti-enumeration)
      if (
        data?.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        resetSignupCaptcha();
        toast.info(
          "An account with this email already exists. Please log in or reset your password.",
          "Account Exists",
          5500
        );
        return;
      }

      if (data?.session) {
        toast.success("Account created! Welcome to Efficient Tutors.", "Welcome");
        navigate("/dashboard", { replace: true });
        return;
      }

      setEmail(cleanEmail);
      setOtpCode("");
      resetSignupCaptcha();
      setResendCaptchaToken("");
      setStep("otp");
      setResendCooldown(60);

      toast.success(
        `We sent a 6-digit verification code to ${cleanEmail}. Check your inbox (and spam folder).`,
        "Verification Code Sent",
        5500
      );
    } catch (err) {
      resetSignupCaptcha();
      toast.error(
        err.message || "Unexpected error while creating your account.",
        "Signup Failed"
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
        "Email verified! Welcome to your Efficient Tutors portal.",
        "Account Activated"
      );
      navigate("/dashboard", { replace: true });
    } catch (err) {
      toast.error(
        err.message || "Could not verify your code. Please try again.",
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
            {step === "otp" ? (
              <Mail className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            {step === "otp" ? "Verify Email" : "Get Started"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            {step === "otp" ? "Enter Verification Code" : "Create Your Account"}
          </h1>
          <p className="text-xs sm:text-sm text-ink/70">
            {step === "otp" ? (
              <>
                Enter the 6-digit OTP sent to{" "}
                <strong className="text-navy">{email}</strong>.
              </>
            ) : (
              "Access live classes, study materials, CBT mocks, and direct tutor chat."
            )}
          </p>
        </div>

        {step === "otp" ? (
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
              {submitting ? "Verifying..." : "Verify & Enter Portal"}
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
                  setStep("form");
                  setOtpCode("");
                  resetSignupCaptcha();
                }}
                className="inline-flex items-center gap-1 font-semibold text-navy/70 hover:text-navy"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Change Email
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
                className="w-full px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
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
                className="w-full px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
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
                className="w-full px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
              />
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
              {submitting ? "Creating account..." : "Create Account"}
            </button>

            <p className="text-[11px] text-center text-ink/60 leading-relaxed">
              By creating an account, you agree to our{" "}
              <Link
                to="/legal"
                className="font-semibold text-navy underline hover:text-gold"
              >
                Terms of Service &amp; NDPR Privacy Policy
              </Link>
              .
            </p>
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