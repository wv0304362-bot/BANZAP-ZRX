const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

const ANIMES_ONLINE_MAP = {
  // Opcional: mapeamento exato por mal_id
  // 34572: { sub: "black-clover", dub: "black-clover-dublado" },
  // 11757: { sub: "sword-art-online", dub: "sword-art-online-dublado" }
};

function cleanSlug(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(season|temporada|part|cour)\s*\d+\b/gi, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getSlugCandidates(anime, audioMode = "sub") {
  const mapped = anime && ANIMES_ONLINE_MAP[anime.mal_id];
  const titles = [anime?.title, anime?.title_romaji].filter(Boolean);
  const rawSlugs = [];

  if (mapped) {
    if (audioMode === "dub" && mapped.dub) rawSlugs.push(mapped.dub);
    if (audioMode === "sub" && mapped.sub) rawSlugs.push(mapped.sub);
    if (mapped.sub) rawSlugs.push(mapped.sub);
    if (mapped.dub) rawSlugs.push(mapped.dub);
  }

  for (const t of titles) {
    const full = cleanSlug(t);
    const noSeason = cleanSlug(String(t).replace(/[:\-–—].*$/, ""));
    for (const base of [full, noSeason]) {
      if (!base) continue;
      if (audioMode === "dub") {
        rawSlugs.push(`${base}-dublado`);
        rawSlugs.push(base);
      } else {
        rawSlugs.push(base);
        rawSlugs.push(`${base}-legendado`);
        rawSlugs.push(`${base}-dublado`);
      }
    }
  }

  return [...new Set(rawSlugs.filter(Boolean))];
}

function getCandidateEpisodeUrls(anime, epNum = 1, audioMode = "sub") {
  const n = Number(epNum) || 1;
  const urls = [];

  if (typeof VIDEO_DB === "object" && VIDEO_DB && VIDEO_DB[anime.mal_id]?.[n]) {
    const entry = VIDEO_DB[anime.mal_id][n];
    if (typeof entry === "string") urls.push(entry);
    else if (entry[audioMode]) urls.push(entry[audioMode]);
    else if (entry.sub) urls.push(entry.sub);
  }

  const slugs = getSlugCandidates(anime, audioMode);
  for (const slug of slugs) {
    urls.push(`${ANIMES_ONLINE_BASE}/episodio/${slug}-episodio-${n}/`);
  }
  for (const slug of slugs) {
    urls.push(`${ANIMES_ONLINE_BASE}/anime/${slug}/#anime-episodes`);
  }

  return [...new Set(urls)];
}

async function resolveWorkingEpisodeUrl(anime, epNum = 1, audioMode = "sub") {
  const candidates = getCandidateEpisodeUrls(anime, epNum, audioMode);
  for (const url of candidates) {
    if (/\.(mp4|webm|m3u8)(\?.*)?$/i.test(url)) return url;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const res = await fetch(url, { method: "HEAD", mode: "cors", signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return url;
    } catch (_) {
      // Se o servidor bloquear HEAD/CORS, retorna a primeira candidata principal
      return candidates[0];
    }
  }
  return candidates[0] || "";
}
