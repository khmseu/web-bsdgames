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
| REQ-002 | Die vollstaendige globale Git-Konfiguration soll im Projekt-Devcontainer dauerhaft verfuegbar sein. | Nutzerangabe | beauftragt | Nutzer-Klaerung in aktueller Unterhaltung; KP-003 |

## Aktuelle Entscheidungen

| ID | Entscheidung | Status | Begruendung und Quelle |
| --- | --- | --- | --- |
| DEC-001 | Node-24-Image auf Debian Bookworm, Debian-Werkzeuge per APT, Vue- und ESLint-Erweiterungen; TypeScript und Vue projektlokal. | Umsetzung | Konkrete Ausgestaltung von REQ-001; KP-001 |
| DEC-002 | Host-`~/.gitconfig` schreibgeschuetzt unter `/home/node/.gitconfig` einbinden, einschliesslich Credential-Helper-Einstellungen. | umgesetzt in Konfiguration; Laufzeit offen | Nutzer waehlte volle Konfiguration und dauerhafte Verfuegbarkeit; KP-003 |

## Offene Fragen, Widersprueche und Risiken

- Q-001: Konkrete Projektabhaengigkeiten und gewuenschte Debian-/Node-Versionen wurden nicht genannt; die gewaehlten Versionen koennen spaeter angepasst werden.

## Arbeitsstand und Nachweise

- Konfiguration: [Dockerfile](../.devcontainer/Dockerfile), [devcontainer.json](../.devcontainer/devcontainer.json) und [Bedienhinweise](../.devcontainer/README.md).
- Geprueft am 2026-12-28: Docker-Image erfolgreich gebaut; Debian 12, Node.js
  24, npm, ausgewaehlte Paketierungswerkzeuge und sudo als `node` im Container
  geprueft. `devcontainer.json` wurde als JSON und auf zentrale Einstellungen
  geprueft. Einzelheiten: KP-002.
- Git-Konfiguration: Mount in [devcontainer.json](../.devcontainer/devcontainer.json)
  hinzugefuegt. Der Host muss `~/.gitconfig` bereitstellen; die Containerlaufzeit
  und Credential-Helper wurden noch nicht geprueft. Einzelheiten: KP-003.
- Nicht geprueft: Oeffnen in VS Code, Installation der Erweiterungen und ein
  konkreter Vue-/TypeScript-Projektbuild.

## Naechste Schritte

- Container in VS Code oeffnen; Projektabhaengigkeiten bei Bedarf im jeweiligen Projekt verwalten.

## Einstieg fuer Folgechat

> Arbeite in `/bigdata/KAI/projects/bsdgames`. Lies zuerst geltende Projektanweisungen, diesen Wissensstand und die relevanten Eintraege im [Kontextprotokoll](./Kontextprotokoll.md). Pruefe Aussagen anhand der Artefakte und halte beide Sichten aktuell.
