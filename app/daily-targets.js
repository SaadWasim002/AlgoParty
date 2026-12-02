"use client";

import { useRef, useState } from "react";
import { ChevronDown, ExternalLink, Pencil, Target, Users } from "lucide-react";
import { dailyChecklist } from "../lib/stats.mjs";
import { dataErrorMessage } from "../lib/data-feedback.mjs";

const neetcodePractice = "https://neetcode.io/practice/practice";
const suggestedTarget = 5;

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
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const pendingIds = useRef(new Map());
  const disclosureButton = useRef(null);
  const editButton = useRef(null);
  const targetInput = draft ?? myTarget ?? suggestedTarget;

  async function run(action) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        dataErrorMessage(error, "Could not save your progress. Try again."),
      );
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

  function resetEditor() {
    setDraft(null);
    setEditing(false);
    setError("");
  }

  function closeEditor() {
    resetEditor();
    (editButton.current ?? disclosureButton.current)?.focus();
  }

  function toggleChecklist() {
    if (busy) return;
    setExpanded(!expanded);
    if (expanded) {
      resetEditor();
      disclosureButton.current?.focus();
    } else if (!myTarget) {
      setEditing(true);
    }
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
    <section className="panel" aria-labelledby="daily-target-title">
      <div className="progress-row">
        <div className="progress-label panelhead">
          <h2 id="daily-target-title">
            <Target /> Today’s target
          </h2>
          <p aria-live="polite">
            <strong>
              {solved}
              {myTarget ? ` of ${myTarget}` : ""}
            </strong>{" "}
            solved today
          </p>
        </div>
        {myTarget && (
          <progress
            className="progress-meter"
            aria-label="Daily target progress"
            max={myTarget}
            value={Math.min(solved, myTarget)}
          />
        )}
        <button
          type="button"
          ref={disclosureButton}
          className="textbtn checklist-toggle"
          aria-expanded={expanded}
          aria-controls="daily-target-details"
          aria-disabled={busy || undefined}
          onClick={toggleChecklist}
        >
          {expanded
            ? myTarget
              ? "Hide checklist"
              : "Close"
            : myTarget
              ? "Show checklist"
              : "Set target"}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      </div>
      <div
        id="daily-target-details"
        className="daily-target-details"
        hidden={!expanded}
      >
        <div>
          <div className="daily-target-subhead">
            <h3>{myTarget ? "Your checklist" : "Your daily target"}</h3>
            {myTarget && (
              <button
                type="button"
                ref={editButton}
                className="target-edit"
                aria-expanded={editing}
                aria-controls="daily-target-form"
                aria-disabled={busy || undefined}
                onClick={() => {
                  if (busy) return;
                  if (editing) closeEditor();
                  else setEditing(true);
                }}
              >
                <Pencil size={14} aria-hidden="true" /> Edit target
              </button>
            )}
          </div>
          <div id="daily-target-form" hidden={!editing}>
            {editing && (
              <form className="daily-target-form" onSubmit={submit}>
                <label htmlFor="daily-target-count">
                  Questions to solve today
                </label>
                {!myTarget && (
                  <p className="target-suggestion" id="daily-target-suggestion">
                    Suggested daily target is {suggestedTarget}.
                  </p>
                )}
                <div>
                  <input
                    id="daily-target-count"
                    type="number"
                    min={1}
                    max={50}
                    required
                    autoFocus
                    aria-describedby={
                      myTarget ? undefined : "daily-target-suggestion"
                    }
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
                    onClick={myTarget ? closeEditor : toggleChecklist}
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
        </div>
        {expanded && (
          <section
            className="daily-target-party"
            aria-labelledby="checklist-party-targets-title"
          >
            <div className="daily-target-subhead">
              <h3 id="checklist-party-targets-title">
                <Users size={16} aria-hidden="true" /> Party daily targets
              </h3>
            </div>
            <PartyTargetList
              members={members}
              logs={logs}
              targets={targets}
              me={me}
            />
          </section>
        )}
      </div>
    </section>
  );
}

export function PartyDailyTargets(props) {
  return (
    <details className="panel party-target-panel">
      <summary className="panelhead">
        <h2>
          <span>
            <Users /> Party daily targets
          </span>
          <ChevronDown
            className="party-target-chevron"
            size={18}
            aria-hidden="true"
          />
        </h2>
      </summary>
      <PartyTargetList {...props} />
    </details>
  );
}

function PartyTargetList({ members, logs, targets, me }) {
  return (
    <ul className="party-target-list">
      {members.map((member) => {
        const target = targets.find(
          (item) => item.member_id === member.id,
        )?.target_count;
        const solved = logs.reduce(
          (count, log) => count + (log.member_id === member.id ? log.count : 0),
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
  );
}
