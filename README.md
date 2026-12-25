# Gazivo

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/gopinathkaruppaiya23-pixel/Gazivo)

A website, an installable web app and an Android app, all running from one small server. Answers come from Google's Gemini (free) or Claude (paid).

| Part | Where |
|---|---|
| Website for visitors and Google | `/` (`public/home.html`) |
| The app | `/app` (`public/index.html`, `app.js`) |
| Privacy policy | `/privacy` |
| What the assistant is told | `prompts.js` |
| Server, limits and spending cap | `server.js` |
| Android project | `android/` |

## Free website (no server or key)
`docs/` is a website whose buttons open Gazivo inside Claude. It is live at https://gopinathkaruppaiya23-pixel.github.io/Gazivo/ from the `gh-pages` branch. After changing `docs/`, publish it with `git subtree push --prefix docs origin gh-pages`, or copy the files to that branch.

## 1. Run it on your computer
Needs Node.js 22.13 or later.

    npm install
    npm test                     # free: uses a pretend Claude
    GEMINI_API_KEY=... npm start

Open http://localhost:3000

## 2. Put it on the internet, free
1. Get a free Gemini key at https://aistudio.google.com/apikey. It needs a Google account and no card.
2. Open the **Deploy to Render** button above, or in Render choose **New > Blueprint** and pick this repository. Paste the key into `GEMINI_API_KEY`, the only box.
3. Open `/app` on the address Render gives you.

What the free setup means:
- **Google's rules for the free tier**: adults only, not for people in the EEA, Switzerland or the UK, and Google may use messages and have people review them. The welcome and privacy pages say this, and the server enforces the region.
- **Shared daily limits**: each free Google model has its own. Gazivo uses Gemini Flash-Lite first and hands over to a second Flash-Lite and then Gemma when one is used up. Google shows your real limits in AI Studio. Each person gets 100 messages a day (`FREE_FAST_LIMIT`). Keep billing off on the key's project, so it can never cost money.
- **Facts are checked**: `.github/workflows/facts.yml` reads about 110 Wikipedia articles every morning and saves who holds which post, who won and who runs which company on the `facts` branch. The app reads that file, and asks Wikipedia for anything else. GitHub pauses the daily job if the repository has no activity for 60 days: press **Enable workflow** under Actions.
- **Live search** needs a free Tavily key for daily use: set `TAVILY_API_KEY` (1,000 searches a month, no card). Without it, Google's Live model is used, and its free plan allows only about 20 a day for everyone together (`search.js`, `live.js`). Google's answers are shown unchanged with their links and suggestions, and only their text is kept, as its terms ask.
- **Voice**: the app records one turn at a time, the free Gemini models write it down (`hear.js`), and the answer is read by the device, or by Gemini's voice when the device has none for the language.
- **Pictures** need a free Cloudflare account: set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (`image.js`).
- Render's free plan sleeps after 15 minutes without visitors, and forgets counts and feedback when it does.

To switch to Claude later, add `ANTHROPIC_API_KEY`, and set a monthly spend limit in the Claude Console first. Any other host that runs Docker or Node.js works too, with the settings from `.env.example`.

## 3. Let Google find it
Use your own domain, set `SITE_URL`, then add the site in Google Search Console (HTML tag method). Put the code in `GOOGLE_SITE_VERIFICATION`, verify, and submit `/sitemap.xml`. It can take days or weeks to appear, and nobody can guarantee a position.

## 4. Read feedback

    curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" https://YOUR-SITE/api/admin

## 5. Android app
Do this after step 2, because the app opens your website.

1. In `android/gradle.properties`, set `gazivoHost` and choose `gazivoAppId`.
2. Create a signing key once and back it up safely:
   `keytool -genkeypair -keystore gazivo.jks -alias gazivo -keyalg RSA -keysize 2048 -validity 10000`
3. Set `KEYSTORE_FILE` and `KEYSTORE_PASSWORD`, then run `gradle bundleRelease` in `android/` (Gradle 8.13 or later 8.x, Java 17, Android SDK 36).
4. Set `ANDROID_SHA256` on the server to the app signing fingerprint shown in Play Console, so the app opens full screen without a browser bar.

## 6. Google Play listing
Everything to paste or upload is in `store/`.

## 7. Sign in with Google (optional)
In Google Cloud Console, set up the consent screen, then create an OAuth client of type **Web application**. Add your site address (no path) under **Authorized JavaScript origins**. Put the client ID in `GOOGLE_CLIENT_ID`. No client secret is needed. People can still use Gazivo without signing in.

## 8. Chrome extension
It works straight away with Gazivo inside Claude: people copy the text and paste it. When your site is live, set `SITE` in `extension/config.js` and the text goes in by itself. To try it, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick the `extension` folder. To publish it, zip the contents of that folder and upload it to the Chrome Web Store. Listing text is in `store/listing.md`.

## Costs
People choose a version at the top of the app. Prices per million tokens (input / output), December 2026:

| Version | Model | Price | Default limit |
|---|---|---|---|
| Fast | Claude Haiku 5.5 | $0.10 / $0.50, up to 100,000 tokens | 20 a day |
| Balanced | Claude Sonnet 5.6 | $2 / $10 | 5 a day |
| Best | Claude Opus 5.6 | $4 / $20 | 3 a day |

Change the limits with `FAST_LIMIT`, `BALANCED_LIMIT` and `BEST_LIMIT`; 0 hides a version. All versions share `DAILY_BUDGET_USD`. Web searches cost extra. Claude Opus 5.6 needs 30-day data retention at Anthropic.
