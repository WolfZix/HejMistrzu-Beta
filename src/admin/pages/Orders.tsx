import { useState, useEffect } from "react";
import { Search, Trash2, RefreshCcw, Eye } from "lucide-react";
import AdminTable from "../components/AdminTable";
import { Order } from "@/types/order";
import PageLoader from "@/pages/PageLoader";
import axios from "axios";
import { getOrderStatusDisplay } from "@/utils/orderStatus";
import ViewOrderModal from "@/admin/components/Orders/ViewOrderModal";

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const ORDERS_PER_PAGE = 6;
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.ceil(
    orders.length / ORDERS_PER_PAGE
  );

  const currentOrders = orders.slice(
    (currentPage - 1) * ORDERS_PER_PAGE,
    currentPage * ORDERS_PER_PAGE
  );

  async function handleDeleteOrder(order: Order) {
  const confirmed = window.confirm(`Czy na pewno chcesz usunąć zamówienie #${order.id}?`);
  if (!confirmed) return;
  try {
    await axios.delete(`${import.meta.env.VITE_API_URL}/order/admin/${order.id}`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      }
    );
    await loadOrders();
  } catch (error: any) {
    console.error("Błąd usuwania zamówienia:", error);
    alert(error.response?.data?.message || "Nie udało się usunąć zamówienia.");
  }
}

  async function loadOrders() {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/order/admin`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      const mappedOrders: Order[] = response.data.orders.map((order: any) => ({
        id: order.id,

        customerName: order.customer_name,
        customerSurname: order.customer_surname,
        email: order.email,
        phone: order.phone,

        companyName: order.company_name,
        nip: order.nip,

        country: order.country,
        address: order.address,
        city: order.city,
        postalCode: order.postal_code,

        deliveryMethod: order.delivery_method,
        paymentMethod: order.payment_method,

        inpostPointName: order.inpost_point_name,
        inpostPointAddress: order.inpost_point_address,
        inpostPointCity: order.inpost_point_city,
        inpostPointPostalCode: order.inpost_point_postal_code,

        subtotal: Number(order.subtotal),
        shippingPrice: Number(order.shipping_price),
        totalPrice: Number(order.total),

        status: order.status,
        paymentStatus: order.payment_status,
        refundStatus: order.refund_status,
        refundAmount: order.refund_amount !== null ? Number(order.refund_amount) : null,

        items: order.items.map((item: any) => ({
          productId: item.product_id,
          woocommerceId: item.woocommerce_id,
          variationId: item.variation_id,
          productName: item.product_name,
          quantity: item.quantity,
          price: Number(item.price),
        })),
        createdAt: order.created_at,
      }));
      setOrders(mappedOrders);
    } catch (error) {
      console.error("Błąd pobierania zamówień:", error);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [])

  return (
    <>
      <div className="space-y-6 min-h-[45rem] relative">
        <div>
          <h1 className="font-heading text-3xl">
            Zamówienia
          </h1>

          <p className="text-muted-foreground mt-1">
            Zarządzaj zamówieniami sklepu.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-4 justify-between">
          <div className="relative flex-1">
            <Search
              size={18}
              className="
                absolute
                left-3
                top-1/2
                -translate-y-1/2
                text-muted-foreground
                z-10
              "
            />

            <input
              placeholder="Szukaj zamówienia..."
              className="
              w-full
              glass
              border
              border-border
              rounded-lg
              py-2
              pl-10
              pr-4
              outline-none
              focus:border-primary/50
              text-primary
              "
            />
          </div>

          <button
            onClick={loadOrders}
            className="
              flex
              items-center
              gap-2
              px-4
              py-2
              rounded-lg
              bg-primary/90
              w-fit
              text-black/90
              font-heading
              font-medium
              hover:shadow-[0_0_10px_1px_hsl(43,50%,26%)]
              hover:bg-primary
              hover:text-black
              transition-all duration-200
            "
          >
            <RefreshCcw size={16} />
            Odśwież
          </button>
        </div>
        <div className="h-[34rem] flex flex-col justify-between">
          <AdminTable>
            <thead>
              <tr className="border-b border-border text-primary text-center">
                <th className="p-4">ID</th>
                <th className="p-4">Klient</th>
                <th className="p-4">Produkty</th>
                <th className="p-4">Wartość</th>
                <th className="p-4">Status</th>
                <th className="p-4">Data</th>
                <th className="p-4">Akcje</th>
              </tr>
            </thead>

            <tbody>
              {currentOrders.map((order) => {
                const statusDisplay = getOrderStatusDisplay(order.status, order.paymentStatus);
                return (
                  <tr
                    key={order.id}
                    className="
                      border-b
                      border-border/50
                    hover:bg-muted/20
                    text-center
                  "
                >
                  <td className="p-4"> {order.id} </td>
                  <td className="p-4">
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {order.customerName} {order.customerSurname}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {order.email}
                      </span>
                    </div>
                  </td>
                  <td className="p-4"> {order.items?.length} szt. </td>
                  <td className="p-4"> {order.totalPrice} zł </td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-md text-xs font-medium ${statusDisplay.className}`}>
                      {statusDisplay.label}
                    </span>
                  </td>

                  <td className="p-4"> {new Date(order.createdAt).toLocaleDateString("pl-PL")}</td>

                  <td className="p-4">
                    <div className="flex justify-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="
                            p-2
                            rounded-lg
                            hover:bg-muted
                            border border-transparent
                            hover:border-muted-foreground/30
                          "
                        >
                          <Eye size={16} />
                        </button>

                        <button
                          onClick={() => handleDeleteOrder(order)}
                          className="
                            p-2
                            rounded-lg
                            hover:bg-destructive/10
                            hover:text-destructive
                            border border-transparent
                            hover:border-destructive/30
                          "
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </AdminTable>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Strona {currentPage} z {totalPages}
            </span>

            <div className="flex gap-2">
              <button
                onClick={() =>
                  setCurrentPage((prev) =>
                    Math.max(prev - 1, 1)
                  )
                }
                disabled={currentPage === 1}
                className="
                  px-3 py-2
                  rounded-lg
                  border border-border
                  hover:bg-primary/10
                  hover:border-primary/30
                  hover:text-primary
                  disabled:opacity-50
                  disabled:hover:bg-transparent
                  disabled:hover:border-border
                  disabled:hover:text-foreground
                  transition-all duration-200
                "
              >
                Poprzednia
              </button>

              <button
                onClick={() =>
                  setCurrentPage((prev) =>
                    Math.min(prev + 1, totalPages)
                  )
                }
                disabled={currentPage === totalPages}
                className="
                  px-3 py-2
                  rounded-lg
                  border border-border
                  hover:bg-primary/10
                  hover:border-primary/30
                  hover:text-primary
                  disabled:opacity-50
                  disabled:hover:bg-transparent
                  disabled:hover:border-border
                  disabled:hover:text-foreground
                  transition-all duration-200
                "
              >
                Następna
              </button>
            </div>
          </div>
        </div>
          { orders.length === 0 && (
            <div className="absolute top-0 left-0 right-0 bottom-0">
              <PageLoader /> 
            </div>
          )}
      </div>
      <ViewOrderModal
        isOpen={selectedOrder !== null}
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </>
  );
}