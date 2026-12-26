"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  ExternalLink,
  Gift,
  HeartHandshake,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toggleGiftPublished } from "@/actions/gifts";
import { DeleteOrArchiveDialog } from "@/components/admin/DeleteOrArchiveDialog";
import { GiftFormDialog } from "@/components/admin/GiftFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrencyBRL } from "@/lib/formatters";
import type { GiftAdmin } from "@/lib/types/admin";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "published" | "archived";

interface FeedbackBanner {
  type: "success" | "error";
  message: string;
}

interface GiftsAdminClientProps {
  initialGifts: GiftAdmin[];
}

function GiftThumbnail({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className="flex h-24 w-24 shrink-0 items-center justify-center rounded-sm border border-border bg-secondary/70 text-muted-foreground sm:h-24 sm:w-28"
      >
        <Gift className="size-6 stroke-[1.5]" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-24 w-24 shrink-0 rounded-sm border border-border bg-secondary/50 object-cover sm:h-24 sm:w-28"
    />
  );
}

export function GiftsAdminClient({ initialGifts }: GiftsAdminClientProps) {
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingGift, setEditingGift] = useState<GiftAdmin | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingGift, setDeletingGift] = useState<GiftAdmin | null>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    let published = 0;
    let archived = 0;
    let totalRaised = 0;
    let totalTarget = 0;
    let maxSortOrder = -1;

    for (const gift of initialGifts) {
      if (gift.is_published) {
        published += 1;
      } else {
        archived += 1;
      }
      totalRaised += gift.raised_amount;
      totalTarget += gift.target_amount;
      if (gift.sort_order > maxSortOrder) {
        maxSortOrder = gift.sort_order;
      }
    }

    const overallPercent =
      totalTarget > 0
        ? Math.min(100, Math.round((totalRaised / totalTarget) * 100))
        : 0;

    return {
      total: initialGifts.length,
      published,
      archived,
      totalRaised,
      totalTarget,
      overallPercent,
      nextSortOrder: maxSortOrder >= 0 ? Math.min(9999, maxSortOrder + 1) : 0,
    };
  }, [initialGifts]);

  const filteredGifts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return initialGifts.filter((gift) => {
      if (statusFilter === "published" && !gift.is_published) return false;
      if (statusFilter === "archived" && gift.is_published) return false;

      if (!query) return true;
      const inTitle = gift.title.toLowerCase().includes(query);
      const inDescription = (gift.description ?? "")
        .toLowerCase()
        .includes(query);
      return inTitle || inDescription;
    });
  }, [initialGifts, statusFilter, searchQuery]);

  function openCreateDialog() {
    setEditingGift(null);
    setFormOpen(true);
  }

  function openEditDialog(gift: GiftAdmin) {
    setEditingGift(gift);
    setFormOpen(true);
  }

  function openDeleteDialog(gift: GiftAdmin) {
    setDeletingGift(gift);
    setDeleteDialogOpen(true);
  }

  async function handleTogglePublished(gift: GiftAdmin) {
    if (togglingId) return;

    setFeedback(null);
    setTogglingId(gift.id);
    try {
      const nextPublished = !gift.is_published;
      const result = await toggleGiftPublished(gift.id, nextPublished);
      if (!result.ok) {
        setFeedback({ type: "error", message: result.error });
        return;
      }

      setFeedback({
        type: "success",
        message:
          result.message ??
          (nextPublished
            ? "Presente republicado na vitrine."
            : "Presente arquivado com sucesso."),
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Não foi possível alterar o status do presente.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  const filterTabs: { value: StatusFilter; label: string; count: number }[] = [
    { value: "all", label: "Todos", count: stats.total },
    { value: "published", label: "Publicados", count: stats.published },
    { value: "archived", label: "Arquivados", count: stats.archived },
  ];

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-700/25 bg-emerald-700/10 text-emerald-900"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-sm p-0.5 opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {/* Métricas resumidas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              Total de presentes
            </p>
            <p className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-medium tracking-tight text-foreground tabular-nums">
              {stats.total}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              Publicados
            </p>
            <p className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-medium tracking-tight text-foreground tabular-nums">
              {stats.published}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              Arquivados
            </p>
            <p className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-medium tracking-tight text-foreground tabular-nums">
              {stats.archived}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                Progresso total
              </p>
              <span className="text-xs font-medium text-foreground tabular-nums">
                {stats.overallPercent}%
              </span>
            </div>
            <p className="mt-2 text-base font-medium text-foreground tabular-nums">
              {formatCurrencyBRL(stats.totalRaised)}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                / {formatCurrencyBRL(stats.totalTarget)}
              </span>
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${stats.overallPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Barra de filtros, busca e ação primária */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Filtrar presentes por status"
            className="inline-flex h-10 items-center rounded-md border border-border bg-secondary p-1"
          >
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar por título ou descrição..."
              className="pl-9"
              aria-label="Buscar presentes"
            />
          </div>
        </div>

        <Button onClick={openCreateDialog} className="shrink-0">
          <Plus className="size-4" />
          Novo presente
        </Button>
      </div>

      {/* Lista de presentes */}
      {initialGifts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
              <Gift className="size-5 stroke-[1.5]" />
            </div>
            <h2 className="mt-4 font-[family-name:var(--font-heading)] text-2xl font-medium tracking-tight text-foreground">
              Nenhum presente cadastrado ainda
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              Adicione o primeiro item ou cota de lua de mel para montar sua
              vitrine de casamento.
            </p>
            <Button onClick={openCreateDialog} className="mt-6">
              <Plus className="size-4" />
              Criar primeiro presente
            </Button>
          </CardContent>
        </Card>
      ) : filteredGifts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Search className="size-6 text-muted-foreground" />
            <h2 className="mt-3 font-[family-name:var(--font-heading)] text-xl font-medium tracking-tight text-foreground">
              Nenhum presente encontrado
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Nenhum item corresponde aos filtros ou termos de busca atuais.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={() => {
                setStatusFilter("all");
                setSearchQuery("");
              }}
            >
              Limpar filtros
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredGifts.map((gift) => {
            const isCompleted =
              gift.target_amount > 0 && gift.raised_amount >= gift.target_amount;
            const progressPercent =
              gift.target_amount > 0
                ? Math.min(
                    100,
                    Math.round((gift.raised_amount / gift.target_amount) * 100)
                  )
                : 0;
            const isToggling = togglingId === gift.id;
            const contributionLabel =
              gift.contribution_count === 1
                ? "1 contribuição"
                : `${gift.contribution_count} contribuições`;

            return (
              <Card
                key={gift.id}
                className={cn(
                  "transition-colors hover:border-foreground/20",
                  !gift.is_published && "bg-card/60 opacity-85"
                )}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-5">
                    {/* Miniatura + Informações principais */}
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <GiftThumbnail
                        key={gift.image_url ?? "placeholder"}
                        src={gift.image_url}
                        alt={gift.title}
                      />

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            title="Ordem de exibição"
                            className="inline-flex items-center rounded-sm border border-border bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums"
                          >
                            #{gift.sort_order}
                          </span>

                          {gift.is_published ? (
                            <Badge variant="success">Publicado</Badge>
                          ) : (
                            <Badge variant="secondary">Arquivado</Badge>
                          )}

                          {isCompleted ? (
                            <Badge variant="default">Concluído</Badge>
                          ) : null}

                          <Badge variant="outline" className="tabular-nums">
                            <HeartHandshake className="size-3" />
                            {contributionLabel}
                          </Badge>
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-[family-name:var(--font-heading)] text-xl leading-snug font-medium tracking-tight text-foreground">
                            {gift.title}
                          </h3>
                          {gift.description ? (
                            <p className="line-clamp-2 text-sm text-muted-foreground">
                              {gift.description}
                            </p>
                          ) : null}
                        </div>

                        {gift.store_url ? (
                          <a
                            href={gift.store_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                          >
                            <ExternalLink className="size-3" />
                            Ver referência na loja
                          </a>
                        ) : null}
                      </div>
                    </div>

                    {/* Progresso financeiro */}
                    <div className="w-full space-y-1.5 border-t border-border pt-3 lg:w-56 lg:shrink-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">Arrecadado</span>
                        <span className="font-medium text-foreground tabular-nums">
                          {progressPercent}%
                        </span>
                      </div>
                      <p className="text-sm font-medium text-foreground tabular-nums">
                        {formatCurrencyBRL(gift.raised_amount)}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isCompleted ? "bg-emerald-700" : "bg-primary"
                          )}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        Meta: {formatCurrencyBRL(gift.target_amount)}
                      </p>
                    </div>

                    {/* Ações */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 lg:w-auto lg:shrink-0 lg:flex-col lg:items-stretch lg:border-t-0 lg:pt-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(gift)}
                      >
                        <Pencil className="size-3.5" />
                        Editar
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleTogglePublished(gift)}
                        disabled={isToggling}
                      >
                        {isToggling ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : gift.is_published ? (
                          <Archive className="size-3.5" />
                        ) : (
                          <ArchiveRestore className="size-3.5" />
                        )}
                        {gift.is_published ? "Arquivar" : "Republicar"}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openDeleteDialog(gift)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        Excluir
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <GiftFormDialog
        open={formOpen}
        onOpenChange={(nextOpen) => {
          setFormOpen(nextOpen);
          if (!nextOpen) {
            setEditingGift(null);
          }
        }}
        gift={editingGift}
        defaultSortOrder={stats.nextSortOrder}
        onSaved={(message) => setFeedback({ type: "success", message })}
      />

      <DeleteOrArchiveDialog
        gift={deletingGift}
        open={deleteDialogOpen}
        onOpenChange={(nextOpen) => {
          setDeleteDialogOpen(nextOpen);
          if (!nextOpen) {
            setDeletingGift(null);
          }
        }}
        onCompleted={(message) => setFeedback({ type: "success", message })}
      />
    </div>
  );
}
