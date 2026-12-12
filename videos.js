const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

// Mapeamento exato opcional para animes onde o slug difere do título
// Exemplo: 1535: { sub: "death-note", dub: "death-note-dublado" }
const ANIMES_ONLINE_EXACT = {};

// Links diretos de vídeo (.mp4, .webm, .m3u8) para tocar direto no nosso Play e salvar
// Exemplo:
// 164989: {
//   1: {
//     dub: "https://link-direto-720p.mp4",
//     sub: "https://link-direto-leg-720p.mp4"
//   }
// }
const DIRECT_VIDEO_DB = {};

function toSlug(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(season|temporada|part|cour|tv)\s*\d+\b/gi, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getCandidateSlugs(anime, audioMode = "sub") {
  const exact = ANIMES_ONLINE_EXACT?.[anime?.mal_id];
  const titles = [anime?.title_romaji, anime?.title].filter(Boolean);
  const slugs = [];

  if (exact) {
    if (audioMode === "dub" && exact.dub) slugs.push(exact.dub);
    if (audioMode === "sub" && exact.sub) slugs.push(exact.sub);
    if (exact.sub) slugs.push(exact.sub);
    if (exact.dub) slugs.push(exact.dub);
  }

  for (const t of titles) {
    const clean = toSlug(t);
    const shortTitle = toSlug(String(t).split(/[:\-–—(]/)[0]);
    for (const base of [clean, shortTitle]) {
      if (!base) continue;
      if (audioMode === "dub") {
        slugs.push(`${base}-dublado`);
        slugs.push(base);
      } else {
        slugs.push(base);
        slugs.push(`${base}-legendado`);
        slugs.push(`${base}-dublado`);
      }
    }
  }

  return [...new Set(slugs.filter(Boolean))];
}

function getDirectVideoFromDb(anime, epNum = 1, audioMode = "sub") {
  const n = Number(epNum) || 1;
  const epObj = DIRECT_VIDEO_DB?.[anime?.mal_id]?.[n];
  if (!epObj) return "";
  if (typeof epObj === "string") return epObj;
  return epObj[audioMode] || epObj.sub || epObj.dub || "";
}

function buildEpisodeUrlList(anime, epNum = 1, audioMode = "sub") {
  const n = Number(epNum) || 1;
  const slugs = getCandidateSlugs(anime, audioMode);
  const urls = [];

  for (const slug of slugs) {
    urls.push(`${ANIMES_ONLINE_BASE}/episodio/${slug}-episodio-${n}/`);
  }

  return [...new Set(urls)];
}
