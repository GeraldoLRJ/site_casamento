"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  Check,
  ExternalLink,
  Loader2,
  QrCode,
  ShoppingBag,
  X,
} from "lucide-react";
import { submitContribution } from "@/actions/contributions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  formatCurrencyBRL,
  formatCurrencyInputValue,
  getSafeHttpUrl,
  parseCurrencyInput,
} from "@/lib/formatters";
import {
  computeGiftProgress,
  roundCurrency,
  type ContributionMethod,
  type ContributionMode,
  type PublicGift,
  type SubmitContributionResult,
} from "@/lib/types/storefront";
import { cn } from "@/lib/utils";

interface ContributionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gift: PublicGift | null;
  mode: ContributionMode;
  minPartialAmount: number;
  onSuccess: (result: SubmitContributionResult) => void;
  onBalanceStale?: () => void;
}

function buildQuickAmounts(effectiveMin: number, remaining: number): number[] {
  const candidates: number[] = [effectiveMin];
  const span = remaining - effectiveMin;

  if (span > 0) {
    const rawSuggestions = [
      roundCurrency(effectiveMin + span * 0.25),
      roundCurrency(effectiveMin + span * 0.5),
      remaining,
    ];

    for (const raw of rawSuggestions) {
      let rounded = raw;
      if (raw !== remaining && span >= 100) {
        rounded = Math.round(raw / 10) * 10;
      } else if (raw !== remaining && span >= 20) {
        rounded = Math.round(raw / 5) * 5;
      }
      rounded = Math.min(remaining, Math.max(effectiveMin, roundCurrency(rounded)));
      if (!candidates.some((value) => Math.abs(value - rounded) < 0.01)) {
        candidates.push(rounded);
      }
    }
  }

  return candidates.sort((a, b) => a - b).slice(0, 4);
}

export function ContributionModal({
  open,
  onOpenChange,
  gift,
  mode,
  minPartialAmount,
  onSuccess,
  onBalanceStale,
}: ContributionModalProps) {
  const [isPending, startTransition] = React.useTransition();
  const [guestName, setGuestName] = React.useState("");
  const [guestMessage, setGuestMessage] = React.useState("");
  const [amountInput, setAmountInput] = React.useState("");
  const [paymentMethod, setPaymentMethod] =
    React.useState<ContributionMethod>("pix");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [serverError, setServerError] = React.useState<string | null>(null);

  const progress = gift
    ? computeGiftProgress(gift.target_amount, gift.raised_amount)
    : null;
  const remaining = progress?.remaining ?? 0;
  const effectiveMin =
    remaining > 0
      ? Math.min(roundCurrency(Math.max(1, minPartialAmount)), remaining)
      : 0;
  const isFixedAmount = mode === "full" || mode === "complete";
  const safeStoreUrl = getSafeHttpUrl(gift?.store_url);
  const canBuyAtStore =
    mode === "full" &&
    Boolean(safeStoreUrl) &&
    (progress ? !progress.hasPartial && !progress.isCompleted : false);
  const activeMethod: ContributionMethod = canBuyAtStore
    ? paymentMethod
    : "pix";
  const isStorePurchase = activeMethod === "store_purchase";

  const quickAmounts = React.useMemo(
    () =>
      !isFixedAmount && remaining > 0
        ? buildQuickAmounts(effectiveMin, remaining)
        : [],
    [isFixedAmount, effectiveMin, remaining]
  );

  // Reinicia campos ao abrir para um novo presente ou modo sem useEffect síncrono
  const giftId = gift?.id ?? null;
  const sessionKey =
    open && giftId
      ? `${giftId}:${mode}:${remaining}:${effectiveMin}`
      : "closed";
  const [prevSessionKey, setPrevSessionKey] = React.useState(sessionKey);

  if (prevSessionKey !== sessionKey) {
    setPrevSessionKey(sessionKey);
    if (open && giftId) {
      setFieldErrors({});
      setServerError(null);
      setPaymentMethod("pix");
      setAmountInput(
        isFixedAmount
          ? formatCurrencyInputValue(remaining)
          : formatCurrencyInputValue(effectiveMin)
      );
    }
  }

  function handleClearFieldError(field: string) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setServerError(null);
  }

  function handleAmountBlur() {
    if (isFixedAmount) return;
    const parsed = parseCurrencyInput(amountInput);
    if (Number.isFinite(parsed) && parsed > 0) {
      setAmountInput(formatCurrencyInputValue(roundCurrency(parsed)));
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!gift || isPending) return;

    setFieldErrors({});
    setServerError(null);

    const trimmedName = guestName.trim();
    const errors: Record<string, string> = {};

    if (trimmedName.length < 2) {
      errors.guestName = "Por favor, informe seu nome (mínimo 2 caracteres).";
    }

    const amountValue = isFixedAmount
      ? remaining
      : roundCurrency(parseCurrencyInput(amountInput));

    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      errors.amount = "Informe um valor válido em reais (ex.: 100,00).";
    } else if (!isFixedAmount) {
      if (amountValue < effectiveMin) {
        errors.amount = `O valor mínimo para colaborar neste presente é ${formatCurrencyBRL(effectiveMin)}.`;
      } else if (amountValue > remaining) {
        errors.amount = `O valor não pode ultrapassar o saldo restante de ${formatCurrencyBRL(remaining)}.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    startTransition(async () => {
      const result = await submitContribution({
        giftId: gift.id,
        guestName: trimmedName,
        guestMessage: guestMessage.trim() || undefined,
        amount: amountValue,
        paymentMethod: activeMethod,
      });

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setServerError(result.error);
        if (result.code === "CONTRIBUTION_REJECTED") {
          onBalanceStale?.();
        }
        return;
      }

      setGuestName("");
      setGuestMessage("");
      setAmountInput("");
      setFieldErrors({});
      setServerError(null);
      onSuccess(result.data);
    });
  }

  const parsedCurrentAmount = isFixedAmount
    ? remaining
    : roundCurrency(parseCurrencyInput(amountInput));

  const titleText =
    mode === "full"
      ? "Presentear os noivos"
      : mode === "complete"
        ? "Completar este presente"
        : "Colaborar com uma cota";

  const eyebrowText =
    mode === "full"
      ? "Presente Integral"
      : mode === "complete"
        ? "Saldo Restante"
        : "Colaboração Parcial";

  return (
    <DialogPrimitive.Root
      open={open && Boolean(gift)}
      onOpenChange={(nextOpen) => {
        if (isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/45 backdrop-blur-[2px] transition-opacity duration-200" />
        <DialogPrimitive.Content
          className={cn(
            // Sheet no mobile
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-2xl border-t border-border bg-popover p-6 pb-8 text-popover-foreground shadow-xl outline-none",
            // Dialog centralizado no desktop
            "sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[90vh] sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-md sm:border sm:p-7"
          )}
        >
          {/* Indicador de drawer no mobile */}
          <div
            aria-hidden="true"
            className="mx-auto mb-5 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden"
          />

          <DialogPrimitive.Close
            disabled={isPending}
            aria-label="Fechar"
            className="absolute top-4 right-4 cursor-pointer rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-40 sm:top-5 sm:right-5"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>

          <div className="space-y-1 pr-8">
            <p className="text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
              {eyebrowText}
            </p>
            <DialogPrimitive.Title className="font-[family-name:var(--font-heading)] text-3xl leading-tight font-medium tracking-tight text-foreground">
              {titleText}
            </DialogPrimitive.Title>
            {gift ? (
              <DialogPrimitive.Description className="text-sm text-muted-foreground">
                {gift.title}
              </DialogPrimitive.Description>
            ) : null}
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-5"
            noValidate
          >
            {serverError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            ) : null}

            {/* Seletor de forma de presentear quando o item possui link de loja */}
            {canBuyAtStore ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Como prefere presentear?
                </p>
                <div
                  role="group"
                  aria-label="Forma de presentear"
                  className="grid grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    disabled={isPending}
                    aria-pressed={activeMethod === "pix"}
                    onClick={() => {
                      setPaymentMethod("pix");
                      setServerError(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-50",
                      activeMethod === "pix"
                        ? "border-primary bg-card text-foreground ring-1 ring-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                      <QrCode className="size-4 shrink-0" />
                      Enviar via Pix
                    </span>
                    <span className="text-[11px] leading-snug text-muted-foreground">
                      Transferir o valor integral
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    aria-pressed={activeMethod === "store_purchase"}
                    onClick={() => {
                      setPaymentMethod("store_purchase");
                      setServerError(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-50",
                      activeMethod === "store_purchase"
                        ? "border-primary bg-card text-foreground ring-1 ring-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                      <ShoppingBag className="size-4 shrink-0" />
                      Comprar na loja
                    </span>
                    <span className="text-[11px] leading-snug text-muted-foreground">
                      Abrir link e marcar presenteado
                    </span>
                  </button>
                </div>
              </div>
            ) : null}

            {/* Valor da contribuição ou card de compra na loja */}
            {isStorePurchase && safeStoreUrl ? (
              <div className="space-y-3 rounded-md border border-border bg-card p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                    Compra direta na loja
                  </p>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    Ref. {formatCurrencyBRL(remaining)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Acesse a loja pelo link abaixo para realizar a compra. Depois,
                  volte aqui e confirme para marcar o item como presenteado na
                  lista.
                </p>
                <a
                  href={safeStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-sm border border-primary/25 bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  Abrir link na loja
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            ) : isFixedAmount ? (
              <div className="rounded-md border border-border bg-card px-4 py-3.5">
                <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  Valor {mode === "full" ? "integral do presente" : "restante para concluir"}
                </p>
                <p className="mt-1 font-[family-name:var(--font-heading)] text-3xl font-medium text-foreground tabular-nums">
                  {formatCurrencyBRL(remaining)}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor="contribution-amount">
                    Valor da contribuição
                  </Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Restam {formatCurrencyBRL(remaining)}
                  </span>
                </div>

                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-muted-foreground"
                  >
                    R$
                  </span>
                  <Input
                    id="contribution-amount"
                    name="amount"
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      handleClearFieldError("amount");
                    }}
                    onBlur={handleAmountBlur}
                    placeholder={formatCurrencyInputValue(effectiveMin)}
                    className="h-11 pl-10 text-base font-medium tabular-nums"
                    aria-invalid={Boolean(fieldErrors.amount)}
                  />
                </div>

                {quickAmounts.length > 1 ? (
                  <div className="flex flex-wrap gap-2">
                    {quickAmounts.map((suggestion) => {
                      const isSelected =
                        Number.isFinite(parsedCurrentAmount) &&
                        Math.abs(parsedCurrentAmount - suggestion) < 0.01;
                      const isFullRemaining =
                        Math.abs(suggestion - remaining) < 0.01;

                      return (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            setAmountInput(formatCurrencyInputValue(suggestion));
                            handleClearFieldError("amount");
                          }}
                          className={cn(
                            "cursor-pointer rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors tabular-nums focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-foreground hover:bg-secondary"
                          )}
                        >
                          {formatCurrencyBRL(suggestion)}
                          {isFullRemaining ? " (Tudo)" : ""}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {fieldErrors.amount ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.amount}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Mínimo de {formatCurrencyBRL(effectiveMin)} até{" "}
                    {formatCurrencyBRL(remaining)}.
                  </p>
                )}
              </div>
            )}

            {/* Nome do convidado */}
            <div className="space-y-2">
              <Label htmlFor="contribution-guest-name">Seu nome *</Label>
              <Input
                id="contribution-guest-name"
                name="guestName"
                type="text"
                autoComplete="name"
                required
                maxLength={120}
                value={guestName}
                onChange={(e) => {
                  setGuestName(e.target.value);
                  handleClearFieldError("guestName");
                }}
                placeholder="Ex.: Mariana & Pedro"
                className="h-11"
                aria-invalid={Boolean(fieldErrors.guestName)}
              />
              {fieldErrors.guestName ? (
                <p className="text-xs text-destructive">
                  {fieldErrors.guestName}
                </p>
              ) : null}
            </div>

            {/* Mensagem aos noivos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="contribution-guest-message">
                  Mensagem aos noivos (opcional)
                </Label>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {guestMessage.length}/500
                </span>
              </div>
              <Textarea
                id="contribution-guest-message"
                name="guestMessage"
                rows={3}
                maxLength={500}
                value={guestMessage}
                onChange={(e) => {
                  setGuestMessage(e.target.value);
                  handleClearFieldError("guestMessage");
                }}
                placeholder="Deixe um recado especial para o casal..."
                aria-invalid={Boolean(fieldErrors.guestMessage)}
              />
              {fieldErrors.guestMessage ? (
                <p className="text-xs text-destructive">
                  {fieldErrors.guestMessage}
                </p>
              ) : null}
            </div>

            <div className="space-y-2.5 pt-1">
              <Button
                type="submit"
                size="lg"
                disabled={isPending}
                className="h-11 w-full tabular-nums"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {isStorePurchase
                      ? "Registrando presente..."
                      : "Gerando QR Code Pix..."}
                  </>
                ) : isStorePurchase ? (
                  <>
                    <Check className="size-4" />
                    Marcar como &ldquo;Presentiei&rdquo;
                  </>
                ) : Number.isFinite(parsedCurrentAmount) &&
                  parsedCurrentAmount > 0 ? (
                  `Continuar para Pix • ${formatCurrencyBRL(parsedCurrentAmount)}`
                ) : (
                  "Continuar para Pix"
                )}
              </Button>
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                {isStorePurchase
                  ? "Ao confirmar, este item será marcado como concluído na lista de presentes."
                  : "Na próxima tela exibiremos o QR Code e o código Pix Copia e Cola para concluir direto no app do seu banco."}
              </p>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
