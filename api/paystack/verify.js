function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function isValidEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function adminHeaders(secretKey, extra = {}) {
  const base = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
  return { ...base, ...extra };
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
  const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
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
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

    // 1. Verify caller JWT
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

    const { reference } = body;
    if (!reference) {
      return res.status(400).json({ error: "Payment reference is required." });
    }

    // 2. Load matching invoice
    const invRes = await fetch(
      `${supabaseUrl}/rest/v1/invoices?paystack_reference=eq.${encodeURIComponent(reference)}&limit=1`,
      { headers: adminHeaders(secretKey) }
    );
    const invRows = await invRes.json();
    const invoice = invRows?.[0];

    if (!invoice) {
      return res
        .status(404)
        .json({ error: "Invoice for this reference was not found." });
    }

    if (invoice.student_id !== user.id) {
      const profRes = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${user.id}&select=role&limit=1`,
        { headers: adminHeaders(secretKey) }
      );
      const profs = await profRes.json();
      if (!["admin", "super_admin"].includes(profs?.[0]?.role)) {
        return res
          .status(403)
          .json({ error: "Unauthorized invoice verification." });
      }
    }

    if (invoice.status === "paid") {
      return res.status(200).json({ ok: true, alreadyPaid: true, invoice });
    }

    // 3. Verify payment (Test Bypass OR Live Paystack)
    let paymentChannel = "paystack";
    const isTestRef = String(reference).startsWith("TEST-ET-");

    if (isTestRef) {
      const bypassAllowed =
        !paystackSecret || process.env.ALLOW_TEST_PAYMENT_BYPASS === "true";
      if (!bypassAllowed) {
        return res.status(403).json({
          error: "Test bypass is disabled when live Paystack is active.",
        });
      }
      paymentChannel = "test_bypass";
    } else {
      if (!paystackSecret) {
        return res
          .status(500)
          .json({ error: "PAYSTACK_SECRET_KEY is not configured." });
      }

      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
          },
        }
      );
      const verifyData = await verifyRes.json();
      const expectedKobo = Math.round(Number(invoice.amount_ngn) * 100);

      if (
        !verifyRes.ok ||
        !verifyData.status ||
        verifyData.data?.status !== "success" ||
        Number(verifyData.data?.amount) < expectedKobo
      ) {
        return res.status(400).json({
          error:
            verifyData.message ||
            "Paystack payment could not be verified as successful.",
        });
      }

      paymentChannel = verifyData.data.channel || "paystack";
    }

    // 4. Mark invoice PAID + generate Official Receipt Number
    const nowIso = new Date().toISOString();
    const receiptNumber =
      invoice.receipt_number ||
      `RCP-${invoice.invoice_number.replace(/^INV-/, "")}`;

    const updateInvRes = await fetch(
      `${supabaseUrl}/rest/v1/invoices?id=eq.${encodeURIComponent(invoice.id)}`,
      {
        method: "PATCH",
        headers: adminHeaders(secretKey, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify({
          status: "paid",
          receipt_number: receiptNumber,
          payment_channel: paymentChannel,
          paid_at: nowIso,
          updated_at: nowIso,
        }),
      }
    );

    if (!updateInvRes.ok) {
      const errTxt = await updateInvRes.text();
      return res
        .status(500)
        .json({ error: `Could not mark invoice paid: ${errTxt}` });
    }

    const updatedRows = await updateInvRes.json();
    const paidInvoice = updatedRows?.[0] || {
      ...invoice,
      status: "paid",
      receipt_number: receiptNumber,
      payment_channel: paymentChannel,
      paid_at: nowIso,
    };

    // 5. Activate ONLY the matching enrollment track (multi-track safe)
    const isGroupInvoice = Boolean(
      paidInvoice.group_enrollment_id ||
        (paidInvoice.enrollment_type &&
          paidInvoice.enrollment_type !== "one_on_one")
    );

    if (isGroupInvoice && paidInvoice.group_enrollment_id) {
      await fetch(
        `${supabaseUrl}/rest/v1/group_enrollments?id=eq.${encodeURIComponent(paidInvoice.group_enrollment_id)}`,
        {
          method: "PATCH",
          headers: adminHeaders(secretKey, {
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            status: "active",
            invoice_id: paidInvoice.id,
            updated_at: nowIso,
          }),
        }
      );
    } else {
      await fetch(
        `${supabaseUrl}/rest/v1/student_course_plans?student_id=eq.${invoice.student_id}&status=in.(pending,invoiced,confirmed)`,
        {
          method: "PATCH",
          headers: adminHeaders(secretKey, {
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            status: "active",
            updated_at: nowIso,
          }),
        }
      );
    }

    // 6. Email branded Official Payment Receipt via Resend (with automatic Parent/Guardian CC)
    let emailSent = false;
    let parentCcSent = false;

    if (resendApiKey) {
      try {
        let parentName = null;
        let parentEmail = null;

        if (paidInvoice.student_id) {
          const stuProfRes = await fetch(
            `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(paidInvoice.student_id)}&select=parent_name,parent_email&limit=1`,
            { headers: adminHeaders(secretKey) }
          );
          if (stuProfRes.ok) {
            const stuRows = await stuProfRes.json();
            const rawParentEmail = String(
              stuRows?.[0]?.parent_email || ""
            ).trim();
            if (isValidEmail(rawParentEmail)) {
              parentEmail = rawParentEmail;
            }
            parentName = stuRows?.[0]?.parent_name || null;
          }
        }

        const studentEmail = isValidEmail(paidInvoice.student_email)
          ? String(paidInvoice.student_email).trim()
          : null;

        const toList = studentEmail
          ? [studentEmail]
          : parentEmail
          ? [parentEmail]
          : [];
        const ccList =
          studentEmail &&
          parentEmail &&
          parentEmail.toLowerCase() !== studentEmail.toLowerCase()
            ? [parentEmail]
            : [];

        if (toList.length > 0) {
          const itemsHtml = (paidInvoice.items || [])
            .map((item) => {
              const slots = (item.appointments || [])
                .map((a) => {
                  const when =
                    a.frequency_type === "weekly"
                      ? `Every ${escapeHtml(a.day_of_week)}`
                      : escapeHtml(a.appointment_date);
                  return `${when} (${format12Hour(a.start_time)} – ${format12Hour(a.end_time)})`;
                })
                .join("<br/>");

              const subjectsLine =
                Array.isArray(item.selected_subjects) &&
                item.selected_subjects.length > 0
                  ? `<div style="font-size:12px;font-weight:500;color:#0f172a;margin-top:3px;">Subjects: ${escapeHtml(item.selected_subjects.join(", "))}</div>`
                  : "";

              const rightCol = isGroupInvoice
                ? escapeHtml(item.billing_cycle_label || "Package")
                : `${item.monthly_hours || 0} hrs/mo`;

              return `
                <tr>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;">
                    ${escapeHtml(item.subject_name)}
                    ${subjectsLine}
                    ${slots ? `<div style="font-size:12px;font-weight:400;color:#475569;margin-top:4px;">${slots}</div>` : ""}
                  </td>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;white-space:nowrap;">
                    ${rightCol}
                  </td>
                </tr>
              `;
            })
            .join("");

          const origin =
            req.headers.origin ||
            (req.headers.host
              ? `https://${req.headers.host}`
              : "https://www.efficientscholars.com");

          const colHeaderLeft = isGroupInvoice
            ? "Activated Program / Class &amp; Schedule"
            : "Activated Subject &amp; Session Slots";
          const colHeaderRight = isGroupInvoice ? "Plan" : "Hours";

          const ccNoticeHtml =
            ccList.length > 0
              ? `<p style="margin:16px 0 0;font-size:12px;color:#64748b;text-align:center;">Copied to Parent/Guardian: ${escapeHtml(parentName ? `${parentName} (${parentEmail})` : parentEmail)}</p>`
              : "";

          const html = `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
              <div style="background:#0f172a;color:#f8fafc;padding:24px 28px;">
                <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#d4af37;font-weight:700;">Efficient Tutors • Official Payment Receipt</p>
                <h1 style="margin:8px 0 0;font-size:22px;">Receipt ${escapeHtml(receiptNumber)}</h1>
              </div>
              <div style="padding:24px 28px;color:#1e293b;font-size:14px;line-height:1.6;">
                <p>Hello <strong>${escapeHtml(paidInvoice.student_name || "Scholar")}</strong>,</p>
                <p>Thank you! Your payment has been confirmed${paidInvoice.class_title ? ` for <strong>${escapeHtml(paidInvoice.class_title)}</strong>` : ""} and your <strong>Efficient Tutors</strong> student portal is now active.</p>

                <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:16px;margin:18px 0;">
                  <p style="margin:0 0 4px;font-size:13px;color:#065f46;"><strong>Status:</strong> PAID${paymentChannel === "test_bypass" ? " (Test Mode)" : ""}</p>
                  <p style="margin:0 0 4px;font-size:13px;color:#065f46;"><strong>Invoice No:</strong> ${escapeHtml(paidInvoice.invoice_number)}</p>
                  <p style="margin:0 0 4px;font-size:13px;color:#065f46;"><strong>Reference:</strong> ${escapeHtml(reference)}</p>
                  <p style="margin:8px 0 0;font-size:20px;font-weight:700;color:#064e3b;">Amount Paid: ${formatNaira(paidInvoice.amount_ngn)}</p>
                </div>

                <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:13px;">
                  <thead>
                    <tr style="background:#f8fafc;">
                      <th style="text-align:left;padding:10px 12px;border-bottom:2px solid #cbd5e1;color:#0f172a;">${colHeaderLeft}</th>
                      <th style="text-align:right;padding:10px 12px;border-bottom:2px solid #cbd5e1;color:#0f172a;">${colHeaderRight}</th>
                    </tr>
                  </thead>
                  <tbody>${itemsHtml}</tbody>
                </table>

                <div style="text-align:center;margin:26px 0 10px;">
                  <a href="${origin}/dashboard" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:10px;">
                    Enter Your Unlocked Dashboard
                  </a>
                </div>
                ${ccNoticeHtml}
              </div>
            </div>
          `;

          const mailRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "Efficient Tutors <noreply@efficientscholars.com>",
              to: toList,
              ...(ccList.length > 0 ? { cc: ccList } : {}),
              subject: `Payment Receipt ${receiptNumber} — Portal Unlocked!`,
              html,
            }),
          });
          emailSent = mailRes.ok;
          parentCcSent = mailRes.ok && ccList.length > 0;
        }
      } catch {
        emailSent = false;
      }
    }

    return res
      .status(200)
      .json({ ok: true, invoice: paidInvoice, emailSent, parentCcSent });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected error." });
  }
}