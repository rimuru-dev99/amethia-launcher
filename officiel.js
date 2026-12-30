"use strict";
// Ajoute le profil Amethia au launcher Minecraft officiel, puis l'ouvre. Ne lit ni ne touche jamais aux comptes.
const fs = require("fs"), path = require("path"), {execFile} = require("child_process");
const MAGASIN = "Microsoft.4297127D64EC6_8wekyb3d8bbwe!Minecraft", CLE = "amethia";
const ecrire = (f, t) => { fs.writeFileSync(f + ".amethia-part", t); fs.renameSync(f + ".amethia-part", f); };
const commande = (f, a) => new Promise(o => execFile(f, a, {windowsHide: true, timeout: 15000}, (e, s) => o(String(s || ""))));

module.exports = function creer({minecraft, icone}) {
  const fiches = () => {
    const l = ["launcher_profiles.json", "launcher_profiles_microsoft_store.json"].map(n => path.join(minecraft, n)).filter(f => fs.existsSync(f));
    return l.length ? l : [path.join(minecraft, "launcher_profiles.json")];
  };
  return {
    // Renvoie false si tout était déjà en place.
    poser({fabric, dossier, ram}, ouvert) {
      const version = path.join(minecraft, "versions", fabric.id, fabric.id + ".json");
      const voulu = {name: "Zenium", type: "custom", lastVersionId: fabric.id, gameDir: dossier, icon: icone, javaArgs: `-Xmx${ram}G -XX:+UseZGC -XX:+UseCompactObjectHeaders -XX:+UseStringDeduplication`};
      const aFaire = [];
      for (const f of fiches()) {
        let d = {profiles: {}, settings: {}, version: 3};
        if (fs.existsSync(f)) {
          try { d = JSON.parse(fs.readFileSync(f, "utf8")); } catch { d = null; }
          // Un fichier illisible n'est jamais remplacé : il contient les profils du joueur.
          if (!d || typeof d !== "object" || Array.isArray(d)) return {erreur: "Les profils du launcher Minecraft sont illisibles. Ouvre-le une fois, ferme-le, puis réessaie."};
        }
        d.profiles ||= {};
        const p = d.profiles[CLE];
        if (p && Object.keys(voulu).every(k => p[k] === voulu[k])) continue;
        aFaire.push([f, d, p]);
      }
      const versionPrete = fs.existsSync(version);
      if (!aFaire.length && versionPrete) return {change: false};
      // Le launcher officiel réécrit ses profils en se fermant : il effacerait le nôtre.
      if (aFaire.length && ouvert) return {erreur: "Ferme le launcher Minecraft, puis réessaie."};
      if (!versionPrete) { fs.mkdirSync(path.dirname(version), {recursive: true}); ecrire(version, JSON.stringify(fabric, null, 1)); }
      const quand = new Date().toISOString();
      for (const [f, d, p] of aFaire) {
        if (fs.existsSync(f) && !fs.existsSync(f + ".avant-amethia")) fs.copyFileSync(f, f + ".avant-amethia");
        d.profiles[CLE] = {...p, created: p?.created || quand, ...voulu, lastUsed: quand};
        ecrire(f, JSON.stringify(d, null, 2));
      }
      return {change: true};
    },
    ouvert: async () => /^"(minecraft|minecraftlauncher)\.exe"/im.test(await commande("tasklist", ["/FO", "CSV", "/NH"])),
    async trouver() {
      const x = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", p = process.env.ProgramFiles || "C:\\Program Files";
      for (const f of [path.join(x, "Minecraft Launcher", "MinecraftLauncher.exe"), path.join(p, "Minecraft Launcher", "MinecraftLauncher.exe")]) if (fs.existsSync(f)) return {fichier: f};
      const s = await commande("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "(Get-AppxPackage -Name Microsoft.4297127D64EC6).PackageFamilyName"]);
      return s.includes("Microsoft.4297127D64EC6") ? {magasin: MAGASIN} : null;
    },
    ouvrir: ou => ou.fichier ? commandeLibre(ou.fichier, []) : commandeLibre("explorer.exe", ["shell:AppsFolder\\" + ou.magasin])
  };
};
function commandeLibre(f, a) { const p = require("child_process").spawn(f, a, {detached: true, stdio: "ignore"}); p.on("error", () => {}); p.unref(); }
