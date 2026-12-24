// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the controls screen (#help, mode "help"), opened from the title screen and from the pause card.
// Every button for the keyboard, a controller and a touch screen, what the tools do, and how to deal with creatures.
// The section for the device you are using comes first.

let helpFrom = "title";
let lastDevice = "keys"; // keys | pad | touch: set by main.js when you use one
const chip = (k) => `<kbd>${k}</kbd>`;

function openHelp(from) {
  helpFrom = from;
  setScreen("help");
  buildHelp();
  $("helpBack").focus({ preventScroll: true });
  document.querySelector("#help .panel").scrollTop = 0;
}

function closeHelp() {
  if (helpFrom === "pause") { setScreen("pause"); showPause(); }
  else { buildTitle(); setScreen("title"); $("helpBtn")?.focus(); }
}

// ↑ ↓ (keys or controller) scroll the page; there is only one button
function helpScroll(d) { document.querySelector("#help .panel").scrollBy({ top: d * 90, behavior: "smooth" }); }

function helpRows(rows) {
  return `<table>${rows.map(([keys, what]) => `<tr><th>${keys}</th><td>${what}</td></tr>`).join("")}</table>`;
}

function buildHelp() {
  $("helpTitle").textContent = T("Controls", "Besturing");
  $("helpBack").textContent = T("Back", "Terug");
  const keys = `<section data-dev="keys"><h3>⌨️ ${T("Keyboard", "Toetsenbord")}</h3>${helpRows([
    [`${chip("←")} ${chip("→")} ${chip("A")} ${chip("D")}`, T("Walk. Keep going for a run-up: Timmy speeds up and jumps further.", "Lopen. Blijf lopen voor een aanloop: Timmy gaat harder en springt verder.")],
    [`${chip("Shift")} ${chip("X")}`, T("Run straight away (or tap a direction twice and hold it).", "Meteen rennen (of tik twee keer op een richting en houd vast).")],
    [`${chip("Space")} ${chip("Z")} ${chip("K")}`, T("Jump. Hold it for a higher jump.", "Springen. Langer vasthouden is hoger.")],
    [`${chip("↑")} ${chip("W")}`, T("Look up; use a nearby door or switch; climb a ladder or rope.", "Omhoog kijken; een deur of schakelaar gebruiken; een ladder of touw op klimmen.")],
    [`${chip("↓")} ${chip("S")}`, T("Look down and crouch or crawl. While moving: slide. On a plank: drop through. Climb down a ladder or rope.", "Omlaag kijken en bukken of kruipen. Tijdens het bewegen: glijden. Op een plank: erdoor zakken. Een ladder of touw af klimmen.")],
    [`${chip("C")} ${chip("E")} ${chip("F")}`, T("Use your tool.", "Je gereedschap gebruiken.")],
    [`${chip("Tab")} ${chip("Q")}`, T("Tool wheel.", "Gereedschapswiel.") + ` ${chip("1")} ${chip("2")} ${chip("3")} ` + T("choose a tool at once.", "kiest meteen.")],
    [`${chip("Esc")} ${chip("P")}`, T("Pause.", "Pauze.")]
  ])}</section>`;
  const pad = `<section data-dev="pad"><h3>🎮 ${T("Controller", "Controller")}</h3>${helpRows([
    [T("Stick / D-pad", "Stick / kruisje"), T("Walk (and a run-up); ↑ / ↓ look around; ↑ uses doors and switches; ↑ / ↓ climb ladders and ropes; ↓ slides, crawls or drops through planks.", "Lopen (en een aanloop); ↑ / ↓ kijken; ↑ bedient deuren en schakelaars; ↑ / ↓ klimt op ladders en touwen; ↓ laat je glijden, kruipen of door planken zakken.")],
    [`${chip("A")} ${chip("LT")}`, T("Jump.", "Springen.")],
    [`${chip("B")} ${chip("X")}`, T("Run.", "Rennen.")],
    [`${chip("Y")} ${chip("RT")}`, T("Use your tool.", "Je gereedschap gebruiken.")],
    [chip("LB"), T("Tool wheel.", "Gereedschapswiel.")],
    [chip("RB"), T("Next tool.", "Volgend gereedschap.")],
    [chip("Start"), T("Pause.", "Pauze.")]
  ])}</section>`;
  const touch = `<section data-dev="touch"><h3>👆 ${T("Touch screen", "Touchscreen")}</h3>${helpRows([
    [`${chip("◀")} ${chip("▶")}`, T("Walk. Keep holding for a run-up; tap twice and hold to run at once.", "Lopen. Blijf vasthouden voor een aanloop; twee keer tikken en vasthouden is meteen rennen.")],
    [chip("⤒"), T("Jump.", "Springen.")],
    [chip("▲"), T("Look up; use a door or switch; climb a ladder or rope.", "Omhoog kijken; een deur of schakelaar gebruiken; een ladder of touw op klimmen.")],
    [chip("▼"), T("Look down and crawl at rest; slide while moving; drop through a plank or climb down a ladder or rope.", "Omlaag kijken en kruipen als je stilstaat; glijden tijdens het bewegen; door een plank zakken of een ladder of touw af klimmen.")],
    [chip("🧰"), T("Use your tool. Hold it for the tool wheel.", "Je gereedschap gebruiken. Vasthouden: gereedschapswiel.")],
    [chip("❚❚"), T("Pause.", "Pauze.")]
  ])}</section>`;
  const together = typeof coopHook !== "undefined" && coopHook ? `<section data-dev="together"><h3>👥 ${T("Playing together", "Samen spelen")}</h3><p class="note">${T("Two players, each on their own device: choose Play together on the title screen. You share keys, gems, tools and open locks. An arrow points to your friend. Stand at the exit together and press ↑ to finish the level.", "Twee spelers, elk op een eigen apparaat: kies Samen spelen op het titelscherm. Jullie delen sleutels, edelstenen, gereedschap en open sloten. Een pijl wijst naar je vriend. Ga samen bij de uitgang staan en druk op ↑ om het level te halen.")}</p></section>` : "";
  const tools = `<section data-dev="tools"><h3>🧰 ${T("Tools", "Gereedschap")}</h3>${helpRows([
    ["☂️", T("Umbrella: hold jump in the air to float down. In rising air, hold jump to ride the current up.", "Paraplu: houd springen vast in de lucht om omlaag te zweven. In opstijgende lucht houd je springen vast om met de stroom omhoog te gaan.")],
    ["🪝", T("Grappling hook: aim at a ring (also under a high ceiling) or the iron eye under a wooden plank (a dashed circle shows it) and use your tool. Timmy hangs from it: jump to let go, ↓ to drop. On the ground it can also catch a creature in front of you.", "Grijphaak: richt op een ring (ook aan een hoog plafond) of het ijzeren oogje onder een houten plank (een gestippelde cirkel laat zien welke) en gebruik je gereedschap. Timmy hangt eraan: springen laat los, ↓ laat je vallen. Op de grond vangt hij ook een dier voor je.")],
    ["🔦", T("Flashlight: in a dark room it lights the way ahead; hold ↑ or ↓ to aim it up or down. In its light hidden gems and doors show up, and bats fly off.", "Zaklamp: in een donkere kamer schijnt hij vooruit; houd ↑ of ↓ vast om omhoog of omlaag te schijnen. In zijn licht zie je verborgen edelstenen en deuren, en vliegen vleermuizen weg.")],
    ["💡 🕹️", T("Stand at a light switch and press ↑ to light the lamps in that room. A lever (↑) opens a gate or hatch, sometimes in another room, or sets the cogs of a mill going.", "Sta bij een lichtschakelaar en druk ↑ om de lampen in die kamer aan te doen. Een hendel (↑) opent een hek of luik, soms in een andere kamer, of zet de tandwielen van een molen in gang.")],
    ["🤿", T("Diving gear: once you have it, Timmy swims under water and never runs out of air. Hold ↓ to dive, ↑ or jump to swim up, and jump at the surface by a bank to climb out.", "Duikspullen: heb je ze eenmaal, dan zwemt Timmy onder water en raakt hij nooit buiten adem. Houd ↓ om te duiken, ↑ of springen om omhoog te zwemmen, en spring aan de oppervlakte bij een kant om eruit te klimmen.")],
    ["🪢", T("Hold ↑ or ↓ to climb a rope. Jump to leave it, or move sideways to let go; hold ↑ to grab another rope.", "Houd ↑ of ↓ vast om een touw op of af te klimmen. Spring om los te laten, of beweeg opzij; houd ↑ vast om een ander touw te grijpen.")],
    ["🗺️", T("World map: follow the paths with the arrow keys and press Enter or jump to play a level. Play the levels in any order; a flag goes up at every level you finish. Gates open to a new land once every level before them has its flag.", "Wereldkaart: volg de paden met de pijltjestoetsen en druk Enter of springen om een level te spelen. Speel de levels in elke volgorde; bij elk level dat je haalt gaat een vlag omhoog. Poorten openen naar een nieuw land als elk level ervoor een vlag heeft.")],
    ["✨", T("Secret places: some walls are not as solid as they look. Look for a tiny crack!", "Geheime plekken: sommige muren zijn minder stevig dan ze lijken. Let op een klein scheurtje!")],
    ["🍄 🟢", T("Spring mushrooms and bouncy jellies throw you up high: land on them, and hold jump to go even higher.", "Springpaddenstoelen en stuiterdrilletjes gooien je hoog op: land erop, en houd springen vast om nog hoger te gaan.")],
    ["🐛 🐦 🤖 🐢", T("Caterpillars, birds, little robots and sea turtles are friends. A robot rolls up to you with a tip. It says it aloud once; to hear it again, press ↑ by the robot or tap or click it.", "Rupsjes, vogeltjes, robotjes en zeeschildpadden zijn vrienden. Een robotje rolt naar je toe met een tip. Die zegt hij één keer hardop; wil je hem nog eens horen, druk dan op ↑ bij het robotje of tik of klik erop.")],
    ["☁️", T("Sleepy clouds carry you, but not for long: stand on one and it wobbles, then puffs away. It comes back after a while.", "Slaperige wolkjes dragen je, maar niet lang: sta je erop, dan wiebelen ze en puffen ze weg. Na een tijdje komen ze terug.")],
    ["🧊", T("Blue ice is slippery: you slide on a bit. An icicle that shakes is about to fall: keep walking! It also knocks out a creature it lands on.", "Blauw ijs is glad: je glijdt nog even door. Een ijspegel die trilt, valt zo naar beneden: doorlopen! Valt hij op een dier, dan is dat dier verslagen.")],
    ["🛶 🌊", T("Rafts and lifts carry you across the water or up and down: step on and ride along, but stay out from under a lift coming down. Fall into deep water and Timmy swims for a moment: paddle to a bank, plank or raft and jump out. Lie still too long and he runs out of breath (the bubbles over his head) and sinks, which costs a heart.", "Vlotten en liften brengen je over het water of omhoog en omlaag: stap erop en rijd mee, maar blijf niet onder een lift staan die omlaag komt. Val je in diep water, dan zwemt Timmy even: peddel naar een kant, plank of vlot en spring eruit. Lig je te lang stil, dan raakt hij buiten adem (de belletjes boven zijn hoofd) en zinkt hij, en dat kost een hartje.")],
    ["➡️ 🎁", T("Conveyor belts carry you the way their arrows point. Walk with one and you go faster, against it and you go slower. A jack-in-the-box throws you up high, like a spring mushroom.", "Lopende banden nemen je mee in de richting van hun pijlen. Loop je mee, dan ga je sneller; loop je ertegenin, dan ga je langzamer. Een duveltje-uit-een-doosje gooit je hoog op, net als een springpaddenstoel.")],
    ["🐞 🦇", T("Creatures that see you come for you. Jump on them, slide into them, or catch them with the hook. Keys stay yours, so you can never get stuck.", "Dieren die je zien, komen op je af. Spring erop, glij erin, of vang ze met de grijphaak. Sleutels houd je, dus je loopt nooit vast.")],
    ["🪼 🦀 🐡", T("Under the sea, jellyfish sting: you cannot beat them, so swim round them. Crabs and pufferfish are like beetles and bats: bop them on the head.", "Onder zee prikken kwallen: die kun je niet verslaan, dus zwem eromheen. Krabben en kogelvissen zijn net kevers en vleermuizen: spring of zwem op hun kop.")],
    ["🐉", T("The sea monster's lure flashes and its mouth opens before it charges: swim out of the way! It bumps into the rock and gets dizzy: then bop it on the head. It charges again after each bop; three bops send it away.", "Het lampje van het zeemonster knippert en zijn bek gaat open voordat hij aanvalt: zwem opzij! Hij botst tegen de rots en wordt duizelig: zwem dan op zijn kop. Na elke tik valt hij opnieuw aan; na drie tikken zwemt hij weg.")],
    ["🌋", T("Lava burns: touch it and you go back to the last door. A stone slab floats on it like a raft. A lavafall pours from the rock now and then: wait until it stops, then run under it.", "Lava is heet: raak je het aan, dan ga je terug naar de laatste deur. Een stenen plaat drijft erop als een vlot. Een lavaval stroomt af en toe uit de rots: wacht tot hij ophoudt en ren er dan onderdoor.")],
    ["♨️", T("A geyser rumbles, then shoots up steam: stand on it and it throws you high up.", "Een geiser rommelt en spuit dan stoom omhoog: ga erop staan en hij gooit je hoog de lucht in.")],
    ["🗿", T("The lava giant raises its fist and slams the ground: jump over the shockwaves, and dodge the rocks it throws. When its fist is stuck in the ground, jump on its head. Three times!", "De lavareus heft zijn vuist en slaat op de grond: spring over de schokgolven en ontwijk de stenen die hij gooit. Zit zijn vuist vast in de grond, spring dan op zijn hoofd. Drie keer!")],
    ["🐸", T("Little frogs hop towards you. The big bog toad hops after you and needs three jumps on its back. When it opens its mouth, its long tongue shoots out: jump over it or step back.", "Kikkertjes springen naar je toe. De grote moeraspad springt achter je aan; spring drie keer op zijn rug. Zet hij zijn bek open, dan schiet zijn lange tong eruit: spring eroverheen of stap achteruit.")]
  ])}<p class="note">${T("You find tools in the levels and keep them for good.", "Gereedschap vind je in de levels en houd je voorgoed.")}</p></section>`;
  const remote = `<section data-dev="remote"><h3>📺 ${T("TV remote", "Afstandsbediening")}</h3>${helpRows([
    [`${chip("◀")} ${chip("▶")}`, T("Walk (and a run-up).", "Lopen (en een aanloop).")],
    [chip("OK"), T("Jump; hold it for a higher jump or to float with the umbrella. In the air with the hook: grab the ring.", "Springen; vasthouden voor een hogere sprong of om te zweven met de paraplu. In de lucht met de grijphaak: de ring pakken.")],
    [`${chip("▲")} ${chip("▼")}`, T("Look; use doors and switches; climb ladders and ropes; ▼ slides, crawls or drops through planks.", "Kijken; deuren en schakelaars gebruiken; ladders en touwen klimmen; ▼ laat je glijden, kruipen of door planken zakken.")],
    [chip(T("Back", "Terug")), T("Pause; in the pause menu, 🧰 Tools chooses a tool.", "Pauze; in het pauzemenu kies je bij 🧰 Gereedschap een gereedschap.")],
    [`${chip("🔴")} ${chip("🟢")} ${chip("P+")} ${chip("P−")}`, T("If your remote has them: red uses your tool, green opens the tool wheel, the channel buttons take the next tool.", "Als je afstandsbediening ze heeft: rood gebruikt je gereedschap, groen opent het gereedschapswiel, de kanaalknoppen nemen het volgende gereedschap.")]
  ])}<p class="note">${T("Timmy plays best with a controller: connect one over Bluetooth.", "Timmy speelt het fijnst met een controller: verbind er een via Bluetooth.")}</p></section>`;
  const order = typeof TV !== "undefined" && TV ? [pad, remote, keys] : ({ keys: [keys, pad, touch], pad: [pad, keys, touch], touch: [touch, keys, pad] }[lastDevice] || [keys, pad, touch]);
  $("helpBody").innerHTML = order.join("") + together + tools;
}
// @license-end
