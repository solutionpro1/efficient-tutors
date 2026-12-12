import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function Signup() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSignup(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, role },
      },
    });

    setSubmitting(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data.session) {
      navigate("/dashboard");
    } else {
      setNotice("Account created! Check your email to confirm, then log in.");
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white p-8 sm:p-10 rounded-3xl border border-navy/10 shadow-sm space-y-6">
        <div className="text-center">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Get Started
          </span>
          <h1 className="text-3xl font-bold text-navy mt-2">Create Your Account</h1>
          <p className="text-sm text-ink/70 mt-1">
            Access live classes, video lessons, and direct tutor chat.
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

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-navy mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Tunde Adebayo"
              className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-1">I am signing up as a</label>
            <div className="grid grid-cols-2 gap-3">
              {["student", "tutor"].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRole(option)}
                  className={`py-2.5 rounded-xl text-sm font-semibold capitalize border transition-colors ${
                    role === option
                      ? "bg-navy text-cream border-navy"
                      : "bg-cream text-navy border-navy/15 hover:border-gold"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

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