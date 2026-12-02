import { Link } from "@tanstack/react-router";
import { Upload, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function SiteHeader(): React.JSX.Element {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="font-display text-xl font-bold tracking-tight">
          Lojinha <span className="text-primary">global</span>
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <Link to="/publicar">
              <Upload /> Publicar
            </Link>
          </Button>
          {user === null ? (
            <Button asChild size="sm" variant="outline">
              <Link to="/entrar">Entrar</Link>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              aria-label="Sair"
              onClick={() => {
                void supabase.auth.signOut();
              }}
            >
              <LogOut />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
