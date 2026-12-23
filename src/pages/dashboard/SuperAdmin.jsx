import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Shield,
  Users,
  Inbox,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Calendar,
  Clock,
  Receipt,
  Sliders,
  Send,
  Printer,
  X,
  Banknote,
  Ban,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../data/siteContent";
import BrandLogo from "../../components/BrandLogo";
import LeadsManager from "../../components/LeadsManager";

const ROLE_BADGES = {
  super_admin: "bg-navy text-gold border-navy",
  admin: "bg-gold/20 text-navy border-gold/40",
  tutor: "bg-sky-100 text-sky-800 border-sky-200",
  student: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

const PLAN_STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  invoiced: "bg-sky-50 text-sky-800 border-sky-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  paused: "bg-slate-100 text-slate-700 border-slate-200",
};

const INVOICE_STATUS_BADGES = {
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  unpaid: "bg-amber-50 text-amber-900 border-amber-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function getDefaultDueDate(daysAhead = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split("T")[0];
}

function generateInvoiceNumber() {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${ym}-${rand}`;
}

export default function SuperAdmin() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = ["admin", "super_admin"].includes(profile?.role);
  const isSuperAdmin = profile?.role === "super_admin";

  const [users, setUsers] = useState([]);
  const [studyPlans, setStudyPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [plansError, setPlansError] = useState("");
  const [billingError, setBillingError] = useState("");

  // Editable billing metrics (backed by public.billing_settings)
  const [billingSettings, setBillingSettings] = useState({
    hourly_rate_ngn: 5000,
    weeks_per_month: 4,
    default_note:
      "Payment activates your scheduled 1-hour tutoring sessions and unlocks full portal access.",
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [stats, setStats] = useState({
    users: 0,
    newLeads: 0,
    pendingPlans: 0,
    unpaidInvoices: 0,
    paidRevenue: 0,
  });

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [planSearch, setPlanSearch] = useState("");
  const [planStatusFilter, setPlanStatusFilter] = useState("all");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("all"); // all | schedules | billing | leads | users

  const [updatingId, setUpdatingId] = useState(null);
  const [updatingPlanKey, setUpdatingPlanKey] = useState(null);
  const [updatingInvoiceId, setUpdatingInvoiceId] = useState(null);

  // Approve & Push Invoice modal state
  const [invoiceDraft, setInvoiceDraft] = useState(null);
  const [sendingInvoice, setSendingInvoice] = useState(false);

  // Printable Receipt modal state
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [feedback, setFeedback] = useState({ type: "", text: "" });

  async function loadAdminData() {
    setLoading(true);
    setFeedback({ type: "", text: "" });
    setPlansError("");
    setBillingError("");

    try {
      const [
        { data: profileRows, error: profilesErr },
        { count: newLeadsCount },
        { data: planRows, error: planQueryErr },
        { data: settingsRow, error: settingsErr },
        { data: invoiceRows, error: invQueryErr },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("inquiries")
          .select("id", { count: "exact", head: true })
          .eq("status", "new"),
        supabase
          .from("student_course_plans")
          .select("*, course_appointments(*)")
          .order("created_at", { ascending: false }),
        supabase
          .from("billing_settings")
          .select("*")
          .eq("id", 1)
          .maybeSingle(),
        supabase
          .from("invoices")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      if (profilesErr) throw profilesErr;

      const list = profileRows || [];
      setUsers(list);

      let plansList = [];
      if (planQueryErr) {
        setPlansError(
          planQueryErr.message ||
            "Could not load student study plans. Make sure the SQL migration has been run in Supabase."
        );
      } else {
        plansList = planRows || [];
      }
      setStudyPlans(plansList);

      if (settingsRow) {
        setBillingSettings({
          hourly_rate_ngn: Number(settingsRow.hourly_rate_ngn ?? 5000),
          weeks_per_month: Number(settingsRow.weeks_per_month ?? 4),
          default_note:
            settingsRow.default_note ||
            "Payment activates your scheduled 1-hour tutoring sessions and unlocks full portal access.",
        });
      }

      let invList = [];
      if (settingsErr || invQueryErr) {
        setBillingError(
          (settingsErr || invQueryErr)?.message ||
            "Could not load billing tables. Run the billing SQL migration in Supabase."
        );
      } else {
        invList = invoiceRows || [];
      }
      setInvoices(invList);

      const pendingCount = plansList.filter((p) => p.status === "pending").length;
      const unpaidCount = invList.filter((i) => i.status === "unpaid").length;
      const paidTotal = invList
        .filter((i) => i.status === "paid")
        .reduce((sum, i) => sum + Number(i.amount_ngn || 0), 0);

      setStats({
        users: list.length,
        newLeads: newLeadsCount || 0,
        pendingPlans: pendingCount,
        unpaidInvoices: unpaidCount,
        paidRevenue: paidTotal,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not load admin data from Supabase.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAdmin, authLoading]);

  async function handleSaveBillingSettings(e) {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback({ type: "", text: "" });

    try {
      const rate = Math.max(0, Math.round(Number(billingSettings.hourly_rate_ngn) || 0));
      const weeks = Math.min(5, Math.max(1, Math.round(Number(billingSettings.weeks_per_month) || 4)));

      const { error } = await supabase
        .from("billing_settings")
        .upsert({
          id: 1,
          hourly_rate_ngn: rate,
          weeks_per_month: weeks,
          default_note: billingSettings.default_note.trim(),
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setBillingSettings((prev) => ({
        ...prev,
        hourly_rate_ngn: rate,
        weeks_per_month: weeks,
      }));
      setFeedback({
        type: "success",
        text: `Billing metrics updated: ${formatNaira(rate)}/hr × ${weeks} weeks/month.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not save billing metrics.",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  function openInvoiceModal(group) {
    const rate = Number(billingSettings.hourly_rate_ngn) || 0;
    const weeks = Number(billingSettings.weeks_per_month) || 4;

    const billablePlans = group.plans.filter((p) => p.status !== "paused");
    const targetPlans = billablePlans.length > 0 ? billablePlans : group.plans;

    const items = targetPlans.map((p) => {
      const monthlyHours =
        p.frequency_type === "weekly"
          ? Number(p.contacts_count) * weeks
          : Number(p.contacts_count);

      return {
        plan_id: p.id,
        subject_name: p.subject_name,
        frequency_type: p.frequency_type,
        contacts_count: p.contacts_count,
        monthly_hours: monthlyHours,
        appointments: (p.course_appointments || []).map((a) => ({
          frequency_type: a.frequency_type,
          day_of_week: a.day_of_week,
          appointment_date: a.appointment_date,
          start_time: a.start_time,
          end_time: a.end_time,
        })),
      };
    });

    const totalHours = items.reduce((sum, i) => sum + i.monthly_hours, 0);
    const autoAmount = totalHours * rate;

    setInvoiceDraft({
      student_id: group.student_id,
      studentName: group.studentName,
      studentEmail: group.studentEmail,
      items,
      totalHours,
      hourlyRate: rate,
      weeksPerMonth: weeks,
      autoAmount,
      amountNgn: autoAmount,
      dueDate: getDefaultDueDate(7),
      adminNote: billingSettings.default_note || "",
    });
  }

  async function triggerInvoiceEmail(invoiceId) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        return { emailSent: false, reason: "Missing active session token." };
      }

      const res = await fetch("/api/billing/send-invoice-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ invoiceId }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { emailSent: false, reason: data.error || "Email request failed." };
      }
      return data;
    } catch (err) {
      return { emailSent: false, reason: err.message };
    }
  }

  async function handleApproveAndSendInvoice(e) {
    e.preventDefault();
    if (!invoiceDraft) return;

    setSendingInvoice(true);
    setFeedback({ type: "", text: "" });

    try {
      const finalAmount = Math.max(0, Math.round(Number(invoiceDraft.amountNgn) || 0));
      const invoiceNumber = generateInvoiceNumber();
      const nowIso = new Date().toISOString();

      // Supersede any existing unpaid invoices for this student to keep billing clean
      await supabase
        .from("invoices")
        .update({ status: "cancelled", updated_at: nowIso })
        .eq("student_id", invoiceDraft.student_id)
        .eq("status", "unpaid");

      // Create the new official invoice
      const { data: createdInvoice, error: insertErr } = await supabase
        .from("invoices")
        .insert({
          invoice_number: invoiceNumber,
          student_id: invoiceDraft.student_id,
          student_name: invoiceDraft.studentName,
          student_email: invoiceDraft.studentEmail.includes("@")
            ? invoiceDraft.studentEmail
            : null,
          items: invoiceDraft.items,
          total_hours: invoiceDraft.totalHours,
          hourly_rate_ngn: invoiceDraft.hourlyRate,
          weeks_per_month: invoiceDraft.weeksPerMonth,
          amount_ngn: finalAmount,
          status: "unpaid",
          due_date: invoiceDraft.dueDate || null,
          admin_note: invoiceDraft.adminNote.trim() || null,
        })
        .select()
        .single();

      if (insertErr) throw insertErr;

      // Mark the student's scheduled subjects as invoiced
      const planIds = invoiceDraft.items.map((i) => i.plan_id).filter(Boolean);
      if (planIds.length > 0) {
        const { error: planUpdErr } = await supabase
          .from("student_course_plans")
          .update({ status: "invoiced", updated_at: nowIso })
          .in("id", planIds);
        if (planUpdErr) throw planUpdErr;
      }

      // Send branded invoice email via Resend API route
      const mailResult = await triggerInvoiceEmail(createdInvoice.id);

      setInvoiceDraft(null);
      await loadAdminData();

      setFeedback({
        type: "success",
        text: mailResult.emailSent
          ? `Approved schedule & emailed Invoice ${invoiceNumber} (${formatNaira(finalAmount)}) to ${invoiceDraft.studentName}.`
          : `Approved schedule & pushed Invoice ${invoiceNumber} (${formatNaira(finalAmount)}) to ${invoiceDraft.studentName}'s dashboard.${mailResult.reason ? ` (Email note: ${mailResult.reason})` : ""}`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not create and send invoice.",
      });
    } finally {
      setSendingInvoice(false);
    }
  }

  async function handleManualMarkPaid(inv) {
    setUpdatingInvoiceId(inv.id);
    setFeedback({ type: "", text: "" });

    try {
      const nowIso = new Date().toISOString();
      const receiptNumber =
        inv.receipt_number || `RCP-${inv.invoice_number.replace(/^INV-/, "")}`;
      const manualRef =
        inv.paystack_reference ||
        `MANUAL-${Date.now()}-${inv.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

      const { error: invErr } = await supabase
        .from("invoices")
        .update({
          status: "paid",
          receipt_number: receiptNumber,
          paystack_reference: manualRef,
          payment_channel: "manual_admin",
          paid_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", inv.id);

      if (invErr) throw invErr;

      await supabase
        .from("student_course_plans")
        .update({ status: "active", updated_at: nowIso })
        .eq("student_id", inv.student_id)
        .in("status", ["pending", "invoiced", "confirmed"]);

      await loadAdminData();
      setFeedback({
        type: "success",
        text: `Marked ${inv.invoice_number} as PAID (${receiptNumber}) and unlocked ${inv.student_name || "student"}'s portal.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not mark invoice as paid.",
      });
    } finally {
      setUpdatingInvoiceId(null);
    }
  }

  async function handleCancelInvoice(inv) {
    setUpdatingInvoiceId(inv.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("invoices")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", inv.id);
      if (error) throw error;

      await loadAdminData();
      setFeedback({
        type: "success",
        text: `Cancelled invoice ${inv.invoice_number}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not cancel invoice.",
      });
    } finally {
      setUpdatingInvoiceId(null);
    }
  }

  async function handleResendInvoiceEmail(inv) {
    setUpdatingInvoiceId(inv.id);
    setFeedback({ type: "", text: "" });

    const res = await triggerInvoiceEmail(inv.id);
    setUpdatingInvoiceId(null);

    if (res.emailSent) {
      setFeedback({
        type: "success",
        text: `Resent Invoice ${inv.invoice_number} to ${inv.student_email}.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.reason || "Could not resend invoice email.",
      });
    }
  }

  async function handleRoleChange(targetUser, nextRole) {
    if (targetUser.id === user?.id) {
      setFeedback({
        type: "error",
        text: "You cannot change your own role from this panel.",
      });
      return;
    }

    if (nextRole === "super_admin" && !isSuperAdmin) {
      setFeedback({
        type: "error",
        text: "Only a Super Admin can assign the Super Admin role.",
      });
      return;
    }

    setUpdatingId(targetUser.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", targetUser.id);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: nextRole } : u))
      );
      setFeedback({
        type: "success",
        text: `Updated ${targetUser.full_name || targetUser.email || "user"} to ${nextRole.replace("_", " ")}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.message ||
          "Failed to update role. Check Supabase RLS policies on profiles.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handlePlanStatusChange(plan, nextStatus, studentLabel) {
    setUpdatingPlanKey(plan.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("student_course_plans")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", plan.id);

      if (error) throw error;

      setStudyPlans((prev) => {
        const updated = prev.map((p) =>
          p.id === plan.id ? { ...p, status: nextStatus } : p
        );
        setStats((s) => ({
          ...s,
          pendingPlans: updated.filter((p) => p.status === "pending").length,
        }));
        return updated;
      });

      setFeedback({
        type: "success",
        text: `Updated ${studentLabel}'s ${plan.subject_name} schedule to ${nextStatus}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not update schedule status.",
      });
    } finally {
      setUpdatingPlanKey(null);
    }
  }

  // Map student_id -> profile
  const profilesById = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      map[u.id] = u;
    });
    return map;
  }, [users]);

  // Latest invoice per student for quick status badges
  const latestInvoiceByStudent = useMemo(() => {
    const map = {};
    invoices.forEach((inv) => {
      if (!map[inv.student_id]) {
        map[inv.student_id] = inv;
      }
    });
    return map;
  }, [invoices]);

  // Group study plans per student using live billingSettings.weeks_per_month
  const groupedStudentPlans = useMemo(() => {
    const term = planSearch.trim().toLowerCase();
    const groupsMap = new Map();
    const weeks = Number(billingSettings.weeks_per_month) || 4;
    const rate = Number(billingSettings.hourly_rate_ngn) || 0;

    studyPlans.forEach((plan) => {
      if (planStatusFilter !== "all" && plan.status !== planStatusFilter) {
        return;
      }

      const studentProfile = profilesById[plan.student_id];
      const studentName = studentProfile?.full_name || "Unnamed Student";
      const studentEmail =
        studentProfile?.email || `ID: ${plan.student_id.slice(0, 8)}...`;

      const matchesSearch =
        !term ||
        studentName.toLowerCase().includes(term) ||
        studentEmail.toLowerCase().includes(term) ||
        String(plan.subject_name || "").toLowerCase().includes(term);

      if (!matchesSearch) return;

      if (!groupsMap.has(plan.student_id)) {
        groupsMap.set(plan.student_id, {
          student_id: plan.student_id,
          studentName,
          studentEmail,
          notes: plan.notes || "",
          plans: [],
        });
      }

      const entry = groupsMap.get(plan.student_id);
      if (!entry.notes && plan.notes) entry.notes = plan.notes;
      entry.plans.push(plan);
    });

    return Array.from(groupsMap.values()).map((group) => {
      let weeklyHours = 0;
      let monthlyHours = 0;
      group.plans.forEach((p) => {
        if (p.status === "paused") return;
        if (p.frequency_type === "weekly") weeklyHours += p.contacts_count;
        else monthlyHours += p.contacts_count;
      });
      const estMonthlyHours = weeklyHours * weeks + monthlyHours;
      return {
        ...group,
        estMonthlyHours,
        estAmountNgn: estMonthlyHours * rate,
        latestInvoice: latestInvoiceByStudent[group.student_id] || null,
      };
    });
  }, [
    studyPlans,
    profilesById,
    latestInvoiceByStudent,
    planSearch,
    planStatusFilter,
    billingSettings,
  ]);

  const filteredInvoices = useMemo(() => {
    const term = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesStatus =
        invoiceStatusFilter === "all" || inv.status === invoiceStatusFilter;
      const matchesTerm =
        !term ||
        String(inv.invoice_number || "").toLowerCase().includes(term) ||
        String(inv.receipt_number || "").toLowerCase().includes(term) ||
        String(inv.student_name || "").toLowerCase().includes(term) ||
        String(inv.student_email || "").toLowerCase().includes(term);
      return matchesStatus && matchesTerm;
    });
  }, [invoices, invoiceSearch, invoiceStatusFilter]);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-navy/60">
        Verifying admin access...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-navy">Admin Access Required</h1>
        <p className="text-sm text-ink/75">
          This control center is restricted to {SITE.brandName} administrators.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Dashboard
        </Link>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      String(u.full_name || "").toLowerCase().includes(term) ||
      String(u.email || "").toLowerCase().includes(term) ||
      String(u.role || "").toLowerCase().includes(term);
    return matchesRole && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header Banner */}
      <section className="rounded-3xl bg-navy text-cream p-7 sm:p-10 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 print:hidden">
        <div className="flex items-start gap-4">
          <BrandLogo size="md" darkBg />
          <div className="space-y-1.5">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:text-gold-light"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                Admin Control Center
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold text-navy text-xs font-bold uppercase tracking-wider">
                <Shield className="w-3 h-3" />
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </span>
            </div>
            <p className="text-sm text-cream/75 max-w-xl">
              Configure hourly billing metrics, approve student 1-hour subject
              schedules, push invoices, verify payments, and manage roles.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20 transition-colors shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 text-gold ${loading ? "animate-spin" : ""}`}
          />
          Refresh All
        </button>
      </section>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 print:hidden">
        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Pending Plans
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-gold mt-1">
              {stats.pendingPlans}
            </p>
          </div>
          <Calendar className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Unpaid Invoices
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-amber-600 mt-1">
              {stats.unpaidInvoices}
            </p>
          </div>
          <Receipt className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Paid Revenue
            </p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1">
              {formatNaira(stats.paidRevenue)}
            </p>
          </div>
          <Banknote className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Total Accounts
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              {stats.users}
            </p>
          </div>
          <Users className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between col-span-2 sm:col-span-1">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              New Leads
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              {stats.newLeads}
            </p>
          </div>
          <Inbox className="w-7 h-7 text-gold shrink-0" />
        </div>
      </section>

      {/* View Switcher */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {[
          { key: "all", label: "Show All Panels" },
          {
            key: "schedules",
            label: `Study Plans (${stats.pendingPlans} Pending)`,
          },
          {
            key: "billing",
            label: `Billing & Invoices (${stats.unpaidInvoices} Unpaid)`,
          },
          { key: "leads", label: `Contact Leads (${stats.newLeads} New)` },
          { key: "users", label: `Users & Roles (${stats.users})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors ${
              activeTab === tab.key
                ? "bg-navy text-cream"
                : "bg-white text-navy border border-navy/15 hover:border-gold"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center gap-2.5 print:hidden ${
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

      {/* PRINTABLE RECEIPT VIEWER (if opened from Invoices table) */}
      {activeReceipt && (
        <section className="bg-white rounded-3xl border-2 border-navy/15 shadow-lg overflow-hidden print:border-0 print:shadow-none">
          <div className="bg-navy text-cream p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-gold font-bold">
                {SITE.brandName} • Official Payment Receipt
              </p>
              <h2 className="text-2xl font-bold text-white mt-1">
                {activeReceipt.receipt_number || activeReceipt.invoice_number}
              </h2>
              <p className="text-xs text-cream/75 mt-1">
                Paid on{" "}
                {activeReceipt.paid_at
                  ? new Date(activeReceipt.paid_at).toLocaleString()
                  : "Confirmed"}
              </p>
            </div>
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-navy text-xs font-bold hover:opacity-90"
              >
                <Printer className="w-4 h-4" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="p-2 rounded-xl bg-white/10 text-cream hover:bg-white/20"
                aria-label="Close receipt"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-1">
                <p className="text-xs uppercase font-bold text-navy/60">Student</p>
                <p className="font-bold text-navy">
                  {activeReceipt.student_name || "Student"}
                </p>
                <p className="text-xs text-ink/70">{activeReceipt.student_email}</p>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1 text-xs text-emerald-900">
                <p className="uppercase font-bold text-emerald-800">Payment</p>
                <p>
                  <strong>Invoice:</strong> {activeReceipt.invoice_number}
                </p>
                <p>
                  <strong>Channel:</strong>{" "}
                  {activeReceipt.payment_channel || "paystack"}
                </p>
                <p className="font-mono">
                  <strong>Ref:</strong> {activeReceipt.paystack_reference || "—"}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-navy/10 text-xs uppercase text-navy/60">
                    <th className="py-2 pr-4">Subject &amp; 1-Hour Slots</th>
                    <th className="py-2 pr-4">Frequency</th>
                    <th className="py-2 text-right">Monthly Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/5">
                  {(activeReceipt.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-navy">{item.subject_name}</p>
                        <div className="text-xs text-ink/70 mt-1 space-y-0.5">
                          {(item.appointments || []).map((a, i) => (
                            <div key={i}>
                              {a.frequency_type === "weekly"
                                ? `Every ${a.day_of_week}`
                                : a.appointment_date}{" "}
                              • {format12Hour(a.start_time)} –{" "}
                              {format12Hour(a.end_time)}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink/75">
                        {item.contacts_count} /{" "}
                        {item.frequency_type === "weekly" ? "week" : "month"}
                      </td>
                      <td className="py-3 text-right font-semibold text-navy">
                        {item.monthly_hours} hrs
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-navy/10">
              <p className="text-xs text-ink/70">
                {activeReceipt.total_hours} hrs/month @{" "}
                {formatNaira(activeReceipt.hourly_rate_ngn)}/hr
              </p>
              <p className="text-2xl font-bold text-navy">
                {formatNaira(activeReceipt.amount_ngn)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* BILLING METRICS & INVOICES PANEL */}
      {(activeTab === "all" || activeTab === "billing") && (
        <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-8 print:hidden">
          {/* Configurable Pricing Metrics */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Auto-Calculation Metrics
                </span>
                <h2 className="text-2xl font-bold text-navy">
                  Hourly Rate &amp; Billing Settings
                </h2>
                <p className="text-xs sm:text-sm text-ink/70">
                  Set your standard rate per 1-hour contact session and weekly
                  multiplier. Invoices auto-calculate from these numbers (you
                  can still override any individual invoice total).
                </p>
              </div>
            </div>

            {billingError && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{billingError}</span>
              </div>
            )}

            <form
              onSubmit={handleSaveBillingSettings}
              className="p-5 rounded-2xl bg-cream/70 border border-navy/10 grid md:grid-cols-12 gap-4 items-end"
            >
              <div className="md:col-span-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                  Rate Per 1-Hour Contact (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  required
                  value={billingSettings.hourly_rate_ngn}
                  onChange={(e) =>
                    setBillingSettings((prev) => ({
                      ...prev,
                      hourly_rate_ngn: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-bold text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                  Weeks / Month
                </label>
                <select
                  value={billingSettings.weeks_per_month}
                  onChange={(e) =>
                    setBillingSettings((prev) => ({
                      ...prev,
                      weeks_per_month: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-bold text-navy focus:outline-none focus:border-gold"
                >
                  {[1, 2, 3, 4, 5].map((w) => (
                    <option key={w} value={w}>
                      {w} {w === 1 ? "week" : "weeks"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                  Default Invoice Note
                </label>
                <input
                  type="text"
                  value={billingSettings.default_note}
                  onChange={(e) =>
                    setBillingSettings((prev) => ({
                      ...prev,
                      default_note: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full py-2.5 px-4 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
                >
                  {savingSettings ? "Saving..." : "Save Metrics"}
                </button>
              </div>
            </form>
          </div>

          {/* All Invoices & Receipts Table */}
          <div className="space-y-4 pt-2 border-t border-navy/10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-navy">
                  Issued Invoices &amp; Payment Receipts
                </h3>
                <p className="text-xs sm:text-sm text-ink/70">
                  Track Paystack payments, resend invoice emails, print
                  receipts, or manually confirm offline transfers.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Search invoice, student..."
                    className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-60"
                  />
                </div>
                <select
                  value={invoiceStatusFilter}
                  onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                >
                  <option value="all">All Invoices</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="paid">Paid</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {filteredInvoices.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
                {invoices.length === 0
                  ? "No invoices issued yet. Approve a student's schedule below to generate their first invoice."
                  : "No invoices match your filter."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                      <th className="py-3 pr-4">Invoice / Receipt</th>
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Hours &amp; Amount</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy/5">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-cream/40">
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-navy font-mono text-xs">
                            {inv.invoice_number}
                          </p>
                          {inv.receipt_number && (
                            <p className="text-[11px] font-mono text-emerald-700 font-semibold">
                              {inv.receipt_number}
                            </p>
                          )}
                          <p className="text-[11px] text-ink/60">
                            {new Date(inv.created_at).toLocaleDateString()}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-navy">
                            {inv.student_name || "Student"}
                          </p>
                          <p className="text-xs text-ink/65">
                            {inv.student_email || "—"}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-navy">
                            {formatNaira(inv.amount_ngn)}
                          </p>
                          <p className="text-xs text-ink/65">
                            {inv.total_hours} hrs/mo @{" "}
                            {formatNaira(inv.hourly_rate_ngn)}/hr
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border capitalize ${
                              INVOICE_STATUS_BADGES[inv.status] ||
                              INVOICE_STATUS_BADGES.unpaid
                            }`}
                          >
                            {inv.status}
                          </span>
                          {inv.payment_channel && inv.status === "paid" && (
                            <p className="text-[11px] text-ink/60 mt-0.5">
                              via {inv.payment_channel}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {inv.status === "paid" && (
                              <button
                                type="button"
                                onClick={() => setActiveReceipt(inv)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy text-cream text-xs font-bold hover:bg-navy-light"
                              >
                                <Receipt className="w-3.5 h-3.5 text-gold" />{" "}
                                Receipt
                              </button>
                            )}

                            {inv.status === "unpaid" && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingInvoiceId === inv.id}
                                  onClick={() => handleManualMarkPaid(inv)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark
                                  Paid
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingInvoiceId === inv.id}
                                  onClick={() => handleResendInvoiceEmail(inv)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-navy/15 text-navy text-xs font-bold hover:border-gold disabled:opacity-50"
                                  title="Resend invoice email"
                                >
                                  <Send className="w-3.5 h-3.5" /> Email
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingInvoiceId === inv.id}
                                  onClick={() => handleCancelInvoice(inv)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50"
                                  title="Cancel invoice"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* STUDENT STUDY PLANS & 1-HOUR APPOINTMENTS PANEL */}
      {(activeTab === "all" || activeTab === "schedules") && (
        <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Student Schedules
              </span>
              <h2 className="text-2xl font-bold text-navy mt-1">
                Subjects &amp; 1-Hour Contact Appointments
              </h2>
              <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                Review each student&apos;s submitted subjects and click{" "}
                <strong>Approve &amp; Send Invoice</strong> to auto-calculate
                their fee and push it to their dashboard &amp; email.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={planSearch}
                  onChange={(e) => setPlanSearch(e.target.value)}
                  placeholder="Search student or subject..."
                  className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-64"
                />
              </div>

              <select
                value={planStatusFilter}
                onChange={(e) => setPlanStatusFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending Review</option>
                <option value="invoiced">Invoiced (Awaiting Payment)</option>
                <option value="active">Active (Paid)</option>
                <option value="paused">Paused</option>
              </select>
            </div>
          </div>

          {plansError ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{plansError}</span>
            </div>
          ) : loading ? (
            <div className="py-10 text-center text-sm text-navy/60">
              Loading student schedules...
            </div>
          ) : groupedStudentPlans.length === 0 ? (
            <div className="py-10 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
              {studyPlans.length === 0
                ? "No students have submitted a subject schedule yet."
                : "No schedules match your current filter."}
            </div>
          ) : (
            <div className="space-y-5">
              {groupedStudentPlans.map((group) => (
                <div
                  key={group.student_id}
                  className="p-5 sm:p-6 rounded-2xl bg-cream/60 border border-navy/10 space-y-4"
                >
                  {/* Student Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-navy/10">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-navy">
                          {group.studentName}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-navy text-gold text-xs font-bold">
                          {group.plans.length}{" "}
                          {group.plans.length === 1 ? "Subject" : "Subjects"} •{" "}
                          {group.estMonthlyHours} hrs/mo •{" "}
                          {formatNaira(group.estAmountNgn)}
                        </span>
                        {group.latestInvoice && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border capitalize ${
                              INVOICE_STATUS_BADGES[group.latestInvoice.status] ||
                              INVOICE_STATUS_BADGES.unpaid
                            }`}
                          >
                            Invoice: {group.latestInvoice.status} (
                            {formatNaira(group.latestInvoice.amount_ngn)})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink/70 mt-0.5">
                        {group.studentEmail}
                      </p>
                      {group.notes && (
                        <p className="text-xs text-navy/80 mt-2 bg-white px-3 py-1.5 rounded-lg border border-navy/10 inline-block">
                          <strong>Goal / Notes:</strong> {group.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {group.latestInvoice?.status === "paid" && (
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(group.latestInvoice)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
                        >
                          <Receipt className="w-4 h-4" /> View Receipt
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openInvoiceModal(group)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors"
                      >
                        <Send className="w-4 h-4 text-gold" />
                        {group.latestInvoice?.status === "unpaid"
                          ? "Update & Resend Invoice"
                          : "Approve & Send Invoice"}
                      </button>
                    </div>
                  </div>

                  {/* Per-Subject Cards */}
                  <div className="grid md:grid-cols-2 gap-4">
                    {group.plans.map((plan) => (
                      <div
                        key={plan.id}
                        className="p-4 rounded-2xl bg-white border border-navy/10 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-navy">
                              {plan.subject_name}
                            </p>
                            <p className="text-xs text-ink/70">
                              {plan.contacts_count}{" "}
                              {plan.contacts_count === 1
                                ? "contact"
                                : "contacts"}{" "}
                              {plan.frequency_type === "weekly"
                                ? "per week"
                                : "per month"}{" "}
                              • {plan.duration_minutes || 60} mins each
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                                PLAN_STATUS_BADGES[plan.status] ||
                                PLAN_STATUS_BADGES.pending
                              }`}
                            >
                              {plan.status}
                            </span>
                            <select
                              disabled={updatingPlanKey === plan.id}
                              value={plan.status}
                              onChange={(e) =>
                                handlePlanStatusChange(
                                  plan,
                                  e.target.value,
                                  group.studentName
                                )
                              }
                              className="px-2 py-1 rounded-lg border border-navy/15 bg-white text-[11px] font-bold text-navy focus:outline-none focus:border-gold disabled:opacity-50"
                            >
                              <option value="pending">Pending</option>
                              <option value="invoiced">Invoiced</option>
                              <option value="active">Active (Paid)</option>
                              <option value="paused">Pause</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          {(plan.course_appointments || []).map((appt, idx) => (
                            <div
                              key={appt.id}
                              className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-cream/70 border border-navy/10"
                            >
                              <span className="font-semibold text-navy">
                                Session {idx + 1}:{" "}
                                {appt.frequency_type === "weekly"
                                  ? `Every ${appt.day_of_week}`
                                  : appt.appointment_date}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-gold">
                                <Clock className="w-3 h-3" />
                                {format12Hour(appt.start_time)} –{" "}
                                {format12Hour(appt.end_time)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* LEADS & INQUIRIES PANEL */}
      {(activeTab === "all" || activeTab === "leads") && (
        <div className="print:hidden">
          <LeadsManager />
        </div>
      )}

      {/* USERS & ROLE MANAGEMENT PANEL */}
      {(activeTab === "all" || activeTab === "users") && (
        <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Access Control
              </span>
              <h2 className="text-2xl font-bold text-navy mt-1">
                Users &amp; Role Management
              </h2>
              <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                Promote verified instructors to Tutor or Admin, or manage
                student accounts.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-64"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                <option value="all">All Roles</option>
                <option value="student">Students</option>
                <option value="tutor">Tutors</option>
                <option value="admin">Admins</option>
                <option value="super_admin">Super Admins</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-navy/60">
              Loading user accounts...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
              No accounts match your search filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Joined</th>
                    <th className="py-3 text-right">Change Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/5">
                  {filteredUsers.map((account) => {
                    const isSelf = account.id === user?.id;
                    const roleKey = account.role || "student";
                    return (
                      <tr key={account.id} className="hover:bg-cream/40">
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-navy">
                            {account.full_name || "Unnamed User"}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-semibold text-gold">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-ink/65">
                            {account.email ||
                              `ID: ${account.id.slice(0, 8)}...`}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border capitalize ${
                              ROLE_BADGES[roleKey] || ROLE_BADGES.student
                            }`}
                          >
                            {roleKey.replace("_", " ")}
                          </span>
                        </td>

                        <td className="py-3.5 pr-4 text-xs text-ink/65">
                          {account.created_at
                            ? new Date(account.created_at).toLocaleDateString()
                            : "—"}
                        </td>

                        <td className="py-3.5 text-right">
                          <select
                            disabled={isSelf || updatingId === account.id}
                            value={roleKey}
                            onChange={(e) =>
                              handleRoleChange(account, e.target.value)
                            }
                            className="px-3 py-1.5 rounded-lg border border-navy/15 bg-white text-xs font-bold text-navy focus:outline-none focus:border-gold disabled:opacity-45"
                          >
                            <option value="student">Student</option>
                            <option value="tutor">Tutor</option>
                            <option value="admin">Admin</option>
                            {isSuperAdmin && (
                              <option value="super_admin">Super Admin</option>
                            )}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* APPROVE & SEND INVOICE MODAL */}
      {invoiceDraft && (
        <div className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={handleApproveAndSendInvoice}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Approve Schedule &amp; Bill Student
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  Invoice for {invoiceDraft.studentName}
                </h3>
                <p className="text-xs text-ink/70">{invoiceDraft.studentEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceDraft(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Schedule Breakdown */}
            <div className="p-4 rounded-2xl bg-cream border border-navy/10 space-y-2">
              {invoiceDraft.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs border-b border-navy/10 last:border-0 pb-1.5 last:pb-0"
                >
                  <div>
                    <p className="font-bold text-navy">{item.subject_name}</p>
                    <p className="text-ink/70">
                      {item.contacts_count} /{" "}
                      {item.frequency_type === "weekly" ? "week" : "month"} • 1
                      hr each
                    </p>
                  </div>
                  <span className="font-bold text-navy">
                    {item.monthly_hours} hrs/mo
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 border-t border-navy/15 text-xs font-bold text-navy">
                <span>
                  Auto-Calculated ({invoiceDraft.totalHours} hrs ×{" "}
                  {formatNaira(invoiceDraft.hourlyRate)}/hr)
                </span>
                <span className="text-gold">
                  {formatNaira(invoiceDraft.autoAmount)}
                </span>
              </div>
            </div>

            {/* Editable Final Total & Due Date */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Final Invoice Total (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  required
                  value={invoiceDraft.amountNgn}
                  onChange={(e) =>
                    setInvoiceDraft((prev) => ({
                      ...prev,
                      amountNgn: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm font-bold text-navy focus:outline-none focus:border-gold"
                />
                <p className="text-[11px] text-ink/60 mt-1">
                  Override if offering a discount or custom fee.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Payment Due Date
                </label>
                <input
                  type="date"
                  value={invoiceDraft.dueDate}
                  onChange={(e) =>
                    setInvoiceDraft((prev) => ({
                      ...prev,
                      dueDate: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Note on Invoice (Optional)
              </label>
              <textarea
                rows={2}
                value={invoiceDraft.adminNote}
                onChange={(e) =>
                  setInvoiceDraft((prev) => ({
                    ...prev,
                    adminNote: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={sendingInvoice}
                onClick={() => setInvoiceDraft(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingInvoice}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4 text-gold" />
                {sendingInvoice
                  ? "Sending Invoice..."
                  : `Approve & Push Invoice (${formatNaira(invoiceDraft.amountNgn)})`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}