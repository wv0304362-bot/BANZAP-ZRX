const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

// Slugs confirmados do site (opcional)
const ZERYX_SLUGS = {
  // Exemplo:
  // 21: { sub: "one-piece", dub: "one-piece-dublado" },
  // 1535: { sub: "death-note", dub: "death-note-dublado" }
};

// Links diretos de vídeo (.mp4, .m3u8, .webm) por mal_id -> episódio -> { sub, dub } ou string
const VIDEO_DB = {
  // Exemplo:
  // 20: {
  //   1: {
  //     sub: "https://exemplo.com/naruto-ep1-leg.mp4",
  //     dub: "https://exemplo.com/naruto-ep1-dub.mp4"
  //   }
  // }
};

function makeSlug(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getDirectVideoUrl(anime, epNum = 1, audioMode = "sub") {
  const n = Number(epNum) || 1;
  const epEntry = VIDEO_DB?.[anime?.mal_id]?.[n];
  if (!epEntry) return "";
  if (typeof epEntry === "string") return epEntry;
  return epEntry[audioMode] || epEntry.sub || epEntry.dub || "";
}

function getAnimeSafePageUrl(anime, audioMode = "sub") {
  const mapped = ZERYX_SLUGS?.[anime?.mal_id];
  const baseSlug = makeSlug(anime?.title_romaji || anime?.title || "");
  let slug = baseSlug;

  if (mapped) {
    slug = audioMode === "dub" ? (mapped.dub || mapped.sub || baseSlug) : (mapped.sub || mapped.dub || baseSlug);
  } else if (audioMode === "dub" && baseSlug) {
    slug = `${baseSlug}-dublado`;
  }

  return slug ? `${ANIMES_ONLINE_BASE}/anime/${slug}/` : ANIMES_ONLINE_BASE;
}
