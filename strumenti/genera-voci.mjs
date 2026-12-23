// Genera con ElevenLabs gli audio dei 90 numeri della tombola, con e senza smorfia.
// Uso (PowerShell, dalla cartella tombola-natale):
//   $env:ELEVENLABS_API_KEY = "la-tua-chiave"     (la chiave non viene mai salvata nei file)
//   node strumenti/genera-voci.mjs                 (voce predefinita)
//   node strumenti/genera-voci.mjs ID_VOCE         (una voce scelta dalla Voice Library)
//   node strumenti/genera-voci.mjs ID_VOCE --prova (genera solo 3 numeri per sentire com'è)
// I file già creati vengono saltati: per rifarli con un'altra voce cancella la cartella voce/.
import fs from "node:fs";
import path from "node:path";

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) { console.error("Manca la chiave: $env:ELEVENLABS_API_KEY = \"...\""); process.exit(1); }
const args = process.argv.slice(2);
const prova = args.includes("--prova");
const VOCE = args.find(a => !a.startsWith("--")) || "JBFqnCBsd6RMkjVDRZzb";
const MODELLO = "eleven_multilingual_v2";

const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const html = fs.readFileSync(path.join(radice, "index.html"), "utf8");
const SMORFIA = eval(html.match(/const SMORFIA=(\[[\s\S]*?\]);/)[1]);
if (SMORFIA.length !== 90) throw new Error("Smorfia non trovata");

// numeri in lettere, così la voce li legge sicuramente in italiano
const U = ["", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci", "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove"];
const D = ["", "", "venti", "trenta", "quaranta", "cinquanta", "sessanta", "settanta", "ottanta", "novanta"];
function lettere(n) {
  if (n < 20) return U[n];
  const d = Math.floor(n / 10), u = n % 10;
  let dec = D[d];
  if (u === 1 || u === 8) dec = dec.slice(0, -1); // ventuno, ventotto
  return dec + (u === 3 ? "tré" : U[u]);
}

async function genera(testo, file) {
  if (fs.existsSync(file)) return "c'è già";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOCE}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text: testo, model_id: MODELLO, voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35 } })
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${await r.text()}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return "fatto";
}

const numeri = prova ? [1, 47, 90] : Array.from({ length: 90 }, (_, i) => i + 1);
let caratteri = 0;
for (const n of numeri) {
  const solo = lettere(n).replace(/^./, c => c.toUpperCase()) + "!";
  const conSmorfia = solo + " ... " + SMORFIA[n - 1] + ".";
  for (const [testo, cartella] of [[solo, "n"], [conSmorfia, "s"]]) {
    const file = path.join(radice, "voce", cartella, n + ".mp3");
    const esito = await genera(testo, file);
    if (esito === "fatto") caratteri += testo.length;
    console.log(`${cartella}/${n}.mp3  ${esito}  «${testo}»`);
  }
}
console.log(`\nFinito. Caratteri usati: ${caratteri}`);
