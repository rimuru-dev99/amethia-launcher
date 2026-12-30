"use strict";
const $ = s => document.querySelector(s);
const PAR_DEFAUT = {police: "montserrat", theme: "sombre", fond: "ile-jour", ram: 4, lance: "fermer"};
let reglages = {...PAR_DEFAUT};
try { reglages = {...PAR_DEFAUT, ...JSON.parse(localStorage.getItem("reglages") || "{}")}; } catch { /* fichier abîmé : réglages de départ */ }

if (!/^(montserrat|bloc|simple)$/.test(reglages.police)) reglages.police = "montserrat";
if (!/^ile-(jour|soir|nuit)$/.test(reglages.fond)) reglages.fond = "ile-jour";

function appliquer() {
  document.body.dataset.police = reglages.police;
  document.body.dataset.theme = reglages.theme;
  $("#fond").style.backgroundImage = `url(img/${reglages.fond}.jpg)`;
  document.querySelectorAll(".choix").forEach(c => c.querySelectorAll("button").forEach(b => {
    b.classList.toggle("oui", b.dataset.v === reglages[c.dataset.cle]);
    b.setAttribute("aria-pressed", b.dataset.v === reglages[c.dataset.cle]);
  }));
  $("#ram").value = reglages.ram;
  $("#ram-mot").textContent = reglages.ram + " Go";
}
function changer(cle, v) {
  reglages[cle] = v;
  localStorage.setItem("reglages", JSON.stringify(reglages));
  appliquer();
}
document.querySelectorAll(".choix").forEach(c => c.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b) changer(c.dataset.cle, b.dataset.v);
}));
$("#ram").addEventListener("input", e => changer("ram", Number(e.target.value)));

const ACTUS = [
  {date: "30 décembre 2026", titre: "ZeniumMod 6.1.1", image: "amethia", texte: "Avion de chasse, avion de ligne, montures, bombes et nouveaux minerais. Avec le chat vocal.",
    suite: ["Dans Multijoueur, ajoute le serveur 162.19.252.254.", "Crée ta faction, prends des terres sur la carte et grimpe dans le classement.", "Cinq métiers t'attendent : mineur, farmer, bûcheron, hunter et forgeron.", "En jeu, la touche M ouvre le menu."]},
  {date: "26 décembre 2026", titre: "La soucoupe volante", image: "soucoupe", texte: "Quatre places, deux canons laser et un rayon qui fait monter les joueurs et les villageois.",
    suite: ["Espace pour monter, C pour descendre, clic gauche pour tirer.", "Q allume le rayon, V dépose tout le monde. Les autres créatures peuvent être transportées sous la soucoupe."]},
  {date: "26 décembre 2026", titre: "Minerai d'améthyste", image: "minerai", texte: "Outils, armure et hammer 3x3. Cherche-le dans les grottes, avec une pioche en fer.",
    suite: ["L'armure complète fait miner plus vite.", "Il y a aussi une excavatrice pour la terre, et une hache qui abat l'arbre entier."]}
];
let actu = 0;
function montrer(n) {
  actu = (n + ACTUS.length) % ACTUS.length;
  const a = ACTUS[actu];
  $("#news-date").textContent = a.date;
  $("#news-titre").textContent = a.titre;
  $("#news-image").src = `img/news-${a.image}.jpg`;
  $("#news-texte").replaceChildren(...[a.texte, ...a.suite].map(t => Object.assign(document.createElement("p"), {textContent: t})));
  document.querySelectorAll("#liste button").forEach((b, k) => b.classList.toggle("oui", k === actu));
}
$("#liste").append(...ACTUS.map((a, k) => {
  const b = document.createElement("button");
  b.append(Object.assign(document.createElement("b"), {textContent: a.titre}), Object.assign(document.createElement("small"), {textContent: a.date}));
  b.onclick = () => montrer(k);
  return b;
}));
$("#cn-image").src = `img/news-${ACTUS[0].image}.jpg`;
$("#cn-titre").textContent = ACTUS[0].titre;
$("#cn-texte").textContent = ACTUS[0].date;

// Vrais prix de la boutique du mod, en argent du jeu.
const BOUTIQUE = [
  {nom: "Lingot d'améthyste", rayon: "Minerai", prix: 900, image: "amethyst_ingot"},
  {nom: "Dynamite", rayon: "Attaque", prix: 400, image: "dynamite"},
  {nom: "TNT à la solarite", rayon: "Attaque", prix: 2500, image: "strong_tnt_side"},
  {nom: "Lingot de solarite", rayon: "Minerai", prix: 250, image: "solarite_ingot"},
  {nom: "Lampe d'améthyste", rayon: "Décoration", prix: 160, image: "amethyst_lamp"}
];
const el = (type, texte) => Object.assign(document.createElement(type), {textContent: texte || ""});
const prix = n => n.toLocaleString("fr-FR").replace(/\s/g, " ") + " $";
let objet = 0;
function vitrine(n) {
  objet = (n + BOUTIQUE.length) % BOUTIQUE.length;
  const o = BOUTIQUE[objet];
  $("#cb-image").src = `img/${o.image}.png`;
  $("#cb-rayon").textContent = o.rayon;
  $("#cb-nom").textContent = o.nom;
  $("#cb-prix").textContent = prix(o.prix);
  [...$("#points").children].forEach((p, k) => p.classList.toggle("oui", k === objet));
}
$("#points").append(...BOUTIQUE.map(() => el("i")));
$("#rayons").append(...BOUTIQUE.map(o => {
  const d = el("div"), t = el("span"), i = el("img");
  d.className = "article"; i.src = `img/${o.image}.png`; i.alt = "";
  t.append(el("b", o.nom), el("small", o.rayon), el("strong", prix(o.prix)));
  d.append(i, t);
  return d;
}));
$("#avant").onclick = () => vitrine(objet - 1);
$("#apres").onclick = () => vitrine(objet + 1);

function page(nom) {
  document.querySelectorAll("main").forEach(m => { m.hidden = m.id !== "page-" + nom; });
  document.querySelectorAll("aside [data-page]").forEach(b => {
    b.classList.toggle("oui", b.dataset.page === nom);
    b.setAttribute("aria-selected", b.dataset.page === nom);
  });
  $("#mot").classList.remove("vu");
  if (nom === "news") { localStorage.setItem("lu", ACTUS[0].titre); $("#neuf").hidden = true; }
}
$("aside").onclick = e => { const b = e.target.closest("[data-page]"); if (b) page(b.dataset.page); };
$("#cloche").onclick = $("#carte-news").onclick = () => { montrer(0); page("news"); };
$("#neuf").hidden = localStorage.getItem("lu") === ACTUS[0].titre;

const fermerReglages = () => { $("#voile").hidden = true; $("#ouvrir").focus({focusVisible: false}); };
$("#ouvrir").onclick = () => { $("#voile").hidden = false; };
$("#fin").onclick = fermerReglages;
$("#voile").onclick = e => { if (e.target === $("#voile")) fermerReglages(); };
addEventListener("keydown", e => { if (e.key === "Escape" && !$("#voile").hidden) fermerReglages(); });

let minuteur;
function dire(m, duree = 3500) {
  $("#mot").textContent = m;
  $("#mot").classList.add("vu");
  clearTimeout(minuteur);
  minuteur = setTimeout(() => $("#mot").classList.remove("vu"), duree);
}
$("#jouer").onclick = () => {
  if (!compte && !etatJeu.officiel) return demanderCompte();
  lancerJeu();
};
function demanderCompte() {
  page("profil");
  souci("Connecte-toi d'abord pour jouer.");
}

// L'installation, la mise à jour et le jeu.
let etatJeu = {}, enCours = false, enJeu = false;
const mo = n => Math.round(n / 1e6).toLocaleString("fr-FR").replace(/\s/g, " ");
function bouton() {
  const maj = etatJeu.installee && etatJeu.enLigne && etatJeu.enLigne !== etatJeu.installee;
  $("#jouer-mot").textContent = enJeu ? "En jeu" : enCours ? "Patiente" : maj ? "Mettre à jour" : etatJeu.installee || !etatJeu.enLigne ? "Jouer" : "Installer";
  $("#jouer").disabled = enCours || enJeu;
  $("#suivi").hidden = !enCours;
  $("#version").hidden = enCours;
  const v = etatJeu.installee || etatJeu.enLigne;
  $("#version").textContent = "Minecraft 26.3" + (v ? " - ZeniumMod " + v : "") + (maj ? " - la " + etatJeu.enLigne + " est disponible" : "");
}
function avancer({etape, fait, total}) {
  const pct = total ? Math.min(100, Math.floor(fait / total * 100)) : 0;
  $("#suivi-mot").textContent = etape + (total ? " : " + mo(Math.min(fait, total)) + " sur " + mo(total) + " Mo" : "...");
  $("#jauge").classList.toggle("attente", !total);
  $("#jauge i").style.width = total ? pct + "%" : "";
  $("#arreter").hidden = etape === "Démarrage de Minecraft";
}
async function verifierEtat() {
  if (!window.fenetre) return;
  etatJeu = await window.fenetre.etat();
  $("#ram").max = etatJeu.ramMax;
  if (!localStorage.getItem("reglages")) reglages.ram = etatJeu.ramConseil;
  reglages.ram = Math.min(reglages.ram, etatJeu.ramMax);
  appliquer(); bouton(); afficher();
}
async function lancerJeu() {
  enCours = true; avancer({etape: "Recherche des mises à jour"}); bouton();
  const r = await window.fenetre.jouer({ram: reglages.ram, lance: reglages.lance});
  enCours = false; enJeu = Boolean(r.pret);
  if (r.version) etatJeu = {...etatJeu, installee: r.version};
  bouton();
  if (r.connexion) { compte = null; afficher(); demanderCompte(); }
  else if (r.officiel) dire((r.note ? r.note + " " : "") + "Dans le launcher Minecraft, choisis le profil « Zenium », puis clique sur Jouer.", 30000);
  else if (r.erreur || r.note) dire(r.erreur || r.note, 9000);
}
$("#arreter").onclick = () => window.fenetre.arreter();
window.fenetre?.surAvance(o => { if (enCours) avancer(o); });
window.fenetre?.surFin(() => { enJeu = false; bouton(); verifierEtat(); });
$("#reduire").onclick = () => window.fenetre?.reduire();
$("#fermer").onclick = () => window.fenetre?.fermer();

// Le compte : la page ne connaît que le pseudo et le skin.
let compte = null, occupe = false;
const souci = t => { $("#p-souci").textContent = t || ""; };
const TETE = ["33333333", "33333333", "32222223", "22222222", "21422412", "22255222", "22666622", "22222222"], K = {1: "#fff", 2: "#c99b7c", 3: "#4a2f63", 4: "#7a3fb4", 5: "#a97a5c", 6: "#8a4f45"};
function dessiner() {
  const t = $("#tete").getContext("2d"), c = $("#corps").getContext("2d");
  t.clearRect(0, 0, 8, 8);
  c.clearRect(0, 0, 16, 32);
  if (!compte?.skin) {
    const boite = (g, f, x, y, l, h) => { g.fillStyle = f; g.fillRect(x, y, l, h); };
    for (const [g, dx] of [[t, 0], [c, 4]]) TETE.forEach((r, y) => [...r].forEach((k, x) => boite(g, K[k], x + dx, y, 1, 1)));
    boite(c, "#7a3fb4", 4, 8, 8, 12); boite(c, "#5d2c8f", 0, 8, 4, 5); boite(c, "#5d2c8f", 12, 8, 4, 5);
    boite(c, K[2], 0, 13, 4, 7); boite(c, K[2], 12, 13, 4, 7);
    boite(c, "#2f2940", 4, 20, 4, 10); boite(c, "#383049", 8, 20, 4, 10); boite(c, "#17151d", 4, 30, 8, 2);
    return;
  }
  const i = new Image(), de = compte;
  i.onload = () => {
    if (compte !== de) return;
    const neuf = i.height === 64, b = de.skin.fin ? 3 : 4;
    const p = (g, sx, sy, l, h, x, y) => g.drawImage(i, sx, sy, l, h, x, y, l, h);
    p(t, 8, 8, 8, 8, 0, 0); p(t, 40, 8, 8, 8, 0, 0);
    const retourne = (sx, sy, l, h, x, y) => { c.save(); c.translate(x + l, y); c.scale(-1, 1); p(c, sx, sy, l, h, 0, 0); c.restore(); };
    p(c, 8, 8, 8, 8, 4, 0); p(c, 20, 20, 8, 12, 4, 8); p(c, 44, 20, b, 12, 4 - b, 8); p(c, 4, 20, 4, 12, 4, 20);
    if (neuf) {
      p(c, 36, 52, b, 12, 12, 8); p(c, 20, 52, 4, 12, 8, 20);
      p(c, 20, 36, 8, 12, 4, 8); p(c, 44, 36, b, 12, 4 - b, 8); p(c, 52, 52, b, 12, 12, 8); p(c, 4, 36, 4, 12, 4, 20); p(c, 4, 52, 4, 12, 8, 20);
    } else { retourne(44, 20, 4, 12, 12, 8); retourne(4, 20, 4, 12, 8, 20); }
    p(c, 40, 8, 8, 8, 4, 0);
  };
  i.src = compte.skin.image;
}
function afficher() {
  $("#point").classList.toggle("la", Boolean(compte));
  $("#moi").dataset.nom = compte ? compte.nom : "Se connecter";
  $("#p-nom").textContent = compte ? compte.nom : occupe ? "Connexion en cours" : "Ton compte Minecraft";
  $("#p-texte").textContent = compte ? "Tu es connecté avec ton compte Minecraft. Ton rang, ta faction et tes stats sont dans le jeu, avec la touche M."
    : occupe ? "Continue dans ton navigateur : la page de Microsoft vient de s'ouvrir."
    : "Connecte-toi avec le compte Microsoft qui possède Minecraft Java. Ton mot de passe se tape sur le site de Microsoft, le launcher ne le voit jamais." + (etatJeu.officiel ? " Si la connexion n'est pas encore autorisée, clique quand même sur Jouer : le launcher Minecraft officiel prendra le relais." : "");
  $("#connecter").hidden = Boolean(compte) || occupe;
  $("#annuler").hidden = !occupe;
  $("#deconnecter").hidden = !compte;
  dessiner();
}
async function connexion(action) {
  occupe = true; souci(); afficher();
  const r = await action();
  occupe = false; compte = r.compte || null; souci(r.erreur); afficher();
}
$("#connecter").onclick = () => window.fenetre && connexion(window.fenetre.connecter);
$("#annuler").onclick = () => window.fenetre?.annuler();
$("#deconnecter").onclick = async () => { await window.fenetre.deconnecter(); compte = null; souci(); afficher(); };

montrer(0);
vitrine(0);
page("jouer");
appliquer();
afficher();
bouton();
verifierEtat();
window.fenetre?.reprendre().then(r => { if (!occupe) { compte = r.compte || null; souci(r.erreur); afficher(); } });
