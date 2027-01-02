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
  const paystackSecret = (process.env.PAYSTACK_SECRET_KEY || "").trim();
  const paystackSubaccount = (process.env.PAYSTACK_SUBACCOUNT_CODE || "").trim();
  const rawBearer = (process.env.PAYSTACK_FEE_BEARER || "subaccount")
    .trim()
    .toLowerCase();
  const paystackBearer = rawBearer === "account" ? "account" : "subaccount";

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

    const { invoiceId } = body;
    if (!invoiceId) {
      return res.status(400).json({ error: "invoiceId is required." });
    }

    // 2. Fetch invoice and verify ownership
    const invRes = await fetch(
      `${supabaseUrl}/rest/v1/invoices?id=eq.${encodeURIComponent(
        invoiceId
      )}&limit=1`,
      { headers: adminHeaders(secretKey) }
    );
    const invRows = await invRes.json();
    const invoice = invRows?.[0];

    if (!invoice) {
      return res.status(404).json({ error: "Invoice not found." });
    }
    if (invoice.student_id !== user.id) {
      return res
        .status(403)
        .json({ error: "You cannot pay another student's invoice." });
    }
    if (invoice.status === "paid") {
      return res
        .status(400)
        .json({ error: "This invoice has already been paid." });
    }

    const shortId = invoice.id.replace(/-/g, "").slice(0, 6).toUpperCase();
    const isTestBypass = !paystackSecret;
    const reference = `${isTestBypass ? "TEST-ET" : "ET"}-${Date.now()}-${shortId}`;

    // 3. Attach reference to invoice
    const patchRes = await fetch(
      `${supabaseUrl}/rest/v1/invoices?id=eq.${encodeURIComponent(invoice.id)}`,
      {
        method: "PATCH",
        headers: adminHeaders(secretKey, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          paystack_reference: reference,
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!patchRes.ok) {
      const txt = await patchRes.text();
      return res
        .status(500)
        .json({ error: `Could not attach reference: ${txt}` });
    }

    // 4. Test Bypass Mode while waiting for live Paystack key
    if (isTestBypass) {
      return res.status(200).json({
        mode: "test_bypass",
        reference,
        amount_ngn: invoice.amount_ngn,
        invoice_number: invoice.invoice_number,
      });
    }

    // 5. Live Paystack Initialization (with optional Subaccount split)
    const origin =
      req.headers.origin ||
      (req.headers.host
        ? `https://${req.headers.host}`
        : "https://www.efficientscholars.com");

    const initPayload = {
      email: invoice.student_email || user.email,
      amount: Math.round(Number(invoice.amount_ngn) * 100), // kobo
      currency: "NGN",
      reference,
      callback_url: `${origin}/dashboard/invoices?reference=${encodeURIComponent(
        reference
      )}`,
      metadata: {
        platform: "efficient_tutors",
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        student_id: invoice.student_id,
      },
      ...(paystackSubaccount
        ? {
            subaccount: paystackSubaccount,
            bearer: paystackBearer,
          }
        : {}),
    };

    const psRes = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(initPayload),
    });

    const psData = await psRes.json();
    if (!psRes.ok || !psData.status || !psData.data?.authorization_url) {
      return res.status(502).json({
        error: psData.message || "Paystack failed to initialize payment.",
      });
    }

    return res.status(200).json({
      mode: "paystack",
      authorization_url: psData.data.authorization_url,
      reference,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected error." });
  }
}