# Kab Tak?

**"Until when?"** A free web app that tells you whether your government application is legally overdue, and writes the letter that escalates it.

Indians wait on RTI replies, disability certificates and scholarship payments that the portal only ever calls "pending". The law often sets a deadline, but nobody tells the applicant when it passed or what to do next. Kab Tak? does three things:

1. Takes 3 or 4 dates from you (when you applied, whether you've had a reply).
2. Shows today against the legal deadline, with the section of the law it comes from: *On time*, *Overdue by 18 days*, *Appeal window closes in 12 days*.
3. Writes the next letter (first appeal, second appeal, reminder, grievance or RTI application) as a PDF, and adds the next deadline to your calendar.

It is a rules engine, not a chatbot: deadlines are law, so the answer must be exact and explainable, and it costs nothing to run.

Built for Techfest 2026–27 **Campus to Cloud** (AWS × IIT Bombay). Team: **Team Kab Tak** (Team ID **TM-5C0184F01AD**, Competition ID **AWS-EB82807EDC7A**).

**Live:** https://main.d3hrc0cbkxujav.amplifyapp.com  ·  **Code:** https://github.com/karmanyaagrawal/kab-tak

> Kab Tak? gives guidance based on published rules. It is not legal advice.

## What it covers

| Process | Deadline | Source | When missed, we write |
| --- | --- | --- | --- |
| RTI reply | 30 days (48 hours for life or liberty, +5 days via an APIO) | RTI Act 2005, s.7(1), s.5(2) | First appeal (s.19(1)) |
| RTI first appeal | 30 days (45 with recorded reasons) | RTI Act 2005, s.19(6) | Second appeal (s.19(3)) |
| UDID disability certificate | 3 months | RPwD Rules 2017, Rule 18(2), as amended 2024 | Reminder, then grievance to the State Commissioner |
| Scholarship payment | No legal deadline; 60-day check-in (our guideline, labelled as such) | — | Nodal officer letter, then an RTI asking for file status |

Also:
- **Visual timeline** on every case, and a **My cases** dashboard sorted by what needs action first.
- **Works offline and installs like an app** (service worker + web manifest). Deadlines and letters work with no internet; cases saved offline stay on the device.
- **Share on WhatsApp**: send the private link to a family member or helper.
- **Public impact page**: live, anonymous totals from DynamoDB (cases tracked, how many are past their deadline, average days late), next to sourced national figures. Example cases ("Try a stuck scholarship") are saved in the browser only, so they never inflate these totals.
- **English, हिन्दी and ಕನ್ನಡ**: a language bar on every page switches the whole app (menus, forms, results, letter window, dashboard, Impact and the guide). Letters stay in English because offices accept English letters.
- **Fill in the blanks**: any missing detail in a letter (your state, the reason for a delay) can be typed in before the PDF is made.
- **"What to do next" guide**: how to send a letter with proof, the next clock to start, free legal aid (NALSA 15100), CPGRAMS, when police or court fit, staying safe from agents, and what to do if the app itself has a problem.
- **Find the office near you**: enter a PIN code and state, and the app opens Google Maps and web-search links for the offices that case needs (no office database is kept; the PIN stays on the device until a link is tapped).

Linked cases: when a scholarship is stuck, the app suggests an RTI, and one tap starts tracking that RTI's own 30-day clock.

## Architecture

```
 Browser (phone or laptop)
 ├─ index.html + js/ (static, no framework)
 │   ├─ engine.js     deadline maths, reads data/rules.json
 │   ├─ pdf.js        letters rendered to PDF in the browser (jsPDF)
 │   └─ ics.js        calendar reminder files
 │        │  HTTPS (only case type, dates, office name, status)
 ▼        ▼
 AWS Amplify Hosting ──── AWS Lambda (Function URL) ──── Amazon DynamoDB
 static site + headers     /case (CRUD), GET /stats       kabtak-cases, TTL 400 days
```

| Service | Role | Why |
| --- | --- | --- |
| AWS Amplify Hosting | Serves the static site over HTTPS, redeploys on every push, sets security headers | Live URL in minutes, no servers |
| AWS Lambda + Function URL | The whole API, one ~300-line function: case CRUD and anonymous stats (cached 5 min) | No API Gateway or server to manage; runs only when called |
| Amazon DynamoDB (on-demand) | Stores saved cases | Serverless, single-item reads and writes, built-in auto-expiry |
| CloudWatch + Budgets | Logs (route and status only) and a $1 alert | Proves the app stays at ₹0 |

The deadline maths and letters run in the browser, so the app works even with no backend (browser-only mode), and personal details never need to reach a server.

## Project layout

```
frontend/            the website Amplify serves
  index.html
  css/app.css
  js/engine.js       rules engine (pure functions, also used by tests)
  js/app.js          screens and routing
  js/store.js        saving: local + optional API
  js/i18n.js         language bar and whole-site translation
  data/ui-i18n.json  Hindi and Kannada text for every screen
  js/pdf.js, ics.js, dom.js, config.js
  sw.js, manifest.webmanifest, icons/   offline + install
  data/rules.json    every deadline, field and action: the product as data
  data/letters.json  letter templates
  data/guide.json    "what to do next" guide in en / hi / kn
  vendor/            jsPDF 2.5.2 (MIT)
  fonts/             IBM Plex Sans (SIL OFL)
backend/lambda/index.mjs   the API
dev/server.mjs       local server: same headers, real handler, in-memory DB
tests/               engine and API tests (node:test)
customHttp.yml       security headers for Amplify
amplify.yml          tells Amplify to serve frontend/ as is
docs/DEPLOY.md       step-by-step AWS setup
```

## Run it locally

Needs Node.js 20 or later. No `npm install`: there are no dependencies to install.

```bash
npm test          # 25 tests: legal edge cases, letters, API security, stats
npm run dev       # http://localhost:8080 with a local API
npm run dev -- --no-api   # browser-only mode
```

Add `?today=2026-12-15` to the URL (before the `#`) to see how a case looks on a future date.

## Screenshots

| Result with legal deadline | My cases dashboard | Offices near a PIN code |
| --- | --- | --- |
| Open the live site → "Try a stuck scholarship" | `#/cases` | Any case → "Find the office near you" |

(Screenshots are in the submission document in the team's Google Drive folder.)

## Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md). Short version: connect the GitHub repo to Amplify, create the DynamoDB table and the Lambda function in the console, then paste the Function URL into `frontend/js/config.js`.

## Adding a new process

Add an entry to `frontend/data/rules.json` (fields, start date, deadline, response, window or follow-up, actions), add its letters to `data/letters.json`, and add its allowed public fields to `SCHEMA` in `backend/lambda/index.mjs`. No other code changes. Add a test in `tests/engine.test.mjs` for its deadline.

## Security and privacy

Designed in from the start, not added at the end.

**Data minimisation**
- No accounts, no cookies, no analytics.
- Fields marked `private` in `rules.json` (application numbers, what you asked for) and the letter details (name, address, phone, email) never leave the browser. `publicFields()` strips them before saving, and the API rejects any field not on its allow-list, so personal data can't be stored even by a modified client.
- Saved cases expire 400 days after the last save (DynamoDB TTL). Users can delete earlier, and the Privacy page clears everything from the device.

**Frontend**
- All rendering uses `textContent` through a small DOM helper; there's no `innerHTML` anywhere, so user input can't run as HTML.
- Strict Content Security Policy: scripts, styles and fonts from our own origin only, no inline scripts or styles, no framing. Plus HSTS, nosniff, `Referrer-Policy: no-referrer` and a restrictive Permissions-Policy.
- Third-party code is vendored (jsPDF, the font), so no CDN can change it.
- No secrets in the repo: the Function URL in `config.js` is public by design.

**Backend**
- Strict server-side validation: allow-listed case types and fields, real calendar dates, enum values, length limits, no control characters or angle brackets, 4 KB body limit.
- Case IDs are 72 random bits. Each case gets a 192-bit edit token, returned once and stored only as a SHA-256 hash, compared in constant time. Without the token, nobody can change or delete a case.
- The token hash is never returned. Conditional writes prevent ID collisions and races.
- The Lambda role can do 5 actions on 1 table, nothing else. `/stats` returns only totals, reads only 3 attributes, and is cached for 5 minutes so it can't be used to run up database reads.
- CORS is limited to the app's own origin. Logs record route and status only.
- Errors are generic and never expose internals.

**Known limitations (honest list)**
- Anyone with a private link can read that case's dates and office name. That's the trade-off for no-login access; the link carries no personal data.
- The Function URL is public with no per-IP rate limiting, because AWS WAF isn't free. Abuse would be limited by validation, the small payload size and account-level Lambda concurrency, and caught by the budget alert. Add WAF or API Gateway throttling if this grows.
- Data on the device lives in `localStorage`, readable by anyone using the same browser profile.
- The AWS Free plan never bills, but it ends 6 months after the account was opened or when the credits run out, whichever comes first; then the account closes. The demo runs well inside that window. To keep it running longer, move to a paid plan with a budget alert, or redeploy to another free host (the frontend works on its own in browser-only mode).
- Legal rules can change and some are ambiguous (the UDID start point is flagged on screen). The app says it's guidance, not legal advice, and every rule cites its source so it can be checked.

## Team

Team Kab Tak, Ramaiah Institute of Technology, Bengaluru. Team ID TM-5C0184F01AD, Competition ID AWS-EB82807EDC7A.

## Licence

MIT for our code. jsPDF is MIT; IBM Plex Sans is under the SIL Open Font Licence (`frontend/fonts/OFL.txt`).
