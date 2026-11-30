import test from "node:test";
import assert from "node:assert/strict";
import { authErrorMessage, signupFeedback } from "../lib/auth-feedback.mjs";

test("duplicate signup includes both explicit errors and empty identities", () => {
  const feedback = signupFeedback({ session: null, user: { identities: [] } });
  assert.equal(feedback.type, "error");
  assert.match(feedback.text, /already exists/);
  assert.equal(feedback.text, authErrorMessage({ code: "email_exists" }));
  assert.equal(
    feedback.text,
    authErrorMessage({ message: "User already registered" }),
  );
});

test("pending confirmation and a missing identities field avoid a definite account-created claim", () => {
  for (const user of [{ identities: [{ id: "identity" }] }, {}]) {
    const feedback = signupFeedback({ session: null, user });
    assert.equal(feedback.type, "success");
    assert.match(feedback.text, /confirmation email/);
    assert.match(feedback.text, /already have an account/);
  }
  assert.equal(
    signupFeedback({ session: { user: {} }, user: { identities: [] } }),
    null,
  );
});

test("incorrect login and missing account use the same actionable message", () => {
  assert.equal(
    authErrorMessage({ code: "invalid_credentials" }),
    authErrorMessage({ code: "user_not_found" }),
  );
  assert.match(
    authErrorMessage({ code: "email_not_confirmed" }),
    /Confirm your email/,
  );
  assert.match(authErrorMessage({ code: "weak_password" }), /longer password/);
});

test("rate limits, network errors, and server failures have distinct guidance", () => {
  assert.match(authErrorMessage({ status: 429 }), /Too many attempts/);
  assert.match(
    authErrorMessage({ code: "over_email_send_rate_limit", status: 429 }),
    /confirmation emails/,
  );
  assert.match(
    authErrorMessage(new TypeError("Failed to fetch")),
    /internet connection/,
  );
  assert.match(
    authErrorMessage({ name: "AuthRetryableFetchError", status: 503 }),
    /temporarily unavailable/,
  );
  assert.match(authErrorMessage({ code: "request_timeout" }), /took too long/);
});

test("unknown errors show a safe fallback without server internals", () => {
  assert.equal(
    authErrorMessage({
      code: "new_code",
      message: "Internal database stack trace",
    }),
    "We could not complete your request. Please try again.",
  );
  assert.match(
    authErrorMessage({ code: "email_address_not_authorized" }),
    /group organizer/,
  );
});
