import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "@/context/CartContext";
import Logo from "@/assets/Logo.webp";
import UserDropdown from "@/components/auth/UserDropdown";
import LoginModal from "@/components/auth/LoginModal";
import RegisterModal from "@/components/auth/RegisterModal";
import { createPortal } from "react-dom";

const navLinks = [
  { name: "Strona główna", path: "/" },
  { name: "Wydarzenia", path: "/wydarzenia" },
  { name: "Sklep", path: "/sklep" },
  { name: "Strefa gier", path: "/strefa-gier" },
  { name: "Cennik", path: "/cennik" },
  { name: "Rezerwacje", path: "/rezerwacje" },
  { name: "O nas", path: "/o-nas" },
  { name: "Kontakt", path: "/kontakt" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  const location = useLocation();
  const { totalItems, setIsOpen: setCartOpen } = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);

    window.addEventListener("scroll", onScroll, {
      passive: true,
    });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    if (isMobile) document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""};
  }, [mobileOpen]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location]);

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-500 ${
          scrolled
            ? "bg-background/90 backdrop-blur-2xl border-b border-primary/10 shadow-lg shadow-primary/5"
            : "bg-transparent"
        }`}
      >
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="max-w-[85rem] flex items-center mx-auto justify-between h-16 lg:h-20">

            {/* LEFT */}
            <div className="flex items-center gap-12">

              <Link
                to="/"
                className="flex items-center gap-2 group shrink-0"
              >
                <img
                  src={Logo}
                  alt="Logo"
                  className="w-8 h-8"
                />

                <span className="font-heading lg:text-lg tracking-wider text-foreground hidden sm:block">
                  Hej <span className="text-primary">Mistrzu</span>
                </span>
              </Link>
            </div>

            {/* CENTER */}
            <div className="hidden xl:flex items-center gap-2 justify-center">
                {navLinks.map((link) => {
                  const active = location.pathname === link.path;

                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      className={`relative text-nowrap px-3 py-2 text-base font-medium rounded-lg transition-all duration-300 ${
                        active
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                      }`}
                    >
                      {link.name}

                      {active && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.15 }}
                          className="absolute bottom-0 left-3 right-3 h-0.5 bg-primary rounded-full"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>

            {/* RIGHT */}
            <div className="flex items-center gap-1 shrink-0">

              <button
                onClick={() => setCartOpen(true)}
                aria-label="Koszyk"
                className="relative p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/30 transition-colors"
              >
                <ShoppingCart className="w-6 h-6" />

                {totalItems > 0 && (
                  <motion.span
                    key={totalItems}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center"
                  >
                    {totalItems}
                  </motion.span>
                )}
              </button>
              <UserDropdown onLoginClick={() => setIsLoginOpen(true)} onRegisterClick={() => setIsRegisterOpen(true)} />
                <Link
                to="/rezerwacje"
                aria-label="Rezerwacje"
              >
                <Button
                  size="sm"
                  className="
                    hidden sm:flex
                    bg-primary
                    text-primary-foreground
                    hover:bg-primary/90
                    font-heading
                    tracking-wide
                    text-sm
                    transition-all
                    duration-300
                    hover:shadow-lg
                    hover:shadow-primary/20
                  "
                >
                  Zarezerwuj
                </Button>
              </Link>

              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Mobile menu"
                className="xl:hidden p-2 rounded-lg hover:bg-muted/30 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>

          </div>
        </div>
      </nav>
      <LoginModal
      isLoginOpen={isLoginOpen} onLoginClose={() => setIsLoginOpen(false)}
      setIsRegisterOpen={setIsRegisterOpen}
      />
      <RegisterModal
      isRegisterOpen={isRegisterOpen} onRegisterClose={() => setIsRegisterOpen(false)}
      setIsLoginOpen={setIsLoginOpen}
      />

      {createPortal(
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{
                duration: 0.25,
                ease: "easeInOut",
              }}
              className="
                xl:hidden
                fixed
                z-[101]
                pt-16
                top-0
                bottom-0
                right-0
                w-full
                h-full
                lg:w-[25%]
                bg-background/95
                backdrop-blur-2xl
                lg:bg-card
                border
                border-border
                overflow-hidden
              "
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Zamknij menu"
                className="absolute top-5 right-5 z-10 p-2 rounded-full hover:bg-muted/50 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
              <div className="px-4 py-4 space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    aria-label={link.name}
                    className={`block px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                      location.pathname === link.path
                        ? "text-primary bg-primary/10 border border-primary/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                    }`}
                  >
                    {link.name}
                  </Link>
                ))}

                <Link
                  to="/rezerwacje"
                  className="block pt-2"
                >
                  <Button className="w-full bg-primary text-primary-foreground font-heading tracking-wide">
                    Zarezerwuj stolik
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}