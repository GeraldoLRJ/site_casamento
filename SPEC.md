# SPEC.md — Lista de Presentes de Casamento

> **Status:** Especificação Aprovada (Fase 1 — MVP Completo + Arquitetura Modular Preparada para Fase 2)  
> **Idioma da Interface:** Português (PT-BR)  
> **Abordagem Visual:** Mobile-first, Editorial Minimalista de Casamento (*Off-white/Creme, tipografia serifada clássica combinada com sans-serif limpa e protagonismo fotográfico*)

---

## 1. Visão Geral e Stack Tecnológica

Aplicação web de lista de presentes de casamento com vitrine pública elegante, controle inteligente de cotas/colaborações parciais, geração **100% local de QR Code e Copia e Cola Pix (padrão EMV/BR Code do BACEN, sem gateway)** e painel administrativo protegido para os noivos.

### Stack Definida
- **Framework:** Next.js (App Router, Server Components & Server Actions) com **TypeScript** (`strict: true`)
- **Estilização & UI:** **Tailwind CSS v4** + **shadcn/ui** (tematização 100% guiada por CSS Variables)
- **Tipografia (`next/font/google`):** `Cormorant Garamond` (títulos/destaques editoriais, normal + *italic*) + `Plus Jakarta Sans` (textos, navegação, metadados e valores monetários com `tabular-nums`)
- **Backend & Infra de Dados:** **Supabase**
  - **PostgreSQL:** Tabelas `site_settings`, `gifts`, `contributions`, Triggers e funções RPC transacionais
  - **Supabase Auth:** Proteção de `/admin` via sessão SSR (`@supabase/ssr`) com **Sign Up público desabilitado**
  - **Supabase Storage:** Bucket público `gift-images` com escrita restrita ao Admin
- **Validação & QR Code Local:** `zod` (schemas PT-BR) + motor próprio EMV/BR Code (`CRC16-CCITT`) + renderizador local de QR Code (`qrcode` / `qrcode.react`)

---

## 2. Design System Editorial & Modularidade de Tema (Preparação Fase 2)

### 2.1 Diretriz Estética
Inspirada em editoriais contemporâneos de casamento (*Ever After Events*):
- **Fundo & Superfícies:** Off-white/creme quente (`#FAF8F5`) com cards sutis em marfim (`#F4F0EA`), amplo respiro entre seções e divisórias finas (`1px solid #E6E0D6`).
- **Contraste & Acentos:** Texto principal em carvão quente (`#221F1D`), textos de apoio em pedra (`#78716C`), acento suave blush/champagne (`#EAD8D0`) para badges/estados ativos e botões primários em carvão profundo (`#262220`).
- **Tipografia Editorial:**
  - *Eyebrows* minimalistas acima dos títulos (`uppercase`, `text-[11px]`, `tracking-[0.2em]`).
  - Títulos em `Cormorant Garamond` permitindo composição com subtítulo em *itálico* (ex.: nomes dos noivos + frase poética em itálico).
  - Preços, percentuais e barras de progresso em `Plus Jakarta Sans` com `font-variant-numeric: tabular-nums`.
- **Seção Hero na Vitrine (`/`):**
  - Exibida no topo da página pública antes dos filtros e da grade de presentes.
  - Suporta nativamente dois modos controlados por `site_settings.hero_config.mode`:
    - `"banner"`: Foto destaque ampla com composição tipográfica dos nomes dos noivos, data e mensagem.
    - `"carousel"`: Galeria/carrossel editorial responsivo (tríptico/deslizável com transição suave) exibindo o array `hero_config.images`.

### 2.2 Compatibilidade CSS Variables com Tailwind CSS v4 + `shadcn/ui`

> **Escopo Fase 1 vs. Fase 2:** A interface visual de edição de tema/cores/fontes no `/admin` **não** será construída nesta Fase 1. Contudo, toda a aplicação consumirá exclusivamente CSS Variables ligadas ao Tailwind CSS v4 e alimentadas por `site_settings.theme_config`.

No **Tailwind CSS v4 + `shadcn/ui` (`@latest`)**, as variáveis em `:root` devem armazenar **valores de cor CSS completos** (HEX ou `oklch(...)` — e **não** canais HSL crus sem wrapper como no Tailwind v3), pois o bloco `@theme inline` mapeia `--color-*` diretamente para `var(--*)` e utiliza `color-mix()` nativo para modificadores de opacidade (`bg-primary/90`, `border-border/60`, etc.).

#### Estrutura em `src/app/globals.css` (Tailwind CSS v4)

```css
@import "tailwindcss";

:root {
  /* Fallback estático imediato (sobrescrito dinamicamente no <html style={...}> via site_settings.theme_config) */
  --background: #FAF8F5;
  --foreground: #221F1D;
  --card: #F4F0EA;
  --card-foreground: #221F1D;
  --popover: #FAF8F5;
  --popover-foreground: #221F1D;
  --primary: #262220;
  --primary-foreground: #FAF8F5;
  --secondary: #EFEAE2;
  --secondary-foreground: #221F1D;
  --muted: #EFEAE2;
  --muted-foreground: #78716C;
  --accent: #EAD8D0;
  --accent-foreground: #262220;
  --destructive: #9E3B33;
  --destructive-foreground: #FAF8F5;
  --border: #E6E0D6;
  --input: #E6E0D6;
  --ring: #262220;
  --radius: 0.25rem;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --radius-sm: calc(var(--radius) - 2px);
  --radius-md: var(--radius);
  --radius-lg: calc(var(--radius) + 2px);

  --font-heading: var(--font-heading-active), Georgia, serif;
  --font-sans: var(--font-body-active), system-ui, sans-serif;
}
```

> **Fontes Dinâmicas:** O `RootLayout` carrega pares pré-homologados via `next/font/google` (padrão `Cormorant Garamond` + `Plus Jakarta Sans`) e define `--font-heading-active` e `--font-body-active` conforme `theme_config.fonts`, permitindo trocar pares de fontes na Fase 2 sem perda de performance ou CLS.

---

## 3. Arquitetura do Sistema e Estrutura de Pastas

```mermaid
flowchart TD
    subgraph Public["Vitrine Pública (/)"]
        H1["StorefrontHero (mode: banner | carousel via hero_config)"]
        V1["Filtros Sublinhados + Grade Editorial de Presentes"]
        V2["Sheet/Dialog: Presentear ou Colaborar"]
        V3["Dialog: Agradecimento + QR Code Pix & Copia e Cola"]
    end

    subgraph NextApp["Next.js App Router (SSR & Server Actions)"]
        LY["RootLayout: CSS Variables de theme_config"]
        SA1["Server Action: submitContribution()"]
        PIX["Motor Local EMV / BR Code (CRC16-CCITT)"]
        SA2["Server Actions Admin: Presentes, Settings Pix, Contribuições"]
        MW["Middleware Supabase SSR (/admin)"]
    end

    subgraph Admin["Painel Administrativo (/admin)"]
        A1["Login (/admin/login)"]
        A2["CRUD Presentes (Exclusão ou Arquivamento seguro)"]
        A3["Contribuições Recebidas (Cancelar / Excluir)"]
        A4["Configurações Globais (Chave Pix, Recebedor, Cidade, Casal)"]
    end

    subgraph Supabase["Supabase (PostgreSQL, Auth, Storage)"]
        DB[("site_settings, gifts, contributions")]
        RPC1["RPC: get_public_site_settings()"]
        RPC2["RPC: create_contribution() (FOR UPDATE lock)"]
        RPC3["RPC: get_pix_payload_data()"]
        TRG["Trigger: trg_sync_gift_raised_amount"]
        AUTH["Supabase Auth (Sign Up Público OFF)"]
        STG["Storage Bucket: gift-images"]
    end

    LY & H1 --> RPC1
    RPC1 --> DB
    V1 -->|SELECT is_published = TRUE| DB
    V2 --> SA1
    SA1 --> RPC2
    RPC2 --> DB
    DB --> TRG
    SA1 --> RPC3
    RPC3 --> PIX
    PIX --> V3

    Admin --> MW
    MW --> AUTH
    A2 & A3 & A4 --> SA2
    SA2 --> DB
    A2 --> STG
```

### Estrutura de Diretórios Planejada

```text
site_casamento/
├── SPEC.md
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx                      # Fontes + injeção SSR das CSS Variables de theme_config
│   │   ├── page.tsx                        # Vitrine pública (/): Hero + Filtros + Grade
│   │   └── admin/
│   │       ├── login/page.tsx              # Login com e-mail e senha (Supabase Auth)
│   │       └── (protected)/
│   │           ├── layout.tsx              # Navegação interna do Admin + guard SSR
│   │           ├── page.tsx                # Listagem + CRUD de presentes (com suporte a arquivar)
│   │           ├── contribuicoes/page.tsx  # Histórico de contribuições + cancelar/excluir
│   │           └── configuracoes/page.tsx  # Dados Pix (chave, nome, cidade) e cabeçalho do casal
│   ├── actions/
│   │   ├── auth.ts                         # signIn, signOut
│   │   ├── contributions.ts                # submitContribution, cancelContribution, deleteContribution
│   │   ├── gifts.ts                        # createGift, updateGift, archiveGift, deleteGift
│   │   └── settings.ts                     # updateSiteSettings
│   ├── components/
│   │   ├── storefront/
│   │   │   ├── StorefrontHero.tsx          # Renderiza banner ou carrossel editorial
│   │   │   ├── GiftFilterTabs.tsx          # Abas minimalistas (Todos, Disponíveis, Concluídos)
│   │   │   ├── GiftCard.tsx                # Card fotográfico + barra de progresso + 3 estados
│   │   │   ├── ContributionModal.tsx       # Formulário responsivo (nome, mensagem, valor)
│   │   │   └── PixThankYouModal.tsx        # QR Code EMV + Copia e Cola + feedback de cópia
│   │   ├── admin/
│   │   │   ├── GiftFormDialog.tsx          # Upload Storage ou URL externa + campos do presente
│   │   │   ├── DeleteOrArchiveDialog.tsx   # Orienta arquivar quando presente já tem contribuições
│   │   │   ├── ContributionsTable.tsx      # Tabela com mensagem, data, status e estorno de saldo
│   │   │   └── SettingsForm.tsx            # Configuração Pix + preview/teste de BR Code
│   │   └── ui/                             # Componentes shadcn/ui
│   └── lib/
│       ├── pix/
│       │   ├── brcode.ts                   # Geração pura EMV/BR Code + CRC16-CCITT
│       │   └── brcode.test.ts              # Testes unitários Vitest (vetores BACEN)
│       ├── theme/
│       │   └── theme-css.ts                # Tipagem ThemeConfig/HeroConfig + conversão p/ CSS Vars
│       ├── supabase/
│       │   ├── client.ts
│       │   ├── server.ts
│       │   └── middleware.ts
│       ├── validations/
│       │   ├── gift.ts
│       │   ├── contribution.ts
│       │   └── settings.ts
│       └── formatters.ts                   # Moeda BRL (Intl.NumberFormat pt-BR) e datas
```

---

## 4. Modelagem do Banco de Dados (SQL para Supabase)

### Premissas de Integridade
1. **Precisão Monetária:** Todos os valores financeiros utilizam `NUMERIC(10,2)` (nunca ponto flutuante), garantindo exatidão de centavos nos cálculos de saldo restante e no campo `54` do Pix.
2. **Saldo Sincronizado por Trigger:** `gifts.raised_amount` é recalculado automaticamente no banco em qualquer `INSERT`, `UPDATE` ou `DELETE` na tabela `contributions` considerando apenas registros com `status IN ('active', 'confirmed')`.
3. **Concorrência Segura:** `create_contribution()` executa `SELECT ... FOR UPDATE` na linha do presente, impedindo *race conditions* entre dois convidados simultâneos e validando `p_amount >= LEAST(min_partial_amount, v_remaining)` e `p_amount <= v_remaining`.
4. **Preservação de Histórico (`ON DELETE RESTRICT`):** Presentes que já possuem contribuições vinculadas não podem sofrer `DELETE` físico acidental; o fluxo administrativo orienta arquivá-los (`is_published = FALSE`).

### Script DDL Completo (`supabase/migrations/0001_initial_schema.sql`)

```sql
-- ============================================================================
-- 1. EXTENSÕES E TIPOS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE public.contribution_status AS ENUM (
  'active',      -- Padrão imediato: já abate do saldo restante na vitrine
  'confirmed',   -- Preparado para fluxo futuro de conciliação/confirmação
  'cancelled'    -- Cancelado pelos noivos: restaura saldo disponível do presente
);

-- ============================================================================
-- 2. TABELA DE CONFIGURAÇÃO GLOBAL E MODULARIDADE VISUAL (SINGLETON id = 1)
-- ============================================================================
CREATE TABLE public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  couple_names TEXT NOT NULL DEFAULT 'Helena & Gabriel',
  wedding_date DATE,
  welcome_message TEXT NOT NULL DEFAULT 'Sua presença é o nosso maior presente. Caso deseje nos presentear, preparamos esta lista com muito carinho para o início da nossa nova história.',

  -- Dados obrigatórios para geração local do EMV / BR Code Pix
  pix_key TEXT NOT NULL DEFAULT '',
  pix_receiver_name TEXT NOT NULL DEFAULT '',
  pix_receiver_city TEXT NOT NULL DEFAULT '',

  -- Piso para colaborações parciais (respeitando LEAST(min_partial_amount, restante))
  min_partial_amount NUMERIC(10,2) NOT NULL DEFAULT 20.00 CHECK (min_partial_amount >= 1.00),

  -- Preparação Fase 2: Paleta (formato CSS válido p/ Tailwind v4 + shadcn/ui) e Par de Fontes
  theme_config JSONB NOT NULL DEFAULT '{
    "preset": "editorial-cream",
    "fonts": {
      "heading": "Cormorant Garamond",
      "body": "Plus Jakarta Sans"
    },
    "colors": {
      "background": "#FAF8F5",
      "foreground": "#221F1D",
      "card": "#F4F0EA",
      "cardForeground": "#221F1D",
      "popover": "#FAF8F5",
      "popoverForeground": "#221F1D",
      "primary": "#262220",
      "primaryForeground": "#FAF8F5",
      "secondary": "#EFEAE2",
      "secondaryForeground": "#221F1D",
      "muted": "#EFEAE2",
      "mutedForeground": "#78716C",
      "accent": "#EAD8D0",
      "accentForeground": "#262220",
      "destructive": "#9E3B33",
      "destructiveForeground": "#FAF8F5",
      "border": "#E6E0D6",
      "input": "#E6E0D6",
      "ring": "#262220"
    },
    "radius": "0.25rem"
  }'::jsonb CHECK (jsonb_typeof(theme_config) = 'object'),

  -- Preparação Fase 2: Configuração da seção Hero da vitrine (banner ou carrossel)
  hero_config JSONB NOT NULL DEFAULT '{
    "mode": "carousel",
    "eyebrow": "LISTA DE PRESENTES • NOSSO CASAMENTO",
    "italicSubtitle": "Memórias para toda a vida.",
    "autoplayMs": 5500,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1400&q=85",
        "alt": "Foto editorial do casal",
        "caption": "O início da nossa história"
      },
      {
        "url": "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1400&q=85",
        "alt": "Celebração ao ar livre",
        "caption": "Celebrando juntos"
      },
      {
        "url": "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1400&q=85",
        "alt": "Recepção e mesa posta",
        "caption": "Nosso novo lar"
      }
    ]
  }'::jsonb CHECK (jsonb_typeof(hero_config) = 'object'),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.site_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. TABELA DE PRESENTES
-- ============================================================================
CREATE TABLE public.gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  store_url TEXT,
  image_url TEXT,
  target_amount NUMERIC(10,2) NOT NULL CHECK (target_amount > 0),
  raised_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (raised_amount >= 0),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_gifts_published_sort
  ON public.gifts (is_published, sort_order ASC, created_at DESC);

-- ============================================================================
-- 4. TABELA DE CONTRIBUIÇÕES
-- ============================================================================
CREATE TABLE public.contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gift_id UUID NOT NULL REFERENCES public.gifts(id) ON DELETE RESTRICT,
  guest_name TEXT NOT NULL CHECK (char_length(trim(guest_name)) >= 2),
  guest_message TEXT,
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  status public.contribution_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ
);

CREATE INDEX idx_contributions_gift_status
  ON public.contributions (gift_id, status);

CREATE INDEX idx_contributions_created_at
  ON public.contributions (created_at DESC);

-- ============================================================================
-- 5. TRIGGER DE SINCRONIZAÇÃO AUTOMÁTICA DO SALDO ARRECADADO
-- ============================================================================
CREATE OR REPLACE FUNCTION public.recalculate_gift_raised_amount()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gift_id UUID;
BEGIN
  v_gift_id := COALESCE(NEW.gift_id, OLD.gift_id);

  UPDATE public.gifts
  SET
    raised_amount = COALESCE((
      SELECT SUM(c.amount)
      FROM public.contributions c
      WHERE c.gift_id = v_gift_id
        AND c.status IN ('active', 'confirmed')
    ), 0.00),
    updated_at = NOW()
  WHERE id = v_gift_id;

  IF TG_OP = 'UPDATE' AND OLD.gift_id IS DISTINCT FROM NEW.gift_id THEN
    UPDATE public.gifts
    SET
      raised_amount = COALESCE((
        SELECT SUM(c.amount)
        FROM public.contributions c
        WHERE c.gift_id = OLD.gift_id
          AND c.status IN ('active', 'confirmed')
      ), 0.00),
      updated_at = NOW()
    WHERE id = OLD.gift_id;
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_gift_raised_amount
AFTER INSERT OR UPDATE OR DELETE ON public.contributions
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_gift_raised_amount();

-- ============================================================================
-- 6. RPC ATÔMICA DE CRIAÇÃO DE CONTRIBUIÇÃO PÚBLICA
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_contribution(
  p_gift_id UUID,
  p_guest_name TEXT,
  p_guest_message TEXT,
  p_amount NUMERIC(10,2)
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gift public.gifts%ROWTYPE;
  v_settings public.site_settings%ROWTYPE;
  v_remaining NUMERIC(10,2);
  v_effective_min NUMERIC(10,2);
  v_rounded_amount NUMERIC(10,2);
  v_contribution_id UUID;
BEGIN
  -- 1. Verifica se os dados obrigatórios do Pix estão configurados pelos noivos
  SELECT * INTO v_settings
  FROM public.site_settings
  WHERE id = 1;

  IF NOT FOUND
     OR char_length(trim(v_settings.pix_key)) = 0
     OR char_length(trim(v_settings.pix_receiver_name)) = 0
     OR char_length(trim(v_settings.pix_receiver_city)) = 0 THEN
    RAISE EXCEPTION ' os dados de recebimento Pix ainda não foram configurados pelos noivos.';
  END IF;

  -- 2. Bloqueia a linha do presente até o término da transação (evita concorrência)
  SELECT * INTO v_gift
  FROM public.gifts
  WHERE id = p_gift_id AND is_published = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Presente não encontrado ou indisponível.';
  END IF;

  v_remaining := v_gift.target_amount - v_gift.raised_amount;

  IF v_remaining <= 0 THEN
    RAISE EXCEPTION 'Este presente já foi 100%% concluído.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'O valor da contribuição deve ser maior que zero.';
  END IF;

  v_rounded_amount := ROUND(p_amount, 2);

  -- 3. Valida piso parcial permitindo quitar exatamente o restante quando v_remaining < min_partial_amount
  v_effective_min := LEAST(v_settings.min_partial_amount, v_remaining);

  IF v_rounded_amount < v_effective_min THEN
    RAISE EXCEPTION 'O valor mínimo para contribuir neste presente é R$ %.', v_effective_min;
  END IF;

  IF v_rounded_amount > v_remaining THEN
    RAISE EXCEPTION 'O valor informado (R$ %) excede o valor restante do presente (R$ %).', v_rounded_amount, v_remaining;
  END IF;

  IF char_length(trim(COALESCE(p_guest_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Por favor, informe seu nome para registrar o presente.';
  END IF;

  -- 4. Registra contribuição com status 'active' (o trigger atualiza gifts.raised_amount na mesma transação)
  INSERT INTO public.contributions (gift_id, guest_name, guest_message, amount, status)
  VALUES (
    p_gift_id,
    trim(p_guest_name),
    NULLIF(trim(COALESCE(p_guest_message, '')), ''),
    v_rounded_amount,
    'active'
  )
  RETURNING id INTO v_contribution_id;

  RETURN v_contribution_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_contribution(UUID, TEXT, TEXT, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_contribution(UUID, TEXT, TEXT, NUMERIC) TO anon, authenticated;
```

---

## 5. Segurança, Autenticação e Políticas de RLS

### 5.1 Requisito Crítico de Autenticação (Sign Up Público Desabilitado)

> **OBRIGATÓRIO NO SUPABASE AUTH:**  
> Como o modelo administrativo é dedicado exclusivamente aos noivos e as políticas de RLS concedem permissões administrativas ao papel `authenticated`, **o cadastro público de novos usuários (`Allow new users to sign up` / `enable_signup`) DEVE permanecer DESABILITADO** no painel do Supabase (*Authentication → Sign In / Providers → User Signups → Disable*).  
> As contas dos noivos devem ser criadas unicamente de forma manual no Dashboard do Supabase (*Authentication → Users → Add user / Invite user*). Não haverá rota ou formulário de cadastro público na aplicação.

### 5.2 Políticas de Row Level Security (RLS), RPCs Seguras e Storage

- **Convidados (`anon`):**
  - `SELECT` apenas em `public.gifts` onde `is_published = TRUE`.
  - **Nenhum** acesso direto (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) à tabela `public.contributions` (protege nomes e mensagens privadas dos convidados) nem à tabela `public.site_settings` (protege `pix_key` contra scraping em massa).
  - Leitura de configurações visuais/públicas exclusivamente via RPC `get_public_site_settings()`.
  - Criação de contribuição exclusivamente via RPC `create_contribution()`.
  - Leitura dos parâmetros Pix para geração local do BR Code exclusivamente via RPC `get_pix_payload_data(p_contribution_id)` vinculada a uma contribuição ativa recém-criada.
- **Noivos / Admin (`authenticated`):**
  - Acesso completo (`ALL`) em `site_settings`, `gifts`, `contributions` e objetos do bucket `gift-images`.

```sql
-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributions ENABLE ROW LEVEL SECURITY;

-- Políticas: gifts
CREATE POLICY "Public can view published gifts"
  ON public.gifts FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

CREATE POLICY "Admin full access to gifts"
  ON public.gifts FOR ALL
  TO authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

-- Políticas: contributions (mensagens e histórico restritos ao Admin)
CREATE POLICY "Admin full access to contributions"
  ON public.contributions FOR ALL
  TO authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

-- Políticas: site_settings (acesso direto restrito ao Admin)
CREATE POLICY "Admin full access to site_settings"
  ON public.site_settings FOR ALL
  TO authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

-- ============================================================================
-- 8. RPCs PÚBLICAS DE LEITURA CONTROLADA
-- ============================================================================

-- Retorna dados públicos da vitrine + theme_config + hero_config sem expor dados bancários/Pix.
-- is_pix_configured só é TRUE quando pix_key, pix_receiver_name e pix_receiver_city estão preenchidos.
CREATE OR REPLACE FUNCTION public.get_public_site_settings()
RETURNS TABLE (
  couple_names TEXT,
  wedding_date DATE,
  welcome_message TEXT,
  min_partial_amount NUMERIC(10,2),
  theme_config JSONB,
  hero_config JSONB,
  is_pix_configured BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    couple_names,
    wedding_date,
    welcome_message,
    min_partial_amount,
    theme_config,
    hero_config,
    (
      char_length(trim(pix_key)) > 0
      AND char_length(trim(pix_receiver_name)) > 0
      AND char_length(trim(pix_receiver_city)) > 0
    ) AS is_pix_configured
  FROM public.site_settings
  WHERE id = 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_site_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_site_settings() TO anon, authenticated;

-- Retorna parâmetros necessários para montar o BR Code de uma contribuição ativa recém-registrada
CREATE OR REPLACE FUNCTION public.get_pix_payload_data(p_contribution_id UUID)
RETURNS TABLE (
  pix_key TEXT,
  pix_receiver_name TEXT,
  pix_receiver_city TEXT,
  amount NUMERIC(10,2),
  gift_title TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.pix_key,
    s.pix_receiver_name,
    s.pix_receiver_city,
    c.amount,
    g.title
  FROM public.contributions c
  JOIN public.gifts g ON g.id = c.gift_id
  CROSS JOIN public.site_settings s
  WHERE c.id = p_contribution_id
    AND s.id = 1
    AND c.status = 'active'
    AND c.created_at > (NOW() - INTERVAL '30 minutes');
END;
$$;

REVOKE ALL ON FUNCTION public.get_pix_payload_data(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pix_payload_data(UUID) TO anon, authenticated;

-- ============================================================================
-- 9. SUPABASE STORAGE (BUCKET gift-images)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gift-images',
  'gift-images',
  TRUE,
  5242880, -- Limite de 5 MB por imagem
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for gift images"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'gift-images');

CREATE POLICY "Admin insert gift images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'gift-images');

CREATE POLICY "Admin update gift images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'gift-images');

CREATE POLICY "Admin delete gift images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'gift-images');
```

---

## 6. Regras de Negócio Detalhadas

### 6.1 Painel Administrativo (`/admin`)
1. **CRUD de Presentes:**
   - Campos: `title` (nome), `description`, `store_url` (link de referência opcional), imagem via **upload direto para o bucket `gift-images`** ou **URL externa**, `target_amount` (valor aproximado em `R$`), `sort_order` e `is_published` (ativo/arquivado).
   - **Regra de Exclusão vs. Arquivamento (`ON DELETE RESTRICT`):**
     - Na listagem do Admin, verificamos a contagem de contribuições associadas a cada presente (ativas ou canceladas).
     - Se o presente **não possuir nenhuma contribuição**, a exclusão física (`DELETE`) é permitida normalmente (removendo também o objeto correspondente do Storage caso seja próprio).
     - Se o presente **já possuir qualquer contribuição registrada**, a exclusão física é **bloqueada** tanto na UI quanto na Server Action (`deleteGift` captura/previne violação `23503`), apresentando um diálogo claro orientando o administrador e oferecendo o botão direto **"Arquivar presente"** (`is_published = FALSE`), que o oculta da vitrine pública preservando intactos o histórico financeiro e as mensagens dos convidados.
2. **Configuração Global (`site_settings`):**
   - Edição simples de `pix_key`, `pix_receiver_name`, `pix_receiver_city`, `min_partial_amount`, `couple_names`, `wedding_date` e `welcome_message`.
   - Indicador visual de status do Pix (`Configurado` vs. `Pendente`) e botão de preview para testar o QR Code gerado no próprio celular dos noivos.
   - Preservação transparente de `theme_config` e `hero_config` no banco para a futura UI de personalização da Fase 2.
3. **Gestão de Contribuições Recebidas:**
   - Tabela ordenada das mais recentes para as mais antigas contendo: Nome do convidado, Presente relacionado, Mensagem deixada, Valor (`R$`), Data/hora e Status (`Ativa` / `Cancelada`).
   - Ações de **Cancelar contribuição** (`status = 'cancelled'`, `cancelled_at = NOW()`, mantendo registro auditável) ou **Excluir contribuição** (`DELETE`), ambas acionando automaticamente o trigger `trg_sync_gift_raised_amount` para restaurar na hora o saldo disponível do presente na vitrine.

### 6.2 Vitrine Pública (`/`) e Máquina de Estados dos Presentes
Seja `T = target_amount`, `R = raised_amount` e `S = T - R` (valor restante):

| Estado do Item | Condição | Exibição de Progresso | Botão Primário | Botão Secundário |
| :--- | :--- | :--- | :--- | :--- |
| **1. Sem colaborações** | `R == 0` | `0%` (`R$ T`) | **Presentear** *(valor integral fixo `T`)* | **Colaborar** *(valor livre de `LEAST(min, T)` até `T`)* |
| **2. Com colaboração parcial** | `0 < R < T` | Barra `(R/T)*100%` + `R$ R arrecadados • Restam R$ S` | **Completar presente (R$ S restante)** *(valor fixo `S`)* | **Colaborar** *(valor livre de `LEAST(min, S)` até `S`; oculto quando `S <= min_partial_amount`, pois o único valor válido já é completar `S`)* |
| **3. Concluído (100%)** | `R >= T` (`S <= 0`) | Barra `100%` + selo editorial *Presente Concluído* | Desabilitado (*Presenteado*) | Desabilitado / Oculto |

> **Proteção quando Pix ainda não configurado:** Caso `is_pix_configured` retorne `false` em `get_public_site_settings()`, os botões de contribuição exibem aviso amigável informando que a lista está sendo finalizada pelos noivos.

### 6.3 Fluxo de Contribuição e Motor Local EMV / BR Code Pix (`src/lib/pix/brcode.ts`)
1. O convidado clica em **Presentear**, **Completar presente** ou **Colaborar**.
2. Abre-se modal/drawer elegante (Sheet no mobile, Dialog no desktop) solicitando:
   - **Seu nome** (obrigatório, mín. 2 caracteres)
   - **Mensagem aos noivos** (opcional)
   - **Valor da contribuição** (travado em `T` ou `S` nos modos integrais/completar; editável com máscara BRL e sugestões rápidas de cota no modo *Colaborar*, limitado entre `LEAST(min_partial_amount, S)` e `S`).
3. Ao confirmar, `submitContribution()` chama `supabase.rpc('create_contribution', ...)`, revalida `'/'` e obtém os dados via `get_pix_payload_data(contributionId)`.
4. O módulo local `generatePixBrCode()` monta o payload **EMV® QRCPS-MPM / BR Code BACEN** sem nenhum gateway externo:
   - `00` (Payload Format Indicator): `"01"`
   - `26` (Merchant Account Information):
     - `00` (GUI): `"br.gov.bcb.pix"`
     - `01` (Chave Pix sanitizada conforme tipo: CPF/CNPJ apenas números, celular com `+55`, e-mail trim/lowercase ou chave aleatória UUID)
   - `52` (Merchant Category Code): `"0000"`
   - `53` (Transaction Currency): `"986"`
   - `54` (Transaction Amount): valor formatado com ponto decimal e 2 casas (ex.: `"250.00"`)
   - `58` (Country Code): `"BR"`
   - `59` (Merchant Name): normalizado em ASCII sem acentos (`NFD`), maiúsculo, caracteres especiais removidos, máx. **25 caracteres**
   - `60` (Merchant City): normalizado em ASCII sem acentos (`NFD`), maiúsculo, máx. **15 caracteres**
   - `62` (Additional Data Field Template): subcampo `05` (Reference Label / TXID) = `"***"` (padrão universal do BACEN para QR estático com valor preenchido)
   - `63` (CRC16): prefixo `"6304"` + checksum hexadecimal de 4 dígitos maiúsculos calculado com polinômio **CRC-16/CCITT-FALSE (`0x1021`, seed `0xFFFF`)**.
5. A interface transiciona imediatamente para o **Modal de Agradecimento**, exibindo:
   - Mensagem personalizada de agradecimento em tipografia editorial,
   - Valor exato formatado em destaque,
   - **QR Code Pix** renderizado localmente em alta nitidez,
   - Campo com código **Pix Copia e Cola** e botão de cópia com confirmação visual imediata.

---

## 7. Plano de Implementação em 3 Etapas

### Etapa 1 — Fundação Editorial, Theming Modular, Banco Supabase & Motor Pix
- [ ] Inicializar projeto Next.js (App Router + TypeScript) na raiz do repositório, configurar **Tailwind CSS v4 + `shadcn/ui`** com `@theme inline` e CSS Variables compatíveis com valores CSS completos (`HEX`/`oklch`).
- [ ] Configurar `Cormorant Garamond` e `Plus Jakarta Sans` via `next/font/google` e criar utilitário `src/lib/theme/theme-css.ts` para converter `site_settings.theme_config` em variáveis CSS no `RootLayout`.
- [ ] Configurar integração `@supabase/ssr` (`client.ts`, `server.ts`, `middleware.ts`) e variáveis `.env.local` / `.env.example`.
- [ ] Salvar e aplicar `supabase/migrations/0001_initial_schema.sql` no projeto Supabase (tabelas `site_settings`, `gifts`, `contributions`, trigger, RPCs, políticas de RLS e bucket `gift-images`), validar ausência de alertas no Security Advisor e confirmar **Sign Up público desabilitado** no Supabase Auth.
- [ ] Implementar `src/lib/pix/brcode.ts` e validar com suite de testes unitários (`vitest`) cobrindo cálculo CRC16-CCITT, acentuação/truncamento de recebedor/cidade e valores decimais.

### Etapa 2 — Autenticação e Painel Administrativo dos Noivos (`/admin`)
- [ ] Implementar tela `/admin/login`, Server Actions de login/logout e proteção SSR em `/admin/*` via Middleware.
- [ ] Construir página `/admin/configuracoes` para edição de Chave Pix, Nome do Recebedor, Cidade, valor mínimo parcial e textos do casal, com validador e preview instantâneo de QR Code Pix de teste.
- [ ] Construir CRUD completo de Presentes em `/admin` com upload de foto para o bucket `gift-images` (ou URL externa), link da loja, ordenação, status publicado/arquivado e **bloqueio inteligente de exclusão física quando houver contribuições (`ON DELETE RESTRICT`), oferecendo arquivamento em 1 clique (`is_published = FALSE`)**.
- [ ] Construir página `/admin/contribuicoes` listando todas as contribuições com nome do convidado, presente, mensagem, valor, data e ações de **Cancelar** ou **Excluir** com restauração automática do saldo do presente.

### Etapa 3 — Vitrine Pública Editorial (`/`), Hero e Jornada Pix do Convidado
- [ ] Construir `StorefrontHero` consumindo `site_settings.hero_config` (suportando modos `banner` e `carousel` com estética editorial minimalista, *eyebrow*, título serifado com detalhe em itálico e mensagem do casal).
- [ ] Construir abas de filtro sublinhadas (*Todos*, *Disponíveis*, *Concluídos*) e grade responsiva mobile-first de `GiftCard` com destaque fotográfico, link opcional de referência da loja e barra de progresso elegante.
- [ ] Implementar a máquina de estados dos botões nos cards (*Presentear* + *Colaborar* → *Completar presente (R$ X restante)* + *Colaborar* → *Presente Concluído*).
- [ ] Implementar `ContributionModal` (Sheet no mobile / Dialog no desktop) com validação `LEAST(min_partial_amount, restante)`..`restante` e `PixThankYouModal` exibindo QR Code Pix e Copia e Cola gerados localmente após `submitContribution`, atualizando o progresso da vitrine em tempo real.
- [ ] Revisão final de responsividade mobile/desktop, acessibilidade, estados de carregamento/erro em PT-BR e build de produção (`npm run build`).
