import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  LayoutDashboard,
  Shield,
  Calendar,
  Layers,
  Receipt,
  Video,
  FolderOpen,
  ClipboardCheck,
  MessageSquare,
  LogOut,
  Globe,
  Settings,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";
import { SITE } from "../data/siteContent";
import BrandLogo from "./BrandLogo";
import UserAvatar from "./UserAvatar";

const publicLinks = [
  { name: "Home", path: "/", end: true },
  { name: "About", path: "/about" },
  { name: "Services", path: "/services" },
  { name: "Results", path: "/portfolio" },
  { name: "Pricing", path: "/pricing" },
  { name: "Resources", path: "/resources" },
  { name: "Contact", path: "/contact" },
];

function getChatReadMap(userId) {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(`et_chat_last_read_${userId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const { user, profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isPortal = Boolean(user && location.pathname.startsWith("/dashboard"));
  const isProfilePage = location.pathname === "/dashboard/profile";
  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";

  const roleLabel =
    role === "super_admin"
      ? "Super Admin"
      : role === "admin"
      ? "Admin"
      : isTutor
      ? "Tutor"
      : "Student";

  const displayName =
    profile?.full_name || user?.email?.split("@")[0] || "Account";

  const portalHomePath = isAdmin ? "/dashboard/admin" : "/dashboard";
  const portalCtaLabel = isAdmin
    ? "Admin Center"
    : isTutor
    ? "Tutor Portal"
    : "My Dashboard";

  const portalLinks = isAdmin
    ? [
        { name: "Admin Center", path: "/dashboard/admin", icon: Shield },
        { name: "Overview", path: "/dashboard", end: true, icon: LayoutDashboard },
        { name: "Live", path: "/dashboard/live", icon: Video },
        { name: "Materials", path: "/dashboard/materials", icon: FolderOpen },
        { name: "Quizzes", path: "/dashboard/quizzes", icon: ClipboardCheck },
        { name: "Chat", path: "/dashboard/chat", icon: MessageSquare },
      ]
    : isTutor
    ? [
        { name: "Workspace", path: "/dashboard", end: true, icon: LayoutDashboard },
        { name: "Live Classes", path: "/dashboard/live", icon: Video },
        { name: "Materials", path: "/dashboard/materials", icon: FolderOpen },
        { name: "CBT Quizzes", path: "/dashboard/quizzes", icon: ClipboardCheck },
        { name: "Tutor Chat", path: "/dashboard/chat", icon: MessageSquare },
      ]
    : [
        { name: "Overview", path: "/dashboard", end: true, icon: LayoutDashboard },
        { name: "Programs", path: "/dashboard/programs", icon: Layers },
        { name: "1-on-1", path: "/dashboard/study-plan", icon: Calendar },
        { name: "Invoices", path: "/dashboard/invoices", icon: Receipt },
        { name: "Live", path: "/dashboard/live", icon: Video },
        { name: "Materials", path: "/dashboard/materials", icon: FolderOpen },
        { name: "Quizzes", path: "/dashboard/quizzes", icon: ClipboardCheck },
        { name: "Chat", path: "/dashboard/chat", icon: MessageSquare },
      ];

  // Check unread messages strictly within this user's RLS-scoped channels
  const checkUnreadChat = useCallback(async () => {
    if (!user?.id) {
      setUnreadChatCount(0);
      return;
    }

    try {
      const fourteenDaysAgo = new Date(
        Date.now() - 14 * 24 * 60 * 60 * 1000
      ).toISOString();

      const { data, error } = await supabase
        .from("messages")
        .select("id, channel_key, sender_id, created_at")
        .neq("sender_id", user.id)
        .not("channel_key", "is", null)
        .gte("created_at", fourteenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(80);

      if (error || !Array.isArray(data)) return;

      const readMap = getChatReadMap(user.id);
      let unread = 0;

      for (const msg of data) {
        const lastReadIso = readMap[msg.channel_key];
        const msgTime = new Date(msg.created_at).getTime();
        const readTime = lastReadIso ? new Date(lastReadIso).getTime() : 0;
        if (msgTime > readTime) {
          unread += 1;
        }
      }

      setUnreadChatCount(unread);
    } catch {
      // Fail silently in navbar
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setUnreadChatCount(0);
      return;
    }

    checkUnreadChat();

    const handleReadSync = () => checkUnreadChat();
    window.addEventListener("et-chat-read-updated", handleReadSync);
    window.addEventListener("storage", handleReadSync);

    const rtChannel = supabase
      .channel(`navbar-unread-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          if (payload.new?.sender_id && payload.new.sender_id !== user.id) {
            checkUnreadChat();
          }
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener("et-chat-read-updated", handleReadSync);
      window.removeEventListener("storage", handleReadSync);
      supabase.removeChannel(rtChannel);
    };
  }, [user?.id, checkUnreadChat]);

  useEffect(() => {
    if (user?.id && isPortal) {
      checkUnreadChat();
    }
  }, [location.pathname, user?.id, isPortal, checkUnreadChat]);

  async function handleLogout() {
    setOpen(false);
    await signOut();
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-40 bg-cream/95 backdrop-blur border-b border-navy/10 print:hidden">
      <div
        className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 ${
          isPortal ? "h-16" : "h-20"
        }`}
      >
        {/* Brand */}
        <Link
          to={isPortal ? portalHomePath : "/"}
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 shrink-0"
        >
          <BrandLogo size={isPortal ? "sm" : "md"} />
          <div>
            <span
              className={`font-serif font-bold text-navy tracking-tight block leading-none ${
                isPortal ? "text-lg" : "text-xl"
              }`}
            >
              {SITE.brandName}
            </span>
            <span className="text-[10px] uppercase tracking-widest text-gold font-semibold">
              {isPortal ? `${roleLabel} Workspace` : SITE.subTagline}
            </span>
          </div>
        </Link>

        {/* Desktop Center Navigation */}
        {isPortal ? (
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-white/80 p-1 rounded-2xl border border-navy/10">
            {portalLinks.map((item) => {
              const Icon = item.icon;
              const isChatItem = item.path === "/dashboard/chat";
              const showBadge = isChatItem && unreadChatCount > 0;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      isActive
                        ? "bg-navy text-cream shadow-sm"
                        : "text-navy/75 hover:text-navy hover:bg-navy/5"
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 text-gold shrink-0" />
                  <span>{item.name}</span>
                  {showBadge && (
                    <span
                      title={`${unreadChatCount} unread chat ${
                        unreadChatCount === 1 ? "message" : "messages"
                      }`}
                      className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-navy text-[10px] font-extrabold leading-none"
                    >
                      {unreadChatCount > 9 ? "9+" : unreadChatCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        ) : (
          <nav className="hidden lg:flex items-center gap-7">
            {publicLinks.map((link) => (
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
        )}

        {/* Desktop Right Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {isPortal ? (
            <>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-navy/70 hover:text-navy hover:bg-navy/5 transition-colors"
                title="View public website"
              >
                <Globe className="w-3.5 h-3.5" /> Site
              </Link>

              <Link
                to="/dashboard/profile"
                title="Profile & Account Settings"
                className={`flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border transition-colors ${
                  isProfilePage
                    ? "bg-navy text-cream border-navy"
                    : "bg-white text-navy border-navy/10 hover:border-gold"
                }`}
              >
                <UserAvatar
                  src={profile?.avatar_url}
                  name={profile?.full_name}
                  email={user?.email}
                  size="sm"
                />
                <div className="leading-tight hidden xl:block">
                  <p
                    className={`text-xs font-bold max-w-[110px] truncate ${
                      isProfilePage ? "text-cream" : "text-navy"
                    }`}
                  >
                    {displayName}
                  </p>
                  <p className="text-[10px] font-semibold text-gold uppercase">
                    {roleLabel}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-xl border border-navy/15 text-navy/75 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition-colors"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : user ? (
            <Link
              to={portalHomePath}
              className="inline-flex items-center gap-2 pl-2 pr-4 py-1.5 rounded-full bg-navy text-cream text-sm font-semibold hover:bg-navy-light transition-colors shadow-sm"
            >
              <UserAvatar
                src={profile?.avatar_url}
                name={profile?.full_name}
                email={user?.email}
                size="sm"
              />
              {portalCtaLabel}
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
          className="lg:hidden relative p-2 text-navy rounded-lg hover:bg-navy/5"
          aria-label="Toggle Menu"
          aria-expanded={open}
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          {!open && isPortal && unreadChatCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-gold ring-2 ring-cream" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {open && (
        <div className="lg:hidden bg-cream border-t border-navy/10 px-4 py-5 space-y-2 shadow-lg">
          {isPortal ? (
            <>
              {/* Clickable Signed-in User Pill -> /dashboard/profile */}
              <Link
                to="/dashboard/profile"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-navy/10 hover:border-gold mb-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    src={profile?.avatar_url}
                    name={profile?.full_name}
                    email={user?.email}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-navy truncate">
                      {displayName}
                    </p>
                    <p className="text-[11px] font-semibold text-gold uppercase">
                      {roleLabel} • Edit Profile
                    </p>
                  </div>
                </div>
                <Settings className="w-4 h-4 text-navy/50 shrink-0" />
              </Link>

              {portalLinks.map((item) => {
                const Icon = item.icon;
                const isChatItem = item.path === "/dashboard/chat";
                const showBadge = isChatItem && unreadChatCount > 0;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 py-2.5 px-3 rounded-xl text-sm font-bold transition-colors ${
                        isActive
                          ? "bg-navy text-cream"
                          : "text-navy hover:bg-navy/5"
                      }`
                    }
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-gold" />
                      {item.name}
                    </span>
                    {showBadge && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-gold text-navy text-[11px] font-extrabold">
                        {unreadChatCount > 9 ? "9+" : unreadChatCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}

              <div className="pt-3 mt-3 border-t border-navy/10 flex flex-col gap-2">
                <Link
                  to="/dashboard/profile"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-navy/15 bg-white text-navy text-sm font-semibold"
                >
                  <Settings className="w-4 h-4 text-gold" /> Profile &amp;
                  Settings
                </Link>
                <Link
                  to="/"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-navy/15 bg-white text-navy text-sm font-semibold"
                >
                  <Globe className="w-4 h-4 text-gold" /> View Public Website
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </>
          ) : (
            <>
              {publicLinks.map((link) => (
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
                    to={portalHomePath}
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-navy text-cream font-semibold"
                  >
                    {isAdmin ? (
                      <Shield className="w-4 h-4 text-gold" />
                    ) : (
                      <LayoutDashboard className="w-4 h-4 text-gold" />
                    )}
                    {portalCtaLabel}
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
            </>
          )}
        </div>
      )}
    </header>
  );
}