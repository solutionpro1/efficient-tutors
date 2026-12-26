import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Receipt,
  CreditCard,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Layers,
  Calendar,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { supabase } from "../../lib/supabase";
import ReceiptModal from "../../components/ReceiptModal";

const TRACK_BADGES = {
  one_on_one: {
    label: "1-on-1 Private",
    cls: "bg-navy/5 text-navy border-navy/10",
  },
  program: {
    label: "Exam Program",
    cls: "bg-navy text-gold border-navy",
  },
  general_class: {
    label: "General Class",
    cls: "bg-sky-100 text-sky-900 border-sky-200",
  },
};

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatDurationLabel(mins = 60) {
  const m = Number(mins) || 60;
  if (m === 60) return "1 hr";
  if (m === 90) return "1 hr 30 mins";
  if (m === 120) return "2 hrs";
  if (m % 60 === 0) return `${m / 60} hrs`;
  return `${m} mins`;
}

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export default function Invoices() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [testModal, setTestModal] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadInvoices = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setFeedback({ type: "error", text: error.message });
    } else {
      setInvoices(data || []);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const verifyPaymentReference = useCallback(
    async (reference) => {
      setVerifying(true);
      setFeedback({ type: "", text: "" });

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          throw new Error("Your session expired. Please sign in again.");
        }

        const res = await fetch("/api/paystack/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ reference }),
        });

        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || "Payment verification failed.");
        }

        setTestModal(null);
        setFeedback({
          type: "success",
          text: `Payment confirmed! Receipt ${payload.invoice?.receipt_number || ""} is ready and your enrollment is now active.`,
        });
        await loadInvoices();
        if (payload.invoice) {
          setActiveReceipt(payload.invoice);
        }
      } catch (err) {
        setFeedback({
          type: "error",
          text: err.message || "Could not verify payment.",
        });
      } finally {
        setVerifying(false);
      }
    },
    [loadInvoices]
  );

  useEffect(() => {
    const ref = searchParams.get("reference") || searchParams.get("trxref");
    if (!ref || !user) return;
    verifyPaymentReference(ref);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, user, verifyPaymentReference]);

  async function handleStartPayment(invoice) {
    setPayingId(invoice.id);
    setFeedback({ type: "", text: "" });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session expired. Please log in again.");
      }

      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ invoiceId: invoice.id }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Could not start payment.");
      }

      if (payload.mode === "paystack" && payload.authorization_url) {
        window.location.href = payload.authorization_url;
        return;
      }

      if (payload.mode === "test_bypass") {
        setTestModal({
          reference: payload.reference,
          amount_ngn: payload.amount_ngn,
          invoice_number: payload.invoice_number,
          title: invoice.class_title || "",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Payment initialization failed.",
      });
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-navy mt-1">
            Invoices &amp; Official Receipts
          </h1>
          <p className="text-sm text-ink/70 mt-1">
            Manage billing across your 1-on-1 plans, Exam Programs, and General
            Classes, and download PDF receipts anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            to="/dashboard/programs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-navy text-xs font-bold hover:border-gold transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-gold" /> Programs &amp; Classes
          </Link>
          <Link
            to="/dashboard/study-plan"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-navy text-xs font-bold hover:border-gold transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-gold" /> 1-on-1 Schedule
          </Link>
        </div>
      </div>

      {/* Feedback */}
      {feedback.text && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center gap-2.5 ${
            feedback.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {verifying && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold">
          Verifying your payment and activating your classes...
        </div>
      )}

      {/* Invoice List */}
      <div className="space-y-5">
        {loading ? (
          <div className="py-12 text-center text-sm text-navy/60">
            Loading your invoices...
          </div>
        ) : invoices.length === 0 ? (
          <div className="bg-white rounded-3xl border border-navy/10 p-10 text-center space-y-3">
            <Receipt className="w-10 h-10 text-gold mx-auto" />
            <h2 className="text-xl font-bold text-navy">No Invoices Yet</h2>
            <p className="text-sm text-ink/70 max-w-md mx-auto">
              Enroll in an Exam Program or General Class for instant checkout,
              or submit a 1-on-1 private study schedule for admin approval.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/dashboard/programs"
                className="px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light"
              >
                Browse Programs &amp; Classes
              </Link>
              <Link
                to="/dashboard/study-plan"
                className="px-5 py-2.5 rounded-xl border border-navy/15 text-navy text-sm font-bold hover:border-gold"
              >
                Open 1-on-1 Builder
              </Link>
            </div>
          </div>
        ) : (
          invoices.map((inv) => {
            const isPaid = inv.status === "paid";
            const isGroupInvoice = Boolean(
              inv.group_enrollment_id ||
                (inv.enrollment_type && inv.enrollment_type !== "one_on_one")
            );
            const track =
              TRACK_BADGES[inv.enrollment_type] || TRACK_BADGES.one_on_one;
            const items = inv.items || [];
            const billingCycleLabel =
              items[0]?.billing_cycle_label || "Fixed Package";

            return (
              <div
                key={inv.id}
                className="bg-white rounded-3xl border border-navy/10 shadow-sm p-6 sm:p-7 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-navy/10 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-navy">
                        {inv.invoice_number}
                      </h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${track.cls}`}
                      >
                        {track.label}
                      </span>
                      <span
                        className={`px-3 py-0.5 rounded-full text-xs font-bold border ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : inv.status === "cancelled"
                            ? "bg-slate-100 text-slate-600 border-slate-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {isPaid
                          ? "Paid • Active"
                          : inv.status === "cancelled"
                          ? "Cancelled"
                          : "Awaiting Payment"}
                      </span>
                    </div>

                    {inv.class_title && (
                      <p className="text-sm font-bold text-navy/90 mt-1">
                        {inv.class_title}
                      </p>
                    )}

                    <p className="text-xs text-ink/70 mt-1">
                      Issued {new Date(inv.created_at).toLocaleDateString()}
                      {inv.due_date && !isPaid && ` • Due ${inv.due_date}`}
                      {isGroupInvoice
                        ? ` • ${billingCycleLabel}`
                        : ` • ${inv.total_hours || 0} hrs/month${
                            Number(inv.hourly_rate_ngn) > 0
                              ? ` (${formatNaira(inv.hourly_rate_ngn)}/hr)`
                              : ""
                          }`}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-xs uppercase tracking-wider text-navy/60 font-bold">
                      {isPaid ? "Amount Paid" : "Amount Due"}
                    </p>
                    <p className="text-2xl font-bold text-navy">
                      {formatNaira(inv.amount_ngn)}
                    </p>
                  </div>
                </div>

                {/* Line Items */}
                <div
                  className={`grid gap-3 ${
                    items.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-navy text-sm">
                            {item.subject_name}
                          </p>
                          {isGroupInvoice ? (
                            <p className="text-xs text-ink/70 mt-0.5">
                              {Array.isArray(item.selected_subjects) &&
                              item.selected_subjects.length > 0
                                ? `Subjects: ${item.selected_subjects.join(", ")}`
                                : item.billing_cycle_label || "Fixed Package"}
                            </p>
                          ) : (
                            <p className="text-xs text-ink/70 mt-0.5">
                              {item.contacts_count}{" "}
                              {item.contacts_count === 1
                                ? "session"
                                : "sessions"}{" "}
                              /{" "}
                              {item.frequency_type === "weekly"
                                ? "week"
                                : "month"}{" "}
                              • {formatDurationLabel(item.duration_minutes)}{" "}
                              each
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold text-gold block">
                            {isGroupInvoice
                              ? item.billing_cycle_label || "Package"
                              : `${item.monthly_hours || 0} hrs/mo`}
                          </span>
                          {Number(item.subtotal_ngn) > 0 && (
                            <span className="text-[11px] font-bold text-navy">
                              {formatNaira(item.subtotal_ngn)}
                            </span>
                          )}
                        </div>
                      </div>

                      {(item.appointments || []).length > 0 && (
                        <div className="space-y-1 pt-1">
                          {item.appointments.map((a, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1 rounded-lg border border-navy/10"
                            >
                              <span className="font-semibold text-navy">
                                {a.frequency_type === "weekly"
                                  ? `Every ${a.day_of_week}`
                                  : a.appointment_date}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-gold font-bold">
                                <Clock className="w-3 h-3" />
                                {format12Hour(a.start_time)}–
                                {format12Hour(a.end_time)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {inv.admin_note && (
                  <p className="text-xs text-navy/80 bg-cream px-4 py-2.5 rounded-xl border border-navy/10">
                    <strong>Note:</strong> {inv.admin_note}
                  </p>
                )}

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                  {isPaid ? (
                    <button
                      type="button"
                      onClick={() => setActiveReceipt(inv)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors"
                    >
                      <Receipt className="w-4 h-4 text-gold" /> View / Download
                      Receipt
                    </button>
                  ) : inv.status === "unpaid" ? (
                    <button
                      type="button"
                      disabled={payingId === inv.id}
                      onClick={() => handleStartPayment(inv)}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
                    >
                      <CreditCard className="w-4 h-4 text-gold" />
                      {payingId === inv.id
                        ? "Preparing Checkout..."
                        : `Pay ${formatNaira(inv.amount_ngn)} with Paystack`}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Official Receipt Popup Modal */}
      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />

      {/* Test Bypass Checkout Modal */}
      {testModal && (
        <div className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-navy/10 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold uppercase tracking-wider">
                  Paystack Test Bypass Mode
                </span>
                <h3 className="text-xl font-bold text-navy mt-2">
                  Simulate Payment Confirmation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTestModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-ink/75 leading-relaxed">
              Live Paystack keys are not connected yet, so you can test the
              complete invoice → payment → receipt → activation flow below.
            </p>

            <div className="p-4 rounded-2xl bg-cream border border-navy/10 text-sm space-y-1.5">
              {testModal.title && (
                <div className="flex justify-between gap-2">
                  <span className="text-ink/70">Class / Program</span>
                  <span className="font-bold text-navy text-right">
                    {testModal.title}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-ink/70">Invoice</span>
                <span className="font-bold text-navy">
                  {testModal.invoice_number}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink/70">Reference</span>
                <span className="font-mono text-xs font-bold text-navy">
                  {testModal.reference}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-navy/10">
                <span className="font-semibold text-navy">Amount</span>
                <span className="font-bold text-gold text-base">
                  {formatNaira(testModal.amount_ngn)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={verifying}
                onClick={() => verifyPaymentReference(testModal.reference)}
                className="w-full py-3 rounded-xl bg-navy text-cream font-bold text-sm hover:bg-navy-light transition-colors disabled:opacity-60"
              >
                {verifying
                  ? "Confirming Payment..."
                  : "Simulate Successful Payment & Generate Receipt"}
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => setTestModal(null)}
                className="w-full py-2.5 rounded-xl border border-navy/15 text-navy font-semibold text-xs hover:border-gold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}