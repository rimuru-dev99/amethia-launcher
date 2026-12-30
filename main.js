"use strict";
const {app, BrowserWindow, ipcMain, shell, safeStorage, net} = require("electron");
const path = require("path"), os = require("os"), fs = require("fs");
const creerCompte = require("./compte.js"), creerJeu = require("./jeu.js"), creerOfficiel = require("./officiel.js"), config = require("./config.json");

let fenetre;
function ouvrir() {
  fenetre = new BrowserWindow({
    width: 1280, height: 720, useContentSize: true, resizable: false, maximizable: false, frame: false, show: false,
    backgroundColor: "#17151d", title: "Zenium", icon: path.join(__dirname, "app", "img", "icone.png"),
    webPreferences: {preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true}
  });
  // La page est locale : elle ne part jamais ailleurs, et les liens s'ouvrent dans le navigateur.
  fenetre.webContents.on("will-navigate", e => e.preventDefault());
  fenetre.webContents.setWindowOpenHandler(({url}) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return {action: "deny"};
  });
  fenetre.once("ready-to-show", () => fenetre.show());
  fenetre.loadFile(path.join(__dirname, "app", "index.html"));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (fenetre) { fenetre.restore(); fenetre.focus(); } });
  ipcMain.on("reduire", () => fenetre?.minimize());
  ipcMain.on("fermer", () => fenetre?.close());
  app.whenReady().then(() => {
    const site = config.misesAJour;
    const compte = creerCompte({clientId: config.microsoftClientId, fichier: path.join(app.getPath("userData"), "compte.bin"), coffre: safeStorage, ouvrirLien: u => shell.openExternal(u)});
    ipcMain.handle("connecter", async () => {
      const r = await compte.connecter();
      if (r.compte && fenetre) { fenetre.restore(); fenetre.focus(); }
      return r;
    });
    ipcMain.handle("reprendre", () => compte.reprendre());
    ipcMain.handle("deconnecter", () => compte.deconnecter());
    ipcMain.on("annuler", () => compte.annuler());

    // Le jeu va dans le dossier personnel, à côté des interfaces : facile à trouver et à supprimer.
    const jeu = creerJeu({
      racine: path.join(app.getPath("home"), "Amethia", "launcher"), site, clientId: config.microsoftClientId, aller: (u, o) => net.fetch(u, o), // le réseau de Chromium supporte mieux les coupures
      voisin: path.join(app.getPath("appData"), ".minecraft")
    });
    const envoyer = (canal, o) => { if (fenetre && !fenetre.isDestroyed()) fenetre.webContents.send(canal, o); };
    const officiel = creerOfficiel({minecraft: path.join(app.getPath("appData"), ".minecraft"), icone: fs.readFileSync(path.join(__dirname, "icone-profil.txt"), "utf8").trim()});
    const parOfficiel = config.lancement === "officiel";
    async function jouerOfficiel(choix) {
      const ou = await officiel.trouver();
      if (!ou) return {erreur: "Il faut le launcher Minecraft officiel. La page de téléchargement s'ouvre dans ton navigateur.", lien: true};
      const ram = Math.min(16, Math.max(2, Math.round(Number(choix?.ram) || 4)));
      const r = await jeu.jouer({officiel: true, dire: o => envoyer("avance", o)});
      if (r.erreur) return r;
      let p;
      try { p = officiel.poser({fabric: r.fabric, dossier: r.dossier, ram}, await officiel.ouvert()); }
      catch (e) { return {erreur: "Impossible d'ajouter le profil Zenium au launcher Minecraft.", detail: e.stack}; }
      if (p.erreur) return p;
      envoyer("avance", {etape: "Ouverture du launcher Minecraft"});
      officiel.ouvrir(ou);
      return {officiel: true, version: r.version, note: r.note};
    }
    const go = Math.round(os.totalmem() / 2 ** 30);
    ipcMain.handle("etat", async () => ({...await jeu.etat(), officiel: parOfficiel, ramConseil: go <= 8 ? 2 : go <= 12 ? 3 : 4, ramMax: Math.max(2, Math.min(8, Math.floor(go / 2)))}));
    ipcMain.on("arreter", () => jeu.annuler());
    ipcMain.handle("jouer", async (e, choix) => {
      const joueur = async () => compte.pourJouer();
      if (parOfficiel && !await joueur()) {
        const r = await jouerOfficiel(choix);
        if (r.detail) console.error(r.detail);
        if (r.lien) shell.openExternal("https://www.minecraft.net/download");
        return {officiel: r.officiel, erreur: r.erreur, note: r.note, version: r.version};
      }
      if (!await joueur()) return {connexion: true};
      const r = await jeu.jouer({
        ram: choix?.ram, dire: o => envoyer("avance", o),
        joueur: async () => {
          const j = await joueur();
          if (!j) throw new Error("connexion perdue");
          return j;
        },
        fini: code => { envoyer("fini", code); if (fenetre && !fenetre.isDestroyed()) fenetre.restore(); }
      });
      if (r.detail) console.error(r.detail);
      if (r.pret && choix?.lance === "fermer") setTimeout(() => app.quit(), 1500);
      if (r.pret && choix?.lance === "reduire") fenetre?.minimize();
      return {pret: r.pret, erreur: r.erreur, note: r.note, version: r.version};
    });
    ouvrir();
  });
  app.on("window-all-closed", () => app.quit());
}
