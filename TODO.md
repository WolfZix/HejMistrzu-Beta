Backend:

- Przetestować płatności, zwroty itp
- Ogarnąć czemu ostatnie zamówienie jest cały czas "PENDING" mimo tego że było stworzone 19 listopada

---

Dashboard:

- Zrobić zakładke Zamówienia
- W zakładce Użytkownicy po kliknięciu przycisku "view" dodać więcej informacji o profilu, tak samo po kliknięciu "edit"
- W zakładce Rezerwacjie po kliknięciu "view" zrobić tak, że jeśli rezerwacja to sesja rpg bez limitu to wyświetlić w liczbie godzin "bez limitu" a nie "0"

---

Rezerwacje na wydarzenia:

- Zaprojektować lepszą architekturę
- Plan na chwile obecną:

1. Użytkownik wybiera liczbę miejsc i podaje email każdego uczestnika
2. Backend sprawdza emaile w tabeli users, jeśli znajdzie konto zapisuje powiązanie z user_id, jeśli nie znajdzie to zapisuje jako gośc
3. Każda osoba w liście uczestników jest widoczna osobno i admin może potwierdzić obecnośc każdej z nich niezależnie
4. Punkty otrzymują wyłacznie osoby z kontem które były na wydarzeniu (jak na razie 10pkt za udział)

---

HomePage:

- Dodać ikonkę kalendarza w primary button w sekcji hero tak jak jest to zrobione na dole strony

---

Strefa Gier:

- Zmienić napis "Wybierz" na "Zaplanuj"

---

Frontend:

- Podpiąć faktyczny instagram
- Zmienić godziny otwarcia na:
  pn,wt,czw,pt: 9-20
  sb: 10-18
  śr, nd: closed
- Zapytać ich czy wszystkie teksty na stronie im pasują

---

Profil:

- Dodać faktyczne nagrody w battlepassie

---

Strona zamówienia:

- Dodać informacje o tym, że trzeba zaznaczyć checkboxy zgód
- Jeśli usunie się ostatni produkt w koszyku, przenieść spowrotem na stronę sklepu a nie wyświetlać stronę zamówienia z pustą lista produktów

---

Sklep:

- Zrobić funkcjonalność kodu kuponu
- Zmienić wyświetlanie produktów w sklepie z private + public na only public
- Jeśli ktoś jest na stronie zamówienia to po usunięciu wszystkiego z koszyka przeniosło go automatycznie na stronę sklepu
- Galeria zdjęć w produktach i wariantach
- Naprawić responsywność i animacje

- Powiedzieć im, żeby naprawili nazwy wariantów tak, aby nie zawierały nazwy produktu głównego
- Ujednolicić opisy produktów

Na koniec:

- Zrobić testy wydajności
- Zrobić testy użytkowania
- Przepiąć wszystkie dane na dane ich sklepu
- Przepiąć wszystko na produkcyjną bazę danych
- Stworzyć użytkownika Admin
