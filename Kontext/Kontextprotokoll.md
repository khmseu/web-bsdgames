# Kontextprotokoll

## Zweck und Abdeckung

Aktuelle Sicht: [Wissensstand](./Wissensstand.md). Dokumentation begonnen am
2026-12-28. Erfasst ist die aktuelle Unterhaltung; fruehere Gespraeche und
eine weitergehende Projekthistorie wurden nicht rekonstruiert.

## Quellenverzeichnis

| Quellen-ID | Quelle | Stand und Umfang | Grenzen |
| --- | --- | --- | --- |
| SRC-001 | Aktuelle Unterhaltung, Sitzung a6295d78-2c8d-419a-a6c4-ae631a31c9d1 | Nutzerauftrag vom 2026-12-28 | Keine fruehere Historie |
| SRC-002 | [Workspace](../bsdgames.code-workspace) und [.devcontainer](../.devcontainer/) | Projektdateien am 2026-12-28 | Keine Aussage ueber fruehere Projektstaende |
| SRC-003 | Aktuelle Unterhaltung, Nutzer-Klaerung | 2026-12-28: gesamte globale Git-Konfiguration dauerhaft verfuegbar machen | Laufende Unterhaltung; keine fruehere Historie |

## Eintraege

### KP-001 - Debian-Entwicklungscontainer

- Dokumentiert und Ereignisdatum: 2026-12-28
- Erfassungsart: laufend dokumentiert
- Quellen: SRC-001, SRC-002
- Zugehoerig: REQ-001, DEC-001, Q-001

#### Ausgangslage und Nutzerperspektive

Der Nutzer beauftragt einen Debian-Devcontainer mit ueblichen Debian-Paketierungs-
und Entwicklungswerkzeugen sowie Unterstuetzung fuer Node.js, TypeScript und Vue.
Ein weitergehendes Motiv oder Versionen wurden nicht genannt.

#### Ergebnis und Begruendung

Als konkrete Umsetzung wurde ein Node-24-Image auf Debian Bookworm mit APT-
Paketierungswerkzeugen und VS-Code-Erweiterungen gewaehlt. JavaScript-Projekte
verwalten TypeScript und Vue lokal; es wurde keine globale Installation verlangt.
Weitere Alternativen oder eine ausdrueckliche Versionsentscheidung sind nicht
ueberliefert. Die Containerdateien und ihre Nutzungsanleitung stehen unter
[.devcontainer](../.devcontainer/).

#### Unsicherheiten und naechster Schritt

Siehe Q-001 im Wissensstand. Container-Build und ausgewaehlte Werkzeuge sollen
geprueft werden; anschliessend kann der Nutzer den Workspace im Container oeffnen.

### KP-002 - Containerpruefung

- Dokumentiert und Ereignisdatum: 2026-12-28
- Erfassungsart: laufend dokumentiert
- Quellen: lokaler Docker-Build und Laufzeitpruefung in dieser Sitzung; SRC-002
- Zugehoerig: REQ-001, DEC-001; praezisiert KP-001

Der Docker-Build war erfolgreich. Ein Lauf als `node` bestaetigte Debian 12,
Node.js 24.24.0, npm 11.21.3, `gcc`, `make`, `dpkg-buildpackage`, `debuild`,
`dh`, `dh_make`, `fakeroot`, `lintian`, `quilt`, `equivs-build`, `git` und
passwortloses sudo. Die Devcontainer-Konfiguration wurde als JSON und auf
zentrale Einstellungen geprueft. VS Code, die Installation der Erweiterungen
und ein konkreter Vue-/TypeScript-Projektbuild wurden nicht geprueft.

### KP-003 - Globale Git-Konfiguration im Devcontainer

- Dokumentiert und Ereignisdatum: 2026-12-28
- Erfassungsart: laufend dokumentiert
- Quellen: SRC-003; [.devcontainer/devcontainer.json](../.devcontainer/devcontainer.json),
  [.devcontainer/README.md](../.devcontainer/README.md)
- Zugehoerig: REQ-002, DEC-002

Der Nutzer waehlte ausdruecklich die vollstaendige globale Git-Konfiguration,
einschliesslich Credential-Helper-Einstellungen, und wuenschte dauerhafte
Verfuegbarkeit im Projekt-Devcontainer. Da kein bsdgames-Container lief, wurde
die Hostdatei `~/.gitconfig` fuer kuenftige Containerstarts schreibgeschuetzt
nach `/home/node/.gitconfig` eingebunden. Damit werden Einstellungen verfuegbar,
ohne die Datei in das Repository zu kopieren. Der Container und das Verhalten
der Credential-Helper wurden in dieser Sitzung nicht gestartet oder getestet;
der Host muss die Konfigurationsdatei bereitstellen.
