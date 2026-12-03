"use client";

import { useEffect, useRef } from "react";
import { Sparkles, Trophy, Volume2 } from "lucide-react";

export default function PartyQuestCelebration({
  memberId,
  week,
  target,
  onOpenChange,
}) {
  const dialog = useRef(null);
  const audio = useRef(null);
  const shown = useRef(false);

  useEffect(() => {
    const storageKey = `algoparty:party-quest:${memberId}`;
    const popup = dialog.current;
    const chime = audio.current;

    function showCelebration() {
      if (shown.current || document.visibilityState !== "visible") return;
      try {
        if (localStorage.getItem(storageKey) === week) {
          shown.current = true;
          return;
        }
      } catch {
        // The popup can still open when browser storage is unavailable.
      }

      popup.showModal();
      shown.current = true;
      onOpenChange(true);
      try {
        localStorage.setItem(storageKey, week);
      } catch {
        // The ref prevents repeated popups while this component is mounted.
      }
      void chime.play().catch(() => {});
    }

    showCelebration();
    if (!shown.current)
      document.addEventListener("visibilitychange", showCelebration);
    return () => {
      document.removeEventListener("visibilitychange", showCelebration);
      onOpenChange(false);
    };
  }, [memberId, week, onOpenChange]);

  return (
    <dialog
      ref={dialog}
      className="quest-celebration"
      aria-labelledby="quest-celebration-title"
      aria-describedby="quest-celebration-message"
      onClose={() => {
        audio.current?.pause();
        onOpenChange(false);
      }}
    >
      <div className="quest-celebration-medal" aria-hidden="true">
        <Sparkles className="quest-sparkles" size={21} />
        <Trophy size={30} />
      </div>
      <h2 id="quest-celebration-title">Party quest complete!</h2>
      <p id="quest-celebration-message">
        Your party solved {target.toLocaleString()} problems together this week.
      </p>
      <audio ref={audio} src="/sounds/party-quest.wav" preload="none" />
      <form className="quest-celebration-actions" method="dialog">
        <button
          className="secondary"
          type="button"
          onClick={() => {
            const chime = audio.current;
            chime.currentTime = 0;
            void chime.play().catch(() => {});
          }}
        >
          <Volume2 size={16} aria-hidden="true" /> Play chime
        </button>
        <button className="primary" type="submit" autoFocus>
          Continue
        </button>
      </form>
    </dialog>
  );
}
