import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Radio,
  Clock,
  Receipt,
  FolderOpen,
  Calendar,
  Inbox,
  CheckCheck,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/AuthContext";

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatTimeAgo(isoStr = "") {
  if (!isoStr) return "";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return "";
  const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return "Yesterday";
  return `${diffDays}d ago`;
}

function loadSeenIds(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(`et_notif_seen_${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function NotificationBell() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [seenIds, setSeenIds] = useState([]);
  const containerRef = useRef(null);

  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStudent = !isAdmin && !isTutor;

  useEffect(() => {
    if (user?.id) {
      setSeenIds(loadSeenIds(user.id));
    } else {
      setSeenIds([]);
    }
  }, [user?.id]);

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) {
      setItems([]);
      return;
    }

    setLoading(true);
    try {
      const built = [];
      const now = Date.now();
      const sevenDaysAgoIso = new Date(
        now - 7 * 24 * 60 * 60 * 1000
      ).toISOString();
      const next24HoursMs = now + 24 * 60 * 60 * 1000;

      // 1. Live & upcoming Google Meet classes (RLS-scoped for every role)
      const { data: liveRows } = await supabase
        .from("live_sessions")
        .select("id, title, status, scheduled_at, class_title, subject_name")
        .in("status", ["live", "scheduled"])
        .order("scheduled_at", { ascending: true })
        .limit(8);

      (liveRows || []).forEach((s) => {
        if (s.status === "live") {
          built.push({
            id: `live-now-${s.id}`,
            alwaysHighlight: true,
            title: "Live Class Now",
            body: `${s.title}${s.class_title ? ` • ${s.class_title}` : ""}`,
            timestamp: s.scheduled_at,
            to: `/dashboard/live?join=${s.id}`,
            icon: Radio,
            iconCls: "bg-emerald-100 text-emerald-700",
            badge: "LIVE",
            badgeCls: "bg-emerald-600 text-white",
          });
        } else if (s.scheduled_at) {
          const schedMs = new Date(s.scheduled_at).getTime();
          if (schedMs >= now - 30 * 60 * 1000 && schedMs <= next24HoursMs) {
            built.push({
              id: `upcoming-${s.id}`,
              title: "Upcoming Live Class",
              body: `${s.title} • ${new Date(s.scheduled_at).toLocaleTimeString(
                [],
                { hour: "numeric", minute: "2-digit" }
              )}`,
              timestamp: s.scheduled_at,
              to: `/dashboard/live?join=${s.id}`,
              icon: Clock,
              iconCls: "bg-gold/25 text-navy",
              badge: "Soon",
              badgeCls: "bg-gold/25 text-navy",
            });
          }
        }
      });

      if (isStudent) {
        const [{ data: unpaidRows }, { data: materialRows }] =
          await Promise.all([
            supabase
              .from("invoices")
              .select("id, invoice_number, class_title, amount_ngn, created_at")
              .eq("student_id", user.id)
              .eq("status", "unpaid")
              .order("created_at", { ascending: false })
              .limit(5),
            supabase
              .from("study_materials")
              .select("*")
              .gte("created_at", sevenDaysAgoIso)
              .order("created_at", { ascending: false })
              .limit(5),
          ]);

        (unpaidRows || []).forEach((inv) => {
          built.push({
            id: `inv-${inv.id}`,
            title: `Invoice Pending (${formatNaira(inv.amount_ngn)})`,
            body: inv.class_title || inv.invoice_number,
            timestamp: inv.created_at,
            to: "/dashboard/invoices",
            icon: Receipt,
            iconCls: "bg-amber-100 text-amber-800",
            badge: "Pay",
            badgeCls: "bg-amber-100 text-amber-900",
          });
        });

        (materialRows || []).forEach((mat) => {
          built.push({
            id: `mat-${mat.id}`,
            title: "New Study Material",
            body: mat.title || mat.name || "New resource uploaded",
            timestamp: mat.created_at,
            to: "/dashboard/materials",
            icon: FolderOpen,
            iconCls: "bg-sky-100 text-sky-800",
            badge: "Notes",
            badgeCls: "bg-sky-50 text-sky-900",
          });
        });
      } else if (isTutor) {
        const { data: recentPlans } = await supabase
          .from("student_course_plans")
          .select("id, student_name, subject_name, updated_at, created_at")
          .eq("assigned_tutor_id", user.id)
          .in("status", ["active", "confirmed"])
          .gte("updated_at", sevenDaysAgoIso)
          .order("updated_at", { ascending: false })
          .limit(5);

        (recentPlans || []).forEach((p) => {
          built.push({
            id: `tutor-plan-${p.id}`,
            title: "Assigned 1-on-1 Student",
            body: `${p.student_name || "Student"} • ${p.subject_name}`,
            timestamp: p.updated_at || p.created_at,
            to: "/dashboard",
            icon: Calendar,
            iconCls: "bg-gold/20 text-navy",
            badge: "1-on-1",
            badgeCls: "bg-navy/5 text-navy",
          });
        });
      } else if (isAdmin) {
        const [
          { data: pendingPlans },
          { data: newLeads },
          { data: unpaidInvoices },
        ] = await Promise.all([
          supabase
            .from("student_course_plans")
            .select("id, student_name, subject_name, created_at")
            .eq("status", "pending")
            .order("created_at", { ascending: false })
            .limit(5),
          supabase
            .from("inquiries")
            .select("id, full_name, name, email, subject, created_at")
            .eq("status", "new")
            .order("created_at", { ascending: false })
            .limit(5),
          supabase
            .from("invoices")
            .select("id, student_name, invoice_number, amount_ngn, created_at")
            .eq("status", "unpaid")
            .order("created_at", { ascending: false })
            .limit(4),
        ]);

        (pendingPlans || []).forEach((p) => {
          built.push({
            id: `admin-plan-${p.id}`,
            title: "1-on-1 Approval Needed",
            body: `${p.student_name || "Student"} • ${p.subject_name}`,
            timestamp: p.created_at,
            to: "/dashboard/admin",
            icon: Calendar,
            iconCls: "bg-amber-100 text-amber-800",
            badge: "Review",
            badgeCls: "bg-amber-100 text-amber-900",
          });
        });

        (newLeads || []).forEach((lead) => {
          built.push({
            id: `admin-lead-${lead.id}`,
            title: `New Lead: ${
              lead.full_name || lead.name || lead.email || "Visitor"
            }`,
            body: lead.subject || "Contact form inquiry",
            timestamp: lead.created_at,
            to: "/dashboard/admin",
            icon: Inbox,
            iconCls: "bg-gold/25 text-navy",
            badge: "Lead",
            badgeCls: "bg-gold/25 text-navy",
          });
        });

        (unpaidInvoices || []).forEach((inv) => {
          built.push({
            id: `admin-inv-${inv.id}`,
            title: `Unpaid Invoice (${formatNaira(inv.amount_ngn)})`,
            body: `${inv.student_name || "Student"} • ${inv.invoice_number}`,
            timestamp: inv.created_at,
            to: "/dashboard/admin",
            icon: Receipt,
            iconCls: "bg-sky-100 text-sky-800",
            badge: "Unpaid",
            badgeCls: "bg-sky-50 text-sky-900",
          });
        });
      }

      // Sort: live classes first, then newest timestamp
      built.sort((a, b) => {
        if (a.alwaysHighlight && !b.alwaysHighlight) return -1;
        if (!a.alwaysHighlight && b.alwaysHighlight) return 1;
        return (
          new Date(b.timestamp || 0).getTime() -
          new Date(a.timestamp || 0).getTime()
        );
      });

      setItems(built.slice(0, 12));
    } catch {
      // Fail silently inside navbar
    } finally {
      setLoading(false);
    }
  }, [user?.id, isStudent, isTutor, isAdmin]);

  useEffect(() => {
    if (!user?.id) return;
    fetchNotifications();

    const rtChannel = supabase
      .channel(`navbar-notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_sessions" },
        () => fetchNotifications()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "invoices" },
        () => fetchNotifications()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(rtChannel);
    };
  }, [user?.id, fetchNotifications]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const seenSet = useMemo(() => new Set(seenIds), [seenIds]);

  const unreadCount = useMemo(() => {
    return items.filter((item) => item.alwaysHighlight || !seenSet.has(item.id))
      .length;
  }, [items, seenSet]);

  function saveSeen(nextIds) {
    const trimmed = Array.from(new Set(nextIds)).slice(-120);
    setSeenIds(trimmed);
    if (!user?.id) return;
    try {
      localStorage.setItem(`et_notif_seen_${user.id}`, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  }

  function handleMarkAllRead() {
    saveSeen([...seenIds, ...items.map((i) => i.id)]);
  }

  function handleItemClick(item) {
    saveSeen([...seenIds, item.id]);
    setOpen(false);
    navigate(item.to);
  }

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications();
        }}
        aria-label="Notifications"
        aria-expanded={open}
        title="Notifications"
        className={`relative p-2 rounded-xl border transition-colors ${
          open
            ? "bg-navy text-gold border-navy"
            : "bg-white border-navy/15 text-navy/80 hover:border-gold hover:text-navy"
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-navy text-[10px] font-extrabold leading-none ring-2 ring-cream">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-[min(22rem,calc(100vw-1.5rem))] bg-white rounded-3xl border border-navy/15 shadow-2xl overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3.5 bg-navy text-cream flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white leading-none">
                Notifications
              </h3>
              <p className="text-[11px] text-cream/70 mt-0.5">
                {unreadCount > 0
                  ? `${unreadCount} unread ${
                      unreadCount === 1 ? "alert" : "alerts"
                    }`
                  : "All caught up"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gold text-[11px] font-bold transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-cream"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notification Feed */}
          <div className="max-h-80 overflow-y-auto divide-y divide-navy/5">
            {loading && items.length === 0 ? (
              <div className="p-5 space-y-3 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-navy/10 shrink-0" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3 w-32 rounded bg-navy/15" />
                      <div className="h-2.5 w-44 rounded bg-navy/10" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 px-5 text-center space-y-1.5">
                <Bell className="w-7 h-7 text-gold/70 mx-auto" />
                <p className="text-sm font-bold text-navy">
                  No new notifications
                </p>
                <p className="text-xs text-ink/65">
                  Live classes, invoices, and new materials will appear here
                  automatically.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const Icon = item.icon;
                const isUnread = item.alwaysHighlight || !seenSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors hover:bg-cream/80 ${
                      isUnread ? "bg-gold/5" : "bg-white"
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${item.iconCls}`}
                    >
                      <Icon
                        className={`w-4 h-4 ${
                          item.alwaysHighlight ? "animate-pulse" : ""
                        }`}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-navy truncate">
                          {item.title}
                        </p>
                        {item.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase shrink-0 ${item.badgeCls}`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink/70 truncate mt-0.5">
                        {item.body}
                      </p>
                      {item.timestamp && (
                        <p className="text-[10px] text-ink/50 mt-1">
                          {formatTimeAgo(item.timestamp)}
                        </p>
                      )}
                    </div>
                    {isUnread && (
                      <span className="w-2 h-2 rounded-full bg-gold shrink-0 mt-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}