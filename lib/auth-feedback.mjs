const messages = {
  user_already_exists:
    "An account with this email already exists. Sign in to continue.",
  email_exists:
    "An account with this email already exists. Sign in to continue.",
  invalid_credentials:
    "The email or password is incorrect. Check both and try again.",
  user_not_found:
    "The email or password is incorrect. Check both and try again.",
  email_not_confirmed:
    "Confirm your email before signing in. Check your inbox and spam folder for the confirmation link.",
  weak_password:
    "This password is too weak. Use a longer password with a mix of letters, numbers, and symbols.",
  email_address_invalid: "Enter a valid email address.",
  email_address_not_authorized:
    "We could not send a confirmation email to this address. Contact the group organizer to enable email delivery.",
  over_email_send_rate_limit:
    "Too many confirmation emails have been requested. Wait a few minutes before trying again.",
  over_request_rate_limit:
    "Too many attempts. Wait a few minutes, then try again.",
  signup_disabled:
    "New account registration is currently closed. Existing members can still sign in.",
  email_provider_disabled:
    "Email sign-in is currently unavailable. Contact the group organizer.",
  user_banned:
    "This account is currently restricted. Contact the group organizer.",
  otp_expired:
    "This confirmation link has expired or has already been used. Try signing in if you have already confirmed your email.",
  session_expired: "Your session has expired. Sign in again to continue.",
  session_not_found: "Your session has expired. Sign in again to continue.",
  refresh_token_not_found:
    "Your session has expired. Sign in again to continue.",
  refresh_token_already_used:
    "Your session has expired. Sign in again to continue.",
  request_timeout:
    "The request took too long. Check your connection and try again.",
  captcha_failed: "Verification failed. Refresh the page and try again.",
};

export function authErrorMessage(error) {
  if (Object.hasOwn(messages, error?.code)) return messages[error.code];
  if (error?.status === 429) return messages.over_request_rate_limit;
  if (error?.status >= 500)
    return "Account services are temporarily unavailable. Please try again shortly.";
  if (
    error?.name === "AuthRetryableFetchError" ||
    error instanceof TypeError ||
    /failed to fetch|network request failed|networkerror/i.test(
      error?.message || "",
    )
  )
    return "We could not connect. Check your internet connection and try again.";
  if (/user already registered/i.test(error?.message || ""))
    return messages.user_already_exists;
  return "We could not complete your request. Please try again.";
}

export function signupFeedback(data) {
  if (!data.session && data.user?.identities?.length === 0) {
    return {
      type: "error",
      text: authErrorMessage({ code: "user_already_exists" }),
    };
  }
  if (!data.session) {
    return {
      type: "success",
      text: "Check your inbox and spam folder for a confirmation email. Follow the link, then sign in. If you already have an account, sign in with your existing password.",
    };
  }
  return null;
}
