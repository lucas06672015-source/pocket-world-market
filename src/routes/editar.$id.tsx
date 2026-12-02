import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { appDetailQuery, CATEGORIES, formatSize } from "@/lib/apps";
import { fileContentType, MAX_FILE_BYTES, safeFileName } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/editar/$id")({
  loader: async ({ context, params }) => {
    const app = await context.queryClient.ensureQueryData(appDetailQuery(params.id));
    if (app === null) {
      throw notFound();
    }
    return null;
  },
  head: () => ({
    meta: [
      { title: "Atualizar app — Lojinha de apps global" },
      { name: "description", content: "Mude o nome ou envie uma nova versão do seu app." },
      { property: "og:title", content: "Atualizar app — Lojinha de apps global" },
      { property: "og:description", content: "Mude o nome ou envie uma nova versão do seu app." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditPage,
  errorComponent: () => <p className="p-8 text-center">Não foi possível carregar este app.</p>,
  notFoundComponent: () => <p className="p-8 text-center">App não encontrado.</p>,
});

function EditPage() {
  const { id } = Route.useParams();
  const { data: app } = useSuspenseQuery(appDetailQuery(id));
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState(app?.title ?? "");
  const [description, setDescription] = useState(app?.description ?? "");
  const [category, setCategory] = useState(app?.category ?? "Jogos");
  const [version, setVersion] = useState(app?.version ?? "1.0");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  if (app === null || loading) {
    return <main className="p-8 text-center text-muted-foreground">Carregando…</main>;
  }
  if (user?.id !== app.owner_id) {
    return (
      <main className="p-8 text-center">
        <p>Só quem publicou este app pode atualizá-lo.</p>
        <Link to="/apps/$id" params={{ id }} className="text-primary underline">Voltar</Link>
      </main>
    );
  }

  const submit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (title.trim() === "") {
      toast.error("Dê um nome ao app.");
      return;
    }
    if (file !== null && file.size > MAX_FILE_BYTES) {
      toast.error("O arquivo pode ter até 500 MB.");
      return;
    }
    setSaving(true);
    const changes: TablesUpdate<"apps"> = {
      title: title.trim(),
      description: description.trim(),
      category,
      version: version.trim() === "" ? app.version : version.trim(),
    };
    if (file !== null) {
      const path = `${user.id}/${Date.now()}-${safeFileName(file.name)}`;
      const up = await supabase.storage.from("app-files").upload(path, file, {
        contentType: fileContentType(file.name, file.type),
      });
      if (up.error !== null) {
        setSaving(false);
        toast.error("Falha ao enviar a nova versão.");
        return;
      }
      changes.file_path = path;
      changes.file_name = file.name;
      changes.file_size = file.size;
    }
    const { error } = await supabase.from("apps").update(changes).eq("id", app.id);
    setSaving(false);
    if (error !== null) {
      toast.error("Não foi possível salvar.");
      return;
    }
    if (file !== null) {
      await supabase.storage.from("app-files").remove([app.file_path]);
    }
    await qc.invalidateQueries({ queryKey: ["apps"] });
    toast.success("App atualizado!");
    void navigate({ to: "/apps/$id", params: { id } });
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="font-display text-3xl font-bold">Atualizar app</h1>
      <p className="mt-1 text-muted-foreground">Mude o nome ou envie uma nova versão.</p>
      <form onSubmit={(e) => { void submit(e); }} className="mt-6 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="title">Nome</Label>
          <Input id="title" value={title} onChange={(e) => { setTitle(e.target.value); }} maxLength={60} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="cat">Categoria</Label>
            <select id="cat" value={category} onChange={(e) => { setCategory(e.target.value); }} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ver">Versão</Label>
            <Input id="ver" value={version} onChange={(e) => { setVersion(e.target.value); }} maxLength={20} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="desc">Descrição</Label>
          <Textarea id="desc" rows={4} value={description} onChange={(e) => { setDescription(e.target.value); }} maxLength={2000} />
        </div>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-primary/50 bg-card p-6 text-center hover:border-primary">
          <FileUp className="size-7 text-primary" />
          <span className="font-semibold">{file === null ? "Enviar nova versão (opcional)" : file.name}</span>
          <span className="text-xs text-muted-foreground">
            {file === null ? `Arquivo atual: ${app.file_name}` : formatSize(file.size)}
          </span>
          <input type="file" className="sr-only" aria-label="Nova versão" onChange={(e) => { setFile(e.target.files?.[0] ?? null); }} />
        </label>
        <Button type="submit" size="lg" className="h-12 w-full" disabled={saving}>
          {saving ? <><Loader2 className="animate-spin" /> Salvando…</> : "Salvar atualização"}
        </Button>
      </form>
    </main>
  );
}
