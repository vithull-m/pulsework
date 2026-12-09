import "dotenv/config";
import { supabase } from "./src/lib/supabase.js";

const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
const name = process.env.ADMIN_NAME?.trim();
const password = process.env.ADMIN_PASSWORD;

if (!email || !name || !password) {
  throw new Error("ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD are required.");
}

let authUser;
for (let page = 1; !authUser; page += 1) {
  const { data, error } = await supabase.auth.admin.listUsers({
    page,
    perPage: 1000,
  });
  if (error) throw error;
  authUser = data.users.find((user) => user.email?.toLowerCase() === email);
  if (data.users.length < 1000) break;
}

if (!authUser) {
  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    });
  if (createError) throw createError;
  authUser = created.user;
}

const { error: profileError } = await supabase.from("profiles").upsert(
  {
    id: authUser.id,
    name,
    email,
    role: "admin",
    blocked: false,
  },
  { onConflict: "id" },
);
if (profileError) throw profileError;

console.log("Admin profile is ready:", email);
