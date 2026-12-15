import type { UserDetails } from "@/types/user";

type UserLastOrdersSectionProps = {
  userDetails: UserDetails | null;
};

export default function UserLastOrdersSection({ userDetails }: UserLastOrdersSectionProps) {
  return (
    <div className="mt-8">
      <h2 className="text-xl font-heading text-primary mb-4">Ostatnie zamówienia</h2>

      {userDetails && userDetails.recentOrders.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/30 text-muted-foreground">
              <tr>
                <th className="p-3">Zamówienie</th>
                <th className="p-3">Data</th>
                <th className="p-3">Kwota</th>
                <th className="p-3">Status</th>
                <th className="p-3">Płatność</th>
              </tr>
            </thead>

            <tbody>
              {userDetails.recentOrders.map((order) => (
                <tr
                  key={order.id}
                  className="border-t border-border hover:bg-muted/20 transition-colors"
                >
                  <td className="p-3 font-medium">#{order.id}</td>

                  <td className="p-3 text-muted-foreground whitespace-nowrap">
                    {new Date(order.created_at).toLocaleDateString("pl-PL")}
                  </td>

                  <td className="p-3 whitespace-nowrap">
                    {Number(order.total).toLocaleString("pl-PL", {
                      style: "currency",
                      currency: "PLN",
                    })}
                  </td>

                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        order.status === "PENDING"
                          ? "bg-yellow-500/10 text-yellow-500"
                          : order.status === "CANCELED"
                          ? "bg-red-500/10 text-red-500"
                          : "bg-green-500/10 text-green-500"
                      }`}
                    >
                      {order.status === "PENDING"
                        ? "Oczekujące"
                        : order.status === "CANCELED"
                        ? "Anulowane"
                        : order.status}
                    </span>
                  </td>

                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        order.paymentStatus === "PAID"
                          ? "bg-green-500/10 text-green-500"
                          : "bg-yellow-500/10 text-yellow-500"
                      }`}
                    >
                      {order.paymentStatus === "PAID"
                        ? "Opłacone"
                        : "Oczekujące"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Użytkownik nie posiada żadnych zamówień.
        </p>
      )}
    </div>
  )
}