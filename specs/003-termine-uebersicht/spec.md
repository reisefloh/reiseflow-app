# Feature Specification: Termine-Übersicht

**Feature Branch**: `003-termine-uebersicht`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "Funktion „Alle Termine“ als chronologische Übersicht/Kalender planen"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Alle Termine chronologisch überblicken (Priority: P1)

Als Fachleitung möchte ich alle Termine des aktiven Durchgangs in einer gemeinsamen chronologischen Übersicht sehen, damit ich unabhängig von der zugeordneten Person den nächsten Besuch und die weitere Terminfolge erfassen kann.

**Why this priority**: Die bestehende Terminliste ist nach Personen organisiert. Eine chronologische Gesamtsicht schließt diese Lücke und ergänzt „Als Nächstes“, ohne dessen kompakte Vorschau zu ersetzen.

**Independent Test**: Im aktiven Durchgang Termine für mehrere Personen und Status anlegen, „Alle Termine“ öffnen und prüfen, dass sie gemeinsam nach Datum und Uhrzeit sortiert erscheinen.

**Acceptance Scenarios**:

1. **Given** der aktive Durchgang enthält Termine für mehrere Personen, **When** die Fachleitung „Alle Termine“ öffnet, **Then** sieht sie die Termine gemeinsam in chronologischer Reihenfolge.
2. **Given** zwei Termine liegen am selben Tag, **When** die Übersicht angezeigt wird, **Then** stehen sie nach ihrer Startzeit geordnet.
3. **Given** ein Termin gehört zu einer Person, **When** die Fachleitung den Termin auswählt, **Then** öffnet sich dessen bestehende Detailansicht.
4. **Given** es gibt keine Termine im aktiven Durchgang, **When** die Fachleitung die Übersicht öffnet, **Then** wird ein verständlicher Leerzustand mit einem passenden Hinweis zum Anlegen oder Importieren angezeigt.

### User Story 2 - Heute und den Terminstatus schnell erkennen (Priority: P2)

Als Fachleitung möchte ich erkennen, welche Termine heute stattfinden und welche noch geplant sind, damit ich die Übersicht für die Tagesplanung nutzen kann.

**Why this priority**: Die heutige Hervorhebung unterstützt den direkten Tagesgebrauch, während die Gesamtliste bereits unabhängig davon nützlich ist.

**Independent Test**: Termine für heute und andere Tage sowie geplante und bereits erledigte Termine anzeigen und ihre Tages- und Statuskennzeichnung prüfen.

**Acceptance Scenarios**:

1. **Given** die Übersicht enthält einen Termin für heute, **When** die Fachleitung die Liste betrachtet, **Then** ist der heutige Termin dezent hervorgehoben und zusätzlich mit „Heute“ gekennzeichnet.
2. **Given** ein Termin ist geplant oder erledigt, **When** die Fachleitung ihn in der Übersicht betrachtet, **Then** ist sein Status verständlich und nicht allein durch Farbe erkennbar.

## Edge Cases

- Termine ohne zugeordnete Person bleiben sichtbar und werden mit einer allgemeinen Bezeichnung dargestellt.
- Termine ohne Startzeit werden innerhalb ihres Tages eindeutig eingeordnet und ohne erfundene Uhrzeit angezeigt.
- Wenn ein Durchgang keine Termine enthält, bleibt die Übersicht erreichbar und zeigt den beschriebenen Leerzustand.
- Die Übersicht zeigt nur Termine des aktiven Durchgangs; beim Wechsel des Durchgangs werden die dazugehörigen Termine angezeigt.
- Am selben Tag liegende Termine mit identischer Startzeit erhalten eine stabile Reihenfolge.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Die App MUST im aktiven Durchgang jederzeit einen klar benannten Zugang „Alle Termine“ zur Gesamtsicht anbieten. Wenn „Als Nächstes“ angezeigt wird, MUST auch dort ein Zugang zur Gesamtsicht vorhanden sein.
- **FR-002**: Die App MUST in der Gesamtsicht alle Termine des aktiven Durchgangs gemeinsam und aufsteigend nach Datum und Startzeit anzeigen, unabhängig von der zugeordneten Person.
- **FR-003**: Die App MUST pro Termin mindestens Datum, Startzeit sofern vorhanden, Person sofern zugeordnet und Terminstatus anzeigen.
- **FR-004**: Die App MUST es ermöglichen, aus der Übersicht die bestehende Detailansicht eines Termins zu öffnen.
- **FR-005**: Die App MUST Termine des heutigen Tages visuell dezent und zusätzlich durch die Beschriftung „Heute“ hervorheben.
- **FR-006**: Die App MUST geplante und erledigte Termine mit verständlichen Textkennzeichnungen unterscheiden.
- **FR-007**: Die App MUST einen verständlichen Leerzustand anzeigen, wenn der aktive Durchgang keine Termine enthält.
- **FR-008**: Die App MUST unzugeordnete Termine und Termine ohne Startzeit anzeigen, ohne fehlende Angaben zu erfinden oder den Termin aus der Übersicht auszuschließen.
- **FR-009**: Die App MUST die Übersicht beim Wechsel des aktiven Durchgangs auf dessen Termine umstellen.
- **FR-010**: Die App MUST die bestehende „Als Nächstes“-Karte als kompakte Vorschau beibehalten; die Gesamtsicht darf sie nicht ersetzen.

### Key Entities

- **Termin**: Ein Besuch im bestehenden Durchgang mit Datum, optionaler Startzeit, optional zugeordneter Person und Status.
- **Durchgang**: Der aktive Arbeitsbereich, der die Personen und Termine für die Übersicht begrenzt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Fachleitungen können von „Als Nächstes“ aus mit höchstens einem weiteren Schritt die Gesamtsicht öffnen.
- **SC-002**: 100 % der Termine des aktiven Durchgangs werden in der Gesamtsicht berücksichtigt, auch wenn keine Person zugeordnet ist oder eine Startzeit fehlt.
- **SC-003**: In einer Übersicht mit mindestens 20 Terminen sind Termine nach Datum und Startzeit korrekt geordnet.
- **SC-004**: Nutzende können Termine von heute und deren Status ohne alleinige Abhängigkeit von Farbe erkennen.

## Assumptions

- Die Gesamtsicht ist in der ersten Version eine chronologische Liste; eine Monats-/Wochenkalenderdarstellung, Filter und Export sind nicht Teil dieses Umfangs.
- Die Gesamtsicht gehört zum bestehenden Durchgangsbereich und benötigt keine neue globale Navigation oder separate Seite.
- Die Übersicht umfasst alle bestehenden Termine des aktiven Durchgangs einschließlich geplanter und bereits erledigter Termine.
- Die heutige Hervorhebung gilt für den lokalen Kalendertag der Nutzerin oder des Nutzers.
- Bestehende Termin- und Durchgangsdaten sowie deren Detailansichten bleiben maßgeblich; die Funktion führt keine neue Terminart ein.
