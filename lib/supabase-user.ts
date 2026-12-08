import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase";

// Acts as the signed-in person, so row-level security limits them to their own sites.
export async function userDb() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a server component: the middleware refreshes cookies instead.
        }
      },
    },
  });
}

export async function currentUser() {
  const supabase = await userDb();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}
