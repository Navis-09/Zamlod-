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
    const { mode = "image", prompt, aspectRatio = "1:1", operationName } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Missing GEMINI_API_KEY in Vercel environment variables." });
    }

    const ai = new GoogleGenAI({ apiKey });

    // --- IMAGE GENERATION ---
    if (mode === "image") {
      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: "Image prompt is required." });
      }

      const imageModel = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
      const response = await ai.models.generateContent({
        model: imageModel,
        contents: prompt.trim(),
        config: {
          responseModalities: ["IMAGE"],
          imageConfig: { aspectRatio }
        }
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData?.data);

      if (!imgPart) {
        return res.status(502).json({ error: "Model did not return image data. Try refining the prompt." });
      }

      return res.status(200).json({
        status: "done",
        mimeType: imgPart.inlineData.mimeType || "image/png",
        base64: imgPart.inlineData.data
      });
    }

    // --- VIDEO GENERATION (Async Job + Poll) ---
    if (mode === "video") {
      const videoModel = process.env.GEMINI_VIDEO_MODEL || "veo-3.1-generate-preview";

      if (operationName) {
        const pollRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${encodeURIComponent(apiKey)}`
        );
        const op = await pollRes.json();

        if (!pollRes.ok) {
          return res.status(pollRes.status).json({ error: op?.error?.message || "Video poll failed." });
        }

        if (!op.done) {
          return res.status(200).json({ status: "pending", operationName });
        }

        if (op.error) {
          return res.status(500).json({ error: op.error.message || "Video generation failed." });
        }

        const videoUri =
          op.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri ||
          op.response?.generatedVideos?.[0]?.video?.uri;

        if (!videoUri) {
          return res.status(502).json({ error: "Video completed, but no playable URI was returned." });
        }

        const sep = videoUri.includes("?") ? "&" : "?";
        const fileRes = await fetch(`${videoUri}${sep}key=${encodeURIComponent(apiKey)}`);
        if (!fileRes.ok) {
          return res.status(502).json({ error: "Failed to download generated video stream." });
        }

        const arrayBuf = await fileRes.arrayBuffer();
        const base64Video = Buffer.from(arrayBuf).toString("base64");

        return res.status(200).json({
          status: "done",
          mimeType: fileRes.headers.get("content-type") || "video/mp4",
          base64: base64Video
        });
      }

      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: "Video prompt is required." });
      }

      const startRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${videoModel}:predictLongRunning?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instances: [{ prompt: prompt.trim() }],
            parameters: {
              aspectRatio: aspectRatio === "9:16" ? "9:16" : "16:9",
              durationSeconds: 5
            }
          })
        }
      );

      const startData = await startRes.json();
      if (!startRes.ok) {
        return res.status(startRes.status).json({
          error: startData?.error?.message || "Could not start video generation."
        });
      }

      return res.status(200).json({
        status: "pending",
        operationName: startData.name
      });
    }

    return res.status(400).json({ error: "Invalid mode. Use 'image' or 'video'." });
  } catch (error) {
    console.error("Zamlod Media API Error:", error);
    return res.status(500).json({ error: error.message || "Media generation failed." });
  }
}
