const EN_URL = 'https://api.hearthstonejson.com/v1/latest/enUS/cards.collectible.json';
const JP_URL = 'https://api.hearthstonejson.com/v1/latest/jaJP/cards.collectible.json';
const allowedCardTags = ['b', 'i', 'br', 'strong', 'em'];

const searchInput = document.getElementById('searchInput');
const typeFilter = document.getElementById('typeFilter');
const rarityFilter = document.getElementById('rarityFilter');
const costFilter = document.getElementById('costFilter');
const sortSelect = document.getElementById('sortSelect');
const reloadButton = document.getElementById('reloadButton');
const statusMessage = document.getElementById('statusMessage');
const resultCount = document.getElementById('resultCount');
const resultsContainer = document.getElementById('resultsContainer');

let allCards = [];

async function fetchCards() {
  statusMessage.textContent = 'Loading Hearthstone cards...';
  resultsContainer.innerHTML = '';

  try {
    const [enResponse, jpResponse] = await Promise.all([
      fetch(EN_URL),
      fetch(JP_URL)
    ]);

    if (!enResponse.ok || !jpResponse.ok) {
      throw new Error('Failed to load card data. Try again later.');
    }

    const [enCards, jpCards] = await Promise.all([
      enResponse.json(),
      jpResponse.json()
    ]);

    const jpMap = new Map(jpCards.map((card) => [card.id, card]));

    allCards = enCards.map((enCard) => {
      const jpCard = jpMap.get(enCard.id) || {};
      return {
        id: enCard.id,
        name: enCard.name || '',
        jpName: jpCard.name || 'N/A',
        type: enCard.type || 'Unknown',
        rarity: enCard.rarity || 'Unknown',
        set: enCard.cardSet || 'Unknown',
        cost: typeof enCard.cost === 'number' ? enCard.cost : null,
        attack: enCard.attack ?? null,
        health: enCard.health ?? enCard.durability ?? null,
        text: enCard.text || '',
        jpText: jpCard.text || 'N/A'
      };
    });

    statusMessage.textContent = 'Cards loaded successfully.';
    applyFilters();
  } catch (error) {
    statusMessage.textContent = error.message;
    console.error(error);
  }
}

function applyFilters() {
  const search = searchInput.value.trim().toLowerCase();
  const type = typeFilter.value;
  const rarity = rarityFilter.value;
  const cost = costFilter.value;
  const sort = sortSelect.value;

  const filtered = allCards
    .filter((card) => {
      const combinedText = [card.name, card.jpName, card.type, card.text, card.jpText, card.set]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = combinedText.includes(search);
      const matchesType = type === 'all' || card.type === type;
      const matchesRarity = rarity === 'all' || card.rarity === rarity;
      const matchesCost = cost === 'all'
        || (cost === '10+' ? card.cost >= 10 : card.cost === Number(cost));

      return matchesSearch && matchesType && matchesRarity && matchesCost;
    });

  const sorted = filtered.sort((a, b) => {
    if (sort === 'cost') {
      return (a.cost ?? 999) - (b.cost ?? 999) || a.name.localeCompare(b.name);
    }
    if (sort === 'type') {
      return a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
    }
    if (sort === 'set') {
      return a.set.localeCompare(b.set) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });

  renderCards(sorted);
}

function renderCards(cards) {
  resultCount.textContent = `${cards.length.toLocaleString()} cards shown`;

  if (cards.length === 0) {
    resultsContainer.innerHTML = '<div class="card-row"><div class="card-panel"><p>No cards matched your filters.</p></div></div>';
    return;
  }

  const rows = cards.map(renderRow);
  resultsContainer.innerHTML = rows.join('');
}

function renderRow(card) {
  return `
    <div class="card-row">
      ${renderPanel(card, card.name, card.text)}
      ${renderPanel(card, card.jpName, card.jpText)}
    </div>
  `;
}

function renderPanel(card, title, text) {
  return `
    <article class="card-panel">
      <header>
        <h2>${escapeHtml(title)}</h2>
        <div class="meta">${escapeHtml(card.type)} · ${escapeHtml(card.rarity)} · ${escapeHtml(card.cost !== null ? card.cost : '—')}</div>
      </header>
      <div class="meta">Set: ${escapeHtml(card.set)} · Attack: ${escapeHtml(card.attack !== null ? card.attack : '—')} · Health/Durability: ${escapeHtml(card.health !== null ? card.health : '—')}</div>
      <div class="text">${renderCardText(text)}</div>
    </article>
  `;
}

function renderCardText(value) {
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: allowedCardTags,
    ALLOWED_ATTR: []
  });
}

function escapeHtml(value) {
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: []
  });
}

searchInput.addEventListener('input', applyFilters);
typeFilter.addEventListener('change', applyFilters);
rarityFilter.addEventListener('change', applyFilters);
costFilter.addEventListener('change', applyFilters);
sortSelect.addEventListener('change', applyFilters);

reloadButton.addEventListener('click', fetchCards);
fetchCards();
