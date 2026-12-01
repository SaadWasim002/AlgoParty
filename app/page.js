import Dashboard from "./dashboard";

export default async function Page({ searchParams }) {
  const { section, member } = await searchParams;
  const initialSection = [
    "Overview",
    "Practice log",
    "Leaderboard",
    "My profile",
  ].includes(section)
    ? section
    : "Overview";
  const memberId =
    section === "Leaderboard" && typeof member === "string" ? member : null;
  return <Dashboard section={initialSection} memberId={memberId} />;
}
