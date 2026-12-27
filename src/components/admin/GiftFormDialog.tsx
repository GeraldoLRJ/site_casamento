"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ImageOff,
  Link2,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { createGift, updateGift } from "@/actions/gifts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  formatCurrencyBRL,
  formatCurrencyInputValue,
  parseCurrencyInput,
} from "@/lib/formatters";
import { createClient } from "@/lib/supabase/client";
import type { GiftAdmin } from "@/lib/types/admin";

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const GIFT_IMAGES_BUCKET = "gift-images";

function resolveSafeExtension(file: File): string {
  const fromMime = ALLOWED_IMAGE_MIME_TYPES[file.type];
  if (fromMime) return fromMime;

  const parts = file.name.split(".");
  if (parts.length > 1) {
    const rawExt = parts[parts.length - 1]?.toLowerCase() ?? "";
    if (["jpg", "jpeg", "png", "webp", "avif"].includes(rawExt)) {
      return rawExt === "jpeg" ? "jpg" : rawExt;
    }
  }

  return "jpg";
}

interface GiftFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gift: GiftAdmin | null;
  defaultSortOrder?: number;
  onSaved?: (message: string, savedGift?: GiftAdmin) => void;
}

export function GiftFormDialog({
  open,
  onOpenChange,
  gift,
  defaultSortOrder = 0,
  onSaved,
}: GiftFormDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEditing = Boolean(gift);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetAmountRaw, setTargetAmountRaw] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sortOrderRaw, setSortOrderRaw] = useState("0");
  const [isPublished, setIsPublished] = useState(true);
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [prevOpen, setPrevOpen] = useState(open);
  const [prevGift, setPrevGift] = useState(gift);
  const [prevDefaultSortOrder, setPrevDefaultSortOrder] =
    useState(defaultSortOrder);

  if (
    open !== prevOpen ||
    gift !== prevGift ||
    defaultSortOrder !== prevDefaultSortOrder
  ) {
    setPrevOpen(open);
    setPrevGift(gift);
    setPrevDefaultSortOrder(defaultSortOrder);
    if (open) {
      if (gift) {
        setTitle(gift.title);
        setDescription(gift.description ?? "");
        setTargetAmountRaw(formatCurrencyInputValue(gift.target_amount));
        setStoreUrl(gift.store_url ?? "");
        setImageUrl(gift.image_url ?? "");
        setSortOrderRaw(String(gift.sort_order));
        setIsPublished(gift.is_published);
        setImageTab(
          gift.image_url &&
            !gift.image_url.includes(
              `/storage/v1/object/public/${GIFT_IMAGES_BUCKET}/`
            )
            ? "url"
            : "upload"
        );
      } else {
        setTitle("");
        setDescription("");
        setTargetAmountRaw("");
        setStoreUrl("");
        setImageUrl("");
        setSortOrderRaw(String(defaultSortOrder));
        setIsPublished(true);
        setImageTab("upload");
      }

      setUploadError(null);
      setFailedPreviewUrl(null);
      setFormError(null);
      setFieldErrors({});
    }
  }

  useEffect(() => {
    if (open && fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [open, gift, defaultSortOrder]);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    clearFieldError("image_url");

    if (!ALLOWED_IMAGE_MIME_TYPES[file.type]) {
      setUploadError(
        "Formato não suportado. Envie uma imagem JPG, PNG, WebP ou AVIF."
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setUploadError("A imagem excede o limite de 5 MB.");
      event.target.value = "";
      return;
    }

    setIsUploading(true);
    try {
      const supabase = createClient();
      const extension = resolveSafeExtension(file);
      const objectPath = `gifts/${crypto.randomUUID()}.${extension}`;

      const { error: uploadErr } = await supabase.storage
        .from(GIFT_IMAGES_BUCKET)
        .upload(objectPath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadErr) {
        setUploadError(
          uploadErr.message ||
            "Não foi possível enviar a imagem. Tente novamente."
        );
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from(GIFT_IMAGES_BUCKET)
        .getPublicUrl(objectPath);

      setImageUrl(publicUrlData.publicUrl);
      setFailedPreviewUrl(null);
    } catch {
      setUploadError(
        "Erro ao conectar com o armazenamento de imagens. Tente novamente."
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleRemoveImage() {
    setImageUrl("");
    setUploadError(null);
    setFailedPreviewUrl(null);
    clearFieldError("image_url");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isUploading) return;

    setFormError(null);
    setFieldErrors({});

    const parsedTarget = parseCurrencyInput(targetAmountRaw);
    const parsedSortOrder = Number(sortOrderRaw.trim() === "" ? "0" : sortOrderRaw);

    const localErrors: Record<string, string> = {};
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      localErrors.target_amount = "Informe um valor alvo válido maior que zero.";
    }
    if (
      !Number.isFinite(parsedSortOrder) ||
      !Number.isInteger(parsedSortOrder) ||
      parsedSortOrder < 0 ||
      parsedSortOrder > 9999
    ) {
      localErrors.sort_order = "Informe um número inteiro entre 0 e 9999.";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Verifique os campos destacados antes de salvar.");
      return;
    }

    const payload = {
      title,
      description: description.trim() === "" ? null : description,
      store_url: storeUrl.trim() === "" ? null : storeUrl,
      image_url: imageUrl.trim() === "" ? null : imageUrl,
      target_amount: parsedTarget,
      sort_order: parsedSortOrder,
      is_published: isPublished,
    };

    setIsSubmitting(true);
    try {
      const result = gift
        ? await updateGift(gift.id, payload)
        : await createGift(payload);

      if (!result.ok) {
        setFormError(result.error);
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        return;
      }

      onOpenChange(false);
      onSaved?.(
        result.message ??
          (gift
            ? "Presente atualizado com sucesso."
            : "Presente criado com sucesso."),
        result.data
      );
      router.refresh();
    } catch {
      setFormError("Ocorreu um erro inesperado ao salvar o presente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const busy = isSubmitting || isUploading;
  const trimmedImageUrl = imageUrl.trim();
  const previewFailed = Boolean(
    trimmedImageUrl && failedPreviewUrl === trimmedImageUrl
  );
  const hasRaisedAmount = Boolean(gift && gift.raised_amount > 0);
  const raisedPercent =
    gift && gift.target_amount > 0
      ? Math.min(100, Math.round((gift.raised_amount / gift.target_amount) * 100))
      : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (busy && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar presente" : "Novo presente"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize os detalhes exibidos na vitrine para os convidados."
              : "Cadastre um novo presente ou cota de lua de mel na lista."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="min-w-0 space-y-5" noValidate>
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          {hasRaisedAmount && gift ? (
            <div className="space-y-2 rounded-md border border-border bg-secondary/60 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">
                  Já arrecadado neste presente
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatCurrencyBRL(gift.raised_amount)} ({raisedPercent}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${raisedPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                O valor arrecadado é calculado automaticamente pelas contribuições
                e será preservado ao salvar.
              </p>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="gift-title">Título *</Label>
            <Input
              id="gift-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearFieldError("title");
              }}
              placeholder="Ex.: Jogo de jantar em porcelana"
              maxLength={120}
              disabled={busy}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? "gift-title-error" : undefined}
            />
            {fieldErrors.title ? (
              <p
                id="gift-title-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {fieldErrors.title}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="gift-description">Descrição</Label>
            <Textarea
              id="gift-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError("description");
              }}
              placeholder="Conte brevemente sobre este item ou experiência (opcional)."
              maxLength={1000}
              rows={3}
              disabled={busy}
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description ? "gift-description-error" : undefined
              }
            />
            <div className="flex items-center justify-between gap-2">
              {fieldErrors.description ? (
                <p
                  id="gift-description-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {fieldErrors.description}
                </p>
              ) : (
                <span className="text-[11px] text-muted-foreground">
                  Opcional
                </span>
              )}
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {description.length}/1000
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gift-target-amount">Valor alvo (R$) *</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">
                  R$
                </span>
                <Input
                  id="gift-target-amount"
                  inputMode="decimal"
                  value={targetAmountRaw}
                  onChange={(event) => {
                    setTargetAmountRaw(event.target.value);
                    clearFieldError("target_amount");
                  }}
                  onBlur={() => {
                    const parsed = parseCurrencyInput(targetAmountRaw);
                    if (Number.isFinite(parsed) && parsed > 0) {
                      setTargetAmountRaw(formatCurrencyInputValue(parsed));
                    }
                  }}
                  placeholder="250,00"
                  className="pl-9 tabular-nums"
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.target_amount)}
                  aria-describedby={
                    fieldErrors.target_amount
                      ? "gift-target-amount-error"
                      : undefined
                  }
                />
              </div>
              {fieldErrors.target_amount ? (
                <p
                  id="gift-target-amount-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {fieldErrors.target_amount}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="gift-sort-order">Ordem de exibição</Label>
              <Input
                id="gift-sort-order"
                type="number"
                min={0}
                max={9999}
                step={1}
                value={sortOrderRaw}
                onChange={(event) => {
                  setSortOrderRaw(event.target.value);
                  clearFieldError("sort_order");
                }}
                className="tabular-nums"
                disabled={busy}
                aria-invalid={Boolean(fieldErrors.sort_order)}
                aria-describedby={
                  fieldErrors.sort_order ? "gift-sort-order-error" : undefined
                }
              />
              {fieldErrors.sort_order ? (
                <p
                  id="gift-sort-order-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {fieldErrors.sort_order}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Menor número aparece primeiro na vitrine.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gift-store-url">Link da loja (referência)</Label>
            <Input
              id="gift-store-url"
              type="url"
              value={storeUrl}
              onChange={(event) => {
                setStoreUrl(event.target.value);
                clearFieldError("store_url");
              }}
              placeholder="https://loja.exemplo.com/produto"
              disabled={busy}
              aria-invalid={Boolean(fieldErrors.store_url)}
              aria-describedby={
                fieldErrors.store_url ? "gift-store-url-error" : undefined
              }
            />
            {fieldErrors.store_url ? (
              <p
                id="gift-store-url-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {fieldErrors.store_url}
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label>Imagem do presente</Label>
              {trimmedImageUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveImage}
                  disabled={busy}
                  className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  Remover imagem
                </Button>
              ) : null}
            </div>

            <Tabs
              value={imageTab}
              onValueChange={(value) =>
                setImageTab(value === "url" ? "url" : "upload")
              }
            >
              <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex">
                <TabsTrigger value="upload" disabled={busy}>
                  <Upload className="mr-1.5 size-3.5" />
                  Enviar foto
                </TabsTrigger>
                <TabsTrigger value="url" disabled={busy}>
                  <Link2 className="mr-1.5 size-3.5" />
                  URL externa
                </TabsTrigger>
              </TabsList>

              <TabsContent value="upload" className="space-y-2">
                <input
                  ref={fileInputRef}
                  id="gift-image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleFileChange}
                  disabled={busy}
                  className="sr-only"
                />
                <label
                  htmlFor="gift-image-file"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-secondary/40 px-4 py-5 text-center transition-colors hover:bg-secondary/70"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="size-5 animate-spin text-muted-foreground" />
                      <span className="text-xs font-medium text-foreground">
                        Enviando imagem...
                      </span>
                    </>
                  ) : (
                    <>
                      <Upload className="size-5 text-muted-foreground" />
                      <span className="text-xs font-medium text-foreground">
                        Clique para selecionar uma foto
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        JPG, PNG, WebP ou AVIF · Máx. 5 MB
                      </span>
                    </>
                  )}
                </label>

                {uploadError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {uploadError}
                  </p>
                ) : null}
              </TabsContent>

              <TabsContent value="url" className="space-y-2">
                <Input
                  id="gift-image-url"
                  type="url"
                  value={imageUrl}
                  onChange={(event) => {
                    setImageUrl(event.target.value);
                    clearFieldError("image_url");
                  }}
                  placeholder="https://imagens.exemplo.com/presente.jpg"
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.image_url)}
                  aria-describedby={
                    fieldErrors.image_url ? "gift-image-url-error" : undefined
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  Cole o endereço direto de uma imagem (http:// ou https://).
                </p>
              </TabsContent>
            </Tabs>

            {fieldErrors.image_url ? (
              <p
                id="gift-image-url-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {fieldErrors.image_url}
              </p>
            ) : null}

            {trimmedImageUrl ? (
              <div className="flex min-w-0 items-center gap-3 overflow-hidden rounded-md border border-border bg-secondary/40 p-2.5">
                {previewFailed ? (
                  <div className="flex size-20 shrink-0 flex-col items-center justify-center rounded-sm border border-border bg-background text-muted-foreground">
                    <ImageOff className="size-5" />
                    <span className="mt-1 text-[10px]">Indisponível</span>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={trimmedImageUrl}
                    alt={title.trim() || "Pré-visualização da imagem do presente"}
                    className="size-20 shrink-0 rounded-sm border border-border bg-background object-cover"
                    onError={() => setFailedPreviewUrl(trimmedImageUrl)}
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-medium text-foreground">
                    Pré-visualização da imagem
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {trimmedImageUrl}
                  </p>
                  {previewFailed ? (
                    <p className="text-[11px] text-amber-800">
                      Não foi possível carregar esta URL. Verifique se o link está
                      acessível publicamente.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-secondary/40 px-4 py-3">
            <div className="space-y-0.5">
              <Label htmlFor="gift-is-published" className="cursor-pointer">
                Publicado na vitrine
              </Label>
              <p className="text-xs text-muted-foreground">
                Quando desativado, o presente fica arquivado e oculto dos
                convidados.
              </p>
            </div>
            <Switch
              id="gift-is-published"
              checked={isPublished}
              onCheckedChange={setIsPublished}
              disabled={busy}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Salvando...
                </>
              ) : isEditing ? (
                "Salvar alterações"
              ) : (
                "Cadastrar presente"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
