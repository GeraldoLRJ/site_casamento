import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { GiftsAdminClient } from "@/components/admin/GiftsAdminClient";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import type { GiftAdmin } from "@/lib/types/admin";

export const dynamic = "force-dynamic";

interface RawGiftQueryRow {
  id: string;
  title: string;
  description: string | null;
  store_url: string | null;
  image_url: string | null;
  target_amount: number | string;
  raised_amount: number | string;
  is_published: boolean;
  sort_order: number | string;
  created_at: string;
  updated_at: string;
  contributions: { count: number | string }[] | null;
}

export default async function AdminGiftsPage() {
  const auth = await requireAdminUser();
  if (!auth) {
    redirect("/admin/login");
  }

  const { supabase } = auth;
  const { data, error } = await supabase
    .from("gifts")
    .select(
      "id, title, description, store_url, image_url, target_amount, raised_amount, is_published, sort_order, created_at, updated_at, contributions(count)"
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  const gifts: GiftAdmin[] = ((data ?? []) as unknown as RawGiftQueryRow[]).map(
    (row) => {
      const targetAmount = Number(row.target_amount);
      const raisedAmount = Number(row.raised_amount);
      const sortOrder = Number(row.sort_order);
      const rawCount = row.contributions?.[0]?.count ?? 0;
      const contributionCount = Number(rawCount);

      return {
        id: row.id,
        title: row.title,
        description: row.description,
        store_url: row.store_url,
        image_url: row.image_url,
        target_amount: Number.isFinite(targetAmount) ? targetAmount : 0,
        raised_amount: Number.isFinite(raisedAmount) ? raisedAmount : 0,
        is_published: Boolean(row.is_published),
        sort_order: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : 0,
        created_at: row.created_at,
        updated_at: row.updated_at,
        contribution_count: Number.isFinite(contributionCount)
          ? contributionCount
          : 0,
      };
    }
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          Curadoria da Vitrine
        </p>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl leading-tight font-medium tracking-tight text-foreground sm:text-4xl">
          Presentes
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Gerencie os itens e cotas exibidos na lista de casamento, acompanhe o
          progresso das arrecadações e arquive presentes quando necessário.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>
            Não foi possível carregar a lista de presentes no momento. Recarregue
            a página para tentar novamente.
          </span>
        </div>
      ) : null}

      <GiftsAdminClient initialGifts={gifts} />
    </div>
  );
}
