"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Gift, Info } from "lucide-react";
import { ContributionModal } from "@/components/storefront/ContributionModal";
import { GiftCard } from "@/components/storefront/GiftCard";
import { GiftFilterTabs } from "@/components/storefront/GiftFilterTabs";
import { PixThankYouModal } from "@/components/storefront/PixThankYouModal";
import { StorefrontHero } from "@/components/storefront/StorefrontHero";
import type { PublicSiteSettings } from "@/lib/theme/theme-css";
import {
  computeGiftProgress,
  roundCurrency,
  type ContributionMode,
  type GiftFilterValue,
  type PublicGift,
  type SubmitContributionResult,
} from "@/lib/types/storefront";

interface StorefrontClientProps {
  settings: PublicSiteSettings;
  initialGifts: PublicGift[];
  loadError?: string | null;
}

export function StorefrontClient({
  settings,
  initialGifts,
  loadError = null,
}: StorefrontClientProps) {
  const router = useRouter();

  const [gifts, setGifts] = React.useState<PublicGift[]>(initialGifts);
  const [prevInitialGifts, setPrevInitialGifts] = React.useState(initialGifts);
  const [filter, setFilter] = React.useState<GiftFilterValue>("all");

  const [selectedGiftId, setSelectedGiftId] = React.useState<string | null>(
    null
  );
  const [contributionMode, setContributionMode] =
    React.useState<ContributionMode>("full");
  const [isContributionOpen, setIsContributionOpen] = React.useState(false);

  const [thankYouData, setThankYouData] =
    React.useState<SubmitContributionResult | null>(null);
  const [isThankYouOpen, setIsThankYouOpen] = React.useState(false);

  if (prevInitialGifts !== initialGifts) {
    setPrevInitialGifts(initialGifts);
    setGifts(initialGifts);
  }

  const counts = React.useMemo(() => {
    let available = 0;
    let completed = 0;
    for (const gift of gifts) {
      const progress = computeGiftProgress(
        gift.target_amount,
        gift.raised_amount
      );
      if (progress.isCompleted) {
        completed += 1;
      } else {
        available += 1;
      }
    }
    return {
      all: gifts.length,
      available,
      completed,
    };
  }, [gifts]);

  const filteredGifts = React.useMemo(() => {
    if (filter === "all") return gifts;
    return gifts.filter((gift) => {
      const progress = computeGiftProgress(
        gift.target_amount,
        gift.raised_amount
      );
      return filter === "completed"
        ? progress.isCompleted
        : !progress.isCompleted;
    });
  }, [gifts, filter]);

  const selectedGift = React.useMemo(
    () => gifts.find((gift) => gift.id === selectedGiftId) ?? null,
    [gifts, selectedGiftId]
  );

  function handleSelectAction(gift: PublicGift, mode: ContributionMode) {
    setSelectedGiftId(gift.id);
    setContributionMode(mode);
    setIsContributionOpen(true);
  }

  function handleContributionSuccess(result: SubmitContributionResult) {
    // Atualiza imediatamente o saldo arrecadado na vitrine
    setGifts((prev) =>
      prev.map((gift) =>
        gift.id === result.giftId
          ? {
              ...gift,
              raised_amount: roundCurrency(gift.raised_amount + result.amount),
            }
          : gift
      )
    );

    setIsContributionOpen(false);
    setThankYouData(result);
    setIsThankYouOpen(true);
    router.refresh();
  }

  function handleBalanceStale() {
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StorefrontHero
        coupleNames={settings.couple_names}
        weddingDate={settings.wedding_date}
        welcomeMessage={settings.welcome_message}
        heroConfig={settings.hero_config}
      />

      <main
        id="lista-presentes"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-24 lg:px-8"
      >
        {/* Cabeçalho editorial da seção de presentes */}
        <section className="space-y-8 sm:space-y-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Curadoria para o nosso novo lar
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl leading-tight font-normal tracking-tight text-foreground sm:text-4xl">
              Lista de{" "}
              <span className="italic">Presentes</span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              Escolha presentear integralmente ou colaborar com o valor que
              desejar a partir de{" "}
              <span className="font-medium text-foreground tabular-nums">
                R${" "}
                {settings.min_partial_amount
                  .toFixed(2)
                  .replace(".", ",")}
              </span>
              .
            </p>
          </div>

          {/* Aviso global caso os dados Pix ainda não estejam configurados */}
          {!settings.is_pix_configured ? (
            <div
              role="status"
              className="mx-auto flex max-w-2xl items-start gap-3 rounded-md border border-border bg-card px-4 py-3.5 text-sm text-muted-foreground"
            >
              <Info className="mt-0.5 size-4 shrink-0 text-foreground/70" />
              <p className="leading-relaxed">
                A lista está sendo finalizada pelos noivos. Em breve os botões
                de presente e colaboração via Pix estarão disponíveis.
              </p>
            </div>
          ) : null}

          {loadError ? (
            <div
              role="alert"
              className="mx-auto flex max-w-2xl items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          ) : null}

          {/* Abas de filtro sublinhadas */}
          <GiftFilterTabs
            value={filter}
            onChange={setFilter}
            counts={counts}
          />

          {/* Grade responsiva de presentes */}
          <div
            id="gift-grid-panel"
            role="tabpanel"
            aria-labelledby={`gift-tab-${filter}`}
          >
            {filteredGifts.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
                {filteredGifts.map((gift) => (
                  <GiftCard
                    key={gift.id}
                    gift={gift}
                    minPartialAmount={settings.min_partial_amount}
                    isPixConfigured={settings.is_pix_configured}
                    onSelectAction={handleSelectAction}
                  />
                ))}
              </div>
            ) : (
              <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-md border border-dashed border-border bg-card/60 px-6 py-14 text-center">
                <Gift className="mb-3 size-8 stroke-[1.25] text-muted-foreground/70" />
                <p className="font-[family-name:var(--font-heading)] text-2xl font-normal text-foreground">
                  {filter === "completed"
                    ? "Nenhum presente concluído ainda"
                    : filter === "available"
                      ? "Todos os presentes já foram concluídos"
                      : "Nenhum presente publicado ainda"}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {filter === "completed"
                    ? "Assim que um presente atingir 100%, ele aparecerá registrado aqui."
                    : filter === "available"
                      ? "Agradecemos imensamente por tanto carinho! Você pode ver os itens concluídos na aba anterior."
                      : "Os noivos estão preparando a lista com muito carinho. Volte em breve!"}
                </p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Rodapé editorial discreto */}
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p className="font-[family-name:var(--font-heading)] text-lg font-normal text-foreground/85">
            {settings.couple_names}
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>Feito com carinho para celebrar este momento</span>
            <span aria-hidden="true" className="text-border">
              •
            </span>
            <Link
              href="/admin"
              className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
            >
              Área dos noivos
            </Link>
          </div>
        </div>
      </footer>

      <ContributionModal
        open={isContributionOpen}
        onOpenChange={setIsContributionOpen}
        gift={selectedGift}
        mode={contributionMode}
        minPartialAmount={settings.min_partial_amount}
        onSuccess={handleContributionSuccess}
        onBalanceStale={handleBalanceStale}
      />

      <PixThankYouModal
        open={isThankYouOpen}
        onOpenChange={setIsThankYouOpen}
        data={thankYouData}
        coupleNames={settings.couple_names}
      />
    </div>
  );
}
