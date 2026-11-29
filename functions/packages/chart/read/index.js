// Reads an FAA approach chart with Claude and returns the extracted chart data as JSON.
// DigitalOcean Functions (web: true). The Claude API key and the access code come from
// App Platform environment variables and never reach the browser.
"use strict";

const crypto = require("crypto");
const SDK = require("@anthropic-ai/sdk");
const Anthropic = SDK.default || SDK;
const PROMPTS = require("./prompts.json");

const MODEL = "claude-opus-5-5";
const MAX_IMAGES = 2;
const MAX_IMAGE_B64 = 600 * 1024;      // per image; the whole request must stay under the 1 MB platform limit
const MAX_TEXT = 14000;                // PDF text layer
const PER_IP_PER_HOUR = Number(process.env.READS_PER_HOUR) || 10;
const PER_INSTANCE_PER_DAY = Number(process.env.READS_PER_DAY) || 100;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

// Best-effort limits: they live in this warm instance's memory, so they reset when the
// instance is recycled. The access code is the real gate; set a spend limit in the Claude Console too.
const hits = new Map();
let day = { key: "", count: 0 };

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body,
});

function header(args, name) {
  const h = (args.http && args.http.headers) || args.__ow_headers || {};
  return h[name] || h[name.toLowerCase()] || "";
}

function codeMatches(given) {
  const expected = String(process.env.ACCESS_CODE || "");
  if (!expected) return false;
  const a = crypto.createHash("sha256").update(String(given || "")).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function allow(ip) {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.key !== today) day = { key: today, count: 0 };
  if (day.count >= PER_INSTANCE_PER_DAY) return "The daily limit for chart reads has been reached. Try again tomorrow.";
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= PER_IP_PER_HOUR) return `Limit reached: ${PER_IP_PER_HOUR} chart reads per hour. Try again later.`;
  recent.push(now);
  hits.set(ip, recent);
  day.count += 1;
  return null;
}

function parseJson(text) {
  const t = String(text || "").trim();
  try { return JSON.parse(t); } catch (_) {}
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) { try { return JSON.parse(fence[1]); } catch (_) {} }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (_) {} }
  return null;
}

async function main(args) {
  const method = String((args.http && args.http.method) || args.__ow_method || "post").toUpperCase();
  const keyReady = /^sk-ant-/.test(String(process.env.ANTHROPIC_API_KEY || ""));

  // Health check used by the page to decide whether to offer automatic reading.
  if (method === "GET") return json(200, { ok: true, ready: keyReady && !!process.env.ACCESS_CODE });
  if (method !== "POST") return json(405, { error: "Use POST." });

  const allowedOrigin = process.env.ALLOWED_ORIGIN;
  const origin = header(args, "origin");
  if (allowedOrigin && origin && origin !== allowedOrigin) return json(403, { error: "This reader only works from the trainer site." });

  if (!codeMatches(args.code)) return json(401, { error: "That access code isn't right. Ask your instructor for the code." });
  if (!keyReady) return json(424, { error: "Automatic reading isn't set up yet: the Claude API key is missing on the server." });

  const images = Array.isArray(args.images) ? args.images.slice(0, MAX_IMAGES) : [];
  const text = typeof args.text === "string" ? args.text.slice(0, MAX_TEXT) : "";
  for (const im of images) {
    if (!im || !IMAGE_TYPES.has(im.media_type) || typeof im.data !== "string" || im.data.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(im.data)) {
      return json(400, { error: "The chart image wasn't in a format the reader accepts. Try a PNG or JPG, or a PDF." });
    }
  }
  if (!images.length && !text) return json(400, { error: "No chart image or text was sent." });

  const ip = String(header(args, "x-forwarded-for")).split(",")[0].trim() || "unknown";
  const limited = allow(ip);
  if (limited) return json(429, { error: limited });

  let prompt = images.length >= 2 ? PROMPTS.two : PROMPTS.one;
  if (!images.length) prompt = prompt.replace(/The attached images are[^.]*\./, "No image is attached; read the chart from its PDF text layer below.");
  if (text) prompt += "\n\nPDF text layer:\n" + text;

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // Keep reads well under DigitalOcean's ~40 s limit on waiting for a web function (medium effort ran past it).
      output_config: { effort: "low" },
      messages: [{
        role: "user",
        content: [
          ...images.map((im) => ({ type: "image", source: { type: "base64", media_type: im.media_type, data: im.data } })),
          { type: "text", text: prompt },
        ],
      }],
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") return json(422, { error: "Claude couldn't read this file as a chart." });
    const out = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const data = parseJson(out);
    if (!data || typeof data !== "object") {
      return json(422, { error: msg.stop_reason === "max_tokens" ? "The chart data was too long to finish. Try again." : "Claude's answer couldn't be read as chart data. Try again, or use a sharper image." });
    }
    return json(200, { ok: true, data, model: msg.model });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return json(424, { error: "The server's Claude API key was rejected. The site owner needs to update it." });
    if (err instanceof Anthropic.RateLimitError) return json(429, { error: "Claude is busy right now. Try again in a minute." });
    if (err instanceof Anthropic.BadRequestError) return json(400, { error: "Claude couldn't accept this chart. Try a smaller or clearer image." });
    if (err instanceof Anthropic.APIError) return json(422, { error: `Claude returned an error (${err.status || "network"}). Try again.` });
    return json(424, { error: "Reading failed on the server. Try again." });
  }
}

exports.main = main;
