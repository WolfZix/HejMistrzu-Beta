import type { UserDetails } from "@/types/user";

type UserInfoSectionProps = {
  userDetails: UserDetails | null;
};

const translatePaymentMethod = (method: string | null) => {
  const methods: Record<string, string> = { card: "Karta płatnicza" };
  return method ? methods[method] || method : "Brak danych";
};

const translateDeliveryMethod = (method: string | null) => {
  const methods: Record<string, string> = { inpost_locker: "Paczkomat InPost" };
  return method ? methods[method] || method : "Brak danych";
};

export default function UserInfoSection({ userDetails }: UserInfoSectionProps) {
  return (
    <div className="mt-8">
      <h2 className="text-xl font-heading text-primary mb-4">Informacje o użytkowniku</h2>

      {userDetails && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* DANE KONTAKTOWE */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="font-heading text-lg">Dane kontaktowe</h3>

            <div>
              <p className="text-xs text-muted-foreground">Email</p>
              <p className="text-sm break-all">{userDetails.email || "Brak danych"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Telefon</p>
              <p className="text-sm">{userDetails.phone || "Brak danych"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Imię i nazwisko</p>
              <p className="text-sm">
                {userDetails.name} {userDetails.surname}
              </p>
            </div>
          </div>

          {/* ADRES I FIRMA */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="font-heading text-lg">Adres i firma</h3>

            <div>
              <p className="text-xs text-muted-foreground">Adres</p>
              <p className="text-sm">
                {[userDetails.address, userDetails.postalCode, userDetails.city]
                  .filter(Boolean)
                  .join(", ") || "Brak danych"}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Kraj</p>
              <p className="text-sm">{userDetails.country || "Brak danych"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Nazwa firmy</p>
              <p className="text-sm">{userDetails.companyName || "Brak danych"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">NIP</p>
              <p className="text-sm">{userDetails.nip || "Brak danych"}</p>
            </div>
          </div>

          {/* PREFERENCJE */}
          <div className="rounded-xl border border-border p-4 space-y-3 md:col-span-2">
            <h3 className="font-heading text-lg">Preferencje dostawy i płatności</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Metoda płatności</p>
                <p className="text-sm">
                  {translatePaymentMethod(userDetails.defaultPaymentMethod)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Metoda dostawy</p>
                <p className="text-sm">
                  {translateDeliveryMethod(userDetails.defaultDeliveryMethod)}
                </p>
              </div>
            </div>

            {userDetails.defaultInpostPoint && (
              <div className="pt-3 border-t border-border">
                <p className="text-xs text-muted-foreground mb-2">
                  Domyślny punkt InPost
                </p>
                <p className="text-sm font-medium">
                  {userDetails.defaultInpostPoint.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {userDetails.defaultInpostPoint.address},{" "}
                  {userDetails.defaultInpostPoint.postalCode}{" "}
                  {userDetails.defaultInpostPoint.city}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}