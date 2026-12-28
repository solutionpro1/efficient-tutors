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
    // Ignore optional table cleanup failures so Auth deletion can still proceed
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
      error:
        "Missing SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in Vercel.",
    });
  }

  // Catch accidentally pasting a public/anon key into the secret env var
  if (
    secretKey.startsWith("sb_publishable_") ||
    getJwtRole(secretKey) === "anon"
  ) {
    return res.status(500).json({
      error:
        "Vercel SUPABASE_SECRET_KEY is set to a public/anon key. Replace it with your Supabase Secret key (sb_secret_...) or legacy service_role key.",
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

    // 2. Confirm caller is an admin or super_admin (do NOT swallow errors)
    const profileUrl = `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(
      caller.id
    )}&select=id,role`;

    let callerProfRes = await fetch(profileUrl, {
      headers: adminHeaders(secretKey),
    });

    if (!callerProfRes.ok) {
      const errText = await callerProfRes.text();
      return res.status(500).json({
        error: `Admin key failed to read profiles (HTTP ${callerProfRes.status}): ${errText.slice(
          0,
          160
        )}`,
      });
    }

    let callerProfiles = await callerProfRes.json();

    // Fallback: read caller's own profile using their verified user JWT
    if (!Array.isArray(callerProfiles) || callerProfiles.length === 0) {
      const selfProfRes = await fetch(profileUrl, {
        headers: {
          apikey: anonKey || secretKey,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (selfProfRes.ok) {
        callerProfiles = await selfProfRes.json();
      }
    }

    const callerRole = String(callerProfiles?.[0]?.role || "")
      .trim()
      .toLowerCase();

    if (!["admin", "super_admin"].includes(callerRole)) {
      return res.status(403).json({
        error: `Only Admins can delete user accounts. (Detected role for ${
          caller.email || caller.id
        }: "${callerRole || "none"}")`,
      });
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
    const targetRole = String(targetProfiles?.[0]?.role || "student")
      .trim()
      .toLowerCase();

    if (targetRole === "super_admin" && callerRole !== "super_admin") {
      return res
        .status(403)
        .json({ error: "Only a Super Admin can delete another Super Admin." });
    }

    // 5. Detach tutor references & clean linked records to avoid FK constraint errors
    const headers = adminHeaders(secretKey, {
      "Content-Type": "application/json",
    });
    const encId = encodeURIComponent(userId);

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
        error: `Supabase Auth could not delete this user (HTTP ${delRes.status}): ${errText.slice(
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