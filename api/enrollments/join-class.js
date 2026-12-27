function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function generateInvoiceNumber() {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${ym}-${rand}`;
}

function adminHeaders(secretKey, extra = {}) {
  const base = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
  return { ...base, ...extra };
}

function formatBillingCycle(cycle = "") {
  if (cycle === "one_time") return "One-Time";
  if (cycle === "termly") return "Per Term";
  if (cycle === "free") return "Free";
  return "Monthly";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendApiKey = process.env.RESEND_API_KEY;

  if (!supabaseUrl || !secretKey) {
    return res
      .status(500)
      .json({ error: "Server Supabase environment variables are missing." });
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return res.status(401).json({ error: "Missing authorization token." });
  }

  try {
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : req.body || {};

    // 1. Verify student JWT
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey || secretKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) {
      return res.status(401).json({ error: "Invalid user session." });
    }
    const user = await userRes.json();

    const {
      classId,
      selectedSubjects = [],
      curriculumTrack = "",
      classLevel = "",
      examFocus = "",
    } = body;

    if (!classId) {
      return res.status(400).json({ error: "classId is required." });
    }

    // 2. Load target Program / General Class + student profile
    const [classRes, profRes] = await Promise.all([
      fetch(
        `${supabaseUrl}/rest/v1/group_classes?id=eq.${encodeURIComponent(classId)}&limit=1`,
        { headers: adminHeaders(secretKey) }
      ),
      fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&limit=1`,
        { headers: adminHeaders(secretKey) }
      ),
    ]);

    const classRows = await classRes.json();
    const groupClass = classRows?.[0];
    if (!groupClass || !groupClass.is_active) {
      return res.status(404).json({
        error: "This program or class is no longer open for registration.",
      });
    }

    const profRows = await profRes.json();
    const profile = profRows?.[0] || {};

    const studentName =
      profile.full_name || user.email?.split("@")[0] || "Scholar";
    const studentEmail = profile.email || user.email || null;

    const finalTrack = curriculumTrack || profile.curriculum_track || null;
    const finalLevel = classLevel || profile.class_level || null;
    const finalExam = examFocus || profile.exam_focus || null;

    // Sync class level onto profile if newly supplied
    if (classLevel && !profile.class_level) {
      await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`,
        {
          method: "PATCH",
          headers: adminHeaders(secretKey, {
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            curriculum_track: finalTrack,
            class_level: finalLevel,
            exam_focus: finalExam,
          }),
        }
      );
    }

    // 3. Validate subjects according to class subject_mode & allowed_subjects
    let finalSubjects = [];
    if (groupClass.subject_mode === "student_choice") {
      const requiredList = Array.isArray(groupClass.required_subjects)
        ? groupClass.required_subjects
            .map((s) => String(s).trim())
            .filter(Boolean)
        : [];
      const allowedList = Array.isArray(groupClass.allowed_subjects)
        ? groupClass.allowed_subjects
            .map((s) => String(s).trim())
            .filter(Boolean)
        : [];
      const incomingList = Array.isArray(selectedSubjects)
        ? selectedSubjects.map((s) => String(s).trim()).filter(Boolean)
        : [];

      let permittedNames = [];
      if (allowedList.length > 0) {
        permittedNames = Array.from(new Set([...requiredList, ...allowedList]));
      } else {
        const activeSubjRes = await fetch(
          `${supabaseUrl}/rest/v1/subjects?is_active=eq.true&select=name`,
          { headers: adminHeaders(secretKey) }
        );
        const activeSubjRows = activeSubjRes.ok
          ? await activeSubjRes.json()
          : [];
        const bankNames = Array.isArray(activeSubjRows)
          ? activeSubjRows
              .map((s) => String(s.name || "").trim())
              .filter(Boolean)
          : [];
        permittedNames = Array.from(new Set([...requiredList, ...bankNames]));
      }

      const permittedByLower = new Map();
      permittedNames.forEach((name) => {
        permittedByLower.set(name.toLowerCase(), name);
      });

      const canonicalIncoming = [];
      for (const rawName of incomingList) {
        const canonical = permittedByLower.get(rawName.toLowerCase());
        if (!canonical) {
          return res.status(400).json({
            error: `"${rawName}" is not an approved subject for ${groupClass.title}.`,
          });
        }
        canonicalIncoming.push(canonical);
      }

      const mergedSet = new Set([...requiredList, ...canonicalIncoming]);
      finalSubjects = Array.from(mergedSet);

      const maxAllowed = Number(groupClass.max_subjects) || 4;
      if (finalSubjects.length === 0) {
        return res.status(400).json({
          error: "Please select at least one subject for this program.",
        });
      }
      if (finalSubjects.length > maxAllowed) {
        return res.status(400).json({
          error: `You can select up to ${maxAllowed} subjects for ${groupClass.title}.`,
        });
      }
    } else {
      finalSubjects = Array.isArray(groupClass.fixed_subjects)
        ? groupClass.fixed_subjects.filter(Boolean)
        : [];
    }

    // 4. Check existing enrollment for this student + class
    const existingRes = await fetch(
      `${supabaseUrl}/rest/v1/group_enrollments?class_id=eq.${encodeURIComponent(classId)}&student_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      { headers: adminHeaders(secretKey) }
    );
    const existingRows = await existingRes.json();
    const existingEnrollment = existingRows?.[0] || null;

    if (existingEnrollment && existingEnrollment.status === "active") {
      return res.status(400).json({
        error: `You are already enrolled in ${groupClass.title}.`,
      });
    }

    // 5. Enforce max_students capacity (counting active enrollments only)
    if (groupClass.max_students) {
      const activeCountRes = await fetch(
        `${supabaseUrl}/rest/v1/group_enrollments?class_id=eq.${encodeURIComponent(classId)}&status=eq.active&select=id`,
        {
          headers: adminHeaders(secretKey, {
            Prefer: "count=exact",
          }),
        }
      );
      const activeRows = await activeCountRes.json();
      const activeCount = Array.isArray(activeRows) ? activeRows.length : 0;
      if (activeCount >= Number(groupClass.max_students)) {
        return res.status(400).json({
          error: `${groupClass.title} has reached its maximum class size.`,
        });
      }
    }

    const nowIso = new Date().toISOString();
    const isFree =
      groupClass.billing_cycle === "free" || Number(groupClass.price_ngn) <= 0;

    // 6. Upsert enrollment record
    const enrollmentPayload = {
      class_id: groupClass.id,
      student_id: user.id,
      student_name: studentName,
      student_email: studentEmail,
      curriculum_track: finalTrack,
      class_level: finalLevel,
      exam_focus: finalExam,
      selected_subjects: finalSubjects,
      status: isFree ? "active" : "pending_payment",
      updated_at: nowIso,
    };

    let enrollment = null;
    if (existingEnrollment) {
      const updRes = await fetch(
        `${supabaseUrl}/rest/v1/group_enrollments?id=eq.${encodeURIComponent(existingEnrollment.id)}`,
        {
          method: "PATCH",
          headers: adminHeaders(secretKey, {
            "Content-Type": "application/json",
            Prefer: "return=representation",
          }),
          body: JSON.stringify(enrollmentPayload),
        }
      );
      if (!updRes.ok) {
        const txt = await updRes.text();
        return res
          .status(500)
          .json({ error: `Could not update enrollment: ${txt}` });
      }
      const rows = await updRes.json();
      enrollment = rows?.[0];
    } else {
      const insRes = await fetch(`${supabaseUrl}/rest/v1/group_enrollments`, {
        method: "POST",
        headers: adminHeaders(secretKey, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify(enrollmentPayload),
      });
      if (!insRes.ok) {
        const txt = await insRes.text();
        return res
          .status(500)
          .json({ error: `Could not create enrollment: ${txt}` });
      }
      const rows = await insRes.json();
      enrollment = rows?.[0];
    }

    // 7A. FREE CLASS PATH — Immediately active + confirmation email
    if (isFree) {
      let emailSent = false;
      if (resendApiKey && studentEmail) {
        try {
          const slotsHtml = (groupClass.schedule_slots || [])
            .map((s) => {
              const when =
                s.frequency_type === "monthly" || s.appointment_date
                  ? escapeHtml(s.appointment_date)
                  : `Every ${escapeHtml(s.day_of_week)}`;
              return `<li><strong>${when}</strong>: ${format12Hour(s.start_time)} – ${format12Hour(s.end_time)}</li>`;
            })
            .join("");

          const origin =
            req.headers.origin ||
            (req.headers.host
              ? `https://${req.headers.host}`
              : "https://www.efficientscholars.com");

          const mailRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "Efficient Tutors <noreply@efficientscholars.com>",
              to: [studentEmail],
              subject: `Enrolled: ${groupClass.title} — Efficient Tutors`,
              html: `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
                  <div style="background:#0f172a;color:#f8fafc;padding:24px 28px;">
                    <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#d4af37;font-weight:700;">Efficient Tutors • Enrollment Confirmed</p>
                    <h1 style="margin:8px 0 0;font-size:22px;">${escapeHtml(groupClass.title)}</h1>
                  </div>
                  <div style="padding:24px 28px;color:#1e293b;font-size:14px;line-height:1.6;">
                    <p>Hello <strong>${escapeHtml(studentName)}</strong>,</p>
                    <p>You are now enrolled in <strong>${escapeHtml(groupClass.title)}</strong> (Free Class). Your portal is active and ready.</p>
                    ${
                      finalSubjects.length > 0
                        ? `<p><strong>Subjects:</strong> ${escapeHtml(finalSubjects.join(", "))}</p>`
                        : ""
                    }
                    ${
                      slotsHtml
                        ? `<p><strong>Class Schedule:</strong></p><ul style="padding-left:20px;margin:8px 0 16px;">${slotsHtml}</ul>`
                        : ""
                    }
                    <div style="text-align:center;margin:24px 0 8px;">
                      <a href="${origin}/dashboard" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:10px;">
                        Open Your Dashboard
                      </a>
                    </div>
                  </div>
                </div>
              `,
            }),
          });
          emailSent = mailRes.ok;
        } catch {
          emailSent = false;
        }
      }

      return res.status(200).json({
        ok: true,
        mode: "enrolled_free",
        enrollment,
        emailSent,
      });
    }

    // 7B. PAID CLASS / PROGRAM PATH — Instant Invoice Ready for Immediate Checkout
    const normalizedSlots = (groupClass.schedule_slots || []).map((s) => ({
      frequency_type:
        s.frequency_type || (s.appointment_date ? "monthly" : "weekly"),
      day_of_week: s.day_of_week || null,
      appointment_date: s.appointment_date || null,
      start_time: s.start_time || "",
      end_time: s.end_time || "",
    }));

    const invoiceItems = [
      {
        class_id: groupClass.id,
        subject_name: groupClass.title,
        class_type: groupClass.class_type,
        billing_cycle: groupClass.billing_cycle,
        billing_cycle_label: formatBillingCycle(groupClass.billing_cycle),
        selected_subjects: finalSubjects,
        contacts_count: normalizedSlots.length || 1,
        frequency_type: "weekly",
        monthly_hours: 0,
        subtotal_ngn: Number(groupClass.price_ngn),
        appointments: normalizedSlots,
      },
    ];

    // Cancel any older unpaid invoice linked specifically to this enrollment
    await fetch(
      `${supabaseUrl}/rest/v1/invoices?group_enrollment_id=eq.${encodeURIComponent(enrollment.id)}&status=eq.unpaid`,
      {
        method: "PATCH",
        headers: adminHeaders(secretKey, {
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ status: "cancelled", updated_at: nowIso }),
      }
    );

    const invoiceNumber = generateInvoiceNumber();
    const typeLabel =
      groupClass.class_type === "general_class" ? "General Class" : "Program";

    const invInsertRes = await fetch(`${supabaseUrl}/rest/v1/invoices`, {
      method: "POST",
      headers: adminHeaders(secretKey, {
        "Content-Type": "application/json",
        Prefer: "return=representation",
      }),
      body: JSON.stringify({
        invoice_number: invoiceNumber,
        student_id: user.id,
        student_name: studentName,
        student_email: studentEmail,
        enrollment_type: groupClass.class_type,
        group_enrollment_id: enrollment.id,
        class_title: groupClass.title,
        items: invoiceItems,
        total_hours: 0,
        hourly_rate_ngn: 0,
        weeks_per_month: 4,
        amount_ngn: Number(groupClass.price_ngn),
        status: "unpaid",
        admin_note: `Instant enrollment invoice for ${groupClass.title} (${typeLabel} • ${formatBillingCycle(groupClass.billing_cycle)}).`,
      }),
    });

    if (!invInsertRes.ok) {
      const txt = await invInsertRes.text();
      return res
        .status(500)
        .json({ error: `Could not create invoice: ${txt}` });
    }

    const createdInvRows = await invInsertRes.json();
    const invoice = createdInvRows?.[0];

    // Link invoice back onto the enrollment
    await fetch(
      `${supabaseUrl}/rest/v1/group_enrollments?id=eq.${encodeURIComponent(enrollment.id)}`,
      {
        method: "PATCH",
        headers: adminHeaders(secretKey, {
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          invoice_id: invoice.id,
          updated_at: nowIso,
        }),
      }
    );

    return res.status(200).json({
      ok: true,
      mode: "payment_required",
      enrollment: { ...enrollment, invoice_id: invoice.id },
      invoice,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected error." });
  }
}