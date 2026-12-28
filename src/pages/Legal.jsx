import { Link } from "react-router-dom";
import { ShieldCheck, Cookie, FileText, Lock, Mail, Phone } from "lucide-react";
import { SITE } from "../data/siteContent";

export default function Legal() {
  function handleOpenCookiePreferences() {
    window.dispatchEvent(new Event("et-open-cookie-settings"));
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-10">
      <div className="space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-gold font-bold">
          <ShieldCheck className="w-4 h-4" /> NDPR &amp; NDPA 2023 Compliance
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy">
          Privacy Policy, Cookie Notice &amp; Terms of Service
        </h1>
        <p className="text-sm text-ink/60">Last updated: December 2026</p>
      </div>

      {/* 1. PRIVACY POLICY */}
      <section className="space-y-4 bg-white p-7 sm:p-8 rounded-3xl border border-navy/10 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-navy">
            1. Privacy Policy (NDPR &amp; NDPA 2023)
          </h2>
        </div>

        <p className="text-sm text-ink/80 leading-relaxed">
          {SITE.brandName} processes personal data in accordance with the{" "}
          <strong>Nigeria Data Protection Act (NDPA 2023)</strong> and the{" "}
          <strong>Nigeria Data Protection Regulation (NDPR)</strong>. We collect
          only the information strictly required to provide 1-on-1 private
          tutoring, Exam Programs, General Classes, assessments, and student
          portal access. We never sell or rent student or parent data to third
          parties.
        </p>

        <div className="space-y-2 text-sm text-ink/80 leading-relaxed">
          <p className="font-bold text-navy">What We Collect:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account &amp; Academic Profile:</strong> Full name, email
              address, curriculum track (Nigerian or International), class or
              grade level, target exams, and preferred class schedules.
            </li>
            <li>
              <strong>Optional Parent / Guardian Details:</strong> Guardian
              name, phone/WhatsApp number, and email address (used strictly to
              CC tuition invoices, official payment receipts, and academic
              updates).
            </li>
            <li>
              <strong>Learning Activity:</strong> Scoped in-app chat messages,
              CBT mock quiz attempts and scores, live classroom attendance logs,
              and study material access.
            </li>
            <li>
              <strong>Billing Records:</strong> Invoice numbers, official
              receipt numbers, and payment verification references. Card and
              bank credentials are handled exclusively by Paystack and are never
              stored on {SITE.brandName} servers.
            </li>
          </ul>
        </div>

        <p className="text-sm text-ink/80 leading-relaxed">
          <strong>Student &amp; Minor Protection:</strong> For learners under 18
          years of age, account creation and paid enrollments require the
          consent and supervision of a parent or legal guardian. In-app chat
          channels, live classrooms, and study materials are strictly scoped to
          each student&apos;s active classes and monitored by our administrative
          team.
        </p>

        <div className="space-y-2 text-sm text-ink/80 leading-relaxed">
          <p className="font-bold text-navy">
            Trusted Service Providers (Sub-Processors):
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Supabase:</strong> Secure authentication, encrypted
              database storage, and private study-material file hosting.
            </li>
            <li>
              <strong>Paystack:</strong> PCI-DSS compliant tuition payment
              processing and transaction verification.
            </li>
            <li>
              <strong>Resend:</strong> Transactional delivery of 6-digit email
              OTPs, tuition invoices, and official payment receipts.
            </li>
            <li>
              <strong>Google Meet (Google Workspace):</strong> Live online video classrooms hosted for enrolled students and assigned tutors.
            </li>
            <li>
              <strong>Cloudflare Turnstile:</strong> Automated bot and spam
              prevention on signup, login, recovery, and contact forms.
            </li>
            <li>
              <strong>Vercel:</strong> Application hosting and opt-in
              privacy-friendly site analytics.
            </li>
          </ul>
        </div>

        <div className="space-y-2 text-sm text-ink/80 leading-relaxed">
          <p className="font-bold text-navy">
            Your Data Rights Under NDPA 2023:
          </p>
          <p>
            Students and parents/guardians have the right to request{" "}
            <strong>access</strong> to their personal data,{" "}
            <strong>correction</strong> of inaccurate details,{" "}
            <strong>deletion</strong> of their account and records (subject to
            statutory financial recordkeeping),{" "}
            <strong>withdrawal of consent</strong>, or{" "}
            <strong>data portability</strong>. You may also lodge a complaint
            with the{" "}
            <strong>Nigeria Data Protection Commission (NDPC)</strong> if you
            believe your rights have been infringed.
          </p>
        </div>

        <p className="text-sm text-ink/80 leading-relaxed">
          <strong>AI Study Assistant:</strong> Prompts sent to the in-app AI
          Study Assistant are processed solely to generate study explanations
          and portal guidance. Students should not submit sensitive personal,
          medical, or financial information in AI prompts.
        </p>
      </section>

      {/* 2. COOKIE & STORAGE NOTICE */}
      <section className="space-y-4 bg-white p-7 sm:p-8 rounded-3xl border border-navy/10 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
              <Cookie className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-navy">
              2. Cookie &amp; Local Storage Notice
            </h2>
          </div>

          <button
            type="button"
            onClick={handleOpenCookiePreferences}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors self-start sm:self-auto"
          >
            <Cookie className="w-3.5 h-3.5 text-gold" /> Manage Cookie
            Preferences
          </button>
        </div>

        <ul className="list-disc pl-5 space-y-2 text-sm text-ink/80 leading-relaxed">
          <li>
            <strong>Strictly Necessary Storage:</strong> Required to keep you
            signed in securely, remember unread chat indicators, verify
            Cloudflare Turnstile anti-bot checks, and store your cookie consent
            preference. These cannot be disabled if you use the student/tutor
            portal.
          </li>
          <li>
            <strong>Optional Performance Analytics:</strong> Vercel Analytics
            only loads if you select <strong>Accept All</strong> or enable
            analytics in Cookie Preferences. You may opt out at any time using
            the button above.
          </li>
        </ul>
      </section>

      {/* 3. TERMS OF SERVICE */}
      <section className="space-y-4 bg-white p-7 sm:p-8 rounded-3xl border border-navy/10 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-navy">
            3. Terms of Service
          </h2>
        </div>

        <ul className="list-disc pl-5 space-y-2.5 text-sm text-ink/80 leading-relaxed">
          <li>
            <strong>Enrollment Tracks:</strong> {SITE.brandName} offers three
            structured tracks — 1-on-1 Private Tutoring (subject to Admin
            schedule review and invoicing), Exam Programs, and General Classes
            (activated immediately upon checkout or free enrollment).
          </li>
          <li>
            <strong>Account &amp; Material Licensing:</strong> Portal accounts,
            live classroom links, CBT mock questions, recorded class replays,
            and downloadable PDF study materials are licensed solely for the
            enrolled student and may not be shared, scraped, or resold.
          </li>
          <li>
            <strong>Classroom Conduct:</strong> Students and tutors must join
            scheduled live classrooms or in-person sessions punctually and
            maintain respectful, academically focused conduct across all video
            sessions and chat channels.
          </li>
          <li>
            <strong>Academic Guidance &amp; AI Support:</strong> The AI Study
            Assistant is a supplemental learning tool for WAEC, UTME (JAMB),
            IGCSE, SAT, and school coursework. Always confirm critical exam
            requirements with your assigned tutor and official examination
            bodies.
          </li>
          <li>
            <strong>Payments, Rescheduling &amp; Refunds:</strong> Tuition
            payments are processed securely via Paystack with automatic official
            PDF receipts. Rescheduling or refund inquiries must be submitted via
            our{" "}
            <Link
              to="/contact"
              className="font-semibold text-navy underline hover:text-gold"
            >
              Contact page
            </Link>{" "}
            at least 24 hours before a scheduled 1-on-1 session.
          </li>
        </ul>
      </section>

      {/* DATA PROTECTION CONTACT */}
      <section className="text-sm text-ink/80 bg-cream/80 p-6 rounded-3xl border border-navy/10 space-y-2">
        <p className="font-bold text-navy">
          Data Protection &amp; Privacy Requests
        </p>
        <p className="text-xs sm:text-sm leading-relaxed">
          To exercise any data rights under NDPA 2023, request account deletion,
          or ask questions about these terms, reach our team directly:
        </p>
        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm">
          <a
            href={`mailto:${SITE.primaryEmail}`}
            className="inline-flex items-center gap-1.5 font-bold text-navy hover:text-gold transition-colors"
          >
            <Mail className="w-4 h-4 text-gold" /> {SITE.primaryEmail}
          </a>
          <a
            href={`tel:${SITE.primaryPhone.replace(/\s+/g, "")}`}
            className="inline-flex items-center gap-1.5 font-bold text-navy hover:text-gold transition-colors"
          >
            <Phone className="w-4 h-4 text-gold" /> {SITE.primaryPhoneDisplay}
          </a>
        </div>
      </section>
    </div>
  );
}