const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

// Mapeamento opcional para casos onde o slug do anime no animesonlines.cc
// difere do título padrão gerado automaticamente (ex: "-dublado", "-3-dublado", etc.)
// Chave: MAL ID | Valor: { slug: "slug-exato-no-site", episodes: 24 (opcional) }
const ANIMES_ONLINE_OVERRIDES = {
  // Exemplo:
  // 52299: { slug: "solo-leveling-dublado", episodes: 12 }
};

// Converte o título do anime para o formato de slug usado nas URLs
function titleToSlug(title) {
  return String(title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")    // troca espaços e símbolos por hífen
    .replace(/^-+|-+$/g, "");       // remove hífens nas pontas
}

// Retorna o slug final do anime (usa override se existir, senão gera pelo título)
function getAnimeOnlineSlug(anime) {
  const override = anime && ANIMES_ONLINE_OVERRIDES[anime.mal_id];
  if (override && override.slug) return override.slug;
  return titleToSlug(anime?.title || "");
}

// Monta a URL da página de episódios do anime
function getAnimeOnlinePageUrl(anime) {
  const slug = getAnimeOnlineSlug(anime);
  if (!slug) return `${ANIMES_ONLINE_BASE}/`;
  return `${ANIMES_ONLINE_BASE}/anime/${slug}/#anime-episodes`;
}

// Monta a URL direta do episódio no padrão do animesonlines.cc
function getEpisodeStreamUrl(anime, epNum) {
  const slug = getAnimeOnlineSlug(anime);
  const n = Number(epNum) || 1;
  if (!slug) return "";
  return `${ANIMES_ONLINE_BASE}/episodio/${slug}-episodio-${n}/`;
}
