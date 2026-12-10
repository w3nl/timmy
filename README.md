# Timmy

Een platformspel in de browser. Je helpt **Timmy**, een ontdekkingsreiziger met een oranje muts, een groene jas en een gele rugzak. Je zoekt **sleutels**, opent **sloten** van dezelfde kleur en gaat door **deuren** naar andere ruimtes. Codes hoef je niet te onthouden.

**Het verhaal:** een vreemde storm vol as heeft de vuurtoren in de Zonnige Baai gedoofd. Timmy gaat op pad om hem weer aan te steken en om uit te zoeken waar die asstorm vandaan kwam. Het spoor loopt via de lens uit de speelgoedfabriek, een sterrenkaart, de suikerklok en het zeemonster naar een vulkaan ver in het zuiden, waar een lavareus wakker is geworden. Een nieuw spel begint met een korte **intro**: de storm, de vuurtoren die uitgaat en Timmy die op pad gaat (overslaan kan altijd; bij Timmy's huis op de wereldkaart zie je hem nog eens). Wie de lavareus verslaat, krijgt een **eindscène**: de vulkaan valt stil, het zeemonster brengt Timmy naar huis en de vuurtoren schijnt weer, met daarna wat je van alles hebt gevonden. Zie [`docs/story.md`](docs/story.md) voor de hele verhaallijn en [`docs/statistics.md`](docs/statistics.md) voor het spel in cijfers (24 levels, 110 kamers, 4000 edelstenen, 72 geheime plekken; bijwerken met `npm run stats`).

▶ [Bekijk de promovideo op YouTube](https://www.youtube.com/watch?v=A3Ps9a6_drY) (Engels).

- **Een wereldkaart:** Timmy loopt langs zijn huis, de eik, het kasteel, de mijn en de berghut. De oude brug gaat open als alle vier levels in de Oude Landen een vlag hebben. Daarachter liggen de winderige hooglanden met de windmolen, de zonnige baai en de speelgoedfabriek. Na die drie levels opent de zeeoversteek naar de **Amberlanden**: kies zelf de route naar het mistige bos, de ruïnes, de sterrenwacht of het rietwatermoeras. Zijn die vier gehaald, dan gaat over de chocoladerivier de zuurstokpoort open naar de **Zoete Landen**: het snoepbos, de kermis, het poppenhuis en de speelgoedtrein. Met de duikspullen uit het rietwatermoeras gaat bij de vuurtoren de duiksteiger open: over een brede open zee in het zuiden van de kaart ligt het **Onderwaterrijk**. Voorbij het hol van het zeemonster liggen de **Vulkaaneilanden**: vier levels rond het eiland, en achter de vuurpoort het hart van de vulkaan. Volg de paden met de vier richtingen en start een level met Enter of springen. Haal je een level, dan gaat er een vlag omhoog en toont het paneel je beste score.
- **Grote levels met hoogte:** de camera volgt je horizontaal én verticaal. Kamers mogen zo breed en hoog zijn als je wilt (een toren van 50 rijen, een bos van meer dan 200 kolommen). Elk level is lang, met aan het eind nog een grote ruimte: de boomtoppen, de kantelen, de kristalzalen, de bergkam, de wolkenbrug of de lange steiger.
- **Deuren naar andere ruimtes:** twee deuren met hetzelfde cijfer horen bij elkaar. Ga voor een deur staan en druk ↑. Zo krijgt een level extra ruimtes: binnen in een boom, een grot onder het bos, een kelder onder het kasteel.
- **Sleutels en sloten:** de sleutels zijn rood, groen, blauw en geel. Een slot is een muur van blokken in die kleur. Loop er met de juiste sleutel tegenaan en hij verdwijnt. Je houdt je sleutels het hele level, dus je kunt jezelf nooit vastzetten.
- Edelstenen om te verzamelen, en stekels, ladders en planken (stil staan en ↓ om erdoor te zakken).
- **Glijden:** loop en druk ↓, dan glijdt Timmy op zijn buik vooruit, met zijn hoofd omhoog en de blik naar voren, en gooit hij kevers en vleermuizen omver.
- **Vijanden komen op je af:** kevers en vleermuizen die je zien, komen naar je toe (spring erop of glij erin).
- **Het donker:** in de donkere mijn (level 3) zie je alleen wat verlicht is. Met de **zaklamp** schijn je vooruit (↑ ↓ om te richten): in het licht verschijnen verborgen edelstenen en een verborgen deur, en vliegen vleermuizen weg. Lichtschakelaars zetten de lampen in een kamer aan, en een hendel opent een hek in een andere kamer. In de diepe schacht klim je langs touwen en met een liftkooi omhoog; de hendel opent daar een luik voor een snelle weg terug.
- **Sneeuw en ijs:** in de ijzige toppen (level 4) sneeuwt het. Op blauw **ijs** is het glad: Timmy glijdt nog even door als je loslaat, en omdraaien gaat langzaam. En net als in TripScouts kunnen **ijspegels** vallen: sta je eronder, dan trillen ze even en vallen dan (een hartje minder als je blijft staan). Valt een ijspegel op een kever of vleermuis, dan is dat dier verslagen. Met een berghut, een ijsgrot, een bevroren waterval en een lange bergkam naar de top. In het dal en op de bergkam val je in **gletsjerspleten** en klim je er via ijsrichels weer uit.
- **Wolken en wind:** in de wolkeneilanden (level 5) spring je bij zonsondergang van eiland naar eiland. **Slaperige wolkjes** dragen je, maar sta je er te lang op, dan wiebelen ze en puffen ze weg (later komen ze terug). In **opstijgende lucht** voert je paraplu je omhoog, ook in de windkolk, een toren van luchtstromen. Binnen in de windmolen staan de grote houten tandwielen stil: zoek de **hendel**, haal hem over en de tandwielen grijpen in elkaar, de molen draait weer en de zakkenlift brengt je naar boven, naar de rode sleutel.
- **Zee en strand:** in de zonnige baai (level 6) loop je over een zonnig strand met palmbomen, schelpen en zandkastelen, door een scheepswrak met patrijspoorten (hoog in het schip zie je de horizon met een zeilbootje, laag klotsen de golven tegen het glas) en een kapiteinshut, een zeegrot en over een lange steiger naar de vuurtoren, hoog op de rotsen. **Vlotten** varen heen en weer over het water (soms zelfs onder een hoge steiger door; steigers staan op palen in het water) en **liften** gaan op en neer: stap erop en je rijdt mee. Maar ga niet onder een lift staan die naar beneden komt: dan word je platgedrukt (een hartje minder, terug naar de laatste deur). Val je in het **diepe water**, dan zwemt Timmy even: peddel naar de kant, een plank of een vlot en spring eruit. Lig je te lang stil, dan raakt hij buiten adem en zinkt hij (een hartje minder), en begin je weer bij de laatste deur.
- **De speelgoedfabriek:** in level 7 nemen **lopende banden** je mee in de richting van hun gele pijlen: loop je mee, dan ga je sneller, loop je ertegenin, dan ga je langzamer. Ze dragen je soms naar stekels, dus spring op tijd. Een **duveltje-uit-een-doosje** gooit je hoog op. Binnen zie je stalen tandwielen, buizen en planken vol teddyberen, blokken, ballen en speelgoedautootjes. Aan het eind klim je in de montagetoren vijf verdiepingen omhoog, met lopende banden, duveltjes, een lift en een touw.
- **De Amberlanden:** elk level draait om één idee. In het mistige herfstbos zie je vlak om Timmy het pad, maar verderop is het zicht beperkt; met de paraplu laat je je door de wind de takken in tillen en klim je in een holle eik. In de vergeten ruïnes slinger je met de grijphaak van ring naar ring over greppels en tussen zuilen, en kom je uit een verzonken kelder alleen met de haak weer omhoog. Bij de sterrenwacht vind je met de zaklamp verborgen edelstenen en een verborgen deur in de donkere koepel, onder de grote telescoop. In het rietwatermoeras, met hoog riet, lisdodde en waterlelies, vaar je op vlotten, springen kikkertjes op je af en woont in zijn eigen poel een grote moeraspad: hij duikt in elkaar en springt naar je toe zodat de grond trilt, en schiet zijn tong schuin omhoog naar je uit. Spring drie keer op zijn rug. Achter het pad staat elk thema duidelijk: hoge herfstbomen in de mist, gebroken zuilen, bogen en een oud aquaduct, koepels met telescopen en radioschotels, en treurwilgen bij de vijver met riet en waterlelies. De pad springt met zijn poten wijd, knippert, kwaakt met een dikke keel en rolt zijn plakkerige tong uit zijn bek. Elk level heeft drie goed verstopte geheime plekken. Een spoor van stertekens verbindt de vier plekken.
- **De Zoete Landen:** achter de zuurstokpoort ligt een land van snoep en speelgoed. In het **snoepbos** (level 12) staan reuzenlolly's en zuurstokken, stroomt een chocoladerivier en zweef je met de paraplu over velden van snoepstekels en op de wind naar de suikerspinhoogte; binnen bak je mee in de peperkoekbakkerij vol snoeppotten. Op de **kermis** (level 13) slinger je 's avonds met de grijphaak langs dwarsbalken over greppels, tussen het reuzenrad, de draaimolen en de grote tent, door een lachpaleis met lopende vloeren en langs een houten achtbaan, onder het vuurwerk. In het **poppenhuis** (level 14) klim je van verdieping naar verdieping, met de zaklamp door een donkere zolder en een donkere kelder waar een deur verstopt zit, naar een toren van speelgoedblokken in de kinderkamer. In de **speelgoedtrein** (level 15) rijd je mee op treintjes over kloven vol snoepstekels en over een hoog wafelviaduct boven de chocolade, naar het eindstation. Elk level heeft drie geheime plekken; als alle vier gehaald zijn, luidt de suikerklok.
- **Het Onderwaterrijk:** in het rietwatermoeras, bij de grote pad, liggen de **duikspullen**. Daarmee duikt Timmy in diep water en zwemt hij alle kanten op, zonder dat zijn adem opraakt (in chocolade kan dat niet). Onder water opent hij deuren en trekt hij hendels over. Bij het **koraalrif** (level 16) zwem je tussen koralen, krabben en kogelvissen; in de **verzonken stad** (level 17) door straten, een tempel en een toren; in de **diepe trog** (level 18) door donkere grotten naar een duikklok; en in het **hol van het zeemonster** (level 19) wacht het grote zeemonster. Ontwijk zijn aanval tot het tegen de rotsen knalt, en tik het dan op zijn kop terwijl het duizelig is. Dat moet drie keer: na elke tik zwemt het weg en valt het opnieuw aan. Kwallen prikken altijd, dus zwem eromheen.
- **De Vulkaaneilanden:** op de **junglekust** (level 20) slinger je met de grijphaak door het bladerdak en langs een overwoekerd heiligdom; over de **lavarivieren** (level 21) zweef je met de paraplu op de hete lucht; in de **kristalgrotten** (level 22) schijnt je zaklamp in het donker en gooien **geisers** je hoog op (ze rommelen eerst even); en in de **vuurtempel** (level 23) vaar je op stenen platen over de stromende **lava**, onder **lavavallen** door die af en toe naar beneden stromen. Lava is heet: raak je het aan, dan ga je terug naar de laatste deur. In het **hart van de vulkaan** (level 24) wacht de laatste baas: de grote **lavareus**. Hij slaat met zijn vuisten op de grond, zodat er een golf van vuur over de vloer rolt (spring eroverheen), en gooit gloeiende stenen. Zitten zijn vuisten vast in de grond, spring dan op zijn hoofd. Drie keer, en hij koelt af tot steen: dan slaapt de vulkaan en staat er een regenboog boven het eiland.
- **Geheime plekken:** elk level heeft hooguit drie plekken achter een nepmuur, met extra edelstenen of een hartje. Let op een klein scheurtje! De wereldkaart toont per level je beste score, zoals `🚩 Gehaald · 💎 29/36 · ✨ 1/3`.
- **Even niks doen:** sta je stil, dan gaat Timmy na een paar tellen zitten en pakt hij daarna zijn telefoon, in een level en op de wereldkaart. Laat je het titelscherm een halve minuut met rust, dan speelt het spel zichzelf in een korte **demo**; met een toets of een tik ben je terug.
- **Briefjes van de maker:** net als de makers van oude platformspellen heeft Pieter Wigboldus hier en daar iets van zichzelf achtergelaten, in zeven geheime plekken: een kerving in de oude eik, een koperen plaatje, een bordje, een ster in de sterrencatalogus, een doos oude spelletjes, een kwijtgeraakte koffiemok en een bedankje. Ga er even bij staan en je leest wat er staat. En wie op het titelscherm `pieter` typt (of vijf keer op de titel tikt), vindt nog een geheim.
- **Dagboek van de vuurtorenwachter:** op enkele geheime plekken liggen optionele pagina’s. Lees gevonden pagina’s terug via **📜 Dagboek** op het titelscherm of in het pauzemenu; ze gaan mee met je savegame.
- **Deuren:** buiten zit een deur in een rond heuveltje dat uit de grond groeit, met stenen rond de deur en een verlicht rond raampje: in het bos en de lucht een grasheuvel, bij het kasteel een rots met mos, in de sneeuw een sneeuwhoop, aan zee een duin. Het heuveltje staat achter het pad, met een stenen stoepje ervoor, en er groeien geen bloemen of paddenstoelen onder of tegenaan. Binnen en tegen een muur heeft een deur een stenen boog. Onder elke opstijgende luchtstroom staat een ventilator die de lucht omhoog blaast.
- **Vrienden:** springpaddenstoelen en stuiterdrilletjes die je hoog opgooien, rupsjes die hartjes laten zien, vogeltjes die tjilpend wegvliegen, en robotjes die je nakijken, naar je toe rollen en een tip geven (in een tekstwolk met scherpe tekst).
- **Diepte:** je ziet de bovenkant van de grond en de planken en de zijkant van blokken, een beetje van boven, met een zandpad door het gras. Achtergrond met huisjes en kastelen die ook een zijkant en een dak hebben.
- **Gereedschap:** in de levels vind je gereedschap dat Timmy daarna houdt. De **paraplu** (houd springen vast in de lucht om te zweven; in de luchtstroom in de boomtoppen voert hij je omhoog) en de **grijphaak** (richt op een ring, op een ring aan een hoog plafond of op het ijzeren oogje onder een houten plank en druk op C: Timmy wordt omhoog getrokken en hangt eraan, en met een sprong sta je zo op de plank; op de grond vangt hij ook een dier, dat duizelig wegwandelt). Met het **gereedschapswiel** (Tab of Q, LB op een controller, of 🧰 vasthouden) kies je wat Timmy in zijn hand heeft.
- **Instellingen:** geluid (effecten, muziek, achtergrondgeluid en stemmen, elk apart aan of uit en met een eigen volume; de intro en de eindscène hebben hun eigen muziek, en met de stemmen aan leest een verteller ze voor), taal, beeld (zoom en FPS) en installeren als app.
- Engels en Nederlands, toetsenbord, aanraakknoppen en controller. Je voortgang wordt bewaard in `localStorage['timmy']`; via **💾 Savegames** kun je die kopiëren of downloaden en op een ander apparaat importeren. Op Android gebruik je de code.
- Gewone HTML, CSS en JavaScript met canvas. Geen build, geen afhankelijkheden, alles wordt in code getekend: in een kleine buffer van ongeveer 360 pixels hoog die met een heel getal wordt vergroot, voor scherpe, blokkige pixels.

## Spelen

```bash
npm start
```

Open daarna http://127.0.0.1:4190/. Het spel werkt ook als los bestand (`index.html` openen).

Voor automatisch verversen na wijzigingen in `index.html`, `js/` of `css/`:

```bash
npm run watch
```

Open daarna http://127.0.0.1:4190/.

**Online:** na elke push naar `main` zet de workflow *Publish the game* het spel op GitHub Pages (`npm run build` maakt de site in `_site/`). Zet daarvoor eenmalig *Settings → Pages → Source* op *GitHub Actions*.

**Besturing** (in het spel onder *🎮 Besturing*, op het titelscherm en in het pauzemenu): ← → lopen (blijf lopen voor een aanloop: Timmy gaat harder en springt verder; Shift of twee keer tikken en vasthouden: meteen rennen), Spatie/Z springen (langer vasthouden = hoger), ↑ deur gebruiken of ladder/touw op, ↓ tijdens het lopen glijden, stil op een plank erdoor zakken, of een ladder/touw af, C gereedschap gebruiken, Tab gereedschapswiel, Esc pauze. Spring tussen touwen en houd ↑ vast om het volgende te grijpen. Ook met een controller (A en LT springen, RT en Y gebruiken het gereedschap, LB gereedschapswiel, RB volgend gereedschap) en met aanraakknoppen.

## Apps

Net als bij TripScouts zijn er apps met het hele spel erin, zodat het ook offline werkt. Ze worden door GitHub Actions gebouwd bij elke wijziging aan het spel:

- **Web-app:** kies **📲 Speel als app** op het titelscherm of bij de instellingen. Chrome en Edge kunnen de website op computers en Android installeren; op iPhone/iPad gebruik je Delen → Zet op beginscherm. Firefox op Android biedt een beginschermoptie, Firefox op Windows een taakbalkapp; op Linux kun je Firefox gebruiken om in de browser te spelen. Na een online bezoek kan het spel ook offline werken.
- **Android** (telefoon, tablet, Chromebook): installeer Timmy via [Google Play](https://play.google.com/store/apps/details?id=nl.w3nl.timmy). De workflow *Build the Android app* maakt ook `timmy.apk` en met een vaste sleutel een `.aab`. Zie [docs/android.md](docs/android.md).
- **Chrome-extensie** (voor Chrome op een computer of Chromebook): in de [Chrome Web Store](https://chromewebstore.google.com/detail/geiodhfefnpakphpbbllpiiplmffkfpp), ook offline te spelen. `npm run build:chrome` maakt `dist/timmy-chrome.zip`. Zie [docs/chrome-web-store.md](docs/chrome-web-store.md).
- **Edge-extensie:** dezelfde zip als voor Chrome, in Microsoft Edge Add-ons (in voorbereiding). Zie [docs/edge-add-ons.md](docs/edge-add-ons.md).
- **Firefox-extensie:** in Firefox Add-ons (in voorbereiding), ook offline te spelen. `npm run build:firefox` maakt `dist/timmy-firefox.zip`. Zie [docs/firefox-add-ons.md](docs/firefox-add-ons.md).
- **Linux:** installeer Timmy via de [Snap Store](https://snapcraft.io/timmy-game) of met `sudo snap install timmy-game`. De workflow *Build the Linux app* maakt ook `timmy.snap`. Zie [docs/linux.md](docs/linux.md).
- **Windows:** de web-app in de Microsoft Store, verpakt met PWABuilder (in voorbereiding). Zie [docs/microsoft-store.md](docs/microsoft-store.md).
- **itch.io en CrazyGames:** speel in de browser op [itch.io](https://w3news.itch.io/timmy) of op CrazyGames (in voorbereiding). `npm run build:itch` en `npm run build:crazygames` maken de zip; `npm run itch` en `npm run crazygames` maken de covers en preview-video's. Zie [docs/store-listings.md](docs/store-listings.md).

Voortgang kan per browser of app apart zijn; zet die zo nodig over via **💾 Savegames**.

De speluitgangspunten en afspraken voor pull requests staan in de [spelblauwdruk](docs/blueprint.md).
Kopieerklare winkelteksten, categorieën en uploadbare afbeeldingen staan in [docs/store-listings.md](docs/store-listings.md).
Het privacybeleid voor de website en apps staat op [w3nl.github.io/timmy/privacy.html](https://w3nl.github.io/timmy/privacy.html).

## Een level maken

Levels staan in `js/levels.js`. Elk level bestaat uit kamers en elke kamer is een tekening van tekens:

| Teken | Betekenis |
|---|---|
| `#` | grond/muur (het thema bepaalt hoe het eruitziet) |
| `T` | boomstam (vast hout) |
| `=` | plank: je staat er alleen van bovenaf op, ↓ zakt erdoor |
| `\|` | ladder (de bovenkant is ook een plank) |
| `q` | klimtouw: omhoog en omlaag klimmen, springen naar een ander touw |
| `^` | stekels: direct een hartje kwijt, daarna elke halve seconde dat je erop blijft; bij nul hartjes terug naar de laatste deur |
| `o` | edelsteen |
| `r g b y` | sleutel (rood, groen, blauw, geel) |
| `R G B Y` | slot in die kleur |
| `1`–`9` | deur. Precies twee per cijfer per level, en die twee zijn met elkaar verbonden |
| `X` | uitgang (↑) |
| `@` | start (één per level, in de kamer van `start`) |
| `w` / `v` | kever (loopt heen en weer) / vleermuis (fladdert heen en weer) |
| `f` / `m` | kikkertje (springt naar je toe) / grote moeraspad (drie keer op springen; schiet zijn tong uit als je dichtbij komt) |
| `u` / `h` | de paraplu / de grijphaak (gereedschap, Timmy houdt het) |
| `+` | een ring voor de grijphaak |
| `*` / `j` | een springpaddenstoel / een stuiterdrilletje (gooit je hoog op) |
| `l` | de zaklamp (gereedschap) |
| `%` | een verborgen edelsteen: onzichtbaar tot de zaklamp er een keer op schijnt, daarna blijft hij zichtbaar en kun je hem pakken |
| `i` / `I` / `s` | een lamp (uit / altijd aan) / een lichtschakelaar |
| `k` / `Z` / `D` | een hendel / een hek / een luik dat de hendel opent (ook in een andere kamer); in een kamer met `power: true` (de windmolen) zet de hendel ook de tandwielen en liften in gang |
| `?` / `_` / `H` | een geheime plek (een nepmuur waar je in loopt, nooit een nepvloer) / de holte erachter / een hartje |
| `c` / `n` | een rupsje / een robotje met een tip (de `talk` van de kamer) |
| `~` | ijs: vast, maar glad (je glijdt door en draait langzaam om) |
| `!` | een vallende ijspegel: hangt onder het blok erboven, trilt als je eronder komt en valt dan |
| `-` | een slaperig wolkje: je staat erop als op een plank, maar het puft weg en komt later terug |
| `W` | opstijgende lucht (onderaan de kolom): met de paraplu ga je omhoog |
| `:` | diep water: val je erin, dan zwemt Timmy even; peddel naar de kant en spring eruit, anders raakt hij buiten adem, zinkt hij en begin je bij de laatste deur (een hartje minder) |
| `>` | een vlot of lift (een rij `>` is één vlot) |
| `,` | de vaarbaan van een vlot, links of rechts ervan in dezelfde rij (`>` en `,` boven `:` worden water) |
| `;` | de schacht van een lift, boven of onder de linkerkolom van de `>` |
| `{` / `}` | een lopende band naar links / naar rechts (je kunt erop staan; hij neemt je mee) |
| `L` | lava: raak je het aan, dan ga je terug naar de laatste deur (een hartje minder); een vlot in de lava is een stenen plaat |
| `e` | een geiser: hij rommelt en gooit je dan zo'n zes tegels omhoog |
| `V` | een lavaval: hangt onder de rots en stroomt af en toe naar beneden |
| `K` | de lavareus, de laatste baas: spring drie keer op zijn hoofd als zijn vuisten vastzitten |

Thema's: `forest`, `castle`, `snow`, `sky`, `autumn`, `ruins`, `candy` en `fair` (buiten, met lucht en landschap), `wood`, `cave`, `tower`, `dungeon`, `hall`, `ice`, `mill`, `factory`, `observatory`, `sweets` en `toys` (binnen, met een achterwand; in `factory` is `*` een duveltje-uit-een-doosje), en voor de zee `beach` en `hull`, en onder water `reef` (buiten, een lagune) en `sunken` en `deep` (binnen). Met `train: true` rijden de vlotten in een kamer als speelgoedtreintjes over rails. Versieringen komen er vanzelf bij, steeds op dezelfde plek.

**Controleer een level altijd** met:

```bash
npm run check
```

Dit zoekt met de echte sprongen (3 tegels omhoog; 4 opzij, minder bij een hoge sprong) en met het gereedschap dat Timmy dan heeft of je vanaf de start, door deuren en sloten heen, alle sleutels en de uitgang kunt halen. Het controleert ook of elke deur een partner heeft, en meldt edelstenen die je nooit kunt pakken.

**Automatische tests** spelen het spel in Chromium met Playwright, net als bij TripScouts: lopen, springen, glijden, sleutels en sloten, deuren, gereedschap, wolkjes, ijspegels, vlotten, liften en diep water, geheime plekken, elke kamer van elk level, de wereldkaart met de poort, opslaan en savecodes, de menu's in beide talen, offline spelen en een telefoon met touchknoppen. Ze draaien bij elke pull request (*Play the game*). Zelf draaien:

```bash
npm install
npx playwright install chromium
npm test
```

**Plattegronden** van alle kamers per level staan in [`docs/level-maps/`](docs/level-maps/). Ze zijn schaalbare SVG-afbeeldingen; geheime plekken en verborgen inhoud zijn er bewust op te zien. Geheime plekken hebben een roze stippelkader met een nummer, en labels wijzen gereedschap (paraplu, enterhaak, zaklamp, duikpak), hendels, hekken en luiken, sleutels, deuren (met de kamer erachter), start, uitgang en eindbazen aan; onder elke kaart staat per level waar het gereedschap ligt, wat een hendel opent en waar de geheime plekken zitten. **Printen?** Open dan de printversie `level-N-print.html` vanaf je eigen computer in de browser (download het bestand of clone de repository; op GitHub zie je via de links hieronder alleen de HTML-broncode) en druk op Ctrl+P: liggend A4, eerst een overzicht, dan elke kamer in stukken op dezelfde leesbare schaal op wit papier, zonder dat er iets wordt afgesneden. Maak ze opnieuw na wijzigingen aan de levels met:

- [Level 1](docs/level-maps/level-1.svg) · [printversie](docs/level-maps/level-1-print.html)
- [Level 2](docs/level-maps/level-2.svg) · [printversie](docs/level-maps/level-2-print.html)
- [Level 3](docs/level-maps/level-3.svg) · [printversie](docs/level-maps/level-3-print.html)
- [Level 4](docs/level-maps/level-4.svg) · [printversie](docs/level-maps/level-4-print.html)
- [Level 5](docs/level-maps/level-5.svg) · [printversie](docs/level-maps/level-5-print.html)
- [Level 6](docs/level-maps/level-6.svg) · [printversie](docs/level-maps/level-6-print.html)
- [Level 7](docs/level-maps/level-7.svg) · [printversie](docs/level-maps/level-7-print.html)
- [Level 8](docs/level-maps/level-8.svg) · [printversie](docs/level-maps/level-8-print.html)
- [Level 9](docs/level-maps/level-9.svg) · [printversie](docs/level-maps/level-9-print.html)
- [Level 10](docs/level-maps/level-10.svg) · [printversie](docs/level-maps/level-10-print.html)
- [Level 11](docs/level-maps/level-11.svg) · [printversie](docs/level-maps/level-11-print.html)
- [Level 12](docs/level-maps/level-12.svg) · [printversie](docs/level-maps/level-12-print.html)
- [Level 13](docs/level-maps/level-13.svg) · [printversie](docs/level-maps/level-13-print.html)
- [Level 14](docs/level-maps/level-14.svg) · [printversie](docs/level-maps/level-14-print.html)
- [Level 15](docs/level-maps/level-15.svg) · [printversie](docs/level-maps/level-15-print.html)
- [Level 16](docs/level-maps/level-16.svg) · [printversie](docs/level-maps/level-16-print.html)
- [Level 17](docs/level-maps/level-17.svg) · [printversie](docs/level-maps/level-17-print.html)
- [Level 18](docs/level-maps/level-18.svg) · [printversie](docs/level-maps/level-18-print.html)
- [Level 19](docs/level-maps/level-19.svg) · [printversie](docs/level-maps/level-19-print.html)
- [Level 20](docs/level-maps/level-20.svg) · [printversie](docs/level-maps/level-20-print.html)
- [Level 21](docs/level-maps/level-21.svg) · [printversie](docs/level-maps/level-21-print.html)
- [Level 22](docs/level-maps/level-22.svg) · [printversie](docs/level-maps/level-22-print.html)
- [Level 23](docs/level-maps/level-23.svg) · [printversie](docs/level-maps/level-23-print.html)
- [Level 24](docs/level-maps/level-24.svg) · [printversie](docs/level-maps/level-24-print.html)

```bash
npm run maps
```

## De muziek als mp3

De achtergrondmuziek zit niet in bestanden: het spel speelt elk deuntje zelf af. `npm run music` neemt ze allemaal op met de code van het spel (33 deuntjes: één per soort kamer, en die van de intro en de eindscène), elk ongeveer een minuut, en maakt er mp3's van (met ffmpeg; zonder ffmpeg wav). Ze komen in `dist/music/en/` en `dist/music/nl/` (de namen in het Engels en het Nederlands) en in `dist/timmy-music-en.zip` en `dist/timmy-music-nl.zip`. Een nieuw deuntje gaat vanzelf mee; geef het een naam in `tools/music.js`.

```bash
npm run music
LANGS=nl SECS=90 npm run music   # alleen Nederlandse namen, langere nummers
```

## Lessen uit TripScouts

Timmy is begonnen als zijspoor van [TripScouts](https://github.com/w3nl/tripscouts). Het deelt geen code, maar wel deze lessen:

- Hetzelfde springgevoel: zwaartekracht 0,55 (1,1 als je springen loslaat), sprong −11,6, coyote time en een sprongbuffer.
- Een vaste tijdstap van 1/60 s, getekend met interpolatie.
- Losse tikken (`edges`) los van ingedrukte toetsen (`held`).
- De tegels van een kamer worden één keer in een cache-canvas getekend en daarna gekopieerd, dus ook een grote kamer blijft snel.
- Bereikbaarheid wordt gecontroleerd door een script en niet op het oog.
- Elke `localStorage`-toegang staat in een try/catch, alle teksten staan in `T("English", "Nederlands")`, en `[hidden]` krijgt `display: none !important`.

## Ideeën voor daarna

- Bewegende platforms en liften in hoge kamers.
- Schakelaars die een deur ver weg openen.
- Een kaart van het level die laat zien welke kamers je al hebt bezocht.
- Meer vijanden: een springer, of een vijand die aan het plafond hangt.
- Een glijbaan.

## Licentie

GPL-3.0, zie [LICENSE](LICENSE). Elk script heeft de licentielabels van [GNU LibreJS](https://www.gnu.org/software/librejs/free-your-javascript.html), dus wie LibreJS gebruikt kan het spel gewoon spelen.
