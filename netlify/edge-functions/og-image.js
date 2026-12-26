const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "https://dawnjnljkferinamktiq.supabase.co";
const SUPABASE_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRhd25qbmxqa2ZlcmluYW1rdGlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0MjY5NjgsImV4cCI6MjEwNDAwMjk2OH0.gWZoU3nLm4otno3eUDj9N_iRNyEPipobOm5fkOlHYao";

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function extractId(url) {
  const q = url.searchParams.get("id");
  if (q && ID_RE.test(q)) return q;
  const m = url.pathname.match(/^\/og-image\/([A-Za-z0-9_-]{1,64})(?:\.[a-z0-9]+)?$/i);
  return m ? m[1] : "";
}

function extractInlineImage(post) {
  const body = `${post.content || ""} ${post.detail || ""}`;
  const m = body.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  return m ? m[1].replace(/&amp;/g, "&") : "";
}

async function serveFallback(fallbackUrl, method) {
  try {
    const r = await fetch(fallbackUrl);
    if (r.ok) {
      const buf = new Uint8Array(await r.arrayBuffer());
      const headers = {
        "content-type": r.headers.get("content-type") || "image/jpeg",
        "content-length": String(buf.byteLength),
        "cache-control": "public, max-age=3600",
      };
      return method === "HEAD"
        ? new Response(null, { status: 200, headers })
        : new Response(buf, { status: 200, headers });
    }
  } catch {}
  return Response.redirect(fallbackUrl, 302);
}

export default async function handler(request) {
  const url = new URL(request.url);
  const id = extractId(url);
  const fallback = `${url.origin}/og-cover.jpg`;

  if (!ID_RE.test(id)) {
    return serveFallback(fallback, request.method);
  }

  try {
    const qs = new URLSearchParams({
      select: "image_url,image_base64,image_type,content,detail",
      id: `eq.${id}`,
      limit: "1",
    });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?${qs}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });
    if (!res.ok) return serveFallback(fallback, request.method);

    const rows = await res.json();
    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!row) return serveFallback(fallback, request.method);

    if (typeof row.image_url === "string" && /^https?:\/\//i.test(row.image_url)) {
      return Response.redirect(row.image_url, 302);
    }

    let raw = String(row.image_base64 || "").trim();
    if (!raw) {
      const inlineUrl = extractInlineImage(row);
      return inlineUrl ? Response.redirect(inlineUrl, 302) : serveFallback(fallback, request.method);
    }

    let mime = String(row.image_type || "image/jpeg").toLowerCase();
    if (raw.startsWith("data:")) {
      const comma = raw.indexOf(",");
      if (comma === -1) return serveFallback(fallback, request.method);
      const head = raw.slice(5, comma);
      mime = head.split(";")[0].toLowerCase() || mime;
      raw = raw.slice(comma + 1);
    }

    if (!ALLOWED_MIME.has(mime)) mime = "image/jpeg";

    const bytes = decodeBase64(raw);
    const headers = {
      "content-type": mime,
      "content-length": String(bytes.byteLength),
      "cache-control": "public, max-age=86400, s-maxage=604800",
    };

    if (request.method === "HEAD") {
      return new Response(null, { status: 200, headers });
    }
    return new Response(bytes, { status: 200, headers });
  } catch {
    return serveFallback(fallback, request.method);
  }
}
