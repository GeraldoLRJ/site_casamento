import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { LoginForm } from "@/components/admin/LoginForm";
import { Card, CardContent } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/supabase/admin-auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface AdminLoginPageProps {
  searchParams: Promise<{
    redirectTo?: string;
    error?: string;
  }>;
}

function sanitizeRedirect(target?: string): string {
  if (!target) return "/admin";
  if (!target.startsWith("/admin")) return "/admin";
  if (target.startsWith("//")) return "/admin";
  if (target === "/admin/login" || target.startsWith("/admin/login/")) {
    return "/admin";
  }
  return target;
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const params = await searchParams;
  const redirectTo = sanitizeRedirect(params.redirectTo);
  const configMissing = !isSupabaseConfigured();

  if (!configMissing) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        redirect(redirectTo);
      }
    } catch {
      // Renderiza o formulário caso não seja possível validar sessão no servidor.
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-3 text-center">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
            <Lock className="size-4" />
          </div>
          <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Painel dos Noivos • Acesso Restrito
          </p>
          <h1 className="font-[family-name:var(--font-heading)] text-4xl font-medium tracking-tight text-foreground">
            Área Administrativa
          </h1>
          <p className="font-[family-name:var(--font-heading)] text-lg text-muted-foreground italic">
            Gerencie presentes, contribuições e dados Pix.
          </p>
        </div>

        <Card className="bg-card/80 shadow-xs">
          <CardContent className="p-6 sm:p-8">
            <LoginForm
              redirectTo={redirectTo}
              configError={params.error === "config" || configMissing}
            />
          </CardContent>
        </Card>

        <p className="px-4 text-center text-xs leading-relaxed text-muted-foreground">
          O cadastro público está desabilitado por segurança. As contas de acesso
          são gerenciadas exclusivamente pelo painel do Supabase Auth.
        </p>
      </div>
    </main>
  );
}
