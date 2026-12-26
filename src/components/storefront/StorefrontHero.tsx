"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { formatDateLongBR } from "@/lib/formatters";
import type { HeroConfig, HeroImage } from "@/lib/theme/theme-css";
import { cn } from "@/lib/utils";

interface StorefrontHeroProps {
  coupleNames: string;
  weddingDate: string | null;
  welcomeMessage: string;
  heroConfig: HeroConfig;
}

interface HeroPhotoProps {
  image: HeroImage;
  className?: string;
  priority?: boolean;
}

function HeroPhoto({ image, className, priority = false }: HeroPhotoProps) {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={image.alt}
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-2 bg-secondary text-muted-foreground",
          className
        )}
      >
        <Heart className="size-7 stroke-[1.25] opacity-60" />
        <span className="px-4 text-center text-xs tracking-wide">
          {image.caption ?? image.alt}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.url}
      alt={image.alt}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      onError={() => setFailed(true)}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}

export function StorefrontHero({
  coupleNames,
  weddingDate,
  welcomeMessage,
  heroConfig,
}: StorefrontHeroProps) {
  const images = heroConfig.images;
  const imageCount = images.length;
  const formattedDate = formatDateLongBR(weddingDate);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);
  const touchStartXRef = React.useRef<number | null>(null);

  const safeActiveIndex = imageCount > 0 ? activeIndex % imageCount : 0;

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  React.useEffect(() => {
    if (
      heroConfig.mode !== "carousel" ||
      imageCount <= 1 ||
      isPaused ||
      prefersReducedMotion
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % imageCount);
    }, heroConfig.autoplayMs);

    return () => window.clearInterval(timer);
  }, [heroConfig.mode, heroConfig.autoplayMs, imageCount, isPaused, prefersReducedMotion]);

  function handlePrev() {
    if (imageCount <= 1) return;
    setActiveIndex((prev) => (prev - 1 + imageCount) % imageCount);
  }

  function handleNext() {
    if (imageCount <= 1) return;
    setActiveIndex((prev) => (prev + 1) % imageCount);
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
    setIsPaused(true);
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const startX = touchStartXRef.current;
    const endX = event.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;
    setIsPaused(false);

    if (startX === null || endX === null || imageCount <= 1) return;
    const delta = endX - startX;
    if (Math.abs(delta) < 42) return;
    if (delta > 0) {
      handlePrev();
    } else {
      handleNext();
    }
  }

  // Ordem visual do tríptico desktop: foto anterior à esquerda, ativa ao centro, próxima à direita
  const triptychIndices =
    imageCount >= 3
      ? [
          (safeActiveIndex - 1 + imageCount) % imageCount,
          safeActiveIndex,
          (safeActiveIndex + 1) % imageCount,
        ]
      : [];

  return (
    <header className="w-full bg-background">
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-14 lg:px-8 lg:pt-20 lg:pb-16">
        {/* Bloco tipográfico editorial centralizado */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            <span>{heroConfig.eyebrow}</span>
            {formattedDate ? (
              <>
                <span aria-hidden="true" className="text-border">
                  •
                </span>
                <span className="tabular-nums">{formattedDate}</span>
              </>
            ) : null}
          </div>

          <h1 className="mt-5 font-[family-name:var(--font-heading)] text-4xl leading-[1.08] font-normal tracking-tight text-foreground sm:text-5xl md:text-6xl">
            {coupleNames}
          </h1>

          {heroConfig.italicSubtitle ? (
            <p className="mt-2 font-[family-name:var(--font-heading)] text-2xl leading-snug font-normal text-foreground/85 italic sm:text-3xl md:text-[2.125rem]">
              {heroConfig.italicSubtitle}
            </p>
          ) : null}

          <div
            aria-hidden="true"
            className="mx-auto my-6 h-px w-12 bg-border"
          />

          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {welcomeMessage}
          </p>
        </div>

        {/* Destaque fotográfico: Banner ou Carrossel editorial */}
        {imageCount > 0 ? (
          heroConfig.mode === "banner" ? (
            <figure className="mt-10 sm:mt-12">
              <div className="relative aspect-[16/10] max-h-[520px] w-full overflow-hidden rounded-md border border-border bg-card sm:aspect-[21/9]">
                <HeroPhoto image={images[0]} priority />
                {images[0].caption ? (
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent px-5 pt-10 pb-4 text-center sm:px-8 sm:pb-5">
                    <span className="font-[family-name:var(--font-heading)] text-lg font-normal tracking-wide text-white italic sm:text-xl">
                      {images[0].caption}
                    </span>
                  </figcaption>
                ) : null}
              </div>
            </figure>
          ) : (
            <section
              aria-roledescription="carrossel"
              aria-label="Galeria editorial do casal"
              className="mt-10 sm:mt-12"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onFocusCapture={() => setIsPaused(true)}
              onBlurCapture={() => setIsPaused(false)}
            >
              {/* Visualização Mobile (e fallback para 1 imagem) */}
              <div
                className={cn(
                  "relative",
                  imageCount >= 3
                    ? "md:hidden"
                    : imageCount === 2
                      ? "md:hidden"
                      : "block"
                )}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-border bg-card sm:aspect-[16/9]">
                  {images.map((image, idx) => (
                    <div
                      key={`${image.url}-${idx}`}
                      aria-hidden={idx !== safeActiveIndex}
                      className={cn(
                        "absolute inset-0 transition-opacity duration-700 ease-out",
                        idx === safeActiveIndex
                          ? "opacity-100"
                          : "pointer-events-none opacity-0"
                      )}
                    >
                      <HeroPhoto image={image} priority={idx === 0} />
                      {image.caption ? (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent px-4 pt-10 pb-3.5 text-center">
                          <p className="font-[family-name:var(--font-heading)] text-lg font-normal text-white italic">
                            {image.caption}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ))}

                  {imageCount > 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={handlePrev}
                        aria-label="Foto anterior"
                        className="absolute top-1/2 left-3 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/30 text-white backdrop-blur-xs transition-colors hover:bg-black/50 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none"
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNext}
                        aria-label="Próxima foto"
                        className="absolute top-1/2 right-3 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/30 text-white backdrop-blur-xs transition-colors hover:bg-black/50 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none"
                      >
                        <ChevronRight className="size-4" />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {/* Visualização Desktop para 2 imagens */}
              {imageCount === 2 ? (
                <div className="hidden grid-cols-2 gap-5 md:grid">
                  {images.map((image, idx) => {
                    const isActive = idx === safeActiveIndex;
                    return (
                      <button
                        key={`${image.url}-${idx}`}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-pressed={isActive}
                        className={cn(
                          "group relative aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-md border bg-card text-left transition-all duration-500 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                          isActive
                            ? "border-primary/40 shadow-sm"
                            : "border-border opacity-85 hover:opacity-100"
                        )}
                      >
                        <HeroPhoto
                          image={image}
                          priority
                          className="transition-transform duration-700 group-hover:scale-[1.02]"
                        />
                        {image.caption ? (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent px-5 pt-10 pb-4 text-center">
                            <span className="font-[family-name:var(--font-heading)] text-lg text-white italic">
                              {image.caption}
                            </span>
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {/* Visualização Desktop Tríptico Editorial (3+ imagens) */}
              {imageCount >= 3 ? (
                <div className="hidden items-center gap-5 md:grid md:grid-cols-[1fr_1.45fr_1fr] lg:gap-6">
                  {triptychIndices.map((imgIdx, slotIndex) => {
                    const image = images[imgIdx];
                    const isCenter = slotIndex === 1;
                    return (
                      <button
                        key={`${slotIndex}-${imgIdx}`}
                        type="button"
                        onClick={() => setActiveIndex(imgIdx)}
                        aria-label={
                          isCenter
                            ? `Foto em destaque: ${image.alt}`
                            : `Ver foto: ${image.alt}`
                        }
                        aria-pressed={isCenter}
                        className={cn(
                          "group relative w-full cursor-pointer overflow-hidden rounded-md border bg-card text-left transition-all duration-500 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                          isCenter
                            ? "aspect-[4/3] border-primary/35 shadow-sm"
                            : "aspect-[4/5] border-border opacity-80 hover:opacity-100"
                        )}
                      >
                        <HeroPhoto
                          image={image}
                          priority={isCenter}
                          className="transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                        {image.caption && isCenter ? (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent px-5 pt-10 pb-4 text-center">
                            <span className="font-[family-name:var(--font-heading)] text-xl font-normal tracking-wide text-white italic">
                              {image.caption}
                            </span>
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {/* Controles e indicadores sutis */}
              {imageCount > 1 ? (
                <div className="mt-5 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Foto anterior"
                    className="hidden size-8 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none md:inline-flex"
                  >
                    <ChevronLeft className="size-4" />
                  </button>

                  <div
                    role="group"
                    aria-label="Selecionar foto do carrossel"
                    className="flex items-center gap-2"
                  >
                    {images.map((image, idx) => {
                      const isActive = idx === safeActiveIndex;
                      return (
                        <button
                          key={`dot-${image.url}-${idx}`}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          aria-label={`Ir para foto ${idx + 1} de ${imageCount}`}
                          aria-current={isActive ? "true" : undefined}
                          className={cn(
                            "h-1.5 cursor-pointer rounded-full transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                            isActive
                              ? "w-8 bg-primary"
                              : "w-3 bg-border hover:bg-muted-foreground/50"
                          )}
                        />
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Próxima foto"
                    className="hidden size-8 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none md:inline-flex"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              ) : null}
            </section>
          )
        ) : null}
      </div>

      {/* Divisória fina editorial entre o Hero e a lista de presentes */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="h-px w-full bg-border" />
      </div>
    </header>
  );
}
