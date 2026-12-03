"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  ChevronRight,
  Crown,
  PieChart,
  Plus,
  Trophy,
  X,
} from "lucide-react";
import { difficultyTotals, shift, total } from "../lib/stats.mjs";
import { activityYears } from "../lib/solve-activity.mjs";
import { entryXp } from "../lib/progression.mjs";
import { dataErrorMessage } from "../lib/data-feedback.mjs";
import {
  MAX_PROBLEM_NAME_LENGTH,
  problemNameFromUrl,
} from "../lib/problem-links.mjs";
import SolveHeatmap from "./solve-heatmap";

const difficultyColors = {
  Easy: "#6ba98c",
  Medium: "#d6a45a",
  Hard: "#ca8197",
  Unspecified: "#ab9bc0",
};
const difficultyBand = 10;

const DSA_TOPICS = [
  "Arrays",
  "Strings",
  "Linked Lists",
  "Stacks",
  "Queues",
  "Hashing",
  "Trees",
  "Graphs",
  "Heaps",
  "Sorting",
  "Binary Search",
  "Recursion",
  "Backtracking",
  "Greedy",
  "Dynamic Programming",
  "Bit Manipulation",
  "Two Pointers",
  "Sliding Window",
  "Math",
];

export function Avatar({ name, index = 0, level }) {
  const levelLabel = level == null ? undefined : `Level ${level}`;
  return (
    <span
      className={`avatar tone${index % 5}${levelLabel ? " avatar-leveled" : ""}`}
      role={levelLabel ? "img" : undefined}
      aria-label={levelLabel}
      title={levelLabel}
    >
      {levelLabel && <span className="avatar-level">{level}</span>}
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Chart({ logs, day, compareLogs }) {
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [days, setDays] = useState(7);
  const [selectedYear, setSelectedYear] = useState("");
  const [compare, setCompare] = useState(false);
  const [activeDate, setActiveDate] = useState(null);
  const tooltipId = useId();
  const years = showHeatmap ? activityYears(logs, day) : [];
  const year = years.includes(selectedYear) ? selectedYear : "";
  const showOther = compare && !!compareLogs;
  const data = Array.from({ length: days }, (_, i) => {
    const date = shift(day, i - days + 1);
    return {
      date,
      n: total(logs.filter((l) => l.day === date)),
      other: showOther ? total(compareLogs.filter((l) => l.day === date)) : 0,
    };
  });
  const max = Math.max(
    4,
    Math.ceil(Math.max(...data.map((d) => Math.max(d.n, d.other))) / 4) * 4,
  );
  const chartWidth = 575;
  const firstX = 40;
  const step = 510 / (days - 1);
  const x = (i) => firstX + i * step,
    y = (n) => 134 - (n / max) * 112;
  const points = data.map((d, i) => x(i) + "," + y(d.n)).join(" ");
  const activeIndex = data.findIndex((d) => d.date === activeDate);
  const active = data[activeIndex];

  function pointAtPointer(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - left) / width) * chartWidth;
    const index = Math.round((position - firstX) / step);
    setActiveDate(data[Math.max(0, Math.min(days - 1, index))].date);
  }

  function moveSelection(event) {
    if (event.key === "Escape") {
      setActiveDate(null);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const current = active ? activeIndex : days - 1;
    const step = event.key === "ArrowLeft" ? -1 : 1;
    setActiveDate(data[Math.max(0, Math.min(days - 1, current + step))].date);
  }
  return (
    <section className="panel chart">
      <div className="panelhead activity-header">
        <h2>
          <Activity /> Solve activity
        </h2>
        <div className="activity-controls">
          <div className="activity-views" role="group" aria-label="Activity view">
            <button
              type="button"
              aria-pressed={!showHeatmap}
              onClick={() => setShowHeatmap(false)}
            >
              Graph
            </button>
            <button
              type="button"
              aria-pressed={showHeatmap}
              onClick={() => {
                setActiveDate(null);
                setShowHeatmap(true);
              }}
            >
              Heatmap
            </button>
          </div>
          <select
            aria-label="Activity date range"
            value={showHeatmap ? year : days}
            onChange={(event) => {
              if (showHeatmap) {
                setSelectedYear(event.target.value);
              } else {
                setActiveDate(null);
                setDays(Number(event.target.value));
              }
            }}
          >
            {showHeatmap ? (
              <>
                <option value="">Past 12 months</option>
                {years.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </>
            ) : (
              <>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
              </>
            )}
          </select>
        </div>
      </div>
      {showHeatmap && (
        <SolveHeatmap key={year} logs={logs} day={day} year={year} />
      )}
      <div hidden={showHeatmap}>
        <div className="activity-toolbar">
          <div className="legend">
            <i /> Problems solved{" "}
            {compareLogs && (
              <button
                className="textbtn"
                aria-pressed={compare}
                onClick={() => setCompare(!compare)}
              >
                {compare ? "Hide my solves" : "Compare with me"}
              </button>
            )}
            {showOther && <span className="comparelegend">My solves</span>}
          </div>
        </div>
        <div className="chart-plot">
          <svg
            role="img"
            tabIndex={0}
            aria-describedby={active ? tooltipId : undefined}
            aria-label={
              "Daily solved counts. " +
              data.map((d) => d.date + " " + d.n).join(", ") +
              ". Use the arrow keys to move between days."
            }
            viewBox={`0 0 ${chartWidth} 165`}
            onPointerMove={pointAtPointer}
            onPointerDown={pointAtPointer}
            onPointerLeave={(event) => {
              if (event.pointerType !== "touch") setActiveDate(null);
            }}
            onFocus={() => setActiveDate((date) => date ?? day)}
            onBlur={() => setActiveDate(null)}
            onKeyDown={moveSelection}
          >
            <defs>
              <linearGradient id="fill" x2="0" y2="1">
                <stop stopColor="#9272e7" stopOpacity=".32" />
                <stop offset="1" stopColor="#9272e7" stopOpacity=".03" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <line
                  x1="40"
                  x2="550"
                  y1={y((max * i) / 4)}
                  y2={y((max * i) / 4)}
                  stroke="#dedde6"
                  strokeDasharray="3 5"
                />
                <text x="22" y={y((max * i) / 4) + 4} textAnchor="end">
                  {(max * i) / 4}
                </text>
              </g>
            ))}
            <polygon
              points={"40,134 " + points + " 550,134"}
              fill="url(#fill)"
            />
            <polyline
              points={points}
              fill="none"
              stroke="#8662d5"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {showOther && (
              <polyline
                fill="none"
                stroke="#24836e"
                strokeDasharray="5 3"
                strokeWidth="2"
                points={data.map((d, i) => x(i) + "," + y(d.other)).join(" ")}
              />
            )}
            {data.map((d, i) => (
              <g key={d.date}>
                <circle
                  cx={x(i)}
                  cy={y(d.n)}
                  r={days === 7 ? 4 : 2}
                  fill="#8462d3"
                  stroke="white"
                />
                {(days === 7 || i % 5 === 0 || i === 29) && (
                  <text x={x(i)} y="156" textAnchor="middle">
                    {new Date(d.date + "T12:00Z").toLocaleDateString(
                      "en-US",
                      days === 7
                        ? { weekday: "short", timeZone: "UTC" }
                        : { day: "numeric", month: "short", timeZone: "UTC" },
                    )}
                  </text>
                )}
              </g>
            ))}
            {active && (
              <g aria-hidden="true">
                <line
                  x1={x(activeIndex)}
                  x2={x(activeIndex)}
                  y1={18}
                  y2={134}
                  stroke="#a597b8"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={x(activeIndex)}
                  cy={y(active.n)}
                  r={5}
                  fill="#8462d3"
                  stroke="white"
                />
                {showOther && (
                  <circle
                    cx={x(activeIndex)}
                    cy={y(active.other)}
                    r={4}
                    fill="#24836e"
                    stroke="white"
                  />
                )}
              </g>
            )}
          </svg>
          {active && (
            <div
              className="chart-tooltip activity-tooltip"
              id={tooltipId}
              role="tooltip"
              data-side={x(activeIndex) < chartWidth / 2 ? "right" : "left"}
              style={{ "--chart-x": `${(x(activeIndex) / chartWidth) * 100}%` }}
            >
              <strong>
                {new Date(active.date + "T12:00Z").toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  weekday: "short",
                  timeZone: "UTC",
                })}
              </strong>
              {showOther ? (
                <>
                  <span>
                    Problems solved <b>{active.n.toLocaleString()}</b>
                  </span>
                  <span>
                    My solves <b>{active.other.toLocaleString()}</b>
                  </span>
                </>
              ) : (
                <span>{active.n.toLocaleString()} solved</span>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
export function DifficultyChart({ logs, solved }) {
  const [activeLabel, setActiveLabel] = useState(null);
  const entries = Object.entries(difficultyTotals(logs)).map(
    ([label, count]) => ({
      label,
      count,
      color: difficultyColors[label],
      countLabel: count.toLocaleString() + (count === 1 ? " solve" : " solves"),
      share: (solved ? Math.round((count / solved) * 100) : 0) + "%",
    }),
  );
  let cumulative = 0;
  const segments = entries
    .filter(({ count }) => count > 0)
    .map(({ label, count, color }) => {
      const start = (cumulative / solved) * 100;
      cumulative += count;
      return { label, color, start, end: (cumulative / solved) * 100 };
    });
  const active = entries.find(({ label }) => label === activeLabel);
  const gradient = segments.map(({ label, start, end, color }) => {
    const fill =
      active?.count && label !== activeLabel
        ? `color-mix(in srgb, ${color}, var(--difficulty-track) 68%)`
        : color;
    return `${fill} ${start}% ${end}%`;
  });

  function sliceAtPointer(event) {
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect();
    const x = event.clientX - left - width / 2;
    const y = event.clientY - top - height / 2;
    const radius = Math.hypot(x, y);
    if (radius < width / 2 - difficultyBand || radius > width / 2) {
      setActiveLabel(null);
      return;
    }
    const position = ((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1) * 100;
    setActiveLabel(segments.find(({ end }) => position < end)?.label ?? null);
  }
  return (
    <section
      className="panel difficulty-panel"
      aria-labelledby="difficulty-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") setActiveLabel(null);
      }}
    >
      <div className="panelhead panelhead-divided">
        <h2 id="difficulty-title">
          <PieChart /> Solves by difficulty
        </h2>
      </div>
      <div className="difficulty-body">
        <div
          className="difficulty-ring"
          onPointerMove={(event) => {
            if (event.pointerType !== "touch") sliceAtPointer(event);
          }}
          onClick={sliceAtPointer}
          onPointerLeave={(event) => {
            if (event.pointerType !== "touch") setActiveLabel(null);
          }}
          style={{
            "--difficulty-band": `${difficultyBand}px`,
            backgroundImage: solved
              ? `conic-gradient(${gradient.join(", ")})`
              : undefined,
          }}
        >
          <div className="difficulty-total">
            <strong>{solved.toLocaleString()}</strong>
            <small>Total solves</small>
          </div>
          {active && (
            <div className="chart-tooltip difficulty-tooltip" aria-hidden="true">
              <strong>{active.label}</strong>
              <span>
                {active.countLabel} · {active.share}
              </span>
            </div>
          )}
        </div>
        <ul className="difficulty-legend">
          {entries.map(({ label, count, color, countLabel, share }) => (
            <li key={label}>
              <button
                type="button"
                className="difficulty-row"
                aria-label={`${label}, ${countLabel}, ${share}`}
                data-active={label === activeLabel || undefined}
                data-empty={count === 0 || undefined}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setActiveLabel(label);
                }}
                onPointerLeave={(event) => {
                  if (
                    event.pointerType !== "touch" &&
                    !event.currentTarget.matches(":focus-visible")
                  ) {
                    setActiveLabel(null);
                  }
                }}
                onFocus={() => setActiveLabel(label)}
                onBlur={() => setActiveLabel(null)}
                onClick={() => setActiveLabel(label)}
              >
                <span
                  className="difficulty-swatch"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span>{label}</span>
                <strong>{count.toLocaleString()}</strong>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Board({ list, onPick, me }) {
  return (
    <>
      <div className="boardlabels">
        <span>Rank / Member</span>
        <span className="board-metrics">
          <span className="streak-column">Streak</span>
          <span className="solve-count">Solves</span>
          <span className="board-chevron" aria-hidden="true" />
        </span>
      </div>
      <div className="board">
        {list.map((m, i) => (
          <button key={m.id} className="memberrow" onClick={() => onPick(m.id)}>
            <span className="rank">
              {m.rank === 1 ? (
                <Crown size={17} />
              ) : (
                String(m.rank).padStart(2, "0")
              )}
            </span>
            <Avatar name={m.name} index={i} level={m.level} />
            <span className="membername">
              {m.name}
              {m.id === me && <small>you</small>}
            </span>
            <span className="board-metrics">
              <span
                className={
                  "streak-badge" + (m.currentStreak > 0 ? " active" : "")
                }
                role="img"
                aria-label={m.currentStreak + "-day current streak"}
                title={m.currentStreak + "-day current streak"}
              >
                <picture className="streak-flame" aria-hidden="true">
                  <source
                    media="(prefers-reduced-motion: reduce)"
                    srcSet="/emoji/fire-static.png"
                  />
                  <img
                    src={
                      m.currentStreak > 0
                        ? "/emoji/fire-animated.png"
                        : "/emoji/fire-static.png"
                    }
                    width="44"
                    height="44"
                    alt=""
                    decoding="async"
                  />
                </picture>
                <span className="streak-number" aria-hidden="true">
                  {m.currentStreak}
                </span>
              </span>
              <b className="solve-count">{m.score}</b>
              <ChevronRight className="board-chevron" size={15} />
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
function DeleteConfirmation({ row, onCancel, onConfirm, onDeleted }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function confirmDelete() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onDeleted();
    } catch (error) {
      setError(dataErrorMessage(error, "Could not delete this entry. Try again."));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      className="delete-confirmation"
      aria-labelledby="delete-title"
      aria-describedby="delete-description"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!busy) onCancel();
      }}
    >
      <h2 id="delete-title">Delete practice entry?</h2>
      <p id="delete-description">
        Delete{" "}
        {row.title
          ? "“" + row.title + "”"
          : row.count + " logged solve" + (row.count === 1 ? "" : "s")}{" "}
        from {row.day}? This will update your totals, XP, and leaderboard score.
        This action cannot be undone.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button
          className="secondary"
          type="button"
          autoFocus
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          className="destructive"
          type="button"
          disabled={busy}
          onClick={confirmDelete}
        >
          {busy ? "Deleting…" : "Delete entry"}
        </button>
      </div>
    </dialog>
  );
}

export function LogEditor({
  row,
  source,
  checklist,
  day,
  onClose,
  onSave,
  onDelete,
}) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const [entry, setEntry] = useState(
    row || {
      id: crypto.randomUUID(),
      day: source?.day || day,
      count: 1,
      title: "",
      url: "",
      topic: "",
      difficulty: "",
    },
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const [customTopic, setCustomTopic] = useState(
    Boolean(entry.topic) && !DSA_TOPICS.includes(entry.topic),
  );
  const [autoNamed, setAutoNamed] = useState(false);
  const previousXp = row
    ? entryXp(row)
    : source
      ? entryXp({ ...source, count: 1 })
      : 0;
  const xpChange = entryXp(entry) - previousXp;
  const set = (key, value) => setEntry((prev) => ({ ...prev, [key]: value }));

  function changeProblemUrl(url) {
    if (entry.title.trim() && !autoNamed) {
      set("url", url);
      return;
    }
    const title = problemNameFromUrl(url);
    setEntry((previous) => ({ ...previous, url, title }));
    setAutoNamed(Boolean(title));
  }

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      onClose();
    } catch (e) {
      setError(dataErrorMessage(e, "Could not save this entry. Try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="practice-editor"
      aria-labelledby="edit-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            onSave({
              ...entry,
              count: Number(entry.count),
              topic: entry.topic.trim(),
            }),
          );
        }}
      >
        <div className="panelhead">
          <h2 id="edit-title">
            {source
              ? "Name a logged solve"
              : row
                ? "Edit practice"
                : "Log practice"}
          </h2>
          <button
            type="button"
            className="iconbtn"
            aria-label="Close"
            onClick={onClose}
            disabled={busy}
          >
            <X />
          </button>
        </div>
        <div className="two">
          <label>
            Date
            <input
              disabled={!!source || checklist}
              autoFocus
              type="date"
              value={entry.day}
              max={row && row.day > day ? row.day : day}
              required
              onChange={(e) => set("day", e.target.value)}
            />
          </label>
          <label>
            Problems solved
            <input
              disabled={!!source || checklist}
              type="number"
              min="1"
              max={entry.url || entry.title ? 1 : 500}
              required
              value={entry.count}
              onChange={(e) => set("count", e.target.value)}
            />
          </label>
        </div>
        {Number(entry.count) === 1 && (
          <>
            <label>
              Problem name (optional)
              <input
                value={entry.title}
                maxLength={MAX_PROBLEM_NAME_LENGTH}
                onChange={(e) => {
                  setAutoNamed(false);
                  set("title", e.target.value);
                }}
              />
            </label>
            <label>
              Problem URL (optional)
              <input
                type="url"
                pattern="https?://.+"
                value={entry.url}
                onChange={(e) => changeProblemUrl(e.target.value)}
              />
            </label>
          </>
        )}
        <div className="two">
          <label>
            Topic
            <select
              aria-label="Topic"
              value={customTopic ? "__custom__" : entry.topic}
              onChange={(e) => {
                const custom = e.target.value === "__custom__";
                setCustomTopic(custom);
                set("topic", custom ? "" : e.target.value);
              }}
            >
              <option value="">Unspecified</option>
              {DSA_TOPICS.map((topic) => (
                <option value={topic} key={topic}>
                  {topic}
                </option>
              ))}
              <option value="__custom__">Other</option>
            </select>
          </label>
          <label>
            Difficulty
            <select
              value={entry.difficulty}
              onChange={(e) => set("difficulty", e.target.value)}
            >
              {["", "Easy", "Medium", "Hard"].map((v) => (
                <option value={v} key={v}>
                  {v || "Unspecified"}
                </option>
              ))}
            </select>
          </label>
        </div>
        {customTopic && (
          <label>
            Custom topic
            <input
              value={entry.topic}
              onChange={(e) => set("topic", e.target.value)}
              placeholder="Enter your topic"
              maxLength={60}
              required
              pattern=".*\S.*"
              title="Enter a topic."
            />
          </label>
        )}
        {error && (
          <p className="practice-save-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          {row && (
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              Delete entry
            </button>
          )}
          {xpChange !== 0 && (
            <span className="entry-xp" aria-live="polite">
              {xpChange > 0 ? "+" : "−"}
              {Math.abs(xpChange).toLocaleString()} XP
            </span>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save progress"}
          </button>
        </div>
      </form>
      {confirm && (
        <DeleteConfirmation
          row={row}
          onCancel={() => setConfirm(false)}
          onConfirm={() => onDelete(row)}
          onDeleted={onClose}
        />
      )}
    </dialog>
  );
}
