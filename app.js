const ANILIST_API = "https://graphql.anilist.co";
const ANIMES_ONLINE_BASE = "https://animesonlines.cc";

// Mapeamento opcional para casos onde o slug no animesonlines.cc difere do título padrão
// Ex: 52299: { slug: "solo-leveling-dublado", episodes: 12 }
const ANIMES_ONLINE_OVERRIDES = {};

function titleToSlug(title) {
  return String(title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getAnimeOnlineSlug(anime) {
  const override = anime && ANIMES_ONLINE_OVERRIDES[anime.mal_id];
  if (override && override.slug) return override.slug;
  return titleToSlug(anime?.title || "");
}

function getAnimeOnlinePageUrl(anime) {
  const slug = getAnimeOnlineSlug(anime);
  return slug ? `${ANIMES_ONLINE_BASE}/anime/${slug}/#anime-episodes` : `${ANIMES_ONLINE_BASE}/`;
}

function getEpisodeStreamUrl(anime, epNum) {
  const slug = getAnimeOnlineSlug(anime);
  const n = Number(epNum) || 1;
  return slug ? `${ANIMES_ONLINE_BASE}/episodio/${slug}-episodio-${n}/` : "";
}

// Requisição com fila e retentativa automática em caso de rate limit (429)
async function apiFetch(endpoint, retries = 3) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const now = Date.now();
    const wait = Math.max(0, 400 - (now - lastReqTime));
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastReqTime = Date.now();

    try {
      const res = await fetch(`${API_BASE}${endpoint}`);
      if (res.status === 429) {
        await new Promise(r => setTimeout(r, 1100 * (attempt + 1)));
        continue;
      }
      if (!res.ok) throw new Error(`Erro na API: ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === retries - 1) throw err;
      await new Promise(r => setTimeout(r, 700));
    }
  }
}

// Fallback via AniList caso a Jikan demore ou limite requisições
async function fetchAniListFallback(page = 1, perPage = 24, search = "") {
  const query = `
    query ($page: Int, $perPage: Int, $search: String) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage total }
        media(type: ANIME, sort: POPULARITY_DESC, search: $search, isAdult: false) {
          idMal
          title { romaji english }
          coverImage { extraLarge large }
          genres
          episodes
          averageScore
          description(asHtml: false)
          seasonYear
        }
      }
    }`;
  const variables = { page, perPage };
  if (search) variables.search = search;

  const res = await fetch(ANILIST_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables })
  });
  const json = await res.json();
  const pageData = json?.data?.Page;

  return {
    data: (pageData?.media || []).map(m => ({
      mal_id: m.idMal || Math.floor(Math.random() * 900000),
      title: m.title.english || m.title.romaji,
      images: {
        jpg: {
          large_image_url: m.coverImage.extraLarge || m.coverImage.large,
          small_image_url: m.coverImage.large
        }
      },
      genres: (m.genres || []).map(name => ({ name })),
      episodes: m.episodes,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : "N/A",
      synopsis: m.description || "Sem sinopse.",
      year: m.seasonYear
    })),
    pagination: {
      has_next_page: Boolean(pageData?.pageInfo?.hasNextPage),
      items: { total: pageData?.pageInfo?.total || 10000 }
    }
  };
}

function getCover(a) {
  return (
    a.images?.jpg?.large_image_url ||
    a.images?.webp?.large_image_url ||
    a.images?.jpg?.image_url ||
    a.images?.webp?.image_url ||
    ""
  );
}

function cardHTML(a, badgeText = "") {
  animeCache[a.mal_id] = a;
  const img = getCover(a);
  const genreName = a.genres?.[0]?.name || "Anime";
  const epsCount = a.episodes ? `${a.episodes} eps` : "Em lançamento";
  const fallbackImg = `https://placehold.co/300x450/1b112c/ff287b?text=${encodeURIComponent((a.title || "Anime").slice(0, 12))}`;

  return `
    <article class="card" onclick="openAnime(${a.mal_id})">
      <div class="poster">
        ${badgeText ? `<small>${esc(badgeText)}</small>` : `<small>${esc(epsCount)}</small>`}
        <img src="${esc(img)}" alt="${esc(a.title)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.onerror=null;this.src='${fallbackImg}'">
      </div>
      <div class="info">
        <b title="${esc(a.title)}">${esc(a.title)}</b>
        <div class="chips"><span class="chip">${esc(genreName)}</span></div>
        <div class="rating">★ ${a.score || "N/A"}</div>
      </div>
    </article>`;
}

async function initHome() {
  elCats.innerHTML = CATEGORIES.map(c =>
    `<button class="cat" onclick="openGenre(${c.id})"><span>${c.icon}</span>${c.name}</button>`
  ).join("");

  elFeatured.innerHTML = skeletonCards(6);
  elNew.innerHTML = skeletonCards(6);
  elRanking.innerHTML = `<p class="muted">Carregando ranking...</p>`;

  try {
    let topRes;
    try {
      topRes = await apiFetch("/top/anime?filter=bypopularity&limit=18");
    } catch (e) {
      topRes = await fetchAniListFallback(1, 18);
    }

    const list = topRes.data || [];
    elFeatured.innerHTML = list.slice(0, 6).map(a => cardHTML(a)).join("");
    elNew.innerHTML = list.slice(6, 12).map(a => cardHTML(a, "POPULAR")).join("");

    const top10 = list
      .slice()
      .sort((a, b) => (parseFloat(b.score) || 0) - (parseFloat(a.score) || 0))
      .slice(0, 10);

    elRanking.innerHTML = top10.map((a, i) => {
      animeCache[a.mal_id] = a;
      const thumb = a.images?.jpg?.small_image_url || getCover(a);
      return `
        <div class="rankrow" onclick="openAnime(${a.mal_id})">
          <b class="num">${i + 1}</b>
          <img src="${esc(thumb)}" referrerpolicy="no-referrer" alt="">
          <span>${esc(a.title)}</span>
        </div>`;
    }).join("");

    setTimeout(async () => {
      try {
        const airing = await apiFetch("/seasons/now?limit=6");
        if (airing?.data?.length) {
          elNew.innerHTML = airing.data.map(a => cardHTML(a, "NOVO")).join("");
        }
      } catch (e) {}
    }, 1200);
  } catch (err) {
    elFeatured.innerHTML = `<p class="muted wide">Não foi possível carregar os animes. <button class="see" onclick="initHome()">Tentar novamente</button></p>`;
    elNew.innerHTML = "";
    elRanking.innerHTML = "";
  }
}

async function loadCatalogPage(reset = false) {
  if (catalogState.loading) return;
  catalogState.loading = true;

  const grid = document.getElementById("catalogGrid");
  const btnMore = document.getElementById("btnLoadMore");
  const countEl = document.getElementById("catalogCount");

  if (reset) {
    catalogState.page = 1;
    catalogState.items = [];
    grid.innerHTML = skeletonCards(12);
    btnMore.classList.add("hidden");
  } else {
    btnMore.textContent = "Carregando...";
    btnMore.disabled = true;
  }

  try {
    let res;
    try {
      const params = new URLSearchParams({
        page: catalogState.page,
        limit: 24,
        sfw: "true",
        order_by: catalogState.orderBy,
        sort: catalogState.orderBy === "title" ? "asc" : "desc"
      });
      if (catalogState.query) params.set("q", catalogState.query);
      if (catalogState.genreId) params.set("genres", catalogState.genreId);

      res = await apiFetch(`/anime?${params.toString()}`);
    } catch (e) {
      res = await fetchAniListFallback(catalogState.page, 24, catalogState.query);
    }

    const newItems = res.data || [];
    catalogState.hasNextPage = Boolean(res.pagination?.has_next_page);
    catalogState.items = reset ? newItems : [...catalogState.items, ...newItems];

    const total = res.pagination?.items?.total || catalogState.items.length;
    countEl.textContent = `Exibindo ${catalogState.items.length} de ${total.toLocaleString("pt-BR")} animes disponíveis`;

    if (reset) {
      grid.innerHTML = newItems.length
        ? newItems.map(a => cardHTML(a)).join("")
        : `<p class="muted wide">Nenhum anime encontrado para essa busca.</p>`;
    } else {
      grid.insertAdjacentHTML("beforeend", newItems.map(a => cardHTML(a)).join(""));
    }

    if (catalogState.hasNextPage) {
      btnMore.classList.remove("hidden");
      btnMore.textContent = "Carregar Mais Animes ↓";
      btnMore.disabled = false;
      catalogState.page++;
    } else {
      btnMore.classList.add("hidden");
    }
  } catch (e) {
    grid.innerHTML = `<p class="muted wide">Erro ao carregar catálogo. <button class="see" onclick="loadCatalogPage(true)">Tentar novamente</button></p>`;
  } finally {
    catalogState.loading = false;
  }
}

async function openAnime(malId) {
  elModal.classList.add("show");
  elMtitle.textContent = "Carregando...";
  elMbody.innerHTML = `<p class="muted">Buscando capa, sinopse e episódios...</p>`;

  try {
    let a = animeCache[malId];
    if (!a || !a.synopsis) {
      const full = await apiFetch(`/anime/${malId}`);
      a = full.data;
      animeCache[malId] = a;
    }

    const summaryObj = {
      mal_id: a.mal_id,
      title: a.title,
      images: a.images,
      genres: a.genres,
      episodes: a.episodes,
      score: a.score
    };
    hist = [summaryObj, ...hist.filter(x => x.mal_id !== malId)].slice(0, 30);
    save();

    const isFav = favs.some(x => x.mal_id === malId);
    const override = ANIMES_ONLINE_OVERRIDES[a.mal_id];
    const totalEps = (override && override.episodes) || a.episodes || 12;
    const maxButtons = Math.min(totalEps, 100);
    const slug = getAnimeOnlineSlug(a);
    const animePageUrl = getAnimeOnlinePageUrl(a);

    elMtitle.textContent = a.title;
    elMbody.innerHTML = `
      <div class="anime-header">
        <img class="modal-cover" src="${esc(getCover(a))}" referrerpolicy="no-referrer" alt="${esc(a.title)}">
        <div>
          <p class="muted" style="margin-top:0">
            <b>ID: #${a.mal_id}</b> · ${a.year || "Anime"} · ★ ${a.score || "N/A"} · ${a.episodes ? a.episodes + " Episódios" : "Em lançamento"}
          </p>
          <div class="chips" style="margin-bottom:10px;flex-wrap:wrap">
            ${(a.genres || []).map(g => `<span class="chip">${esc(g.name)}</span>`).join("")}
          </div>
          <p style="font-size:13px;line-height:1.5;max-height:130px;overflow:auto">${esc(a.synopsis || "Sinopse não disponível.")}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button class="primary" onclick="toggleFav(${a.mal_id})">
              ${isFav ? "♥ Remover dos Favoritos" : "♡ Adicionar aos Favoritos"}
            </button>
            <a class="secondary" href="${esc(animePageUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center">
              Página no Animes Online ↗
            </a>
          </div>
        </div>
      </div>

      <div id="playerArea"></div>

      <h3 style="margin-top:18px">Episódios (${totalEps})</h3>
      <p class="muted" style="margin-top:-6px">Slug: <code>${esc(slug)}</code></p>
      <div class="ep-grid" id="epGrid">
        ${renderEpisodeButtons(a.mal_id, 1, maxButtons)}
      </div>
      ${totalEps > 100 ? `
        <button class="secondary" style="margin-top:10px;width:100%" onclick="expandAllEpisodes(${a.mal_id}, ${totalEps})">
          Mostrar todos os ${totalEps} episódios
        </button>` : ""}
    `;
  } catch (e) {
    elMbody.innerHTML = `<p class="muted">Não foi possível carregar os detalhes deste anime agora.</p>`;
  }
}

function renderEpisodeButtons(malId, start, end) {
  let html = "";
  for (let ep = start; ep <= end; ep++) {
    html += `<button class="epbtn has-link" id="epbtn-${ep}" onclick="playEpisode(${malId}, ${ep})">
      ▶ Ep ${ep}
    </button>`;
  }
  return html;
}

function expandAllEpisodes(malId, totalEps) {
  document.getElementById("epGrid").innerHTML = renderEpisodeButtons(malId, 1, totalEps);
}

function playEpisode(malId, epNum) {
  const anime = animeCache[malId];
  if (!anime) return;

  document.querySelectorAll(".epbtn").forEach(b => b.classList.remove("active"));
  const activeBtn = document.getElementById(`epbtn-${epNum}`);
  if (activeBtn) activeBtn.classList.add("active");

  const epUrl = getEpisodeStreamUrl(anime, epNum);
  const playerArea = document.getElementById("playerArea");

  playerArea.innerHTML = `
    <div style="margin-top:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap">
        <b>${esc(anime.title)} — Episódio ${epNum}</b>
        <a href="${esc(epUrl)}" target="_blank" rel="noopener noreferrer" class="primary" style="text-decoration:none;padding:8px 14px;font-size:12px">
          Assistir episódio em nova aba ↗
        </a>
      </div>
      <div class="player">
        <iframe src="${esc(epUrl)}" allowfullscreen allow="autoplay; fullscreen; encrypted-media" referrerpolicy="no-referrer"></iframe>
      </div>
      <p class="muted" style="margin-top:6px">
        URL: <code>${esc(epUrl)}</code> — se o embed ficar bloqueado pelo site de origem, clique em <b>Assistir episódio em nova aba</b>.
      </p>
    </div>`;
}
