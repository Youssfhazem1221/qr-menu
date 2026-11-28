# qr-menu

A simple Arabic QR menu for restaurants. Customers scan, browse, add to cart, and send the order to the restaurant on WhatsApp — no app, no backend.

Live: https://qr-menu.egypt-food-map.workers.dev

## Links

- Menu: `/?r=<slug>` (defaults to `demo`)
- Menu for a table: `/?r=<slug>&table=5`
- Printable QR card: `/qr.html?r=<slug>`

## Add a restaurant

1. Copy `menus/demo.json` to `menus/<slug>.json` (lowercase letters, numbers, dashes).
2. Edit name, logo emoji, accent color, hours, area, delivery fee, items and prices.
3. Set `"whatsapp"` to the restaurant's number in international format, e.g. `"201001234567"`. Leave it empty for demos — the order opens WhatsApp's share sheet instead of going to a real number.
4. Set `"demo": false` to hide the demo banner.
5. Commit, push, and redeploy:

```
npx wrangler deploy
```

## Run locally

```
python -m http.server 8765
```

Then open http://127.0.0.1:8765/
