# Zenium Launcher

A free, open source Windows launcher for **Zenium** (formerly Amethia), a modded Minecraft faction server. The interface is in French.

![The launcher](docs/launcher.png)

## What it does

- Signs you in with your Microsoft account, on Microsoft's own website. The launcher never sees your password.
- Installs Minecraft 26.3, Java and Fabric from their official servers.
- Installs the Zenium mod and keeps it up to date. Every file is checked before it is used.
- Starts the game, or adds a "Zenium" profile to the official Minecraft launcher and opens it.

You need to own Minecraft: Java Edition.

## What it changes on your computer

| Where | What |
|---|---|
| `%USERPROFILE%\Amethia\launcher` | The game, the mod and your worlds |
| `%APPDATA%\.minecraft` | The Fabric version and a profile named "Zenium", only when the official launcher is used. Your profiles are copied to a `.avant-amethia` file first |
| `%APPDATA%\Amethia` | Your settings and your encrypted sign-in |

To uninstall, open Windows **Settings > Apps**, choose **Amethia**, then **Uninstall**. Your worlds are kept: delete the folders above yourself if you no longer want them.

## The mod is separate

This repository contains the launcher only. The Zenium mod is **not open source** and is not included in the installer. The launcher downloads it from the address in `config.json`, and checks its SHA-256 against the update file.

## Build it yourself

You need Windows and [Node.js](https://nodejs.org) 22 or later.

```
npm ci
npm start
npm run installeur
```

The installer is written to `dist`. The same steps run on GitHub for every release: see `.github/workflows/installeur.yml`.

## Images

- **Backgrounds and news images:** rendered in Blender by `dessins/scene.py`, with textures from [Trailers Vision](https://modrinth.com/resourcepack/trailers-vision) 4.7.0 by DiamondIsntHere and Roxtro, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The textures were placed on 3D models, lit and tinted. These images are shared under CC BY 4.0 too, not MIT. The pack itself is not in this repository.
- **Shop items, sword and vehicles:** made for this project (`dessins/textures.py` and `dessins/modeles`).
- **Logo, icon and big letter:** made by the owner of Zenium. They are the name and mark of the server, so they are **not** covered by the MIT license: please replace them if you reuse this launcher. Their pink surface looks like a recoloured Minecraft amethyst block.
- **Font:** Montserrat is under the SIL Open Font License, in `app/fonts/montserrat-licence.txt`.

To render the backgrounds again, from a folder with a short path, first extract Trailers Vision into `dessins/pack`, then run:

```
python dessins/textures.py
blender -b --factory-startup -P dessins/scene.py -- output 100 48
```

This project was made with the help of an AI assistant (Claude).

## Privacy policy

- The launcher has no ads, no statistics and no tracking.
- It connects to Microsoft, Xbox and Minecraft services to sign you in, to Mojang, Fabric and Modrinth to download the game, and to the address in `config.json` to download the mod.
- Your sign-in is stored on your computer only, encrypted by Windows. "Se déconnecter" deletes it.
- Nothing is sent to the Zenium team.

## Code signing policy

See [CODE_SIGNING.md](CODE_SIGNING.md).

## License

[MIT](LICENSE), except the logo, the icon and the background images (see [Images](#images)). Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
