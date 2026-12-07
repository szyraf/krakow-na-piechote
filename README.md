# Kraków na piechotę

Przewodnik po Krakowie w przeglądarce: mapa i katalog miejsc, gotowe trasy, plan dnia, bilety w koszyku i w telefonie jako kody QR. Działa na telefonie i na komputerze.

Projekt studencki, MVP. Ceny, godziny otwarcia, dostępność, płatności, polisy i część opinii są fikcyjne i oznaczone jako DEMO.

## Start

```bash
cp .env.example .env
docker compose up --build     # http://localhost:8080
```

Konto demo: `demo@krakow.pl` / `demo1234`. Administrator: `admin@krakow.pl`, hasło z `.env`. Płatność to symulacja: dowolne 6 cyfr jako kod BLIK, `000000` daje odmowę.

Praca nad kodem, z odświeżaniem po zapisie (Node.js 22.12 lub nowszy, hasło administratora: `admin12345`):

```bash
npm run setup
npm run dev                   # http://localhost:3000
npm test
```

## Budowa

- `web/`: Next.js 16. Strony, które widzi przeglądarka. Mapa: Leaflet i OpenStreetMap.
- `api/`: NestJS 11. Ceny, plan dnia, konta, zamówienia. Każdy katalog w `api/src/` to jeden moduł:
  - `<moduł>.contract.ts`: typy, które moduł oddaje na zewnątrz (API i `web`). Zmianę danych zaczynaj tutaj.
  - `handlers/`: jedna operacja na plik: żądanie (`...Query` czyta, `...Command` zmienia dane) i jego handler z metodą `execute()`.
  - Kontroler tylko sprawdza dane i wysyła żądanie przez mediator: `mediator.send(new GetTourQuery(slug))`.
  - Inny moduł też korzysta z modułu tylko przez mediator, więc moduły niczego nie eksportują (`exports`) ani nie importują siebie nawzajem.
    Nowy handler: oznacz go `@Handles(Żądanie)` i dopisz do `providers` swojego modułu (oraz do `api/src/testing.ts`).
- `api/src/contract.ts`: zbiera typy z kontraktów modułów (oraz `shared.contract.ts`). `web` importuje je jako `@contract`.
- Dane: jeden plik JSON, tworzony przy starcie z `api/src/database/seed/`.
- Docker: trzy kontenery (`caddy`, `web`, `api`). Z zewnątrz widać tylko `caddy`.

## Zasady

- Jedna zmiana to jedna gałąź.
- Dane fikcyjne oznaczaj jako DEMO. Każdy ekran musi działać na telefonie.
- Interfejs po polsku, kod i komentarze po angielsku.
- Przed scaleniem: `npm test` i `npm run build`.

## Serwer

To samo `docker compose up -d --build`, po ustawieniu w `.env` adresu, hasła i portów. Dane zostają w wolumenie `api-data`.

Gdy porty 80 i 443 zajmuje już nginx, daj aplikacji ścieżkę i port lokalny (`BASE_PATH=/krakow`, `HTTP_PORT=127.0.0.1:3200`), a w nginx dopisz:

```nginx
location ^~ /krakow {
    proxy_pass http://127.0.0.1:3200;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## Źródła

Opisy i zdjęcia: Wikipedia, Wikivoyage, Wikimedia Commons (CC BY-SA 4.0). Mapa: OpenStreetMap. Autorzy są na stronie `/zrodla`.
