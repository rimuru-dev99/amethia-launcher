"use strict";
// Connexion Microsoft -> Xbox -> Minecraft. Le mot de passe est tapé dans le navigateur, jamais ici.
const http = require("http"), crypto = require("crypto"), fs = require("fs");

const ADRESSES = {
  autoriser: "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize",
  jeton: "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
  xbox: "https://user.auth.xboxlive.com/user/authenticate",
  xsts: "https://xsts.auth.xboxlive.com/xsts/authorize",
  minecraft: "https://api.minecraftservices.com/authentication/login_with_xbox",
  profil: "https://api.minecraftservices.com/minecraft/profile"
};
const PORTEE = "XboxLive.signin offline_access";
const XSTS = {
  2148916233: "Ce compte Microsoft n'a pas de profil Xbox. Crée-le sur xbox.com, puis réessaie.",
  2148916235: "Xbox n'est pas disponible dans le pays de ce compte.",
  2148916238: "C'est un compte enfant : un adulte doit l'ajouter à sa famille Microsoft."
};
class Souci extends Error {}
const b64 = b => b.toString("base64url");

module.exports = function creer({clientId, fichier, coffre, ouvrirLien, adresses = ADRESSES, delai = 300000}) {
  let session = null, annuler = null, essai = 0;

  async function appel(url, options, erreurs = {}) {
    let r;
    try { r = await fetch(url, {...options, signal: AbortSignal.timeout(20000)}); }
    catch { throw new Souci("Pas de réponse. Vérifie ta connexion internet."); }
    const corps = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Souci(XSTS[corps.XErr] || erreurs[r.status] || "La connexion a échoué (erreur " + r.status + ").");
      e.refuse = corps.error === "invalid_grant";
      throw e;
    }
    return corps;
  }
  const json = o => ({method: "POST", headers: {"Content-Type": "application/json", Accept: "application/json"}, body: JSON.stringify(o)});
  const jeton = champs => appel(adresses.jeton, {method: "POST", body: new URLSearchParams({client_id: clientId, scope: PORTEE, ...champs})});

  function garder(refresh) {
    // Sans le coffre de Windows, on ne garde rien plutôt que d'écrire le jeton en clair.
    if (refresh && coffre.isEncryptionAvailable()) fs.writeFileSync(fichier, coffre.encryptString(refresh));
  }
  async function skin(profil) {
    const s = (profil.skins || []).find(x => x.state === "ACTIVE");
    if (!s) return null;
    try {
      const r = await fetch(s.url.replace(/^http:\/\/textures\.minecraft\.net/, "https://textures.minecraft.net"), {signal: AbortSignal.timeout(10000)});
      return r.ok ? {image: "data:image/png;base64," + Buffer.from(await r.arrayBuffer()).toString("base64"), fin: s.variant === "SLIM"} : null;
    } catch { return null; }
  }
  async function entrer(ms, numero) {
    const xbl = await appel(adresses.xbox, json({Properties: {AuthMethod: "RPS", SiteName: "user.auth.xboxlive.com", RpsTicket: "d=" + ms.access_token}, RelyingParty: "http://auth.xboxlive.com", TokenType: "JWT"}));
    const xsts = await appel(adresses.xsts, json({Properties: {SandboxId: "RETAIL", UserTokens: [xbl.Token]}, RelyingParty: "rp://api.minecraftservices.com/", TokenType: "JWT"}));
    const mc = await appel(adresses.minecraft, json({identityToken: `XBL3.0 x=${xsts.DisplayClaims.xui[0].uhs};${xsts.Token}`}), {403: "Minecraft n'a pas encore autorisé ce launcher."});
    const p = await appel(adresses.profil, {headers: {Authorization: "Bearer " + mc.access_token}}, {404: "Ce compte n'a pas Minecraft Java."});
    const image = await skin(p);
    if (numero !== essai) throw new Souci("Connexion annulée.");
    garder(ms.refresh_token);
    session = {nom: p.name, uuid: p.id, skin: image, jeton: mc.access_token, fin: Date.now() + mc.expires_in * 1000};
    return public_();
  }
  // La page ne reçoit jamais les jetons.
  const public_ = () => session && {nom: session.nom, uuid: session.uuid, skin: session.skin};

  function attendreCode() {
    const verif = b64(crypto.randomBytes(48)), etat = b64(crypto.randomBytes(24));
    return new Promise((oui, non) => {
      const serveur = http.createServer((q, r) => {
        const u = new URL(q.url, "http://localhost");
        if (u.pathname !== "/" || u.searchParams.get("state") !== etat) { r.writeHead(404); r.end(); return; }
        const code = u.searchParams.get("code");
        r.writeHead(200, {"Content-Type": "text/html; charset=utf-8", Connection: "close"});
        r.end(`<!doctype html><meta charset=utf-8><title>Amethia</title><body style="background:#17151d;color:#f4f2f8;font:20px system-ui;display:grid;place-items:center;height:90vh">${code ? "C'est bon, tu peux fermer cette page et revenir au launcher." : "Connexion annulée. Tu peux fermer cette page."}`);
        finir(code ? null : new Souci("Connexion annulée."), code);
      });
      const minuteur = setTimeout(() => finir(new Souci("Connexion trop longue. Réessaie.")), delai);
      let retour;
      const finir = (e, code) => {
        clearTimeout(minuteur); annuler = null; serveur.close();
        e ? non(e) : oui({code, code_verifier: verif, redirect_uri: retour});
      };
      annuler = () => finir(new Souci("Connexion annulée."));
      serveur.on("error", () => finir(new Souci("Impossible d'attendre la réponse de Microsoft.")));
      serveur.listen(0, "127.0.0.1", () => {
        retour = "http://localhost:" + serveur.address().port;
        ouvrirLien(adresses.autoriser + "?" + new URLSearchParams({
          client_id: clientId, response_type: "code", redirect_uri: retour, scope: PORTEE, state: etat, prompt: "select_account",
          code_challenge: b64(crypto.createHash("sha256").update(verif).digest()), code_challenge_method: "S256"
        }));
      });
    });
  }
  const propre = f => async () => {
    try { return {compte: await f()}; }
    catch (e) { return {erreur: e instanceof Souci ? e.message : "La connexion a échoué."}; }
  };
  return {
    pret: () => Boolean(clientId),
    // Réservé au lancement du jeu : ne passe jamais par la page.
    async pourJouer() {
      if (session && session.fin - Date.now() < 600000) await this.reprendre();
      return session && session.fin > Date.now() ? {nom: session.nom, uuid: session.uuid, jeton: session.jeton} : null;
    },
    connecter: propre(async () => {
      if (!clientId) throw new Souci("La connexion Microsoft n'est pas encore activée sur ce launcher.");
      annuler?.();
      const numero = ++essai;
      const code = await attendreCode();
      return entrer(await jeton({grant_type: "authorization_code", ...code}), numero);
    }),
    reprendre: propre(async () => {
      if (!clientId || !fs.existsSync(fichier) || !coffre.isEncryptionAvailable()) return null;
      const numero = ++essai;
      let refresh;
      try { refresh = coffre.decryptString(fs.readFileSync(fichier)); } catch { fs.rmSync(fichier, {force: true}); return null; }
      try { return await entrer(await jeton({grant_type: "refresh_token", refresh_token: refresh}), numero); }
      catch (e) { if (e.refuse) { fs.rmSync(fichier, {force: true}); throw new Souci("Ta connexion a expiré. Reconnecte-toi."); } throw e; }
    }),
    annuler: () => { essai++; annuler?.(); },
    deconnecter: () => { essai++; annuler?.(); session = null; fs.rmSync(fichier, {force: true}); }
  };
};
