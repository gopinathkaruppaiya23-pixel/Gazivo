# Sapiora

Founder and CEO: **Narendran**

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/gopinathkaruppaiya23-pixel/sapiora)

A website, an installable web app and an Android app, all running from one small server. Answers come from Claude through the Anthropic API.

| Part | Where |
|---|---|
| Website for visitors and Google | `/` (`public/home.html`) |
| The app | `/app` (`public/index.html`, `app.js`) |
| Privacy policy | `/privacy` |
| What the assistant is told | `prompts.js` |
| Server, limits and spending cap | `server.js` |
| Android project | `android/` |

## Free website (no server or key)
`docs/` is a website whose buttons open Sapiora inside Claude. It is live at https://gopinathkaruppaiya23-pixel.github.io/sapiora/ from the `gh-pages` branch. After changing `docs/`, publish it with `git subtree push --prefix docs origin gh-pages`, or copy the files to that branch.

## 1. Run it on your computer
Needs Node.js 20 or later.

    npm install
    npm test                     # free: uses a pretend Claude
    ant auth login               # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
    npm start

Open http://localhost:3000

## 2. Put it on the internet
1. In the Claude Console (platform.claude.com), add credit, create an API key and **set a monthly spend limit**. That limit is your real safety net; `DAILY_BUDGET_USD` is the second one.
2. Put this folder in a private GitHub repository.
3. On Render, choose **New > Blueprint** and pick the repository; `render.yaml` fills in the rest and asks for your key and contact email. On any other host that runs Docker or Node.js, create a web service and add the settings from `.env.example`.
4. Open `/healthz` to check that it runs, then `/privacy` to check your contact details.

Feedback and today's spending are kept in `DATA_DIR`. Without a permanent disk they are lost when the host restarts, and the daily budget starts again.

## 3. Let Google find it
Use your own domain, set `SITE_URL`, then add the site in Google Search Console (HTML tag method). Put the code in `GOOGLE_SITE_VERIFICATION`, verify, and submit `/sitemap.xml`. It can take days or weeks to appear, and nobody can guarantee a position.

## 4. Read feedback

    curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" https://YOUR-SITE/api/admin

## 5. Android app
Do this after step 2, because the app opens your website.

1. In `android/gradle.properties`, set `sapioraHost` and choose `sapioraAppId`.
2. Create a signing key once and back it up safely:
   `keytool -genkeypair -keystore sapiora.jks -alias sapiora -keyalg RSA -keysize 2048 -validity 10000`
3. Set `KEYSTORE_FILE` and `KEYSTORE_PASSWORD`, then run `gradle bundleRelease` in `android/` (Gradle 8.13 or later 8.x, Java 17, Android SDK 36).
4. Set `ANDROID_SHA256` on the server to the app signing fingerprint shown in Play Console, so the app opens full screen without a browser bar.

## 6. Google Play listing
Everything to paste or upload is in `store/`.

## 7. Sign in with Google (optional)
In Google Cloud Console, set up the consent screen, then create an OAuth client of type **Web application**. Add your site address (no path) under **Authorized JavaScript origins**. Put the client ID in `GOOGLE_CLIENT_ID`. No client secret is needed. People can still use Sapiora without signing in.

## 8. Chrome extension
It works straight away with Sapiora inside Claude: people copy the text and paste it. When your site is live, set `SITE` in `extension/config.js` and the text goes in by itself. To try it, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick the `extension` folder. To publish it, zip the contents of that folder and upload it to the Chrome Web Store. Listing text is in `store/listing.md`.

## Costs
People choose a version at the top of the app. Prices per million tokens (input / output), December 2026:

| Version | Model | Price | Default limit |
|---|---|---|---|
| Fast | Claude Haiku 5.5 | $0.10 / $0.50, up to 100,000 tokens | 20 a day |
| Balanced | Claude Sonnet 5.6 | $2 / $10 | 5 a day |
| Best | Claude Opus 5.6 | $4 / $20 | 3 a day |

Change the limits with `FAST_LIMIT`, `BALANCED_LIMIT` and `BEST_LIMIT`; 0 hides a version. All versions share `DAILY_BUDGET_USD`. Web searches cost extra. Claude Opus 5.6 needs 30-day data retention at Anthropic.
