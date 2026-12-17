import { Link } from "react-router-dom";
import { SITE } from "../data/siteContent";

export default function Legal() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div>
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          Legal &amp; Compliance
        </span>
        <h1 className="text-4xl font-bold text-navy mt-2">
          Privacy Policy &amp; Terms of Service
        </h1>
        <p className="text-sm text-ink/60 mt-2">Last updated: December 2026</p>
      </div>

      <section className="space-y-4 bg-white p-8 rounded-2xl border border-navy/10 shadow-sm">
        <h2 className="text-2xl font-bold text-navy">1. Privacy Policy</h2>
        <p className="text-sm text-ink/80 leading-relaxed">
          {SITE.brandName} collects only the information required to deliver
          online and in-person tutoring, manage student accounts, and process
          course enrollments (such as name, email address, phone number, age
          group, and enrollment confirmation). We never sell student or parent
          data to third parties.
        </p>
        <p className="text-sm text-ink/80 leading-relaxed">
          <strong>Student &amp; Minor Protection:</strong> For learners under 18
          years of age, account registration and paid enrollments must be
          authorized by a parent or legal guardian. Core academic messaging
          takes place inside our monitored in-app portal rather than unmoderated
          external groups.
        </p>
        <p className="text-sm text-ink/80 leading-relaxed">
          <strong>AI Study Assistant:</strong> Questions sent to the in-app AI
          Study Assistant are processed solely to generate study explanations
          and portal guidance. Students should avoid sharing sensitive personal
          or financial details in AI chat prompts.
        </p>
      </section>

      <section className="space-y-4 bg-white p-8 rounded-2xl border border-navy/10 shadow-sm">
        <h2 className="text-2xl font-bold text-navy">2. Terms of Service</h2>
        <ul className="list-disc pl-5 space-y-2.5 text-sm text-ink/80 leading-relaxed">
          <li>
            <strong>Account Access:</strong> Portal logins, recorded video
            lessons, and downloadable PDF study materials are licensed for the
            enrolled student only and may not be redistributed or resold.
          </li>
          <li>
            <strong>Built-In Live Classes &amp; In-Person Tutorials:</strong>{" "}
            Students are expected to join scheduled in-browser live classes or
            in-person sessions on time and maintain respectful conduct in
            classrooms and course chat channels.
          </li>
          <li>
            <strong>Academic Guidance &amp; AI Support:</strong> The AI Study
            Assistant is a supplemental learning tool. While designed to help
            with WAEC, UTME (JAMB), and school subjects, students should verify
            critical exam details with their tutor and official syllabuses.
          </li>
          <li>
            <strong>Enrollments, Payments &amp; Rescheduling:</strong> Paid
            package fees are processed securely via authorized payment gateways
            (Paystack / Flutterwave). Rescheduling or refund requests must be
            submitted via our{" "}
            <Link to="/contact" className="font-semibold text-navy underline hover:text-gold">
              Contact page
            </Link>{" "}
            at least 24 hours before a scheduled session.
          </li>
        </ul>
      </section>

      <section className="text-sm text-ink/75 bg-cream/70 p-6 rounded-2xl border border-navy/10">
        Questions about these terms? Email us at{" "}
        <a
          href={`mailto:${SITE.primaryEmail}`}
          className="font-semibold text-navy hover:text-gold transition-colors"
        >
          {SITE.primaryEmail}
        </a>{" "}
        or call/WhatsApp{" "}
        <a
          href={`tel:${SITE.primaryPhone.replace(/\s+/g, "")}`}
          className="font-semibold text-navy hover:text-gold transition-colors"
        >
          {SITE.primaryPhoneDisplay}
        </a>
        .
      </section>
    </div>
  );
}