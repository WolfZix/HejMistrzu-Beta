import { Link } from "react-router-dom";
import { MapPin, Clock, Mail, ArrowUpRight, Heart } from "lucide-react";
import Logo from "@/assets/Logo.webp";
import Instagram from "@/assets/instagram.webp";
import Facebook from "@/assets/facebook.webp";
import Discord from "@/assets/DiscordRound.webp";
import Phone from "@/assets/phone.webp";

const footerLinks = [
  { name: "Wydarzenia", path: "/wydarzenia" },
  { name: "Sklep", path: "/sklep" },
  { name: "Strefa gier", path: "/strefa-gier" },
  { name: "Cennik", path: "/cennik" },
  { name: "Rezerwacje", path: "/rezerwacje" },
  { name: "O nas", path: "/o-nas" },
  { name: "Kontakt", path: "/kontakt" },
];

export default function Footer() {
  return (
    <footer className="bg-card/50 border-t border-border relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
      <div className="max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-0 py-16 lg:py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {/* Brand */}
          <div>
            <Link to="/" className="inline-flex items-center gap-3 mb-5 group">
              <img src={Logo} alt="Logo" className="w-14 h-14 aspect-square" />
              <span className="font-heading text-lg tracking-wider">
                Hej <span className="text-primary">Mistrzu</span>
              </span>
            </Link>
            <p className="text-muted-foreground text-sm leading-relaxed mb-6 max-w-[18rem] lg:max-w-none">
              Planszówki, RPG, TCG i więcej — Twoja przystań dla fanów fantastyki w Rumi.
            </p>
            <div className="flex gap-2">
              {[
                { icon: Phone, href: "tel:+48572423020", label: "+48 572 423 020"},
                { icon: Instagram, href: "https://www.instagram.com/hej_mistrzu/", label: "Instagram" },
                { icon: Facebook, href: "https://www.facebook.com/p/hej-mistrzu-centrum-gier-rpg-61567368993724/", label: "Facebook" },
                { icon: Discord, href: "https://discord.gg/KYB8Auuyu3", label: "Discord" },
              ].map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 rounded-lg bg-transparent hover:bg-primary/10 transition-all border border-transparent hover:border-primary/20"
                  aria-label={social.label}
                >
                  <img src={social.icon} alt={social.label} className="object-cover w-10 h-10" />
                </a>
              ))}
            </div>
          </div>

          {/* Nav */}
          <div>
            <h2 className="font-heading text-sm tracking-wider text-primary mb-5">Nawigacja</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {footerLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors hover:translate-x-0.5 inline-flex items-center gap-1 group"
                >
                  <span className="w-0 group-hover:w-2 transition-all duration-300 h-px bg-primary/50" />
                  {link.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Hours */}
          <div>
            <h3 className="font-heading text-sm tracking-wider text-primary mb-5 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Godziny otwarcia
            </h3>

            <div className="space-y-3 text-sm">
              {[
                { day: "Poniedziałek - Wtorek", hours: "09:00 – 20:00" },
                { day: "Środa", hours: "Zamknięte", closed: true },
                { day: "Czwartek - Piątek", hours: "09:00 – 20:00" },
                { day: "Sobota", hours: "10:00 – 18:00" },
                { day: "Niedziela", hours: "Zamknięte", closed: true },
              ].map(({ day, hours, closed }) => (
                <div key={day} className="flex items-center justify-between gap-4">
                  <span className="text-muted-foreground">{day}</span>
                  <span className={closed ? "text-muted-foreground/60" : "text-foreground/80 font-medium"}>
                    {hours}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Contact */}
          <div>
            <h2 className="font-heading text-sm tracking-wider text-primary mb-5">
              Kontakt
            </h2>

            <div className="space-y-3 text-sm text-muted-foreground">
              <a
                href="https://www.google.com/maps/search/?api=1&query=Jana+III+Sobieskiego+93+Rumia"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 hover:text-foreground transition-colors"
              >
                <MapPin className="w-4 h-4 text-primary/70 shrink-0 mt-0.5" />
                <span>
                  Jana III Sobieskiego 93<br />
                  84-230 Rumia
                </span>
              </a>

              <a
                href="mailto:biuro.hejmistrzu@gmail.com"
                className="flex items-center gap-3 hover:text-foreground transition-colors"
              >
                <Mail className="w-4 h-4 text-primary/70 shrink-0" />
                <span>biuro.hejmistrzu@gmail.com</span>
              </a>

              <Link
                to="/rezerwacje"
                className="inline-flex items-center gap-1.5 text-primary hover:text-primary/80 font-medium transition-colors mt-2 group"
              >
                Sprawdź dostępność
                <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-border mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} Hej Mistrzu. Wszelkie prawa zastrzeżone.
          </p>
          <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
            Stworzone z <Heart className="w-3 h-3 text-primary fill-primary" /> dla społeczności graczy
          </p>
        </div>
      </div>
    </footer>
  );
}