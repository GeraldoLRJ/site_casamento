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
    RAISE EXCEPTION 'Os dados de recebimento Pix ainda não foram configurados pelos noivos.';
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
