"use client";

import { useRef, useState } from "react";
import { ChevronDown, ExternalLink, Target, Users } from "lucide-react";
import { dailyChecklist } from "../lib/stats.mjs";

const neetcodePractice = "https://neetcode.io/practice/practice";

export default function DailyTargets({
  members,
  logs,
  targets,
  me,
  onSave,
  onCheck,
}) {
  const myTarget = targets.find(
    (target) => target.member_id === me,
  )?.target_count;
  const { solved, slots } = dailyChecklist(
    logs.filter((log) => log.member_id === me),
    myTarget,
  );
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [showParty, setShowParty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const pendingIds = useRef(new Map());
  const editButton = useRef(null);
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
      closeEditor();
    });
  }

  function closeEditor() {
    setDraft(null);
    setEditing(false);
    setError("");
    editButton.current?.focus();
  }

  function toggle(slot, previousId, completed) {
    run(async () => {
      const id =
        previousId ?? pendingIds.current.get(slot) ?? crypto.randomUUID();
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
      <section
        className="panel daily-target-panel"
        aria-labelledby="daily-target-title"
      >
        <div className="panelhead">
          <h2 id="daily-target-title">
            <Target /> Your daily target
          </h2>
        </div>
        <div className="daily-target-summary">
          <p aria-live="polite">
            <strong>
              {solved}
              {myTarget ? ` of ${myTarget}` : ""}
            </strong>{" "}
            solved today
          </p>
          <button
            type="button"
            ref={editButton}
            className="textbtn target-edit"
            aria-expanded={editing}
            aria-controls="daily-target-form"
            aria-disabled={busy || undefined}
            onClick={() => {
              if (busy) return;
              if (editing) closeEditor();
              else setEditing(true);
            }}
          >
            {myTarget ? "Edit target" : "Set target"}
          </button>
        </div>
        {myTarget && (
          <progress
            className="daily-target-progress"
            aria-label="Daily target progress"
            max={myTarget}
            value={Math.min(solved, myTarget)}
          />
        )}
        <div id="daily-target-form" hidden={!editing}>
          {editing && (
            <form className="daily-target-form" onSubmit={submit}>
              <label htmlFor="daily-target-count">
                Questions to solve today
              </label>
              <div>
                <input
                  id="daily-target-count"
                  type="number"
                  min={1}
                  max={50}
                  required
                  autoFocus
                  value={targetInput}
                  disabled={busy}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <button
                  className="primary"
                  disabled={busy || Number(targetInput) === myTarget}
                >
                  Save target
                </button>
                <button
                  type="button"
                  className="textbtn"
                  onClick={closeEditor}
                  disabled={busy}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
        {myTarget && (
          <div
            className="daily-checklist"
            role="group"
            aria-label="Today's solve checklist"
          >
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
                  onChange={(event) =>
                    toggle(slot, solveId, event.target.checked)
                  }
                />
              );
            })}
          </div>
        )}
        {error && (
          <p className="daily-target-error" role="alert">
            {error}
          </p>
        )}
        <a
          className="practice-link"
          href={neetcodePractice}
          target="_blank"
          rel="noreferrer"
        >
          Open NeetCode Practice <ExternalLink size={14} aria-hidden="true" />
        </a>
      </section>
      <section
        className="panel party-target-panel"
        aria-labelledby="party-target-title"
      >
        <div className="panelhead">
          <h2 id="party-target-title">
            <Users /> Party daily targets
          </h2>
          <button
            type="button"
            className="textbtn party-target-toggle"
            aria-expanded={showParty}
            aria-controls="party-target-list"
            aria-label={
              showParty
                ? "Hide party daily targets"
                : "Show party daily targets"
            }
            onClick={() => setShowParty((expanded) => !expanded)}
          >
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </div>
        <ul
          id="party-target-list"
          className={"party-target-list" + (showParty ? " expanded" : "")}
        >
          {members.map((member) => {
            const target = targets.find(
              (item) => item.member_id === member.id,
            )?.target_count;
            const solved = logs.reduce(
              (count, log) =>
                count + (log.member_id === member.id ? log.count : 0),
              0,
            );
            return (
              <li key={member.id}>
                <span>
                  {member.name}
                  {member.id === me ? " (you)" : ""}
                </span>
                <span>
                  {target ? `${solved} of ${target} solved` : "No target set"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
