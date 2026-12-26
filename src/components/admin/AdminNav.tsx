"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, HeartHandshake, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/admin",
    label: "Presentes",
    icon: Gift,
    match: (pathname: string) => pathname === "/admin",
  },
  {
    href: "/admin/contribuicoes",
    label: "Contribuições",
    icon: HeartHandshake,
    match: (pathname: string) =>
      pathname === "/admin/contribuicoes" ||
      pathname.startsWith("/admin/contribuicoes/"),
  },
  {
    href: "/admin/configuracoes",
    label: "Configurações",
    icon: Settings,
    match: (pathname: string) =>
      pathname === "/admin/configuracoes" ||
      pathname.startsWith("/admin/configuracoes/"),
  },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegação do painel administrativo"
      className="-mb-px flex items-center gap-1 overflow-x-auto sm:gap-6"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
        const isActive = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors sm:px-1",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            <Icon className="size-4" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
