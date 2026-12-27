-- ============================================================================
-- 1. TIPO DE MÉTODO DE CONTRIBUIÇÃO (PIX vs COMPRA DIRETA NA LOJA)
-- ============================================================================
CREATE TYPE public.contribution_method AS ENUM (
  'pix',             -- Envio de valor (integral ou cota) via Pix
  'store_purchase'   -- Compra física direta pelo link da loja ("Presentiei")
);

ALTER TABLE public.contributions
  ADD COLUMN payment_method public.contribution_method NOT NULL DEFAULT 'pix';

-- ============================================================================
-- 2. ATUALIZAÇÃO DA RPC create_contribution() COM SUPORTE A store_purchase
-- ============================================================================
-- Remove a assinatura antiga de 4 argumentos para evitar ambiguidade no PostgREST
DROP FUNCTION IF EXISTS public.create_contribution(UUID, TEXT, TEXT, NUMERIC);

CREATE OR REPLACE FUNCTION public.create_contribution(
  p_gift_id UUID,
  p_guest_name TEXT,
  p_guest_message TEXT,
  p_amount NUMERIC(10,2),
  p_payment_method public.contribution_method DEFAULT 'pix'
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
  v_final_amount NUMERIC(10,2);
  v_method public.contribution_method;
  v_contribution_id UUID;
BEGIN
  v_method := COALESCE(p_payment_method, 'pix');

  IF char_length(trim(COALESCE(p_guest_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Por favor, informe seu nome para registrar o presente.';
  END IF;

  -- 1. Bloqueia a linha do presente até o término da transação (evita concorrência)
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

  -- 2. Validações específicas por método
  IF v_method = 'store_purchase' THEN
    IF v_gift.store_url IS NULL OR char_length(trim(v_gift.store_url)) = 0 THEN
      RAISE EXCEPTION 'Este presente não possui link de loja configurado para compra direta.';
    END IF;

    IF v_gift.raised_amount > 0 THEN
      RAISE EXCEPTION 'Este presente já recebeu colaborações parciais e só pode ser concluído via Pix.';
    END IF;

    v_final_amount := v_gift.target_amount;
  ELSE
    -- Verifica se os dados obrigatórios do Pix estão configurados pelos noivos
    SELECT * INTO v_settings
    FROM public.site_settings
    WHERE id = 1;

    IF NOT FOUND
       OR char_length(trim(v_settings.pix_key)) = 0
       OR char_length(trim(v_settings.pix_receiver_name)) = 0
       OR char_length(trim(v_settings.pix_receiver_city)) = 0 THEN
      RAISE EXCEPTION 'Os dados de recebimento Pix ainda não foram configurados pelos noivos.';
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
      RAISE EXCEPTION 'O valor da contribuição deve ser maior que zero.';
    END IF;

    v_final_amount := ROUND(p_amount, 2);

    -- Valida piso parcial permitindo quitar exatamente o restante quando v_remaining < min_partial_amount
    v_effective_min := LEAST(v_settings.min_partial_amount, v_remaining);

    IF v_final_amount < v_effective_min THEN
      RAISE EXCEPTION 'O valor mínimo para contribuir neste presente é R$ %.', v_effective_min;
    END IF;

    IF v_final_amount > v_remaining THEN
      RAISE EXCEPTION 'O valor informado (R$ %) excede o valor restante do presente (R$ %).', v_final_amount, v_remaining;
    END IF;
  END IF;

  -- 3. Registra contribuição com status 'active' (o trigger atualiza gifts.raised_amount na mesma transação)
  INSERT INTO public.contributions (
    gift_id,
    guest_name,
    guest_message,
    amount,
    status,
    payment_method
  )
  VALUES (
    p_gift_id,
    trim(p_guest_name),
    NULLIF(trim(COALESCE(p_guest_message, '')), ''),
    v_final_amount,
    'active',
    v_method
  )
  RETURNING id INTO v_contribution_id;

  RETURN v_contribution_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_contribution(UUID, TEXT, TEXT, NUMERIC, public.contribution_method) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_contribution(UUID, TEXT, TEXT, NUMERIC, public.contribution_method) TO anon, authenticated;

-- ============================================================================
-- 3. RESTRINGE get_pix_payload_data() APENAS A CONTRIBUIÇÕES PIX
-- ============================================================================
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
    AND c.payment_method = 'pix'
    AND c.created_at > (NOW() - INTERVAL '30 minutes');
END;
$$;

REVOKE ALL ON FUNCTION public.get_pix_payload_data(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pix_payload_data(UUID) TO anon, authenticated;
