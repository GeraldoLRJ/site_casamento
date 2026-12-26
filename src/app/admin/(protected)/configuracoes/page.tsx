import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { SettingsForm } from "@/components/admin/SettingsForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import type { SiteSettingsAdmin } from "@/lib/types/admin";

export const dynamic = "force-dynamic";

const SITE_SETTINGS_SELECT =
  "id, couple_names, wedding_date, welcome_message, pix_key, pix_receiver_name, pix_receiver_city, min_partial_amount, updated_at";

export default async function AdminSettingsPage() {
  const auth = await requireAdminUser();
  if (!auth) {
    redirect("/admin/login");
  }

  let settings: SiteSettingsAdmin | null = null;
  let loadError: string | null = null;

  try {
    const { data, error } = await auth.supabase
      .from("site_settings")
      .select(SITE_SETTINGS_SELECT)
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      loadError =
        "Não foi possível carregar as configurações do site no banco de dados.";
    } else if (!data) {
      loadError =
        "O registro inicial de configurações (id = 1) ainda não existe na tabela site_settings.";
    } else {
      settings = {
        id: Number(data.id),
        couple_names: String(data.couple_names ?? ""),
        wedding_date: data.wedding_date ? String(data.wedding_date) : null,
        welcome_message: String(data.welcome_message ?? ""),
        pix_key: String(data.pix_key ?? ""),
        pix_receiver_name: String(data.pix_receiver_name ?? ""),
        pix_receiver_city: String(data.pix_receiver_city ?? ""),
        min_partial_amount: Number(data.min_partial_amount),
        updated_at: String(data.updated_at ?? ""),
      };
    }
  } catch {
    loadError =
      "Ocorreu um erro inesperado ao consultar as configurações do site.";
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Administração da Vitrine
        </p>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl leading-tight font-medium tracking-tight text-foreground sm:text-4xl">
          Configurações
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Edite os dados principais exibidos aos convidados, defina o valor
          mínimo para cotas parciais e configure a chave Pix para geração local
          do QR Code e Copia e Cola.
        </p>
      </header>

      {settings ? (
        <SettingsForm initialSettings={settings} />
      ) : (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5 shrink-0" />
              <CardTitle className="text-destructive">
                Erro ao carregar configurações
              </CardTitle>
            </div>
            <CardDescription className="text-destructive/90">
              {loadError ??
                "Não foi possível exibir o formulário de configurações."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Verifique a conexão com o Supabase e se a migração inicial de{" "}
              <code className="font-mono text-foreground">site_settings</code>{" "}
              foi executada. Recarregue a página para tentar novamente.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
