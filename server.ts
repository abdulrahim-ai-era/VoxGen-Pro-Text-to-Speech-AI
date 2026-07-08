import "./src/globals";
import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Modality } from "@google/genai";
import lamejs from "lamejs";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Enable CORS for Android / external client support
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.sendStatus(200);
    return;
  }
  next();
});

// Lazy-loaded or conditional initialization of GoogleGenAI
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is missing.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Helper to wrap raw 24kHz Mono 16-bit PCM in a standard RIFF/WAV header
function encodePCMToWAV(pcmBuffer: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  const totalLength = pcmBuffer.length;
  
  header.write('RIFF', 0);
  header.writeUInt32LE(totalLength + 36, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM format (uncompressed)
  header.writeUInt16LE(1, 22); // Mono (1 channel)
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate = sampleRate * channels * bytesPerSample (2)
  header.writeUInt16LE(2, 32); // block align = channels * bytesPerSample (2)
  header.writeUInt16LE(16, 34); // bits per sample (16)
  header.write('data', 36);
  header.writeUInt32LE(totalLength, 40);
  
  return Buffer.concat([header, pcmBuffer]);
}

// Helper to encode raw 24kHz Mono 16-bit PCM to MP3 using lamejs
function encodePCMToMP3(pcmBuffer: Buffer, sampleRate: number): Buffer {
  const channels = 1;
  const kbps = 128;
  const encoder = new lamejs.Mp3Encoder(channels, sampleRate, kbps);
  
  const samples = new Int16Array(pcmBuffer.length / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = pcmBuffer.readInt16LE(i * 2);
  }

  const mp3Data: Buffer[] = [];
  const sampleBlockSize = 1152; // standard frame size for MP3 encoding
  
  for (let i = 0; i < samples.length; i += sampleBlockSize) {
    const chunk = samples.subarray(i, i + sampleBlockSize);
    const mp3buf = encoder.encodeBuffer(chunk);
    if (mp3buf.length > 0) {
      mp3Data.push(Buffer.from(mp3buf));
    }
  }
  
  const endBuf = encoder.flush();
  if (endBuf.length > 0) {
    mp3Data.push(Buffer.from(endBuf));
  }
  
  return Buffer.concat(mp3Data);
}

// API Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// API Text-to-Speech Endpoint
app.post("/api/tts", async (req, res) => {
  const { text, voice, format } = req.body;

  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Text is required and must be a string." });
  }

  if (text.length > 1000) {
    return res.status(400).json({ error: "Text is too long (maximum 1000 characters)." });
  }

  const selectedVoice = voice || "Kore"; // Prebuilt voices: Puck, Charon, Kore, Fenrir, Zephyr
  const selectedFormat = format === "wav" ? "wav" : "mp3";

  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: selectedVoice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(500).json({ error: "The voice model did not return any audio data." });
    }

    const pcmBuffer = Buffer.from(base64Audio, 'base64');
    const sampleRate = 24000; // default for Gemini 3.1 tts model

    let outputBuffer: Buffer;
    let contentType: string;

    if (selectedFormat === "wav") {
      outputBuffer = encodePCMToWAV(pcmBuffer, sampleRate);
      contentType = "audio/wav";
    } else {
      outputBuffer = encodePCMToMP3(pcmBuffer, sampleRate);
      contentType = "audio/mp3";
    }

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="speech.${selectedFormat}"`);
    res.send(outputBuffer);
  } catch (error: any) {
    console.error("Error in /api/tts:", error);
    res.status(500).json({ error: error.message || "Failed to process text to speech conversion." });
  }
});

// Start Express Server with Vite middleware in dev or static files in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  startServer();
}

export default app;
