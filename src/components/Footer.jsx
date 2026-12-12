import { Link } from "react-router-dom";
import { GraduationCap } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-navy text-cream/80 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-lg bg-gold text-navy flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-serif text-xl font-bold text-white">
              Efficient Tutors
            </span>
          </div>
          <p className="text-sm leading-relaxed max-w-md text-cream/70">
            An all-in-one learning hub built for students aged 8–29. Access structured
            study materials, recorded video lessons, live online classes, and direct
            tutor chat—all inside one distraction-free portal.
          </p>
          <p className="mt-4 text-xs text-gold font-medium">@efficienttutors</p>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
            Explore
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/about" className="hover:text-gold transition-colors">About Us</Link></li>
            <li><Link to="/services" className="hover:text-gold transition-colors">Services & Offerings</Link></li>
            <li><Link to="/portfolio" className="hover:text-gold transition-colors">Success Stories</Link></li>
            <li><Link to="/pricing" className="hover:text-gold transition-colors">Pricing & Packages</Link></li>
            <li><Link to="/resources" className="hover:text-gold transition-colors">Blog & Resources</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
            Support & Legal
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/contact" className="hover:text-gold transition-colors">Contact Us</Link></li>
            <li><Link to="/login" className="hover:text-gold transition-colors">Student & Tutor Login</Link></li>
            <li><Link to="/legal" className="hover:text-gold transition-colors">Privacy Policy & Terms</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-6 text-center text-xs text-cream/50">
        © {new Date().getFullYear()} Efficient Tutors. All rights reserved.
      </div>
    </footer>
  );
}