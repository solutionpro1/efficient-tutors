import { useState } from "react";
import { Mail, Phone, AtSign, Send, CheckCircle2 } from "lucide-react";

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid lg:grid-cols-12 gap-12 items-start">
        {/* Left Info */}
        <div className="lg:col-span-5 space-y-6">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Contact Us
          </span>
          <h1 className="text-4xl font-bold text-navy">Let's Talk About Your Goals</h1>
          <p className="text-ink/75 leading-relaxed">
            Have a question about our subjects, live classes, or group packages? Send us a
            note and our team will respond promptly.
          </p>

          <div className="space-y-4 pt-2 text-sm text-navy">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold">
                <Mail className="w-5 h-5" />
              </div>
              <span>tjsolutionkid@gmail.com</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold">
                <Phone className="w-5 h-5" />
              </div>
              <span>09164492160</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold">
                <AtSign className="w-5 h-5" />
              </div>
              <span>@efficienttutors</span>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="lg:col-span-7 bg-white p-8 sm:p-10 rounded-3xl border border-navy/10 shadow-sm">
          {submitted ? (
            <div className="py-12 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="text-2xl font-bold text-navy">Message Received!</h2>
              <p className="text-ink/75 max-w-md mx-auto">
                Thanks for reaching out to Efficient Tutors. We'll reply to your email
                shortly.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="text-sm font-semibold text-gold hover:underline"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Your name"
                    className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">
                  Student Age Group
                </label>
                <select className="w-full px-4 py-3 rounded-xl border border-navy/15 bg-white focus:outline-none focus:border-gold">
                  <option>Ages 8 – 13 (Foundational)</option>
                  <option>Ages 14 – 18 (Secondary & Exam Prep)</option>
                  <option>Ages 19 – 29 (University & Skills)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">
                  How can we help?
                </label>
                <textarea
                  rows="4"
                  required
                  placeholder="Tell us the subjects or exam goals you're focused on..."
                  className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors"
              >
                <Send className="w-4 h-4" /> Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}