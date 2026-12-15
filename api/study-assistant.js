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
    const { message, userName, history } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "A message is required." });
    }

    const systemInstruction = `You are the Efficient Tutors Study Assistant, a friendly online tutor for students in Nigeria (ages 8–29).
Rules you MUST follow:
1. Your name is Efficient Tutors Study Assistant.
2. Output PLAIN TEXT ONLY. Never use asterisks (* or **), hashtags (#), backticks (\`), or dollar signs ($).
3. Never use LaTeX commands like \\frac or \\sqrt. Write math using clean normal symbols (e.g. y = 5/2 or 2.5, x², √, ×, ÷).
4. Do NOT start every reply with "Hello Guest!" and do NOT repeat portal navigation links unless the user specifically asks how to use the website/portal.
5. Keep explanations clear, step-by-step, and under 120 words. Current user: ${
      userName && userName !== "Guest" ? userName : "a student"
    }.`;

    // Build valid alternating user/model history starting from the first user message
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
      contents: [
        ...validTurns,
        {
          role: "user",
          parts: [{ text: message }],
        },
      ],
    };

    let { res: response, data } = await callGemini(apiKey, payload);

    // Retry once if temporarily rate-limited
    if (response.status === 429 || response.status === 503) {
      await new Promise((r) => setTimeout(r, 1200));
      ({ res: response, data } = await callGemini(apiKey, payload));
    }

    if (!response.ok) {
      return res.status(502).json({
        error: data?.error?.message || "Failed to get a response from Gemini.",
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "I couldn't generate an answer right now. Please try asking again.";

    return res.status(200).json({ reply });
  } catch {
    return res.status(500).json({ error: "Server error processing your request." });
  }
}