export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
  }

  try {
    const { message, userName } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "A message is required." });
    }

    const systemPrompt = `You are the friendly, concise AI Study Assistant for Efficient Tutors (an online tutoring and LMS platform in Nigeria for ages 8–29). Help students understand concepts step-by-step (WAEC, JAMB, Math, English, Science, Coding) and guide users on using the portal (Dashboard -> Courses & Study Materials, Live Online Classes, In-App Tutor Chat). Keep replies clear, encouraging, and under 120 words. User name: ${
      userName || "Guest"
    }.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nStudent question: ${message}` }],
            },
          ],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data?.error?.message || "Failed to get a response from Gemini.",
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "I couldn't generate an answer right now. Please try asking again.";

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: "Server error processing your request." });
  }
}