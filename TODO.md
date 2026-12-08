# TODO – HejMistrzu

## Backend

- [ ] Jedną opcjonalną poprawką bezpieczeństwa byłoby użycie crypto.timingSafeEqual() do porównywania podpisów zamiast zwykłego !==
- [ ] Przetestować cały proces płatności Przelewy24.
- [ ] Przetestować proces zwrotów płatności, w tym zwroty automatyczne i obsługę webhooków.
- [ ] Sprawdzić, dlaczego ostatnie zamówienie pozostaje ze statusem `PENDING`, mimo że zostało utworzone 19 listopada.
- [ ] Zweryfikować poprawność obsługi statusów zamówień i płatności.

---

## Dashboard

- [ ] Dodać zakładkę **Zamówienia**.
- [ ] Rozbudować widok użytkownika (`View`) o dodatkowe informacje dotyczące profilu.
- [ ] Rozbudować formularz edycji użytkownika (`Edit`) o dodatkowe informacje i możliwość ich edycji.
- [ ] W widoku rezerwacji poprawić wyświetlanie czasu trwania sesji RPG bez limitu – zamiast `0 godzin` wyświetlać `Bez limitu`.

---

## Rezerwacje na wydarzenia

- [ ] Przeanalizować obecną architekturę rezerwacji wydarzeń.
- [ ] Zaprojektować i wdrożyć nową architekturę, wykorzystując istniejące tabele `event_registrations` i `event_participants`, zamiast tworzyć cały system od zera.
- [ ] Zachować i rozbudować istniejący mechanizm potwierdzania obecności oraz przyznawania punktów Battle Pass, jeśli po analizie okaże się poprawny.

### Docelowy sposób działania

1. Użytkownik wybiera wydarzenie oraz liczbę miejsc.
2. Użytkownik podaje adres e-mail każdego uczestnika.
3. Backend sprawdza każdy adres e-mail w tabeli `users`:
   - Jeśli konto istnieje – przypisuje odpowiednie `user_id`.
   - Jeśli konto nie istnieje – zapisuje uczestnika jako gościa (`user_id = NULL`).
4. Jedna rezerwacja (`event_registrations`) może zawierać wielu uczestników (`event_participants`).
5. Każdy uczestnik jest widoczny osobno w panelu administratora.
6. Administrator może niezależnie potwierdzić obecność każdego uczestnika (`attended`).
7. Punkty Battle Pass (obecnie 10 pkt) otrzymują wyłącznie uczestnicy, którzy:
   - posiadają konto użytkownika,
   - mają potwierdzoną obecność na wydarzeniu.
8. Zabezpieczyć system przed wielokrotnym przyznawaniem punktów tej samej osobie.

### Zadania do wykonania

- [ ] Przeanalizować obecne tabele, relacje i endpointy.
- [ ] Przygotować ewentualne migracje bazy danych.
- [ ] Przebudować backend i logikę rejestracji uczestników.
- [ ] Dostosować formularz rezerwacji wydarzenia we frontendzie.
- [ ] Dostosować panel administratora do zarządzania poszczególnymi uczestnikami.
- [ ] Przetestować rezerwacje jednoosobowe, grupowe, uczestników z kontami i gości oraz przyznawanie punktów.

---

## HomePage

- [ ] Dodać ikonkę kalendarza do głównego przycisku (`primary button`) w sekcji Hero, tak jak zostało to zrobione na dole strony.

---

## Strefa Gier

- [ ] Zmienić napis `Wybierz` na `Zaplanuj`.

---

## Frontend / Strona główna

- [ ] Podłączyć właściwe konto Instagram.
- [ ] Zaktualizować godziny otwarcia:
  - Poniedziałek: 9:00–20:00
  - Wtorek: 9:00–20:00
  - Środa: nieczynne
  - Czwartek: 9:00–20:00
  - Piątek: 9:00–20:00
  - Sobota: 10:00–18:00
  - Niedziela: nieczynne
- [ ] Zapytać klienta, czy wszystkie teksty na stronie są zgodne z jego oczekiwaniami.

---

## Profil użytkownika

- [ ] Dodać faktyczne nagrody w Battle Passie.

---

## Strona zamówienia

- [ ] Dodać czytelną informację, że przed złożeniem zamówienia należy zaznaczyć wymagane checkboxy zgód.
- [ ] Jeśli użytkownik usunie ostatni produkt z koszyka, automatycznie przekierować go na stronę sklepu zamiast wyświetlać pustą stronę zamówienia.

---

## Sklep

- [ ] Zaimplementować obsługę kodów kuponów.
- [ ] Zmienić wyświetlanie produktów – pokazywać wyłącznie produkty o statusie `public`, bez produktów `private`.
- [ ] Dodać galerie zdjęć dla produktów i ich wariantów.
- [ ] Poprawić responsywność sklepu.
- [ ] Poprawić animacje i ich działanie.

### Do ustalenia z klientem

- [ ] Poprosić o poprawienie nazw wariantów produktów tak, aby nie zawierały powtórzonej nazwy produktu głównego.
- [ ] Poprosić o ujednolicenie opisów produktów.

---

## Finalizacja projektu

### Testy

- [ ] Przeprowadzić testy wydajnościowe.
- [ ] Przeprowadzić testy użytkowe i sprawdzić najważniejsze ścieżki działania systemu.
- [ ] Sprawdzić poprawność działania wszystkich modułów przed wdrożeniem produkcyjnym.

### Przygotowanie produkcji

- [ ] Przepiąć wszystkie dane na dane sklepu klienta.
- [ ] Przełączyć aplikację na produkcyjną bazę danych.
- [ ] Utworzyć konto użytkownika `Admin`.
- [ ] Zweryfikować konfigurację produkcyjną, w tym integrację Przelewy24.

---
