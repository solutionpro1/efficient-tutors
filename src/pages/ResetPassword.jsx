import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function ResetPassword() {
  const navigate = useNavigate();

  // request | verify_otp | new_password | done
  const [step, setStep] = useState("request");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setStep("new_password");
        setError("");
        setInfo("Recovery link verified. Choose a new password below.");
      }
    });

    if (window.location.hash.includes("type=recovery")) {
      setStep("new_password");
    }

    return () => subscription.unsubscribe();
  }, []);

  async function handleSendRecovery(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );

    setSubmitting(false);

    if (resetError) {
      setError(resetError.message);
      return;
    }

    setStep("verify_otp");
    setInfo(
      `We sent a 6-digit recovery code to ${email.trim()}. Enter it below or click the link in your email.`
    );
  }

  async function handleVerifyRecoveryOtp(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otpCode.trim(),
      type: "recovery",
    });

    setSubmitting(false);

    if (verifyError) {
      setError(verifyError.message || "Invalid or expired recovery code.");
      return;
    }

    setStep("new_password");
    setInfo("Code verified! Enter your new password below.");
  }

  async function handleUpdatePassword(e) {
    e.preventDefault();
    setError("");

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      setError(
        "Password must be at least 8 characters and include at least one number."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setSubmitting(false);

    if (updateError) {
      setError(updateError.message || "Could not update your password.");
      return;
    }

    setStep("done");
    setInfo("Password updated! Taking you to your dashboard...");
    setTimeout(() => navigate("/dashboard", { replace: true }), 1500);
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white p-8 sm:p-10 rounded-3xl border border-navy/10 shadow-sm space-y-6">
        <div className="text-center">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Account Recovery
          </span>
          <h1 className="text-3xl font-bold text-navy mt-2">Reset Password</h1>
          <p className="text-sm text-ink/70 mt-1">
            {step === "request" &&
              "Enter your account email to receive a 6-digit recovery code."}
            {step === "verify_otp" &&
              "Type the 6-digit recovery code sent to your inbox."}
            {step === "new_password" &&
              "Set a strong new password for your Efficient Tutors account."}
            {step === "done" && "Your password has been updated successfully."}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {info && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
            {info}
          </div>
        )}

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
                className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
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
              {submitting ? "Verifying..." : "Verify Code"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("request");
                setError("");
                setInfo("");
              }}
              className="w-full text-xs font-semibold text-navy/70 hover:text-gold"
            >
              Didn&apos;t receive a code? Send again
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
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
                Confirm New Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Save New Password"}
            </button>
          </form>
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