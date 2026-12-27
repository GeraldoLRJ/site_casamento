"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  cancelContribution,
  deleteContribution,
} from "@/actions/contributions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrencyBRL, formatDateTimeBR } from "@/lib/formatters";
import type {
  ContributionAdmin,
  ContributionStatus,
} from "@/lib/types/admin";
import type { ContributionMethod } from "@/lib/types/storefront";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "active" | "cancelled";

interface PendingAction {
  type: "cancel" | "delete";
  contribution: ContributionAdmin;
}

interface FeedbackState {
  type: "success" | "error";
  message: string;
}

interface ContributionsTableProps {
  initialContributions: ContributionAdmin[];
}

function getStatusBadge(status: ContributionStatus) {
  switch (status) {
    case "active":
      return <Badge variant="success">Ativa</Badge>;
    case "confirmed":
      return <Badge variant="default">Confirmada</Badge>;
    case "cancelled":
      return <Badge variant="destructive">Cancelada</Badge>;
  }
}

function getMethodBadge(method: ContributionMethod) {
  if (method === "store_purchase") {
    return <Badge variant="secondary">Loja</Badge>;
  }
  return <Badge variant="outline">Pix</Badge>;
}

export function ContributionsTable({
  initialContributions,
}: ContributionsTableProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null
  );
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [isPending, startTransition] = useTransition();

  const summary = useMemo(() => {
    let totalRaised = 0;
    let pixRaised = 0;
    let storeCount = 0;
    let storeValue = 0;
    let activeCount = 0;
    let confirmedCount = 0;
    let cancelledCount = 0;
    let cancelledTotal = 0;

    for (const item of initialContributions) {
      if (item.status === "cancelled") {
        cancelledCount += 1;
        cancelledTotal += item.amount;
      } else {
        totalRaised += item.amount;
        if (item.payment_method === "store_purchase") {
          storeCount += 1;
          storeValue += item.amount;
        } else {
          pixRaised += item.amount;
        }
        if (item.status === "confirmed") {
          confirmedCount += 1;
        } else {
          activeCount += 1;
        }
      }
    }

    return {
      totalRaised,
      pixRaised,
      storeCount,
      storeValue,
      validCount: activeCount + confirmedCount,
      activeCount,
      confirmedCount,
      cancelledCount,
      cancelledTotal,
    };
  }, [initialContributions]);

  const filteredContributions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase("pt-BR");

    return initialContributions.filter((item) => {
      if (statusFilter === "active" && item.status === "cancelled") {
        return false;
      }
      if (statusFilter === "cancelled" && item.status !== "cancelled") {
        return false;
      }

      if (!normalizedQuery) return true;

      const guest = item.guest_name.toLocaleLowerCase("pt-BR");
      const giftTitle = (item.gift?.title ?? "").toLocaleLowerCase("pt-BR");
      const message = (item.guest_message ?? "").toLocaleLowerCase("pt-BR");

      return (
        guest.includes(normalizedQuery) ||
        giftTitle.includes(normalizedQuery) ||
        message.includes(normalizedQuery)
      );
    });
  }, [initialContributions, statusFilter, searchQuery]);

  const hasFilters = statusFilter !== "all" || searchQuery.trim().length > 0;

  function handleConfirmAction() {
    if (!pendingAction || isPending) return;
    const { type, contribution } = pendingAction;

    startTransition(async () => {
      const result =
        type === "cancel"
          ? await cancelContribution(contribution.id)
          : await deleteContribution(contribution.id);

      setPendingAction(null);

      if (result.ok) {
        setFeedback({
          type: "success",
          message:
            result.message ??
            (type === "cancel"
              ? "Contribuição cancelada e saldo do presente restaurado."
              : "Contribuição excluída e saldo do presente atualizado."),
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          message: result.error,
        });
      }
    });
  }

  function handleClearFilters() {
    setStatusFilter("all");
    setSearchQuery("");
  }

  return (
    <div className="space-y-6">
      {/* Resumo financeiro e operacional */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5 sm:p-6">
            <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
              Total arrecadado (Pix)
            </p>
            <p className="mt-2 font-[family-name:var(--font-heading)] text-3xl leading-none font-medium tracking-tight text-foreground tabular-nums">
              {formatCurrencyBRL(summary.pixRaised)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {summary.storeCount > 0
                ? `+ ${summary.storeCount} presente${summary.storeCount === 1 ? "" : "s"} via loja (${formatCurrencyBRL(summary.storeValue)})`
                : "Contribuições Pix ativas e confirmadas"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 sm:p-6">
            <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
              Ativas / confirmadas
            </p>
            <p className="mt-2 font-[family-name:var(--font-heading)] text-3xl leading-none font-medium tracking-tight text-foreground tabular-nums">
              {summary.validCount}
            </p>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {summary.confirmedCount > 0
                ? `${summary.activeCount} ativa${summary.activeCount === 1 ? "" : "s"} · ${summary.confirmedCount} confirmada${summary.confirmedCount === 1 ? "" : "s"}`
                : `${summary.activeCount} registro${summary.activeCount === 1 ? "" : "s"} contabilizado${summary.activeCount === 1 ? "" : "s"}`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 sm:p-6">
            <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
              Canceladas
            </p>
            <p className="mt-2 font-[family-name:var(--font-heading)] text-3xl leading-none font-medium tracking-tight text-foreground tabular-nums">
              {summary.cancelledCount}
            </p>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              Total estornado: {formatCurrencyBRL(summary.cancelledTotal)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Feedback */}
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-700/25 bg-emerald-700/10 text-emerald-950"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-800" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="shrink-0 rounded-sm p-0.5 opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {/* Filtros e busca */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as StatusFilter)}
        >
          <TabsList>
            <TabsTrigger value="all">
              Todas
              <span className="ml-1.5 text-[11px] text-muted-foreground tabular-nums">
                {initialContributions.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="active">
              Ativas
              <span className="ml-1.5 text-[11px] text-muted-foreground tabular-nums">
                {summary.validCount}
              </span>
            </TabsTrigger>
            <TabsTrigger value="cancelled">
              Canceladas
              <span className="ml-1.5 text-[11px] text-muted-foreground tabular-nums">
                {summary.cancelledCount}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar por convidado, presente ou mensagem..."
            aria-label="Buscar contribuições"
            className="pl-9 pr-9"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Estado vazio */}
      {initialContributions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
              <HeartHandshake className="size-5" />
            </div>
            <h2 className="mt-4 font-[family-name:var(--font-heading)] text-2xl font-medium tracking-tight text-foreground">
              Nenhuma contribuição registrada ainda
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              Assim que os convidados enviarem contribuições pela vitrine
              pública, elas aparecerão aqui com os recados e o resumo financeiro.
            </p>
          </CardContent>
        </Card>
      ) : filteredContributions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="font-[family-name:var(--font-heading)] text-xl font-medium text-foreground">
              Nenhum registro encontrado
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ajuste o filtro de status ou o termo de busca para visualizar
              outras contribuições.
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
                className="mt-4"
              >
                Limpar filtros
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Tabela desktop */}
          <div className="hidden overflow-hidden rounded-md border border-border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Convidado</TableHead>
                  <TableHead>Presente</TableHead>
                  <TableHead>Mensagem</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredContributions.map((item) => {
                  const isCancelled = item.status === "cancelled";

                  return (
                    <TableRow
                      key={item.id}
                      className={cn(isCancelled && "bg-secondary/35")}
                    >
                      <TableCell className="align-top font-medium text-foreground">
                        {item.guest_name}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex flex-col gap-1">
                          <span className="text-foreground">
                            {item.gift?.title ?? "Presente removido"}
                          </span>
                          {item.gift?.is_published === false ? (
                            <Badge variant="outline">Arquivado</Badge>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="max-w-[260px] align-top text-muted-foreground">
                        {item.guest_message ? (
                          <p
                            className="line-clamp-2 text-xs leading-relaxed"
                            title={item.guest_message}
                          >
                            {item.guest_message}
                          </p>
                        ) : (
                          <span>—</span>
                        )}
                      </TableCell>

                      <TableCell className="align-top text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={cn(
                              "font-medium tabular-nums",
                              isCancelled
                                ? "text-muted-foreground line-through"
                                : "text-foreground"
                            )}
                          >
                            {formatCurrencyBRL(item.amount)}
                          </span>
                          {getMethodBadge(item.payment_method)}
                        </div>
                      </TableCell>

                      <TableCell className="align-top whitespace-nowrap text-muted-foreground tabular-nums">
                        <div className="flex flex-col gap-0.5 text-xs">
                          <span>{formatDateTimeBR(item.created_at)}</span>
                          {isCancelled && item.cancelled_at ? (
                            <span className="text-[11px] text-destructive/80">
                              Canc. {formatDateTimeBR(item.cancelled_at)}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex shrink-0 items-center gap-1.5">
                        {getMethodBadge(item.payment_method)}
                        {getStatusBadge(item.status)}
                      </div>
                      </TableCell>

                      <TableCell className="align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isCancelled ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                setPendingAction({
                                  type: "cancel",
                                  contribution: item,
                                })
                              }
                            >
                              <Ban className="size-3.5" />
                              Cancelar
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              setPendingAction({
                                type: "delete",
                                contribution: item,
                              })
                            }
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                            Excluir
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Cards mobile */}
          <div className="space-y-3 md:hidden">
            {filteredContributions.map((item) => {
              const isCancelled = item.status === "cancelled";

              return (
                <Card
                  key={item.id}
                  className={cn(isCancelled && "bg-secondary/40")}
                >
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-medium text-foreground">
                          {item.guest_name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span>
                            {item.gift?.title ?? "Presente removido"}
                          </span>
                          {item.gift?.is_published === false ? (
                            <Badge variant="outline">Arquivado</Badge>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {getMethodBadge(item.payment_method)}
                        {getStatusBadge(item.status)}
                      </div>
                    </div>

                    {item.guest_message ? (
                      <p className="rounded-sm border border-border/70 bg-background/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                        “{item.guest_message}”
                      </p>
                    ) : null}

                    <div className="flex items-end justify-between gap-3 border-t border-border pt-3">
                      <div className="space-y-0.5 text-xs text-muted-foreground tabular-nums">
                        <p>{formatDateTimeBR(item.created_at)}</p>
                        {isCancelled && item.cancelled_at ? (
                          <p className="text-[11px] text-destructive/80">
                            Cancelada em {formatDateTimeBR(item.cancelled_at)}
                          </p>
                        ) : null}
                      </div>
                      <p
                        className={cn(
                          "text-base font-medium tabular-nums",
                          isCancelled
                            ? "text-muted-foreground line-through"
                            : "text-foreground"
                        )}
                      >
                        {formatCurrencyBRL(item.amount)}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {!isCancelled ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            setPendingAction({
                              type: "cancel",
                              contribution: item,
                            })
                          }
                        >
                          <Ban className="size-3.5" />
                          Cancelar
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          setPendingAction({
                            type: "delete",
                            contribution: item,
                          })
                        }
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        Excluir
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Diálogo de confirmação para Cancelar ou Excluir */}
      <AlertDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open && !isPending) {
            setPendingAction(null);
          }
        }}
      >
        <AlertDialogContent>
          {pendingAction ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pendingAction.type === "cancel"
                    ? "Cancelar contribuição?"
                    : "Excluir contribuição permanentemente?"}
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                    {pendingAction.type === "cancel" ? (
                      <>
                        <p>
                          A contribuição de{" "}
                          <strong className="font-medium text-foreground">
                            {pendingAction.contribution.guest_name}
                          </strong>{" "}
                          para{" "}
                          <strong className="font-medium text-foreground">
                            {pendingAction.contribution.gift?.title ??
                              "Presente removido"}
                          </strong>{" "}
                          será marcada como cancelada e permanecerá visível no
                          histórico.
                        </p>
                        <p>
                          O valor de{" "}
                          <strong className="font-medium text-foreground tabular-nums">
                            {formatCurrencyBRL(
                              pendingAction.contribution.amount
                            )}
                          </strong>{" "}
                          será restaurado ao saldo disponível do presente.
                        </p>
                      </>
                    ) : (
                      <>
                        <p>
                          Esta ação remove permanentemente o registro de{" "}
                          <strong className="font-medium text-foreground">
                            {pendingAction.contribution.guest_name}
                          </strong>{" "}
                          para{" "}
                          <strong className="font-medium text-foreground">
                            {pendingAction.contribution.gift?.title ??
                              "Presente removido"}
                          </strong>{" "}
                          e não poderá ser desfeita.
                        </p>
                        {pendingAction.contribution.status !== "cancelled" ? (
                          <p>
                            Como a contribuição está{" "}
                            {pendingAction.contribution.status === "confirmed"
                              ? "confirmada"
                              : "ativa"}
                            , o valor de{" "}
                            <strong className="font-medium text-foreground tabular-nums">
                              {formatCurrencyBRL(
                                pendingAction.contribution.amount
                              )}
                            </strong>{" "}
                            será restaurado ao saldo disponível do presente.
                          </p>
                        ) : (
                          <p>
                            Como esta contribuição já está cancelada, o saldo do
                            presente não será alterado.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>
                <AlertDialogCancel disabled={isPending}>
                  Voltar
                </AlertDialogCancel>
                <AlertDialogAction
                  disabled={isPending}
                  onClick={(event) => {
                    event.preventDefault();
                    handleConfirmAction();
                  }}
                  className={cn(
                    pendingAction.type === "delete" &&
                      buttonVariants({ variant: "destructive" })
                  )}
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  {pendingAction.type === "cancel"
                    ? "Confirmar cancelamento"
                    : "Excluir permanentemente"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
