export interface PublicGift {
  id: string;
  title: string;
  description: string | null;
  store_url: string | null;
  image_url: string | null;
  target_amount: number;
  raised_amount: number;
  sort_order: number;
  created_at: string;
}

export type GiftFilterValue = "all" | "available" | "completed";

export type ContributionMode = "full" | "complete" | "partial";

export type ContributionMethod = "pix" | "store_purchase";

export interface SubmitContributionInput {
  giftId: string;
  guestName: string;
  guestMessage?: string;
  amount: number;
  paymentMethod?: ContributionMethod;
}

export type SubmitContributionResult =
  | {
      paymentMethod: "pix";
      contributionId: string;
      giftId: string;
      giftTitle: string;
      guestName: string;
      amount: number;
      brCode: string;
      receiverName: string;
      receiverCity: string;
    }
  | {
      paymentMethod: "store_purchase";
      contributionId: string;
      giftId: string;
      giftTitle: string;
      guestName: string;
      amount: number;
      storeUrl: string | null;
    };

export interface GiftProgress {
  target: number;
  raised: number;
  remaining: number;
  isCompleted: boolean;
  hasPartial: boolean;
  percentage: number;
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function computeGiftProgress(
  targetAmount: number,
  raisedAmount: number
): GiftProgress {
  const target = Math.max(0, roundCurrency(targetAmount));
  const raised = Math.max(0, roundCurrency(raisedAmount));
  const remaining = Math.max(0, roundCurrency(target - raised));
  const isCompleted = target > 0 && remaining <= 0;
  const hasPartial = !isCompleted && raised > 0;

  let percentage = 0;
  if (isCompleted) {
    percentage = 100;
  } else if (target > 0 && raised > 0) {
    percentage = Math.min(99, Math.floor((raised / target) * 100));
  }

  return {
    target,
    raised,
    remaining,
    isCompleted,
    hasPartial,
    percentage,
  };
}
