export interface PixBrCodeParams {
  pixKey: string;
  receiverName: string;
  receiverCity: string;
  amount?: number;
  txid?: string;
}

const PIX_GUI = "br.gov.bcb.pix";
const DEFAULT_TXID = "***";
const MAX_RECEIVER_NAME_LENGTH = 25;
const MAX_RECEIVER_CITY_LENGTH = 15;
const MAX_TXID_LENGTH = 25;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Formata um campo TLV (Tag-Length-Value) no padrão EMV QRCPS-MPM.
 */
export function formatEmvField(id: string, value: string): string {
  const byteLength = new TextEncoder().encode(value).length;
  if (byteLength > 99) {
    throw new Error(`Valor do campo EMV ${id} excede 99 bytes.`);
  }
  const length = String(byteLength).padStart(2, "0");
  return `${id}${length}${value}`;
}

/**
 * Normaliza textos livres (Nome do Recebedor / Cidade) para ASCII maiúsculo
 * sem acentos e sem caracteres especiais, respeitando o limite do BACEN.
 */
export function normalizeEmvText(input: string, maxLength: number): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, maxLength)
    .trim();
}

/**
 * Sanitiza a chave Pix de acordo com seu tipo:
 * - Chave aleatória (UUID): minúscula
 * - E-mail: trim + minúscula
 * - Celular internacional (+55...) ou formatado com DDD em parênteses: +55 + dígitos
 * - CPF / CNPJ: somente dígitos
 */
export function sanitizePixKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    throw new Error("A chave Pix é obrigatória.");
  }

  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  if (trimmed.includes("@")) {
    return trimmed.toLowerCase();
  }

  if (trimmed.startsWith("+")) {
    const digits = trimmed.replace(/\D/g, "");
    if (!digits) {
      throw new Error("Chave Pix de telefone inválida.");
    }
    return `+${digits}`;
  }

  // Telefone brasileiro formatado com parênteses, ex.: (11) 99999-8888
  if (/\(\d{2}\)/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }
    if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
      return `+${digits}`;
    }
  }

  // CPF (11 dígitos) ou CNPJ (14 dígitos), com ou sem máscara
  const digitsOnly = trimmed.replace(/\D/g, "");
  if (
    /^[\d.\-/ ]+$/.test(trimmed) &&
    (digitsOnly.length === 11 || digitsOnly.length === 14)
  ) {
    return digitsOnly;
  }

  // Telefone brasileiro com DDI 55 sem o símbolo '+' (12 ou 13 dígitos)
  if (
    /^[\d\- ]+$/.test(trimmed) &&
    digitsOnly.startsWith("55") &&
    (digitsOnly.length === 12 || digitsOnly.length === 13)
  ) {
    return `+${digitsOnly}`;
  }

  return trimmed;
}

/**
 * Normaliza o identificador da transação (campo 62 -> subcampo 05).
 * Para QR estático sem conciliação bancária, o padrão universal do BACEN é "***".
 */
export function sanitizeTxid(txid?: string): string {
  if (!txid || txid.trim() === "" || txid.trim() === DEFAULT_TXID) {
    return DEFAULT_TXID;
  }

  const cleaned = txid
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, MAX_TXID_LENGTH);

  return cleaned.length > 0 ? cleaned : DEFAULT_TXID;
}

/**
 * Calcula o checksum CRC-16/CCITT-FALSE (polinômio 0x1021, seed 0xFFFF)
 * exigido no campo 63 do padrão EMV / BR Code BACEN.
 */
export function calculateCrc16Ccitt(payload: string): string {
  const bytes = new TextEncoder().encode(payload);
  let crc = 0xffff;

  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera o payload completo EMV / BR Code Pix (Copia e Cola e entrada para QR Code).
 */
export function generatePixBrCode(params: PixBrCodeParams): string {
  const pixKey = sanitizePixKey(params.pixKey);
  const receiverName = normalizeEmvText(
    params.receiverName,
    MAX_RECEIVER_NAME_LENGTH
  );
  const receiverCity = normalizeEmvText(
    params.receiverCity,
    MAX_RECEIVER_CITY_LENGTH
  );

  if (!receiverName) {
    throw new Error("O nome do recebedor Pix é obrigatório.");
  }

  if (!receiverCity) {
    throw new Error("A cidade do recebedor Pix é obrigatória.");
  }

  const merchantAccountInfo =
    formatEmvField("00", PIX_GUI) + formatEmvField("01", pixKey);

  const fields: string[] = [
    formatEmvField("00", "01"), // Payload Format Indicator
    formatEmvField("26", merchantAccountInfo), // Merchant Account Information
    formatEmvField("52", "0000"), // Merchant Category Code
    formatEmvField("53", "986"), // Transaction Currency (BRL)
  ];

  if (params.amount !== undefined) {
    if (!Number.isFinite(params.amount) || params.amount <= 0) {
      throw new Error("O valor do Pix deve ser um número positivo.");
    }
    const formattedAmount = params.amount.toFixed(2);
    fields.push(formatEmvField("54", formattedAmount));
  }

  const txid = sanitizeTxid(params.txid);
  const additionalData = formatEmvField("05", txid);

  fields.push(
    formatEmvField("58", "BR"), // Country Code
    formatEmvField("59", receiverName), // Merchant Name
    formatEmvField("60", receiverCity), // Merchant City
    formatEmvField("62", additionalData) // Additional Data Field Template
  );

  const payloadWithoutCrc = `${fields.join("")}6304`;
  const crc = calculateCrc16Ccitt(payloadWithoutCrc);

  return `${payloadWithoutCrc}${crc}`;
}
