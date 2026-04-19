const PAGE_SIZE = 450;
const ENGLISH = {
  siteLocale: 'en-us',
  pageBase: 'https://hearthstone.blizzard.com/en-us/battlegrounds',
  locale: 'en_US',
  label: 'English'
};
const JAPANESE = {
  siteLocale: 'ja-jp',
  pageBase: 'https://hearthstone.blizzard.com/ja-jp/battlegrounds',
  locale: 'ja_JP',
  label: 'Japanese'
};
const allowedCardTags = ['b', 'i', 'br', 'strong', 'em'];
const pageSize = 36;

const searchInput = document.getElementById('searchInput');
const typeFilter = document.getElementById('typeFilter');
const tierFilter = document.getElementById('tierFilter');
const sortSelect = document.getElementById('sortSelect');
const reloadButton = document.getElementById('reloadButton');
const statusMessage = document.getElementById('statusMessage');
const resultCount = document.getElementById('resultCount');
const pageIndicators = [...document.querySelectorAll('[data-page-indicator]')];
const prevPageButtons = [...document.querySelectorAll('[data-page-action="prev"]')];
const nextPageButtons = [...document.querySelectorAll('[data-page-action="next"]')];
const resultsContainer = document.getElementById('resultsContainer');

let allCards = [];
let currentPage = 1;

async function fetchCards() {
  statusMessage.textContent = 'Loading Battlegrounds cards from Blizzard...';
  resultsContainer.innerHTML = '';
  resultCount.textContent = '';
  setPageIndicator('Page 1');
  setPaginationDisabled(prevPageButtons, true);
  setPaginationDisabled(nextPageButtons, true);

  try {
    const [enCards, jpCards] = await Promise.all([
      fetchLocaleCards(ENGLISH),
      fetchLocaleCards(JAPANESE)
    ]);
    const enMap = new Map(enCards.map((card) => [card.id, card]));
    const jpMap = new Map(jpCards.map((card) => [card.id, card]));

    allCards = [...enMap.values()]
      .map((enCard) => normalizeCard(enCard, jpMap.get(enCard.id)))
      .filter(Boolean);

    populateTypeFilter(allCards);
    currentPage = 1;
    statusMessage.textContent = 'Battlegrounds cards loaded successfully from Blizzard.';
    applyFilters();
  } catch (error) {
    statusMessage.textContent = formatLoadError(error);
    console.error(error);
  }
}

async function fetchLocaleCards(localeConfig) {
  const firstPage = await fetchCardsPage(localeConfig, 1);
  const remainingPages = [];

  for (let page = 2; page <= (firstPage.pageCount || 1); page += 1) {
    remainingPages.push(fetchCardsPage(localeConfig, page));
  }

  const extraPages = await Promise.all(remainingPages);
  return [firstPage, ...extraPages]
    .flatMap((page) => page.cards || [])
    .filter(isBattlegroundsCard);
}

async function fetchCardsPage(localeConfig, page) {
  const url = new URL('/proxy/cards', window.location.href);
  url.searchParams.set('siteLocale', localeConfig.siteLocale);
  url.searchParams.set('gameMode', 'battlegrounds');
  url.searchParams.set('locale', localeConfig.locale);
  url.searchParams.set('pageSize', String(PAGE_SIZE));
  url.searchParams.set('page', String(page));

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Failed to load Blizzard Battlegrounds data. Try again later.');
  }

  return response.json();
}

function formatLoadError(error) {
  if (window.location.protocol === 'file:') {
    return 'This page is being opened as a local file. Run `python server.py` and open http://127.0.0.1:8000 instead.';
  }

  if (error instanceof TypeError) {
    return 'The browser could not reach the local Blizzard proxy. Start the app with `python server.py` and open http://127.0.0.1:8000.';
  }

  return error?.message || 'Failed to load Battlegrounds cards.';
}

function isBattlegroundsCard(card) {
  return Boolean(
    card
    && typeof card.id === 'number'
    && typeof card.name === 'string'
    && card.name.length > 0
    && typeof card.slug === 'string'
    && card.slug.length > 0
    && card.battlegrounds
  );
}

function normalizeCard(enCard, jpCard = {}) {
  if (!enCard) {
    return null;
  }

  return {
    id: enCard.id,
    name: enCard.name || '',
    jpName: jpCard.name || enCard.name || 'N/A',
    slug: enCard.slug || '',
    jpSlug: jpCard.slug || enCard.slug || '',
    type: inferCardType(enCard),
    techLevel: typeof enCard.battlegrounds?.tier === 'number' ? enCard.battlegrounds.tier : null,
    cost: typeof enCard.manaCost === 'number' ? enCard.manaCost : null,
    attack: typeof enCard.attack === 'number' ? enCard.attack : null,
    health: typeof enCard.health === 'number' ? enCard.health : null,
    armor: typeof enCard.armor === 'number' ? enCard.armor : null,
    text: enCard.text || '',
    jpText: jpCard.text || enCard.text || '',
    enImageUrl: pickCardImage(enCard),
    jpImageUrl: pickCardImage(jpCard) || pickCardImage(enCard),
    enPageUrl: `${ENGLISH.pageBase}/${enCard.slug}`,
    jpPageUrl: `${JAPANESE.pageBase}/${jpCard.slug || enCard.slug}`
  };
}

function pickCardImage(card) {
  if (!card) {
    return '';
  }

  return card.battlegrounds?.image || card.image || '';
}

function inferCardType(card) {
  if (card.battlegrounds?.hero || card.cardTypeId === 3) {
    return 'HERO';
  }

  if (card.battlegrounds?.quest) {
    return 'QUEST';
  }

  if (card.battlegrounds?.reward || card.cardTypeId === 40) {
    return 'REWARD';
  }

  if (card.cardTypeId === 42) {
    return 'SPELL';
  }

  return 'MINION';
}

function populateTypeFilter(cards) {
  const previousValue = typeFilter.value;
  const types = [...new Set(cards.map((card) => card.type))].sort();

  typeFilter.innerHTML = `
    <option value="all">All</option>
    ${types.map((type) => `<option value="${escapeAttribute(type)}">${escapeHtml(formatEnumLabel(type))}</option>`).join('')}
  `;

  typeFilter.value = types.includes(previousValue) ? previousValue : 'all';
}

function applyFilters({ resetPage = false } = {}) {
  if (resetPage) {
    currentPage = 1;
  }

  const search = searchInput.value.trim().toLowerCase();
  const type = typeFilter.value;
  const tier = tierFilter.value;
  const sort = sortSelect.value;

  const filtered = allCards
    .filter((card) => {
      const combinedText = [
        card.name,
        card.jpName,
        formatEnumLabel(card.type),
        card.text,
        card.jpText
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = combinedText.includes(search);
      const matchesType = type === 'all' || card.type === type;
      const matchesTier = tier === 'all'
        || (tier === 'none' ? card.techLevel === null : card.techLevel === Number(tier));

      return matchesSearch && matchesType && matchesTier;
    })
    .sort((a, b) => compareCards(a, b, sort));

  renderPage(filtered);
}

function compareCards(a, b, sort) {
  if (sort === 'tier') {
    return (a.techLevel ?? 99) - (b.techLevel ?? 99)
      || a.name.localeCompare(b.name);
  }

  if (sort === 'type') {
    return formatEnumLabel(a.type).localeCompare(formatEnumLabel(b.type))
      || (a.techLevel ?? 99) - (b.techLevel ?? 99)
      || a.name.localeCompare(b.name);
  }

  if (sort === 'attack') {
    return (b.attack ?? -1) - (a.attack ?? -1)
      || (b.health ?? -1) - (a.health ?? -1)
      || a.name.localeCompare(b.name);
  }

  return a.name.localeCompare(b.name) || (a.techLevel ?? 99) - (b.techLevel ?? 99);
}

function renderPage(cards) {
  const totalPages = Math.max(1, Math.ceil(cards.length / pageSize));
  currentPage = Math.min(currentPage, totalPages);

  const startIndex = (currentPage - 1) * pageSize;
  const pageCards = cards.slice(startIndex, startIndex + pageSize);

  resultCount.textContent = `${cards.length.toLocaleString()} cards shown`;
  setPageIndicator(`Page ${currentPage} of ${totalPages}`);
  setPaginationDisabled(prevPageButtons, currentPage === 1);
  setPaginationDisabled(nextPageButtons, currentPage === totalPages);

  if (cards.length === 0) {
    resultsContainer.innerHTML = '<div class="empty-state">No Battlegrounds cards matched your filters.</div>';
    return;
  }

  resultsContainer.innerHTML = pageCards.map(renderRow).join('');
  bindImageFallbacks();
}

function renderRow(card) {
  return `
    <div class="card-row">
      ${renderPanel(card, {
        locale: ENGLISH.label,
        title: card.name,
        text: card.text,
        imageUrl: card.enImageUrl,
        pageUrl: card.enPageUrl
      })}
      ${renderPanel(card, {
        locale: JAPANESE.label,
        title: card.jpName,
        text: card.jpText,
        imageUrl: card.jpImageUrl,
        pageUrl: card.jpPageUrl
      })}
    </div>
  `;
}

function renderPanel(card, panel) {
  const tierValue = card.techLevel !== null ? card.techLevel : '—';
  const costValue = card.cost !== null ? card.cost : '—';
  const attackValue = card.attack !== null ? card.attack : '—';
  const healthValue = card.health !== null ? card.health : '—';
  const typeValue = formatEnumLabel(card.type);
  const armorValue = card.armor !== null ? card.armor : '—';

  return `
    <article class="card-panel">
      <div class="panel-label">${escapeHtml(panel.locale)}</div>
      <div class="card-visual">
        <img
          class="card-image"
          loading="lazy"
          src="${escapeAttribute(panel.imageUrl)}"
          alt="${escapeAttribute(`${panel.locale} render of ${panel.title}`)}"
        />
      </div>
      <header>
        <h2>${escapeHtml(panel.title)}</h2>
        <div class="meta">${escapeHtml(typeValue)}</div>
      </header>
      <div class="meta">Tier: ${escapeHtml(String(tierValue))} · Cost: ${escapeHtml(String(costValue))} · Armor: ${escapeHtml(String(armorValue))}</div>
      <div class="meta">Attack: ${escapeHtml(String(attackValue))} · Health: ${escapeHtml(String(healthValue))}</div>
      <div class="meta">Card ID: ${escapeHtml(card.id)}</div>
      <div class="meta"><a class="card-link" href="${escapeAttribute(panel.pageUrl)}" target="_blank" rel="noreferrer">Open official ${escapeHtml(panel.locale)} page</a></div>
      <div class="text">${renderCardText(panel.text)}</div>
    </article>
  `;
}

function bindImageFallbacks() {
  const images = resultsContainer.querySelectorAll('.card-image');

  images.forEach((image) => {
    image.addEventListener('error', handleCardImageError, { once: true });
  });
}

function handleCardImageError(event) {
  const image = event.currentTarget;
  image.classList.add('art-fallback');
  image.alt = 'Card image unavailable';
}

function setPageIndicator(text) {
  pageIndicators.forEach((indicator) => {
    indicator.textContent = text;
  });
}

function setPaginationDisabled(buttons, disabled) {
  buttons.forEach((button) => {
    button.disabled = disabled;
  });
}

function formatEnumLabel(value) {
  return String(value || 'Unknown')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function renderCardText(value) {
  return DOMPurify.sanitize(value || '', {
    ALLOWED_TAGS: allowedCardTags,
    ALLOWED_ATTR: []
  });
}

function escapeHtml(value) {
  return DOMPurify.sanitize(String(value), {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: []
  });
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

searchInput.addEventListener('input', () => applyFilters({ resetPage: true }));
typeFilter.addEventListener('change', () => applyFilters({ resetPage: true }));
tierFilter.addEventListener('change', () => applyFilters({ resetPage: true }));
sortSelect.addEventListener('change', () => applyFilters({ resetPage: true }));

prevPageButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      applyFilters();
    }
  });
});

nextPageButtons.forEach((button) => {
  button.addEventListener('click', () => {
    currentPage += 1;
    applyFilters();
  });
});

reloadButton.addEventListener('click', fetchCards);
fetchCards();
