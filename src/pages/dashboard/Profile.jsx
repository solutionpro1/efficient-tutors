import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Trash2,
  Save,
  Lock,
  Eye,
  EyeOff,
  User,
  Users,
  GraduationCap,
  Shield,
  CheckCircle2,
  AlertTriangle,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import UserAvatar from "../../components/UserAvatar";

const MAX_RAW_SIZE_BYTES = 5 * 1024 * 1024; // 5MB raw input before browser compression

/**
 * Center-crops to a square and resizes to 400x400 WebP (or JPEG fallback)
 * so profile pictures upload fast on mobile data and stay crisp.
 */
async function compressAvatarToSquare(file) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image file."));
      el.src = imageUrl;
    });

    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 400, 400);

    const blob = await new Promise((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b) {
            resolve({ blob: b, ext: "webp", mime: "image/webp" });
          } else {
            canvas.toBlob(
              (jb) => resolve({ blob: jb, ext: "jpg", mime: "image/jpeg" }),
              "image/jpeg",
              0.86
            );
          }
        },
        "image/webp",
        0.84
      );
    });

    if (!blob?.blob) {
      throw new Error("Could not process image in this browser.");
    }
    return blob;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export default function Profile() {
  const { user, profile, updateLocalProfile, refreshProfile, signOut } =
    useAuth();
  const { toast, confirm } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const role = profile?.role || "student";
  const isSuperAdmin = role === "super_admin";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStaff = isAdmin || isTutor;

  const roleLabel =
    role === "super_admin"
      ? "Super Admin"
      : role === "admin"
      ? "Admin"
      : isTutor
      ? "Tutor"
      : "Student";

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    curriculum_track: "",
    class_level: "",
    exam_focus: "",
    parent_name: "",
    parent_email: "",
    parent_phone: "",
    headline: "",
    bio: "",
    specialtiesText: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Self-service Delete Account modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      full_name: profile.full_name || "",
      phone: profile.phone || "",
      curriculum_track: profile.curriculum_track || "",
      class_level: profile.class_level || "",
      exam_focus: profile.exam_focus || "",
      parent_name: profile.parent_name || "",
      parent_email: profile.parent_email || "",
      parent_phone: profile.parent_phone || "",
      headline: profile.headline || "",
      bio: profile.bio || "",
      specialtiesText: Array.isArray(profile.specialties)
        ? profile.specialties.join(", ")
        : "",
    });
  }, [profile]);

  // Close Delete Account modal on Escape
  useEffect(() => {
    if (!deleteModalOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !deletingAccount) {
        setDeleteModalOpen(false);
        setDeleteConfirmText("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteModalOpen, deletingAccount]);

  async function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user?.id) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error(
        "Please upload a JPG, PNG, or WebP image.",
        "Unsupported Image"
      );
      return;
    }

    if (file.size > MAX_RAW_SIZE_BYTES) {
      toast.error(
        "Please pick an image smaller than 5 MB.",
        "Image Too Large"
      );
      return;
    }

    setUploadingAvatar(true);
    try {
      const { blob, ext, mime } = await compressAvatarToSquare(file);
      const filePath = `${user.id}/avatar.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(filePath, blob, {
          upsert: true,
          contentType: mime,
          cacheControl: "3600",
        });

      if (uploadErr) throw uploadErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      const bustedUrl = `${publicUrl}?v=${Date.now()}`;

      const { error: dbErr } = await supabase
        .from("profiles")
        .update({
          avatar_url: bustedUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (dbErr) throw dbErr;

      updateLocalProfile({ avatar_url: bustedUrl });
      toast.success("Your profile photo is now live.", "Photo Updated");
    } catch (err) {
      toast.error(
        err.message || "Could not upload profile photo.",
        "Upload Failed"
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!user?.id || !profile?.avatar_url) return;

    const ok = await confirm({
      title: "Remove profile photo?",
      message:
        "Your account will revert to your Navy & Gold initials avatar across the portal.",
      confirmText: "Remove Photo",
      tone: "danger",
    });
    if (!ok) return;

    setRemovingAvatar(true);
    try {
      await supabase.storage
        .from("avatars")
        .remove([`${user.id}/avatar.webp`, `${user.id}/avatar.jpg`]);

      const { error: dbErr } = await supabase
        .from("profiles")
        .update({
          avatar_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (dbErr) throw dbErr;

      updateLocalProfile({ avatar_url: null });
      toast.success("Profile photo removed.", "Photo Removed");
    } catch (err) {
      toast.error(
        err.message || "Could not remove profile photo.",
        "Remove Failed"
      );
    } finally {
      setRemovingAvatar(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!user?.id) return;

    const cleanName = form.full_name.trim();
    if (!cleanName) {
      toast.error("Full name is required.", "Missing Name");
      return;
    }

    const cleanParentEmail = form.parent_email.trim();
    if (
      !isStaff &&
      cleanParentEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanParentEmail)
    ) {
      toast.error(
        "Please enter a valid Parent/Guardian email address.",
        "Invalid Email"
      );
      return;
    }

    setSavingProfile(true);
    try {
      const specialties = form.specialtiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const updatePayload = {
        full_name: cleanName,
        phone: form.phone.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (isStaff) {
        updatePayload.headline = form.headline.trim() || null;
        updatePayload.bio = form.bio.trim() || null;
        updatePayload.specialties = specialties;
      } else {
        updatePayload.curriculum_track = form.curriculum_track || null;
        updatePayload.class_level = form.class_level.trim() || null;
        updatePayload.exam_focus = form.exam_focus.trim() || null;
        updatePayload.parent_name = form.parent_name.trim() || null;
        updatePayload.parent_email = cleanParentEmail || null;
        updatePayload.parent_phone = form.parent_phone.trim() || null;
      }

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", user.id);

      if (error) throw error;

      // Keep Auth user metadata name in sync
      await supabase.auth.updateUser({
        data: { full_name: cleanName },
      });

      updateLocalProfile(updatePayload);
      await refreshProfile();
      toast.success("Your profile details have been saved.", "Profile Saved");
    } catch (err) {
      toast.error(
        err.message || "Could not save profile changes.",
        "Save Failed"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    const { newPassword, confirmPassword } = passwordForm;

    if (newPassword.length < 6) {
      toast.error(
        "Password must be at least 6 characters long.",
        "Weak Password"
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.", "Mismatch");
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setPasswordForm({ newPassword: "", confirmPassword: "" });
      toast.success("Your password has been updated.", "Password Changed");
    } catch (err) {
      toast.error(
        err.message || "Could not update password.",
        "Update Failed"
      );
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleDeleteOwnAccount(e) {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      toast.error('Type "DELETE" in the box to confirm.', "Confirmation Needed");
      return;
    }

    setDeletingAccount(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session expired. Please sign in again.");
      }

      const res = await fetch("/api/account/delete-me", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not delete your account.");
      }

      setDeleteModalOpen(false);
      await signOut();
      toast.success(
        "Your account and associated personal data have been permanently deleted.",
        "Account Deleted"
      );
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(
        err.message || "Could not delete your account.",
        "Deletion Failed"
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Link
            to={isAdmin ? "/dashboard/admin" : "/dashboard"}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            Profile &amp; Account Settings
          </h1>
          <p className="text-xs sm:text-sm text-ink/70 mt-1">
            Manage your profile picture, contact details, and password.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-navy text-gold text-xs font-bold uppercase tracking-wider self-start sm:self-auto">
          {isAdmin ? (
            <Shield className="w-3.5 h-3.5" />
          ) : (
            <GraduationCap className="w-3.5 h-3.5" />
          )}
          {roleLabel} Account
        </span>
      </div>

      {/* Profile Photo Card */}
      <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <div className="relative">
            <UserAvatar
              src={profile?.avatar_url}
              name={profile?.full_name}
              email={user?.email}
              size="xl"
              className="ring-4 ring-gold/25"
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-navy text-gold border-2 border-white flex items-center justify-center shadow-md hover:bg-navy-light transition-colors disabled:opacity-50"
              title="Upload new photo"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy">
              {profile?.full_name || user?.email?.split("@")[0] || "Your Photo"}
            </h2>
            <p className="text-xs text-ink/70">{user?.email}</p>
            <p className="text-[11px] text-ink/60">
              JPG, PNG, or WebP. Automatically cropped to a crisp square.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
          >
            <Camera className="w-4 h-4 text-gold" />
            {uploadingAvatar
              ? "Uploading..."
              : profile?.avatar_url
              ? "Change Photo"
              : "Upload Photo"}
          </button>

          {profile?.avatar_url && (
            <button
              type="button"
              disabled={removingAvatar || uploadingAvatar}
              onClick={handleRemoveAvatar}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {removingAvatar ? "Removing..." : "Remove"}
            </button>
          )}
        </div>
      </section>

      {/* Main Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-6"
      >
        {/* Basic Info */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-navy/10">
            <User className="w-4 h-4 text-gold" />
            <h2 className="text-base font-bold text-navy">Personal Details</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, full_name: e.target.value }))
                }
                placeholder="e.g. Chinedu Okafor"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy font-medium focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Phone / WhatsApp Number
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="e.g. +234 801 234 5678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
              Login Email (Verified)
            </label>
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-cream/70 border border-navy/10 text-sm text-navy/80">
              <span>{user?.email}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified
              </span>
            </div>
          </div>
        </div>

        {/* Role-Aware Section: Tutor / Admin Bio vs. Student Academic & Guardian */}
        {isStaff ? (
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-2 pb-2 border-b border-navy/10">
              <GraduationCap className="w-4 h-4 text-gold" />
              <h2 className="text-base font-bold text-navy">
                Instructor Profile (Visible to Your Students)
              </h2>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Professional Headline
              </label>
              <input
                type="text"
                value={form.headline}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, headline: e.target.value }))
                }
                placeholder="e.g. B.Sc. Mathematics • 6 Years WAEC, JAMB & IGCSE Prep"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Subjects &amp; Specialties (Comma-separated)
              </label>
              <input
                type="text"
                value={form.specialtiesText}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    specialtiesText: e.target.value,
                  }))
                }
                placeholder="e.g. Mathematics, Further Maths, SAT Quant, Physics"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Short Teaching Bio
              </label>
              <textarea
                rows={3}
                value={form.bio}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, bio: e.target.value }))
                }
                placeholder="Share your teaching style, exam prep approach, or achievements so students and parents feel confident."
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>
          </div>
        ) : (
          <>
            {/* Student Academic Profile */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-2 pb-2 border-b border-navy/10">
                <GraduationCap className="w-4 h-4 text-gold" />
                <h2 className="text-base font-bold text-navy">
                  Academic Profile
                </h2>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Curriculum Track
                  </label>
                  <select
                    value={form.curriculum_track}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        curriculum_track: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">Select track...</option>
                    <option value="nigerian">Nigerian Curriculum</option>
                    <option value="international">
                      International (IGCSE / SAT / IB)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Class / Grade Level
                  </label>
                  <input
                    type="text"
                    value={form.class_level}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        class_level: e.target.value,
                      }))
                    }
                    placeholder="e.g. SS3, JSS2, Year 10"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Target Exam Focus
                  </label>
                  <input
                    type="text"
                    value={form.exam_focus}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        exam_focus: e.target.value,
                      }))
                    }
                    placeholder="e.g. JAMB & WAEC, IGCSE, SAT"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
            </div>

            {/* Parent / Guardian CC Contact */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-navy/10">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gold" />
                  <h2 className="text-base font-bold text-navy">
                    Parent / Guardian Contact (Billing CC)
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-gold">
                  Auto-CC on Invoices &amp; Receipts
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Parent / Guardian Name
                  </label>
                  <input
                    type="text"
                    value={form.parent_name}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        parent_name: e.target.value,
                      }))
                    }
                    placeholder="e.g. Mrs. Ngozi Okafor"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Parent Email
                  </label>
                  <input
                    type="email"
                    value={form.parent_email}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        parent_email: e.target.value,
                      }))
                    }
                    placeholder="parent@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Parent Phone
                  </label>
                  <input
                    type="tel"
                    value={form.parent_phone}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        parent_phone: e.target.value,
                      }))
                    }
                    placeholder="+234 802 000 0000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end pt-3 border-t border-navy/10">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4 text-gold" />
            {savingProfile ? "Saving Changes..." : "Save Profile"}
          </button>
        </div>
      </form>

      {/* Change Password Card */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-navy/10">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-gold" />
            <h2 className="text-base font-bold text-navy">Change Password</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-navy/70 hover:text-navy"
          >
            {showPass ? (
              <>
                <EyeOff className="w-3.5 h-3.5" /> Hide
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" /> Show
              </>
            )}
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
              New Password *
            </label>
            <input
              type={showPass ? "text" : "password"}
              required
              minLength={6}
              value={passwordForm.newPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({
                  ...prev,
                  newPassword: e.target.value,
                }))
              }
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
              Confirm New Password *
            </label>
            <input
              type={showPass ? "text" : "password"}
              required
              minLength={6}
              value={passwordForm.confirmPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({
                  ...prev,
                  confirmPassword: e.target.value,
                }))
              }
              placeholder="Re-enter new password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-navy/10">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
          >
            <Lock className="w-4 h-4 text-gold" />
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>

      {/* Danger Zone: Self-Service Account Deletion */}
      <section className="bg-white rounded-3xl border border-rose-200 p-6 sm:p-7 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-rose-100">
          <AlertTriangle className="w-4 h-4 text-rose-600" />
          <h2 className="text-base font-bold text-rose-700">Danger Zone</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-navy">
              Permanently Delete My Account
            </p>
            <p className="text-xs text-ink/75 max-w-xl leading-relaxed">
              {isSuperAdmin
                ? "Super Admin accounts cannot self-delete to keep the platform accessible. Assign another Super Admin first if you ever need to remove this account."
                : "Permanently deletes your login, profile, enrollments, quiz history, and associated data. This action cannot be undone and immediately ends access to active classes."}
            </p>
          </div>

          {!isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText("");
                setDeleteModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-600 hover:text-white text-xs sm:text-sm font-bold transition-colors shrink-0 self-start sm:self-auto"
            >
              <Trash2 className="w-4 h-4" /> Delete My Account
            </button>
          )}
        </div>
      </section>

      {/* Typed-Confirmation Account Deletion Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deletingAccount && setDeleteModalOpen(false)}
        >
          <form
            onSubmit={handleDeleteOwnAccount}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-rose-200 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-navy leading-tight">
                    Delete Your Account?
                  </h3>
                  <p className="text-xs text-rose-700 font-semibold">
                    This action is permanent and irreversible
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteModalOpen(false)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs text-rose-950 space-y-1.5 leading-relaxed">
              <p>
                Deleting <strong>{user?.email}</strong> will immediately and
                permanently erase:
              </p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Your profile, avatar, and login credentials</li>
                <li>Your 1-on-1 plans, cohort enrollments, and chat history</li>
                <li>Your CBT quiz scores and portal invoices/receipts</li>
              </ul>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                Type <span className="text-rose-700 font-mono">DELETE</span> to
                confirm *
              </label>
              <input
                type="text"
                required
                autoFocus
                autoComplete="off"
                placeholder="DELETE"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-rose-200 font-mono text-sm text-navy focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-navy/10">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  deletingAccount ||
                  deleteConfirmText.trim().toUpperCase() !== "DELETE"
                }
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-45"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingAccount ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}