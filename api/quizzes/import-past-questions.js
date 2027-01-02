function adminHeaders(secretKey, extra = {}) {
  const base = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
  return { ...base, ...extra };
}

function decodeAndFormatHtml(raw = "") {
  if (!raw) return "";
  return String(raw)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, "__$1__")
    .replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi, "$^{$1}$")
    .replace(/<sub[^>]*>([\s\S]*?)<\/sub>/gi, "$_{$1}$")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const ANSWER_MAP = { a: 0, b: 1, c: 2, d: 3, e: 4 };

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
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();

  const alocApiKey = (process.env.ALOC_API_KEY || "").trim();

  if (!supabaseUrl || !secretKey) {
    return res.status(500).json({ error: "Supabase env vars missing." });
  }

  if (!alocApiKey) {
    return res.status(503).json({
      error:
        "Past Questions API is not configured yet. Add ALOC_API_KEY in Vercel Environment Variables.",
    });
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return res.status(401).json({ error: "Missing authorization token." });
  }

  try {
    // 1. Verify caller is Tutor, Admin, or Super Admin
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: anonKey || secretKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) {
      return res.status(401).json({ error: "Invalid or expired session." });
    }
    const caller = await userRes.json();

    const profRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(
        caller.id
      )}&select=role&limit=1`,
      { headers: adminHeaders(secretKey) }
    );
    const profs = profRes.ok ? await profRes.json() : [];
    const role = String(profs?.[0]?.role || "").toLowerCase();

    if (!["tutor", "admin", "super_admin"].includes(role)) {
      return res
        .status(403)
        .json({ error: "Only tutors and admins can import past questions." });
    }

    // 2. Parse request parameters
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : req.body || {};

    const subject = String(body.subject || "").trim().toLowerCase();
    const examType = String(body.examType || "utme").trim().toLowerCase();
    const year = String(body.year || "").trim();
    const count = Math.min(40, Math.max(1, Number(body.count) || 10));

    if (!subject) {
      return res.status(400).json({ error: "Subject is required." });
    }

    const params = new URLSearchParams({ subject });
    if (examType && examType !== "all") params.set("type", examType);
    if (year && /^\d{4}$/.test(year)) params.set("year", year);

    const alocUrl = `https://questions.aloc.com.ng/api/v2/m?${params.toString()}`;
    const alocRes = await fetch(alocUrl, {
      headers: {
        Accept: "application/json",
        AccessToken: alocApiKey,
      },
    });

    const alocJson = await alocRes.json().catch(() => ({}));
    if (!alocRes.ok) {
      return res.status(502).json({
        error:
          alocJson?.error ||
          alocJson?.message ||
          `Past questions API returned HTTP ${alocRes.status}.`,
      });
    }

    const rawList = Array.isArray(alocJson?.data)
      ? alocJson.data
      : alocJson?.data
      ? [alocJson.data]
      : [];

    const normalized = rawList
      .slice(0, count)
      .map((item) => {
        const optObj = item?.option || {};
        const optA = decodeAndFormatHtml(optObj.a);
        const optB = decodeAndFormatHtml(optObj.b);
        const optC = decodeAndFormatHtml(optObj.c);
        const optD = decodeAndFormatHtml(optObj.d);
        const optE = decodeAndFormatHtml(optObj.e);

        const ansLetter = String(item?.answer || "a")
          .trim()
          .toLowerCase();
        let correctIdx = ANSWER_MAP[ansLetter] ?? 0;
        if (correctIdx === 4 && !optE) correctIdx = 0;

        const qText = decodeAndFormatHtml(item?.question);
        if (!qText || !optA || !optB || !optC || !optD) return null;

        const yearTag = item?.examyear
          ? ` (${String(item.examtype || examType).toUpperCase()} ${item.examyear})`
          : "";

        const rawSolution = decodeAndFormatHtml(item?.solution);
        const explanation = rawSolution
          ? `${rawSolution}${yearTag}`
          : yearTag
          ? `Official Past Question${yearTag}.`
          : "";

        return {
          question_text: qText,
          section_passage: decodeAndFormatHtml(item?.section),
          image_url:
            item?.image && /^https?:\/\//i.test(item.image)
              ? item.image.trim()
              : "",
          options: [optA, optB, optC, optD, optE],
          correct_index: correctIdx,
          explanation,
        };
      })
      .filter(Boolean);

    if (normalized.length === 0) {
      return res.status(404).json({
        error:
          "No matching past questions were returned for that exam/subject/year combination. Try leaving Year blank.",
      });
    }

    return res.status(200).json({ ok: true, questions: normalized });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || "Unexpected error importing questions." });
  }
}