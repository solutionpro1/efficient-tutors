import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    defaultTitle: "Confirmed",
    wrap: "bg-white border-emerald-300 text-navy shadow-emerald-950/10",
    iconWrap: "bg-emerald-100 text-emerald-700",
    bar: "bg-emerald-500",
  },
  error: {
    icon: AlertCircle,
    defaultTitle: "Action Failed",
    wrap: "bg-white border-rose-300 text-navy shadow-rose-950/10",
    iconWrap: "bg-rose-100 text-rose-700",
    bar: "bg-rose-500",
  },
  warning: {
    icon: AlertTriangle,
    defaultTitle: "Heads Up",
    wrap: "bg-white border-amber-300 text-navy shadow-amber-950/10",
    iconWrap: "bg-amber-100 text-amber-800",
    bar: "bg-amber-500",
  },
  info: {
    icon: Info,
    defaultTitle: "Notice",
    wrap: "bg-white border-navy/20 text-navy shadow-navy/10",
    iconWrap: "bg-navy text-gold",
    bar: "bg-gold",
  },
};

function ToastItem({ item, onDismiss }) {
  const [visible, setVisible] = useState(false);
  const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
  const Icon = style.icon;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border shadow-xl transition-all duration-300 ease-out ${
        style.wrap
      } ${
        visible
          ? "translate-y-0 opacity-100 scale-100"
          : "-translate-y-3 opacity-0 scale-95"
      }`}
    >
      <div className="p-4 flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.iconWrap}`}
        >
          <Icon className="w-5 h-5" />
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-navy">
            {item.title || style.defaultTitle}
          </p>
          <p className="text-xs sm:text-sm text-ink/80 mt-0.5 leading-snug break-words">
            {item.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label="Dismiss notification"
          className="p-1 rounded-lg text-navy/45 hover:text-navy hover:bg-navy/5 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className={`h-1 w-full opacity-80 ${style.bar}`} />
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const timersRef = useRef({});
  const confirmResolverRef = useRef(null);

  const dismiss = useCallback((id) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type = "info", title = "", message = "", duration = 4200 }) => {
      if (!message) return null;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => {
        const next = [...prev, { id, type, title, message }];
        return next.slice(-4);
      });

      if (duration > 0) {
        timersRef.current[id] = setTimeout(() => {
          dismiss(id);
        }, duration);
      }
      return id;
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      show: showToast,
      dismiss,
      success: (message, title = "Confirmed", duration = 4000) =>
        showToast({ type: "success", title, message, duration }),
      error: (message, title = "Action Failed", duration = 5500) =>
        showToast({ type: "error", title, message, duration }),
      warning: (message, title = "Heads Up", duration = 4800) =>
        showToast({ type: "warning", title, message, duration }),
      info: (message, title = "Notice", duration = 4200) =>
        showToast({ type: "info", title, message, duration }),
    }),
    [showToast, dismiss]
  );

  const resolveConfirm = useCallback((result) => {
    if (confirmResolverRef.current) {
      confirmResolverRef.current(result);
      confirmResolverRef.current = null;
    }
    setConfirmState(null);
  }, []);

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      if (confirmResolverRef.current) {
        confirmResolverRef.current(false);
      }
      confirmResolverRef.current = resolve;
      setConfirmState({
        title: options.title || "Confirm Action",
        message: options.message || "Are you sure you want to continue?",
        confirmText: options.confirmText || "Confirm",
        cancelText: options.cancelText || "Cancel",
        tone: options.tone || "danger", // danger | primary
      });
    });
  }, []);

  useEffect(() => {
    if (!confirmState) return;
    function onKeyDown(e) {
      if (e.key === "Escape") resolveConfirm(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmState, resolveConfirm]);

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach(clearTimeout);
    };
  }, []);

  const value = useMemo(
    () => ({ toast, confirm, showToast, dismiss }),
    [toast, confirm, showToast, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Floating Pop-Out Toast Stack */}
      <div className="pointer-events-none fixed top-5 left-4 right-4 sm:left-auto sm:right-6 z-[100] flex flex-col gap-3 sm:w-full sm:max-w-sm print:hidden">
        {toasts.map((item) => (
          <ToastItem key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>

      {/* Global Branded Confirm Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[110] bg-navy/65 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          onClick={() => resolveConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  confirmState.tone === "danger"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-navy text-gold"
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-navy leading-snug">
                  {confirmState.title}
                </h3>
                <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-navy/10">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs sm:text-sm font-bold hover:border-gold"
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white transition-colors ${
                  confirmState.tone === "danger"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-navy hover:bg-navy-light"
                }`}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside a ToastProvider");
  }
  return ctx;
}