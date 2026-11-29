# AlgoParty

A private DSA tracker for one friend group. Vercel serves the Next.js app. Supabase provides PostgreSQL and email authentication. Discord attendance is planned for a later release.

## Try it locally

Use Node.js 22.12+ and run these commands from this directory.

```sh
npm ci
npm run dev
```

Open the URL Next.js prints. With both Supabase settings empty, the app opens a sample dashboard and saves demo edits in that browser. Demo records stay separate from real accounts.

## Connect your group

1. Create a free Supabase project. In SQL Editor, run `supabase/schema.sql` once on a fresh database. It installs the tables, restricted grants, membership checks, and row-level security policies.
2. Allow each friend's email address in the SQL Editor.

   ```sql
   insert into public.invites (email)
   values ('your-friend@example.com')
   on conflict do nothing;
   ```

3. For a small pilot, use Authentication → Users → Add user → Create new user to provision each invited email with a password and auto-confirm it after verifying the friend's identity. Give each friend their own credentials privately. Alternatively, enable email sign-up, keep email confirmation enabled, and configure custom SMTP so friends can create accounts themselves. Supabase's default sender is restricted to project-team addresses. [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp)
4. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your project. These browser settings take the public project URL and **publishable** key. Keep admin credentials out of the app.
5. Restart the dev server. Sign in with an invited account. Signing in for the first time creates the visible profile. An uninvited authenticated account cannot browse group data. Configure Supabase Auth's Site URL and allowed redirects for your local and production origins.

## Deploy to Vercel

Import the repository into Vercel. Set the root directory to the folder containing this package.json (AlgoParty if importing the parent repository). Choose Next.js and set the two public environment variables for the intended environments before building. Deploy and use the resulting HTTPS origin as your production Auth Site URL. Redeploy after changing either variable. No additional app service is required.

## How progress is counted

Quick-log several solves or save one named problem with an optional link, topic, and difficulty. Use **Name a solve** on an unnamed entry to attach details to one solve without increasing the total. The database splits the entry atomically. Members can correct or delete their own entries. Linked problems can only be counted once per member for the same stored URL.

Weekly standings reset Monday in Asia/Kolkata. Equal counts share a rank. Each solve earns 10 XP, and every 100 XP gains a level. Profiles show individual activity and offer a friend comparison. The weekly quest counts 30 solves across the party. Daily streaks allow the current day to be completed until midnight.

## Checks

```sh
npm test
npm run build
```
