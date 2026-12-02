import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Download, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { appDetailQuery, formatSize } from "@/lib/apps";
import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Wallet } from "@/components/Wallet";
import { useServerFn } from "@tanstack/react-start";
import { startAppDownload } from "@/lib/downloads.functions";
import { isAndroidPackage } from "@/lib/files";

export const Route = createFileRoute("/apps/$id")({
  loader: async ({ context, params }) => {
    const app = await context.queryClient.ensureQueryData(appDetailQuery(params.id));
    if (app === null) {
      throw notFound();
    }
    return { title: app.title, description: app.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData === undefined ? "App — Lojinha de apps global" : `${loaderData.title} — Lojinha de apps global`;
    const description = loaderData === undefined ? "App na Lojinha de apps global" : loaderData.description.slice(0, 150);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: AppPage,
  errorComponent: () => <p className="p-8 text-center">Não foi possível carregar este app.</p>,
  notFoundComponent: () => (
    <div className="p-8 text-center">
      <p>App não encontrado.</p>
      <Link to="/" className="text-primary underline">Voltar à loja</Link>
    </div>
  ),
});

function AppPage() {
  const { id } = Route.useParams();
  const { data: app } = useSuspenseQuery(appDetailQuery(id));
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const beginDownload = useServerFn(startAppDownload);

  if (app === null) {
    return null;
  }

  const download = async () => {
    setBusy(true);
    try {
      const data = await beginDownload({ data: { appId: app.id } });
      const link = document.createElement("a");
      link.href = data.signedUrl;
      link.download = data.fileName;
      document.body.append(link);
      link.click();
      link.remove();
      if (data.points > 0) {
        toast.success(`Download iniciado: +${data.points} pontos!`);
      }
      if (!data.historySaved) {
        toast.error("Download iniciado, mas o histórico não pôde ser salvo.");
      }
      void qc.invalidateQueries({ queryKey: ["wallet"] });
      void qc.invalidateQueries({ queryKey: ["download-history"] });
      void qc.invalidateQueries({ queryKey: ["apps"] });
    } catch {
      toast.error("Não foi possível baixar o arquivo.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Remover este app da loja?")) {
      return;
    }
    const paths = [app.file_path];
    await supabase.storage.from("app-files").remove(paths);
    if (app.icon_path !== null) {
      await supabase.storage.from("app-icons").remove([app.icon_path]);
    }
    const { error } = await supabase.from("apps").delete().eq("id", app.id);
    if (error !== null) {
      toast.error("Não foi possível remover.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["apps"] });
    toast.success("App removido");
    void navigate({ to: "/" });
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Loja
      </Link>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <AppIcon url={app.iconUrl} title={app.title} size={112} />
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold">{app.title}</h1>
          <p className="text-muted-foreground">{app.category}</p>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border text-center">
        <div className="p-3"><dt className="text-xs text-muted-foreground">Versão</dt><dd className="font-semibold">{app.version}</dd></div>
        <div className="p-3"><dt className="text-xs text-muted-foreground">Tamanho</dt><dd className="font-semibold">{formatSize(app.file_size)}</dd></div>
        <div className="p-3"><dt className="text-xs text-muted-foreground">Downloads</dt><dd className="font-semibold">{app.downloads}</dd></div>
      </dl>
      <Button size="lg" className="mt-6 h-12 w-full text-base" disabled={busy} onClick={() => { void download(); }}>
        <Download /> {isAndroidPackage(app.file_name) ? "INSTALAR" : "BAIXAR ARQUIVO"}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">{app.file_name}</p>
      <p className="mt-2 text-center text-xs text-muted-foreground">{isAndroidPackage(app.file_name) ? "O arquivo será baixado. A instalação é confirmada no seu aparelho; APKs são para Android." : "Arquivo original, sem conversão para APK."}</p>
      <div className="mt-6"><Wallet /></div>
      <section className="mt-8">
        <h2 className="mb-2 font-semibold">Sobre</h2>
        <p className="whitespace-pre-wrap text-muted-foreground">{app.description === "" ? "Sem descrição." : app.description}</p>
      </section>
      <p className="mt-8 rounded-2xl bg-secondary p-4 text-xs text-muted-foreground">
        Verificação de vírus: não realizada. Arquivos são enviados pela comunidade; não há garantia de segurança. Só instale apps de quem você confia.
      </p>
      {user !== null && user.id === app.owner_id ? (
        <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild>
          <Link to="/editar/$id" params={{ id: app.id }}><Pencil /> Atualizar / mudar nome</Link>
        </Button>
        <Button variant="outline" className="text-destructive" onClick={() => { void remove(); }}>
          <Trash2 /> Remover meu app
        </Button>
        </div>
      ) : null}
    </main>
  );
}
