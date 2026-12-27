import { describe, expect, it } from "vitest";
import { getSafeHttpUrl } from "@/lib/formatters";
import { submitContributionSchema } from "@/lib/validations/contribution";

const VALID_GIFT_ID = "550e8400-e29b-41d4-a716-446655440000";

describe("submitContributionSchema", () => {
  it("usa 'pix' como método padrão quando paymentMethod não é informado", () => {
    const parsed = submitContributionSchema.parse({
      giftId: VALID_GIFT_ID,
      guestName: "Mariana & Pedro",
      amount: 150,
    });

    expect(parsed.paymentMethod).toBe("pix");
    expect(parsed.amount).toBe(150);
  });

  it("aceita paymentMethod 'store_purchase' com mensagem opcional", () => {
    const parsed = submitContributionSchema.parse({
      giftId: VALID_GIFT_ID,
      guestName: "Lucas Silva",
      guestMessage: "Felicidades ao casal!",
      amount: 1870,
      paymentMethod: "store_purchase",
    });

    expect(parsed.paymentMethod).toBe("store_purchase");
    expect(parsed.guestName).toBe("Lucas Silva");
    expect(parsed.guestMessage).toBe("Felicidades ao casal!");
  });

  it("rejeita paymentMethod inválido", () => {
    const result = submitContributionSchema.safeParse({
      giftId: VALID_GIFT_ID,
      guestName: "Ana",
      amount: 100,
      paymentMethod: "credit_card",
    });

    expect(result.success).toBe(false);
  });
});

describe("getSafeHttpUrl", () => {
  it("aceita URLs http e https válidas", () => {
    expect(getSafeHttpUrl("https://loja.exemplo.com/produto?id=1")).toBe(
      "https://loja.exemplo.com/produto?id=1"
    );
    expect(getSafeHttpUrl("  http://exemplo.com/item  ")).toBe(
      "http://exemplo.com/item"
    );
  });

  it("rejeita protocolos inseguros ou strings inválidas", () => {
    expect(getSafeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeHttpUrl("data:text/html,hi")).toBeNull();
    expect(getSafeHttpUrl("nao-e-url")).toBeNull();
    expect(getSafeHttpUrl("")).toBeNull();
    expect(getSafeHttpUrl(null)).toBeNull();
  });
});
