# Hearthstone Battlegrounds Browser

A lightweight Hearthstone Battlegrounds browser with English and Japanese cards shown side by side, using a tiny local proxy for Blizzard's official Battlegrounds API.

## Features

- English and Japanese Battlegrounds images for the same card
- English and Japanese card text side by side
- Direct links to the official Blizzard English and Japanese card pages
- Search by name, text, type, or card ID
- Filter by type and Tavern Tier
- Pagination so the browser stays responsive while exploring thousands of cards

## Data Sources

- English cards: `https://hearthstone.blizzard.com/en-us/api/cards?gameMode=battlegrounds`
- Japanese cards: `https://hearthstone.blizzard.com/ja-jp/api/cards?gameMode=battlegrounds`
- Official pages: `https://hearthstone.blizzard.com/{locale}/battlegrounds/{slug}`

## Usage

1. Open `index.html` in your browser.
2. Start the included local proxy server:

```powershell
cd path\to\hearthstone
python server.py
```

3. Open `http://127.0.0.1:8000` in your browser.

## Notes

- The app proxies Blizzard API requests through `server.py` so browser CORS restrictions do not block loading.
- The app pages through Blizzard's official Battlegrounds API and merges cards by shared card ID.
- Card images also come from Blizzard's official localized payload, so the English and Japanese views stay aligned with the live site.
