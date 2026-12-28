import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  Phone,
  AtSign,
  Send,
  CheckCircle2,
  MessageCircle,
  Globe,
  Sparkles,
} from "lucide-react";
import { SITE, SUBJECT_TRACKS } from "../data/siteContent";
import { useToast } from "../lib/ToastContext";
import TurnstileWidget from "../components/TurnstileWidget";

const FORMAT_OPTIONS = [
  "Built-In Online Classes",
  "In-Person Tutorials",
  "International Online Program",
];

const INITIAL_FORM = {
  fullName: "",
  email: "",
  phone: "",
  ageGroup: "Ages 14 – 18 (WAEC, UTME & Exam Prep)",
  format: FORMAT_OPTIONS[0],
  subject: SUBJECT_TRACKS[0].name,
  message: "",
};

export default function Contact() {
  const { toast } = useToast();
  const turnstileEnabled = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  // Anti-bot honeypot & Cloudflare Turnstile token
  const [website, setWebsite] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  function resetCaptcha() {
    setCaptchaToken("");
    setTurnstileResetKey((k) => k + 1);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (turnstileEnabled && !captchaToken) {
      toast.warning(
        "Please complete the quick security check before sending your message.",
        "Security Check Required"
      );
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          website,
          turnstileToken: captchaToken,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            "We couldn't save your message right now. Please try again or reach us on WhatsApp."
        );
      }

      resetCaptcha();
      setSubmitted(true);
      toast.success(
        "Your inquiry has been received! Our academic team will reply shortly.",
        "Inquiry Sent"
      );
    } catch (err) {
      resetCaptcha();
      toast.error(
        err.message ||
          "We couldn't save your message right now. Please try again or reach us on WhatsApp.",
        "Could Not Send"
      );
    } finally {
      setSubmitting(false);
    }
  }

  const whatsappDirectUrl = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${SITE.brandName}, I'd like to inquire about classes and enrollment.`
  )}`;

  const whatsappPrefilledUrl = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${SITE.brandName}!\nName: ${form.fullName}\nEmail: ${form.email}\nPhone: ${
      form.phone || "N/A"
    }\nTrack: ${form.ageGroup}\nFormat: ${form.format}\nSubject: ${
      form.subject
    }\nMessage: ${form.message}`
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid lg:grid-cols-12 gap-12 items-start">
        {/* Left Info */}
        <div className="lg:col-span-5 space-y-6">
          <span className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-gold font-bold">
            <Sparkles className="w-3.5 h-3.5" /> Contact {SITE.brandName}
          </span>
          <h1 className="text-4xl font-bold text-navy leading-tight">
            Let&apos;s Talk About Your Academic Goals
          </h1>
          <p className="text-ink/75 leading-relaxed">
            Have questions about our WAEC &amp; UTME classes, built-in in-browser
            live classrooms, in-person tutorials, or international student
            cohorts? Send us a message or reach out directly below.
          </p>

          <div className="space-y-4 pt-2 text-sm text-navy">
            <a
              href={`mailto:${SITE.primaryEmail}`}
              className="flex items-center gap-3 group"
            >
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold group-hover:bg-navy transition-colors">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-ink/60 font-medium">Public Email</p>
                <span className="font-semibold group-hover:text-gold transition-colors">
                  {SITE.primaryEmail}
                </span>
              </div>
            </a>

            <a
              href={`tel:${SITE.primaryPhone.replace(/\s+/g, "")}`}
              className="flex items-center gap-3 group"
            >
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold group-hover:bg-navy transition-colors">
                <Phone className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-ink/60 font-medium">
                  Call / WhatsApp
                </p>
                <span className="font-semibold group-hover:text-gold transition-colors">
                  {SITE.primaryPhoneDisplay}
                  {SITE.secondaryPhone ? ` • ${SITE.secondaryPhone}` : ""}
                </span>
              </div>
            </a>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-ink/60 font-medium">Class Modes</p>
                <span className="font-semibold">
                  Online Worldwide • In-Person Tutorials Available
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center text-gold">
                <AtSign className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-ink/60 font-medium">Social Handle</p>
                <span className="font-semibold">@efficienttutors</span>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors shadow-sm"
            >
              <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
            </a>
          </div>
        </div>

        {/* Right Form */}
        <div className="lg:col-span-7 bg-white p-8 sm:p-10 rounded-3xl border border-navy/10 shadow-sm">
          {submitted ? (
            <div className="py-10 text-center space-y-5">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-navy">Inquiry Saved!</h2>
                <p className="text-ink/75 max-w-md mx-auto text-sm leading-relaxed">
                  Thanks,{" "}
                  <span className="font-semibold text-navy">
                    {form.fullName}
                  </span>
                  . Your{" "}
                  <span className="font-semibold text-navy">
                    {form.format.toLowerCase()}
                  </span>{" "}
                  request has been logged for our team, and we&apos;ll reply to{" "}
                  <span className="font-semibold text-navy">{form.email}</span>{" "}
                  shortly.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href={whatsappPrefilledUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> Follow Up on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setForm(INITIAL_FORM);
                    resetCaptcha();
                  }}
                  className="px-4 py-2.5 text-sm font-semibold text-navy/75 hover:text-gold"
                >
                  Send another message
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Hidden honeypot field for bots */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) =>
                      setForm({ ...form, fullName: e.target.value })
                    }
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
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="e.g. 0801 234 5678"
                    className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">
                    Primary Subject Track
                  </label>
                  <select
                    value={form.subject}
                    onChange={(e) =>
                      setForm({ ...form, subject: e.target.value })
                    }
                    className="w-full px-4 py-3 rounded-xl border border-navy/15 bg-white focus:outline-none focus:border-gold"
                  >
                    {SUBJECT_TRACKS.map((track) => (
                      <option key={track.name} value={track.name}>
                        {track.name}
                      </option>
                    ))}
                    <option value="Multiple Subjects / Full Exam Prep">
                      Multiple Subjects / Full Exam Prep
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">
                  Preferred Learning Format
                </label>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {FORMAT_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setForm({ ...form, format: option })}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors text-center ${
                        form.format === option
                          ? "bg-navy text-cream border-navy"
                          : "bg-cream/50 text-navy border-navy/15 hover:border-gold"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">
                  Student Age Group
                </label>
                <select
                  value={form.ageGroup}
                  onChange={(e) =>
                    setForm({ ...form, ageGroup: e.target.value })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-navy/15 bg-white focus:outline-none focus:border-gold"
                >
                  <option>Ages 8 – 13 (Foundational)</option>
                  <option>Ages 14 – 18 (WAEC, UTME &amp; Exam Prep)</option>
                  <option>Ages 19 – 29 (University &amp; International)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">
                  How can we help?
                </label>
                <textarea
                  rows="4"
                  required
                  value={form.message}
                  onChange={(e) =>
                    setForm({ ...form, message: e.target.value })
                  }
                  placeholder="Tell us the subjects, exam goals (e.g. WAEC/UTME), or preferred schedule..."
                  className="w-full px-4 py-3 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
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
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-55"
              >
                <Send className="w-4 h-4" />
                {submitting ? "Sending Inquiry..." : "Send Message"}
              </button>

              <p className="text-[11px] text-center text-ink/60">
                Your details are used strictly to respond to your inquiry under
                our{" "}
                <Link
                  to="/legal"
                  className="font-semibold text-navy underline hover:text-gold"
                >
                  NDPR Privacy Policy
                </Link>
                .
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}