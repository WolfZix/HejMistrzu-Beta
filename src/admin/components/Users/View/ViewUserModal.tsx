import { useEffect, useState } from "react";
import type { User as UserType, UserDetails } from "@/types/user";
import { AnimatePresence, motion } from "framer-motion";
import { Shield, User, X } from "lucide-react";
import { createPortal } from "react-dom";
import UserInfoSection from "./UserInfoSection";
import UserStatsSection from "./UserStatsSection";
import UserBPSection from "./UserBPSection";
import UserLastOrdersSection from "./UserLastOrdersSection";

type ViewUserModalProps = {
  user: UserType | null;
  isOpen: boolean;
  onClose: () => void;
};

export default function ViewUserModal({
  user,
  isOpen,
  onClose,
}: ViewUserModalProps) {
  const [userDetails, setUserDetails] = useState<UserDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "auto";
    return () => { document.body.style.overflow = "auto" };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !user?.id) {
      setUserDetails(null);
      return;
    }

    const controller = new AbortController();

    const fetchUserDetails = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const token = localStorage.getItem("token");
        const res = await fetch(`${import.meta.env.VITE_API_URL}/users/${user.id}/details`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Błąd pobierania szczegółów: ${res.status}`);
        const data: UserDetails = await res.json();
        setUserDetails(data);
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          console.error(err);
          setError("Nie udało się pobrać szczegółów użytkownika.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    fetchUserDetails();
    return () => controller.abort();
  }, [isOpen, user?.id]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={onClose}
          className="
            fixed
            inset-0
            z-50
            flex
            items-center
            justify-center
            bg-black/60
            backdrop-blur-sm
            p-4
          "
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="
              w-full
              max-w-4xl
              max-h-[90vh]
              overflow-hidden
              relative
              rounded-xl
              border
              border-primary/30
              bg-card
              shadow-[0_0_15px_1px_hsl(43,50%,10%)]
            "
          >
            <div className="max-h-[90vh] overflow-y-auto px-6 pb-6 pt-12">
              <button
                type="button"
                onClick={onClose}
                className="
                  absolute
                  top-3
                  right-3
                  p-2
                  rounded-lg
                  hover:bg-muted/30
                "
              >
                <X size={18} />
              </button>
              <div className="flex flex-col items-center">
                <div
                  className="
                    w-28
                    h-28
                    rounded-full
                    bg-primary/10
                    border-2
                    border-primary/20
                    flex
                    items-center
                    justify-center
                    text-5xl
                    font-heading
                    text-primary
                    select-none
                    transition-all duration-200
                    hover:bg-primary/20
                    hover:shadow-[0_0_8px_2px_hsl(43,40%,20%)]
                  "
                >
                  {user?.username ? user?.username[0].toUpperCase() : "G"}
                </div>
                <h1 className="font-heading text-2xl mt-5">
                  {user?.username}
                </h1>
                <p className="text-sm text-muted-foreground">
                  @{user?.username.toLowerCase()}
                </p>
                <p className="text-sm text-muted-foreground">
                  Dołączył:{" "}{user?.createdAt ? new Date(user.createdAt).toLocaleDateString("pl-PL", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  }) : "Brak danych"}
                </p>
                  <span
                    className="
                      mt-4
                      px-3
                      py-1
                      rounded-full
                      bg-primary/15
                      border
                      border-primary/20
                      text-primary
                      text-sm
                      flex
                      items-center
                      gap-2
                    "
                  >
                    {user?.role === "admin" ? (
                      <>
                        <Shield size={14} />
                        Administrator
                      </>
                    ): (
                      <>
                        <User size={14} />
                        Użytkownik
                      </>
                    )}
                  </span>
              </div>
              <UserInfoSection userDetails={userDetails} />
              <UserStatsSection userDetails={userDetails} isLoading={isLoading} error={error} />
              <UserBPSection userDetails={userDetails} />
              <UserLastOrdersSection userDetails={userDetails} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}