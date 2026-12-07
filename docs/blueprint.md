# Timmy: spelblauwdruk en PR-afspraken

## Waar Timmy voor staat

Timmy is een oorspronkelijk 2D-platformspel over ontdekken en routes vinden. De speler verzamelt gekleurde sleutels, opent sloten, verkent verbonden kamers en gebruikt gevonden gereedschap om verder te komen. Deuren hebben geen zichtbare nummers: de speler ontdekt zelf welke ruimtes bij elkaar horen.

De uitgangspunten:

- Verkennen en uitproberen zijn leuker dan codes onthouden.
- Uitdagingen zijn eerlijk: een nodig gereedschap ligt eerder in hetzelfde level; geheime plekken zijn optioneel.
- De besturing en spelregels zijn helder op computer, telefoon en met een controller.
- Timmy, de muziek, geluiden en levels zijn eigen werk. Gebruik geen namen, personages, afbeeldingen, muziek of levels uit andere spellen.

## De basis van het spel

- De wereldkaart laat je zelf kiezen welk level je speelt; alle levels zijn vanaf het begin open.
- De kaart vertelt een doorlopende, tweetalige zoektocht naar de vuurtorenlens en benoemt de oude landen en winderige hooglanden. Verhaalhints per level zijn los te begrijpen, zodat levels binnen een regio in elke volgorde speelbaar blijven.
- De wereldkaart laat voortgang ook zonder tekst zien: bij behaalde levels brandt de mijnlamp en draaien de molen en fabrieksmachine; na alle levels schijnt de vuurtoren weer.
- Verhaalaanwijzingen in levels zijn kort en schaars: gebruik waar mogelijk bestaande robot-hints en vermijd verplichte gesprekken of lange dialogen.
- Drie optionele dagboekpagina’s liggen in geheime plekken; gevonden pagina’s zijn later terug te lezen en gaan mee met savegames.
- Elk level bestaat uit verbonden kamers. Je kunt erin springen, klimmen, glijden of kruipen, vallen, vijanden ontwijken of verslaan en edelstenen verzamelen. Op open plekken draait Timmy zijn hoofd en ogen om omhoog of omlaag te kijken; de camera beweegt daarbij maximaal vier tegels en blijft binnen de kamer. Bij lang stilstaan gaat Timmy zitten.
- Sleutels blijven bij je tijdens het level. Deurverbindingen blijven in de leveldata genummerd, maar cijfers zijn niet zichtbaar op de deuren.
- Timmy heeft drie hartjes. Vijanden en vallende ijspegels kosten een hartje. Stekels kosten er direct één en daarna één per halve seconde van onafgebroken contact. Een val in een put kost een hartje; na een korte shake en melding keer je terug naar het checkpoint. Na verlies van alle hartjes keer je ook terug; sleutels en edelstenen blijven behouden.
- De paraplu, grijphaak en zaklamp openen verschillende routes. Elk level is speelbaar met alleen het gereedschap dat je daarin kunt vinden.
- Geheime plekken en verborgen inhoud zijn extra's. Een level heeft hooguit drie geheime plekken.
- Voortgang wordt lokaal bewaard. Savegames kunnen apart worden gekopieerd, gedownload en geïmporteerd.

## Levelontwerp: knus, met hoogte die je gebruikt

- Ieder level heeft een eigen opbouw en charme. Herhaal geen vast patroon tussen levels, zoals drie sloten achter elkaar aan het eind; verdeel sloten, sleutels en hendels over verschillende routes.
- Hoogte is welkom, maar alleen als je die kunt gebruiken: plateaus, trappen van richels, ladders, touwen, liften en gangen boven elkaar, soms bijna een doolhof. Vermijd hoge, kale, lege binnenruimtes.
- Binnenruimtes zijn knus, zoals de gangen in klassieke platformspellen: het plafond ligt een paar tegels boven het hoogste punt dat je kunt bereiken. Is een kamer lager dan het beeld, dan vult de wand van rots of hout de rest van het scherm; de camera blijft binnen de kamer.
- Vul onbereikbare lucht alleen van het plafond omlaag op: zo ontstaat nooit een nieuwe vloer waarmee je een uitdaging overslaat. `npm run check` moet daarna evenveel cellen bereikbaar vinden als ervoor.
- Buiten mag de lucht open blijven, maar ook daar horen hoogteverschillen bij de route: heuvels, bomen, eilanden en plateaus.

## Technische basis

- De website is gewone HTML, CSS en JavaScript met canvas; er zijn geen runtime-afhankelijkheden of externe afbeeldingen. De pixelwereld wordt in code getekend.
- De simulatie gebruikt een vaste stap van 60 keer per seconde. Rendering gebruikt interpolatie; `render()` verandert de speltoestand niet.
- `js/levels.js` is de bron voor levels. De SVG-plattegronden in `docs/level-maps/` zijn gegenereerd: voer na wijzigingen aan levels `npm run maps` uit.
- Spelersteksten zijn tweetalig Engels en Nederlands en lopen via `T("English", "Nederlands")` in `js/i18n.js`.
- De website werkt offline. Android, Chrome en Linux verpakken dezelfde spelbestanden; platformcode blijft zo klein mogelijk.
- De werkafspraken en bestandskaart staan in [`AGENTS.md`](../AGENTS.md); leveltekens en checks staan in [`README.md`](../README.md).
- Store copy, categorieën en artwork voor Android, Chrome en Linux staan in [`store-listings.md`](store-listings.md).

## Wat hoort bij een pull request

Een PR beschrijft wat er verandert, waarom, hoe het is gecontroleerd en welke bekende beperkingen er zijn. Houd wijzigingen gericht en commit geen geheimen, lokale builds of niet-gerelateerde bestanden.

### Tests en handmatige controle

- Levelwijzigingen: `npm run check`; voer bij wijzigingen aan levelroutes ook `ORDERED=1 npm run check` uit.
- Controleer de passende build voor gewijzigde onderdelen, bijvoorbeeld `npm run build` of `npm run build:chrome`. De Android-, Chrome- en Linux-workflows controleren hun eigen pakket.
- Speel zichtbare of interactieve wijzigingen in de browser na. Controleer minimaal een desktopformaat en 740×360; controleer ook een staand telefoonscherm als de lay-out dat raakt.
- Controleer Engels en Nederlands als tekst, taalkeuze of tekstopmaak verandert. De browserconsole hoort geen fouten te tonen.
- Verhoog bij wijzigingen aan de spelbestanden `CACHE` in `sw.js` en `GAME_VERSION` in `js/settings.js` samen. Houd ook kopieerbestanden en workflow-paden bij wanneer nieuwe spelbestanden nodig zijn.

### Screenshots

- Voeg bij een PR met een zichtbare of gameplaywijziging minstens één screenshot van het resultaat toe aan `docs/screenshots/` en link die in de PR-beschrijving.
- Bij wijzigingen aan een bestaande schermindeling: toon de relevante desktop- en telefoonweergave. Bij gewijzigde vertaalde tekst: toon de relevante talen wanneer dat nodig is om de opmaak te beoordelen.
- Screenshots moeten de echte game tonen, met genoeg context om de verandering te begrijpen. Gebruik voor animaties of timing daarnaast een korte toelichting of opname; een screenshot alleen bewijst geen tijdsverloop.
- Voor documentatie- of infrastructuurwijzigingen zonder zichtbaar spelresultaat zijn screenshots niet nodig.

### PR-beschrijving

Gebruik bijvoorbeeld deze indeling:

```text
## Wat verandert er?
## Controle
## Screenshots
```

Alle wijzigingen gaan via een branch en PR; push niet rechtstreeks naar `main`. Laat de eigenaar de PR beoordelen en mergen.

### Reviewopmerkingen (ook Tessl en andere AI-reviews)

- Behandel elke geautomatiseerde of menselijke reviewopmerking als een hypothese, niet als een opdracht om die blind te accepteren of af te wijzen.
- Volg de claim terug naar de huidige code en reproduceer gedrag of risico waar dat praktisch kan.
- Los geldige, passende bevindingen gericht op met de kleinste betrouwbare wijziging en een controle die het probleem aantoont.
- Is een bevinding onjuist of niet van toepassing, reageer dan met het concrete codepad of testbewijs; negeer de opmerking niet stilzwijgend en doe geen speculatieve wijzigingen.
- Houd review-fixes bij het probleem en het gedrag dat de PR wijzigt.

Dit volgt de kritische reviewaanpak uit de [TripScouts-blauwdruk](https://github.com/w3nl/tripscouts/blob/main/docs/blueprint.md), aangepast aan Timmy's eigen werkwijze.
