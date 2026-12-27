"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, Heart, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrencyBRL } from "@/lib/formatters";
import type { SubmitContributionResult } from "@/lib/types/storefront";
import { cn } from "@/lib/utils";

interface PixThankYouModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: SubmitContributionResult | null;
  coupleNames: string;
}

export function PixThankYouModal({
  open,
  onOpenChange,
  data,
  coupleNames,
}: PixThankYouModalProps) {
  const [copied, setCopied] = React.useState(false);
  const [copyError, setCopyError] = React.useState<string | null>(null);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const modalKey = open && data ? data.contributionId : "closed";
  const [prevModalKey, setPrevModalKey] = React.useState(modalKey);

  if (prevModalKey !== modalKey) {
    setPrevModalKey(modalKey);
    setCopied(false);
    setCopyError(null);
  }

  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    if (!data || data.paymentMethod !== "pix" || !data.brCode) return;
    setCopyError(null);

    let success = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(data.brCode);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      // Fallback para navegadores mobile ou contextos não-seguros
      try {
        const tempTextarea = document.createElement("textarea");
        tempTextarea.value = data.brCode;
        tempTextarea.setAttribute("readonly", "true");
        tempTextarea.style.position = "fixed";
        tempTextarea.style.opacity = "0";
        document.body.appendChild(tempTextarea);
        tempTextarea.select();
        success = document.execCommand("copy");
        document.body.removeChild(tempTextarea);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => setCopied(false), 2500);
    } else {
      setCopyError(
        "Não foi possível copiar automaticamente. Selecione o código acima e copie manualmente."
      );
    }
  }

  return (
    <DialogPrimitive.Root open={open && Boolean(data)} onOpenChange={onOpenChange}>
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
          <div
            aria-hidden="true"
            className="mx-auto mb-5 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden"
          />

          <DialogPrimitive.Close
            aria-label="Fechar"
            className="absolute top-4 right-4 cursor-pointer rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none sm:top-5 sm:right-5"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>

          {data ? (
            data.paymentMethod === "store_purchase" ? (
              <div className="space-y-5">
                {/* Cabeçalho de agradecimento para compra na loja */}
                <div className="space-y-2 pr-6 text-center sm:pr-0">
                  <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Heart className="size-4 fill-current/15 stroke-[1.5]" />
                  </div>
                  <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
                    Presente Registrado
                  </p>
                  <DialogPrimitive.Title className="font-[family-name:var(--font-heading)] text-3xl leading-tight font-medium tracking-tight text-foreground">
                    Muito obrigado, {data.guestName}!
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                    Registramos que você presenteou {coupleNames} com{" "}
                    <span className="font-medium text-foreground">
                      {data.giftTitle}
                    </span>{" "}
                    pela loja. O item já foi marcado como concluído na lista.
                  </DialogPrimitive.Description>
                </div>

                <div className="space-y-3 rounded-md border border-border bg-card p-4 text-center">
                  <div className="inline-flex items-center gap-1.5 rounded-sm border border-border/80 bg-accent px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] text-accent-foreground uppercase">
                    <ShoppingBag className="size-3" />
                    Presenteado pela loja
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {data.giftTitle}
                  </p>
                  {data.storeUrl ? (
                    <a
                      href={data.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
                    >
                      Abrir link da loja novamente
                      <ExternalLink className="size-3" />
                    </a>
                  ) : null}
                </div>

                <div className="border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="default"
                    size="lg"
                    className="h-11 w-full"
                    onClick={() => onOpenChange(false)}
                  >
                    Voltar para a lista
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
              {/* Cabeçalho de agradecimento editorial */}
              <div className="space-y-2 pr-6 text-center sm:pr-0">
                <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Heart className="size-4 fill-current/15 stroke-[1.5]" />
                </div>
                <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
                  Pix Pronto para Pagamento
                </p>
                <DialogPrimitive.Title className="font-[family-name:var(--font-heading)] text-3xl leading-tight font-medium tracking-tight text-foreground">
                  Muito obrigado, {data.guestName}!
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Seu gesto em{" "}
                  <span className="font-medium text-foreground">
                    {data.giftTitle}
                  </span>{" "}
                  significa muito para {coupleNames}. Conclua o Pix pelo app do
                  seu banco:
                </DialogPrimitive.Description>
              </div>

              {/* Valor em destaque + Recebedor */}
              <div className="rounded-md border border-border bg-card px-4 py-3 text-center">
                <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  Valor exato do Pix
                </p>
                <p className="mt-0.5 font-[family-name:var(--font-heading)] text-3xl font-medium text-foreground tabular-nums">
                  {formatCurrencyBRL(data.amount)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.receiverName} • {data.receiverCity}
                </p>
              </div>

              {/* QR Code Pix gerado localmente */}
              <div className="flex flex-col items-center justify-center rounded-md border border-border bg-white p-4">
                <QRCodeSVG
                  value={data.brCode}
                  size={208}
                  level="M"
                  includeMargin
                  aria-label="QR Code Pix para pagamento"
                />
                <p className="mt-1 text-center text-[11px] text-neutral-600">
                  Aponte a câmera do app do seu banco para este QR Code
                </p>
              </div>

              {/* Pix Copia e Cola */}
              <div className="space-y-2">
                <Label htmlFor="pix-copia-e-cola">Pix Copia e Cola</Label>
                <Textarea
                  id="pix-copia-e-cola"
                  readOnly
                  value={data.brCode}
                  rows={3}
                  onFocus={(e) => e.currentTarget.select()}
                  className="resize-none bg-card font-mono text-xs break-all"
                />
                <Button
                  type="button"
                  variant={copied ? "secondary" : "default"}
                  size="lg"
                  className="h-11 w-full"
                  onClick={handleCopy}
                >
                  {copied ? (
                    <>
                      <Check className="size-4 text-emerald-700" />
                      Código Pix copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" />
                      Copiar código Pix
                    </>
                  )}
                </Button>
                <div aria-live="polite" className="sr-only">
                  {copied ? "Código Pix copiado para a área de transferência." : ""}
                </div>
                {copyError ? (
                  <p className="text-center text-xs text-destructive">
                    {copyError}
                  </p>
                ) : null}
              </div>

              <div className="border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => onOpenChange(false)}
                >
                  Voltar para a lista
                </Button>
              </div>
            </div>
            )
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
