"use strict";
const {contextBridge, ipcRenderer} = require("electron");
contextBridge.exposeInMainWorld("fenetre", {reduire: () => ipcRenderer.send("reduire"), fermer: () => ipcRenderer.send("fermer"),
  connecter: () => ipcRenderer.invoke("connecter"), reprendre: () => ipcRenderer.invoke("reprendre"),
  annuler: () => ipcRenderer.send("annuler"), deconnecter: () => ipcRenderer.invoke("deconnecter"),
  etat: () => ipcRenderer.invoke("etat"), jouer: choix => ipcRenderer.invoke("jouer", choix), arreter: () => ipcRenderer.send("arreter"),
  surAvance: f => ipcRenderer.on("avance", (e, o) => f(o)), surFin: f => ipcRenderer.on("fini", (e, c) => f(c))});
