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

const EXAM_TYPE_MAP = {
  utme: "jamb",
  jamb: "jamb",
  wassce: "waec",
  waec: "waec",
  neco: "neco",
  "post-utme": "post_utme",
  post_utme: "post_utme",
  state: "state",
};

const ANSWER_MAP = { a: 0, b: 1, c: 2, d: 3, e: 4 };

function extractOptions(item) {
  const raw = item?.options ?? item?.option;

  if (Array.isArray(raw)) {
    const texts = raw.map((entry) => {
      if (typeof entry === "string") return decodeAndFormatHtml(entry);
      return decodeAndFormatHtml(
        entry?.text ?? entry?.value ?? entry?.content ?? entry?.label ?? ""
      );
    });
    return [
      texts[0] || "",
      texts[1] || "",
      texts[2] || "",
      texts[3] || "",
      texts[4] || "",
    ];
  }

  if (raw && typeof raw === "object") {
    return [
      decodeAndFormatHtml(raw.a ?? raw.A ?? ""),
      decodeAndFormatHtml(raw.b ?? raw.B ?? ""),
      decodeAndFormatHtml(raw.c ?? raw.C ?? ""),
      decodeAndFormatHtml(raw.d ?? raw.D ?? ""),
      decodeAndFormatHtml(raw.e ?? raw.E ?? ""),
    ];
  }

  // Fallback for flat option_a..option_e fields
  return [
    decodeAndFormatHtml(item?.option_a ?? item?.optionA ?? ""),
    decodeAndFormatHtml(item?.option_b ?? item?.optionB ?? ""),
    decodeAndFormatHtml(item?.option_c ?? item?.optionC ?? ""),
    decodeAndFormatHtml(item?.option_d ?? item?.optionD ?? ""),
    decodeAndFormatHtml(item?.option_e ?? item?.optionE ?? ""),
  ];
}

function resolveCorrectIndex(item, opts) {
  const rawAns =
    item?.correctAnswer ??
    item?.correct_answer ??
    item?.answer ??
    item?.correctOption ??
    item?.correct_option ??
    "a";

  if (typeof rawAns === "number" && rawAns >= 0 && rawAns <= 4) {
    return rawAns === 4 && !opts[4] ? 0 : rawAns;
  }

  const clean = String(rawAns).trim().toLowerCase();
  if (clean in ANSWER_MAP) {
    const idx = ANSWER_MAP[clean];
    return idx === 4 && !opts[4] ? 0 : idx;
  }

  const matched = opts.findIndex(
    (o) => o && o.toLowerCase() === decodeAndFormatHtml(rawAns).toLowerCase()
  );
  return matched >= 0 ? matched : 0;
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
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();

  const alocApiKey = (process.env.ALOC_API_KEY || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^Bearer\s+/i, "")
    .trim();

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
    const rawExamType = String(body.examType || "jamb").trim().toLowerCase();
    const examType = EXAM_TYPE_MAP[rawExamType] || rawExamType;
    const year = String(body.year || "").trim();
    const targetCount = Math.min(40, Math.max(1, Number(body.count) || 10));

    if (!subject) {
      return res.status(400).json({ error: "Subject is required." });
    }

    // 3. Fetch from ALOC Station v1 (max 15 per page, paginate with cursor if needed)
    const collected = [];
    let cursor = null;
    const maxPages = Math.ceil(targetCount / 15);

    for (let page = 0; page < maxPages && collected.length < targetCount; page++) {
      const remaining = targetCount - collected.length;
      const limit = Math.min(15, remaining);

      const params = new URLSearchParams({
        subject,
        limit: String(limit),
      });
      if (examType && examType !== "all") params.set("examType", examType);
      if (year && /^\d{4}$/.test(year)) params.set("year", year);
      if (cursor) params.set("cursor", cursor);

      const alocUrl = `https://dev.aloc.com.ng/api/v1/questions?${params.toString()}`;
      const alocRes = await fetch(alocUrl, {
        headers: {
          Accept: "application/json",
          "X-API-Key": alocApiKey,
        },
      });

      const alocJson = await alocRes.json().catch(() => ({}));
      if (!alocRes.ok) {
        const msg =
          alocJson?.error?.message ||
          (typeof alocJson?.error === "string" ? alocJson.error : "") ||
          alocJson?.message ||
          `ALOC Station returned HTTP ${alocRes.status}.`;
        return res.status(alocRes.status === 401 ? 401 : 502).json({
          error: msg,
        });
      }

      const pageItems = Array.isArray(alocJson?.data)
        ? alocJson.data
        : alocJson?.data
        ? [alocJson.data]
        : [];

      collected.push(...pageItems);

      const nextCursor = alocJson?.pagination?.nextCursor || null;
      const hasMore = Boolean(alocJson?.pagination?.hasMore && nextCursor);
      if (!hasMore || pageItems.length === 0) break;
      cursor = nextCursor;
    }

    const normalized = collected
      .slice(0, targetCount)
      .map((item) => {
        const opts = extractOptions(item);
        const qText = decodeAndFormatHtml(
          item?.text ?? item?.question ?? item?.prompt ?? ""
        );
        if (!qText || !opts[0] || !opts[1] || !opts[2] || !opts[3]) return null;

        const correctIdx = resolveCorrectIndex(item, opts);
        const itemExam = String(
          item?.examType ?? item?.exam_type ?? item?.examtype ?? examType
        ).toUpperCase();
        const itemYear = item?.year ?? item?.examyear ?? year;
        const yearTag = itemYear ? ` (${itemExam} ${itemYear})` : ` (${itemExam})`;

        const rawSolution = decodeAndFormatHtml(
          item?.explanation ?? item?.solution ?? ""
        );
        const explanation = rawSolution
          ? `${rawSolution}${yearTag}`
          : `Official Past Question${yearTag}.`;

        const imgCandidate =
          item?.imageUrl ?? item?.image_url ?? item?.image ?? "";

        return {
          question_text: qText,
          section_passage: decodeAndFormatHtml(
            item?.section ?? item?.passage ?? ""
          ),
          image_url:
            imgCandidate && /^https?:\/\//i.test(String(imgCandidate))
              ? String(imgCandidate).trim()
              : "",
          options: opts,
          correct_index: correctIdx,
          explanation,
        };
      })
      .filter(Boolean);

    if (normalized.length === 0) {
      return res.status(404).json({
        error:
          "No matching past questions were found for that exam/subject/year combination. Try leaving Year blank.",
      });
    }

    return res.status(200).json({ ok: true, questions: normalized });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || "Unexpected error importing questions." });
  }
}