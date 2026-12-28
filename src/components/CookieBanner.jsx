import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie, ShieldCheck, Sliders, X } from "lucide-react";

const CONSENT_STORAGE_KEY = "et_cookie_consent_v1";

export function getCookieConsent() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.analytics === "boolean") return parsed;
    return null;
  } catch {
    return null;
  }
}

function saveCookieConsent(analyticsEnabled) {
  const payload = {
    essential: true,
    analytics: Boolean(analyticsEnabled),
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(
    new CustomEvent("et-cookie-consent-updated", { detail: payload })
  );
  return payload;
}

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analyticsChoice, setAnalyticsChoice] = useState(true);

  useEffect(() => {
    const saved = getCookieConsent();
    if (!saved) {
      setVisible(true);
    } else {
      setAnalyticsChoice(Boolean(saved.analytics));
    }

    function handleOpenSettings() {
      const current = getCookieConsent();
      setAnalyticsChoice(current ? Boolean(current.analytics) : true);
      setShowCustomize(true);
      setVisible(true);
    }

    window.addEventListener("et-open-cookie-settings", handleOpenSettings);
    return () =>
      window.removeEventListener("et-open-cookie-settings", handleOpenSettings);
  }, []);

  if (!visible) return null;

  const hasPriorChoice = Boolean(getCookieConsent());

  function handleAcceptAll() {
    saveCookieConsent(true);
    setAnalyticsChoice(true);
    setShowCustomize(false);
    setVisible(false);
  }

  function handleEssentialOnly() {
    saveCookieConsent(false);
    setAnalyticsChoice(false);
    setShowCustomize(false);
    setVisible(false);
  }

  function handleSaveCustom() {
    saveCookieConsent(analyticsChoice);
    setShowCustomize(false);
    setVisible(false);
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie and Privacy Preferences"
      className="fixed bottom-4 left-4 right-4 sm:right-24 sm:max-w-lg z-[85] print:hidden"
    >
      <div className="bg-white rounded-3xl border border-navy/15 shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-navy text-gold flex items-center justify-center shrink-0">
              <Cookie className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-gold">
                  NDPR &amp; NDPA Privacy Notice
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-navy leading-snug">
                Your Privacy &amp; Cookie Choices
              </h2>
            </div>
          </div>

          {hasPriorChoice && (
            <button
              type="button"
              onClick={() => setVisible(false)}
              aria-label="Close cookie preferences"
              className="p-1 rounded-lg text-navy/50 hover:text-navy hover:bg-navy/5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="text-xs text-ink/75 leading-relaxed">
          We use strictly necessary storage for secure portal sign-in,
          anti-bot protection, and chat unread states. With your permission, we
          also enable privacy-friendly site analytics to improve our classes.
          Read our{" "}
          <Link
            to="/legal"
            className="font-bold text-navy underline hover:text-gold"
          >
            Privacy Policy
          </Link>
          .
        </p>

        {showCustomize && (
          <div className="space-y-2.5 p-3.5 rounded-2xl bg-cream/75 border border-navy/10 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-navy inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  Strictly Necessary (Always On)
                </p>
                <p className="text-[11px] text-ink/65 mt-0.5">
                  Authentication sessions (Supabase), bot protection (Cloudflare
                  Turnstile), and portal UI state.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                Required
              </span>
            </div>

            <label className="flex items-start justify-between gap-3 pt-2.5 border-t border-navy/10 cursor-pointer">
              <div>
                <p className="font-bold text-navy">
                  Performance Analytics (Vercel Analytics)
                </p>
                <p className="text-[11px] text-ink/65 mt-0.5">
                  Aggregated page-view insights without cross-site ad tracking.
                </p>
              </div>
              <input
                type="checkbox"
                checked={analyticsChoice}
                onChange={(e) => setAnalyticsChoice(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-navy rounded shrink-0"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {!showCustomize ? (
            <button
              type="button"
              onClick={() => setShowCustomize(true)}
              className="inline-flex items-center gap-1 text-xs font-bold text-navy/70 hover:text-navy"
            >
              <Sliders className="w-3.5 h-3.5 text-gold" /> Customize
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveCustom}
              className="px-4 py-2 rounded-xl bg-gold text-navy text-xs font-bold hover:opacity-95"
            >
              Save Preferences
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleEssentialOnly}
              className="px-3.5 py-2 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold transition-colors"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={handleAcceptAll}
              className="px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}