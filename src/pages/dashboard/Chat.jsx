import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowLeft,
  Send,
  MessageSquare,
  Search,
  User,
  Layers,
  GraduationCap,
  Video,
  Shield,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import UserAvatar from "../../components/UserAvatar";

const TRACK_BADGES = {
  one_on_one: {
    label: "1-on-1",
    cls: "bg-gold/25 text-navy border-gold/40",
  },
  program: {
    label: "Program",
    cls: "bg-navy text-gold border-navy",
  },
  general_class: {
    label: "General Class",
    cls: "bg-sky-100 text-sky-900 border-sky-200",
  },
};

const ROLE_PILLS = {
  super_admin: { label: "Admin", cls: "bg-navy text-gold" },
  admin: { label: "Admin", cls: "bg-navy text-gold" },
  tutor: { label: "Tutor", cls: "bg-sky-100 text-sky-900" },
  student: { label: "Student", cls: "bg-emerald-100 text-emerald-800" },
};

function formatMessageTime(isoStr = "") {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const timePart = d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  if (sameDay) return timePart;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} • ${timePart}`;
}

function loadReadMap(userId) {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(`et_chat_last_read_${userId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function Chat() {
  const { user, profile, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStudent = !isAdmin && !isTutor;

  const [channels, setChannels] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [messages, setMessages] = useState([]);
  const [recentMessages, setRecentMessages] = useState([]);
  const [readMap, setReadMap] = useState({});
  const [avatarsByUserId, setAvatarsByUserId] = useState({});
  const [newMessage, setNewMessage] = useState("");

  const [loadingChannels, setLoadingChannels] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all"); // all | one_on_one | program | general_class
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const bottomRef = useRef(null);
  const selectedKeyRef = useRef("");
  const channelKeysRef = useRef(new Set());
  const fetchedAvatarIdsRef = useRef(new Set());

  useEffect(() => {
    selectedKeyRef.current = selectedKey;
  }, [selectedKey]);

  useEffect(() => {
    channelKeysRef.current = new Set(channels.map((c) => c.key));
  }, [channels]);

  useEffect(() => {
    if (user?.id) {
      setReadMap(loadReadMap(user.id));
    }
  }, [user?.id]);

  // Best-effort avatar lookup for senders in the active thread (falls back cleanly to initials)
  useEffect(() => {
    if (!user?.id || messages.length === 0) return;

    const missingIds = Array.from(
      new Set(
        messages
          .map((m) => m.sender_id)
          .filter(
            (id) =>
              id && id !== user.id && !fetchedAvatarIdsRef.current.has(id)
          )
      )
    );

    if (missingIds.length === 0) return;
    missingIds.forEach((id) => fetchedAvatarIdsRef.current.add(id));

    supabase
      .from("profiles")
      .select("id, avatar_url, full_name")
      .in("id", missingIds)
      .then(({ data, error }) => {
        if (error || !Array.isArray(data)) return;
        setAvatarsByUserId((prev) => {
          const next = { ...prev };
          data.forEach((row) => {
            next[row.id] = row.avatar_url || null;
          });
          return next;
        });
      });
  }, [messages, user?.id]);

  // Mark a channel read using max(clientNow, latestServerMsgTime) to eliminate clock skew
  const markChannelRead = useCallback(
    (channelKey, latestMsgIso = "") => {
      if (!user?.id || !channelKey) return;
      const latestMs = latestMsgIso ? new Date(latestMsgIso).getTime() : 0;
      const safeIso = new Date(Math.max(Date.now(), latestMs) + 500).toISOString();

      setReadMap((prev) => {
        const updated = { ...prev, [channelKey]: safeIso };
        try {
          localStorage.setItem(
            `et_chat_last_read_${user.id}`,
            JSON.stringify(updated)
          );
        } catch {
          // Ignore storage quota errors
        }
        window.dispatchEvent(new Event("et-chat-read-updated"));
        return updated;
      });
    },
    [user?.id]
  );

  const loadChannels = useCallback(async () => {
    if (!user || authLoading) return;
    setLoadingChannels(true);

    try {
      const built = [];
      const fourteenDaysAgo = new Date(
        Date.now() - 14 * 24 * 60 * 60 * 1000
      ).toISOString();

      const recentQuery = supabase
        .from("messages")
        .select("id, channel_key, sender_id, created_at")
        .neq("sender_id", user.id)
        .not("channel_key", "is", null)
        .gte("created_at", fourteenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(200);

      if (isStudent) {
        const [
          { data: plans, error: planErr },
          { data: enrolls, error: enrErr },
          { data: recentRows },
        ] = await Promise.all([
          supabase
            .from("student_course_plans")
            .select(
              "id, subject_name, class_level, exam_focus, status, assigned_tutor_id"
            )
            .eq("student_id", user.id)
            .in("status", ["active", "confirmed"])
            .order("created_at", { ascending: true }),
          supabase
            .from("group_enrollments")
            .select("id, class_id, selected_subjects, group_classes(*)")
            .eq("student_id", user.id)
            .eq("status", "active")
            .order("enrolled_at", { ascending: false }),
          recentQuery,
        ]);

        if (planErr) throw planErr;
        if (enrErr) throw enrErr;
        setRecentMessages(recentRows || []);

        (enrolls || []).forEach((enr) => {
          const cls = enr.group_classes;
          if (!cls) return;
          const type =
            cls.class_type === "general_class" ? "general_class" : "program";
          const subjectsText =
            (enr.selected_subjects || []).length > 0
              ? enr.selected_subjects.join(", ")
              : (cls.fixed_subjects || []).join(", ");

          built.push({
            key: `group:${cls.id}`,
            channelType: type,
            planId: null,
            groupClassId: cls.id,
            title: cls.title,
            subtitle: subjectsText || "Cohort group discussion",
            meta:
              type === "general_class"
                ? "General Class Chat"
                : "Exam Program Chat",
          });
        });

        (plans || []).forEach((plan) => {
          built.push({
            key: `one_on_one:${plan.id}`,
            channelType: "one_on_one",
            planId: plan.id,
            groupClassId: null,
            title: `${plan.subject_name} (1-on-1)`,
            subtitle: plan.assigned_tutor_id
              ? "Private channel with your assigned tutor & admin"
              : "Tutor assignment pending • Admin support active",
            meta: plan.class_level || "Private Tutoring",
          });
        });
      } else if (isTutor) {
        const [
          { data: plans, error: planErr },
          { data: links, error: linkErr },
          { data: recentRows },
        ] = await Promise.all([
          supabase
            .from("student_course_plans")
            .select(
              "id, student_name, subject_name, class_level, exam_focus, status"
            )
            .eq("assigned_tutor_id", user.id)
            .in("status", ["active", "confirmed"])
            .order("student_name", { ascending: true }),
          supabase
            .from("group_class_tutors")
            .select("class_id, group_classes(*)")
            .eq("tutor_id", user.id),
          recentQuery,
        ]);

        if (planErr) throw planErr;
        if (linkErr) throw linkErr;
        setRecentMessages(recentRows || []);

        (links || []).forEach((row) => {
          const cls = row.group_classes;
          if (!cls) return;
          const type =
            cls.class_type === "general_class" ? "general_class" : "program";
          built.push({
            key: `group:${cls.id}`,
            channelType: type,
            planId: null,
            groupClassId: cls.id,
            title: cls.title,
            subtitle:
              (cls.fixed_subjects || []).join(", ") ||
              "Assigned cohort channel",
            meta: type === "general_class" ? "General Class" : "Exam Program",
          });
        });

        (plans || []).forEach((plan) => {
          built.push({
            key: `one_on_one:${plan.id}`,
            channelType: "one_on_one",
            planId: plan.id,
            groupClassId: null,
            title: `${plan.student_name || "Student"} — ${plan.subject_name}`,
            subtitle:
              [plan.class_level, plan.exam_focus].filter(Boolean).join(" • ") ||
              "1-on-1 Private Student",
            meta: "Assigned 1-on-1",
          });
        });
      } else {
        // Admin / Super Admin sees all active group classes and active 1-on-1 plans
        const [
          { data: plans, error: planErr },
          { data: classes, error: clsErr },
          { data: recentRows },
        ] = await Promise.all([
          supabase
            .from("student_course_plans")
            .select(
              "id, student_name, subject_name, class_level, exam_focus, status, assigned_tutor_id"
            )
            .in("status", ["active", "confirmed"])
            .order("created_at", { ascending: false }),
          supabase
            .from("group_classes")
            .select("*")
            .eq("is_active", true)
            .order("created_at", { ascending: false }),
          recentQuery,
        ]);

        if (planErr) throw planErr;
        if (clsErr) throw clsErr;
        setRecentMessages(recentRows || []);

        (classes || []).forEach((cls) => {
          const type =
            cls.class_type === "general_class" ? "general_class" : "program";
          built.push({
            key: `group:${cls.id}`,
            channelType: type,
            planId: null,
            groupClassId: cls.id,
            title: cls.title,
            subtitle:
              (cls.fixed_subjects || []).join(", ") || "Open cohort channel",
            meta: type === "general_class" ? "General Class" : "Exam Program",
          });
        });

        (plans || []).forEach((plan) => {
          built.push({
            key: `one_on_one:${plan.id}`,
            channelType: "one_on_one",
            planId: plan.id,
            groupClassId: null,
            title: `${plan.student_name || "Student"} — ${plan.subject_name}`,
            subtitle: [
              plan.class_level,
              plan.assigned_tutor_id ? "Tutor Assigned" : "No Tutor Yet",
            ]
              .filter(Boolean)
              .join(" • "),
            meta: "1-on-1 Private",
          });
        });
      }

      setChannels(built);
      setSelectedKey((prev) => {
        if (prev && built.some((c) => c.key === prev)) return prev;
        return built[0]?.key || "";
      });
    } catch (err) {
      toast.error(err.message || "Could not load chat channels.", "Load Failed");
    } finally {
      setLoadingChannels(false);
    }
  }, [user, authLoading, isStudent, isTutor, toast]);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  // Compute unread counts per channel
  const unreadByChannel = useMemo(() => {
    const counts = {};
    recentMessages.forEach((msg) => {
      if (!msg.channel_key || msg.sender_id === user?.id) return;
      const lastReadIso = readMap[msg.channel_key];
      const msgMs = new Date(msg.created_at).getTime();
      const readMs = lastReadIso ? new Date(lastReadIso).getTime() : 0;
      if (msgMs > readMs) {
        counts[msg.channel_key] = (counts[msg.channel_key] || 0) + 1;
      }
    });
    return counts;
  }, [recentMessages, readMap, user?.id]);

  const selectedChannel = useMemo(() => {
    return channels.find((c) => c.key === selectedKey) || null;
  }, [channels, selectedKey]);

  const filteredChannels = useMemo(() => {
    const term = search.trim().toLowerCase();
    return channels.filter((c) => {
      const matchesTrack =
        trackFilter === "all" || c.channelType === trackFilter;
      const matchesTerm =
        !term ||
        c.title.toLowerCase().includes(term) ||
        c.subtitle.toLowerCase().includes(term) ||
        c.meta.toLowerCase().includes(term);
      return matchesTrack && matchesTerm;
    });
  }, [channels, search, trackFilter]);

  // Single user-level Realtime listener for live messages across all channels
  useEffect(() => {
    if (!user?.id) return;

    const rtChannel = supabase
      .channel(`user-chat-stream-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const incoming = payload.new;
          if (!incoming?.channel_key) return;

          // Ignore channels not in this user's loaded channel list
          if (!channelKeysRef.current.has(incoming.channel_key)) return;

          if (incoming.channel_key === selectedKeyRef.current) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              return [...prev, incoming];
            });
            markChannelRead(incoming.channel_key, incoming.created_at);
          } else if (incoming.sender_id !== user.id) {
            setRecentMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              return [
                {
                  id: incoming.id,
                  channel_key: incoming.channel_key,
                  sender_id: incoming.sender_id,
                  created_at: incoming.created_at,
                },
                ...prev,
              ];
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(rtChannel);
    };
  }, [user?.id, markChannelRead]);

  // Load messages when switching active channel & mark it read
  useEffect(() => {
    if (!selectedChannel) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);

    supabase
      .from("messages")
      .select("*")
      .eq("channel_key", selectedChannel.key)
      .order("created_at", { ascending: true })
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) {
          toast.error(err.message || "Could not load messages.", "Load Failed");
        } else {
          const rows = data || [];
          setMessages(rows);
          const latestIso = rows[rows.length - 1]?.created_at || "";
          markChannelRead(selectedChannel.key, latestIso);
        }
        setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedChannel, markChannelRead, toast]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (authLoading) {
    return (
      <div className="py-24 text-center text-navy font-semibold">
        Loading chat workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  function handleSelectChannel(channelKey) {
    setSelectedKey(channelKey);
    markChannelRead(channelKey);
    setMobileShowChat(true);
  }

  async function handleSend(e) {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || !selectedChannel || sending) return;

    setSending(true);
    setNewMessage("");

    try {
      const { data: inserted, error: err } = await supabase
        .from("messages")
        .insert([
          {
            channel_key: selectedChannel.key,
            channel_type: selectedChannel.channelType,
            plan_id: selectedChannel.planId,
            group_class_id: selectedChannel.groupClassId,
            sender_id: user.id,
            sender_name:
              profile?.full_name || user.email?.split("@")[0] || "User",
            sender_role: role,
            content,
          },
        ])
        .select("*")
        .single();

      if (err) throw err;

      if (inserted) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === inserted.id)) return prev;
          return [...prev, inserted];
        });
        markChannelRead(selectedChannel.key, inserted.created_at);
      }
    } catch (err) {
      setNewMessage(content);
      toast.error(err.message || "Message could not be sent.", "Send Failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            In-App Tutor &amp; Class Chat
          </h1>
          <p className="text-xs sm:text-sm text-ink/70 mt-1">
            {isAdmin
              ? "Direct oversight across all active 1-on-1 private threads, Exam Programs, and General Classes."
              : isTutor
              ? "Message your assigned 1-on-1 students and assigned group cohorts directly."
              : "Private threads with your assigned 1-on-1 tutor plus group channels for your active Programs & General Classes."}
          </p>
        </div>

        <button
          type="button"
          onClick={loadChannels}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-navy text-xs font-bold hover:border-gold self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-gold ${
              loadingChannels ? "animate-spin" : ""
            }`}
          />
          Refresh Channels
        </button>
      </div>

      {/* Main Split Chat Layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT: Scoped Channel List */}
        <div
          className={`lg:col-span-4 bg-white rounded-3xl border border-navy/10 p-4 sm:p-5 flex flex-col gap-4 shadow-sm h-[68vh] min-h-[480px] ${
            mobileShowChat ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Search + Track Filter */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-navy/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search channels..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-navy/15 text-xs sm:text-sm focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-0.5">
              {[
                { key: "all", label: "All" },
                { key: "one_on_one", label: "1-on-1" },
                { key: "program", label: "Programs" },
                { key: "general_class", label: "General" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTrackFilter(t.key)}
                  className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    trackFilter === t.key
                      ? "bg-navy text-cream"
                      : "bg-cream text-navy/75 border border-navy/10 hover:border-gold"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
              Your Channels ({filteredChannels.length})
            </h2>
          </div>

          {/* Scrollable Channel Cards */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {loadingChannels ? (
              <p className="text-center text-xs text-navy/60 py-10">
                Loading channels...
              </p>
            ) : filteredChannels.length === 0 ? (
              <div className="p-5 rounded-2xl bg-cream/60 border border-navy/10 text-center space-y-2">
                <MessageSquare className="w-7 h-7 text-gold mx-auto" />
                <p className="text-xs font-bold text-navy">
                  {channels.length === 0
                    ? "No active chat channels yet"
                    : "No channels match your filter"}
                </p>
                <p className="text-[11px] text-ink/70 leading-relaxed">
                  {channels.length === 0
                    ? isTutor
                      ? "Channels appear automatically once Admin assigns you a 1-on-1 student or a group class."
                      : isStudent
                      ? "Join a Program, General Class, or activate a 1-on-1 plan to unlock your direct channels."
                      : "No active student plans or group classes exist yet."
                    : "Try clearing your search or switching tracks."}
                </p>
              </div>
            ) : (
              filteredChannels.map((ch) => {
                const isSelected = selectedChannel?.key === ch.key;
                const badge =
                  TRACK_BADGES[ch.channelType] || TRACK_BADGES.program;
                const unreadCount = isSelected
                  ? 0
                  : unreadByChannel[ch.key] || 0;

                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => handleSelectChannel(ch.key)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all space-y-1.5 ${
                      isSelected
                        ? "bg-navy text-cream border-navy shadow-sm"
                        : unreadCount > 0
                        ? "bg-gold/10 text-navy border-gold/60 hover:border-gold"
                        : "bg-cream/50 text-navy border-navy/10 hover:border-gold"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          isSelected
                            ? "bg-gold text-navy border-gold"
                            : badge.cls
                        }`}
                      >
                        {badge.label}
                      </span>

                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-[10px] font-semibold truncate ${
                            isSelected ? "text-cream/70" : "text-ink/55"
                          }`}
                        >
                          {ch.meta}
                        </span>
                        {unreadCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-navy text-[10px] font-extrabold shrink-0">
                            {unreadCount > 9 ? "9+" : unreadCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="font-bold text-sm leading-snug truncate">
                      {ch.title}
                    </p>
                    <p
                      className={`text-[11px] truncate ${
                        isSelected ? "text-cream/75" : "text-ink/65"
                      }`}
                    >
                      {ch.subtitle}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Real-Time Chat Window */}
        <div
          className={`lg:col-span-8 bg-white rounded-3xl border border-navy/10 flex flex-col h-[68vh] min-h-[480px] overflow-hidden shadow-sm ${
            mobileShowChat ? "flex" : "hidden lg:flex"
          }`}
        >
          {!selectedChannel ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2.5">
              <MessageSquare className="w-10 h-10 text-gold" />
              <h2 className="text-lg font-bold text-navy">
                Select a Channel to Chat
              </h2>
              <p className="text-xs sm:text-sm text-ink/70 max-w-sm">
                Choose a private 1-on-1 thread or a Program / General Class
                channel on the left to start messaging.
              </p>
            </div>
          ) : (
            <>
              {/* Channel Header */}
              <div className="px-5 sm:px-6 py-4 bg-navy text-cream flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="lg:hidden p-1.5 rounded-lg bg-white/10 text-cream hover:bg-white/20 shrink-0"
                    aria-label="Back to channels"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="w-9 h-9 rounded-xl bg-white/10 text-gold flex items-center justify-center shrink-0">
                    {selectedChannel.channelType === "one_on_one" ? (
                      <User className="w-4 h-4" />
                    ) : selectedChannel.channelType === "program" ? (
                      <GraduationCap className="w-4 h-4" />
                    ) : (
                      <Layers className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="font-bold text-white text-sm sm:text-base truncate">
                      {selectedChannel.title}
                    </h2>
                    <p className="text-[11px] text-cream/75 truncate">
                      {selectedChannel.subtitle}
                    </p>
                  </div>
                </div>

                <Link
                  to="/dashboard/live"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-cream text-xs font-bold shrink-0"
                >
                  <Video className="w-3.5 h-3.5 text-gold" />
                  <span className="hidden sm:inline">Live Room</span>
                </Link>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-cream/40">
                {loadingMessages ? (
                  <p className="text-center text-xs text-navy/60 py-10">
                    Loading conversation...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <MessageSquare className="w-8 h-8 text-gold/70 mx-auto" />
                    <p className="text-sm font-bold text-navy">
                      Start the conversation
                    </p>
                    <p className="text-xs text-ink/65 max-w-xs mx-auto">
                      Messages here are scoped strictly to members of{" "}
                      <strong>{selectedChannel.title}</strong> and admins.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === user.id;
                    const roleBadge = ROLE_PILLS[msg.sender_role];
                    const avatarSrc = isMine
                      ? profile?.avatar_url
                      : avatarsByUserId[msg.sender_id];

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <UserAvatar
                            src={avatarSrc}
                            name={msg.sender_name || "Member"}
                            size="sm"
                            className="mb-0.5"
                          />
                        )}

                        <div
                          className={`flex flex-col max-w-[80%] ${
                            isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[11px] font-bold text-navy/70">
                              {isMine ? "You" : msg.sender_name || "Member"}
                            </span>
                            {!isMine && roleBadge && (
                              <span
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold uppercase ${roleBadge.cls}`}
                              >
                                {["admin", "super_admin"].includes(
                                  msg.sender_role
                                ) && <Shield className="w-2.5 h-2.5" />}
                                {roleBadge.label}
                              </span>
                            )}
                            <span className="text-[10px] text-ink/50">
                              {formatMessageTime(msg.created_at)}
                            </span>
                          </div>

                          <div
                            className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                              isMine
                                ? "bg-navy text-cream rounded-br-sm"
                                : "bg-white text-navy border border-navy/10 rounded-bl-sm shadow-xs"
                            }`}
                          >
                            {msg.content}
                          </div>
                        </div>

                        {isMine && (
                          <UserAvatar
                            src={avatarSrc}
                            name={profile?.full_name}
                            email={user?.email}
                            size="sm"
                            className="mb-0.5"
                          />
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSend}
                className="p-3.5 sm:p-4 bg-white border-t border-navy/10 flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={`Message ${selectedChannel.title}...`}
                  className="flex-1 px-4 py-2.5 sm:py-3 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                />
                <button
                  type="submit"
                  disabled={sending || !newMessage.trim()}
                  className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-45"
                >
                  <Send className="w-4 h-4 text-gold" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}