import { describe, expect, it } from "vitest";
import {
  calculateCrc16Ccitt,
  formatEmvField,
  generatePixBrCode,
  normalizeEmvText,
  sanitizePixKey,
} from "./brcode";

describe("Motor Pix EMV / BR Code", () => {
  describe("calculateCrc16Ccitt", () => {
    it("calcula corretamente o vetor padrão CRC-16/CCITT-FALSE (123456789 -> 29B1)", () => {
      expect(calculateCrc16Ccitt("123456789")).toBe("29B1");
    });

    it("retorna sempre 4 dígitos hexadecimais maiúsculos com zero à esquerda quando necessário", () => {
      const crc = calculateCrc16Ccitt("000201");
      expect(crc).toMatch(/^[0-9A-F]{4}$/);
    });

    it("valida o CRC16 de um BR Code estático conhecido do padrão BACEN", () => {
      const payload = generatePixBrCode({
        pixKey: "helena.gabriel@exemplo.com",
        receiverName: "Helena e Gabriel",
        receiverCity: "Sao Paulo",
        amount: 250,
      });

      const bodyWithTag = payload.slice(0, -4);
      const embeddedCrc = payload.slice(-4);

      expect(bodyWithTag.endsWith("6304")).toBe(true);
      expect(embeddedCrc).toBe(calculateCrc16Ccitt(bodyWithTag));
    });
  });

  describe("normalizeEmvText (remoção de acentos e limite de caracteres)", () => {
    it("remove acentos, cedilha e caracteres especiais, convertendo para maiúsculas", () => {
      expect(normalizeEmvText("João & Márcia — São José!", 25)).toBe(
        "JOAO MARCIA SAO JOSE"
      );
      expect(normalizeEmvText("Ribeirão Preto / SP", 15)).toBe(
        "RIBEIRAO PRETO"
      );
    });

    it("respeita estritamente os limites de 25 caracteres para recebedor e 15 para cidade", () => {
      const longName = "Helena Aparecida Conceição de Albuquerque e Gabriel";
      const longCity = "São José dos Campos Paulista";

      const normalizedName = normalizeEmvText(longName, 25);
      const normalizedCity = normalizeEmvText(longCity, 15);

      expect(normalizedName.length).toBeLessThanOrEqual(25);
      expect(normalizedCity.length).toBeLessThanOrEqual(15);
      expect(normalizedName).toBe("HELENA APARECIDA CONCEICA");
      expect(normalizedCity).toBe("SAO JOSE DOS CA");

      const brCode = generatePixBrCode({
        pixKey: "123.456.789-01",
        receiverName: longName,
        receiverCity: longCity,
        amount: 100,
      });

      expect(brCode).toContain(formatEmvField("59", normalizedName));
      expect(brCode).toContain(formatEmvField("60", normalizedCity));
    });
  });

  describe("sanitizePixKey", () => {
    it("sanitiza CPF e CNPJ removendo pontuação", () => {
      expect(sanitizePixKey("123.456.789-01")).toBe("12345678901");
      expect(sanitizePixKey("12.345.678/0001-90")).toBe("12345678000190");
    });

    it("sanitiza telefone preservando ou adicionando +55", () => {
      expect(sanitizePixKey("+55 (11) 99999-8888")).toBe("+5511999998888");
      expect(sanitizePixKey("(21) 98888-7777")).toBe("+5521988887777");
      expect(sanitizePixKey("5511999998888")).toBe("+5511999998888");
    });

    it("sanitiza e-mail e chave aleatória UUID em minúsculas", () => {
      expect(sanitizePixKey("  Casal@Dominio.COM.BR  ")).toBe(
        "casal@dominio.com.br"
      );
      expect(sanitizePixKey("123E4567-E89B-12D3-A456-426614174000")).toBe(
        "123e4567-e89b-12d3-a456-426614174000"
      );
    });
  });

  describe("generatePixBrCode (valores decimais e estrutura EMV)", () => {
    it("formata valores inteiros e decimais com exatamente 2 casas no campo 54", () => {
      const brcodeInt = generatePixBrCode({
        pixKey: "casal@exemplo.com",
        receiverName: "Andreyna & Lucas",
        receiverCity: "São Paulo",
        amount: 250,
      });
      expect(brcodeInt).toContain("5406250.00");

      const brcodeCents = generatePixBrCode({
        pixKey: "casal@exemplo.com",
        receiverName: "Andreyna & Lucas",
        receiverCity: "São Paulo",
        amount: 49.9,
      });
      expect(brcodeCents).toContain("540549.90");

      const brcodeRounding = generatePixBrCode({
        pixKey: "casal@exemplo.com",
        receiverName: "Andreyna & Lucas",
        receiverCity: "São Paulo",
        amount: 1234.567,
      });
      expect(brcodeRounding).toContain("54071234.57");
    });

    it("monta todos os campos EMV obrigatórios com GUI br.gov.bcb.pix, moeda 986, país BR e TXID ***", () => {
      const brCode = generatePixBrCode({
        pixKey: "123.456.789-01",
        receiverName: "João & Maria",
        receiverCity: "Belo Horizonte",
        amount: 85.5,
      });

      expect(brCode.startsWith("000201")).toBe(true);
      expect(brCode).toContain("0014br.gov.bcb.pix011112345678901");
      expect(brCode).toContain("52040000");
      expect(brCode).toContain("5303986");
      expect(brCode).toContain("540585.50");
      expect(brCode).toContain("5802BR");
      expect(brCode).toContain("5910JOAO MARIA");
      expect(brCode).toContain("6014BELO HORIZONTE");
      expect(brCode).toContain("62070503***");

      const payloadWithoutCrc = brCode.slice(0, -4);
      const crc = brCode.slice(-4);
      expect(crc).toBe(calculateCrc16Ccitt(payloadWithoutCrc));
    });

    it("rejeita valores inválidos ou campos obrigatórios vazios", () => {
      expect(() =>
        generatePixBrCode({
          pixKey: "casal@exemplo.com",
          receiverName: "Helena",
          receiverCity: "Curitiba",
          amount: 0,
        })
      ).toThrow();

      expect(() =>
        generatePixBrCode({
          pixKey: "casal@exemplo.com",
          receiverName: "Helena",
          receiverCity: "Curitiba",
          amount: -10,
        })
      ).toThrow();

      expect(() =>
        generatePixBrCode({
          pixKey: "   ",
          receiverName: "Helena",
          receiverCity: "Curitiba",
          amount: 50,
        })
      ).toThrow();
    });
  });
});
