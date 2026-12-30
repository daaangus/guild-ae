# guild-ae

Shared Astro Empires tools for one guild. The page is static and runs on GitHub Pages from the main branch. Logins (Discord) and data live in Supabase.

- `db/setup.sql`: tables and access rules. Run it in Supabase's SQL Editor. It is safe to run again.
- `db/make-owner.sql`: run once, after the owner's first sign-in.
- `js/config.js`: the Supabase address and publishable key. Both are public values. Never put a secret key in this repository.
- `test/`: checks of the access rules and screens against a local Postgres database.

Never commit guild data, a Supabase secret key or a Discord client secret.
