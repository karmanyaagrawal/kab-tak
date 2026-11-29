# Deploying Kab Tak? to AWS (console only, about 45 minutes)

Everything here is done by clicking in the AWS Console. No CLI needed. Use the **Asia Pacific (Sydney) ap-southeast-2** region for every step. New accounts on the AWS Free plan are locked to one region (ours is Sydney); other regions need a paid plan, so don't upgrade.

Order matters: **frontend first** (you get a live URL in 10 minutes, which is your safety net), then the backend.

## 0. Before you start

- Sign up at https://aws.amazon.com with the new **Free plan** (no card needed for most new customers). If AWS asks one teammate for a card, stop and use another teammate's account. See the risks table in our plan.
- Put this repo on GitHub as a **public** repository.
- **Billing → Budgets → Create budget → Zero spend budget** (or a $1 monthly cost budget) with your email. Do this first.

## 1. Frontend on AWS Amplify Hosting (10 min)

1. Open **AWS Amplify** → **Create new app** → **GitHub** → authorise → pick the repo and the `main` branch.
2. Amplify detects `amplify.yml`. Check that the build settings show `baseDirectory: frontend`. Leave everything else as default.
3. **Save and deploy**. After 1 to 2 minutes you get a URL like `https://main.d1abc2xyz.amplifyapp.com`. Open it and try a sample case.
4. Security headers: Amplify reads `customHttp.yml` from the repo root automatically. To check, open the site, press F12 → Network → click the page → Response Headers should include `content-security-policy`.

At this point the app fully works in **browser-only mode**: cases save in the user's browser. If the backend steps go wrong, you can submit this.

## 2. Database: DynamoDB table (5 min)

1. Open **DynamoDB** → **Create table**.
2. Table name `kabtak-cases`, partition key `id` (String). No sort key.
3. Table settings: **Customize** → Capacity mode **On-demand**. Create.
4. Open the table → **Additional settings** → **Time to Live (TTL)** → Turn on → attribute name `expiresAt`. This deletes old cases automatically.
5. Copy the table **ARN** from the Overview tab (it looks like `arn:aws:dynamodb:ap-southeast-2:123456789012:table/kabtak-cases`).

## 3. API: Lambda function with a Function URL (15 min)

1. Open **Lambda** → **Create function** → Author from scratch.
   - Name `kabtak-api`, Runtime **Node.js 22.x**, Architecture **arm64**.
   - Execution role: **Create a new role with basic Lambda permissions**. Create.
2. In the **Code** tab, rename `index.mjs` if needed so the file is called `index.mjs`, delete its contents, paste all of `backend/lambda/index.mjs`, then click **Deploy**. Handler stays `index.handler`.
3. **Configuration → General configuration → Edit**: Memory `128 MB`, Timeout `5 sec`.
4. **Configuration → Environment variables → Edit → Add**: `TABLE_NAME` = `kabtak-cases`.
5. **Configuration → Permissions** → click the role name (opens IAM) → **Add permissions → Create inline policy → JSON**, paste this with your table ARN, name it `kabtak-table-access`:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:Scan"],
       "Resource": "PASTE-YOUR-TABLE-ARN-HERE"
     }]
   }
   ```
   This lets the function touch only this one table, and only these five actions (Scan is for the anonymous totals on the Impact page).
6. Back in Lambda: **Configuration → Function URL → Create function URL**.
   - Auth type **NONE** (the app has no logins; edit/delete are protected by the per-case token).
   - Tick **Configure cross-origin resource sharing (CORS)**:
     - Allow origin: your Amplify URL exactly, e.g. `https://main.d1abc2xyz.amplifyapp.com` (no trailing slash)
     - Allow methods: `GET, POST, PUT, DELETE`
     - Allow headers: `content-type, x-case-token`
     - Max age: `3600`
   - Save. Copy the Function URL, e.g. `https://abc123.lambda-url.ap-southeast-2.on.aws/`.
7. Quick test in a terminal (optional):
   ```bash
   curl -X POST https://abc123.lambda-url.ap-southeast-2.on.aws/case \
     -H 'content-type: application/json' \
     -d '{"type":"udid","fields":{"authority":"Test","applicationDate":"2026-06-01","udidStatus":"none"}}'
   ```
   You should get `{"id":"...","token":"..."}`.

## 4. Connect the frontend to the API (2 min)

1. Edit `frontend/js/config.js`: set `API_BASE` to the Function URL **without** the trailing slash.
2. Commit and push. Amplify redeploys automatically in about a minute.
3. Open the site, create a sample case, click **Save and get a private link**, then open that link on your phone. It should show the same case.

## 5. Before you submit

- [ ] Sample cases work on the live URL, on a phone too
- [ ] A saved link opens on a second device
- [ ] Budget alert is set
- [ ] Lambda → Monitor → CloudWatch logs show only lines like `{"route":"POST /case","status":201}`, with no personal data
- [ ] `config.js` contains only the Function URL (it's public anyway; there are no secrets in this repo)

## If something breaks

| Symptom | Fix |
| --- | --- |
| "Can't reach the Kab Tak? server" | CORS origin doesn't match exactly. Check `https://`, no trailing slash, same branch URL. |
| Browser console shows a CSP error for the API | Your Lambda is not in ap-southeast-2. Change the `connect-src` host in `customHttp.yml`. |
| Save returns a 500 error | The table name env var or the IAM inline policy ARN is wrong. Check the CloudWatch log for `AccessDeniedException`. |
| Amplify asks for a payment method | Deploy the `frontend/` folder to S3 static website hosting instead, or use Amplify's "Deploy without Git" (drag and drop a zip of the `frontend` folder). |

## Costs

The app's design keeps usage tiny: one Lambda call per save/open, single-item DynamoDB reads and writes, and static files. On the Free plan nothing is billed unless you upgrade the account. The Free plan and its credits end 6 months after sign-up; decide after the finals whether to upgrade or move.
