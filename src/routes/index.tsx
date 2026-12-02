import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Search } from "lucide-react";
import { appsListQuery, CATEGORIES } from "@/lib/apps";
import { AppIcon } from "@/components/AppIcon";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Wallet } from "@/components/Wallet";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lojinha de apps global — Loja de jogos e apps feita pela comunidade" },
      { name: "description", content: "Baixe e publique jogos e apps APK direto do seu celular." },
      { property: "og:title", content: "Lojinha de apps global — Loja de jogos e apps" },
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

function Index() {
  const { data: apps } = useSuspenseQuery(appsListQuery);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todos");
  const filtered = apps.filter(
    (a) =>
      (cat === "Todos" || a.category === cat) &&
      a.title.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16">
      <section className="py-10 sm:py-14">
        <h1 className="font-display text-4xl font-bold leading-tight sm:text-6xl">
          Jogos da comunidade,
          <br />
          <span className="text-primary">direto no seu celular.</span>
        </h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Baixe APKs publicados por outras pessoas ou envie o seu jogo em segundos.
        </p>
        <div className="relative mt-6 max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
            placeholder="Buscar jogos e apps"
            aria-label="Buscar"
            className="h-11 pl-9"
          />
        </div>
      </section>

      <Wallet />

      <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1">
        {["Todos", ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCat(c);
            }}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors ${
              cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border p-10 text-center">
          <p className="text-lg font-semibold">Nenhum app ainda</p>
          <p className="mt-1 text-sm text-muted-foreground">Seja o primeiro a publicar um jogo!</p>
          <Link to="/configuracoes" className="mt-4 inline-block font-medium text-primary underline">
            Configurações
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a) => (
            <li key={a.id}>
              <Link
                to="/apps/$id"
                params={{ id: a.id }}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-3xl border border-border bg-card p-4 transition-colors hover:border-primary"
              >
                <AppIcon url={a.iconUrl} title={a.title} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{a.title}</p>
                  <p className="truncate text-sm text-muted-foreground">{a.category} · v{a.version}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Download className="size-3" /> {a.downloads} downloads
                  </p>
                </div>
              </Link>
              <Button asChild variant="outline" className="mt-2 w-full">
                <Link to="/apps/$id" params={{ id: a.id }}><Download /> INSTALAR</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
