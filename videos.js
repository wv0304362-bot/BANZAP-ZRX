const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

// Mapeamento opcional por MAL ID:
// sub: slug legendado (sem ou com sufixo exato)
// dub: slug dublado exato no animesonlines.cc
// hasDub: true/false (força ou indica se tem versão dublada)
const ANIMES_ONLINE_MAP = {
  // Exemplo:
  // 16498: { sub: "shingeki-no-kyojin", dub: "shingeki-no-kyojin-dublado", hasDub: true },
  // 52299: { sub: "solo-leveling", dub: "solo-leveling-dublado", hasDub: true }
};

function sanitizeSlug(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getAnimeSlugCandidates(anime, audioMode = "sub") {
  const entry = anime && ANIMES_ONLINE_MAP[anime.mal_id];
  const baseTitle = sanitizeSlug(anime?.title || "");
  const romajiTitle = sanitizeSlug(anime?.title_romaji || anime?.title || "");
  const candidates = [];

  if (entry) {
    if (audioMode === "dub" && entry.dub) candidates.push(entry.dub);
    if (audioMode === "sub" && entry.sub) candidates.push(entry.sub);
    if (entry.sub) candidates.push(entry.sub);
    if (entry.dub) candidates.push(entry.dub);
  }

  if (baseTitle) {
    if (audioMode === "dub") {
      candidates.push(`${baseTitle}-dublado`);
      candidates.push(baseTitle);
    } else {
      candidates.push(baseTitle);
      candidates.push(`${baseTitle}-legendado`);
    }
  }

  if (romajiTitle && romajiTitle !== baseTitle) {
    if (audioMode === "dub") {
      candidates.push(`${romajiTitle}-dublado`);
    }
    candidates.push(romajiTitle);
  }

  return [...new Set(candidates.filter(Boolean))];
}

function getAnimePageUrl(anime, audioMode = "sub", variantIndex = 0) {
  const list = getAnimeSlugCandidates(anime, audioMode);
  const slug = list[variantIndex] || list[0] || "";
  return slug ? `${ANIMES_ONLINE_BASE}/anime/${slug}/#anime-episodes` : `${ANIMES_ONLINE_BASE}/`;
}

function getEpisodeUrl(anime, epNum = 1, audioMode = "sub", variantIndex = 0) {
  const n = Number(epNum) || 1;
  if (typeof VIDEO_DB === "object" && VIDEO_DB && VIDEO_DB[anime.mal_id]?.[n]) {
    const custom = VIDEO_DB[anime.mal_id][n];
    if (typeof custom === "string") return custom;
    if (custom[audioMode]) return custom[audioMode];
    if (custom.sub) return custom.sub;
  }

  const list = getAnimeSlugCandidates(anime, audioMode);
  const slug = list[variantIndex] || list[0] || "";
  if (!slug) return "";
  return `${ANIMES_ONLINE_BASE}/episodio/${slug}-episodio-${n}/`;
}
