function adminHeaders(secretKey, extra = {}) {
  const base = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
  return { ...base, ...extra };
}

async function safeRest(url, options) {
  try {
    await fetch(url, options);
  } catch {
    // Ignore optional table cleanup failures so Auth deletion can still proceed
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !secretKey) {
    return res
      .status(500)
      .json({ error: "Server Supabase environment variables are missing." });
  }

  // 1. Verify caller's Supabase access token
  const authHeader = req.headers.authorization || "";
  const accessToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!accessToken) {
    return res.status(401).json({ error: "Missing authorization token." });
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

    // 2. Confirm caller is an admin or super_admin
    const callerProfRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(
        caller.id
      )}&select=id,role`,
      { headers: adminHeaders(secretKey) }
    );
    const callerProfiles = callerProfRes.ok ? await callerProfRes.json() : [];
    const callerRole = callerProfiles[0]?.role || "student";

    if (!["admin", "super_admin"].includes(callerRole)) {
      return res
        .status(403)
        .json({ error: "Only Admins can delete user accounts." });
    }

    // 3. Validate target userId
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : req.body || {};
    const userId = String(body.userId || "").trim();

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        userId
      )
    ) {
      return res.status(400).json({ error: "Invalid user ID." });
    }

    if (userId === caller.id) {
      return res
        .status(400)
        .json({ error: "You cannot delete your own logged-in account." });
    }

    // 4. Prevent regular admins from deleting a super_admin
    const targetProfRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(
        userId
      )}&select=id,role`,
      { headers: adminHeaders(secretKey) }
    );
    const targetProfiles = targetProfRes.ok ? await targetProfRes.json() : [];
    const targetRole = targetProfiles[0]?.role || "student";

    if (targetRole === "super_admin" && callerRole !== "super_admin") {
      return res
        .status(403)
        .json({ error: "Only a Super Admin can delete another Super Admin." });
    }

    // 5. Detach tutor references & clean student records to avoid FK constraint errors
    const headers = adminHeaders(secretKey, {
      "Content-Type": "application/json",
    });
    const encId = encodeURIComponent(userId);

    // Detach tutor links without erasing class history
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

    // Remove student-owned rows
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

    // 6. Permanently delete from Supabase Auth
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
        error: `Supabase Auth could not delete this user (${errText.slice(
          0,
          160
        )}).`,
      });
    }

    return res.status(200).json({ ok: true, deletedUserId: userId });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || "Unexpected server error." });
  }
}