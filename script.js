const EN_URL = 'https://api.hearthstonejson.com/v1/latest/enUS/cards.json';
const JP_URL = 'https://api.hearthstonejson.com/v1/latest/jaJP/cards.json';
const CARD_RENDER_BASE = 'https://art.hearthstonejson.com/v1/render/latest';
const CARD_ART_BASE = 'https://art.hearthstonejson.com/v1/256x';
const allowedCardTags = ['b', 'i', 'br', 'strong', 'em'];
const renderableTypes = new Set(['HERO', 'HERO_POWER', 'LOCATION', 'MINION', 'SPELL', 'WEAPON']);
const pageSize = 36;

const searchInput = document.getElementById('searchInput');
const typeFilter = document.getElementById('typeFilter');
const tierFilter = document.getElementById('tierFilter');
const variantFilter = document.getElementById('variantFilter');
const sortSelect = document.getElementById('sortSelect');
const reloadButton = document.getElementById('reloadButton');
const statusMessage = document.getElementById('statusMessage');
const resultCount = document.getElementById('resultCount');
const pageIndicator = document.getElementById('pageIndicator');
const prevPageButton = document.getElementById('prevPageButton');
const nextPageButton = document.getElementById('nextPageButton');
const resultsContainer = document.getElementById('resultsContainer');

let allCards = [];
let currentPage = 1;

async function fetchCards() {
  statusMessage.textContent = 'Loading Battlegrounds cards and renders...';
  resultsContainer.innerHTML = '';
  resultCount.textContent = '';
  pageIndicator.textContent = 'Page 1';
  prevPageButton.disabled = true;
  nextPageButton.disabled = true;

  try {
    const [enResponse, jpResponse] = await Promise.all([fetch(EN_URL), fetch(JP_URL)]);

    if (!enResponse.ok || !jpResponse.ok) {
      throw new Error('Failed to load Battlegrounds card data. Try again later.');
    }

    const [enCards, jpCards] = await Promise.all([enResponse.json(), jpResponse.json()]);
    const jpMap = new Map(jpCards.map((card) => [card.id, card]));

    allCards = enCards
      .filter(isBattlegroundsCard)
      .map((enCard) => {
        const jpCard = jpMap.get(enCard.id) || {};
        return {
          id: enCard.id,
          name: enCard.name || '',
          jpName: jpCard.name || enCard.name || 'N/A',
          type: enCard.type || 'UNKNOWN',
          rarity: enCard.rarity || 'UNKNOWN',
          techLevel: typeof enCard.techLevel === 'number' ? enCard.techLevel : null,
          cost: typeof enCard.cost === 'number' ? enCard.cost : null,
          attack: typeof enCard.attack === 'number' ? enCard.attack : null,
          health: typeof enCard.health === 'number' ? enCard.health : (typeof enCard.durability === 'number' ? enCard.durability : null),
          text: enCard.text || '',
          jpText: jpCard.text || enCard.text || '',
          cardClass: enCard.cardClass || 'NEUTRAL',
          tribes: formatTribes(enCard),
          isGolden: isGoldenCardId(enCard.id),
          enImageUrl: `${CARD_RENDER_BASE}/enUS/256x/${enCard.id}.png`,
          jpImageUrl: `${CARD_RENDER_BASE}/jaJP/256x/${enCard.id}.png`,
          fallbackImageUrl: `${CARD_ART_BASE}/${enCard.id}.jpg`
        };
      });

    populateTypeFilter(allCards);
    currentPage = 1;
    statusMessage.textContent = 'Battlegrounds cards loaded successfully.';
    applyFilters();
  } catch (error) {
    statusMessage.textContent = error.message;
    console.error(error);
  }
}

function isBattlegroundsCard(card) {
  return card
    && card.set === 'BATTLEGROUNDS'
    && typeof card.name === 'string'
    && card.name.length > 0
    && !card.name.includes('[DNT]')
    && renderableTypes.has(card.type);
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
  const variant = variantFilter.value;
  const sort = sortSelect.value;

  const filtered = allCards
    .filter((card) => {
      const combinedText = [
        card.name,
        card.jpName,
        formatEnumLabel(card.type),
        card.text,
        card.jpText,
        card.tribes,
        card.cardClass
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = combinedText.includes(search);
      const matchesType = type === 'all' || card.type === type;
      const matchesTier = tier === 'all'
        || (tier === 'none' ? card.techLevel === null : card.techLevel === Number(tier));
      const matchesVariant = variant === 'all'
        || (variant === 'golden' ? card.isGolden : !card.isGolden);

      return matchesSearch && matchesType && matchesTier && matchesVariant;
    })
    .sort((a, b) => compareCards(a, b, sort));

  renderPage(filtered);
}

function compareCards(a, b, sort) {
  if (sort === 'tier') {
    return (a.techLevel ?? 99) - (b.techLevel ?? 99)
      || Number(b.isGolden) - Number(a.isGolden)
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
  pageIndicator.textContent = `Page ${currentPage} of ${totalPages}`;
  prevPageButton.disabled = currentPage === 1;
  nextPageButton.disabled = currentPage === totalPages;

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
        locale: 'English',
        title: card.name,
        text: card.text,
        imageUrl: card.enImageUrl
      })}
      ${renderPanel(card, {
        locale: 'Japanese',
        title: card.jpName,
        text: card.jpText,
        imageUrl: card.jpImageUrl
      })}
    </div>
  `;
}

function renderPanel(card, panel) {
  const tierValue = card.techLevel !== null ? card.techLevel : '—';
  const costValue = card.cost !== null ? card.cost : '—';
  const attackValue = card.attack !== null ? card.attack : '—';
  const healthValue = card.health !== null ? card.health : '—';
  const tribeValue = card.tribes || 'None';
  const rarityValue = formatEnumLabel(card.rarity);
  const typeValue = formatEnumLabel(card.type);
  const classValue = formatEnumLabel(card.cardClass);
  const variantValue = card.isGolden ? 'Golden' : 'Normal';

  return `
    <article class="card-panel">
      <div class="panel-label">${escapeHtml(panel.locale)}</div>
      <div class="card-visual">
        <img
          class="card-image"
          loading="lazy"
          src="${escapeAttribute(panel.imageUrl)}"
          data-fallback="${escapeAttribute(card.fallbackImageUrl)}"
          alt="${escapeAttribute(`${panel.locale} render of ${panel.title}`)}"
        />
      </div>
      <header>
        <h2>${escapeHtml(panel.title)}</h2>
        <div class="meta">${escapeHtml(typeValue)} · ${escapeHtml(rarityValue)} · ${escapeHtml(variantValue)}</div>
      </header>
      <div class="meta">Tier: ${escapeHtml(String(tierValue))} · Cost: ${escapeHtml(String(costValue))} · Class: ${escapeHtml(classValue)}</div>
      <div class="meta">Attack: ${escapeHtml(String(attackValue))} · Health: ${escapeHtml(String(healthValue))} · Tribe: ${escapeHtml(tribeValue)}</div>
      <div class="meta">Card ID: ${escapeHtml(card.id)}</div>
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
  const fallbackUrl = image.dataset.fallback;

  if (fallbackUrl && image.src !== fallbackUrl) {
    image.src = fallbackUrl;
    image.classList.add('art-fallback');
  }
}

function formatTribes(card) {
  if (Array.isArray(card.races) && card.races.length > 0) {
    return card.races.map(formatEnumLabel).join(', ');
  }

  if (typeof card.minionType === 'string' && card.minionType.length > 0) {
    return formatEnumLabel(card.minionType);
  }

  return '';
}

function isGoldenCardId(cardId) {
  return /_G(?:$|[^A-Za-z])/.test(cardId);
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
variantFilter.addEventListener('change', () => applyFilters({ resetPage: true }));
sortSelect.addEventListener('change', () => applyFilters({ resetPage: true }));

prevPageButton.addEventListener('click', () => {
  if (currentPage > 1) {
    currentPage -= 1;
    applyFilters();
  }
});

nextPageButton.addEventListener('click', () => {
  currentPage += 1;
  applyFilters();
});

reloadButton.addEventListener('click', fetchCards);
fetchCards();
