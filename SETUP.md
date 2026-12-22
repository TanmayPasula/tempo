# Tempo setup

## Run it on your Mac
Double-click `Start Tempo.command`. It opens http://127.0.0.1:5173 and needs nothing installed.

Playing people, chat and the forum run in **test mode** there: the real server code runs inside your browser, and every window is its own player. Open a second window, make a second account, and play yourself. Nothing leaves your computer, and those accounts are not real ones.

To change the code you need Node 18 or newer (https://nodejs.org). In the `source` folder:

    npm install
    npm run dev        # http://127.0.0.1:5173
    npm test

## Put it online for real players
Two parts: the pages go on GitHub, and the accounts, games, chat and forum go in a Supabase database.

### 1. The database (Supabase)
1. Make a new organization and a new project at https://supabase.com/dashboard. Keep it apart from any other product.
2. Open SQL Editor. Paste and run `supabase/migrations/0001_tempo.sql`, then `supabase/migrations/0002_online.sql`.
3. In the `source` folder, send up the server:

       npm install
       npm run build:api
       npx supabase login
       npx supabase link --project-ref YOUR-PROJECT-REF
       npx supabase functions deploy api
       npx supabase secrets set SITE_ORIGIN=https://YOUR-NAME.github.io

4. Open `public/config.js` and fill in the two lines, the project URL and the publishable key (Project Settings > API). Both are meant to be public. Never put the secret or service_role key there.

From then on every copy of the site uses the real server, including the one on your Mac once it is built again.

### 2. The pages (GitHub)
1. Make a repository and upload everything in the `source` folder, with the branch named `main`.
2. In the repository: Settings > Pages > Source > **GitHub Actions**.
3. Every push now builds and publishes the site. It also rebuilds every three hours, so the news stays fresh.

### 3. Make yourself the moderator
Sign up on the live site, then run this once in the SQL Editor:

    update tempo.players set role = 'mod' where name = 'YOUR-TEMPO-NAME';

You get a Reports button in the forum. You can hide posts, pin them, and mute people. Three reports hide something until you have looked at it.

### 4. Google sign-in (optional)
Names and passwords work without this. A lost password cannot be sent to anyone, because Tempo does not ask for an email. Google sign-in solves that.
1. In https://console.cloud.google.com go to Google Auth Platform, set up the consent screen, then Clients > Create client > Web application.
   - Authorised JavaScript origins: `http://127.0.0.1:5173` and your live address.
   - Authorised redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
2. In Supabase: Authentication > Sign In / Providers > Google. Paste the client ID and secret, enable, save.
3. Authentication > URL Configuration: set Site URL to your live address and add `http://127.0.0.1:5173/**` to Redirect URLs.

## Turn on the AI coach
This is the only part that costs money to run: you pay for the model, players do not.

    npx supabase secrets set ANTHROPIC_API_KEY=...
    npx supabase functions deploy coach

`COACH_DAILY_LIMIT` (default 150 model calls per player per day; one question uses 1 to 6) and `COACH_MODEL` can be set the same way. Also set a monthly spend limit in the Anthropic Console. Without a key, or past the limit, players get the built-in coach.

## Before you open it to everyone
Chat and a forum mean strangers, some of them children. Tempo filters words, blocks phone numbers and links in chat, keeps private messages to friends unless a player changes that, and lets anyone block and report. That helps, but somebody still has to read the reports. Supabase's free plan also pauses a project after about a week without use.
