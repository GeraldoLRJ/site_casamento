import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { ContributionsTable } from "@/components/admin/ContributionsTable";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import type {
  ContributionAdmin,
  ContributionStatus,
} from "@/lib/types/admin";
import type { ContributionMethod } from "@/lib/types/storefront";

export const dynamic = "force-dynamic";

interface RawGiftRelation {
  id: string;
  title: string;
  is_published: boolean;
}

interface RawContributionRow {
  id: string;
  gift_id: string;
  guest_name: string;
  guest_message: string | null;
  amount: number | string;
  status: ContributionStatus;
  payment_method: ContributionMethod | null;
  created_at: string;
  cancelled_at: string | null;
  gift: RawGiftRelation | RawGiftRelation[] | null;
}

export default async function AdminContributionsPage() {
  const auth = await requireAdminUser();
  if (!auth) {
    redirect("/admin/login");
  }

  let contributions: ContributionAdmin[] = [];
  let loadError: string | null = null;

  try {
    const { data, error } = await auth.supabase
      .from("contributions")
      .select(
        "id, gift_id, guest_name, guest_message, amount, status, payment_method, created_at, cancelled_at, gift:gifts(id, title, is_published)"
      )
      .order("created_at", { ascending: false });

    if (error) {
      loadError =
        "Não foi possível carregar as contribuições no momento. Recarregue a página ou tente novamente em instantes.";
    } else {
      const rows = (data ?? []) as unknown as RawContributionRow[];
      contributions = rows.map((row) => ({
        id: row.id,
        gift_id: row.gift_id,
        guest_name: row.guest_name,
        guest_message: row.guest_message,
        amount: Number(row.amount),
        status: row.status,
        payment_method: row.payment_method ?? "pix",
        created_at: row.created_at,
        cancelled_at: row.cancelled_at,
        gift: Array.isArray(row.gift) ? (row.gift[0] ?? null) : (row.gift ?? null),
      }));
    }
  } catch {
    loadError =
      "Ocorreu um erro inesperado ao consultar as contribuições. Recarregue a página para tentar novamente.";
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Histórico e Conciliação
        </p>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl leading-tight font-medium tracking-tight text-foreground sm:text-4xl">
          Contribuições
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Acompanhe as contribuições Pix e os presentes comprados pela loja
          registrados pelos convidados, leia as mensagens deixadas ao casal e,
          se necessário, cancele ou exclua um registro para restaurar
          automaticamente o saldo disponível do presente.
        </p>
      </div>

      {loadError ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-start gap-3 p-6 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Falha ao carregar contribuições</p>
              <p className="mt-1 text-destructive/90">{loadError}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <ContributionsTable initialContributions={contributions} />
      )}
    </div>
  );
}
