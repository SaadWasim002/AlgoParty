"use client";

import { useEffect, useRef } from "react";

function playChime(audio) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const start = audio.currentTime + 0.02;

  notes.forEach((frequency, index) => {
    const time = start + index * 0.09;
    const end = time + (index === notes.length - 1 ? 0.36 : 0.22);
    const tone = audio.createOscillator();
    const volume = audio.createGain();

    tone.type = "sine";
    tone.frequency.setValueAtTime(frequency, time);
    volume.gain.setValueAtTime(0.001, time);
    volume.gain.linearRampToValueAtTime(0.1, time + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(volume);
    volume.connect(audio.destination);
    tone.onended = () => volume.disconnect();
    tone.start(time);
    tone.stop(end);
  });
}

export function useLevelUpSound(celebration) {
  const sound = useRef(null);
  const played = useRef(null);

  function prepareSound() {
    // Resume during the save or checklist interaction while the browser allows it.
    try {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      const audio = sound.current?.audio ?? new Audio();
      const ready =
        audio.state === "running" ? Promise.resolve() : audio.resume();
      sound.current = { audio, ready };
      void ready.catch(() => {});
    } catch {
      // The visual celebration still works if audio is unavailable.
    }
  }

  useEffect(() => {
    if (!celebration || !sound.current) return;
    const { audio, ready } = sound.current;
    let active = true;
    void ready
      .then(() => {
        if (
          !active ||
          played.current === celebration.id ||
          audio.state !== "running"
        )
          return;
        played.current = celebration.id;
        playChime(audio);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [celebration]);

  useEffect(
    () => () => {
      const audio = sound.current?.audio;
      sound.current = null;
      if (audio) void audio.close().catch(() => {});
    },
    [],
  );

  return prepareSound;
}
