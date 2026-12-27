"use strict";
// Prépare une mise à jour : node outils/publier.js <amethia-mod-X.jar> [fabric-api.jar]
// Tout ce qui est dans « livraison » est à mettre en ligne, au même endroit.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const [mod, api] = process.argv.slice(2), sortie = path.join(__dirname, "..", "livraison");
const version = /^amethia-mod-(\d+\.\d+\.\d+)\.jar$/.exec(path.basename(mod || ""))?.[1];
if (!version) { console.error("Donne le fichier du mod, par exemple amethia-mod-3.2.0.jar"); process.exit(1); }
const fiche = path.join(sortie, "amethia.json");
const avant = fs.existsSync(fiche) ? JSON.parse(fs.readFileSync(fiche, "utf8")) : null;
const decrire = (f, url) => { const o = fs.readFileSync(f); return {nom: path.basename(f), taille: o.length, sha256: crypto.createHash("sha256").update(o).digest("hex"), ...(url && {url})}; };
const fabricApi = api ? decrire(api, "https://cdn.modrinth.com/data/P7dR8mSH/versions/uim1dISX/fabric-api-0.170.0%2B26.3.jar") : avant?.mods.find(m => m.nom.startsWith("fabric-api"));
if (!fabricApi) { console.error("La première fois, donne aussi le fichier de Fabric API."); process.exit(1); }
fs.mkdirSync(sortie, {recursive: true});
for (const n of fs.readdirSync(sortie)) if (/^amethia-mod-.*\.jar$/.test(n)) fs.rmSync(path.join(sortie, n));
fs.copyFileSync(mod, path.join(sortie, path.basename(mod)));
fs.writeFileSync(fiche, JSON.stringify({version, minecraft: "26.3", fabric: "0.20.1", mods: [decrire(mod), fabricApi]}, null, 2) + "\n");
console.log("Prêt : version " + version + " dans " + sortie);
