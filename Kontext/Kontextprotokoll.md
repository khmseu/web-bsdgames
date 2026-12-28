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
| SRC-004 | Aktuelle Unterhaltung, Sitzung 64e97963-f531-4aee-b113-0acdd7a0cd02 | 2026-12-28: Git-Zugriff aus dem Devcontainer | Authentifizierter Schreibzugriff nicht spezifiziert |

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

### KP-004 - Git-Zugriff im Devcontainer

- Dokumentiert und Ereignisdatum: 2026-12-28
- Erfassungsart: laufend dokumentiert
- Quellen: SRC-004; [.devcontainer/devcontainer.json](../.devcontainer/devcontainer.json),
  [.devcontainer/Dockerfile](../.devcontainer/Dockerfile); lokaler Docker-Test
- Zugehoerig: REQ-002, REQ-003, DEC-002, Q-002; aktualisiert den Befund aus KP-003

Der Nutzer moechte Git aus dem Devcontainer verwenden. Die vorgefundene,
gegenueber Git geaenderte Containerkonfiguration enthaelt keine Host-Mounts;
Grund und Auswirkungen auf den frueheren Wunsch nach der gesamten globalen
Git-Konfiguration sind nicht ueberliefert. Diese Aenderung wurde beibehalten.
Das vorhandene Image enthaelt Git. Ein Docker-Lauf als `node` mit eingebundenem
Workspace bestaetigte `git status` und `git ls-remote origin HEAD` ohne
interaktive Authentifizierung. Der Test belegt weder VS-Code-Credential-
Weitergabe noch authentifizierte Schreibberechtigung. Die Bedienhinweise
wurden an die aktuelle Mount-Konfiguration angepasst.

### KP-005 - Host-Git-Konfiguration und Credential-Weitergabe

- Dokumentiert und Ereignisdatum: 2026-12-28
- Erfassungsart: laufend dokumentiert
- Quellen: SRC-004; [.devcontainer](../.devcontainer/); lokale Docker- und
  VS-Code-Erweiterungspruefung
- Zugehoerig: REQ-002, REQ-003, DEC-003, Q-002; ersetzt den Ansatz aus KP-003

Der Nutzer beanstandete, dass zuvor nur Bedienhinweise geaendert wurden. Die
installierte VS-Code-Dev-Containers-Erweiterung konfiguriert ihren Git-
Credential-Helper standardmaessig in der globalen Git-Konfiguration des
Containers. Ein direkter schreibgeschuetzter Mount auf diese Datei wuerde
dies verhindern. Deshalb wird die Hostdatei nun separat schreibgeschuetzt
eingebunden und ueber die globale Git-Konfiguration eingelesen. Die globale
Containerdatei bleibt fuer den VS-Code-Helper schreibbar; SSH-Schluessel werden
nicht eingebunden. Die Hostdatei muss existieren.

Der Docker-Build war erfolgreich. Ein Test des neu gebauten Images als `node`
bestaetigte das Einlesen einer Hosteinstellung, das Schreiben eines globalen
Credential-Helpers, Repositoryzugriff und nichtinteraktiven lesenden Zugriff
auf `origin`; die Hostdatei blieb unveraendert. Ein echter VS-Code-Start und
authentifizierter Schreibzugriff wurden nicht geprueft.
