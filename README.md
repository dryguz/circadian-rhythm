# Zegar wewnętrzny — rytm okołodobowy człowieka

Interaktywna strona (GitHub Pages) o rytmie okołodobowym: jak działa zegar biologiczny, jak różnią się ludzie (chronotypy, social jetlag), jak zegar zmienia się z wiekiem, co go nastawia i rozstraja, jak działa zmiana czasu i jak zaplanować lot przez strefy czasowe.

Każda teza na stronie ma przypis do recenzowanej pracy (PubMed: PMID + DOI). Schematy i symulacje są oznaczone na wykresach.

## Uruchomienie

Strona jest statyczna, bez kroku budowania.

- **GitHub Pages:** Settings → Pages → Source: *Deploy from a branch* → branch `main`, folder `/ (root)`.
- **Lokalnie:** moduły ES wymagają serwera HTTP (nie `file://`):

```bash
python3 -m http.server 8000
```

Następnie otwórz http://localhost:8000.

## Struktura

| Plik | Zawartość |
|---|---|
| `index.html` | treść i układ rozdziałów; przypisy jako `<sup class="cite" data-ref="klucz">` |
| `assets/js/refs.js` | bibliografia (klucz → autorzy, rok, tytuł, czasopismo, DOI, PMID, typ dowodu) |
| `assets/js/util.js` | SVG, formatowanie czasu, tooltipy, numeracja przypisów i bibliografia |
| `assets/js/clock.js` | tarcza doby: DLMO, minimum temperatury, kortyzol, strefa czuwania |
| `assets/js/twoprocess.js` | model dwuprocesowy (presja snu S i zegar C) |
| `assets/js/chronotype.js` | kalkulator MCTQ (MSF, MSFsc, social jetlag) i symulacja 100 osób |
| `assets/js/age.js` | chronotyp a wiek i płeć (Fischer i in. 2017) |
| `assets/js/light.js` | schemat krzywej odpowiedzi fazowej (światło, melatonina) i natężenia światła |
| `assets/js/sun.js` | wschody/zachody słońca w polskich miastach przy trzech reżimach czasu |
| `assets/js/jetlag.js` | planer lotu (reguły Eastman & Burgess 2009 i in.) |

Żeby dodać tezę: dopisz źródło do `refs.js`, a w tekście wstaw `<sup class="cite" data-ref="klucz"></sup>`. Numeracja i bibliografia generują się automatycznie w kolejności pierwszego użycia.
