import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Lock,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useToast } from "../lib/ToastContext";
import TurnstileWidget from "../components/TurnstileWidget";

export default function ResetPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const turnstileEnabled = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

  // request | verify_otp | new_password | done
  const [step, setStep] = useState("request");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setStep("new_password");
        toast.info(
          "Recovery link verified. Choose a new password below.",
          "Link Verified"
        );
      }
    });

    if (window.location.hash.includes("type=recovery")) {
      setStep("new_password");
    }

    return () => subscription.unsubscribe();
  }, [toast]);

  function resetCaptcha() {
    setCaptchaToken("");
    setTurnstileResetKey((k) => k + 1);
  }

  async function handleSendRecovery(e) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      toast.warning("Enter your account email address.", "Missing Email");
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
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        {
          redirectTo: `${window.location.origin}/reset-password`,
          ...(captchaToken ? { captchaToken } : {}),
        }
      );

      resetCaptcha();

      if (resetError) {
        toast.error(
          resetError.message || "Could not send recovery email.",
          "Request Failed"
        );
        return;
      }

      setEmail(cleanEmail);
      setOtpCode("");
      setStep("verify_otp");
      toast.success(
        `We sent a 6-digit recovery code to ${cleanEmail}. Check your inbox (and spam folder).`,
        "Recovery Code Sent",
        5500
      );
    } catch (err) {
      resetCaptcha();
      toast.error(
        err.message || "Could not send recovery email.",
        "Request Failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyRecoveryOtp(e) {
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
        type: "recovery",
      });

      if (verifyError) {
        toast.error(
          verifyError.message || "Invalid or expired recovery code.",
          "Verification Failed"
        );
        return;
      }

      setStep("new_password");
      toast.success(
        "Code verified! Set your new password below.",
        "Code Verified"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not verify recovery code.",
        "Verification Failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdatePassword(e) {
    e.preventDefault();

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      toast.warning(
        "Password must be at least 8 characters and include at least one number.",
        "Weak Password"
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.warning("Passwords do not match.", "Password Mismatch");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        toast.error(
          updateError.message || "Could not update your password.",
          "Update Failed"
        );
        return;
      }

      setStep("done");
      toast.success(
        "Password updated! Taking you to your dashboard...",
        "Password Saved"
      );
      setTimeout(() => navigate("/dashboard", { replace: true }), 1500);
    } catch (err) {
      toast.error(
        err.message || "Could not update your password.",
        "Update Failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-16">
      <div className="bg-white p-7 sm:p-10 rounded-3xl border border-navy/10 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto mb-2">
            {step === "verify_otp" ? (
              <Mail className="w-5 h-5" />
            ) : step === "new_password" ? (
              <Lock className="w-5 h-5" />
            ) : step === "done" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : (
              <KeyRound className="w-5 h-5" />
            )}
          </div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Account Recovery
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            Reset Password
          </h1>
          <p className="text-xs sm:text-sm text-ink/70">
            {step === "request" &&
              "Enter your account email to receive a 6-digit recovery code."}
            {step === "verify_otp" && (
              <>
                Type the 6-digit recovery code sent to{" "}
                <strong className="text-navy">{email}</strong>.
              </>
            )}
            {step === "new_password" &&
              "Set a strong new password for your Efficient Tutors account."}
            {step === "done" && "Your password has been updated successfully."}
          </p>
        </div>

        {step === "request" && (
          <form onSubmit={handleSendRecovery} className="space-y-4">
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
              {submitting ? "Sending..." : "Send Recovery Code"}
            </button>
          </form>
        )}

        {step === "verify_otp" && (
          <form onSubmit={handleVerifyRecoveryOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                6-Digit Recovery Code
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
              {submitting ? "Verifying..." : "Verify Code"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("request");
                setOtpCode("");
                resetCaptcha();
              }}
              className="w-full inline-flex items-center justify-center gap-1 text-xs font-semibold text-navy/70 hover:text-gold pt-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Didn&apos;t receive a code?
              Send again
            </button>
          </form>
        )}

        {step === "new_password" && (
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
                Confirm New Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-4 py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-55"
            >
              {submitting ? "Updating..." : "Save New Password"}
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="py-4 text-center space-y-3">
            <p className="text-sm font-semibold text-emerald-700">
              Redirecting you to your portal...
            </p>
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light"
            >
              Go to Dashboard Now
            </Link>
          </div>
        )}

        <p className="text-center text-sm text-ink/70">
          Remembered your password?{" "}
          <Link to="/login" className="font-bold text-gold hover:underline">
            Back to Log In
          </Link>
        </p>
      </div>
    </div>
  );
}