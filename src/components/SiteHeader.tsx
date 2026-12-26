import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export function SiteHeader(): React.JSX.Element {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="font-display text-xl font-bold tracking-tight">
          <span className="inline-flex items-center gap-1.5"><span className="grid size-8 place-items-center rounded-xl bg-primary font-display text-sm font-bold text-primary-foreground">P</span> Pocket <span className="text-primary">World</span></span>
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild size="icon" variant="ghost">
            <Link to="/configuracoes" aria-label="Configurações" title="Configurações">
              <Settings />
            </Link>
          </Button>
          {user === null ? (
            <Button asChild size="sm" variant="outline">
              <Link to="/entrar">Entrar</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
