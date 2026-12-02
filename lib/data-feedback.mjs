const sessionMessage =
  "Your session is unavailable. Check your connection and try again. If it still fails, sign in again.";
const serviceMessage =
  "AlgoParty is temporarily unavailable. Wait a moment and try again.";
const timeoutMessage = "The request timed out. Try again.";

const messages = {
  APP_SESSION_UNAVAILABLE: sessionMessage,
  PGRST301: sessionMessage,
  PGRST302: sessionMessage,
  PGRST303: sessionMessage,
  PGRST000: serviceMessage,
  PGRST001: serviceMessage,
  PGRST002: serviceMessage,
  PGRST003: timeoutMessage,
  57014: timeoutMessage,
  42501:
    "Your account does not have access to complete this action. Sign in again or contact the party organizer.",
  23505: "This entry already exists. Refresh and check your practice log.",
};

export function dataErrorMessage(error, fallback) {
  if (Object.hasOwn(messages, error?.code)) return messages[error.code];
  const message = error?.message ?? "";
  if (
    /failed to fetch|fetch failed|network request failed|networkerror|load failed/i.test(
      message,
    )
  ) {
    return "Could not reach AlgoParty. Check your connection and try again.";
  }
  if (error?.name === "TimeoutError" || /request timed out/i.test(message)) {
    return timeoutMessage;
  }
  // Local validation and messages raised by the app's database functions are actionable.
  if (error instanceof Error || error?.code === "P0001") {
    return message || fallback;
  }
  return fallback;
}
