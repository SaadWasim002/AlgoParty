import Dashboard from "./dashboard";

export default async function Page({ searchParams }) {
  const { section } = await searchParams;
  const initialSection = [
    "Overview",
    "Practice log",
    "Leaderboard",
    "My profile",
  ].includes(section)
    ? section
    : "Overview";
  return <Dashboard initialSection={initialSection} />;
}
