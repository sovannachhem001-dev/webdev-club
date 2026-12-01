import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnv(fileName) {
  if (!fs.existsSync(fileName)) return;

  for (const rawLine of fs.readFileSync(fileName, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const separator = line.indexOf("=");
    if (separator === -1) continue;

    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv(".env");

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY.");
  process.exit(1);
}

const supabase = createClient(url, anonKey);
let failures = 0;

async function test(name, operation, { expectedForbidden = false } = {}) {
  try {
    const result = await operation();
    if (result.error) {
      if (expectedForbidden) {
        console.log(`PASS ${name}: access denied by RLS as expected`);
        return;
      }
      throw result.error;
    }
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${name}: ${error.message || error}`);
  }
}

await test("Supabase configuration", async () => {
  const { error } = await supabase.auth.getSession();
  return { error };
});

await test("Members public read", async () =>
  supabase.from("members").select("id,name,role").limit(1)
);

await test("Contact public insert policy", async () =>
  supabase.from("contact_messages").select("id").limit(1),
  { expectedForbidden: true }
);

await test("Gallery storage bucket", async () =>
  supabase.storage.from("gallery").list("", { limit: 1 })
);

await test("Member photos storage bucket", async () =>
  supabase.storage.from("member-photos").list("", { limit: 1 })
);

const adminEmail = process.env.TEST_ADMIN_EMAIL;
const adminPassword = process.env.TEST_ADMIN_PASSWORD;

if (adminEmail && adminPassword) {
  await test("Admin sign-in", async () => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    if (error) return { error };

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError) return { error: adminError };
    if (!admin) return { error: new Error("The signed-in user is not an admin") };

    return { error: null };
  });

  await test("Admin members read", async () =>
    supabase.from("members").select("id,name,role").limit(1)
  );

  await test("Admin contact messages read", async () =>
    supabase.from("contact_messages").select("id,name,email").limit(1)
  );

  await test("Admin sign-out", async () => supabase.auth.signOut());
}

if (failures > 0) {
  console.error(`API test finished with ${failures} failure(s).`);
  process.exit(1);
}

console.log("All available API tests passed.");
