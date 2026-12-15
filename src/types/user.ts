import type { InPostPoint } from "./order";

export type User = {
  id: number;
  username: string;
  email: string;
  name: string;
  surname: string;
  role: "admin" | "user";
  createdAt: string;
};

export type ProfileData = {
  username: string;
  email: string;
  name: string;
  surname: string;
  companyName: string;
  nip: string;
  phone: string;
  country: string;
  city: string;
  postalCode: string;
  address: string;
  defaultPaymentMethod: string;
  defaultDeliveryMethod: string;
  defaultInpostPoint: InPostPoint | null;
};

export type NumericValue = number | string;

export type BattlepassHistoryItem = {
  points: NumericValue;
  sourceType: string;
  description: string | null;
  created_at: string;
};

export type RecentOrder = {
  id: number;
  total: NumericValue;
  status: string;
  paymentStatus: string;
  refundStatus: string | null;
  created_at: string;
};

export type UserDetails = User & {
  phone: string | null;
  country: string | null;
  city: string | null;
  postalCode: string | null;
  address: string | null;
  companyName: string | null;
  nip: string | null;
  defaultPaymentMethod: string | null;
  defaultDeliveryMethod: string | null;
  defaultInpostPoint: InPostPoint | null;

  ordersCount: NumericValue;
  paidOrdersCount: NumericValue;
  totalSpent: NumericValue;
  refundedOrdersCount: NumericValue;
  totalRefunded: NumericValue;

  reservationsCount: NumericValue;
  eventRegistrationsCount: NumericValue;
  eventParticipantsCount: NumericValue;
  attendedEventsCount: NumericValue;

  battlepassPoints: NumericValue;
  battlepassClaimsCount: NumericValue;
  claimedRewardsCount: NumericValue;
  activeRewardsCount: NumericValue;

  recentBattlepassHistory: BattlepassHistoryItem[];
  recentOrders: RecentOrder[];
};

export type UserFormData = Omit<User, "id" | "createdAt">;