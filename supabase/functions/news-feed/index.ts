// Fetches ESPN NBA RSS and returns parsed articles, with best-effort thumbnail extraction.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Article {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  image: string | null;
}

function extractImage(block: string): string | null {
  // Try every common RSS image carrier
  const patterns = [
    /<media:thumbnail[^>]+url="([^"]+)"/i,
    /<media:content[^>]+url="([^"]+\.(?:jpg|jpeg|png|webp))[^"]*"/i,
    /<enclosure[^>]+url="([^"]+\.(?:jpg|jpeg|png|webp))[^"]*"/i,
    /<image>\s*<url>([^<]+)<\/url>/i,
    /<img[^>]+src=["']([^"']+)["']/i,
    // ESPN sometimes wraps images inside CDATA description
    /src=["'](https?:\/\/a\d?\.espncdn\.com\/[^"']+\.(?:jpg|jpeg|png))["']/i,
  ];
  for (const re of patterns) {
    const m = re.exec(block);
    if (m) return m[1];
  }
  return null;
}

function parseRss(xml: string): Article[] {
  const items: Article[] = [];
  const itemRe = /<item[\s>]([\s\S]*?)<\/item>/g;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(xml))) {
    const block = m[1];
    const pick = (tag: string) => {
      const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`).exec(block);
      if (!r) return "";
      return r[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim();
    };
    items.push({
      title: pick("title"),
      link: pick("link"),
      description: pick("description").replace(/<[^>]+>/g, "").slice(0, 220),
      pubDate: pick("pubDate"),
      image: extractImage(block),
    });
    if (items.length >= 25) break;
  }
  return items;
}

// Fallback: scrape og:image from the article page when RSS gives nothing.
async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 EBK/1.0" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m =
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i.exec(html);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const res = await fetch("https://www.espn.com/espn/rss/nba/news");
    const xml = await res.text();
    const articles = parseRss(xml);

    // Hydrate up to 8 missing thumbnails in parallel from the article page
    const missing = articles.slice(0, 12).filter((a) => !a.image && a.link);
    await Promise.all(
      missing.slice(0, 8).map(async (a) => {
        a.image = await fetchOgImage(a.link);
      }),
    );

    return new Response(JSON.stringify({ articles }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ articles: [], error: String(e) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
