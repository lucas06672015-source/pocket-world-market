import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const startAppDownload = createServerFn({ method: "POST" })
  .validator(z.object({ appId: z.uuid() }).strict())
  .handler(async ({ data }) => {
    const url = z.url().parse(process.env["SUPABASE_URL"]);
    const key = z.string().min(1).parse(process.env["SUPABASE_ANON_KEY"] ?? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
    const publicClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    // Every caller may download published apps; no arbitrary bucket or path is accepted.
    const app = await publicClient.from("apps")
      .select("id,owner_id,file_path,file_name").eq("id", data.appId).maybeSingle();
    if (app.error !== null || app.data === null || !app.data.file_path.startsWith(`${app.data.owner_id}/`)) {
      throw new Error("App indisponível para download.");
    }
    let userId: string | null = null;
    const authorization = getRequestHeader("Authorization");
    if (authorization !== undefined && authorization.startsWith("Bearer ")) {
      const user = await publicClient.auth.getUser(authorization.slice(7));
      if (user.error !== null || user.data.user === null) {
        throw new Error("Entre novamente na sua conta.");
      }
      userId = user.data.user.id;
    }
    // Public authorization above must succeed before using privileged storage access.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const signed = await supabaseAdmin.storage.from("app-files")
      .createSignedUrl(app.data.file_path, 600, { download: app.data.file_name });
    if (signed.error !== null) {
      throw new Error("Não foi possível baixar o arquivo.");
    }
    let points = 0;
    let historySaved = userId === null;
    if (userId !== null) {
      const recorded = await supabaseAdmin.rpc("record_verified_download", { _user_id: userId, _app_id: app.data.id });
      if (recorded.error === null) {
        points = recorded.data;
        historySaved = true;
      }
    }
    const browserUrl = z.url().parse(import.meta.env["VITE_SUPABASE_URL"]);
    return { signedUrl: signed.data.signedUrl.replace(url, browserUrl), fileName: app.data.file_name, points, historySaved };
  });