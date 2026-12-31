# Rejtőszín
TV + telefonos rejtőzködős társasjáték, 3+ játékos.

## Kipróbálás gépen (demo mód)
    python3 -m http.server 8000
Nyisd meg: http://localhost:8000 , majd a "nyiss játékost új fülön" linkkel legalább 3 játékost.

## Élesítés
1. console.firebase.google.com → Add project (Analytics nem kell).
2. Build → Authentication → Sign-in method → Anonymous: Enable.
3. Build → Realtime Database → Create database (europe-west1), locked mode.
4. Rules fül: másold be a database.rules.json tartalmát → Publish.
5. Project settings → Your apps → Web app: a configot másold a config.js-be (databaseURL is legyen benne).
6. GitHub: új repo, töltsd fel az összes fájlt. Settings → Pages → Deploy from a branch → main / root.
7. A TV böngészőjében nyisd meg a Pages címet, a telefonokkal olvasd be a QR-kódot.

A Firebase config nem titkos, mehet a publikus repóba; a védelmet a szabályok adják.

## Speciális témák
A TV kezdőképernyőjén szerkeszthetők. Másik eszközről (pl. laptop): nyisd meg az oldalt, „Speciális témák”, és írd be a TV-n látható témakódot.
A kód ismeretében bárki szerkesztheti a témákat, ezért ne oszd meg nyilvánosan.

## Szabályok / pontozás
- Lebukott, rossz tipp: a többiek +2.
- Lebukott, jó tipp: kaméleon +1.
- Megúszta (holtverseny is): kaméleon +2, jó tippért még +1.
