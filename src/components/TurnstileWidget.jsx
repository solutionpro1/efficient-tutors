import { useEffect, useRef, useState } from "react";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let turnstileScriptPromise = null;

function loadTurnstileScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.turnstile) return Promise.resolve(window.turnstile);

  if (!turnstileScriptPromise) {
    turnstileScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector(
        `script[src^="${TURNSTILE_SCRIPT_SRC}"]`
      );
      if (existing) {
        existing.addEventListener("load", () => resolve(window.turnstile));
        existing.addEventListener("error", () =>
          reject(new Error("Failed to load Cloudflare Turnstile."))
        );
        return;
      }

      const script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () =>
        reject(new Error("Failed to load Cloudflare Turnstile."));
      document.head.appendChild(script);
    });
  }

  return turnstileScriptPromise;
}

export default function TurnstileWidget({
  onVerify,
  onExpire,
  onError,
  resetKey = 0,
  theme = "light",
  size = "normal",
  className = "",
}) {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);

  // Keep latest callbacks in refs so parent re-renders don't tear down the iframe
  const callbacksRef = useRef({ onVerify, onExpire, onError });
  callbacksRef.current = { onVerify, onExpire, onError };

  useEffect(() => {
    if (!siteKey) return undefined;

    let cancelled = false;
    setLoadFailed(false);

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !containerRef.current || !turnstile) return;

        if (widgetIdRef.current !== null) {
          try {
            turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup errors
          }
          widgetIdRef.current = null;
        }

        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          size,
          callback: (token) => {
            callbacksRef.current.onVerify?.(token);
          },
          "expired-callback": () => {
            callbacksRef.current.onVerify?.("");
            callbacksRef.current.onExpire?.();
          },
          "error-callback": () => {
            callbacksRef.current.onVerify?.("");
            callbacksRef.current.onError?.();
          },
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, theme, size]);

  // Programmatic reset after failed submit or single-use consumption
  useEffect(() => {
    if (!resetKey || widgetIdRef.current === null || !window.turnstile) return;
    try {
      window.turnstile.reset(widgetIdRef.current);
    } catch {
      // Ignore reset errors
    }
  }, [resetKey]);

  if (!siteKey) return null;

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div ref={containerRef} className="min-h-[65px]" />
      {loadFailed && (
        <p className="text-[11px] text-rose-600 mt-1 text-center">
          Security check could not load. Please disable strict ad-blockers or
          refresh this page.
        </p>
      )}
    </div>
  );
}