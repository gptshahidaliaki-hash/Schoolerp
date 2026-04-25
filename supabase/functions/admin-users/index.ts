import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const headers = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      return new Response(JSON.stringify({ error: "Server config error" }), { status: 500, headers });
    }

    const authHeader = req.headers.get("Authorization")!;
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers });

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleData } = await adminClient.from("user_roles").select("role").eq("user_id", caller.id).maybeSingle();
    if (roleData?.role !== "admin" && roleData?.role !== "super_admin") {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers });
    }

    const { action, ...payload } = await req.json();

    if (action === "list") {
      const { data, error } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
      if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers });
      return new Response(JSON.stringify({ users: data.users }), { headers });
    }

    if (action === "create") {
      const { email, password, full_name, role, national_id, employment_status } = payload;
      const { data: newUser, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name },
      });
      if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers });

      await adminClient.from("user_roles").insert({ user_id: newUser.user.id, role });
      const profileUpdate: Record<string, string> = {};
      if (national_id) profileUpdate.national_id = national_id;
      if (employment_status) profileUpdate.employment_status = employment_status;
      if (Object.keys(profileUpdate).length > 0) {
        await adminClient.from("profiles").update(profileUpdate).eq("user_id", newUser.user.id);
      }
      return new Response(JSON.stringify({ user: newUser.user }), { headers });
    }

    if (action === "update") {
      const { user_id, email, full_name, role, national_id, employment_status } = payload;
      const { error } = await adminClient.auth.admin.updateUserById(user_id, {
        email,
        user_metadata: { full_name },
      });
      if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers });

      const profileUpdate: Record<string, string> = { full_name, email, national_id: national_id || "" };
      if (employment_status) profileUpdate.employment_status = employment_status;
      await adminClient.from("profiles").update(profileUpdate).eq("user_id", user_id);
      await adminClient.from("user_roles").update({ role }).eq("user_id", user_id);
      return new Response(JSON.stringify({ success: true }), { headers });
    }

    if (action === "delete") {
      const { user_id } = payload;
      if (user_id === caller.id) {
        return new Response(JSON.stringify({ error: "Cannot delete yourself" }), { status: 400, headers });
      }
      const { error } = await adminClient.auth.admin.deleteUser(user_id);
      if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers });
      return new Response(JSON.stringify({ success: true }), { headers });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
