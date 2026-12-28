import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Trash2,
  Save,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  Mail,
  GraduationCap,
  Users,
  Briefcase,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import UserAvatar from "../../components/UserAvatar";

const CLASS_LEVEL_OPTIONS = [
  "Primary 1–6",
  "JSS 1",
  "JSS 2",
  "JSS 3",
  "SS 1",
  "SS 2",
  "SS 3",
  "Year 7–9 (KS3)",
  "Year 10–11 (IGCSE)",
  "Year 12–13 (A-Level)",
  "Post-Secondary / Exam Candidate",
  "Adult Learner",
];

/**
 * Center-crops an image file to a square and resizes to maxSize x maxSize (WebP/JPEG).
 */
function compressSquareAvatar(file, maxSize = 400) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const side = Math.min(img.width, img.height);
      const sx = Math.floor((img.width - side) / 2);
      const sy = Math.floor((img.height - side) / 2);
      const outSize = Math.min(maxSize, side);

      const canvas = document.createElement("canvas");
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Your browser could not process this image."));
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({ blob, ext: "webp", mime: "image/webp" });
            return;
          }
          // Fallback to JPEG if WebP encoding isn't supported
          canvas.toBlob(
            (jpgBlob) => {
              if (!jpgBlob) {
                reject(new Error("Could not compress image."));
                return;
              }
              resolve({ blob: jpgBlob, ext: "jpg", mime: "image/jpeg" });
            },
            "image/jpeg",
            0.86
          );
        },
        "image/webp",
        0.85
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image file. Try a JPEG or PNG photo."));
    };

    img.src = objectUrl;
  });
}

export default function Profile() {
  const {
    user,
    profile,
    loading: authLoading,
    refreshProfile,
    updateProfileState,
  } = useAuth();
  const { toast, confirm } = useToast();
  const fileInputRef = useRef(null);

  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStaff = isAdmin || isTutor;

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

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
    specialties_text: "",
  });

  // Change Password form
  const [pwForm, setPwForm] = useState({
    password: "",
    confirmPassword: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!profile && !user) return;
    setForm({
      full_name: profile?.full_name || user?.user_metadata?.full_name || "",
      phone: profile?.phone || "",
      curriculum_track: profile?.curriculum_track || "",
      class_level: profile?.class_level || "",
      exam_focus: profile?.exam_focus || "",
      parent_name: profile?.parent_name || "",
      parent_email: profile?.parent_email || "",
      parent_phone: profile?.parent_phone || "",
      headline: profile?.headline || "",
      bio: profile?.bio || "",
      specialties_text: Array.isArray(profile?.specialties)
        ? profile.specialties.join(", ")
        : "",
    });
  }, [profile, user]);

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-navy/60">
        Loading your profile...
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const roleLabel =
    role === "super_admin"
      ? "Super Admin"
      : role === "admin"
      ? "Admin"
      : isTutor
      ? "Tutor"
      : "Student";

  async function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error(
        "Please upload a JPEG, PNG, or WebP image.",
        "Unsupported File"
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(
        "Image is too large. Please choose a photo under 5 MB.",
        "File Too Large"
      );
      return;
    }

    setUploadingPhoto(true);

    try {
      const { blob, ext, mime } = await compressSquareAvatar(file, 400);
      const filePath = `${user.id}/avatar.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(filePath, blob, {
          upsert: true,
          contentType: mime,
          cacheControl: "3600",
        });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const bustedUrl = `${urlData.publicUrl}?v=${Date.now()}`;

      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ avatar_url: bustedUrl })
        .eq("id", user.id);

      if (dbErr) throw dbErr;

      updateProfileState({ avatar_url: bustedUrl });
      await refreshProfile();
      toast.success("Your profile picture has been updated.", "Photo Saved");
    } catch (err) {
      toast.error(
        err.message || "Could not upload profile picture.",
        "Upload Failed"
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!profile?.avatar_url) return;

    const ok = await confirm({
      title: "Remove profile picture?",
      message:
        "Your account will switch back to your initials badge until you upload a new photo.",
      confirmText: "Remove Photo",
      tone: "danger",
    });
    if (!ok) return;

    setRemovingPhoto(true);

    try {
      await supabase.storage
        .from("avatars")
        .remove([`${user.id}/avatar.webp`, `${user.id}/avatar.jpg`]);

      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", user.id);

      if (dbErr) throw dbErr;

      updateProfileState({ avatar_url: null });
      await refreshProfile();
      toast.success("Profile picture removed.", "Photo Removed");
    } catch (err) {
      toast.error(
        err.message || "Could not remove profile picture.",
        "Remove Failed"
      );
    } finally {
      setRemovingPhoto(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();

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
      const payload = {
        full_name: cleanName,
        phone: form.phone.trim() || null,
      };

      if (isStaff) {
        const specialties = form.specialties_text
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        payload.headline = form.headline.trim() || null;
        payload.bio = form.bio.trim() || null;
        payload.specialties = specialties;
      } else {
        payload.curriculum_track = form.curriculum_track || null;
        payload.class_level = form.class_level || null;
        payload.exam_focus = form.exam_focus.trim() || null;
        payload.parent_name = form.parent_name.trim() || null;
        payload.parent_email = cleanParentEmail || null;
        payload.parent_phone = form.parent_phone.trim() || null;
      }

      const { error: dbErr } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id);

      if (dbErr) throw dbErr;

      // Keep Supabase Auth user metadata full_name in sync (best-effort)
      supabase.auth
        .updateUser({ data: { full_name: cleanName } })
        .catch(() => {});

      updateProfileState(payload);
      await refreshProfile();
      toast.success("Your profile settings have been saved.", "Profile Saved");
    } catch (err) {
      toast.error(
        err.message || "Could not save your profile changes.",
        "Save Failed"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUpdatePassword(e) {
    e.preventDefault();

    if (pwForm.password.length < 8) {
      toast.error(
        "New password must be at least 8 characters long.",
        "Weak Password"
      );
      return;
    }

    if (pwForm.password !== pwForm.confirmPassword) {
      toast.error(
        "Passwords do not match. Please re-enter them.",
        "Mismatch"
      );
      return;
    }

    setSavingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: pwForm.password,
      });

      if (error) throw error;

      setPwForm({ password: "", confirmPassword: "" });
      toast.success(
        "Your password has been updated cleanly.",
        "Password Changed"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not update your password.",
        "Update Failed"
      );
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Link
            to={isAdmin ? "/dashboard/admin" : "/dashboard"}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to{" "}
            {isAdmin ? "Admin Control Center" : "Dashboard"}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-navy">
              Profile &amp; Account Settings
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-navy text-gold text-[11px] font-bold uppercase tracking-wider">
              {roleLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink/70 mt-1">
            Upload your profile photo, keep your contact details current, and
            manage your account security.
          </p>
        </div>
      </div>

      {/* 1. Profile Picture Card */}
      <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <UserAvatar
                src={profile?.avatar_url}
                name={form.full_name || profile?.full_name}
                email={user.email}
                size="2xl"
                ring
              />
              <button
                type="button"
                disabled={uploadingPhoto || removingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-navy text-gold border-2 border-white shadow-md flex items-center justify-center hover:bg-navy-light disabled:opacity-50 transition-colors"
                title="Change profile photo"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1 min-w-0">
              <h2 className="text-lg font-bold text-navy truncate">
                {form.full_name || profile?.full_name || "Your Account"}
              </h2>
              <p className="text-xs text-ink/70 flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 text-gold shrink-0" />
                {user.email}
              </p>
              <p className="text-[11px] text-ink/60">
                Square JPEG, PNG, or WebP. Automatically resized for crisp, fast
                loading across chat and classrooms.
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
              disabled={uploadingPhoto || removingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50 transition-colors"
            >
              <Camera className="w-4 h-4 text-gold" />
              {uploadingPhoto
                ? "Uploading..."
                : profile?.avatar_url
                ? "Change Photo"
                : "Upload Photo"}
            </button>

            {profile?.avatar_url && (
              <button
                type="button"
                disabled={uploadingPhoto || removingPhoto}
                onClick={handleRemoveAvatar}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {removingPhoto ? "Removing..." : "Remove"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Personal & Role-Specific Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-6"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-navy/10">
            <User className="w-4 h-4 text-gold" />
            <h2 className="text-base font-bold text-navy">
              Basic Information
            </h2>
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
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Phone / WhatsApp Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="+234 801 234 5678"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
              Account Email (Verified)
            </label>
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-cream/70 border border-navy/10 text-sm text-navy/80">
              <span className="truncate">{user.email}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified
              </span>
            </div>
          </div>
        </div>

        {/* Student-Only Fields */}
        {!isStaff && (
          <>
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">Select track...</option>
                    <option value="nigerian">Nigerian Curriculum</option>
                    <option value="international">
                      International (IGCSE / SAT / A-Level)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Class Level
                  </label>
                  <select
                    value={form.class_level}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        class_level: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">Select class...</option>
                    {CLASS_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Target Exam / Goal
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
                    placeholder="e.g. WAEC & JAMB 2027"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-navy/10">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gold" />
                  <h2 className="text-base font-bold text-navy">
                    Parent / Guardian Contact
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-gold">
                  Auto-CC on Invoices &amp; Receipts
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Guardian Name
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
                    placeholder="Parent or sponsor name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Guardian Email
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
                    Guardian Phone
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
                    placeholder="+234 801 234 5678"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tutor & Admin Fields */}
        {isStaff && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-2 pb-2 border-b border-navy/10">
              <Briefcase className="w-4 h-4 text-gold" />
              <h2 className="text-base font-bold text-navy">
                Instructor Profile (Visible to Enrolled Students)
              </h2>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Professional Headline / Qualification
              </label>
              <input
                type="text"
                value={form.headline}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, headline: e.target.value }))
                }
                placeholder="e.g. B.Sc. Mathematics • 6 yrs WAEC, JAMB & IGCSE Coach"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Teaching Specialties (Comma-Separated)
              </label>
              <input
                type="text"
                value={form.specialties_text}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    specialties_text: e.target.value,
                  }))
                }
                placeholder="e.g. Mathematics, Further Maths, Physics, SAT Quantitative"
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Short Bio
              </label>
              <textarea
                rows={3}
                value={form.bio}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, bio: e.target.value }))
                }
                placeholder="Share a brief intro on your teaching approach and exam results..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end pt-3 border-t border-navy/10">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4 text-gold" />
            {savingProfile ? "Saving Changes..." : "Save Profile Changes"}
          </button>
        </div>
      </form>

      {/* 3. Account Security (In-App Change Password) */}
      <form
        onSubmit={handleUpdatePassword}
        className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-navy/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-gold" />
            <h2 className="text-base font-bold text-navy">
              Change Password
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPw((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-bold text-navy/70 hover:text-navy"
          >
            {showPw ? (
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
            <div className="relative">
              <Lock className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={8}
                value={pwForm.password}
                onChange={(e) =>
                  setPwForm((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder="At least 8 characters"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
              Confirm New Password *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={8}
                value={pwForm.confirmPassword}
                onChange={(e) =>
                  setPwForm((prev) => ({
                    ...prev,
                    confirmPassword: e.target.value,
                  }))
                }
                placeholder="Re-enter new password"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-navy/10">
          <button
            type="submit"
            disabled={savingPassword || !pwForm.password}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50 transition-colors"
          >
            <Lock className="w-4 h-4 text-gold" />
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>
    </div>
  );
}