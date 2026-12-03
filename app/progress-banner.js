import { Sparkles, Zap } from "lucide-react";
import Scenery from "./scenery";

export default function ProgressBanner({ label, progress, celebration }) {
  const { xp, level, levelXp, levelCost, theme } = progress;
  const leveledUp = celebration?.level === level;
  const previousTheme = leveledUp ? celebration.previousTheme : null;
  const switchedTheme = previousTheme && previousTheme.id !== theme.id;

  return (
    <section className="hero" data-theme={theme.id} aria-label={theme.name}>
      {switchedTheme && (
        <Scenery key={previousTheme.id} theme={previousTheme.id} />
      )}
      <Scenery key={theme.id} theme={theme.id} fadeIn={switchedTheme} />
      <div className="heroin">
        <div className="eyebrow">
          <Sparkles size={14} /> PLAYER PROGRESS
        </div>
        <h2>
          {label}{" "}
          <span key={level} className={leveledUp ? "level-glow" : undefined}>
            {String(level).padStart(2, "0")}
          </span>
        </h2>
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
                {celebration.cosmeticUnlocks.map((item) => item.label).join(", ")} unlocked
              </small>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
