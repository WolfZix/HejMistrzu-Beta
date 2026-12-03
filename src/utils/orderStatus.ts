import type { OrderStatus, PaymentStatus } from "@/types/order";

interface OrderStatusDisplay {
  label: string;
  className: string;
}

export function getOrderStatusDisplay( status: OrderStatus, paymentStatus: PaymentStatus ): OrderStatusDisplay {
  if (paymentStatus === "FAILED") return { label: "Płatność nieudana", className: "bg-red-500/10 text-red-400" };
  if (status === "PENDING" && paymentStatus === "PAID") return { label: "Opłacone", className: "bg-blue-500/10 text-blue-400" };

  switch (status) {
    case "PENDING":
      return { label: "Oczekuje na płatność", className: "bg-yellow-500/10 text-yellow-400" };
    case "PAID":
      return { label: "Opłacone", className: "bg-blue-500/10 text-blue-400" };
    case "READY":
      return { label: "Gotowe do odbioru", className: "bg-green-500/10 text-green-400" };
    case "COMPLETED":
      return { label: "Zrealizowane", className: "bg-emerald-500/10 text-emerald-400" };
    case "CANCELED":
      return { label: paymentStatus === "PAID" ? "Anulowane – opłacone" : "Anulowane", className: "bg-red-500/10 text-red-400" };
  }
}