import type { UserDetails } from "@/types/user";

type UserStatsSectionProps = {
  userDetails: UserDetails | null;
  isLoading: boolean;
  error: string | null;
};

export default function UserStatsSection({ userDetails, isLoading, error }: UserStatsSectionProps) {
  return (
    <div className="mt-8">
      <h2 className="text-xl font-heading text-primary mb-4">Statystyki</h2>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">
          Ładowanie statystyk...
        </p>
      ) : error ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : userDetails ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <p className="text-sm text-muted-foreground">Zamówienia</p>
            <p className="text-2xl font-heading mt-1">
              {Number(userDetails.ordersCount)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {Number(userDetails.paidOrdersCount)} opłaconych bez zwrotu
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <p className="text-sm text-muted-foreground">Wydatki netto</p>
            <p className="text-2xl font-heading mt-1">
              {Number(userDetails.totalSpent).toLocaleString("pl-PL", {
                style: "currency",
                currency: "PLN",
              })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Zwroty: {Number(userDetails.totalRefunded).toLocaleString("pl-PL")} zł
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <p className="text-sm text-muted-foreground">Rezerwacje</p>
            <p className="text-2xl font-heading mt-1">
              {Number(userDetails.reservationsCount)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <p className="text-sm text-muted-foreground">Wydarzenia</p>
            <p className="text-2xl font-heading mt-1">
              {Number(userDetails.attendedEventsCount)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Obecności
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}