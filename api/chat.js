import { GoogleGenAI } from "@google/genai";

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-vercel-protection-bypass");
}

export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { contents, systemInstruction, clientContext, userProfile, attachments = [], model } = req.body || {};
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

    const attachmentBlock = Array.isArray(attachments) && attachments.length
      ? "\n\nAttached Files:\n" +
        attachments
          .slice(0, 5)
          .map((f) => `--- ${f.name || "file"} ---\n${String(f.content || "").slice(0, 12000)}`)
          .join("\n\n")
      : "";

    const baseInstruction =
      systemInstruction || "You are Zamlod, a helpful, concise, and intelligent AI assistant.";

    const finalInstruction =
      (contextLines.length ? `${baseInstruction}\n\nRuntime Context:\n- ${contextLines.join("\n- ")}` : baseInstruction) +
      attachmentBlock;

    const allowedModels = new Set([
      "gemini-3.8-flash",
      "gemini-4-hydrogen"
    ]);
    const selectedModel =
      (typeof model === "string" && allowedModels.has(model) && model) ||
      process.env.GEMINI_CHAT_MODEL ||
      "gemini-3.8-flash";

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: selectedModel,
      contents,
      config: { systemInstruction: finalInstruction }
    });

    return res.status(200).json({ text: response.text || "", model: selectedModel });
  } catch (error) {
    console.error("Zamlod Chat Error:", error);
    const status = error?.status === 429 ? 429 : 500;
    return res.status(status).json({
      error:
        status === 429
          ? "Chat rate limit reached. Please wait a moment and retry."
          : error?.message || "Failed to generate response."
    });
  }
}
