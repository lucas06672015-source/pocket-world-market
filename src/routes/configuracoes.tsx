import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ChevronRight, Download, LogOut, Mail, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { developerAccountQuery, downloadHistoryQuery } from "@/lib/account";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Wallet } from "@/components/Wallet";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações — Lojinha de apps global" },
    { name: "description", content: "Sua conta, seus downloads e publicação de apps na Lojinha de apps global." },
    { property: "og:title", content: "Configurações — Lojinha de apps global" },
    { property: "og:description", content: "Sua conta, seus downloads e cadastro gratuito de desenvolvedor." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const developer = useQuery({ ...developerAccountQuery(user?.id ?? ""), enabled: user !== null });
  const history = useQuery({ ...downloadHistoryQuery(user?.id ?? ""), enabled: user !== null });
  const [enrolling, setEnrolling] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const enrolled = developer.data !== undefined && developer.data !== null;

  const enroll = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (user === null || user.email === undefined) {
      return;
    }
    const contact = email === "" ? user.email : email.trim();
    if (contact !== user.email) {
      toast.error("Use o mesmo e-mail da sua conta.");
      return;
    }
    setBusy(true);
    const result = await supabase.from("developer_accounts").insert({ user_id: user.id, email: contact });
    setBusy(false);
    if (result.error !== null && result.error.code !== "23505") {
      toast.error("Não foi possível criar o cadastro.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["developer", user.id] });
    setEnrolling(false);
    toast.success("Conta de desenvolvedor criada grátis!");
  };

  const signOut = async () => {
    const result = await supabase.auth.signOut();
    if (result.error !== null) {
      toast.error("Não foi possível sair da conta.");
      return;
    }
    qc.removeQueries({ queryKey: ["developer"] });
    qc.removeQueries({ queryKey: ["download-history"] });
    qc.removeQueries({ queryKey: ["wallet"] });
    toast.success("Você saiu da conta.");
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link to="/" className="mb-5 inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="size-4" /> Loja</Link>
      <h1 className="font-display text-3xl font-bold">Configurações</h1>
      <section className="mt-6 border-y border-border py-5">
        {enrolled ? (
          <Button asChild variant="ghost" className="h-12 w-full justify-between px-0">
            <Link to="/publicar"><span className="flex items-center gap-3"><Upload className="size-5 text-primary" /> Publicar</span><ChevronRight /></Link>
          </Button>
        ) : user === null ? (
          <Button asChild variant="ghost" className="h-12 w-full justify-between px-0">
            <Link to="/entrar"><span className="flex items-center gap-3"><Upload className="size-5 text-primary" /> Publicar</span><ChevronRight /></Link>
          </Button>
        ) : (
          <Button variant="ghost" className="h-12 w-full justify-between px-0" disabled={developer.isPending || developer.isError} onClick={() => { setEnrolling(true); }}>
            <span className="flex items-center gap-3"><Upload className="size-5 text-primary" /> Publicar</span><ChevronRight />
          </Button>
        )}
        {developer.isError ? <p className="text-sm text-destructive">Não foi possível carregar seu cadastro.</p> : null}
        {enrolling && user !== null && !enrolled ? (
          <form className="mt-4 space-y-4" onSubmit={(event) => { void enroll(event); }}>
            <h2 className="font-display text-xl font-semibold">Conta de desenvolvedor grátis</h2>
            <div className="space-y-2"><Label htmlFor="developer-email">E-mail da conta</Label><Input id="developer-email" type="email" required value={email === "" ? user.email ?? "" : email} onChange={(event) => { setEmail(event.target.value); }} /></div>
            <Button type="submit" disabled={busy}>{busy ? "Criando…" : "Criar conta de desenvolvedor grátis"}</Button>
          </form>
        ) : null}
      </section>
      {loading ? <p className="py-6 text-muted-foreground">Carregando…</p> : user === null ? (
        <section className="py-8"><h2 className="font-display text-xl font-semibold">Sua conta</h2><Button asChild className="mt-4"><Link to="/entrar">Entrar ou criar conta</Link></Button></section>
      ) : (
        <>
          <section className="border-b border-border py-6">
            <h2 className="font-display text-xl font-semibold">Sua conta</h2>
            <div className="mt-4 flex items-start gap-3"><Mail className="mt-1 size-4 shrink-0 text-muted-foreground" /><p className="min-w-0 break-all text-sm">{user.email}</p></div>
            {enrolled ? <p className="mt-3 text-sm text-primary">Desenvolvedor · Grátis</p> : null}
            <Button variant="outline" size="sm" className="mt-4" onClick={() => { void signOut(); }}><LogOut /> Sair da conta</Button>
          </section>
          <section className="py-6">
            <h2 className="font-display text-xl font-semibold">Meus downloads</h2>
            {history.isPending ? <p className="py-4 text-sm text-muted-foreground">Carregando…</p> : history.isError ? <p className="py-4 text-sm text-destructive">Não foi possível carregar seus downloads.</p> : history.data.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Nenhum download ainda.</p> : (
              <ul className="mt-4 divide-y divide-border">{history.data.map((item) => item.apps === null ? null : (
                <li key={item.app_id}><Link to="/apps/$id" params={{ id: item.app_id }} className="flex items-center gap-3 py-4"><Download className="size-5 shrink-0 text-primary" /><div className="min-w-0 flex-1"><p className="break-words font-medium">{item.apps.title}</p><p className="text-xs text-muted-foreground">{item.apps.category} · {new Date(item.created_at).toLocaleDateString("pt-BR")}</p></div><ChevronRight className="size-4 shrink-0" /></Link></li>
              ))}</ul>
            )}
          </section>
          <Wallet />
        </>
      )}
    </main>
  );
}