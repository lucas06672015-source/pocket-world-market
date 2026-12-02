import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

function buildDeveloperQuery(userId: string) {
  return queryOptions({
    queryKey: ["developer", userId],
    queryFn: async () => {
      const result = await supabase.from("developer_accounts").select("email,created_at").eq("user_id", userId).maybeSingle();
      if (result.error !== null) {
        throw new Error("Não foi possível carregar o cadastro de desenvolvedor.");
      }
      return result.data;
    },
  });
}

export function developerAccountQuery(userId: string): ReturnType<typeof buildDeveloperQuery> {
  return buildDeveloperQuery(userId);
}

function buildHistoryQuery(userId: string) {
  return queryOptions({
    queryKey: ["download-history", userId],
    queryFn: async () => {
      const result = await supabase.from("app_downloads")
        .select("app_id,created_at,apps(title,category,file_name)")
        .eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
      if (result.error !== null) {
        throw new Error("Não foi possível carregar seus downloads.");
      }
      return result.data;
    },
  });
}

export function downloadHistoryQuery(userId: string): ReturnType<typeof buildHistoryQuery> {
  return buildHistoryQuery(userId);
}