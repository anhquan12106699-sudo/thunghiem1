const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "https://dawnjnljkferinamktiq.supabase.co";
const SUPABASE_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRhd25qbmxqa2ZlcmluYW1rdGlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0MjY5NjgsImV4cCI6MjEwNDAwMjk2OH0.gWZoU3nLm4otno3eUDj9N_iRNyEPipobOm5fkOlHYao";
const SITE_NAME = "Ngành Toán Kinh Tế - Học viện Tài chính";

const SLUG_ID_RE = /-p([A-Za-z0-9_-]{1,64})(?:\.html)?$/;
const CAT_SLUG_HTML_RE = /^\/(hoithao|tintuc|thongbao|tuyensinh|thuvien)\/([a-z0-9][a-z0-9-]{0,160})\.html$/;
const SLUG_HTML_RE = /^\/([a-z0-9][a-z0-9-]{0,160})\.html$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const RESERVED_SLUGS = new Set(["index", "404", "og-cover", "readme", "share-map", "app", "robots", "sitemap"]);

function catSlug(category) {
  const c = String(category || "").trim();
  if (c === "Hội thảo - Tọa đàm") return "hoithao";
  if (c === "Thông báo") return "thongbao";
  if (c === "Tuyển sinh") return "tuyensinh";
  if (c === "Thư viện") return "thuvien";
  return "tintuc";
}

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function plainText(htmlStr, limit) {
  const txt = String(htmlStr || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (txt.length <= limit) return txt;
  return txt.slice(0, limit - 1).replace(/\s+\S*$/, "").trim() + "…";
}

function slugify(title) {
  let t = String(title || "").replace(/đ/g, "d").replace(/Đ/g, "D");
  t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  t = t.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (t.length > 90) {
    t = t.slice(0, 90).replace(/-[^-]*$/, "") || t.slice(0, 90);
  }
  return t;
}

function extractInlineImage(post) {
  const body = `${post.content || ""} ${post.detail || ""}`;
  const m = body.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  return m ? m[1].replace(/&amp;/g, "&") : "";
}

async function sbGet(params) {
  const qs = new URLSearchParams(params);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?${qs}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) return null;
  return res.json();
}

async function fetchPostById(id) {
  try {
    const rows = await sbGet({
      select: "id,category,title,content,detail,image_url,image_base64",
      id: `eq.${id}`,
      limit: "1",
    });
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  } catch {
    return null;
  }
}

async function findPostIdBySlug(slug, preferredCat = "") {
  try {
    const rows = await sbGet({
      select: "id,title,category",
      order: "created_at.desc",
      limit: "1000",
    });
    if (!Array.isArray(rows)) return null;
    let fallbackId = null;
    for (const row of rows) {
      const s = slugify(plainText(row.title, 120)) || `bai-${row.id}`;
      if (s === slug) {
        if (!preferredCat || catSlug(row.category) === preferredCat) {
          return String(row.id);
        }
        if (!fallbackId) fallbackId = String(row.id);
      }
    }
    return fallbackId;
  } catch {
    return null;
  }
}

function replaceMeta(html, { postId, title, desc, url, image }) {
  const eId = escHtml(postId);
  const eTitle = escHtml(title);
  const eFullTitle = escHtml(`${title} | ${SITE_NAME}`);
  const eDesc = escHtml(desc);
  const eUrl = escHtml(url);
  const eImg = escHtml(image);

  return html
    .replace(/<html\b([^>]*)>/i, `<html$1 data-post-id="${eId}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${eFullTitle}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"/i, `<meta name="description" content="${eDesc}"`)
    .replace(/<meta\s+property="og:type"\s+content="[^"]*"/i, `<meta property="og:type" content="article"`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"/i, `<meta property="og:title" content="${eTitle}"`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"/i, `<meta property="og:description" content="${eDesc}"`)
    .replace(/<meta\s+property="og:image"\s+id="seoOgImage"\s+content="[^"]*"/i, `<meta property="og:image" id="seoOgImage" content="${eImg}"`)
    .replace(/<meta\s+property="og:image:alt"\s+content="[^"]*"/i, `<meta property="og:image:alt" content="${eTitle}"`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"/i, `<meta name="twitter:title" content="${eTitle}"`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"/i, `<meta name="twitter:description" content="${eDesc}"`)
    .replace(/<meta\s+name="twitter:image"\s+id="seoTwImage"\s+content="[^"]*"/i, `<meta name="twitter:image" id="seoTwImage" content="${eImg}"`)
    .replace(/<link\s+rel="canonical"\s+id="seoCanonical"\s+href="[^"]*"/i, `<link rel="canonical" id="seoCanonical" href="${eUrl}"`)
    .replace(/<meta\s+property="og:url"\s+id="seoOgUrl"\s+content="[^"]*"/i, `<meta property="og:url" id="seoOgUrl" content="${eUrl}"`);
}

export default async function handler(request, context) {
  if (request.headers.get("x-skip-seo") === "1") {
    return context.next();
  }

  const url = new URL(request.url);
  const queryId = url.searchParams.get("post");
  const idMatch = url.pathname.match(SLUG_ID_RE);
  const catSlugMatch = url.pathname.match(CAT_SLUG_HTML_RE);
  const slugHtmlMatch = url.pathname.match(SLUG_HTML_RE);

  let postId = null;
  let needsBaseHtmlFetch = false;

  if (queryId && ID_RE.test(queryId)) {
    postId = queryId;
  } else if (idMatch && ID_RE.test(idMatch[1])) {
    postId = idMatch[1];
    needsBaseHtmlFetch = true;
  } else if (catSlugMatch) {
    postId = await findPostIdBySlug(catSlugMatch[2], catSlugMatch[1]);
    if (!postId) return context.next();
    needsBaseHtmlFetch = true;
  } else if (slugHtmlMatch && !RESERVED_SLUGS.has(slugHtmlMatch[1])) {
    postId = await findPostIdBySlug(slugHtmlMatch[1]);
    if (!postId) return context.next();
    needsBaseHtmlFetch = true;
  } else {
    return context.next();
  }

  const [post, baseResponse] = await Promise.all([
    fetchPostById(postId),
    needsBaseHtmlFetch
      ? fetch(new URL("/", url.origin), { headers: { "x-skip-seo": "1" } })
      : context.next(),
  ]);

  if (!baseResponse || !baseResponse.ok) {
    return context.next();
  }

  const contentType = baseResponse.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    return baseResponse;
  }

  let html = await baseResponse.text();
  if (post) {
    const title = plainText(post.title, 120) || SITE_NAME;
    const desc = plainText(post.content || post.detail, 200) || SITE_NAME;
    const slug = slugify(title) || `bai-${postId}`;
    const folder = catSlug(post.category);
    const canonicalUrl = `${url.origin}/${folder}/${slug}.html`;

    // Ưu tiên ảnh bìa có sẵn của bài viết: image_url -> image_base64 -> ảnh trong bài -> og-cover.jpg
    let image = "";
    if (typeof post.image_url === "string" && /^https?:\/\//i.test(post.image_url)) {
      image = post.image_url;
    } else if (post.image_base64) {
      image = `${url.origin}/og-image/${encodeURIComponent(postId)}.jpg`;
    } else {
      image = extractInlineImage(post) || `${url.origin}/og-cover.jpg`;
    }

    html = replaceMeta(html, { postId, title, desc, url: canonicalUrl, image });
  }

  const headers = new Headers(baseResponse.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");

  return new Response(html, {
    status: 200,
    headers,
  });
}
