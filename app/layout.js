import "./style.css";

export const metadata = {
  title: "AlgoParty | Study dashboard",
  description:
    "Log DSA practice and climb the leaderboard with your study group.",
};

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
