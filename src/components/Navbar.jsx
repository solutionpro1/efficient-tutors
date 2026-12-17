import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X, GraduationCap, LayoutDashboard } from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { SITE } from "../data/siteContent";

const navLinks = [
  { name: "Home", path: "/", end: true },
  { name: "About", path: "/about" },
  { name: "Services", path: "/services" },
  { name: "Results", path: "/portfolio" },
  { name: "Pricing", path: "/pricing" },
  { name: "Resources", path: "/resources" },
  { name: "Contact", path: "/contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-50 bg-cream/95 backdrop-blur border-b border-navy/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 shrink-0"
        >
          <div className="w-10 h-10 rounded-xl bg-navy text-gold flex items-center justify-center shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <span className="font-serif text-xl font-bold text-navy tracking-tight block leading-none">
              {SITE.brandName}
            </span>
            <span className="text-[11px] uppercase tracking-widest text-gold font-semibold">
              {SITE.subTagline}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-7">
          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.end}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive
                    ? "text-gold font-semibold"
                    : "text-navy/80 hover:text-navy"
                }`
              }
            >
              {link.name}
            </NavLink>
          ))}
        </nav>

        {/* Desktop Auth CTA */}
        <div className="hidden lg:flex items-center gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-navy text-cream text-sm font-semibold hover:bg-navy-light transition-colors shadow-sm"
            >
              <LayoutDashboard className="w-4 h-4 text-gold" /> My Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 text-sm font-semibold text-navy hover:text-gold transition-colors"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                className="px-5 py-2.5 rounded-full bg-navy text-cream text-sm font-semibold hover:bg-navy-light transition-colors shadow-sm"
              >
                Join a Class
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="lg:hidden p-2 text-navy rounded-lg hover:bg-navy/5"
          aria-label="Toggle Menu"
          aria-expanded={open}
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {open && (
        <div className="lg:hidden bg-cream border-t border-navy/10 px-4 py-5 space-y-2 shadow-lg">
          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block py-2 px-2 rounded-lg text-base font-medium transition-colors ${
                  isActive
                    ? "text-gold font-bold bg-navy/5"
                    : "text-navy hover:text-gold"
                }`
              }
            >
              {link.name}
            </NavLink>
          ))}

          <div className="pt-3 mt-2 border-t border-navy/10 flex flex-col gap-2.5">
            {user ? (
              <Link
                to="/dashboard"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-navy text-cream font-semibold"
              >
                <LayoutDashboard className="w-4 h-4 text-gold" /> My Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl border border-navy/20 text-navy font-semibold"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl bg-navy text-cream font-semibold"
                >
                  Join a Class
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}