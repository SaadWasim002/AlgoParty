export function dataErrorMessage(error, fallback) {
  if (error?.code === "APP_SESSION_UNAVAILABLE" || error?.code === "PGRST301") {
    return "Your session is unavailable. Check your connection and try again. If it still fails, sign in again.";
  }
  if (
    /failed to fetch|network request failed|networkerror|load failed/i.test(
      error?.message ?? "",
    )
  ) {
    return "Could not reach AlgoParty. Check your connection and try again.";
  }
  return error?.message || fallback;
}
