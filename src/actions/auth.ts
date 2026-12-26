"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/admin-auth";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Informe seu e-mail.")
    .email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

export interface LoginActionState {
  error?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
}

function sanitizeAdminRedirect(target: string | null): string {
  if (!target) return "/admin";
  if (!target.startsWith("/admin")) return "/admin";
  if (target.startsWith("//")) return "/admin";
  if (target === "/admin/login" || target.startsWith("/admin/login/")) {
    return "/admin";
  }
  return target;
}

function mapAuthErrorMessage(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos.";
  }
  if (
    normalized.includes("rate limit") ||
    normalized.includes("too many requests")
  ) {
    return "Muitas tentativas de login. Aguarde alguns instantes e tente novamente.";
  }
  if (normalized.includes("email not confirmed")) {
    return "E-mail ainda não confirmado no Supabase Auth.";
  }
  return "Não foi possível entrar no momento. Verifique seus dados e tente novamente.";
}

export async function signIn(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const rawEmail = String(formData.get("email") ?? "");
  const rawPassword = String(formData.get("password") ?? "");
  const rawRedirectTo = formData.get("redirectTo");

  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
  });

  if (!parsed.success) {
    const fieldErrors: LoginActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "email" && !fieldErrors.email) {
        fieldErrors.email = issue.message;
      }
      if (field === "password" && !fieldErrors.password) {
        fieldErrors.password = issue.message;
      }
    }
    return { fieldErrors };
  }

  if (!isSupabaseConfigured()) {
    return {
      error: "Configuração do Supabase ausente no ambiente (.env.local).",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: mapAuthErrorMessage(error.message) };
  }

  const safeRedirectTo = sanitizeAdminRedirect(
    typeof rawRedirectTo === "string" ? rawRedirectTo : null
  );
  redirect(safeRedirectTo);
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Prossegue para a tela de login mesmo se o logout remoto falhar.
    }
  }
  redirect("/admin/login");
}
