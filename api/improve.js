// Resume ko ATS format me convert karta hai.
// GROQ_API_KEY set ho to Groq (free tier) use hota hai, warna ANTHROPIC_API_KEY (Claude).
const hits = new Map(); // simple rate limit (per IP, 8/hour)
const KEYS = ["name","title","email","phone","loc","links","summary","skills","exp","proj","edu","cert"];

const RULES = `You are an expert resume writer. Rebuild the messy resume text into a clean, professional, ATS-friendly resume.
Rules:
- summary: 3-4 lines, professional, keyword-rich, based only on facts in the resume (no "I", no filler).
- skills: comma-separated, grouped sensibly (tools/software, technical skills, soft skills last).
- exp: for each job write one line "Job Title | Company | Location | Dates", then 4-7 short bullet lines starting with "- ". Each bullet starts with a strong action verb. Turn long run-on paragraphs into separate, specific bullets. Separate lines with new lines.
- edu, cert, proj: one entry per line (use "- " for bullets where useful).
- Fix spelling, capitalization and grammar. Do NOT invent employers, dates, numbers, degrees or skills that are not in the text. If something is missing, use an empty string.`;

// JSON ko saaf karke parse karta hai (strings ke andar ke raw newlines theek karta hai)
function parseJson(t) {
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("no_json");
  const s = t.slice(a, b + 1);
  try { return JSON.parse(s); } catch (e) {}
  let out = "", inStr = false, esc = false;
  for (const ch of s) {
    if (inStr) {
      if (esc) { out += ch; esc = false; }
      else if (ch === "\\") { out += ch; esc = true; }
      else if (ch === '"') { out += ch; inStr = false; }
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "";
      else if (ch === "\t") out += "\\t";
      else out += ch;
    } else { if (ch === '"') inStr = true; out += ch; }
  }
  return JSON.parse(out);
}
const clean = o => { const r = {}; for (const k of KEYS) { const v = o && o[k]; r[k] = Array.isArray(v) ? v.join("\n") : (typeof v === "string" ? v : (v == null ? "" : String(v))); } return r; };

async function viaGroq(text) {
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.GROQ_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      model, temperature: 0.3, max_tokens: 8000, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: RULES + `\nReturn ONLY a JSON object with exactly these string keys: ${KEYS.join(", ")}.` },
        { role: "user", content: "RESUME TEXT:\n" + text }
      ]
    })
  });
  const raw = await r.text();
  if (!r.ok) { console.error("groq_error", r.status, raw.slice(0, 400)); const e = new Error("groq"); e.code = "ai_error_" + r.status; throw e; }
  const j = JSON.parse(raw);
  return clean(parseJson((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || ""));
}

async function viaClaude(text) {
  const str = { type: "string" };
  const tool = { name: "resume", description: "The rebuilt ATS-friendly resume",
    input_schema: { type: "object", required: KEYS, properties: Object.fromEntries(KEYS.map(k => [k, str])) } };
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5", max_tokens: 4096, tools: [tool], tool_choice: { type: "tool", name: "resume" },
      messages: [{ role: "user", content: RULES + "\n\nRESUME TEXT:\n" + text }] })
  });
  const raw = await r.text();
  if (!r.ok) { console.error("anthropic_error", r.status, raw.slice(0, 400)); const e = new Error("claude"); e.code = "ai_error_" + r.status; throw e; }
  const tu = (JSON.parse(raw).content || []).find(c => c.type === "tool_use");
  if (!tu || !tu.input) throw new Error("no_tool_output");
  return clean(tu.input);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  if (!process.env.GROQ_API_KEY && !process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "no_api_key" });
  const ip = (req.headers["x-forwarded-for"] || "x").split(",")[0];
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (arr.length >= 8) return res.status(429).json({ error: "too_many_requests" });
  arr.push(now); hits.set(ip, arr);
  const text = String((req.body || {}).text || "").slice(0, 15000);
  if (text.length < 40) return res.status(400).json({ error: "too_short" });
  try {
    res.json(process.env.GROQ_API_KEY ? await viaGroq(text) : await viaClaude(text));
  } catch (e) {
    console.error("improve_failed", e && e.message);
    res.status(e.code ? 502 : 500).json({ error: e.code || "ai_failed" });
  }
};
