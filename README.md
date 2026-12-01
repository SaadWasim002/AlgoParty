# AlgoParty

A private DSA tracker for one friend group. Vercel serves the Next.js app. Supabase provides PostgreSQL and email authentication. Discord attendance is planned for a later release.

## Try it locally

Use Node.js 22.12+ and run these commands from this directory.

```sh
npm ci
npm run dev
```

Configure Supabase using the steps below, then open the URL Next.js prints and sign in. Account services must be configured to use the app.

## Connect your group

1. Create a free Supabase project. In SQL Editor, run `supabase/schema.sql` once on a fresh database. It installs the tables, restricted grants, membership checks, and row-level security policies.
2. Registration is currently open to anyone with an email account. To restore invite-only registration, run this in SQL Editor.

   ```sql
   update public.registration_settings set invite_required = true where id = true;
   ```

   Existing members keep access. Add new friends to the invite list before they join.

   ```sql
   insert into public.invites (email)
   values ('your-friend@example.com')
   on conflict do nothing;
   ```

3. In Supabase Authentication → Sign In / Providers → Email, enable email sign-up and turn off Confirm email for the current pilot. New members receive a session immediately after sign-up. To restore verification later, enable Confirm email and configure custom SMTP. [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp)
4. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your project. These browser settings take the public project URL and **publishable** key. Keep admin credentials out of the app.
5. Restart the dev server. Create an account or sign in. Signing in for the first time creates the visible profile. Members can view group progress and edit their own logs. Configure Supabase Auth's Site URL and allowed redirects for your local and production origins.

## Deploy to Vercel

Import the AlgoParty repository into Vercel, use the repository root, and choose Next.js. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production before building. Deploy and set the resulting HTTPS origin as the Site URL under Supabase Authentication → URL Configuration. Add any other intended sign-in origins to the allowed redirects. Redeploy after changing either environment variable.

Before sharing with the group, sign up on the deployed site, log a solve, sign out, and sign back in. Verify the same solve appears in the member's practice history and leaderboard total.

## How progress is counted

Open My profile from the sidebar or the account avatar to change your display name and save a LeetCode profile link. Other members can open that link from your leaderboard profile. For an existing database, apply `supabase/migrations/20261130124848_add_member_profile_settings.sql` when releasing this feature. The migration adds the link column and grants members permission to update only their own profile.

Quick-log several solves or save one named problem with an optional link, topic, and difficulty. Use **Name a solve** on an unnamed entry to attach details to one solve without increasing the total. The database splits the entry atomically. Members can correct or delete their own entries. Linked problems can only be counted once per member for the same stored URL.

Practice days start at 5:30 AM IST. Solves logged before that time default to the previous practice day. Streaks use this cutoff, and weekly standings reset on Monday at 5:30 AM IST. Equal counts share a rank. Profiles show individual activity and offer a friend comparison. The weekly quest counts 30 solves across the party.

Easy and unspecified solves earn 10 XP each, Medium earns 15 XP, and Hard earns 30 XP. Level 2 takes 50 XP. Each subsequent level costs 10 XP more until the cost reaches 150 XP per level. Banner scenery changes every five levels and cycles through four themes.

Set today's target on **Overview**. Every party member can see the target and progress. Checking a box logs one solve, and existing practice entries also count toward the target. A new target can be set each day at 5:30 AM IST.

Save an optional NeetCode username in **My profile** to share it with the party. **Open NeetCode Practice** opens NeetCode in a new tab, where you can use your NeetCode account.

For an existing database, apply `supabase/migrations/20261130150000_add_daily_targets_and_neetcode.sql` before deploying these changes.

Apply `supabase/migrations/20261201175950_use_0530_ist_practice_day.sql` before deploying the 5:30 AM IST rollover to an existing database.

## Checks

The animated fire streak emoji is from [Microsoft Fluent Emoji Animated](https://github.com/microsoft/fluentui-emoji-animated), under the MIT license included in `public/emoji/LICENSE.txt`. A still frame is used for inactive streaks and reduced-motion preferences.

```sh
npm test
npm run build
```
