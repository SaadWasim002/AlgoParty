"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { shift } from "../lib/stats.mjs";
import { solveHeatmap } from "../lib/solve-activity.mjs";

const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const keyOffsets = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

export default function SolveHeatmap({ logs, day, year }) {
  const { start, end, months, solved, activeDays, longestStreak } = useMemo(
    () => solveHeatmap(logs, day, year),
    [logs, day, year],
  );
  const [focusDate, setFocusDate] = useState(end);
  const [tooltip, setTooltip] = useState(null);
  const viewport = useRef(null);
  const weeksByMonth = months.map((month) =>
    Math.ceil((month.offset + month.days.length) / 7),
  );
  const totalWeeks = weeksByMonth.reduce((total, weeks) => total + weeks, 0);
  // Reserve space for month labels under short first and last months.
  const labelSpacing = weeksByMonth.reduce(
    (space, weeks) => space + Math.max(0, 24 - (weeks * 10 - 2)),
    0,
  );
  const tabStop = focusDate >= start && focusDate <= end ? focusDate : end;

  useLayoutEffect(() => {
    const grid = viewport.current;
    grid.scrollLeft = grid.scrollWidth - grid.clientWidth;
  }, [start, end]);

  function showTooltip(cell) {
    const bounds = viewport.current.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - bounds.left;
    const above = rect.top - bounds.top >= 48;
    const y = (above ? rect.top : rect.bottom) - bounds.top;
    setTooltip(x < 0 || x > bounds.width ? null : { cell, x, y, above });
  }

  function moveFocus(event, date) {
    if (event.key === "Escape") {
      setTooltip(null);
    } else if (Object.hasOwn(keyOffsets, event.key)) {
      event.preventDefault();
      const next = shift(date, keyOffsets[event.key]);
      viewport.current.querySelector(`[data-date="${next}"]`)?.focus();
    }
  }

  return (
    <div className="solve-heatmap">
      <div className="heatmap-summary" aria-live="polite">
        <p>
          <strong>{solved.toLocaleString()}</strong>{" "}
          {solved === 1 ? "solve" : "solves"}{" "}
          {year ? `in ${year}` : "in the past 12 months"}
        </p>
        <div className="heatmap-stats">
          <span>
            Active days <b>{activeDays}</b>
          </span>
          <span>
            All-time longest streak{" "}
            <b>
              {longestStreak} {longestStreak === 1 ? "day" : "days"}
            </b>
          </span>
        </div>
      </div>
      <div className="heatmap-plot">
        <div
          className="heatmap-scroll"
          ref={viewport}
          role="group"
          aria-label="Daily solves by week. Use the arrow keys to move between dates."
          style={{
            "--heatmap-weeks": totalWeeks,
            "--heatmap-month-spacing": `${months.length * 4 - 6 + labelSpacing}px`,
          }}
          onScroll={() => {
            if (tooltip) showTooltip(tooltip.cell);
          }}
        >
          <div className="heatmap-months">
            {months.map(({ key, offset, days }) => (
              <div className="heatmap-month" key={key}>
                <div className="heatmap-days">
                  {days.map(({ date, count }, index) => {
                    const position = offset + index;
                    const label = dateFormat.format(new Date(date));
                    const countLabel = `${count.toLocaleString()} solved`;
                    return (
                      <button
                        className="heatmap-day"
                        type="button"
                        key={date}
                        data-date={date}
                        data-intensity={Math.min(count, 4)}
                        data-count-label={countLabel}
                        data-date-label={label}
                        aria-label={`${label}, ${countLabel}`}
                        aria-current={date === day ? "date" : undefined}
                        tabIndex={date === tabStop ? 0 : -1}
                        style={{
                          gridRow: (position % 7) + 1,
                          gridColumn: Math.floor(position / 7) + 1,
                        }}
                        onPointerEnter={(event) => {
                          if (event.pointerType !== "touch")
                            showTooltip(event.currentTarget);
                        }}
                        onPointerLeave={(event) => {
                          if (event.pointerType !== "touch") setTooltip(null);
                        }}
                        onFocus={(event) => {
                          setFocusDate(date);
                          showTooltip(event.currentTarget);
                        }}
                        onBlur={() => setTooltip(null)}
                        onClick={(event) => showTooltip(event.currentTarget)}
                        onKeyDown={(event) => moveFocus(event, date)}
                      />
                    );
                  })}
                </div>
                <span aria-hidden="true">
                  {monthFormat.format(new Date(key + "-01"))}
                </span>
              </div>
            ))}
          </div>
        </div>
        {tooltip && (
          <div
            className="chart-tooltip heatmap-tooltip"
            aria-hidden="true"
            data-above={tooltip.above}
            style={{
              "--cell-x": `${tooltip.x}px`,
              "--cell-y": `${tooltip.y}px`,
            }}
          >
            <strong>{tooltip.cell.dataset.dateLabel}</strong>
            <span>{tooltip.cell.dataset.countLabel}</span>
          </div>
        )}
      </div>
      <div
        className="heatmap-scale"
        role="img"
        aria-label="Color scale from zero to four or more solves"
      >
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <i key={level} data-intensity={level} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
