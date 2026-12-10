import { GoogleGenAI } from "@google/genai";

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { contents, systemInstruction } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Missing API key in Vercel environment variables." });
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: {
        systemInstruction:
          systemInstruction || "You are Zamlod, a helpful, concise, and intelligent AI assistant."
      }
    });

    return res.status(200).json({ text: response.text || "" });
  } catch (error) {
    console.error("Zamlod API Error:", error);
    return res.status(500).json({ error: error.message || "Failed to generate response." });
  }
}
