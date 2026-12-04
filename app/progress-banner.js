import { Sparkles, Zap } from "lucide-react";
import Avatar from "./avatar";
import Scenery from "./scenery";

export default function ProgressBanner({
  label,
  member,
  progress,
  celebration,
  profileLinks,
  children,
}) {
  const { xp, level, levelXp, levelCost, theme } = progress;
  const leveledUp = celebration?.level === level;
  const previousTheme = leveledUp ? celebration.previousTheme : null;
  const switchedTheme = previousTheme && previousTheme.id !== theme.id;
  const levelNumber = (
    <span key={level} className={leveledUp ? "level-glow" : undefined}>
      {String(level).padStart(2, "0")}
    </span>
  );

  return (
    <section
      className={member ? "hero member-progress" : "hero"}
      data-theme={theme.id}
      aria-labelledby={member ? "profile-member-name" : undefined}
      aria-label={member ? undefined : theme.name}
    >
      {switchedTheme && (
        <Scenery key={previousTheme.id} theme={previousTheme.id} />
      )}
      <Scenery key={theme.id} theme={theme.id} fadeIn={switchedTheme} />
      <div className="heroin">
        {member ? (
          <div className="member-progress-header">
            <div className="member-progress-identity">
              <Avatar
                name={member.name}
                appearance={member.avatar_appearance}
                size="profile"
              />
              <div>
                <h1 id="profile-member-name">{member.name}</h1>
                <p>Level {levelNumber}</p>
              </div>
            </div>
            {profileLinks}
          </div>
        ) : (
          <>
            <div className="eyebrow">
              <Sparkles size={14} /> PLAYER PROGRESS
            </div>
            <h2>
              {label} {levelNumber}
            </h2>
          </>
        )}
        <div className="xplabel">
          <span>
            <Zap size={14} /> {xp.toLocaleString()} XP
          </span>
          <span>
            {levelCost - levelXp} XP to level {level + 1}
          </span>
        </div>
        <div
          className="track"
          role="progressbar"
          aria-label={`XP progress toward level ${level + 1}`}
          aria-valuenow={levelXp}
          aria-valuemax={levelCost}
        >
          <i style={{ width: `${(100 * levelXp) / levelCost}%` }} />
        </div>
        {children}
      </div>
    </section>
  );
}

export function LevelUpNotice({ celebration }) {
  return (
    <div className="level-notice" role="status">
      {celebration && (
        <div className="level-toast" key={celebration.level}>
          <Sparkles size={20} aria-hidden="true" />
          <div>
            <strong>Level up! Level {celebration.level}</strong>
            {celebration.theme.id !== celebration.previousTheme.id && (
              <small>{celebration.theme.name} unlocked</small>
            )}
            {celebration.cosmeticUnlocks?.length > 0 && (
              <small>
                {celebration.cosmeticUnlocks
                  .map((item) => item.label)
                  .join(", ")}{" "}
                unlocked
              </small>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
