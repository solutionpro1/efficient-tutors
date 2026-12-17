function cleanPlainText(text) {
  return String(text || "")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1/$2")
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\$/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^\s*\*\s+/gm, "• ")
    .replace(/\*/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/`/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function callGemini(apiKey, payload) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return { res, data };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured." });
  }

  try {
    const { message, history } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "A message is required." });
    }

    const systemInstruction = `You are the Efficient Tutors Study Assistant for Nigerian and international students (ages 8-29) preparing for school exams, WAEC, and UTME (JAMB).
Platform facts (share ONLY when asked about the portal or contact):
- Brand: Efficient Tutors (Your Pathway to Academic Excellence)
- Core subjects: Mathematics, English Language, Sciences (Physics, Chemistry, Biology), Social Sciences
- Features: Built-in in-browser Live Classes (Dashboard -> Live Classes), Courses & PDF Downloads (Dashboard -> Courses), Timed CBT Mock Quizzes (Dashboard -> CBT Quizzes), In-App Tutor Chat, and In-Person Tutorials
- Contact: efficientscholars@gmail.com | Call/WhatsApp 0916 449 2160

Strict response rules:
1. Keep every reply short and direct (under 45 words).
2. For math or science questions, put the final answer on line 1, followed by 2 or 3 brief lines showing the steps.
3. Do NOT greet the user by name, do NOT add cheerleading, and do NOT mention portal links unless the user asks how to use the website.
4. Output plain text only: zero asterisks (*), zero dollar signs ($), zero hashtags (#), zero backticks, and zero LaTeX. Use clean symbols like /, ×, ÷, ², √.`;

    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
    const firstUserIdx = recentHistory.findIndex((m) => m.role === "user");
    const validTurns =
      firstUserIdx === -1
        ? []
        : recentHistory.slice(firstUserIdx).map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: String(m.text || "") }],
          }));

    const payload = {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      generationConfig: {
        maxOutputTokens: 180,
        temperature: 0.3,
      },
      contents: [
        ...validTurns,
        {
          role: "user",
          parts: [{ text: message }],
        },
      ],
    };

    let { res: response, data } = await callGemini(apiKey, payload);

    if (response.status === 429 || response.status === 503) {
      await new Promise((r) => setTimeout(r, 1200));
      ({ res: response, data } = await callGemini(apiKey, payload));
    }

    if (!response.ok) {
      return res.status(502).json({
        error: data?.error?.message || "Failed to get a response from Gemini.",
      });
    }

    const rawReply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "I couldn't generate an answer right now. Please try asking again.";

    return res.status(200).json({ reply: cleanPlainText(rawReply) });
  } catch {
    return res.status(500).json({ error: "Server error processing your request." });
  }
}