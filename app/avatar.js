export const defaultAppearance = {
  color: "lavender",
  ring: "plain",
  accessory: "none",
};

export default function Avatar({ name, appearance = defaultAppearance, size }) {
  const { color, ring, accessory } = appearance ?? defaultAppearance;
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
