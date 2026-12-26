import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const startAppDownload = createServerFn({ method: "POST" })
  .validator(z.object({ appId: z.uuid() }).strict())
  .handler(async ({ data }) => {
    const url = z.url().parse(process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"]);
    const key = z.string().min(1).parse(process.env["SUPABASE_ANON_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"] ?? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
    const authorization = getRequestHeader("Authorization");
    const bearer = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

    const makeClient = (token: string | null) => createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: token ? { Authorization: `Bearer ${token}` } : {}, fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        if (token) headers.set("Authorization", `Bearer ${token}`);
        return fetch(input, { ...init, headers });
      } },
    });

    const publicClient = makeClient(null);
    const app = await publicClient.from("apps")
      .select("id,owner_id,file_path,file_name").eq("id", data.appId).maybeSingle();
    if (app.error !== null || app.data === null || !app.data.file_path.startsWith(`${app.data.owner_id}/`)) {
      throw new Error("App indisponível para download.");
    }

    let userId: string | null = null;
    if (bearer) {
      const user = await publicClient.auth.getUser(bearer);
      if (user.error !== null || user.data.user === null) {
        throw new Error("Entre novamente na sua conta.");
      }
      userId = user.data.user.id;
    }

    // Use the logged-in user's client when available so RLS + RPCs granted to
    // `authenticated` work without a service-role key (fixes credits after the
    // Supabase migration, where SUPABASE_SERVICE_ROLE_KEY is not configured).
    const client = bearer ? makeClient(bearer) : publicClient;

    const signed = await client.storage.from("app-files")
      .createSignedUrl(app.data.file_path, 600, { download: app.data.file_name });
    if (signed.error !== null) {
      // Fall back to the public client for anonymous/public reads.
      const fallback = await publicClient.storage.from("app-files")
        .createSignedUrl(app.data.file_path, 600, { download: app.data.file_name });
      if (fallback.error !== null) throw new Error("Não foi possível baixar o arquivo.");
      var signedUrlFinal = fallback.data.signedUrl;
    } else {
      var signedUrlFinal = signed.data.signedUrl;
    }

    let points = 0;
    let historySaved = userId === null;
    if (userId !== null) {
      // Prefer the verified-download RPC (counts + rewards). It now validates
      // that _user_id matches the caller, so authenticated users can call it.
      const recorded = await client.rpc("record_verified_download", { _user_id: userId, _app_id: app.data.id });
      if (recorded.error === null) {
        points = typeof recorded.data === "number" ? recorded.data : 0;
        historySaved = true;
      } else {
        // Fallback: legacy reward RPC (grants +10 points, records history).
        const legacy = await client.rpc("reward_download", { _app_id: app.data.id });
        if (legacy.error === null) {
          points = typeof legacy.data === "number" ? legacy.data : 0;
          historySaved = true;
        }
      }
    }
    const browserUrl = z.url().parse(import.meta.env["VITE_SUPABASE_URL"] ?? url);
    const signedUrl = signedUrlFinal!.replace(url, browserUrl);
    return { signedUrl, fileName: app.data.file_name, points, historySaved };
  });
