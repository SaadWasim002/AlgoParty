"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { shift, total } from "../lib/stats.mjs";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  weekday: "short",
  timeZone: "UTC",
});

function moveMonth(month, amount) {
  const date = new Date(month + "-01T12:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

export default function SolveCalendar({ logs, day }) {
  const currentMonth = day.slice(0, 7);
  const [chosenMonth, setChosenMonth] = useState(null);
  const [activeDate, setActiveDate] = useState(null);
  const month =
    chosenMonth && chosenMonth < currentMonth ? chosenMonth : currentMonth;
  const first = month + "-01";
  const firstDate = new Date(first + "T12:00:00Z");
  const leading = (firstDate.getUTCDay() + 6) % 7;
  const lastDate = shift(moveMonth(month, 1) + "-01", -1);
  const monthLabel = monthFormat.format(firstDate);
  const monthLogs = logs.filter(
    (log) => log.day.startsWith(month) && log.day <= day,
  );
  const monthTotal = total(monthLogs);
  const oldestMonth = logs.reduce(
    (oldest, log) => {
      const logMonth = log.day.slice(0, 7);
      return logMonth < oldest ? logMonth : oldest;
    },
    moveMonth(currentMonth, -11),
  );
  const counts = new Map();
  for (const log of monthLogs) {
    counts.set(log.day, (counts.get(log.day) ?? 0) + log.count);
  }

  function selectMonth(amount) {
    setChosenMonth(moveMonth(month, amount));
    setActiveDate(null);
  }

  return (
    <div
      className="solve-calendar"
      role="group"
      aria-label={monthLabel + " solve calendar"}
    >
      <div className="calendar-toolbar">
        <div className="calendar-month" aria-live="polite">
          <strong>{monthLabel}</strong>
          <span>{monthTotal.toLocaleString()} solved</span>
        </div>
        <div className="calendar-navigation">
          <button
            type="button"
            aria-label="Previous month"
            disabled={month <= oldestMonth}
            onClick={() => selectMonth(-1)}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={month >= currentMonth}
            onClick={() => selectMonth(1)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {weekdays.map((weekday) => (
          <span className="calendar-weekday" key={weekday}>
            {weekday}
          </span>
        ))}
        {Array.from({ length: Number(lastDate.slice(8)) }, (_, index) => {
          const date = shift(first, index);
          const column = (leading + index) % 7;
          const style =
            index === 0 ? { gridColumnStart: leading + 1 } : undefined;
          if (date > day) {
            return (
              <span
                className="calendar-day calendar-future"
                style={style}
                key={date}
              >
                {index + 1}
              </span>
            );
          }
          const count = counts.get(date) ?? 0;
          const label = dateFormat.format(new Date(date + "T12:00:00Z"));
          const countLabel = count.toLocaleString() + " solved";
          return (
            <button
              key={date}
              type="button"
              className="calendar-day"
              style={style}
              aria-label={label + ", " + countLabel}
              aria-current={date === day ? "date" : undefined}
              data-intensity={Math.min(count, 4)}
              data-edge={column < 2 ? "start" : column > 4 ? "end" : undefined}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") setActiveDate(date);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== "touch") setActiveDate(null);
              }}
              onFocus={() => setActiveDate(date)}
              onBlur={() => setActiveDate(null)}
              onClick={() => setActiveDate(date)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setActiveDate(null);
              }}
            >
              {index + 1}
              {date === activeDate && (
                <span
                  className="chart-tooltip calendar-tooltip"
                  aria-hidden="true"
                >
                  <strong>{label}</strong>
                  <span>{countLabel}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        className="calendar-scale"
        aria-label="Color scale from zero to four or more solves"
      >
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <i data-intensity={level} key={level} aria-hidden="true" />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
