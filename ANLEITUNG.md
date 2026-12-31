# Floorball Arena herausbringen

Fang mit Website und PC-Version an: Die kosten nichts und brauchen kein Store-Konto. Danach kommt Google Play, zum Schluss der App Store.

## Was du brauchst

| Wofür | Konto | Kosten | Dauer |
| --- | --- | --- | --- |
| Website, PC-Version und Bau der Apps | GitHub | gratis | etwa 1 Stunde |
| Android | Google Play Console | 25 US-Dollar, einmal | mindestens 14 Tage Test, dann Prüfung |
| iPhone und iPad | Apple Developer Program | 99 US-Dollar pro Jahr | einige Tage |

- **Alter:** Die Store-Konten gibt es erst ab 18. Bist du jünger, muss ein Elternteil das Konto auf seinen Namen anlegen.
- **Name und Adresse:** Mit Käufen im Spiel giltst du in der EU als Händler. Dann zeigen die Stores deinen Namen, deine Adresse, E-Mail und Telefonnummer öffentlich an. Dasselbe gilt für Name und Adresse im Impressum.
- **Steuern:** Einnahmen aus Käufen musst du versteuern, und du brauchst vielleicht ein Gewerbe. Frag vorher bei der WKO oder einer Steuerberatung.

Ein Mac ist nicht nötig. Die Apps werden auf Computern von GitHub gebaut.

## 1. Projekt zu GitHub bringen

1. Leg auf github.com ein Konto an.
2. Installiere **GitHub Desktop** auf deinem PC und melde dich an.
3. Entpack `Floorball-Arena-Projekt.zip`, zum Beispiel nach `Dokumente`.
4. In GitHub Desktop: **File → Add local repository**, den Ordner auswählen, dann auf **create a repository** klicken. Als Name `floorball-arena` eintragen.
5. **Publish repository** drücken und den Haken bei „Keep this code private“ **entfernen**. Nur bei einem öffentlichen Projekt sind Website und Download gratis. Der Code ist dann für alle sichtbar, kopieren darf ihn trotzdem niemand (siehe `LIZENZ.txt`).

**Einfacher:** Verbinde GitHub mit Claude und schreib mir, wie das Projekt heißt. Dann lade ich alles hoch und starte die Bauten für dich.

## 2. Deine Angaben eintragen

Öffne `angaben.json` und ersetze alles, wo **BITTE EINTRAGEN** steht. Daraus entstehen Impressum und Datenschutzerklärung. Solange etwas fehlt, werden keine fertigen Versionen gebaut. Danach in GitHub Desktop **Commit** und **Push** drücken.

## 3. Website und PC-Version

1. Auf GitHub im Projekt: **Settings → Pages → Source: GitHub Actions**.
2. **Releases → Create a new release → Tag `v1.0.0`** eingeben, dann **Publish release**.
3. Unter **Actions** siehst du, wie gebaut wird. Nach etwa 15 Minuten hängt das Windows-Programm an der Release, und die Website ist online unter `https://DEINNAME.github.io/floorball-arena/`.

Das Windows-Programm hat keine bezahlte Unterschrift. Windows zeigt deshalb am Anfang eine blaue Warnung, die Website erklärt sie. Ein Zertifikat kostet Geld und ist nicht nötig.

## 4. Android

**Schlüssel anlegen**

1. Öffne `werkzeuge/schluessel.html` auf deinem PC und erzeug den Schlüssel. Speichere Datei und Passwort an zwei sicheren Orten.
2. Auf GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Leg an: `ANDROID_SCHLUESSEL` (der lange Text) und `ANDROID_SCHLUESSEL_PASSWORT`.

**App bauen und testen**

3. **Actions → 1 Android-App → Run workflow**. Du bekommst zwei Dateien: eine Test-App zum direkten Installieren und eine für Google Play (`.aab`).
4. Probier die Test-App auf einem echten Handy aus, bevor du weitermachst.

**Google Play einrichten**

5. Konto auf play.google.com/console anlegen, dann **App erstellen**: Floorball Arena, Deutsch, Spiel, kostenlos.
6. Unter **Interner Test** die `.aab`-Datei hochladen.
7. Zahlungsprofil anlegen und die Artikel aus `store/texte/produkte.md` eintragen und aktivieren.
8. Dich selbst unter **Lizenztests** eintragen. Dann kannst du alle Käufe ausprobieren, ohne zu bezahlen.
9. Texte, Bilder und Fragebögen ausfüllen. Alles liegt fertig in `store/`.

**Pflichttest**

10. Mit einem neuen privaten Konto brauchst du einen **geschlossenen Test mit mindestens 12 Leuten, die 14 Tage am Stück angemeldet bleiben**. Lade lieber 15 bis 20 ein, zum Beispiel aus deinem Verein.
11. Danach **Produktionszugriff beantragen** und veröffentlichen.

## 5. iPhone und iPad

1. Beim **Apple Developer Program** anmelden.
2. In App Store Connect unter **Geschäftliches** den Vertrag für bezahlte Apps annehmen und Bank- und Steuerdaten eintragen. Ohne ihn funktionieren die Käufe nicht.
3. Auf developer.apple.com unter **Identifiers** die App-ID `at.floorballarena.spiel` anlegen.
4. In App Store Connect: **Apps → + → Neue App**. iOS, Floorball Arena, Deutsch, diese App-ID.
5. **Benutzer und Zugriff → Integrationen → App Store Connect API**: einen Schlüssel mit der Rolle **Admin** erzeugen und die `.p8`-Datei laden. Das geht nur einmal.
6. Auf GitHub vier Secrets anlegen: `APPLE_KEY` (ganzer Inhalt der `.p8`-Datei), `APPLE_KEY_ID`, `APPLE_ISSUER_ID` und `APPLE_TEAM_ID` (steht unter Membership).
7. **Actions → 2 iPhone- und iPad-App → Run workflow**. Die App landet in **TestFlight**. Probier sie dort auf deinem iPad aus.
8. Artikel aus `store/texte/produkte.md` anlegen. Bei der ersten Version musst du sie zusammen mit der App zur Prüfung einreichen.
9. Texte, Bilder und Hinweise aus `store/texte/app-store.md` einfügen und **Zur Prüfung einreichen**.

## 6. Neue Versionen

1. In `package.json` die Zahl bei `version` erhöhen, zum Beispiel auf `1.0.1`. Commit und Push.
2. Eine neue Release mit dem Tag `v1.0.1` anlegen. Alle Fassungen werden gebaut, die Website wird erneuert, und das PC-Spiel aktualisiert sich selbst.
3. Bei Google die neue `.aab` hochladen, bei Apple die neue Version einreichen.

Sobald das Spiel in den Stores ist, trag die Links unter `googlePlay` und `appStore` in `angaben.json` ein. Dann erscheinen sie auf der Website.

## Gut zu wissen

- **Käufe:** Echtes Geld und Arena-Punkte kaufen nur Dinge, die man vorher genau sieht. Zufalls-Packs gibt es nur für erspielte Münzen. Bezahlte Zufalls-Packs würden in Europa die Altersstufe PEGI 16 bedeuten.
- **Ligen:** Die Namen sind nur leicht geändert. Eine Liga könnte sich trotzdem beschweren. Ganz sicher wärst du mit frei erfundenen Namen.
- **Online-Modus:** Er braucht den kleinen Server aus dem Ordner `server`. Wie du ihn einschaltest, steht im nächsten Abschnitt. Solange bei `server` in `angaben.json` nichts steht, ist der Modus ausgeblendet.
- **Geheim halten:** Schlüsseldateien und Passwörter gehören nie ins Projekt und nie in einen Chat, auch nicht zu mir.

## Online-Server

Der Server liegt im Ordner `server` und läuft gratis bei Cloudflare. Er verbindet nur die Geräte und speichert nichts.

1. Leg auf dash.cloudflare.com ein kostenloses Konto an. Eine Zahlungsart brauchst du nicht.
2. Öffne **Workers & Pages → Create application → Import a repository** und verbinde GitHub mit der Organisation `floorball-arena`.
3. Wähl das Projekt `floorball-arena.github.io`. Als Name trägst du `floorball-online` ein, bei **Root directory** (oder **Path**) `server`. Der Deploy-Befehl bleibt `npx wrangler deploy`.
4. Klick auf **Deploy**. Danach zeigt Cloudflare eine Adresse wie `floorball-online.DEINNAME.workers.dev`.
5. Trag diese Adresse in `angaben.json` bei `server` ein und bring eine neue Version heraus.

Der Gratis-Tarif reicht nach meiner Schätzung für etwa 80 Online-Matches am Tag. Ist er aufgebraucht, geht Online bis Mitternacht (UTC) nicht. Kosten entstehen dabei keine.
