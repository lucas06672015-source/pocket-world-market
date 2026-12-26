import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { canExchangePoints } from "@/lib/rewards";

export function Wallet(): React.JSX.Element | null {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const wallet = useQuery({
    queryKey: ["wallet", user?.id ?? "signed-out"],
    enabled: user !== null,
    queryFn: async () => {
      if (user === null) {
        throw new Error("Entre para consultar seus pontos.");
      }
      const { data, error } = await supabase.from("wallets").select("points, credits").eq("user_id", user.id).maybeSingle();
      if (error !== null) {
        throw new Error("Não foi possível consultar o saldo.");
      }
      return data ?? { points: 0, credits: 0 };
    },
  });
  const exchange = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("exchange_points");
      if (error !== null) {
        throw new Error("Não foi possível trocar os pontos. Você precisa de 100 pontos.");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["wallet"] });
      toast.success("Você ganhou 1 crédito!");
    },
    onError: (error: Error) => { toast.error(error.message); },
  });

  if (user === null) {
    return null;
  }
  return (
    <section aria-label="Pontos e créditos" className="mb-6 border-y border-border py-5">
      <h2 className="flex items-center gap-2 font-semibold"><Coins className="size-5 text-primary" /> Minha carteira</h2>
      {wallet.isError ? <p className="mt-3 text-sm text-destructive">Não foi possível consultar o saldo. <Button variant="ghost" size="sm" onClick={() => { void wallet.refetch(); }}>Tentar novamente</Button></p> : (
        <>
          <dl className="my-4 grid grid-cols-2 gap-4">
            <div><dt className="text-sm text-muted-foreground">Pontos</dt><dd className="text-2xl font-bold" data-testid="wallet-points">{wallet.isPending ? "…" : wallet.data.points}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Créditos</dt><dd className="text-2xl font-bold" data-testid="wallet-credits">{wallet.isPending ? "…" : wallet.data.credits}</dd></div>
          </dl>
          <Button variant="outline" disabled={exchange.isPending || !canExchangePoints(wallet.data?.points ?? 0)} onClick={() => { exchange.mutate(); }}><ArrowRightLeft /> Trocar 100 pontos por 1 crédito</Button>
          <p className="mt-3 text-xs text-muted-foreground">Ganhe +10 pontos no primeiro download de cada app de outra pessoa. 100 pontos = 1 crédito. Repetições e apps próprios não dão pontos.</p>
        </>
      )}
    </section>
  );
}