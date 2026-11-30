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
2. Registration is currently open to anyone with a confirmed account. To restore invite-only registration, run this in SQL Editor.

   ```sql
   update public.registration_settings set invite_required = true where id = true;
   ```

   Existing members keep access. Add new friends to the invite list before they join.

   ```sql
   insert into public.invites (email)
   values ('your-friend@example.com')
   on conflict do nothing;
   ```

3. For a small pilot, use Authentication → Users → Add user → Create new user to provision each invited email with a password and auto-confirm it after verifying the friend's identity. Give each friend their own credentials privately. Alternatively, enable email sign-up, keep email confirmation enabled, and configure custom SMTP so friends can create accounts themselves. Supabase's default sender is restricted to project-team addresses. [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp)
4. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your project. These browser settings take the public project URL and **publishable** key. Keep admin credentials out of the app.
5. Restart the dev server. Sign in with a confirmed account. Signing in for the first time creates the visible profile. Members can view group progress and edit their own logs. Configure Supabase Auth's Site URL and allowed redirects for your local and production origins.

## Deploy to Vercel

Import the AlgoParty repository into Vercel, use the repository root, and choose Next.js. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production before building. Deploy and set the resulting HTTPS origin as the Site URL under Supabase Authentication → URL Configuration. Add any other intended sign-in origins to the allowed redirects. Redeploy after changing either environment variable.

Before inviting the group, sign up with one allowlisted email on the deployed site, follow the confirmation link back to that origin, log a solve, sign out, and sign back in. Verify the same solve appears in the member's practice history and leaderboard total.

## How progress is counted

Open My profile from the sidebar or the account avatar to change your display name and save a LeetCode profile link. Other members can open that link from your leaderboard profile. For an existing database, apply `supabase/migrations/20261130124848_add_member_profile_settings.sql` when releasing this feature. The migration adds the link column and grants members permission to update only their own profile.

Quick-log several solves or save one named problem with an optional link, topic, and difficulty. Use **Name a solve** on an unnamed entry to attach details to one solve without increasing the total. The database splits the entry atomically. Members can correct or delete their own entries. Linked problems can only be counted once per member for the same stored URL.

Weekly standings reset Monday in Asia/Kolkata. Equal counts share a rank. Each solve earns 10 XP, and every 100 XP gains a level. Profiles show individual activity and offer a friend comparison. The weekly quest counts 30 solves across the party. Daily streaks allow the current day to be completed until midnight.

## Checks

```sh
npm test
npm run build
```
