# Dukaan — Vercel deployment package

This is a static frontend for the e-commerce order system.

## Files
- `index.html` — app shell and navigation
- `style.css` — responsive dashboard and storefront styling
- `app.js` — product, cart, checkout, payment-demo, stock and order logic
- `vercel.json` — Vercel static-site configuration

## Deploy to Vercel
1. Extract this ZIP.
2. Upload the extracted project to a GitHub repository.
3. In Vercel, choose **Add New → Project** and import that repository.
4. Framework Preset: **Other**.
5. Build Command: leave empty.
6. Output Directory: `.` (project root).
7. Click **Deploy**.

You can also use Vercel CLI from this folder:
```bash
npm i -g vercel
vercel
```

## Important limitations
- This is a browser-only demo. Data is saved in the current browser using `localStorage`.
- It has no shared database, user authentication, server-side API, or real payment gateway.
- A different browser/device will not see the same products, cart, or orders.
- Card and EasyPaisa details are only format-validated for demonstration; no money is charged.
- Do not enter real card details.

For a production store, add a backend/API, database (for example PostgreSQL or Supabase), authentication, server-side stock validation, and a legitimate payment-provider integration.
