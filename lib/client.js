import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;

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
