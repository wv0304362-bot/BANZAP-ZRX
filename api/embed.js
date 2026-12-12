export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const targetUrl = String(req.query?.url || "").trim();
  if (!targetUrl || !/^https?:\/\/(www\.)?animesonlines\.cc\//i.test(targetUrl)) {
    return res.status(400).json({ error: "URL inválida", embedUrl: "" });
  }

  try {
    const response = await fetch(targetUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
        "Referer": "https://animesonlines.cc/"
      }
    });

    if (!response.ok) {
      return res.status(200).json({ embedUrl: "", status: response.status });
    }

    const html = await response.text();

    const iframeMatches = [...html.matchAll(/<iframe[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*>/gi)];
    const candidateIframes = iframeMatches
      .map(m => m[1])
      .filter(src => src && !/google|facebook|twitter|doubleclick|googletagmanager|analytics|ads/i.test(src));

    const mediaMatch = html.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
    const playerUrlMatch = html.match(/https?:\/\/[^\s"'<>]+(?:embed|player|stream|video)[^\s"'<>]*/i);

    const embedUrl = candidateIframes[0] || (mediaMatch ? mediaMatch[0] : "") || (playerUrlMatch ? playerUrlMatch[0] : "");
    return res.status(200).json({ embedUrl });
  } catch (err) {
    return res.status(200).json({ embedUrl: "", error: err.message });
  }
}
