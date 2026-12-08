import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { Order } from "@/types/order";
import { getOrderStatusDisplay } from "@/utils/orderStatus";

type ViewOrderModalProps = {
  isOpen: boolean;
  order: Order | null;
  onClose: () => void;
};

const formatPrice = (price: number) => `${price.toFixed(2).replace(".", ",")} zł`;

const formatDate = (date: string) => {
  const normalizedDate = date.includes("T") ? date : date.replace(" ", "T");
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalizedDate);
  const parsedDate = new Date(hasTimezone ? normalizedDate : `${normalizedDate}Z`);
  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleString("pl-PL", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function ViewOrderModal({ isOpen, order, onClose }: ViewOrderModalProps) {
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "auto";
    return () => { document.body.style.overflow = "auto" };
  }, [isOpen]);

if (order) {
  console.log("MODAL ORDER:", order);
  console.log("MODAL CREATED AT:", order.createdAt);
}

  return (
    <AnimatePresence>
      {isOpen && order && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={onClose}
          className="
            fixed inset-0 z-50
            flex items-center justify-center
            bg-black/60 backdrop-blur-sm p-4
          "
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            onMouseDown={(e) => e.stopPropagation()}
            className="
              relative w-full max-w-3xl max-h-[90vh]
              overflow-hidden rounded-xl
              border border-primary/30
              bg-card
              shadow-[0_0_15px_1px_hsl(43,50%,10%)]
            "
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 p-2 rounded-lg hover:bg-muted/30"
            >
              <X size={18} />
            </button>

            <div className="max-h-[90vh] overflow-y-auto p-6">

              <h2 className="font-heading text-center text-2xl mb-2">
                Zamówienie #{order.id}
              </h2>

              <p className="text-center text-sm text-muted-foreground mb-6">
                Złożone: {formatDate(order.createdAt)}
              </p>

              {/* Statusy */}
              <section className="mb-6 rounded-lg border border-border p-4">
                <h3 className="text-primary font-semibold mb-3">
                  Status zamówienia
                </h3>

                <div className="flex flex-col items-start gap-2">
                  <span
                    className={`rounded-full px-3 py-1 mb-1 text-sm ${getOrderStatusDisplay(order.status, order.paymentStatus).className}`}
                  >
                    {getOrderStatusDisplay(order.status, order.paymentStatus).label}
                  </span>

                  {order.status === "CANCELED" && order.paymentStatus === "PENDING" && (
                    <p className="text-sm text-muted-foreground">
                      Nie otrzymaliśmy płatności w wyznaczonym czasie. Zamówienie zostało anulowane.
                    </p>
                  )}

                  {order.status === "PENDING" && order.paymentStatus === "PENDING" && (
                    <p className="text-sm text-muted-foreground">
                      Oczekujemy na realizację płatności.
                    </p>
                  )}

                  {order.paymentStatus === "FAILED" && (
                    <p className="text-sm text-muted-foreground">
                      Płatność nie powiodła się. Zamówienie nie zostało opłacone.
                    </p>
                  )}
                </div>

                {order.refundStatus &&
                  order.refundStatus !== "NOT_REQUIRED" &&
                  order.refundStatus !== "NONE" && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      Status zwrotu: {order.refundStatus}
                      {order.refundAmount !== null &&
                        ` (${formatPrice(order.refundAmount)})`}
                    </p>
                  )}
              </section>

              {/* Dane klienta */}
              <section className="mb-6">
                <h3 className="text-primary font-semibold mb-3">
                  Dane klienta
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <InfoRow label="Imię i nazwisko" value={`${order.customerName} ${order.customerSurname}`} />
                  <InfoRow label="Email" value={order.email} />
                  <InfoRow label="Telefon" value={order.phone} />
                  <InfoRow label="Firma" value={order.companyName || "—"} />
                  <InfoRow label="NIP" value={order.nip || "—"} />
                </div>
              </section>

              {/* Adres dostawy */}
              <section className="mb-6">
                <h3 className="text-primary font-semibold mb-3">
                  Dostawa
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <InfoRow label="Metoda dostawy" value={order.deliveryMethod} />
                  <InfoRow label="Adres" value={`${order.address}, ${order.postalCode} ${order.city}, ${order.country}`} />
                </div>

                {order.inpostPointName && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InfoRow label="Punkt InPost" value={order.inpostPointName} />
                    <InfoRow
                      label="Adres punktu"
                      value={[
                        order.inpostPointAddress,
                        order.inpostPointPostalCode,
                        order.inpostPointCity,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    />
                  </div>
                )}
              </section>

              {/* Produkty */}
              <section className="mb-6">
                <h3 className="text-primary font-semibold mb-3">
                  Produkty
                </h3>

                <div className="rounded-lg border border-border overflow-hidden">
                  {order.items.map((item, index) => (
                    <div
                      key={`${item.productId}-${item.variationId}-${index}`}
                      className="
                        flex flex-wrap items-center justify-between
                        gap-3 p-4 border-b last:border-b-0
                      "
                    >
                      <div>
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-sm text-muted-foreground">
                          Ilość: {item.quantity}
                        </p>
                      </div>

                      <p className="font-medium">
                        {formatPrice(item.price * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Płatność */}
              <section>
                <h3 className="text-primary font-semibold mb-3">
                  Podsumowanie płatności
                </h3>

                <div className="space-y-3 rounded-lg border border-border p-4">
                  <InfoRow label="Metoda płatności" value={order.paymentMethod} />
                  <InfoRow label="Wartość produktów" value={formatPrice(order.subtotal)} />
                  <InfoRow label="Dostawa" value={formatPrice(order.shippingPrice)} />

                  <div className="flex justify-between gap-4 border-t border-border pt-3 font-semibold text-lg">
                    <span>Łącznie</span>
                    <span className="text-primary">
                      {formatPrice(order.totalPrice)}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function InfoRow({ label, value }: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="break-words">{value}</p>
    </div>
  );
}
