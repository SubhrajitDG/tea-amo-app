# Tea Amo Recipes

Tablet PWA (Vite + Preact). Recipes load from Supabase and are cached on the device for offline use.

    npm install
    cp .env.example .env.local   # fill VITE_SUPABASE_URL and VITE_SUPABASE_KEY (publishable key)
    npm run dev
    npm run build                # output: dist/

Cloudflare Pages: build command `npm run build`, output `dist`, env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

Database schema: `supabase/migrations/`.
