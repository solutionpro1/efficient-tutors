import {
  checkRateLimit,
  getClientIp,
  verifyTurnstileToken,
} from "./security/verify-turnstile.js";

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
  const secretKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !secretKey) {
    return res
      .status(500)
      .json({ error: "Server Supabase environment variables are missing." });
  }

  // 1. Per-IP rate limit (5 contact submissions per 10 minutes)
  const ip = getClientIp(req);
  const limit = checkRateLimit(`contact:${ip}`, {
    max: 5,
    windowMs: 10 * 60 * 1000,
  });

  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return res.status(429).json({
      error: `Too many messages sent recently. Please wait ${limit.retryAfterSec}s or reach us directly on WhatsApp.`,
    });
  }

  try {
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : req.body || {};

    // 2. Silent honeypot trap for automated spam bots
    if (String(body.website || "").trim().length > 0) {
      return res.status(200).json({ ok: true });
    }

    // 3. Verify Cloudflare Turnstile token when server secret is configured
    if (process.env.TURNSTILE_SECRET_KEY) {
      const check = await verifyTurnstileToken(body.turnstileToken, ip);
      if (!check.ok) {
        return res.status(400).json({
          error:
            check.error ||
            "Security verification failed. Please complete the check and try again.",
        });
      }
    }

    // 4. Validate and sanitize payload
    const fullName = String(body.fullName || "").trim().slice(0, 120);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 160);
    const phone = String(body.phone || "").trim().slice(0, 40) || null;
    const ageGroup = String(body.ageGroup || "").trim().slice(0, 120);
    const learningFormat = String(body.format || "").trim().slice(0, 120);
    const subject = String(body.subject || "").trim().slice(0, 140);
    const message = String(body.message || "").trim().slice(0, 2500);

    if (fullName.length < 2) {
      return res.status(400).json({ error: "Please enter your full name." });
    }
    if (!isValidEmail(email)) {
      return res
        .status(400)
        .json({ error: "Please enter a valid email address." });
    }
    if (message.length < 5) {
      return res.status(400).json({
        error: "Please enter a short message explaining how we can help.",
      });
    }

    // 5. Insert inquiry into Supabase
    const insertRes = await fetch(`${supabaseUrl}/rest/v1/inquiries`, {
      method: "POST",
      headers: adminHeaders(secretKey, {
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify({
        full_name: fullName,
        email,
        phone,
        age_group: ageGroup || null,
        learning_format: learningFormat || null,
        subject: subject || null,
        message,
        status: "new",
      }),
    });

    if (!insertRes.ok) {
      const errText = await insertRes.text();
      return res.status(500).json({
        error: `Could not save inquiry right now. (${errText.slice(0, 140)})`,
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || "Unexpected server error." });
  }
}