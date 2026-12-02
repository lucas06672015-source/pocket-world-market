import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type AppRow = Tables<"apps">;
export type AppWithIcon = AppRow & { iconUrl: string | null };

export const CATEGORIES = ["Jogos", "Ação", "Puzzle", "Corrida", "Arcade", "Ferramentas", "Outros"];

async function withIcons(rows: Array<AppRow>): Promise<Array<AppWithIcon>> {
  const paths = rows.flatMap((r) => (r.icon_path === null ? [] : [r.icon_path]));
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage.from("app-icons").createSignedUrls(paths, 3600);
    for (const item of data ?? []) {
      if (item.path !== null && item.signedUrl !== null && item.signedUrl !== "") {
        urls.set(item.path, item.signedUrl);
      }
    }
  }
  return rows.map((r) => ({ ...r, iconUrl: r.icon_path === null ? null : (urls.get(r.icon_path) ?? null) }));
}

export const appsListQuery = queryOptions({
  queryKey: ["apps", "list"],
  queryFn: async (): Promise<Array<AppWithIcon>> => {
    const { data, error } = await supabase
      .from("apps")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error !== null) {
      throw new Error(error.message);
    }
    return withIcons(data);
  },
});

function buildDetailQuery(id: string) {
  return queryOptions({
    queryKey: ["apps", "detail", id],
    queryFn: async (): Promise<AppWithIcon | null> => {
      const { data, error } = await supabase.from("apps").select("*").eq("id", id).maybeSingle();
      if (error !== null) {
        throw new Error(error.message);
      }
      if (data === null) {
        return null;
      }
      const list = await withIcons([data]);
      return list[0] ?? null;
    },
  });
}

export function appDetailQuery(id: string): ReturnType<typeof buildDetailQuery> {
  return buildDetailQuery(id);
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
