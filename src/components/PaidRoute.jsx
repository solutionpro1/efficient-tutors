import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock, Receipt, Calendar, ArrowLeft, Clock } from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";

export default function PaidRoute({ children }) {
  const { user, profile, loading: authLoading } = useAuth();
  const [checking, setChecking] = useState(true);
  const [state, setState] = useState({
    unlocked: false,
    hasUnpaidInvoice: false,
    hasPendingPlan: false,
  });

  const isPrivileged = ["admin", "super_admin", "tutor"].includes(profile?.role);

  useEffect(() => {
    if (authLoading) return;
    if (!user || isPrivileged) {
      setState({ unlocked: true, hasUnpaidInvoice: false, hasPendingPlan: false });
      setChecking(false);
      return;
    }

    let cancelled = false;

    async function checkAccess() {
      setChecking(true);
      const [{ data: plans }, { data: invoices }] = await Promise.all([
        supabase
          .from("student_course_plans")
          .select("status")
          .eq("student_id", user.id),
        supabase
          .from("invoices")
          .select("status")
          .eq("student_id", user.id),
      ]);

      if (cancelled) return;

      const planList = plans || [];
      const invList = invoices || [];

      const hasPaidInvoice = invList.some((i) => i.status === "paid");
      const hasActivePlan = planList.some((p) => p.status === "active");
      const hasUnpaidInvoice = invList.some((i) => i.status === "unpaid");
      const hasPendingPlan = planList.length > 0;

      setState({
        unlocked: hasPaidInvoice || hasActivePlan,
        hasUnpaidInvoice,
        hasPendingPlan,
      });
      setChecking(false);
    }

    checkAccess();
    return () => {
      cancelled = true;
    };
  }, [user, isPrivileged, authLoading]);

  if (authLoading || checking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-navy/60">
        Checking enrollment status...
      </div>
    );
  }

  if (state.unlocked) {
    return children;
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-16">
      <div className="bg-white rounded-3xl border border-navy/10 shadow-sm p-8 sm:p-10 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Enrollment Required
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            Portal Locked Until Payment
          </h1>
          <p className="text-sm text-ink/75 leading-relaxed">
            {state.hasUnpaidInvoice
              ? "Your subject schedule has been approved! Complete your invoice payment to activate your 1-hour appointments and unlock Live Classes, CBT Quizzes, and Tutor Chat."
              : state.hasPendingPlan
              ? "Your subjects and 1-hour contact appointments are currently under admin review. Once approved, your invoice will appear here so you can unlock full portal access."
              : "Submit your subjects and preferred 1-hour contact appointments first. Once approved and paid, your full learning portal unlocks automatically."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {state.hasUnpaidInvoice ? (
            <Link
              to="/dashboard/invoices"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
            >
              <Receipt className="w-4 h-4 text-gold" /> View Invoice &amp; Pay Now
            </Link>
          ) : state.hasPendingPlan ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
              <Clock className="w-4 h-4" /> Awaiting Admin Approval &amp; Invoice
            </div>
          ) : (
            <Link
              to="/dashboard/study-plan"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
            >
              <Calendar className="w-4 h-4 text-gold" /> Set Up Subjects &amp; Schedule
            </Link>
          )}

          <Link
            to="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-navy/15 text-navy text-sm font-bold hover:border-gold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}