import { GoogleGenAI } from "@google/genai";

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-vercel-protection-bypass");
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
    const { contents, systemInstruction, clientContext, userProfile } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Missing API key in Vercel environment variables." });
    }

    const contextLines = [];
    if (clientContext?.localDateTime) {
      contextLines.push(`Current local date & time: ${clientContext.localDateTime}`);
    }
    if (clientContext?.timeZone) {
      contextLines.push(`Time zone: ${clientContext.timeZone}`);
    }
    if (userProfile?.name) {
      contextLines.push(`User name: ${userProfile.name}`);
    }
    if (userProfile?.accessCode) {
      contextLines.push(`User badge/code: ${userProfile.accessCode}`);
    }

    const baseInstruction =
      systemInstruction || "You are Zamlod, a helpful, concise, and intelligent AI assistant.";

    const finalInstruction = contextLines.length
      ? `${baseInstruction}\n\nRuntime Context:\n- ${contextLines.join("\n- ")}`
      : baseInstruction;

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: {
        systemInstruction: finalInstruction
      }
    });

    return res.status(200).json({ text: response.text || "" });
  } catch (error) {
    console.error("Zamlod API Error:", error);
    return res.status(500).json({ error: error.message || "Failed to generate response." });
  }
}
