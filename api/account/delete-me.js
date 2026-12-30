function adminHeaders(secretKey, extra = {}) {
  // Supabase sb_secret_ keys are opaque (not JWTs) and must only be sent in apikey
  const base = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
  return { ...base, ...extra };
}

async function safeRest(url, options) {
  try {
    await fetch(url, options);
  } catch {
    // Ignore optional table/storage cleanup failures so Auth deletion can proceed
  }
}

function getJwtRole(token = "") {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    );
    return payload?.role || null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();

  if (!supabaseUrl || !secretKey) {
    return res.status(500).json({
      error: "Server Supabase environment variables are missing.",
    });
  }

  if (
    secretKey.startsWith("sb_publishable_") ||
    getJwtRole(secretKey) === "anon"
  ) {
    return res.status(500).json({
      error:
        "Server secret key is misconfigured. Set SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY in Vercel.",
    });
  }

  // 1. Verify caller's Supabase access token
  const authHeader = req.headers.authorization || "";
  const accessToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!accessToken) {
    return res.status(401).json({ error: "Missing authorization token." });
  }

  // 2. Require explicit confirmation keyword in body
  const body =
    typeof req.body === "string"
      ? JSON.parse(req.body || "{}")
      : req.body || {};

  if (String(body.confirmation || "").trim().toUpperCase() !== "DELETE") {
    return res.status(400).json({
      error: 'Please type "DELETE" to confirm permanent account deletion.',
    });
  }

  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: anonKey || secretKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userRes.ok) {
      return res.status(401).json({ error: "Invalid or expired session." });
    }

    const caller = await userRes.json();
    const userId = String(caller?.id || "").trim();

    if (!userId) {
      return res.status(401).json({ error: "Could not identify your account." });
    }

    // 3. Protect platform owner from accidentally locking out the sole Super Admin
    const profileUrl = `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(
      userId
    )}&select=id,role`;

    const profRes = await fetch(profileUrl, {
      headers: adminHeaders(secretKey),
    });
    const profiles = profRes.ok ? await profRes.json() : [];
    const role = String(profiles?.[0]?.role || "student")
      .trim()
      .toLowerCase();

    if (role === "super_admin") {
      return res.status(400).json({
        error:
          "Super Admin accounts cannot self-delete to prevent locking out the platform. Transfer Super Admin access first.",
      });
    }

    // 4. Clean up Storage avatars & database references to avoid FK errors
    const encId = encodeURIComponent(userId);
    const headers = adminHeaders(secretKey, {
      "Content-Type": "application/json",
    });

    // Remove uploaded profile pictures from avatars bucket
    await safeRest(
      `${supabaseUrl}/storage/v1/object/avatars/${encId}/avatar.webp`,
      { method: "DELETE", headers: adminHeaders(secretKey) }
    );
    await safeRest(
      `${supabaseUrl}/storage/v1/object/avatars/${encId}/avatar.jpg`,
      { method: "DELETE", headers: adminHeaders(secretKey) }
    );

    // Detach tutor / host references without breaking cohort history
    await safeRest(
      `${supabaseUrl}/rest/v1/student_course_plans?assigned_tutor_id=eq.${encId}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ assigned_tutor_id: null }),
      }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/group_class_tutors?tutor_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/live_sessions?student_id=eq.${encId}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ student_id: null }),
      }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/live_sessions?tutor_id=eq.${encId}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ tutor_id: null }),
      }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/study_materials?student_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/study_materials?uploaded_by=eq.${encId}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ uploaded_by: null }),
      }
    );

    // Delete user-owned messages, attempts, enrollments, plans, invoices & profile
    await safeRest(
      `${supabaseUrl}/rest/v1/messages?sender_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/quiz_attempts?student_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/group_enrollments?student_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/student_course_plans?student_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(
      `${supabaseUrl}/rest/v1/invoices?student_id=eq.${encId}`,
      { method: "DELETE", headers }
    );
    await safeRest(`${supabaseUrl}/rest/v1/profiles?id=eq.${encId}`, {
      method: "DELETE",
      headers,
    });

    // 5. Permanently delete from Supabase Auth
    const delRes = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encId}`,
      {
        method: "DELETE",
        headers: adminHeaders(secretKey),
      }
    );

    if (!delRes.ok) {
      const errText = await delRes.text();
      return res.status(500).json({
        error: `Could not finalize account deletion (HTTP ${delRes.status}): ${errText.slice(
          0,
          160
        )}`,
      });
    }

    return res.status(200).json({ ok: true, deletedUserId: userId });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || "Unexpected server error." });
  }
}