const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

// Mapeamento exato opcional para animes ou filmes onde o slug difere do título
// Exemplo: 1002: { sub: "jujutsu-kaisen", dub: "jujutsu-kaisen-dublado" }
const ANIMES_ONLINE_EXACT = {
  1001: { sub: "solo-leveling", dub: "solo-leveling-dublado" },
  1002: { sub: "jujutsu-kaisen", dub: "jujutsu-kaisen-dublado" },
  1003: { sub: "demon-slayer-kimetsu-no-yaiba", dub: "demon-slayer-kimetsu-no-yaiba-dublado" },
  1004: { sub: "naruto-shippuden", dub: "naruto-shippuden-dublado" },
  1005: { sub: "one-piece", dub: "one-piece-dublado" },
  1006: { sub: "chainsaw-man", dub: "chainsaw-man-dublado" },
  1007: { sub: "bleach-thousand-year-blood-war", dub: "bleach-thousand-year-blood-war-dublado" },
  1008: { sub: "frieren-beyond-journeys-end" },
  1009: { sub: "spy-x-family", dub: "spy-x-family-dublado" },
  1010: { sub: "kaguya-sama-love-is-war" },
  1011: { sub: "blue-lock" },
  1012: { sub: "vinland-saga" }
};

// Links diretos de vídeo (.mp4, .webm, .m3u8) para tocar direto no nosso Play e salvar
// Exemplo:
// 1001: {
//   1: {
//     dub: "https://link-direto-720p.mp4",
//     sub: "https://link-direto-leg-720p.mp4"
//   }
// }
const DIRECT_VIDEO_DB = {};

function makeRange(start, end) {
  const arr = [];
  for (let i = start; i <= end; i++) {
    arr.push({ number: i, url: "", subUrl: "", dubUrl: "" });
  }
  return arr;
}

// Catálogo base do Animes Online com episódios e filmes
const ANIMES_ONLINE_CATALOG = [
  {
    id: 1001,
    slug: "solo-leveling",
    title: "Solo Leveling",
    type: "TV",
    genre: "Action",
    score: "9.4",
    dub: true,
    synopsis: "Sung Jin-woo, o caçador mais fraco da humanidade, desperta um sistema oculto após sobreviver a uma masmorra dupla.",
    episodesList: makeRange(1, 12)
  },
  {
    id: 1002,
    slug: "jujutsu-kaisen",
    title: "Jujutsu Kaisen",
    type: "TV",
    genre: "Supernatural",
    score: "9.2",
    dub: true,
    synopsis: "Yuji Itadori entra para o mundo das maldições após engolir o dedo de Ryomen Sukuna para salvar seus colegas.",
    episodesList: makeRange(1, 24)
  },
  {
    id: 1003,
    slug: "demon-slayer-kimetsu-no-yaiba",
    title: "Demon Slayer: Kimetsu no Yaiba",
    type: "TV",
    genre: "Action",
    score: "9.3",
    dub: true,
    synopsis: "Tanjiro Kamado torna-se um caçador de demônios para vingar sua família e encontrar a cura para sua irmã Nezuko.",
    episodesList: makeRange(1, 26)
  },
  {
    id: 1004,
    slug: "naruto-shippuden",
    title: "Naruto Shippuden",
    type: "TV",
    genre: "Adventure",
    score: "9.1",
    dub: true,
    synopsis: "Naruto Uzumaki retorna a Konoha mais forte para resgatar Sasuke Uchiha e enfrentar a Akatsuki.",
    episodesList: makeRange(1, 20)
  },
  {
    id: 1005,
    slug: "one-piece",
    title: "One Piece",
    type: "TV",
    genre: "Adventure",
    score: "9.5",
    dub: true,
    synopsis: "Monkey D. Luffy navega pelos mares com sua tripulação em busca do tesouro lendário One Piece para se tornar o Rei dos Piratas.",
    episodesList: makeRange(1, 20)
  },
  {
    id: 1006,
    slug: "chainsaw-man",
    title: "Chainsaw Man",
    type: "TV",
    genre: "Supernatural",
    score: "8.9",
    dub: true,
    synopsis: "Denji funde-se ao demônio motosserra Pochita e passa a caçar ameaças sobrenaturais pela Segurança Pública.",
    episodesList: makeRange(1, 12)
  },
  {
    id: 1007,
    slug: "bleach-thousand-year-blood-war",
    title: "Bleach: Thousand-Year Blood War",
    type: "TV",
    genre: "Action",
    score: "9.2",
    dub: true,
    synopsis: "Ichigo Kurosaki e os capitães do Gotei 13 enfrentam o retorno implacável do império Wandenreich.",
    episodesList: makeRange(1, 13)
  },
  {
    id: 1008,
    slug: "frieren-beyond-journeys-end",
    title: "Frieren: Beyond Journey's End",
    type: "TV",
    genre: "Fantasy",
    score: "9.3",
    dub: false,
    synopsis: "A maga élfica Frieren parte em uma nova jornada para compreender os sentimentos humanos após a derrota do Rei Demônio.",
    episodesList: makeRange(1, 28)
  },
  {
    id: 1009,
    slug: "spy-x-family",
    title: "Spy x Family",
    type: "TV",
    genre: "Comedy",
    score: "8.7",
    dub: true,
    synopsis: "O espião Twilight forma uma família de fachada com uma assassina e uma menina telepata para cumprir uma missão secreta.",
    episodesList: makeRange(1, 12)
  },
  {
    id: 1010,
    slug: "kaguya-sama-love-is-war",
    title: "Kaguya-sama: Love Is War",
    type: "TV",
    genre: "Romance",
    score: "8.9",
    dub: false,
    synopsis: "Dois gênios do conselho estudantil travam uma guerra psicológica para fazer o outro declarar amor primeiro.",
    episodesList: makeRange(1, 12)
  },
  {
    id: 1011,
    slug: "blue-lock",
    title: "Blue Lock",
    type: "TV",
    genre: "Sports",
    score: "8.6",
    dub: false,
    synopsis: "Trezentos atacantes disputam uma vaga no programa radical criado para formar o maior centroavante do futebol.",
    episodesList: makeRange(1, 24)
  },
  {
    id: 1012,
    slug: "vinland-saga",
    title: "Vinland Saga",
    type: "TV",
    genre: "Drama",
    score: "9.1",
    dub: false,
    synopsis: "Thorfinn busca vingança nas guerras vikings até descobrir o verdadeiro significado da paz e da liberdade.",
    episodesList: makeRange(1, 24)
  }
];

function toSlug(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeAudioSlug(slug, audioMode = "sub") {
  const s = toSlug(slug);
  if (!s) return "";
  const baseWithoutDub = s.replace(/-dublado$/i, "").replace(/-legendado$/i, "");
  if (audioMode === "dub") {
    return `${baseWithoutDub}-dublado`;
  }
  return baseWithoutDub;
}

function getAnimeKeys(anime) {
  return [anime?.id, anime?.mal_id, anime?.ao_id].filter(v => v !== undefined && v !== null);
}

function getCandidateSlugs(anime, audioMode = "sub") {
  const keys = getAnimeKeys(anime);
  let exact = null;
  for (const k of keys) {
    if (ANIMES_ONLINE_EXACT?.[k]) {
      exact = ANIMES_ONLINE_EXACT[k];
      break;
    }
  }

  const slugs = [];

  if (exact) {
    if (audioMode === "dub") {
      if (exact.dub) slugs.push(toSlug(exact.dub));
      if (exact.sub) slugs.push(normalizeAudioSlug(exact.sub, "dub"));
      if (exact.sub) slugs.push(toSlug(exact.sub));
    } else {
      if (exact.sub) slugs.push(toSlug(exact.sub));
      if (exact.dub) slugs.push(toSlug(exact.dub));
    }
  }

  const titles = [anime?.slug, anime?.title_romaji, anime?.title].filter(Boolean);
  for (const t of titles) {
    const clean = toSlug(t);
    const shortTitle = toSlug(String(t).split(/[:\-–—(]/)[0]);
    for (const base of [clean, shortTitle]) {
      if (!base) continue;
      if (audioMode === "dub") {
        slugs.push(normalizeAudioSlug(base, "dub"));
        slugs.push(base.replace(/-dublado$/i, ""));
      } else {
        slugs.push(base.replace(/-dublado$/i, ""));
        slugs.push(normalizeAudioSlug(base, "dub"));
      }
    }
  }

  return [...new Set(slugs.filter(Boolean))];
}

function getDirectVideoFromDb(anime, epNum = 1, audioMode = "sub") {
  const keys = getAnimeKeys(anime);
  const n = Number(epNum) || 1;

  for (const k of keys) {
    const epObj = DIRECT_VIDEO_DB?.[k]?.[n];
    if (!epObj) continue;
    if (typeof epObj === "string") return epObj;
    return epObj[audioMode] || epObj.sub || epObj.dub || "";
  }

  return "";
}

function buildEpisodeUrlList(anime, epNum = 1, audioMode = "sub") {
  const isMovie =
    String(anime?.type || "").toLowerCase() === "movie" ||
    String(anime?.type || "").toLowerCase() === "filme" ||
    String(anime?.format || "").toUpperCase() === "MOVIE";
  const n = Number(epNum) || 1;
  const slugs = getCandidateSlugs(anime, audioMode);
  const urls = [];

  // Prioriza sempre a URL do episódio/player antes de páginas de capa/ficha
  for (const slug of slugs) {
    urls.push(`${ANIMES_ONLINE_BASE}/episodio/${slug}-episodio-${n}/`);
    if (isMovie) {
      urls.push(`${ANIMES_ONLINE_BASE}/episodio/${slug}-filme/`);
      urls.push(`${ANIMES_ONLINE_BASE}/filme/${slug}/`);
    }
  }

  return [...new Set(urls)];
}

window.ANIMES_ONLINE_BASE = ANIMES_ONLINE_BASE;
window.ANIMES_ONLINE_EXACT = ANIMES_ONLINE_EXACT;
window.DIRECT_VIDEO_DB = DIRECT_VIDEO_DB;
window.ANIMES_ONLINE_CATALOG = ANIMES_ONLINE_CATALOG;
window.toSlug = toSlug;
window.getCandidateSlugs = getCandidateSlugs;
window.getDirectVideoFromDb = getDirectVideoFromDb;
window.buildEpisodeUrlList = buildEpisodeUrlList;
