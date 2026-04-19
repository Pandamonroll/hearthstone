# Hearthstone Battlegrounds Browser

A lightweight Hearthstone Battlegrounds browser with English and Japanese card renders shown side by side.

## Features

- English and Japanese Battlegrounds card images for the same card
- English and Japanese card text side by side
- Search by name, text, tribe, or class
- Filter by type, Tavern Tier, and normal vs. golden variants
- Pagination so the browser stays responsive while exploring thousands of cards

## Data Sources

- Card data: `https://api.hearthstonejson.com/v1/latest/enUS/cards.json`
- Japanese data: `https://api.hearthstonejson.com/v1/latest/jaJP/cards.json`
- Card renders: `https://art.hearthstonejson.com/v1/render/latest/{locale}/256x/{cardId}.png`
- Fallback art: `https://art.hearthstonejson.com/v1/256x/{cardId}.jpg`

## Usage

1. Open `index.html` in your browser.
2. If your browser blocks local fetch requests, run a local static server instead:

```powershell
cd path\to\hearthstone
python -m http.server 8000
```

3. Open `http://localhost:8000` in your browser.

## Notes

- The app focuses on renderable Battlegrounds cards, such as minions, heroes, hero powers, spells, locations, and weapons.
- If a localized card render is unavailable, the app falls back to the general card art image.
- HearthstoneJSON asks high-traffic sites to re-host images instead of hotlinking them directly.
