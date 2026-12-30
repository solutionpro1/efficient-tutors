import { Link } from "react-router-dom";
import {
  Trash2,
  ShieldAlert,
  ArrowRight,
  Mail,
  CheckCircle2,
  FileText,
  LogIn,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { SITE } from "../data/siteContent";

export default function DeleteAccount() {
  const { user } = useAuth();
  const supportEmail = SITE.email || "support@efficientscholars.com";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      {/* Header */}
      <div className="space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
          <ShieldAlert className="w-3.5 h-3.5" /> Account &amp; Data Deletion
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy">
          Delete Your {SITE.brandName} Account
        </h1>
        <p className="text-sm sm:text-base text-ink/75 leading-relaxed">
          You can permanently delete your <strong>{SITE.brandName}</strong>{" "}
          account and associated personal data at any time—either instantly
          inside your account settings or by submitting a request below if you
          no longer have the app installed.
        </p>
      </div>

      {/* Option 1: Instant Self-Service Deletion */}
      <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold">
              Fastest • Immediate
            </span>
            <h2 className="text-xl font-bold text-navy mt-0.5">
              Option 1: Delete Instantly in the Portal or Mobile App
            </h2>
          </div>
          <Trash2 className="w-6 h-6 text-rose-600 shrink-0" />
        </div>

        <ol className="space-y-2.5 text-sm text-navy/85 list-decimal pl-5">
          <li>
            Sign in to your <strong>{SITE.brandName}</strong> account on the web
            or in the mobile app.
          </li>
          <li>
            Open <strong>Profile &amp; Account Settings</strong> (tap your name
            or avatar in the navigation bar).
          </li>
          <li>
            Scroll to the <strong>Danger Zone</strong> section and tap{" "}
            <strong>Delete My Account</strong>.
          </li>
          <li>
            Type <strong>DELETE</strong> to confirm. Your account and personal
            data are deleted immediately.
          </li>
        </ol>

        <div className="pt-2">
          {user ? (
            <Link
              to="/dashboard/profile"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition-colors"
            >
              Go to Profile &amp; Delete Account{" "}
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-cream text-sm font-bold transition-colors"
            >
              <LogIn className="w-4 h-4 text-gold" /> Sign In to Delete Account
            </Link>
          )}
        </div>
      </section>

      {/* Option 2: Request Without App / Unable to Sign In */}
      <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold">
            No App Required • Processed Within 7 Days
          </span>
          <h2 className="text-xl font-bold text-navy mt-0.5">
            Option 2: Request Account Deletion by Email
          </h2>
        </div>

        <p className="text-sm text-ink/75 leading-relaxed">
          If you have uninstalled the {SITE.brandName} app or cannot access your
          password, send an email from the address registered on your account
          with the subject line <strong>&ldquo;Account Deletion Request&rdquo;</strong>.
          Our team will verify ownership and permanently delete your account
          within <strong>7 business days</strong> (and no later than 30 days).
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href={`mailto:${supportEmail}?subject=${encodeURIComponent(
              `Account Deletion Request — ${SITE.brandName}`
            )}&body=${encodeURIComponent(
              `Hello ${SITE.brandName} Team,\n\nPlease permanently delete my account and associated personal data.\n\nRegistered Email: \nFull Name: \n`
            )}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
          >
            <Mail className="w-4 h-4 text-gold" /> Email {supportEmail}
          </a>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-sm font-bold hover:border-gold transition-colors"
          >
            Or use Contact Support
          </Link>
        </div>
      </section>

      {/* Data Deleted vs Retained Transparency */}
      <section className="grid sm:grid-cols-2 gap-5">
        <div className="bg-cream/70 rounded-3xl border border-navy/10 p-6 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-bold text-navy">
              Data Permanently Deleted
            </h3>
          </div>
          <ul className="text-xs sm:text-sm text-ink/80 space-y-1.5 list-disc pl-5">
            <li>Login credentials and authentication record</li>
            <li>Profile details, profile picture, and guardian contact info</li>
            <li>1-on-1 study plans, appointments, and cohort enrollments</li>
            <li>CBT quiz attempt history and direct chat messages</li>
            <li>Invoices and billing history attached to your account</li>
          </ul>
        </div>

        <div className="bg-cream/70 rounded-3xl border border-navy/10 p-6 space-y-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-gold" />
            <h3 className="text-base font-bold text-navy">
              What May Be Retained
            </h3>
          </div>
          <ul className="text-xs sm:text-sm text-ink/80 space-y-1.5 list-disc pl-5">
            <li>
              Payment transaction logs held independently by our payment
              processor (Paystack) as required by Nigerian financial and tax
              regulations.
            </li>
            <li>
              De-identified class attendance counts for cohort instructors where
              your personal identity is no longer linked.
            </li>
            <li>
              Account deletion is irreversible and ends access to any active
              classes, replays, or study materials immediately.
            </li>
          </ul>
        </div>
      </section>

      <p className="text-xs text-ink/60 text-center">
        Looking for our full NDPR Privacy Policy?{" "}
        <Link to="/legal" className="text-gold font-bold hover:underline">
          Read Privacy &amp; Terms →
        </Link>
      </p>
    </div>
  );
}