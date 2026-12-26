"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { updateSiteSettings } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  formatCurrencyBRL,
  formatCurrencyInputValue,
  formatDateBR,
  formatDateTimeBR,
  parseCurrencyInput,
} from "@/lib/formatters";
import { generatePixBrCode, normalizeEmvText } from "@/lib/pix/brcode";
import type { SiteSettingsAdmin } from "@/lib/types/admin";
import { isPixSettingsComplete } from "@/lib/validations/settings";

interface SettingsFormProps {
  initialSettings: SiteSettingsAdmin;
}

interface FormValues {
  couple_names: string;
  wedding_date: string;
  welcome_message: string;
  min_partial_amount_input: string;
  pix_key: string;
  pix_receiver_name: string;
  pix_receiver_city: string;
}

function toFormValues(settings: SiteSettingsAdmin): FormValues {
  return {
    couple_names: settings.couple_names ?? "",
    wedding_date: settings.wedding_date ?? "",
    welcome_message: settings.welcome_message ?? "",
    min_partial_amount_input: formatCurrencyInputValue(
      Number(settings.min_partial_amount)
    ),
    pix_key: settings.pix_key ?? "",
    pix_receiver_name: settings.pix_receiver_name ?? "",
    pix_receiver_city: settings.pix_receiver_city ?? "",
  };
}

function normalizeSnapshot(values: FormValues): string {
  return JSON.stringify({
    couple_names: values.couple_names.trim(),
    wedding_date: values.wedding_date.trim(),
    welcome_message: values.welcome_message.trim(),
    min_partial_amount_input: values.min_partial_amount_input.trim(),
    pix_key: values.pix_key.trim(),
    pix_receiver_name: values.pix_receiver_name.trim(),
    pix_receiver_city: values.pix_receiver_city.trim(),
  });
}

export function SettingsForm({ initialSettings }: SettingsFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [savedSettings, setSavedSettings] =
    React.useState<SiteSettingsAdmin>(initialSettings);
  const [values, setValues] = React.useState<FormValues>(() =>
    toFormValues(initialSettings)
  );
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [testAmountInput, setTestAmountInput] = React.useState("1,00");
  const [testAmountNotice, setTestAmountNotice] = React.useState<string | null>(
    null
  );
  const [copied, setCopied] = React.useState(false);
  const copyTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  React.useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const isDirty = React.useMemo(() => {
    return (
      normalizeSnapshot(values) !==
      normalizeSnapshot(toFormValues(savedSettings))
    );
  }, [values, savedSettings]);

  const savedPixConfigured = React.useMemo(
    () => isPixSettingsComplete(savedSettings),
    [savedSettings]
  );

  const draftPixConfigured = React.useMemo(
    () =>
      isPixSettingsComplete({
        pix_key: values.pix_key,
        pix_receiver_name: values.pix_receiver_name,
        pix_receiver_city: values.pix_receiver_city,
      }),
    [values.pix_key, values.pix_receiver_name, values.pix_receiver_city]
  );

  const normalizedReceiverName = React.useMemo(
    () => normalizeEmvText(values.pix_receiver_name, 25),
    [values.pix_receiver_name]
  );

  const normalizedReceiverCity = React.useMemo(
    () => normalizeEmvText(values.pix_receiver_city, 15),
    [values.pix_receiver_city]
  );

  const pixPreview = React.useMemo(() => {
    const pixKey = values.pix_key.trim();
    const receiverName = values.pix_receiver_name.trim();
    const receiverCity = values.pix_receiver_city.trim();

    if (!pixKey && !receiverName && !receiverCity) {
      return {
        status: "empty" as const,
        brCode: "",
        error: null,
        amount: 0,
      };
    }

    if (!pixKey || !receiverName || !receiverCity) {
      const missing: string[] = [];
      if (!pixKey) missing.push("chave Pix");
      if (!receiverName) missing.push("nome do recebedor");
      if (!receiverCity) missing.push("cidade do recebedor");

      return {
        status: "error" as const,
        brCode: "",
        error: `Preencha ${missing.join(", ")} para gerar o QR Code de teste.`,
        amount: 0,
      };
    }

    const parsedAmount = parseCurrencyInput(testAmountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return {
        status: "error" as const,
        brCode: "",
        error: "Informe um valor de teste positivo (ex.: 1,00 ou 50,00).",
        amount: 0,
      };
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;
    if (roundedAmount > 1000000) {
      return {
        status: "error" as const,
        brCode: "",
        error: "Use um valor de teste de até R$ 1.000.000,00.",
        amount: 0,
      };
    }

    try {
      const brCode = generatePixBrCode({
        pixKey,
        receiverName,
        receiverCity,
        amount: roundedAmount,
      });
      return {
        status: "ready" as const,
        brCode,
        error: null,
        amount: roundedAmount,
      };
    } catch (err) {
      return {
        status: "error" as const,
        brCode: "",
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível gerar o BR Code com os dados atuais.",
        amount: 0,
      };
    }
  }, [
    values.pix_key,
    values.pix_receiver_name,
    values.pix_receiver_city,
    testAmountInput,
  ]);

  function updateField<K extends keyof FormValues>(
    field: K,
    nextValue: FormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setFeedback(null);
    const errorKey =
      field === "min_partial_amount_input" ? "min_partial_amount" : field;
    if (fieldErrors[errorKey]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[errorKey];
        return next;
      });
    }
  }

  function handleMinAmountBlur() {
    const parsed = parseCurrencyInput(values.min_partial_amount_input);
    if (Number.isFinite(parsed) && parsed > 0) {
      updateField(
        "min_partial_amount_input",
        formatCurrencyInputValue(Math.round(parsed * 100) / 100)
      );
    }
  }

  function handleGenerateTestQr() {
    const parsed = parseCurrencyInput(testAmountInput);
    if (Number.isFinite(parsed) && parsed > 0) {
      const rounded = Math.round(parsed * 100) / 100;
      setTestAmountInput(formatCurrencyInputValue(rounded));
      setTestAmountNotice(
        `QR Code atualizado para ${formatCurrencyBRL(rounded)}.`
      );
    } else {
      setTestAmountNotice(null);
    }
  }

  async function handleCopyBrCode() {
    if (!pixPreview.brCode) return;
    try {
      await navigator.clipboard.writeText(pixPreview.brCode);
      setCopied(true);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setTestAmountNotice(
        "Não foi possível copiar automaticamente. Selecione o código e copie manualmente."
      );
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setFieldErrors({});

    const parsedMinAmount = parseCurrencyInput(values.min_partial_amount_input);
    if (!Number.isFinite(parsedMinAmount)) {
      setFieldErrors({
        min_partial_amount: "Informe um valor mínimo válido (ex.: 50,00).",
      });
      setFeedback({
        type: "error",
        message: "Revise o valor mínimo de contribuição antes de salvar.",
      });
      return;
    }

    const payload = {
      couple_names: values.couple_names,
      wedding_date: values.wedding_date.trim() ? values.wedding_date : null,
      welcome_message: values.welcome_message,
      min_partial_amount: parsedMinAmount,
      pix_key: values.pix_key,
      pix_receiver_name: values.pix_receiver_name,
      pix_receiver_city: values.pix_receiver_city,
    };

    startTransition(async () => {
      const result = await updateSiteSettings(payload);

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFeedback({
          type: "error",
          message: result.error,
        });
        return;
      }

      setSavedSettings(result.data);
      setValues(toFormValues(result.data));
      setFieldErrors({});
      setFeedback({
        type: "success",
        message: result.message ?? "Configurações salvas com sucesso.",
      });
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Banner de status do Pix e estado de salvamento */}
      <div
        className={`flex flex-col gap-3 rounded-md border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
          draftPixConfigured
            ? "border-emerald-700/25 bg-emerald-700/5 text-emerald-950"
            : "border-amber-700/25 bg-amber-700/5 text-amber-950"
        }`}
      >
        <div className="flex items-start gap-3">
          {draftPixConfigured ? (
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" />
          ) : (
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-800" />
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={draftPixConfigured ? "success" : "warning"}>
                {draftPixConfigured ? "Pix Configurado" : "Pix Pendente"}
              </Badge>
              {isDirty ? (
                <Badge variant="outline" className="border-foreground/20">
                  Alterações não salvas
                </Badge>
              ) : null}
              {savedPixConfigured !== draftPixConfigured ? (
                <span className="text-xs text-muted-foreground">
                  Salvo no banco:{" "}
                  {savedPixConfigured ? "Pix Configurado" : "Pix Pendente"}
                </span>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed opacity-90">
              {draftPixConfigured
                ? isDirty
                  ? "Os dados Pix atuais geram um BR Code válido. Salve para aplicar na vitrine pública."
                  : "Recebimento Pix ativo e pronto para gerar QR Code e Copia e Cola para os convidados."
                : "Preencha a chave, o nome e a cidade do recebedor Pix para liberar as contribuições na vitrine pública."}
            </p>
          </div>
        </div>

        <p className="shrink-0 text-xs text-muted-foreground">
          Última atualização:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {formatDateTimeBR(savedSettings.updated_at)}
          </span>
        </p>
      </div>

      {/* Feedback de envio */}
      {feedback ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-md border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-700/25 bg-emerald-700/10 text-emerald-950"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_368px] lg:items-start">
        {/* Coluna principal: formulários editoriais */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Dados do Casal e Vitrine</CardTitle>
              <CardDescription>
                Informações apresentadas no cabeçalho, na mensagem de acolhida e
                nas regras de contribuição da lista pública.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="couple_names">Nomes do casal</Label>
                <Input
                  id="couple_names"
                  name="couple_names"
                  value={values.couple_names}
                  onChange={(e) => updateField("couple_names", e.target.value)}
                  placeholder="Ex.: Ana & Bruno"
                  maxLength={120}
                  aria-invalid={Boolean(fieldErrors.couple_names)}
                />
                {fieldErrors.couple_names ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.couple_names}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="wedding_date">Data do casamento</Label>
                  <Input
                    id="wedding_date"
                    name="wedding_date"
                    type="date"
                    value={values.wedding_date}
                    onChange={(e) =>
                      updateField("wedding_date", e.target.value)
                    }
                    className="tabular-nums"
                    aria-invalid={Boolean(fieldErrors.wedding_date)}
                  />
                  {fieldErrors.wedding_date ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.wedding_date}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {values.wedding_date
                        ? `Exibida como ${formatDateBR(values.wedding_date)}.`
                        : "Opcional. Deixe em branco se ainda não definida."}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="min_partial_amount">
                    Valor mínimo de contribuição (R$)
                  </Label>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
                    >
                      R$
                    </span>
                    <Input
                      id="min_partial_amount"
                      name="min_partial_amount"
                      type="text"
                      inputMode="decimal"
                      value={values.min_partial_amount_input}
                      onChange={(e) =>
                        updateField("min_partial_amount_input", e.target.value)
                      }
                      onBlur={handleMinAmountBlur}
                      placeholder="50,00"
                      className="pl-9 tabular-nums"
                      aria-invalid={Boolean(fieldErrors.min_partial_amount)}
                    />
                  </div>
                  {fieldErrors.min_partial_amount ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.min_partial_amount}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Usado em cotas parciais (entre R$ 1,00 e R$ 100.000,00).
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="welcome_message">
                    Mensagem de boas-vindas
                  </Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {values.welcome_message.length}/1000
                  </span>
                </div>
                <Textarea
                  id="welcome_message"
                  name="welcome_message"
                  value={values.welcome_message}
                  onChange={(e) =>
                    updateField("welcome_message", e.target.value)
                  }
                  rows={5}
                  maxLength={1000}
                  placeholder="Escreva uma mensagem carinhosa para receber os convidados..."
                  aria-invalid={Boolean(fieldErrors.welcome_message)}
                />
                {fieldErrors.welcome_message ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.welcome_message}
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Configuração Pix (EMV / BR Code Local)</CardTitle>
              <CardDescription>
                Os códigos Pix são gerados localmente no navegador e no servidor
                segundo o padrão do Banco Central, sem intermediários nem taxas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="pix_key">Chave Pix</Label>
                <Input
                  id="pix_key"
                  name="pix_key"
                  value={values.pix_key}
                  onChange={(e) => updateField("pix_key", e.target.value)}
                  placeholder="CPF, CNPJ, e-mail, celular (+5511999998888) ou chave aleatória"
                  maxLength={77}
                  aria-invalid={Boolean(fieldErrors.pix_key)}
                />
                {fieldErrors.pix_key ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.pix_key}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Para celular, prefira incluir +55 e DDD. CPF/CNPJ e e-mails
                    são sanitizados automaticamente.
                  </p>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pix_receiver_name">
                    Nome do recebedor Pix
                  </Label>
                  <Input
                    id="pix_receiver_name"
                    name="pix_receiver_name"
                    value={values.pix_receiver_name}
                    onChange={(e) =>
                      updateField("pix_receiver_name", e.target.value)
                    }
                    placeholder="Ex.: Ana Clara Silva"
                    maxLength={60}
                    aria-invalid={Boolean(fieldErrors.pix_receiver_name)}
                  />
                  {fieldErrors.pix_receiver_name ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.pix_receiver_name}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    No BR Code (máx. 25):{" "}
                    <span className="font-mono text-foreground">
                      {normalizedReceiverName || "—"}
                    </span>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pix_receiver_city">
                    Cidade do recebedor Pix
                  </Label>
                  <Input
                    id="pix_receiver_city"
                    name="pix_receiver_city"
                    value={values.pix_receiver_city}
                    onChange={(e) =>
                      updateField("pix_receiver_city", e.target.value)
                    }
                    placeholder="Ex.: São Paulo"
                    maxLength={40}
                    aria-invalid={Boolean(fieldErrors.pix_receiver_city)}
                  />
                  {fieldErrors.pix_receiver_city ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.pix_receiver_city}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    No BR Code (máx. 15):{" "}
                    <span className="font-mono text-foreground">
                      {normalizedReceiverCity || "—"}
                    </span>
                  </p>
                </div>
              </div>

              <Separator />

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-foreground/70" />
                  <span>
                    As configurações visuais{" "}
                    <code className="font-mono text-foreground">
                      theme_config
                    </code>{" "}
                    e{" "}
                    <code className="font-mono text-foreground">
                      hero_config
                    </code>{" "}
                    são preservadas automaticamente ao salvar.
                  </span>
                </p>

                <Button
                  type="submit"
                  size="lg"
                  disabled={isPending}
                  className="shrink-0"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar configurações"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Coluna lateral: preview e teste do QR Code Pix */}
        <Card className="lg:sticky lg:top-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <QrCode className="size-5 text-muted-foreground" />
              <CardTitle>Preview e Teste do Pix</CardTitle>
            </div>
            <CardDescription>
              Gere um QR Code de teste e aponte a câmera do app do seu banco
              antes de divulgar a lista.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="pix_test_amount">Valor de teste (R$)</Label>
              <div className="flex flex-col gap-2">
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
                  >
                    R$
                  </span>
                  <Input
                    id="pix_test_amount"
                    type="text"
                    inputMode="decimal"
                    value={testAmountInput}
                    onChange={(e) => {
                      setTestAmountInput(e.target.value);
                      setTestAmountNotice(null);
                    }}
                    placeholder="1,00"
                    className="pl-9 tabular-nums"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleGenerateTestQr}
                >
                  <RefreshCw className="size-3.5" />
                  Gerar QR Code de teste
                </Button>
              </div>
              {testAmountNotice ? (
                <p className="text-xs text-muted-foreground">
                  {testAmountNotice}
                </p>
              ) : null}
            </div>

            {pixPreview.status === "ready" ? (
              <div className="space-y-4">
                <div className="flex flex-col items-center justify-center rounded-md border border-border bg-white p-4">
                  <QRCodeSVG
                    value={pixPreview.brCode}
                    size={208}
                    level="M"
                    includeMargin
                  />
                  <p className="mt-2 text-xs font-medium text-neutral-700 tabular-nums">
                    Valor no QR: {formatCurrencyBRL(pixPreview.amount)}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pix_copy_paste">Pix Copia e Cola</Label>
                  <Textarea
                    id="pix_copy_paste"
                    readOnly
                    value={pixPreview.brCode}
                    rows={4}
                    onFocus={(e) => e.currentTarget.select()}
                    className="resize-none bg-muted/40 font-mono text-xs break-all"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    onClick={handleCopyBrCode}
                  >
                    {copied ? (
                      <>
                        <Check className="size-4 text-emerald-700" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="size-4" />
                        Copiar código Pix
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : pixPreview.status === "error" ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-4 text-sm text-destructive">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <p>{pixPreview.error}</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/25 px-4 py-10 text-center">
                <QrCode className="mb-3 size-8 text-muted-foreground/70" />
                <p className="text-sm font-medium text-foreground">
                  Aguardando dados Pix
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Informe a chave, o nome e a cidade do recebedor ao lado para
                  visualizar o QR Code localmente.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
