export default function Legal() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div>
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          Legal & Compliance
        </span>
        <h1 className="text-4xl font-bold text-navy mt-2">
          Privacy Policy & Terms of Service
        </h1>
        <p className="text-sm text-ink/60 mt-2">Last updated: December 2026</p>
      </div>

      <section className="space-y-4 bg-white p-8 rounded-2xl border border-navy/10">
        <h2 className="text-2xl font-bold text-navy">1. Privacy Policy</h2>
        <p className="text-sm text-ink/80 leading-relaxed">
          Efficient Tutors collects only the information required to deliver online
          tutoring, manage student accounts, and process course enrollments (such as
          name, email address, age group, and payment confirmation). We never sell
          student or parent data to third parties.
        </p>
        <p className="text-sm text-ink/80 leading-relaxed">
          <strong>Student & Minor Protection:</strong> For learners under 18 years of
          age, account registration and payment must be authorized by a parent or legal
          guardian. All student–tutor messaging occurs inside our monitored portal
          rather than external messaging apps.
        </p>
      </section>

      <section className="space-y-4 bg-white p-8 rounded-2xl border border-navy/10">
        <h2 className="text-2xl font-bold text-navy">2. Terms of Service</h2>
        <ul className="list-disc pl-5 space-y-2.5 text-sm text-ink/80 leading-relaxed">
          <li>
            <strong>Account Access:</strong> Portal logins, recorded video lessons, and
            downloadable PDFs are licensed for the enrolled student only and may not be
            redistributed or resold.
          </li>
          <li>
            <strong>Live Classes:</strong> Students are expected to join scheduled
            sessions on time and maintain respectful conduct in both live classrooms and
            in-app chat.
          </li>
          <li>
            <strong>Payments & Renewals:</strong> Package fees are processed securely via
            third-party payment gateways (Paystack / Flutterwave). Rescheduling or refund
            requests must be submitted via our Contact page at least 24 hours before a
            scheduled session.
          </li>
        </ul>
      </section>

      <section className="text-sm text-ink/70">
        Questions about these terms? Contact us at{" "}
        <span className="font-semibold text-navy">tjsolutionkid@gmail.com</span>.
      </section>
    </div>
  );
}