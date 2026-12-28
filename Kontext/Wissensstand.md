# Wissensstand

## Pflege und Abdeckung

- Projekt und Projektordner: bsdgames, `/bigdata/KAI/projects/bsdgames`
- Letzte inhaltliche Aktualisierung: 2026-12-28
- Quellen: aktuelle Unterhaltung und Projektdateien; siehe [Kontextprotokoll](./Kontextprotokoll.md).
- Nicht beruecksichtigt: fruehere Unterhaltungen; bisher keine Historie rekonstruiert.

## Auftrag und Ziel

Eine Debian-Entwicklungsumgebung fuer Debian-Paketierung und Node.js-/TypeScript-/Vue-Entwicklung bereitstellen.

## Rahmenbedingungen und Wissenslandkarte

- Projektordner ist die Ablagegrenze. Der vorhandene Einstieg ist [bsdgames.code-workspace](../bsdgames.code-workspace).
- Containerkonfiguration und Bedienhinweise: [.devcontainer](../.devcontainer/).

## Anforderungen und Spezifikationsstand

| ID | Anforderung | Erkenntnisstatus | Abstimmung | Quelle |
| --- | --- | --- | --- | --- |
| REQ-001 | Debian-Devcontainer mit ueblichen Paketierungs- und Entwicklungswerkzeugen sowie Node.js-/TypeScript-/Vue-Unterstuetzung. | Nutzerangabe | beauftragt | Aktuelle Unterhaltung; KP-001 |
| REQ-002 | Die vollstaendige globale Git-Konfiguration soll im Projekt-Devcontainer dauerhaft verfuegbar sein. | Nutzerangabe | beauftragt | Nutzer-Klaerung in frueherer Unterhaltung; KP-003, KP-005 |
| REQ-003 | Git soll im Devcontainer zugaenglich sein. | Nutzerangabe | beauftragt | Aktuelle Unterhaltung vom 2026-12-28; KP-004 |

## Aktuelle Entscheidungen

| ID | Entscheidung | Status | Begruendung und Quelle |
| --- | --- | --- | --- |
| DEC-001 | Node-24-Image auf Debian Bookworm, Debian-Werkzeuge per APT, Vue- und ESLint-Erweiterungen; TypeScript und Vue projektlokal. | Umsetzung | Konkrete Ausgestaltung von REQ-001; KP-001 |
| DEC-002 | Host-`~/.gitconfig` schreibgeschuetzt unter `/home/node/.gitconfig` einbinden. | ersetzt durch DEC-003 | Frueherer Ansatz in KP-003; Konflikt mit schreibbarem Credential-Helper in KP-005 |
| DEC-003 | Host-`~/.gitconfig` schreibgeschuetzt separat einbinden und durch die schreibbare globale Containerdatei einlesen. | umgesetzt; VS-Code-Weitergabe offen | REQ-002 und REQ-003, KP-005 |

## Offene Fragen, Widersprueche und Risiken

- Q-001: Konkrete Projektabhaengigkeiten und gewuenschte Debian-/Node-Versionen wurden nicht genannt; die gewaehlten Versionen koennen spaeter angepasst werden.
- Q-002: VS-Code-Credential-Weitergabe und authentifizierter Schreibzugriff
  wurden noch nicht im laufenden Devcontainer geprueft. Host-spezifische Pfade
  in der Git-Konfiguration koennen zusaetzliche Einrichtung erfordern.

## Arbeitsstand und Nachweise

- Konfiguration: [Dockerfile](../.devcontainer/Dockerfile), [devcontainer.json](../.devcontainer/devcontainer.json) und [Bedienhinweise](../.devcontainer/README.md).
- Geprueft am 2026-12-28: Docker-Image erfolgreich gebaut; Debian 12, Node.js
  24, npm, ausgewaehlte Paketierungswerkzeuge und sudo als `node` im Container
  geprueft. `devcontainer.json` wurde als JSON und auf zentrale Einstellungen
  geprueft. Einzelheiten: KP-002.
- Git: [devcontainer.json](../.devcontainer/devcontainer.json) bindet die
  Host-Git-Konfiguration separat schreibgeschuetzt ein; der
  [Dockerfile](../.devcontainer/Dockerfile) bindet sie in Git ein. Ein
  Docker-Test bestaetigte Host-Einstellungen, einen schreibbaren globalen
  Credential-Helper und lesenden Zugriff auf `origin`. VS-Code-Integration und
  authentifizierte Schreibzugriffe wurden nicht geprueft. Einzelheiten: KP-005.
- Nicht geprueft: Oeffnen in VS Code, Installation der Erweiterungen und ein
  konkreter Vue-/TypeScript-Projektbuild.

## Naechste Schritte

- Container in VS Code oeffnen; Projektabhaengigkeiten bei Bedarf im jeweiligen Projekt verwalten.
- Container neu bauen und Git-Authentifizierung in VS Code pruefen.

## Einstieg fuer Folgechat

> Arbeite in `/bigdata/KAI/projects/bsdgames`. Lies zuerst geltende Projektanweisungen, diesen Wissensstand und die relevanten Eintraege im [Kontextprotokoll](./Kontextprotokoll.md). Pruefe Aussagen anhand der Artefakte und halte beide Sichten aktuell.
