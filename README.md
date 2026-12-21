# MacroLog

A responsive calorie and protein food journal with the approved black, lime and steel gym aesthetic. GitHub Pages serves the static frontend, and Supabase provides email/password authentication and a private database for each user.

## Files

| File | Purpose |
| --- | --- |
| index.html | Dashboard, saved meals, history, settings, login, and meal editor |
| style.css | Responsive dark gym theme and layout |
| script.js | Interface, date navigation, food logging, templates, auth, backups and history |
| nutrition.js | Approximate food lookup and natural-language quantity parser |
| storage.js | Supabase and local-preview data adapters |
| config.js | Public Supabase project URL and publishable key |
| supabase.sql | Tables, constraints, indexes, privileges and row-level security policies |
| assets/ | Original generated gym banner, meal photography, site icon |
| tests/ | Automated local tests for estimates and storage validation |
| .nojekyll | Ensures GitHub Pages serves the static files directly |

## 1. Preview the app before configuring Supabase

Unzip the project. Open `index.html` in a browser or start a local development server from the folder:

```sh
python3 -m http.server 8000
```

Visit `http://localhost:8000`. With the placeholders in `config.js`, MacroLog runs in preview mode using local browser storage. This mode doesn't require Supabase or an account. No sample food entries are added; the three starter meals are just reusable examples.

## 2. Set up your Supabase project

1. Create a new project at https://supabase.com/dashboard.
2. Open the SQL Editor, create a new query, paste all of `supabase.sql`, and run it. This creates two tables: `macrolog_entries` and `macrolog_saved_meals`.
3. Confirm that Row Level Security (RLS) is enabled on both tables. The supplied policies restrict SELECT, INSERT, UPDATE and DELETE to a user's own rows; anonymous access is revoked.
4. In the project's Connect dialog or Settings > API Keys, get your project URL and **publishable key** (starts with `sb_publishable_`). A legacy `anon` key is also supported.
5. Replace the two placeholder strings inside `config.js` with those values.

Example (these are placeholders, not credentials):

```js
window.MACROLOG_CONFIG = Object.freeze({
  SUPABASE_URL: "https://your-project-ref.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_your_public_key"
});
```

**Never put a Supabase secret key, service_role key, database password or other secret in this repository.** The publishable key is specifically intended for a public frontend. Authentication and RLS restrict data access. The app rejects secret and service_role keys, but that does not make publishing them safe.

6. In Authentication, make sure the email/password provider is enabled. Email confirmation can remain on. Do not disable it just to bypass the confirmation flow.
7. Set Authentication > URL Configuration > Site URL to the final GitHub Pages URL (step 3 below). Add the exact final URL to the Redirect URLs allowlist as well. For local development, add `http://localhost:8000/`. Confirmation and password-reset emails should redirect back to MacroLog.
8. Sign up in the app, confirm the email if requested, and sign in. For a strictly personal installation, you can disable new public signups **after** creating and confirming your own account, while retaining email/password login. Use your Supabase project's normal auth settings.

If you're deploying under a repository path, include the trailing slash, e.g. `https://YOUR_USERNAME.github.io/macrolog/`.

## 3. Deploy using GitHub Pages

1. Create a repository named `macrolog` (or any name you prefer) on GitHub.
2. Upload **the contents** of the MacroLog folder into the repository root, including the `assets/` directory and `.nojekyll`. Do not upload the ZIP as the website itself. Your repository should have `index.html` directly in its root.
3. Commit and push to your `main` branch.
4. Open the repository's Settings > Pages.
5. Under Build and deployment, choose **Deploy from a branch**, select `main`, `/(root)`, and Save.
6. Open the deployed GitHub Pages URL after deployment completes.
7. Update Supabase's Site URL and allowed Redirect URLs to the precise deployed URL, if you haven't done so already.

GitHub Pages publishes the frontend as a static website. The frontend/source may be publicly accessible; the food journal itself requires Supabase authentication when configured. Do not commit private journal backups or API secrets. No npm build or server hosting is required.

## 4. Use on your iPhone

Open the deployed URL in Safari. Use the Share menu and Add to Home Screen to access MacroLog quickly. Tap the food input and dictate with the iPhone keyboard's microphone, or use the in-app microphone where browser speech recognition is supported. Browser speech recognition availability and processing depend on your browser; estimations themselves run locally.

## Logging food

* Quick Log: type or dictate a meal, then tap Estimate meal and review the itemized values. Use gram quantities, and specify raw/cooked when relevant.
* Example: `250g raw chicken, 200g cooked rice and 100g dahi`.
* Added oils, sauces, brand differences, and recipe composition can change nutrition considerably. Unrecognized ingredients are flagged rather than silently counted as zero.
* Manual Add: enter a meal's known calories and protein from a package label or recipe.
* One-tap meals: the three examples can be logged unchanged or customized. Your custom saved meals appear first on the dashboard. Edit/delete entries and view past days using the date selector.
* History: switch between calories and protein, or open any recorded day.
* Backup: export CSV or JSON. Import an existing MacroLog JSON backup in Settings. Both the earlier version-1 journal export and this version's version-2 export are supported. Import is additive, so avoid importing the same backup twice.

## Cloud data and verification

A configured installation writes directly to Supabase as the signed-in user. It reads fresh data on sign-in, manual Refresh and when returning to the tab. It does not upload preview-mode data automatically. To move previous local data, export a JSON backup from the old browser/app, then import it after signing into this app.

Run these checks in your configured project before relying on it:

1. In a browser, sign in as account A, add a test entry and a saved meal, and refresh. Verify both remain.
2. Open the same deployment in another browser/device, sign in as A, and verify the two records. Edit and delete a test record and refresh the other device.
3. Open a separate browser/private session, sign in as account B, and verify A's records are absent. Add a B record and verify it does not appear in A's journal.
4. Sign out. Verify the food journal is not visible and that unauthenticated API requests to the two tables cannot read or write records.
5. Test password reset and email confirmation redirects using your exact deployed URL.
6. Check Settings export and import on a small non-sensitive test file. Delete test entries when done.

Supabase credentials were not supplied, so the project was not connected to a live database or deployed to your GitHub account during creation.

## Scope and limitations

* The quick estimator is a built-in food/quantity lookup, not a live LLM. It is designed for common foods and portions; it cannot reliably estimate every recipe or restaurant dish. Nutrition is approximate; use labels and measured ingredients for accuracy.
* Automatic food-photo recognition is not included. The gym graphics and meal photos are interface artwork, not a photo-identification system.
* Cloud sync requires internet access and correctly configured Supabase auth, tables and RLS. There is no automatic offline-to-cloud queue.
* The app tracks intake only; it does not prescribe calorie or protein targets.
* The starter meals are illustrative. Logs begin empty.
* The frontend imports Supabase JS v2 from its official documented CDN distribution only in configured cloud mode. This is the one external runtime library.

## Tests

Run `node tests/nutrition.test.js` and `node tests/storage.test.js` from the project folder. They require no packages or Supabase project. Browser functionality can be exercised in preview mode. The cloud integration needs the deployment verification above.

## Reference documentation

* Supabase JavaScript installation: https://supabase.com/docs/reference/javascript/installing
* API keys: https://supabase.com/docs/guides/getting-started/api-keys
* Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
* Email/password sign in: https://supabase.com/docs/reference/javascript/auth-signinwithpassword
* GitHub Pages deployment: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
* Nutrition value reference: https://fdc.nal.usda.gov/
