import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Lock,
  Receipt,
  Calendar,
  ArrowLeft,
  Clock,
  Layers,
} from "lucide-react";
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

  const isPrivileged = ["admin", "super_admin", "tutor"].includes(
    profile?.role
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user || isPrivileged) {
      setState({
        unlocked: true,
        hasUnpaidInvoice: false,
        hasPendingPlan: false,
      });
      setChecking(false);
      return;
    }

    let cancelled = false;

    async function checkAccess() {
      setChecking(true);
      const [{ data: plans }, { data: invoices }, { data: groupEnrollments }] =
        await Promise.all([
          supabase
            .from("student_course_plans")
            .select("status")
            .eq("student_id", user.id),
          supabase
            .from("invoices")
            .select("status")
            .eq("student_id", user.id),
          supabase
            .from("group_enrollments")
            .select("status")
            .eq("student_id", user.id),
        ]);

      if (cancelled) return;

      const planList = plans || [];
      const invList = invoices || [];
      const groupList = groupEnrollments || [];

      const hasPaidInvoice = invList.some((i) => i.status === "paid");
      const hasActivePlan = planList.some((p) =>
        ["active", "confirmed"].includes(p.status)
      );
      const hasActiveGroup = groupList.some((g) => g.status === "active");

      const hasUnpaidInvoice =
        invList.some((i) => i.status === "unpaid") ||
        groupList.some((g) => g.status === "pending_payment");
      const hasPendingPlan = planList.length > 0;

      setState({
        unlocked: hasPaidInvoice || hasActivePlan || hasActiveGroup,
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
            Active Enrollment Required
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            Unlock Your Learning Portal
          </h1>
          <p className="text-sm text-ink/75 leading-relaxed">
            {state.hasUnpaidInvoice
              ? "You have an unpaid invoice ready. Complete payment now to activate your classes and unlock Live Classes, CBT Quizzes, and Tutor Chat."
              : state.hasPendingPlan
              ? "Your 1-on-1 schedule is currently under admin review. While waiting for your invoice, you can also enroll in an open Exam Program or General Class immediately."
              : "Enroll in an Exam Program or General Class for instant access, or build a custom 1-on-1 private study schedule to unlock your learning portal."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2">
          {state.hasUnpaidInvoice ? (
            <Link
              to="/dashboard/invoices"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
            >
              <Receipt className="w-4 h-4 text-gold" /> View Invoice &amp; Pay
              Now
            </Link>
          ) : state.hasPendingPlan ? (
            <>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                <Clock className="w-4 h-4" /> 1-on-1 Awaiting Admin Approval
              </div>
              <Link
                to="/dashboard/programs"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
              >
                <Layers className="w-4 h-4 text-gold" /> Browse Programs &amp;
                Classes
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/dashboard/programs"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
              >
                <Layers className="w-4 h-4 text-gold" /> Programs &amp; Classes
              </Link>
              <Link
                to="/dashboard/study-plan"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gold/20 text-navy text-sm font-bold hover:bg-gold/30 transition-colors"
              >
                <Calendar className="w-4 h-4" /> 1-on-1 Private Plan
              </Link>
            </>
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