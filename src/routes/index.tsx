import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, Search, Star, TrendingUp, Sparkles, ShieldCheck, ChevronRight, UserPlus } from "lucide-react";
import { appsListQuery, CATEGORIES, formatSize } from "@/lib/apps";
import { AppIcon } from "@/components/AppIcon";
import { Input } from "@/components/ui/input";
import { Wallet } from "@/components/Wallet";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pocket World — Loja de apps e jogos" },
      { name: "description", content: "Baixe e publique jogos e apps APK direto do seu celular. Ganhe pontos a cada download." },
      { property: "og:title", content: "Pocket World — Loja de apps e jogos" },
      { property: "og:description", content: "Baixe e publique jogos e apps APK direto do seu celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(appsListQuery),
  component: Index,
  errorComponent: () => <p className="p-8 text-center">Não foi possível carregar os apps.</p>,
  notFoundComponent: () => <p className="p-8 text-center">Nada aqui.</p>,
});

function starsFor(app: { downloads: number; id: string }) {
  // Deterministic pseudo-rating from downloads/id so the store looks alive without fake reviews API.
  let h = 0;
  for (const c of app.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 4 + ((h + Math.min(9, Math.floor(app.downloads / 50))) % 10) / 10;
}

function Index() {
  const { data: apps } = useSuspenseQuery(appsListQuery);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todos");
  const filtered = useMemo(() => apps.filter(
    (a) => (cat === "Todos" || a.category === cat) && a.title.toLowerCase().includes(q.trim().toLowerCase()),
  ), [apps, cat, q]);

  const featured = useMemo(() => [...apps].sort((a, b) => b.downloads - a.downloads).slice(0, 6), [apps]);
  const heroApp = featured[0];

  // Placeholder for friend requests count – replace with real data when available
  const pendingFriendRequests = 3;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20">
      {/* Hero / Play Store banner */}
      <section className="relative mt-4 overflow-hidden rounded-3xl bg-linear-to-br from-primary via-primary/90 to-emerald-500 px-5 py-8 text-primary-foreground sm:px-8 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-white/10 blur-2xl" />
        <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold"><Sparkles className="size-3.5" /> Loja da comunidade</p>
        <h1 className="font-display mt-3 text-3xl font-bold leading-tight sm:text-5xl">Pocket World</h1>
        <p className="mt-2 max-w-md text-sm text-primary-foreground/85 sm:text-base">Jogos e apps direto no seu celular. Baixe, instale e ganhe <strong>+10 pontos</strong> no primeiro download de cada app. Publique o seu também.</p>
        <div className="relative mt-5 max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar jogos e apps" aria-label="Buscar" className="h-12 rounded-full border-0 bg-white pl-10 text-base text-foreground shadow-lg" />
        </div>
        {heroApp ? (
          <Link to="/apps/$id" params={{ id: heroApp.id }} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary shadow">
            <TrendingUp className="size-4" /> Em alta: {heroApp.title} <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </section>

      <Wallet />

      {/* Amigos - solicitações */}
      <section className="mt-8 rounded-3xl border border-border bg-card p-6 text-center">
        <h2 className="font-display text-lg font-bold mb-2">Amigos</h2>
        <p className="text-sm mb-4">Você tem <span className="font-medium">{pendingFriendRequests}</span> solicitações pendentes.</p>
        <Link to="/amigos" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <UserPlus className="size-4" /> Ver solicitações
        </Link>
      </section>

      {/* Categories */}
      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-2">
        {["Todos", ...CATEGORIES].map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${cat === c ? "bg-primary text-primary-foreground shadow" : "border border-border bg-card hover:bg-secondary"}`}>
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-border p-10 text-center">
          <p className="text-lg font-semibold">Nenhum app encontrado</p>
          <p className="mt-1 text-sm text-muted-foreground">Tente outra busca ou seja o primeiro a publicar!</p>
          <Link to="/publicar" className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground">Publicar app</Link>
        </div>
      ) : (
        <>
          {/* Em alta - horizontal scroll like Play Store */}
          {!q && cat === "Todos" && featured.length > 1 ? (
            <section className="mt-6">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="font-display text-lg font-bold">Em alta</h2>
                <span className="text-xs text-muted-foreground">mais baixados</span>
              </div>
              <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
                {featured.map((a) => (
                  <Link key={a.id} to="/apps/$id" params={{ id: a.id }} className="w-36 shrink-0 rounded-2xl border border-border bg-card p-3 shadow-sm transition hover:shadow-md">
                    <AppIcon url={a.iconUrl} title={a.title} size={72} />
                    <p className="mt-2 truncate text-sm font-semibold">{a.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Star className="size-3 fill-amber-400 text-amber-400" /> {starsFor(a).toFixed(1)} <span>·</span> <Download className="size-3" /> {a.downloads}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{a.category} · {formatSize(a.file_size)}</p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <section className="mt-8">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-bold">{cat === "Todos" && !q ? "Todos os apps" : "Resultados"}</h2>
              <span className="text-xs text-muted-foreground">{filtered.length} {filtered.length === 1 ? "app" : "apps"}</span>
            </div>
            <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
              {filtered.map((a) => (
                <li key={a.id} className="flex items-center gap-3 p-3 transition hover:bg-secondary/60 sm:p-4">
                  <Link to="/apps/$id" params={{ id: a.id }} className="flex min-w-0 flex-1 items-center gap-3">
                    <AppIcon url={a.iconUrl} title={a.title} size={56} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{a.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Star className="size-3 fill-amber-400 text-amber-400" /> {starsFor(a).toFixed(1)}
                        <span>·</span> {a.downloads} downloads
                        <span>·</span> {formatSize(a.file_size)}
                      </p>
                      <p className="text-xs text-muted-foreground">{a.category} · v{a.version}</p>
                    </div>
                  </Link>
                  <Link to="/apps/$id" params={{ id: a.id }} className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm">
                    Instalar
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" /> Apps enviados pela comunidade. Instale só o que você confia — a verificação de vírus não é realizada.</p>
          </section>

          {/* Support section */}
          <section className="mt-8 text-center">
            <p className="text-sm font-medium text-primary-foreground">
              OI SE VCS ENCONTRAREM ALGUM BUG OU PROBLEMA MANDE PARA A GENTEE PELO NOSSO SUPORTE
            </p>
            <a
              href="mailto:pocketworld.oficial@gmail.com?subject=Suporte%20Pocket%20World"
              className="mt-2 inline-block rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-primary/90"
            >
              Suporte
            </a>
          </section>
        </>
      )}
    </main>
  );
}