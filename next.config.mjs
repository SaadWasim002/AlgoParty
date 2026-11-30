const liveBuild = process.env.VERCEL_ENV === "production";
const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
const hasKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

if (hasUrl !== hasKey || (liveBuild && !hasUrl)) {
  throw new Error(
    "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY together before building AlgoParty.",
  );
}

export default {};
