// Cloudflare Worker: tiene nascosta la chiave e inoltra le richieste a Gemini.
// Variabili da impostare su Cloudflare: GEMINI_API_KEY (secret) e ALLOWED_ORIGIN (es. https://TUONOME.github.io)
const MODEL = "gemini-2.5-flash"; // controlla su ai.google.dev quale modello gratuito è attuale

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST" || origin !== env.ALLOWED_ORIGIN)
      return new Response("Non autorizzato", { status: 403, headers: cors });
    let body;
    try { body = await req.json(); } catch { return new Response("Richiesta non valida", { status: 400, headers: cors }); }
    const prompt = String(body.prompt || "").slice(0, 8000);
    if (!prompt) return new Response("Vuoto", { status: 400, headers: cors });
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
        }),
      }
    );
    if (r.status === 429) return new Response("Limite raggiunto", { status: 429, headers: cors });
    if (!r.ok) return new Response("Errore del servizio", { status: 502, headers: cors });
    const d = await r.json();
    const text = d?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return new Response(JSON.stringify({ text }), { headers: { ...cors, "Content-Type": "application/json" } });
  },
};
