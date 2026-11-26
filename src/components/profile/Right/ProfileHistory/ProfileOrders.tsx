import { Download, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { exportOrdersPdf } from "@/utils/exportOrdersPdf";

type ProfileOrdersProps = {
  orders: {
    id: number;
    title: string;
    status: string;
    date: string;
  }[];
  buttonClass: string;
  isLoading: boolean;
};

export default function ProfileOrders({
  orders,
  buttonClass,
  isLoading,
}: ProfileOrdersProps) {
  const [tooltip, setTooltip] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  function showTooltip(text: string, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    setTooltip({
      text,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    });
  }

  async function handleExport() {
    try {
      await exportOrdersPdf();
    } catch (error) { console.error("Błąd eksportowania historii zamówień:", error) }
  }

  const getStatusLabel = (status: string) => {
    const statuses: Record<string, string> = {
      PENDING: "Oczekujące",
      PAID: "Opłacone",
      READY: "Gotowe do odbioru",
      COMPLETED: "Zrealizowane",
      CANCELED: "Anulowane",
    };

    return statuses[status] ?? status;
  };

  return (
    <div className="flex h-auto min-w-0 flex-col rounded-lg glass py-4 lg:h-[360px]">
      <div className="flex min-h-0 flex-1 flex-col border-b">
        <div className="flex items-center gap-4 border-b px-4 pb-4">
          <ShoppingBag size={24} className="text-primary shrink-0" />

          <h1 className="font-heading text-2xl">
            Zamówienia
          </h1>
        </div>

        <div className="flex flex-col gap-2 py-2">
          {isLoading ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">
              Wczytywanie zamówień...
            </p>
          ) : orders.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">
              Nie masz jeszcze żadnych zamówień.
            </p>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="
                  grid
                  grid-cols-[1fr_auto]
                  gap-x-3
                  gap-y-1
                  px-4
                  py-2
                  sm:grid-cols-[minmax(0,20%)_minmax(0,45%)_minmax(0,35%)]
                  sm:items-center
                "
              >
                <span className="text-left whitespace-nowrap">
                  {order.date}
                </span>
                <span className="text-right sm:order-3 sm:text-right">
                  {getStatusLabel(order.status)}
                </span>
                <div className="col-span-2 min-w-0 text-left sm:col-span-1 sm:order-2 sm:text-center">
                  <div
                    className="truncate cursor-default"
                    onMouseEnter={(e) => showTooltip(order.title, e.currentTarget)}
                    onMouseLeave={() => setTooltip(null)}
                  >
                    {order.title}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <button className={buttonClass} onClick={handleExport}>
        <Download size={16} className="text-primary shrink-0" />
        Pobierz pełną historię
      </button>
      {tooltip &&
        createPortal(
          <div
            className="
              fixed
              z-[9999]
              rounded-md
              bg-zinc-900
              px-2
              py-1
              text-sm
              whitespace-nowrap
              shadow-lg
              pointer-events-none"
            style={{ left: tooltip.x, top: tooltip.y, transform: "translate(-50%, -100%)" }}
          >
            {tooltip.text}
          </div>,
          document.body
        )
      }
    </div>
  );
}