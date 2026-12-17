import { Link } from "react-router-dom";
import { GraduationCap, Mail, Phone, MessageCircle } from "lucide-react";
import { SITE } from "../data/siteContent";

export default function Footer() {
  const whatsappUrl = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${SITE.brandName}, I'd like to learn more about your classes.`
  )}`;

  return (
    <footer className="bg-navy text-cream/80 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand Column */}
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gold text-navy flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-serif text-xl font-bold text-white block leading-none">
                {SITE.brandName}
              </span>
              <span className="text-[10px] uppercase tracking-widest text-gold font-semibold">
                {SITE.subTagline}
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed max-w-md text-cream/75">
            {SITE.tagline}. Access built-in in-browser live classes, recorded
            lessons, downloadable PDF worksheets, direct tutor chat, and 24/7 AI
            study support—plus in-person tutorials and international student
            cohorts.
          </p>

          <div className="space-y-2 pt-1 text-xs sm:text-sm">
            <a
              href={`mailto:${SITE.primaryEmail}`}
              className="flex items-center gap-2 text-cream/80 hover:text-gold transition-colors w-fit"
            >
              <Mail className="w-4 h-4 text-gold shrink-0" />
              {SITE.primaryEmail}
            </a>
            <a
              href={`tel:${SITE.primaryPhone.replace(/\s+/g, "")}`}
              className="flex items-center gap-2 text-cream/80 hover:text-gold transition-colors w-fit"
            >
              <Phone className="w-4 h-4 text-gold shrink-0" />
              {SITE.primaryPhoneDisplay}
              {SITE.secondaryPhone ? ` • ${SITE.secondaryPhone}` : ""}
            </a>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-gold font-semibold hover:text-gold-light transition-colors pt-1"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              Chat on WhatsApp • @efficienttutors
            </a>
          </div>
        </div>

        {/* Explore Links */}
        <div className="md:col-span-3">
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
            Explore
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/about" className="hover:text-gold transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-gold transition-colors">
                Programs &amp; Services
              </Link>
            </li>
            <li>
              <Link to="/portfolio" className="hover:text-gold transition-colors">
                Success Stories
              </Link>
            </li>
            <li>
              <Link to="/pricing" className="hover:text-gold transition-colors">
                Pricing &amp; Packages
              </Link>
            </li>
            <li>
              <Link to="/resources" className="hover:text-gold transition-colors">
                Study Resources
              </Link>
            </li>
          </ul>
        </div>

        {/* Support & Portal Links */}
        <div className="md:col-span-4">
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
            Portal &amp; Support
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/signup" className="hover:text-gold transition-colors">
                Create Student Account
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-gold transition-colors">
                Student &amp; Tutor Login
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-gold transition-colors">
                Contact &amp; In-Person Inquiries
              </Link>
            </li>
            <li>
              <Link to="/legal" className="hover:text-gold transition-colors">
                Privacy Policy &amp; Terms
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-6 px-4 text-center text-xs text-cream/55">
        © {new Date().getFullYear()} {SITE.brandName} — {SITE.tagline}. All
        rights reserved.
      </div>
    </footer>
  );
}