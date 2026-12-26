"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Archive, Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { archiveGift, deleteGift } from "@/actions/gifts";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { GiftAdmin } from "@/lib/types/admin";

interface DeleteOrArchiveDialogProps {
  gift: GiftAdmin | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted?: (message: string) => void;
}

export function DeleteOrArchiveDialog({
  gift,
  open,
  onOpenChange,
  onCompleted,
}: DeleteOrArchiveDialogProps) {
  const router = useRouter();
  const [blockedByContributions, setBlockedByContributions] = useState(false);
  const [contributionCount, setContributionCount] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevGift, setPrevGift] = useState(gift);

  if (open !== prevOpen || gift !== prevGift) {
    setPrevOpen(open);
    setPrevGift(gift);
    if (open && gift) {
      const count = gift.contribution_count ?? 0;
      setBlockedByContributions(count > 0);
      setContributionCount(count);
      setErrorMessage(null);
      setIsPending(false);
    }
  }

  if (!gift) {
    return null;
  }

  async function handleArchive() {
    if (!gift || isPending) return;

    setErrorMessage(null);
    setIsPending(true);
    try {
      const result = await archiveGift(gift.id);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onOpenChange(false);
      onCompleted?.(
        result.message ?? "Presente arquivado e ocultado da vitrine."
      );
      router.refresh();
    } catch {
      setErrorMessage("Ocorreu um erro inesperado ao arquivar o presente.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    if (!gift || isPending) return;

    setErrorMessage(null);
    setIsPending(true);
    try {
      const result = await deleteGift(gift.id);
      if (!result.ok) {
        if (result.code === "HAS_CONTRIBUTIONS") {
          setBlockedByContributions(true);
          setContributionCount(
            result.contributionCount ?? Math.max(1, contributionCount)
          );
          setErrorMessage(result.error);
          return;
        }

        setErrorMessage(result.error);
        return;
      }

      onOpenChange(false);
      onCompleted?.(result.message ?? "Presente excluído permanentemente.");
      router.refresh();
    } catch {
      setErrorMessage("Ocorreu um erro inesperado ao excluir o presente.");
    } finally {
      setIsPending(false);
    }
  }

  const countLabel =
    contributionCount === 1
      ? "1 contribuição registrada"
      : `${contributionCount} contribuições registradas`;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isPending && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            {blockedByContributions ? (
              <>
                <ShieldAlert className="size-5 shrink-0 text-amber-800" />
                Exclusão bloqueada
              </>
            ) : (
              <>
                <Trash2 className="size-5 shrink-0 text-destructive" />
                Excluir presente
              </>
            )}
          </AlertDialogTitle>

          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              {blockedByContributions ? (
                <>
                  <p>
                    O presente{" "}
                    <span className="font-medium text-foreground">
                      {gift.title}
                    </span>{" "}
                    {contributionCount > 0 ? (
                      <>
                        possui{" "}
                        <span className="font-medium text-foreground tabular-nums">
                          {countLabel}
                        </span>{" "}
                        e{" "}
                      </>
                    ) : (
                      "já possui contribuições registradas e "
                    )}
                    não pode ser excluído permanentemente para preservar o
                    histórico financeiro e as mensagens dos convidados.
                  </p>

                  {gift.is_published ? (
                    <p>
                      Você pode arquivá-lo agora para ocultá-lo da vitrine
                      pública mantendo todos os registros intactos.
                    </p>
                  ) : (
                    <div className="rounded-md border border-border bg-secondary/60 px-3.5 py-2.5 text-xs text-foreground">
                      Este presente já está arquivado e oculto da vitrine
                      pública.
                    </div>
                  )}
                </>
              ) : (
                <p>
                  Tem certeza de que deseja excluir permanentemente{" "}
                  <span className="font-medium text-foreground">
                    {gift.title}
                  </span>
                  ? Esta ação não pode ser desfeita e removerá também a imagem
                  enviada para a galeria, se houver.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <AlertDialogFooter>
          {blockedByContributions ? (
            gift.is_published ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isPending}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={handleArchive}
                  disabled={isPending}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Arquivando...
                    </>
                  ) : (
                    <>
                      <Archive className="size-4" />
                      Arquivar presente
                    </>
                  )}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Fechar
              </Button>
            )
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  <>
                    <Trash2 className="size-4" />
                    Excluir permanentemente
                  </>
                )}
              </Button>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
