import type { ContributionMethod } from "@/lib/types/storefront";

export type ContributionStatus = "active" | "confirmed" | "cancelled";

export interface SiteSettingsAdmin {
  id: number;
  couple_names: string;
  wedding_date: string | null;
  welcome_message: string;
  pix_key: string;
  pix_receiver_name: string;
  pix_receiver_city: string;
  min_partial_amount: number;
  updated_at: string;
}

export interface GiftAdmin {
  id: string;
  title: string;
  description: string | null;
  store_url: string | null;
  image_url: string | null;
  target_amount: number;
  raised_amount: number;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  contribution_count: number;
}

export interface ContributionAdmin {
  id: string;
  gift_id: string;
  guest_name: string;
  guest_message: string | null;
  amount: number;
  status: ContributionStatus;
  payment_method: ContributionMethod;
  created_at: string;
  cancelled_at: string | null;
  gift: {
    id: string;
    title: string;
    is_published: boolean;
  } | null;
}

export type ActionResult<T = void> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      error: string;
      code?: string;
      fieldErrors?: Record<string, string>;
      contributionCount?: number;
    };
