import type { UserDetails } from "@/types/user";

type UserBPSectionProps = {
  userDetails: UserDetails | null;
};

export default function UserBPSection({ userDetails }: UserBPSectionProps) {
  return (
    <div className="mt-8">
      <h2 className="text-xl font-heading text-primary mb-4">Battle Pass</h2>

      {userDetails && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <p className="text-sm text-muted-foreground">Punkty</p>
              <p className="text-2xl font-heading text-primary mt-1">
                {Number(userDetails.battlepassPoints)}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted/20 p-4">
              <p className="text-sm text-muted-foreground">Odebrane nagrody</p>
              <p className="text-2xl font-heading mt-1">
                {Number(userDetails.claimedRewardsCount)}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted/20 p-4">
              <p className="text-sm text-muted-foreground">Nagrody w systemie</p>
              <p className="text-2xl font-heading mt-1">
                {Number(userDetails.activeRewardsCount)}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-medium mb-3">Ostatnia historia punktów</h3>

            {userDetails.recentBattlepassHistory.length > 0 ? (
              <div className="space-y-2">
                {userDetails.recentBattlepassHistory.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {item.description || "Zdobyte punkty"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(item.created_at).toLocaleDateString("pl-PL")}
                      </p>
                    </div>

                    <span className="text-primary font-semibold whitespace-nowrap">
                      +{Number(item.points)} pkt
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Brak historii punktów.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}