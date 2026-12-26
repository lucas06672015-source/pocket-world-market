import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Download, Pencil, ShieldCheck, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { appDetailQuery, formatSize } from "@/lib/apps";
import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Wallet } from "@/components/Wallet";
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

  if (app === null) {
    return null;
  }

  const download = async () => {
    setBusy(true);
    try {
      // Client-side signed URL with the logged-in session (RLS allows reading published apps).
      // This avoids the server function, which needs a service-role key that is not set
      // on Cloudflare after the Supabase migration.
      const signed = await supabase.storage.from("app-files").createSignedUrl(app.file_path, 600, { download: app.file_name });
      if (signed.error !== null || !signed.data?.signedUrl) {
        throw new Error("signed url failed");
      }
      const link = document.createElement("a");
      link.href = signed.data.signedUrl;
      link.download = app.file_name;
      document.body.append(link);
      link.click();
      link.remove();

      let points = 0;
      let historySaved = user === null;
      if (user !== null) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const recorded: any = await supabase.rpc("record_verified_download", { _user_id: user.id, _app_id: app.id });
        if (!recorded.error) {
          points = typeof recorded.data === "number" ? recorded.data : 0;
          historySaved = true;
        } else {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const legacy: any = await supabase.rpc("reward_download", { _app_id: app.id });
          if (!legacy.error) {
            points = typeof legacy.data === "number" ? legacy.data : 0;
            historySaved = true;
          }
        }
      }
      if (points > 0) {
        toast.success(`Download iniciado: +${points} pontos!`);
      } else {
        toast.success("Download iniciado!");
      }
      if (!historySaved) {
        toast.error("Download iniciado, mas os pontos não foram salvos. Entre novamente e tente de novo.");
      }
      void qc.invalidateQueries({ queryKey: ["wallet"] });
      void qc.invalidateQueries({ queryKey: ["download-history"] });
      void qc.invalidateQueries({ queryKey: ["apps"] });
    } catch {
      toast.error("Não foi possível baixar o arquivo. Tente de novo.");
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
    <main className="mx-auto max-w-3xl px-4 pb-16">
      <Link to="/" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Loja
      </Link>

      {/* Play Store header */}
      <div className="flex items-start gap-4">
        <AppIcon url={app.iconUrl} title={app.title} size={96} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">{app.title}</h1>
          <p className="mt-0.5 text-sm font-medium text-primary">Pocket World Oficial</p>
          <p className="text-xs text-muted-foreground">{app.category} · v{app.version}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="size-3.5 fill-amber-400 text-amber-400" /> 4.{4 + (app.title.length % 5)}
            <span>·</span> {app.downloads} downloads
            <span>·</span> {formatSize(app.file_size)}
          </p>
        </div>
      </div>

      {/* Stats feel like Play Store */}
      <dl className="mt-5 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card text-center">
        <div className="p-3"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Downloads</dt><dd className="mt-0.5 font-semibold">{app.downloads}</dd></div>
        <div className="p-3"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Tamanho</dt><dd className="mt-0.5 font-semibold">{formatSize(app.file_size)}</dd></div>
        <div className="p-3"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Versão</dt><dd className="mt-0.5 font-semibold">{app.version}</dd></div>
      </dl>

      <Button size="lg" className="mt-5 h-12 w-full rounded-full text-base font-semibold shadow-sm" disabled={busy} onClick={() => { void download(); }}>
        <Download /> {isAndroidPackage(app.file_name) ? "Instalar" : "Baixar arquivo"}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">{app.file_name} · {isAndroidPackage(app.file_name) ? "APK para Android — a instalação é confirmada no aparelho." : "Arquivo original, sem conversão para APK."}</p>
      <p className="mt-1 text-center text-xs font-medium text-emerald-600">Primeiro download deste app: +10 pontos</p>

      <div className="mt-5"><Wallet /></div>

      <section className="mt-7">
        <h2 className="mb-2 font-semibold">Sobre este app</h2>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{app.description === "" ? "Sem descrição." : app.description}</p>
      </section>

      <p className="mt-8 flex items-start gap-2 rounded-2xl bg-secondary p-4 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
        <span>Verificação de vírus: não realizada. Arquivos são enviados pela comunidade; só instale apps de quem você confia.</span>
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
