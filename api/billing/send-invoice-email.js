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

    // 1. Verify caller is an admin / super_admin
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey || secretKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) {
      return res.status(401).json({ error: "Invalid user session." });
    }
    const caller = await userRes.json();

    const profRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${caller.id}&select=role&limit=1`,
      { headers: adminHeaders(secretKey) }
    );
    const profiles = await profRes.json();
    if (!["admin", "super_admin"].includes(profiles?.[0]?.role)) {
      return res.status(403).json({ error: "Admin permission required." });
    }

    // 2. Load invoice
    const { invoiceId } = body;
    if (!invoiceId) {
      return res.status(400).json({ error: "invoiceId is required." });
    }

    const invRes = await fetch(
      `${supabaseUrl}/rest/v1/invoices?id=eq.${encodeURIComponent(invoiceId)}&limit=1`,
      { headers: adminHeaders(secretKey) }
    );
    const invRows = await invRes.json();
    const invoice = invRows?.[0];
    if (!invoice) {
      return res.status(404).json({ error: "Invoice not found." });
    }

    if (!resendApiKey || !invoice.student_email) {
      return res.status(200).json({
        ok: true,
        emailSent: false,
        reason: !resendApiKey
          ? "RESEND_API_KEY not configured in Vercel."
          : "Student email missing on invoice.",
      });
    }

    // 3. Build branded Invoice HTML
    const itemsHtml = (invoice.items || [])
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

        return `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;">
              ${escapeHtml(item.subject_name)}
              <div style="font-size:12px;font-weight:400;color:#475569;margin-top:4px;">${slots}</div>
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;white-space:nowrap;">
              ${item.contacts_count} / ${item.frequency_type === "weekly" ? "week" : "month"}<br/>
              <span style="font-size:12px;color:#64748b;">(${item.monthly_hours} hrs/mo)</span>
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

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <div style="background:#0f172a;color:#f8fafc;padding:24px 28px;">
          <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#d4af37;font-weight:700;">Efficient Tutors • Schedule Approved</p>
          <h1 style="margin:8px 0 0;font-size:22px;">Invoice ${escapeHtml(invoice.invoice_number)}</h1>
        </div>
        <div style="padding:24px 28px;color:#1e293b;font-size:14px;line-height:1.6;">
          <p>Hello <strong>${escapeHtml(invoice.student_name || "Scholar")}</strong>,</p>
          <p>Your personalized tutoring schedule has been approved! Complete your invoice payment below to activate your 1-hour contact appointments and unlock full portal access.</p>

          <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:13px;">
            <thead>
              <tr style="background:#f8fafc;">
                <th style="text-align:left;padding:10px 12px;border-bottom:2px solid #cbd5e1;color:#0f172a;">Subject &amp; 1-Hour Slots</th>
                <th style="text-align:right;padding:10px 12px;border-bottom:2px solid #cbd5e1;color:#0f172a;">Contacts</th>
              </tr>
            </thead>
            <tbody>${itemsHtml}</tbody>
          </table>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:18px 0;">
            <p style="margin:0 0 6px;font-size:13px;color:#475569;">
              Total Monthly Hours: <strong>${invoice.total_hours} hrs</strong> (${formatNaira(invoice.hourly_rate_ngn)}/hr)
            </p>
            ${
              invoice.due_date
                ? `<p style="margin:0 0 6px;font-size:13px;color:#475569;">Due Date: <strong>${escapeHtml(invoice.due_date)}</strong></p>`
                : ""
            }
            <p style="margin:8px 0 0;font-size:20px;font-weight:700;color:#0f172a;">
              Total Due: ${formatNaira(invoice.amount_ngn)}
            </p>
          </div>

          ${
            invoice.admin_note
              ? `<p style="font-size:13px;color:#475569;"><strong>Note from Efficient Tutors:</strong> ${escapeHtml(invoice.admin_note)}</p>`
              : ""
          }

          <div style="text-align:center;margin:26px 0 10px;">
            <a href="${origin}/dashboard/invoices" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:10px;">
              View Invoice &amp; Pay Now
            </a>
          </div>
        </div>
      </div>
    `;

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Efficient Tutors <noreply@efficientscholars.com>",
        to: [invoice.student_email],
        subject: `Schedule Approved — Invoice ${invoice.invoice_number} (${formatNaira(invoice.amount_ngn)})`,
        html,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      return res
        .status(200)
        .json({ ok: true, emailSent: false, reason: errText });
    }

    return res.status(200).json({ ok: true, emailSent: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected error." });
  }
}