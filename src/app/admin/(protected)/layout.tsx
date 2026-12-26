import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, LogOut } from "lucide-react";
import { signOut } from "@/actions/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/admin-auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface HeaderSettingsRow {
  couple_names: string | null;
  pix_key: string | null;
  pix_receiver_name: string | null;
  pix_receiver_city: string | null;
}

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (!isSupabaseConfigured()) {
    redirect("/admin/login?error=config");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  let coupleNames = "Nosso Casamento";
  let isPixConfigured = false;

  try {
    const { data } = await supabase
      .from("site_settings")
      .select("couple_names, pix_key, pix_receiver_name, pix_receiver_city")
      .eq("id", 1)
      .maybeSingle();

    if (data) {
      const row = data as HeaderSettingsRow;
      if (row.couple_names && row.couple_names.trim().length > 0) {
        coupleNames = row.couple_names.trim();
      }
      isPixConfigured =
        Boolean(row.pix_key?.trim()) &&
        Boolean(row.pix_receiver_name?.trim()) &&
        Boolean(row.pix_receiver_city?.trim());
    }
  } catch {
    // Mantém valores padrão caso a consulta falhe momentaneamente.
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/70 backdrop-blur-xs">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 pt-5 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
                Painel Administrativo
              </p>
              <Link
                href="/admin"
                className="font-[family-name:var(--font-heading)] text-2xl leading-tight font-medium tracking-tight text-foreground transition-opacity hover:opacity-80 sm:text-3xl"
              >
                {coupleNames}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/admin/configuracoes"
                className="transition-opacity hover:opacity-85"
                title="Gerenciar configuração Pix"
              >
                {isPixConfigured ? (
                  <Badge variant="success" className="px-2.5 py-1">
                    <CheckCircle2 className="size-3.5" />
                    Pix configurado
                  </Badge>
                ) : (
                  <Badge variant="warning" className="px-2.5 py-1">
                    <AlertTriangle className="size-3.5" />
                    Pix pendente
                  </Badge>
                )}
              </Link>

              {user.email ? (
                <span className="hidden text-xs text-muted-foreground lg:inline">
                  {user.email}
                </span>
              ) : null}

              <form action={signOut}>
                <Button type="submit" variant="outline" size="sm">
                  <LogOut className="size-3.5" />
                  Sair
                </Button>
              </form>
            </div>
          </div>

          <AdminNav />
        </div>
      </header>

      {!isPixConfigured ? (
        <div className="border-b border-amber-700/20 bg-amber-700/5">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="flex items-start gap-2.5 sm:items-center">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-800 sm:mt-0" />
              <span>
                Os dados de recebimento Pix ainda estão pendentes. Conclua a
                configuração para liberar contribuições na vitrine pública.
              </span>
            </div>
            <Link
              href="/admin/configuracoes"
              className="shrink-0 text-xs font-medium tracking-wide text-amber-900 underline underline-offset-4 hover:text-foreground"
            >
              Configurar Pix agora
            </Link>
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
