import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FileUp, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, formatSize } from "@/lib/apps";
import { developerAccountQuery } from "@/lib/account";
import { fileContentType, MAX_FILE_BYTES, safeFileName } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/publicar")({
  head: () => ({
    meta: [
      { title: "Publicar jogo — Lojinha de apps global" },
      { name: "description", content: "Envie seu jogo ou app APK direto do celular para a Lojinha de apps global." },
      { property: "og:title", content: "Publicar jogo — Lojinha de apps global" },
      { property: "og:description", content: "Envie seu jogo ou app APK direto do celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Publish,
});

function Publish() {
  const { user, loading } = useAuth();
  const developer = useQuery({ ...developerAccountQuery(user?.id ?? ""), enabled: user !== null });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Jogos");
  const [version, setVersion] = useState("1.0");
  const [file, setFile] = useState<File | null>(null);
  const [icon, setIcon] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  if (loading) {
    return <main className="p-8 text-center text-muted-foreground">Carregando…</main>;
  }
  if (user === null) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Entre para publicar</h1>
        <p className="mt-2 text-muted-foreground">Você precisa de uma conta para enviar jogos.</p>
        <Button asChild className="mt-6">
          <Link to="/entrar">Entrar ou criar conta</Link>
        </Button>
      </main>
    );
  }
  if (developer.isPending) {
    return <main className="p-8 text-center text-muted-foreground">Carregando…</main>;
  }
  if (developer.isError || developer.data === null) {
    return <main className="mx-auto max-w-md px-4 py-12"><h1 className="font-display text-2xl font-bold">Conta de desenvolvedor grátis</h1><Button asChild className="mt-6"><Link to="/configuracoes">Ir para Configurações</Link></Button></main>;
  }

  const submit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (file === null || title.trim() === "") {
      toast.error("Escolha um arquivo e dê um nome ao app.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("O arquivo pode ter até 500 MB.");
      return;
    }
    setSaving(true);
    const stamp = Date.now();
    const filePath = `${user.id}/${stamp}-${safeFileName(file.name)}`;
    const up = await supabase.storage.from("app-files").upload(filePath, file, {
      contentType: fileContentType(file.name, file.type),
    });
    if (up.error !== null) {
      setSaving(false);
      toast.error("Falha ao enviar o arquivo.");
      return;
    }
    let iconPath: string | null = null;
    if (icon !== null) {
      const p = `${user.id}/${stamp}-${safeFileName(icon.name)}`;
      const r = await supabase.storage.from("app-icons").upload(p, icon);
      if (r.error === null) {
        iconPath = p;
      }
    }
    const { data, error } = await supabase
      .from("apps")
      .insert({
        owner_id: user.id,
        title: title.trim(),
        description: description.trim(),
        category,
        version: version.trim() === "" ? "1.0" : version.trim(),
        file_path: filePath,
        file_name: file.name,
        file_size: file.size,
        icon_path: iconPath,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error !== null) {
      await supabase.storage.from("app-files").remove([filePath]);
      if (iconPath !== null) {
        await supabase.storage.from("app-icons").remove([iconPath]);
      }
      toast.error("Não foi possível publicar.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["apps"] });
    toast.success("Publicado!");
    void navigate({ to: "/apps/$id", params: { id: data.id } });
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="font-display text-3xl font-bold">Publicar jogo</h1>
      <p className="mt-1 text-muted-foreground">Escolha o APK ou arquivo que já está no seu celular.</p>
      <p className="mt-2 text-xs text-muted-foreground">Arquivos são mantidos no formato original. Projetos Roblox não são APKs.</p>
      <form onSubmit={(e) => { void submit(e); }} className="mt-6 space-y-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-primary/50 bg-card p-8 text-center hover:border-primary">
          <FileUp className="size-8 text-primary" />
          <span className="font-semibold">{file === null ? "Toque para escolher o arquivo" : file.name}</span>
          <span className="text-xs text-muted-foreground">
            {file === null ? "APK, ZIP ou qualquer arquivo até 500 MB" : formatSize(file.size)}
          </span>
          <input
            type="file"
            className="sr-only"
            aria-label="Arquivo do jogo"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setFile(f ?? null);
              if (f !== undefined && title === "") {
                setTitle(f.name.replace(/\.[^.]+$/u, ""));
              }
            }}
          />
        </label>
        <div className="space-y-2">
          <Label htmlFor="title">Nome</Label>
          <Input id="title" value={title} onChange={(e) => { setTitle(e.target.value); }} maxLength={60} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="cat">Categoria</Label>
            <select
              id="cat"
              value={category}
              onChange={(e) => { setCategory(e.target.value); }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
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
        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-border p-3 hover:bg-secondary">
          <ImagePlus className="size-5 text-primary" />
          <span className="text-sm">{icon === null ? "Ícone (opcional)" : icon.name}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Ícone"
            onChange={(e) => { setIcon(e.target.files?.[0] ?? null); }}
          />
        </label>
        <Button type="submit" size="lg" className="h-12 w-full" disabled={saving}>
          {saving ? <><Loader2 className="animate-spin" /> Enviando…</> : "Publicar"}
        </Button>
      </form>
    </main>
  );
}
