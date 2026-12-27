"use strict";
// Installe Minecraft, Java, Fabric et le mod, les garde à jour, puis lance le jeu.
const fs = require("fs"), fsp = fs.promises, path = require("path"), crypto = require("crypto"), os = require("os");
const {spawn} = require("child_process");

const ADRESSES = {
  versions: "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json",
  java: "https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json",
  objets: "https://resources.download.minecraft.net/",
  fabric: "https://meta.fabricmc.net/v2/versions/loader/"
};
const PLACE = 1.6e9; // Minecraft, Java et le mod prennent environ 1 Go, avec un peu de marge.
class Souci extends Error {}
const NUMERO = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,40}$/, JAR = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,100}\.jar$/;

// Le fichier de version vient d'internet : tout est contrôlé avant de servir.
function controler(m, site) {
  const mauvais = () => new Souci("Le fichier de mise à jour est abîmé. Réessaie plus tard.");
  if (!m || ![m.version, m.minecraft, m.fabric].every(v => typeof v === "string" && NUMERO.test(v)) || !Array.isArray(m.mods) || !m.mods.length) throw mauvais();
  const noms = new Set();
  const mods = m.mods.map(f => {
    if (!f || typeof f.nom !== "string" || !JAR.test(f.nom) || noms.has(f.nom.toLowerCase()) || !/^[0-9a-f]{64}$/.test(f.sha256) || !Number.isSafeInteger(f.taille) || f.taille <= 0) throw mauvais();
    noms.add(f.nom.toLowerCase());
    let url;
    try { url = new URL(f.url || encodeURIComponent(f.nom), site); } catch { throw mauvais(); }
    if (url.protocol !== "https:" && url.origin !== new URL(site).origin) throw mauvais();
    return {nom: f.nom, sha256: f.sha256, taille: f.taille, url: url.href};
  });
  return {version: m.version, minecraft: m.minecraft, fabric: m.fabric, mods};
}

module.exports = function creer({racine, site, voisin, adresses = ADRESSES, clientId = "", parallele = 12, aller = fetch}) {
  const dans = (...p) => {
    const f = path.resolve(racine, ...p);
    if (!f.startsWith(path.resolve(racine) + path.sep)) throw new Souci("Chemin de fichier refusé.");
    return f;
  };
  const jeu = () => dans("jeu"), fichierEtat = () => dans("etat.json");
  let partie = null, arret = null, occupe = false;

  const lire = async f => { try { return JSON.parse(await fsp.readFile(f, "utf8")); } catch { return null; } };
  async function ecrire(f, o) {
    await fsp.mkdir(path.dirname(f), {recursive: true});
    await fsp.writeFile(f + ".part", typeof o === "string" ? o : JSON.stringify(o, null, 1));
    await fsp.rename(f + ".part", f);
  }
  async function empreinte(f, algo) {
    const h = crypto.createHash(algo);
    for await (const b of fs.createReadStream(f)) h.update(b);
    return h.digest("hex");
  }
  const panne = e => {
    if (e instanceof Souci) return e;
    if (e.code === "ENOSPC") return new Souci("Il n'y a plus de place sur ton disque.");
    if (["EBUSY", "EPERM", "EACCES"].includes(e.code)) return new Souci("Un fichier du jeu est déjà utilisé. Ferme Minecraft, puis réessaie.");
    return null;
  };

  async function texte(url, signal) {
    let dernier;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await aller(url, {cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(20000)])});
        if (r.ok) return await r.text();
        dernier = r.status;
        if (r.status < 500 && r.status !== 429) break;
      } catch { if (signal.aborted) throw new Souci("Installation arrêtée."); }
      if (i < 2) await new Promise(o => setTimeout(o, 600 * (i + 1)));
    }
    throw new Souci(dernier ? "Le téléchargement a échoué (erreur " + dernier + "). Réessaie plus tard." : "Pas de réponse. Vérifie ta connexion internet.");
  }
  // Une fiche déjà enregistrée et intacte sert sans internet.
  async function fiche(nom, url, signal, sha1) {
    const f = dans("fiches", nom);
    try {
      const t = await fsp.readFile(f);
      if (!sha1 || crypto.createHash("sha1").update(t).digest("hex") === sha1) return JSON.parse(t);
    } catch { /* absente ou abîmée : on la reprend */ }
    const t = await texte(typeof url === "function" ? await url() : url, signal);
    if (sha1 && crypto.createHash("sha1").update(t).digest("hex") !== sha1) throw new Souci("Un fichier est arrivé abîmé. Réessaie.");
    let j;
    try { j = JSON.parse(t); } catch { throw new Souci("Un fichier est arrivé abîmé. Réessaie."); }
    await ecrire(f, t);
    return j;
  }

  async function bon(f, d, complet) {
    let s;
    try { s = await fsp.stat(f); } catch { return false; }
    return s.isFile() && s.size === d.taille && (!(complet || d.sur) || await empreinte(f, d.algo) === d.hash);
  }
  async function telecharger(d, signal, avance) {
    await fsp.mkdir(path.dirname(d.vers), {recursive: true});
    const tmp = d.vers + ".part";
    if (d.copie) {
      try {
        if (await empreinte(d.copie, d.algo) === d.hash) { await fsp.copyFile(d.copie, tmp); await fsp.rename(tmp, d.vers); avance(d.taille); return; }
      } catch (e) { if (panne(e) && e.code === "ENOSPC") throw e; }
    }
    let code, abime = false;
    for (let i = 0; i < 4; i++) {
      let recu = 0;
      try {
        // Coupe seulement si plus rien n'arrive pendant 30 secondes.
        const muet = new AbortController();
        let garde = setTimeout(() => muet.abort(), 30000);
        try {
          const r = await aller(d.url, {signal: AbortSignal.any([signal, muet.signal])});
          if (!r.ok) { code = r.status; await r.body?.cancel(); throw new Error("http"); }
          const h = crypto.createHash(d.algo), sortie = await fsp.open(tmp, "w");
          try {
            for await (const b of r.body) {
              clearTimeout(garde); garde = setTimeout(() => muet.abort(), 30000);
              if (recu + b.length > d.taille) { abime = true; throw new Error("trop long"); }
              h.update(b); await sortie.write(b); recu += b.length; avance(b.length);
            }
          } finally { await sortie.close(); }
          if (recu !== d.taille || h.digest("hex") !== d.hash) { abime = true; throw new Error("abîmé"); }
        } finally { clearTimeout(garde); }
        await fsp.rename(tmp, d.vers);
        return;
      } catch (e) {
        avance(-recu);
        await fsp.rm(tmp, {force: true}).catch(() => {});
        if (signal.aborted) throw new Souci("Installation arrêtée.");
        if (panne(e)) throw panne(e);
      }
      await new Promise(o => setTimeout(o, 500 * (i + 1)));
    }
    throw new Souci(abime ? "Un fichier arrive abîmé. Réessaie plus tard." : code ? "Le téléchargement a échoué (erreur " + code + "). Réessaie plus tard." : "La connexion a coupé. Réessaie, le téléchargement reprendra où il en était.");
  }
  async function enParallele(liste, f) {
    let i = 0, echec = null;
    await Promise.all(Array.from({length: Math.min(parallele, liste.length)}, async () => {
      while (i < liste.length && !echec) try { await f(liste[i++]); } catch (e) { echec ||= e; }
    }));
    if (echec) throw echec;
  }

  const permis = regles => !regles || regles.reduce((oui, r) => {
    if (r.features) return oui; // démo, taille de fenêtre, partie rapide : jamais utilisés ici
    const o = r.os || {};
    const va = (!o.name || o.name === "windows") && (!o.arch || o.arch === (os.arch() === "ia32" ? "x86" : os.arch())) && !(o.versionRange && o.versionRange.max);
    return va ? r.action === "allow" : oui;
  }, false);
  const maven = nom => { const [g, a, v, c] = nom.split(":"); return `${g.replaceAll(".", "/")}/${a}/${v}/${a}-${v}${c ? "-" + c : ""}.jar`; };

  // Dresse la liste de tout ce qu'il faut pour cette version.
  const ficheFabric = (m, signal) => fiche(`fabric-${m.minecraft}-${m.fabric}.json`, `${adresses.fabric}${m.minecraft}/${m.fabric}/profile/json`, signal);
  async function recette(m, signal) {
    const v = await fiche(`minecraft-${m.minecraft}.json`, async () => {
      const x = JSON.parse(await texte(adresses.versions, signal)).versions.find(y => y.id === m.minecraft);
      if (!x) throw new Souci("Minecraft " + m.minecraft + " est introuvable.");
      return x.url;
    }, signal);
    const fabric = await ficheFabric(m, signal);
    // Fabric ne donne ni la taille ni l'empreinte de son propre fichier : on les demande une fois, puis on les garde.
    const vides = fabric.libraries.filter(l => !l.sha1 || !l.size);
    for (const l of vides) {
      const u = new URL(maven(l.name), l.url).href, sha1 = (await texte(u + ".sha1", signal)).trim().slice(0, 40);
      const r = await aller(u, {method: "HEAD", signal: AbortSignal.any([signal, AbortSignal.timeout(20000)])}).catch(() => null);
      l.sha1 = sha1; l.size = Number(r?.headers.get("content-length"));
      if (!/^[0-9a-f]{40}$/.test(sha1) || !r?.ok || !l.size) throw new Souci("Fabric ne répond pas. Réessaie plus tard.");
    }
    if (vides.length) await ecrire(dans("fiches", `fabric-${m.minecraft}-${m.fabric}.json`), fabric);
    const cle = os.arch() === "arm64" ? "windows-arm64" : "windows-x64", c = v.javaVersion.component;
    const java = await fiche(`${c}-${cle}.json`, async () => {
      const x = JSON.parse(await texte(adresses.java, signal))[cle]?.[c]?.[0];
      if (!x) throw new Souci("Java est introuvable pour ce PC.");
      return x.manifest.url;
    }, signal);
    const index = await fiche(`objets-${v.assetIndex.id}-${v.assetIndex.sha1.slice(0, 8)}.json`, v.assetIndex.url, signal, v.assetIndex.sha1);
    await ecrire(dans("assets", "indexes", v.assetIndex.id + ".json"), index);

    const liste = [], classes = new Map();
    const ajouter = (vers, d, plus) => { const f = dans(...vers.split("/")); liste.push({vers: f, url: d.url, taille: d.size, hash: d.sha1, algo: "sha1", ...plus}); return f; };
    const proche = (...p) => voisin && path.join(voisin, ...p);
    for (const l of fabric.libraries) {
      const p = maven(l.name), q = l.name.split(":");
      classes.set([q[0], q[1], q[3]].join(":"), ajouter("libraries/" + p, {url: new URL(p, l.url).href, size: l.size, sha1: l.sha1}, {sur: true}));
    }
    for (const l of v.libraries) {
      if (!permis(l.rules)) continue;
      const q = l.name.split(":"), k = [q[0], q[1], q[3]].join(":"), a = l.downloads.artifact;
      if (!classes.has(k)) classes.set(k, ajouter("libraries/" + a.path, a, {sur: true, copie: proche("libraries", a.path)}));
    }
    const client = ajouter(`versions/${m.minecraft}.jar`, v.downloads.client, {sur: true, copie: proche("versions", m.minecraft, m.minecraft + ".jar")});
    for (const [p, x] of Object.entries(java.files)) if (x.type === "file") ajouter(`java/${c}/${p}`, x.downloads.raw);
    const vus = new Set();
    for (const o of Object.values(index.objects)) {
      if (vus.has(o.hash)) continue;
      vus.add(o.hash);
      const p = o.hash.slice(0, 2) + "/" + o.hash;
      ajouter("assets/objects/" + p, {url: adresses.objets + p, size: o.size, sha1: o.hash}, {copie: proche("assets", "objects", p)});
    }
    return {v, fabric, liste, classes: [...classes.values(), client], java: dans("java", c, "bin", "javaw.exe")};
  }

  async function manifeste(signal) {
    if (!site) throw new Souci("L'adresse des mises à jour n'est pas encore réglée.");
    let j;
    try { j = JSON.parse(await texte(site, signal)); } catch (e) { throw e instanceof Souci ? e : new Souci("Le fichier de mise à jour est abîmé. Réessaie plus tard."); }
    return controler(j, site);
  }
  async function installe() {
    const e = await lire(fichierEtat());
    try { if (!e?.manifeste) return null;
      // Une adresse locale, utilisée pour tester, ne vaut plus rien au lancement suivant.
      const mods = e.manifeste.mods.map(({url, ...f}) => /^https:/.test(url) ? {...f, url} : f);
      return {...e, manifeste: controler({...e.manifeste, mods}, site || "https://localhost/")}; } catch { return null; }
  }

  async function installer(dire, signal, officiel) {
    dire({etape: "Recherche des mises à jour"});
    const avant = await installe();
    let m, note = null;
    try { m = await manifeste(signal); }
    catch (e) {
      // Sans internet, on joue avec la version déjà installée.
      if (signal.aborted || !avant) throw signal.aborted ? new Souci("Installation arrêtée.") : e;
      m = avant.manifeste; note = "Mise à jour impossible : le jeu se lance avec la version " + m.version + ".";
    }
    // Avec le launcher officiel, c'est lui qui télécharge Minecraft et Java.
    const r = officiel ? {liste: [], fabric: await ficheFabric(m, signal)} : await recette(m, signal);
    const mods = m.mods.map(f => ({vers: dans("mods-prets", f.sha256 + ".jar"), url: f.url, taille: f.taille, hash: f.sha256, algo: "sha256", sur: true}));
    const tout = [...r.liste, ...mods], manque = [];
    dire({etape: "Vérification des fichiers"});
    await enParallele(tout, async d => { if (!await bon(d.vers, d, avant?.verifier)) manque.push(d); });
    const total = manque.reduce((s, d) => s + d.taille, 0);
    if (total) {
      const d = await fsp.statfs(racine);
      if (d.bavail * d.bsize < Math.min(PLACE, total * 1.3)) throw new Souci("Il manque de la place sur ton disque : libère environ " + Math.ceil(total * 1.3 / 1e9) + " Go.");
      const etape = avant ? (avant.manifeste.version === m.version ? "Réparation des fichiers" : "Mise à jour vers la " + m.version) : "Installation du jeu";
      let fait = 0, vu = 0;
      const avance = n => { fait += n; if (Date.now() - vu > 120) { vu = Date.now(); dire({etape, fait, total}); } };
      dire({etape, fait, total});
      await enParallele(manque, d => telecharger(d, signal, avance));
    }
    if (signal.aborted) throw new Souci("Installation arrêtée.");
    await poser(m, avant);
    return {m, r, note, telecharge: total};
  }
  // Remplace les mods posés par le launcher. Ceux que le joueur a ajoutés lui-même restent.
  async function poser(m, avant) {
    const dossier = path.join(jeu(), "mods");
    await fsp.mkdir(dossier, {recursive: true});
    const garder = new Set(m.mods.map(f => f.nom.toLowerCase()));
    const anciens = new Set([...(avant?.poses || []), ...(avant?.manifeste.mods.map(f => f.nom) || [])].map(n => n.toLowerCase()));
    for (const n of await fsp.readdir(dossier)) {
      const b = n.toLowerCase();
      if (!garder.has(b) && (anciens.has(b) || /^amethia-mod-.*\.jar$/.test(b))) await fsp.rm(path.join(dossier, n));
    }
    for (const f of m.mods) {
      const vers = path.join(dossier, f.nom);
      if (await bon(vers, {taille: f.taille, hash: f.sha256, algo: "sha256", sur: true})) continue;
      await fsp.copyFile(dans("mods-prets", f.sha256 + ".jar"), vers + ".part");
      await fsp.rename(vers + ".part", vers);
    }
    await ecrire(fichierEtat(), {manifeste: m, poses: m.mods.map(f => f.nom)});
    const utiles = new Set(m.mods.map(f => f.sha256 + ".jar"));
    for (const n of await fsp.readdir(dans("mods-prets"))) if (!utiles.has(n)) await fsp.rm(dans("mods-prets", n), {force: true});
  }

  function arguments_({m, r}, joueur, ram) {
    const natifs = dans("natifs", m.minecraft);
    const mots = {
      auth_player_name: joueur.nom, auth_uuid: joueur.uuid, auth_access_token: joueur.jeton, auth_xuid: "", clientid: clientId,
      version_name: r.fabric.id, version_type: "Amethia", game_directory: jeu(), assets_root: dans("assets"), assets_index_name: r.v.assetIndex.id,
      natives_directory: natifs, launcher_name: "Amethia", launcher_version: "1", classpath: r.classes.join(path.delimiter)
    };
    const mettre = l => (l || []).flatMap(a => typeof a === "string" ? [a] : a.rules && (a.rules.some(x => x.features) || !permis(a.rules)) ? [] : [].concat(a.value))
      .map(a => a.replace(/\$\{(\w+)\}/g, (t, k) => k in mots ? mots[k] : t));
    fs.mkdirSync(natifs, {recursive: true});
    return [`-Xmx${ram}G`, "-XX:+UseZGC", "-XX:+UseCompactObjectHeaders", "-XX:+UseStringDeduplication",
      ...mettre(r.v.arguments.jvm), ...mettre(r.fabric.arguments.jvm), r.fabric.mainClass, ...mettre(r.v.arguments.game), ...mettre(r.fabric.arguments.game)];
  }
  // Rend la main quand la fenêtre du jeu est prête.
  async function demarrer(pret, joueur, ram, dire, fini) {
    const journal = dans("dernier-lancement.log"), sortie = fs.openSync(journal, "w");
    dire({etape: "Démarrage de Minecraft"});
    let code, ouvert = false;
    try { partie = spawn(pret.r.java, arguments_(pret, joueur, ram), {cwd: jeu(), detached: true, stdio: ["ignore", sortie, sortie], windowsHide: false}); }
    finally { fs.closeSync(sortie); }
    const p = partie;
    const sortieJeu = new Promise(o => { p.once("error", () => o(code = -1)); p.once("exit", c => o(code = c ?? -1)); });
    sortieJeu.then(async c => {
      if (partie === p) partie = null;
      // Après un plantage, tous les fichiers seront recontrôlés au prochain lancement.
      if (c !== 0) { const e = await lire(fichierEtat()); if (e) await ecrire(fichierEtat(), {...e, verifier: true}).catch(() => {}); }
      if (ouvert) fini?.(c);
    });
    p.unref();
    for (let i = 0; i < 240 && code === undefined; i++) {
      await Promise.race([sortieJeu, new Promise(o => setTimeout(o, 500))]);
      if (/Sound engine started|Created: .*textures\/atlas/.test(await fsp.readFile(journal, "utf8").catch(() => ""))) break;
    }
    if (code !== undefined && code !== 0) throw new Souci("Minecraft s'est arrêté au démarrage. Réessaie, et si ça recommence, envoie le fichier « dernier-lancement.log » à l'équipe.");
    ouvert = code === undefined;
    if (!ouvert) fini?.(code);
    return p.pid;
  }

  return {
    controler,
    // Ce que l'accueil affiche : la version installée et celle en ligne.
    async etat() {
      const e = await installe();
      let enLigne = null;
      if (site) try { enLigne = (await manifeste(AbortSignal.timeout(8000))).version; } catch { /* hors ligne */ }
      return {installee: e?.manifeste.version || null, enLigne};
    },
    async jouer({joueur, ram, dire = () => {}, fini, lancer = true, officiel = false}) {
      if (partie) return {erreur: "Minecraft est déjà ouvert."};
      if (occupe) return {erreur: "L'installation est déjà en cours."};
      occupe = true; arret = new AbortController();
      try {
        await fsp.mkdir(racine, {recursive: true});
        const pret = await installer(dire, arret.signal, officiel);
        arret = null; // une fois le jeu lancé, il n'y a plus rien à annuler
        const pid = lancer && !officiel ? await demarrer(pret, await joueur(), Math.min(16, Math.max(2, Math.round(Number(ram) || 4))), dire, fini) : null;
        return {pret: true, version: pret.m.version, note: pret.note, telecharge: pret.telecharge, pid, fabric: pret.r.fabric, dossier: jeu()};
      } catch (e) { return {erreur: (panne(e) || new Souci("Le lancement a échoué. Réessaie.")).message, detail: e.stack}; }
      finally { occupe = false; arret = null; }
    },
    annuler: () => arret?.abort()
  };
};
