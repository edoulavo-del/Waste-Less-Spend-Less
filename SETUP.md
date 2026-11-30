# Setup guide: put the site online, then turn on accounts and safe payments

You do **not** need to be a developer. Every step below is clicking and pasting. Do them in order, and stop at any point: the site keeps working in "demo mode" until each piece is filled in.

Your site address will be: `https://edoulavo-del.github.io/Waste-Less-Spend-Less/`

| What | Needed for | Cost |
|---|---|---|
| **Step 1** GitHub Pages | The site being online with real page addresses | Free |
| **Step 2** Stripe payment links | Taking real payments | Stripe's fee on each sale |
| **Step 3** Supabase project | Sign-in, saved progress on every device, checked purchases | Free plan is enough to start |
| **Step 4** Payment confirmation function | Adding spins and access only after Stripe confirms the payment | Free |

Steps 3 and 4 are optional. Without them, the site still works, and spin packs are added when the buyer comes back from the payment page on the same device (the older, less safe way).

---

## Step 1. Publish the site (GitHub Pages)

1. Open your repository on GitHub, then **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
3. Wait about a minute and open the site address above.

## Step 2. Create your Stripe payment links

In Stripe, go to **Payment Links → New** and create five links (start in **Test mode**; see Step 6):

| Product | Suggested price (before 15% tax) | After payment, send the buyer to |
|---|---|---|
| Coach plan | 9.99 CAD | `https://edoulavo-del.github.io/Waste-Less-Spend-Less/premium.html#paid-coach` |
| Family Savings Toolkit | 19.99 CAD | `https://edoulavo-del.github.io/Waste-Less-Spend-Less/premium.html#paid-toolkit` |
| Mini pack (5 spins) | 1.99 CAD | `https://edoulavo-del.github.io/Waste-Less-Spend-Less/collection.html#paid-pack5` |
| Family pack (15 spins) | 4.99 CAD | `https://edoulavo-del.github.io/Waste-Less-Spend-Less/collection.html#paid-pack15` |
| Mega pack (40 spins) | 9.99 CAD | `https://edoulavo-del.github.io/Waste-Less-Spend-Less/collection.html#paid-pack40` |

For each link: turn on **Collect tax automatically** (or add your tax rate), and under **After payment** choose **Don't show confirmation page → Redirect customers to your website** and paste the address from the table.

Then open `config.js` on GitHub (click the file, then the pencil icon) and paste each link between the quotes, for example `pack5: {CAD:'https://buy.stripe.com/xxxx', USD:''}`. Save ("Commit changes"). The site updates within a minute.

## Step 3. Create your Supabase project (accounts and saved progress)

1. Go to **supabase.com**, create a free account, then **New project**. Pick a strong database password (you will not need it again) and a region close to your visitors (for Canada: **Canada (Central)** if offered).
2. Open **SQL Editor → New query**. Open the file `backend/supabase/schema.sql` from this repository, copy everything, paste it, and press **Run**. It should say "Success".
3. Open **Authentication → Sign In / Providers** and make sure **Email** is on. Leave "Allow new users to sign up" on.
4. **Sign-in emails.** Supabase's built-in email sender can only use its default email, which contains a **link** (no code). The site accepts that link: the person taps it and is signed in. To show a **code** instead (better for a site installed on a phone's home screen), first connect your own sender (item 6 below). Then open **Authentication → Emails → Templates**, and in both **Confirm sign up** and **Magic link or OTP** replace the body with:

   ```html
   <h2>Your sign-in code</h2>
   <p>Enter this code on the Waste Less. Spend Less. site:</p>
   <p style="font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
   <p>It works once and expires soon. If you did not ask for it, ignore this email.</p>
   ```
5. Open **Authentication → URL Configuration**. Set **Site URL** to your site address from the top of this page (including the folder name, for example `https://NAME.github.io/REPO-NAME/`; the letters must match exactly, capitals included). Then press **Add URL** under **Redirect URLs** and add the same address followed by `**`, for example `https://NAME.github.io/REPO-NAME/**`, and save. Without this, a tap on the emailed link can land on a "404" page.
6. **Required for real customers:** Supabase's built-in email sender only emails people who are members of your Supabase organization, and only a couple of emails per hour. That is enough for you to test, but not for customers. Under **Authentication → Emails → SMTP Settings**, connect a sending service (for example Brevo or Resend) so sign-in emails reach anyone. You will need to verify a sender address (or a domain) with that service.
7. Open **Project Settings → API Keys**. Copy the **Project URL** (it is on the home page of the project, `https://….supabase.co`) and the **Publishable key** (starts with `sb_publishable_`; it is meant to be public). Paste them into `config.js`:

   ```js
   cloud:{url:'https://YOUR-PROJECT.supabase.co', anonKey:'YOUR-ANON-KEY'}
   ```
   Never paste a **secret** key (`sb_secret_…`) or the **service_role** key anywhere in the site.

### Step 3a (optional, free, no domain needed): the "Continue with Google" button

Use this when you do not have your own email service yet, or as a second way to sign in. Nobody receives an email: Google confirms who the person is.

1. Go to **console.cloud.google.com** (signed in with your Google account). Create a **New project**, then open **Google Auth Platform → Get started**. Fill in the app name (people see it when signing in), your email as support and contact email, choose **External**, accept Google's data policy and press **Create**.
2. Open **Google Auth Platform → Clients → Create client**. Type **Web application**, any name, and under **Authorized redirect URIs** paste the **Callback URL** shown in Supabase under **Authentication → Sign In / Providers → Google** (it ends in `/auth/v1/callback`). Create it. Google shows a **Client ID** and a **Client secret**. The secret is shown only once; if you lose it, open the client, press the **ⓘ** (Additional information) icon and use **Add secret**.
3. In Supabase, open **Authentication → Sign In / Providers → Google**, turn **Enable Sign in with Google** on, paste the **Client ID** and the **Client secret**, and press **Save**.
4. **Who can sign in.** A new Google app starts in **Test** mode: only the Google accounts you list under **Google Auth Platform → Audience → Test users** (up to 100) can sign in, and you add yourself there. To let anyone with a Google account sign in, press **Publish app**. Google only allows this once **Branding** has a home page address and a privacy policy address on a domain you own; a `github.io` address is refused. So, until you have your own domain, keep Test mode and list the people you want to allow. With a domain, fill in **Branding** (home page, `privacy.html`, `terms.html`, and the domain under Authorized domains), then publish.
5. In `config.js`, set `google:true` inside `cloud:{…}` and commit. A "Continue with Google" button now appears in the sign-in window.

The secret never goes in `config.js` or anywhere in this repository.

At this point sign-in and saved progress work. Test it: open the site, press **Sign in**, enter your email, then tap the link (or enter the code) in the email you receive.

## Step 4. Deploy the payment confirmation function

This is what lets the site add spins and unlock plans **only after Stripe confirms the payment**.

1. In Supabase open **Edge Functions → Deploy a new function → Via Editor**. Name it exactly `stripe-webhook`. Paste the whole content of `backend/supabase/functions/stripe-webhook/index.ts` and deploy.
2. Open the function's **Settings** and turn **Verify JWT with legacy secret** **off**, then press **Save changes** (Stripe cannot send a Supabase login). Everything else stays on. (The function reads Supabase's new secret key, `SUPABASE_SECRET_KEYS`, which Supabase supplies automatically; it falls back to the old `service_role` key only while a project still has one. Supabase retires the old keys in early 2027, so keep this version of the function.)
3. Open **Edge Functions → Secrets** and add two secrets:
   - `PRODUCT_MAP`: tells the function which Payment Link is which product. In Stripe, open each payment link; its address ends with `plink_...`. Write:
     ```json
     {"plink_AAA":"pack5","plink_BBB":"pack15","plink_CCC":"pack40","plink_DDD":"coach","plink_EEE":"toolkit"}
     ```
   - `STRIPE_WEBHOOK_SECRET`: you get this in the next step.
4. In Stripe open **Developers → Workbench → Webhooks → Add destination**:
   - **Events from**: *Your account*. **Payload style**: *Snapshot* (not Thin).
   - **Events**: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded` (use the **All events** tab to find them).
   - **Destination type**: *Webhook endpoint*. **Endpoint URL**: `https://YOUR-PROJECT.supabase.co/functions/v1/stripe-webhook`
   - After creating it, press the eye icon under **Signing secret** (it starts with `whsec_`), copy it, and paste it as the `STRIPE_WEBHOOK_SECRET` secret in Supabase.

## Step 5. Test with fake money

Keep Stripe in **Test mode**. On the site: sign in, open the Collection, choose **Mini pack**, answer the grown-up question, pay with test card `4242 4242 4242 4242` (any future date, any code). You come back to the site, it says "Confirming your payment…", and 5 spins appear. A second tab with the same account gets them too.

If nothing happens: in Stripe, **Developers → Webhooks →** your endpoint shows whether Stripe's message was delivered. In Supabase, **Edge Functions → stripe-webhook → Logs** shows what the function said.

## Step 6. Go live

Repeat Step 2 (the five links), the webhook in Step 4 and the `PRODUCT_MAP` / `STRIPE_WEBHOOK_SECRET` secrets with Stripe's **Live mode**, then put the live links in `config.js`. Make one small real purchase yourself and refund it from Stripe to check the whole path. A full refund marks the purchase as refunded and removes plan access at the next sync. **Spins already added are not taken back automatically**; handle refunds of used spins by hand as your refund policy describes.

---

## What this protects, and what it does not (please read)

- **Protected:** payments are matched to a signed-in account only after Stripe's confirmed message, each purchase is credited once, and a visitor cannot add paid spins just by opening a web address.
- **Not protected:** progress and spin balances live in the browser and are copied to the cloud. A technically skilled person can change their own save. That is fine for a fun collection that has no cash value, but it is why the spins are described as virtual items.
- **Paid lessons are not locked away.** The coach lesson is part of the page itself. The sign-in decides what the page shows, but a determined person can read the code. For real protection you would host the paid content behind a server.
- **Daily-spin reminders** (a notification when the free spin is ready) need a server that sends push messages. They are not part of this version. The app icon shows a badge on supported phones.
- **Supabase free projects pause** after a week without visitors. The next visit may need you to press "Restore project" in Supabase. Sign-in and saving fail quietly until then; the site itself keeps working.

## Privacy and legal

The privacy policy and terms already describe optional accounts, Supabase and Stripe. Have a lawyer review them, and the points about children, random rewards, and (if you sell to Quebec) Quebec's rules, before launch. If you collect email addresses from Canadian visitors for anything beyond sign-in codes and receipts (a newsletter, for example), you need separate consent.

## Deleting data

A signed-in person can delete their account from the sign-in window (**Sign in → Delete my account**). It removes their login and cloud save. Purchase rows stay, without the link to the person, for your tax records. To remove everything for someone yourself: Supabase **Authentication → Users → delete**, then delete their rows in **Table Editor → purchases** if the law allows.
