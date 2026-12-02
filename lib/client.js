import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const origin = url ? new URL(url).origin : null;

function fetchWithSession(input, init) {
  const request = input instanceof Request ? input : null;
  const requestUrl = new URL(request?.url ?? input, url);
  if (
    requestUrl.origin === origin &&
    requestUrl.pathname.startsWith("/rest/v1/")
  ) {
    const authorization = new Headers(init?.headers ?? request?.headers).get(
      "Authorization",
    );
    // The client falls back to the publishable key if session refresh fails.
    // This app's database routes always require a signed-in member.
    if (!authorization || authorization === `Bearer ${key}`) {
      return Promise.resolve(
        Response.json(
          {
            code: "APP_SESSION_UNAVAILABLE",
            message: "Member session unavailable.",
          },
          { status: 401 },
        ),
      );
    }
  }
  return fetch(input, init);
}

export const db =
  url && key ? createClient(url, key, { global: { fetch: fetchWithSession } }) : null;

// PostgREST limits page size. Page through the full group history for accurate stats.
export async function allRows(table, { day, order = "id" } = {}) {
  let result = [];
  for (let from = 0; ; from += 500) {
    let query = db.from(table).select("*");
    if (day) query = query.eq("day", day);
    const { data, error } = await query.order(order).range(from, from + 499);
    if (error) throw error;
    result = result.concat(data);
    if (data.length < 500) return result;
  }
}
