"use client";

import * as React from "react";
import { Check, ExternalLink, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrencyBRL } from "@/lib/formatters";
import {
  computeGiftProgress,
  roundCurrency,
  type ContributionMode,
  type PublicGift,
} from "@/lib/types/storefront";
import { cn } from "@/lib/utils";

interface GiftCardProps {
  gift: PublicGift;
  minPartialAmount: number;
  isPixConfigured: boolean;
  onSelectAction: (gift: PublicGift, mode: ContributionMode) => void;
}

function getSafeHttpUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function GiftCard({
  gift,
  minPartialAmount,
  isPixConfigured,
  onSelectAction,
}: GiftCardProps) {
  const [imageFailed, setImageFailed] = React.useState(false);

  const progress = computeGiftProgress(gift.target_amount, gift.raised_amount);
  const minPartial = roundCurrency(Math.max(1, minPartialAmount));
  const canCollaborate =
    !progress.isCompleted && progress.remaining > minPartial;
  const safeStoreUrl = getSafeHttpUrl(gift.store_url);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-md border border-border bg-card transition-shadow duration-300 hover:shadow-sm">
      {/* Fotografia do presente */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
        {gift.image_url && !imageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={gift.image_url}
            alt={gift.title}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className={cn(
              "h-full w-full object-cover transition-transform duration-700 ease-out",
              progress.isCompleted
                ? "opacity-75 grayscale-[25%]"
                : "group-hover:scale-[1.03]"
            )}
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-full w-full items-center justify-center bg-secondary text-muted-foreground/70"
          >
            <Gift className="size-10 stroke-[1.25]" />
          </div>
        )}

        {progress.isCompleted ? (
          <div className="absolute top-3 left-3">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-border/80 bg-accent px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] text-accent-foreground uppercase shadow-xs">
              <Check className="size-3" />
              Presente Concluído
            </span>
          </div>
        ) : null}
      </div>

      {/* Conteúdo editorial */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex-1 space-y-2.5">
          <h3 className="font-[family-name:var(--font-heading)] text-2xl leading-snug font-medium tracking-tight text-foreground">
            {gift.title}
          </h3>

          {gift.description ? (
            <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
              {gift.description}
            </p>
          ) : null}

          {safeStoreUrl ? (
            <a
              href={safeStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-medium text-foreground/75 underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
            >
              Ver referência na loja
              <ExternalLink className="size-3" />
            </a>
          ) : null}
        </div>

        {/* Barra de progresso e valores em tabular-nums */}
        <div className="mt-6 space-y-2.5 border-t border-border/80 pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-lg font-medium text-foreground tabular-nums">
              {formatCurrencyBRL(progress.target)}
            </span>

            {progress.isCompleted ? (
              <span className="rounded-sm border border-border/80 bg-accent px-2 py-0.5 text-[11px] font-medium tracking-wide text-accent-foreground uppercase tabular-nums">
                100%
              </span>
            ) : (
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {progress.percentage}%
              </span>
            )}
          </div>

          <div
            role="progressbar"
            aria-valuenow={progress.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso de ${gift.title}: ${progress.percentage}%`}
            className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>

          {progress.hasPartial ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatCurrencyBRL(progress.raised)} arrecadados • Restam{" "}
              <span className="font-medium text-foreground">
                {formatCurrencyBRL(progress.remaining)}
              </span>
            </p>
          ) : progress.isCompleted ? (
            <p className="text-xs text-muted-foreground">
              Presente Concluído — muito obrigado pelo carinho!
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Disponível para presentear ou colaborar com cotas
            </p>
          )}
        </div>

        {/* Máquina de estados dos botões (SPEC Seção 6.2) */}
        <div className="mt-5">
          {progress.isCompleted ? (
            <Button
              type="button"
              variant="secondary"
              disabled
              className="w-full"
            >
              Presenteado
            </Button>
          ) : !isPixConfigured ? (
            <div className="rounded-sm border border-border bg-secondary/70 px-3.5 py-2.5 text-center text-xs leading-relaxed text-muted-foreground">
              A lista está sendo finalizada pelos noivos. Em breve será possível
              presentear via Pix.
            </div>
          ) : progress.hasPartial ? (
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="default"
                className="h-auto min-h-10 w-full py-2.5 text-center leading-snug whitespace-normal tabular-nums"
                onClick={() => onSelectAction(gift, "complete")}
              >
                Completar presente ({formatCurrencyBRL(progress.remaining)}{" "}
                restante)
              </Button>
              {canCollaborate ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => onSelectAction(gift, "partial")}
                >
                  Colaborar
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="default"
                className="w-full"
                onClick={() => onSelectAction(gift, "full")}
              >
                Presentear
              </Button>
              {canCollaborate ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => onSelectAction(gift, "partial")}
                >
                  Colaborar
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
