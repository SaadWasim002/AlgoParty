"use client";

import { useRef, useState } from "react";
import { ExternalLink, Target, Users } from "lucide-react";
import { dailyChecklist } from "../lib/stats.mjs";

const neetcodePractice = "https://neetcode.io/practice/practice";

export default function DailyTargets({ members, logs, targets, me, onSave, onCheck }) {
  const myTarget = targets.find((target) => target.member_id === me)?.target_count;
  const { solved, slots } = dailyChecklist(
    logs.filter((log) => log.member_id === me),
    myTarget,
  );
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const pendingIds = useRef(new Map());
  const targetInput = draft ?? myTarget ?? "";

  async function run(action) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(error.message || "Could not save your progress. Try again.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    run(async () => {
      await onSave(Number(targetInput));
      setDraft(null);
    });
  }

  function toggle(slot, previousId, completed) {
    run(async () => {
      const id = previousId ?? pendingIds.current.get(slot) ?? crypto.randomUUID();
      if (completed) pendingIds.current.set(slot, id);
      try {
        await onCheck(slot, id, completed);
      } catch (error) {
        if (error.code === "P0001") pendingIds.current.delete(slot);
        throw error;
      }
      pendingIds.current.delete(slot);
    });
  }

  return (
    <div className="grid daily-targets">
      <section className="panel">
        <div className="panelhead daily-target-heading">
          <h2><Target /> Your daily target</h2>
          <a href={neetcodePractice} target="_blank" rel="noreferrer">
            Open NeetCode Practice <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
        <form className="daily-target-form" onSubmit={submit}>
          <label htmlFor="daily-target-count">Questions to solve today</label>
          <div>
            <input
              id="daily-target-count"
              type="number"
              min={1}
              max={50}
              required
              value={targetInput}
              disabled={busy}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button className="primary" disabled={busy || Number(targetInput) === myTarget}>
              {myTarget ? "Update target" : "Set target"}
            </button>
          </div>
        </form>
        <p className="daily-target-count" aria-live="polite">
          {myTarget ? `${solved} of ${myTarget} solved` : `${solved} solved today`}
        </p>
        {myTarget && (
          <div className="daily-checklist" role="group" aria-label="Today's solve checklist">
            {slots.map(({ solveId, checked }, index) => {
              const slot = index + 1;
              const fromPracticeLog = checked && !solveId;
              return (
                <input
                  key={slot}
                  type="checkbox"
                  checked={checked}
                  disabled={fromPracticeLog}
                  aria-disabled={busy || undefined}
                  aria-label={`Question ${slot}${fromPracticeLog ? " (from practice log)" : ""}`}
                  onChange={(event) => toggle(slot, solveId, event.target.checked)}
                />
              );
            })}
          </div>
        )}
        {error && <p className="daily-target-error" role="alert">{error}</p>}
      </section>
      <section className="panel">
        <div className="panelhead">
          <h2><Users /> Party daily targets</h2>
        </div>
        <ul className="party-target-list">
          {members.map((member) => {
            const target = targets.find((item) => item.member_id === member.id)?.target_count;
            const solved = logs.reduce(
              (count, log) => count + (log.member_id === member.id ? log.count : 0),
              0,
            );
            return (
              <li key={member.id}>
                <span>{member.name}{member.id === me ? " (you)" : ""}</span>
                <span>{target ? `${solved} of ${target} solved` : "No target set"}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
