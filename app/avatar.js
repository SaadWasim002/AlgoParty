export const defaultAppearance = {
  color: "lavender",
  ring: "plain",
  accessory: "none",
};

export function prestigeDetails(level = 21) {
  const steps = Math.max(0, level - 21);
  return { rank: 1 + Math.floor(steps / 5), notches: 1 + (steps % 5) };
}

export default function Avatar({ name, appearance = defaultAppearance, size }) {
  const { color, ring, accessory } = appearance ?? defaultAppearance;
  const { rank, notches } = prestigeDetails(appearance?.prestige_level);
  const metals = ["#8069a5", "#337b81", "#ae7548", "#62719f"];
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();

  return (
    <span
      className="avatar"
      data-size={size}
      data-color={color}
      data-ring={ring}
      style={
        ring === "prestige"
          ? {
              "--metal": metals[(rank - 1) % metals.length],
              "--notch-end": `${notches * 22}deg`,
            }
          : undefined
      }
      data-accessory={accessory}
      aria-hidden="true"
    >
      <span className="avatar-initials">{initials}</span>
      {accessory && accessory !== "none" && (
        <span className="avatar-accessory" />
      )}
    </span>
  );
}
