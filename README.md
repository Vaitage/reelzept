# Reelzept

Android-App: Rezepte aus geteilten Instagram- und Facebook-Beiträgen und von Internetseiten als Text speichern und die Zutaten an Bring schicken.

- **Installieren:** `download/reelzept.apk` auf dem Handy öffnen (ab Android 8).
- **Updates:** Die App liest `download/version.json` aus diesem Repo und bietet neue Versionen selbst an.
- **Neue Version:** `VERSION` anpassen (Name, fortlaufende Nummer, Hinweistext), `build.sh` ausführen, `download/` pushen.
- **Signatur:** Jede Version muss mit demselben Schlüssel signiert sein. Er gehört nicht in dieses Repo.

Reels, in denen das Rezept nur gesagt wird, wertet auf Wunsch Google Gemini aus. Der eigene API-Schlüssel wird in der App eingetragen und nur auf dem Handy gespeichert.

Aufbau: `app/java` Android-Teil, `app/assets` Oberfläche und Rezepterkennung, `test` Tests.

Die Bring-Anbindung nutzt eine nicht offiziell dokumentierte Schnittstelle nach dem Vorbild von [bring-api](https://github.com/miaucl/bring-api) (MIT).

Schrift im Design „Blümchenwiese“: [Fredoka](https://github.com/hafontia/Fredoka-One), SIL Open Font License 1.1 (`art/Fredoka-OFL`).
