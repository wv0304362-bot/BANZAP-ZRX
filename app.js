const JIKAN_API = "https://api.jikan.moe/v4";
const ANILIST_API = "https://graphql.anilist.co";

const CATEGORIES = [
  { id: 1, name: "Ação", icon: "🥷" },
  { id: 2, name: "Aventura", icon: "🚀" },
  { id: 4, name: "Comédia", icon: "😄" },
  { id: 8, name: "Drama", icon: "🎭" },
  { id: 10, name: "Fantasia", icon: "🔮" },
  { id: 22, name: "Romance", icon: "💗" },
  { id: 37, name: "Sobrenatural", icon: "🌙" },
  { id: 30, name: "Esportes", icon: "⚽" }
];

let favs = read("np_favs", []);
let hist = read("np_hist", []);
let isPremium = read("np_premium", false);
let animeCache = {};
let catalogState = {
  page: 1,
  query: "",
  genreId: "",
  orderBy: "popularity",
  hasNextPage: true,
  loading: false,
  items: []
};

const elHome = document.getElementById("home");
const elOther = document.getElementById("other");
const elFeatured = document.getElementById("featured");
const elNew = document.getElementById("new");
const elCats = document.getElementById("cats");
const elRanking = document.getElementById("ranking");
const elModal = document.getElementById("modal");
const elMtitle = document.getElementById("mtitle");
const elMbody = document.getElementById("mbody");
const elSearch = document.getElementById("search");
const elToast = document.getElementById("toast");

function read(k, d) {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; }
  catch (e) { return d; }
}

function save() {
  localStorage.setItem("np_favs", JSON.stringify(favs));
  localStorage.setItem("np_hist", JSON.stringify(hist));
  localStorage.setItem("np_premium", JSON.stringify(isPremium));
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// Busca na Jikan com retentativa automática se der erro 429 (rate limit)
async function apiFetch(endpoint, retries = 3) {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(`${JIKAN_API}${endpoint}`);
      if (res.status === 429) {
        await new Promise(r => setTimeout(r, 1100 * (attempt + 1)));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === retries - 1) throw err;
      await new Promise(r => setTimeout(r, 800));
    }
  }
}

// Fallback via AniList GraphQL caso a Jikan esteja fora do ar no momento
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
      images: { jpg: { large_image_url: m.coverImage.extraLarge || m.coverImage.large, small_image_url: m.coverImage.large } },
      genres: (m.genres || []).map(name => ({ name })),
      episodes: m.episodes,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : "N/A",
      synopsis: m.description || "Sem sinopse.",
      year: m.seasonYear
    })),
    pagination: {
      has_next_page: pageData?.pageInfo?.hasNextPage || false,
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

  return `
    <article class="card" onclick="openAnime(${a.mal_id})">
      <div class="poster">
        ${badgeText ? `<small>${esc(badgeText)}</small>` : `<small>${esc(epsCount)}</small>`}
        <img src="${esc(img)}" alt="${esc(a.title)}" referrerpolicy="no-referrer" loading="lazy"
             onerror="this.src='https://placehold.co/300x450/1b112c/ff287b?text=${encodeURIComponent(a.title.slice(0, 12))}'">
      </div>
      <div class="info">
        <b title="${esc(a.title)}">${esc(a.title)}</b>
        <div class="chips"><span class="chip">${esc(genreName)}</span></div>
        <div class="rating">★ ${a.score || "N/A"}</div>
      </div>
    </article>`;
}

function skeletonCards(count = 6) {
  return Array.from({ length: count }).map(() => `
    <article class="card skeleton">
      <div class="poster"></div>
      <div class="info"><div class="sk-line"></div><div class="sk-line short"></div></div>
    </article>`).join("");
}

// Tela inicial otimizada: carrega tudo rapidamente sem estourar o limite da API
async function initHome() {
  elCats.innerHTML = CATEGORIES.map(c =>
    `<button class="cat" onclick="openGenre(${c.id})"><span>${c.icon}</span>${c.name}</button>`
  ).join("");

  elFeatured.innerHTML = skeletonCards(6);
  elNew.innerHTML = skeletonCards(6);
  elRanking.innerHTML = `<p class="muted">Carregando ranking...</p>`;

  try {
    // 1ª chamada única traz 24 animes (preenche Destaques + Top 10 sem fazer 2 requisições)
    let topRes;
    try {
      topRes = await apiFetch("/top/anime?filter=bypopularity&limit=18");
    } catch (e) {
      topRes = await fetchAniListFallback(1, 18);
    }

    const list = topRes.data || [];
    elFeatured.innerHTML = list.slice(0, 6).map(a => cardHTML(a)).join("");
    elNew.innerHTML = list.slice(6, 12).map(a => cardHTML(a, "POPULAR")).join("");

    // Top 10 da Semana usando os 10 mais bem avaliados da lista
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

    // Atualiza "Temporada Atual" em segundo plano após 1 segundo
    setTimeout(async () => {
      try {
        const airing = await apiFetch("/seasons/now?limit=6");
        if (airing?.data?.length) {
          elNew.innerHTML = airing.data.map(a => cardHTML(a, "NOVO")).join("");
        }
      } catch (e) { /* Mantém os populares já carregados */ }
    }, 1200);

  } catch (err) {
    elFeatured.innerHTML = `<p class="muted wide">Não foi possível carregar os animes. <button class="see" onclick="initHome()">Tentar novamente</button></p>`;
    elNew.innerHTML = "";
    elRanking.innerHTML = "";
  }
}

function go(page) {
  document.querySelectorAll(".nav button").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  elHome.classList.toggle("hidden", page !== "home");
  elOther.classList.toggle("hidden", page === "home");

  if (page === "home") return;
  if (page === "favorites") return renderSavedList("♥ Meus Favoritos", favs);
  if (page === "history") return renderSavedList("◷ Histórico de Visualização", hist, true);
  if (page === "genres") return renderCatalogView("◆ Explore por Gênero", true);

  renderCatalogView("▦ Catálogo Completo de Animes", false);
}

function renderSavedList(title, list, isHistory = false) {
  elOther.innerHTML = `
    <div class="head">
      <h1 class="title" style="margin:0">${title}</h1>
      ${isHistory && list.length ? `<button class="secondary" onclick="clearHistory()">Limpar Histórico</button>` : ""}
    </div>
    <div class="cards" style="margin-top:16px">
      ${list.length
        ? list.map(a => cardHTML(a)).join("")
        : `<p class="muted wide">Nenhum anime salvo aqui ainda.</p>`}
    </div>`;
}

function renderCatalogView(title, showGenreGrid) {
  elOther.innerHTML = `
    <h1 class="title">${title}</h1>
    ${showGenreGrid ? `
      <div class="cats" style="margin-bottom:16px">
        ${CATEGORIES.map(c => `<button class="cat" onclick="applyGenreFilter(${c.id})"><span>${c.icon}</span>${c.name}</button>`).join("")}
      </div>` : ""}
    <div class="toolbar">
      <input id="catSearch" placeholder="Pesquisar em todos os animes..." value="${esc(catalogState.query)}">
      <select id="catGenre">
        <option value="">Todos os gêneros</option>
        ${CATEGORIES.map(c => `<option value="${c.id}" ${String(catalogState.genreId) === String(c.id) ? "selected" : ""}>${c.name}</option>`).join("")}
      </select>
      <select id="catOrder">
        <option value="popularity" ${catalogState.orderBy === "popularity" ? "selected" : ""}>Mais Populares</option>
        <option value="score" ${catalogState.orderBy === "score" ? "selected" : ""}>Melhor Nota</option>
        <option value="start_date" ${catalogState.orderBy === "start_date" ? "selected" : ""}>Mais Recentes</option>
        <option value="title" ${catalogState.orderBy === "title" ? "selected" : ""}>Ordem Alfabética</option>
      </select>
    </div>
    <p class="muted" id="catalogCount">Buscando catálogo...</p>
    <div class="cards" id="catalogGrid"></div>
    <div style="text-align:center;margin:24px 0">
      <button class="primary hidden" id="btnLoadMore" onclick="loadCatalogPage(false)">Carregar Mais Animes ↓</button>
    </div>`;

  let debounceTimer;
  document.getElementById("catSearch").oninput = e => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      catalogState.query = e.target.value.trim();
      loadCatalogPage(true);
    }, 500);
  };

  document.getElementById("catGenre").onchange = e => {
    catalogState.genreId = e.target.value;
    loadCatalogPage(true);
  };

  document.getElementById("catOrder").onchange = e => {
    catalogState.orderBy = e.target.value;
    loadCatalogPage(true);
  };

  loadCatalogPage(true);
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

function applyGenreFilter(id) {
  const sel = document.getElementById("catGenre");
  if (sel) {
    sel.value = String(id);
    sel.dispatchEvent(new Event("change"));
  }
}

function openGenre(id) {
  catalogState.genreId = String(id);
  catalogState.query = "";
  go("catalog");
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
    const totalEps = a.episodes || 12;
    const maxButtons = Math.min(totalEps, 100);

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
          <button class="primary" onclick="toggleFav(${a.mal_id})">
            ${isFav ? "♥ Remover dos Favoritos" : "♡ Adicionar aos Favoritos"}
          </button>
        </div>
      </div>

      <div id="playerArea"></div>

      <h3 style="margin-top:18px">Episódios Disponíveis (${totalEps})</h3>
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
  const savedLinks = (typeof VIDEO_DB !== "undefined" && VIDEO_DB[malId]) ? VIDEO_DB[malId] : {};
  let html = "";
  for (let ep = start; ep <= end; ep++) {
    const hasCustomLink = Boolean(savedLinks[ep]);
    html += `<button class="epbtn ${hasCustomLink ? "has-link" : ""}" id="epbtn-${ep}" onclick="playEpisode(${malId}, ${ep})">
      ▶ Ep ${ep}
    </button>`;
  }
  return html;
}

function expandAllEpisodes(malId, totalEps) {
  document.getElementById("epGrid").innerHTML = renderEpisodeButtons(malId, 1, totalEps);
}

function playEpisode(malId, epNum) {
  document.querySelectorAll(".epbtn").forEach(b => b.classList.remove("active"));
  const activeBtn = document.getElementById(`epbtn-${epNum}`);
  if (activeBtn) activeBtn.classList.add("active");

  const savedLinks = (typeof VIDEO_DB !== "undefined" && VIDEO_DB[malId]) ? VIDEO_DB[malId] : {};
  const videoUrl = savedLinks[epNum] || (typeof DEFAULT_DEMO_VIDEO !== "undefined" ? DEFAULT_DEMO_VIDEO : "");
  const playerArea = document.getElementById("playerArea");

  if (!videoUrl) {
    playerArea.innerHTML = `
      <div class="empty-player">
        <b>Episódio ${epNum} ainda sem link configurado</b>
        <p class="muted">Abra o arquivo <code>videos.js</code> e adicione o link do episódio <b>${epNum}</b> no ID <b>${malId}</b>.</p>
      </div>`;
    return;
  }

  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(videoUrl);

  playerArea.innerHTML = `
    <div style="margin-top:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <b>Assistindo: Episódio ${epNum}</b>
        <a href="${esc(videoUrl)}" target="_blank" rel="noopener" class="see" style="font-size:12px">Abrir link externo ↗</a>
      </div>
      <div class="player">
        ${isDirectVideo
          ? `<video controls autoplay playsinline src="${esc(videoUrl)}"></video>`
          : `<iframe src="${esc(videoUrl)}" allowfullscreen allow="autoplay; fullscreen" frameborder="0"></iframe>`
        }
      </div>
    </div>`;
}

function toggleFav(malId) {
  const a = animeCache[malId];
  if (!a) return;
  const exists = favs.some(x => x.mal_id === malId);
  if (exists) {
    favs = favs.filter(x => x.mal_id !== malId);
    toast("Removido dos favoritos!");
  } else {
    favs.unshift({
      mal_id: a.mal_id,
      title: a.title,
      images: a.images,
      genres: a.genres,
      episodes: a.episodes,
      score: a.score
    });
    toast("Adicionado aos favoritos!");
  }
  save();
  openAnime(malId);
}

function clearHistory() {
  hist = [];
  save();
  go("history");
  toast("Histórico limpo!");
}

function openPremiumModal() {
  elMtitle.textContent = "♛ NEKO PLAY Premium";
  elMbody.innerHTML = `
    <p>Desbloqueie a experiência definitiva sem anúncios, qualidade Full HD/4K e lançamentos simultâneos.</p>
    <div style="background:#1c1130;border:1px solid #e71a91;border-radius:12px;padding:16px;margin:14px 0">
      <h3 style="margin:0 0 8px">Plano Otaku Supporter — R$ 19,90/mês</h3>
      <p class="muted" style="margin:0">✓ Sem anúncios<br>✓ Downloads offline<br>✓ Badge exclusiva no perfil</p>
    </div>
    <button class="grad" onclick="activatePremium()">
      ${isPremium ? "✓ Assinatura Ativa" : "Ativar Demonstração Premium"}
    </button>`;
  elModal.classList.add("show");
}

function activatePremium() {
  isPremium = !isPremium;
  save();
  toast(isPremium ? "Modo Premium ativado!" : "Modo Premium desativado.");
  openPremiumModal();
}

function openProfileModal() {
  elMtitle.textContent = "♙ Meu Perfil Otaku";
  elMbody.innerHTML = `
    <p>Status da Conta: <b>${isPremium ? "♛ Membro Premium" : "Conta Gratuita"}</b></p>
    <p class="muted">Animes Favoritados: <b>${favs.length}</b> · Assistidos Recentemente: <b>${hist.length}</b></p>
    <div style="display:flex;gap:10px;margin-top:14px">
      <button class="primary" onclick="closeModal();go('favorites')">Ver Favoritos</button>
      <button class="secondary" onclick="closeModal();go('history')">Ver Histórico</button>
    </div>`;
  elModal.classList.add("show");
}

function closeModal() {
  elModal.classList.remove("show");
  elMbody.innerHTML = "";
}

function toast(s) {
  elToast.textContent = s;
  elToast.style.display = "block";
  clearTimeout(window.tt);
  window.tt = setTimeout(() => { elToast.style.display = "none"; }, 2400);
}

document.getElementById("brandBtn").onclick = () => go("home");
document.querySelectorAll(".nav button").forEach(b => b.onclick = () => go(b.dataset.page));
document.querySelectorAll("[data-goto]").forEach(b => b.onclick = () => go(b.dataset.goto));
document.getElementById("btnHeroWatch").onclick = () => {
  catalogState.query = "";
  catalogState.genreId = "";
  go("catalog");
};
document.getElementById("btnPremium").onclick = openPremiumModal;
document.getElementById("btnProfile").onclick = openProfileModal;
document.getElementById("btnCloseModal").onclick = closeModal;
elModal.onclick = e => { if (e.target === elModal) closeModal(); };

let topSearchTimer;
elSearch.oninput = () => {
  clearTimeout(topSearchTimer);
  topSearchTimer = setTimeout(() => {
    catalogState.query = elSearch.value.trim();
    catalogState.genreId = "";
    go("catalog");
  }, 500);
};

initHome();
