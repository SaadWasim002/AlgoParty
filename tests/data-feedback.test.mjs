import assert from "node:assert/strict";
import test from "node:test";
import { dataErrorMessage } from "../lib/data-feedback.mjs";

const fallback = "Could not save this entry. Try again.";

test("missing sessions and access denials receive different guidance", () => {
  assert.match(
    dataErrorMessage({ code: "APP_SESSION_UNAVAILABLE" }, fallback),
    /sign in again/,
  );
  assert.match(
    dataErrorMessage({ code: "PGRST303" }, fallback),
    /session is unavailable/,
  );
  assert.match(
    dataErrorMessage(
      { code: "42501", message: "permission denied for table daily_targets" },
      fallback,
    ),
    /contact the party organizer/,
  );
});

test("distinguishes connection loss, service failure, and timeouts", () => {
  assert.match(
    dataErrorMessage({ message: "TypeError: Failed to fetch" }, fallback),
    /Check your connection/,
  );
  assert.match(
    dataErrorMessage({ code: "PGRST001" }, fallback),
    /temporarily unavailable/,
  );
  assert.match(dataErrorMessage({ code: "PGRST003" }, fallback), /timed out/);
});

test("keeps app validation messages and uses a fallback for unknown database errors", () => {
  const message = "Refresh your daily target and try again.";
  assert.equal(dataErrorMessage({ code: "P0001", message }, fallback), message);
  assert.equal(
    dataErrorMessage({ code: "42P01", message: "relation does not exist" }, fallback),
    fallback,
  );
  assert.equal(
    dataErrorMessage(new Error("Enter a problem name or URL."), fallback),
    "Enter a problem name or URL.",
  );
});
