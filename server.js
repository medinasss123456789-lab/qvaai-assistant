import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return res.status(503).json({ error: "Falta configurar OPENAI_API_KEY en el servidor." });
    const messages = req.body?.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
      return res.status(400).json({ error: "Historial de conversación no válido." });
    }
    const safeMessages = messages.map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content ?? "").slice(0, 12000)
    }));
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        messages: [
          { role: "system", content: "Eres QvaAI Assistant, un asistente útil, honesto y claro. Responde en el idioma del usuario. No afirmes tener acceso a información privada, a todo el entrenamiento de otros modelos ni a Internet en tiempo real si no tienes una herramienta de búsqueda conectada. Reconoce la incertidumbre y nunca inventes fuentes." },
          ...safeMessages
        ]
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data?.error?.message || "El proveedor de IA rechazó la solicitud." });
    res.json({ reply: data.choices?.[0]?.message?.content || "No se recibió una respuesta." });
  } catch {
    res.status(500).json({ error: "No se pudo conectar con el servicio de IA. Inténtalo de nuevo." });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`QvaAI Assistant listo en http://localhost:${port}`));