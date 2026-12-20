# Foodie

Ek simple food delivery app. Menu Supabase se aata hai, order Supabase me save hota hai.

- **Live:** https://devgolukr.github.io/foodie/
- **Stack:** plain HTML/CSS/JS (no build step) + Supabase JS client

## Kaise chalta hai

| File | Kaam |
|---|---|
| `index.html` | Page ka structure |
| `styles.css` | Saara design, mobile bottom-sheet cart bhi |
| `app.js` | Menu load, cart, order place |
| `config.js` | Supabase URL + publishable key |

## Database

Teen tables (RLS on):

- `dishes` — menu. Sirf read, sabke liye khula.
- `orders` — guest insert allowed, read nahi (koi doosre ka order nahi dekh sakta).
- `order_items` — guest insert allowed, read nahi.

Order ka id client banata hai (`crypto.randomUUID()`), isliye insert ke baad row wapas padhne ki zarurat nahi padti.

## Local par chalana

```bash
python3 -m http.server 8000
# phir http://localhost:8000
```

`file://` se nahi chalega — ES module aur `crypto.randomUUID()` ko proper origin chahiye.

## Publishable key public kyun hai

`sb_publishable_...` key browser me daalne ke liye hi banti hai. Asli suraksha Row Level Security policies se aati hai, key se nahi.
