# Hearthstone Card Browser

A lightweight Hearthstone English/Japanese card browser that loads card data dynamically from HearthstoneJSON.

## Features

- English and Japanese collectible card text side by side
- Search by card name, text, type, or set
- Filter by card type, rarity, and cost
- Sort cards by name, cost, type, or set
- Works with current Hearthstone data from HearthstoneJSON

## Usage

1. Open `index.html` in your browser.
2. If your browser blocks local fetch requests, run a local static server instead:

```powershell
cd path\to\hearthstone
python -m http.server 8000
```

3. Open `http://localhost:8000` in your browser.

## Notes

- The browser fetches JSON data from `https://api.hearthstonejson.com/v1/latest/enUS/cards.collectible.json` and `https://api.hearthstonejson.com/v1/latest/jaJP/cards.collectible.json`.
- If you want to extend this project later, you can add card images, more filtering, or a small local server.
