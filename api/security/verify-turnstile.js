const RATE_BUCKET = new Map();

export function getClientIp(req) {
  const fwd = req?.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req?.headers?.["x-real-ip"] || req?.socket?.remoteAddress || "unknown";
}

export function checkRateLimit(key, { max = 15, windowMs = 5 * 60 * 1000 } = {}) {
  const now = Date.now();
  const entry = RATE_BUCKET.get(key);

  if (!entry || now > entry.resetAt) {
    RATE_BUCKET.set(key, { count: 1, resetAt: now + windowMs });
    // Prevent unbounded growth on warm serverless instances
    if (RATE_BUCKET.size > 1000) {
      for (const [k, v] of RATE_BUCKET.entries()) {
        if (now > v.resetAt) RATE_BUCKET.delete(k);
      }
    }
    return { allowed: true, remaining: max - 1, retryAfterSec: 0 };
  }

  if (entry.count >= max) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  entry.count += 1;
  return { allowed: true, remaining: max - entry.count, retryAfterSec: 0 };
}

export async function verifyTurnstileToken(token, remoteIp = "") {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    return {
      ok: false,
      misconfigured: true,
      error: "TURNSTILE_SECRET_KEY is not configured on the server.",
    };
  }

  if (!token || typeof token !== "string") {
    return {
      ok: false,
      error: "Security verification token is missing. Please complete the check.",
    };
  }

  const formData = new URLSearchParams();
  formData.append("secret", secret);
  formData.append("response", token);
  if (remoteIp && remoteIp !== "unknown") {
    formData.append("remoteip", remoteIp);
  }

  const cfRes = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    }
  );

  const data = await cfRes.json().catch(() => ({}));

  if (!cfRes.ok || !data.success) {
    return {
      ok: false,
      codes: data["error-codes"] || [],
      error: "Security check expired or failed. Please try again.",
    };
  }

  return { ok: true, hostname: data.hostname || "" };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`turnstile:${ip}`, {
    max: 20,
    windowMs: 5 * 60 * 1000,
  });

  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return res.status(429).json({
      ok: false,
      error: `Too many requests. Please wait ${limit.retryAfterSec}s and try again.`,
    });
  }

  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

    const result = await verifyTurnstileToken(body.token, ip);
    if (!result.ok) {
      return res.status(result.misconfigured ? 500 : 400).json(result);
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res
      .status(500)
      .json({ ok: false, error: err.message || "Verification error." });
  }
}