# controller-mod-tool (beta)

_Hey so lets be completly honest here, everything below is "written" by Claude. I have chatted back and forth with this guy for a while now because I wanted these buttons to actually be useful whenver I stream games using Moonlight/Nightjar/Steam Link, so I can tell you at least that "it works on my machine". I tested on two different G8+ Bluetooth, and on one G8+ MFi. 

I also got the Android mode (Green mode) latency down by quite a lot by raising the report rate and removing the stick filters, and got the Screenshot+M-key to be detected as additional independent buttons. However I have not done any 1000fps camera validation methods with this, so it's purely based on "does this feel as unplayable as stock android mode?", to which the answer I came up with is "no". YMMV.

Making the M-key independent does sacrifice the macro bindings however, so I basically disabled those features. All of these things are however completely optional, and you can in the browser tool and TUI Python script for linux select which fixes you want to apply, and you can also see there if a certain combination is not tested -- this because every combination and setting is it's own firmware file, so the tool also validates the checksum for the correct firmware composition._

_I ain't doing this for the clout so I'm happy to admit that I could not have done this without AI assisted code. For the development here Claude Opus 5.5 was mainly used, using Codex and Gemini Neon as adversary advisors for testinng and verification._

_All right, so this opening paragraph is hand written by me, and I'll let Claude take over for the rest below._

---

Unofficial tool to add mods to game controller firmware. Supported controllers: **GameSir G8+ (Bluetooth
version)**, firmware 2.20, and **GameSir G8+ MFi (wired)**, firmware 8900 (build-only, see below). Pick the controller
type in the top row of the app.

**Two ways to use it:**

- **[Browser version](https://jun182.github.io/controller-mod-tool/web/app.html)** (no install; Chrome or Edge on any OS): builds the firmware for both controllers.
  Flashing the G8+ Bluetooth from the browser was tested on Windows (Edge); it does not work in Chrome on Linux, and
  macOS and Android are untested. Where it doesn't flash, save the zip and install it with the GameSir phone app.
  [More below](#browser-version-g8-bluetooth-and-g8-mfi).
- **Terminal app** (Linux only: Python's `curses` and BlueZ's `bluetoothctl`; arrow keys, Enter, Esc): builds for both
  controllers, flashes the G8+ Bluetooth over Bluetooth and reads back which mods the controller has.
- **G8+ MFi:** both build the file; you install it with the GameSir phone app ("local file"). // look this means we couldn't figure out how to flash it over USB and it was not worth the hassle building an entire tech stack for it when a user can just copy it to their phone

**Want your controller back the way GameSir shipped it** (for example before you sell it)? See
[Back to stock firmware](#back-to-stock-firmware).

Other GameSir models (for example the X4) and other brands are **not supported**: the edit files only match the
firmware images listed above, and the app refuses any other file.

> [!CAUTION]
> **USE AT YOUR OWN RISK. NO WARRANTY. I AM MOST DEFINITELY NOT RESPONSIBLE FOR ANY DAMAGE.**
>
> - This is an **unofficial, experimental beta**. It is **not made, endorsed or supported by GameSir** (or any other
>   controller maker). "GameSir" and "G8+" are names of their owners, used only to say which hardware this works with.
> - Flashing modified firmware **can make your controller permanently unusable ("bricked")** and **may void its
>   warranty**.
> - The software is provided **"as is", without warranty of any kind**. The authors and contributors are **not
>   liable for any damage or loss of any kind**, whatever the cause, including but not limited to: mistakes or bugs
>   in this tool or its mods, a flat or low controller battery, a laptop that goes to sleep, loses power or loses
>   Bluetooth, a flash that is cancelled or interrupted for any reason, wrong use, or a controller or firmware
>   version this tool was not tested with.
> - Only use it if you accept that you alone are responsible for what happens to your controller.

## What it does

- Finds your controller over Bluetooth and shows which of the mods below it has.
- Lets you pick mods, builds that firmware from GameSir's **official firmware 2.20** (or 8900 for the MFi version, Claude how did you forget this), flashes it over Bluetooth and
  checks afterwards that the controller reports the new mods.
- Can also save a modded firmware file without flashing (to flash later, e.g. with GameSir's phone app),
  flash a firmware file as it is, or put the controller back on stock firmware.

### Mods (G8+ Bluetooth, Android mode = green light)

| Mod | Options | Status |
|---|---|---|
| Back buttons | stock (copy a face button) / independent: L4 = BUTTON_C, R4 = BUTTON_Z (set both paddles to unmapped, "null", in the GameSir app first) / independent + **M as its own button** (gamepad button 18, which Android shows as R4; M's stock shortcuts are gone) | tested |
| Input speed | Standard (~27 updates/s, stock) / Fast (~58/s) / Fastest (~115/s) | tested together with independent back buttons |
| Stick smoothing | Stock (two filters: ~24 ms + ~8 ms lag on slow moves) / Light (first filter off) / Off (both off) | tested on one controller: no idle jitter measured, feels good in games |
| Screenshot button | stock (phone screenshot: Volume Down + Power) / **Share** (seen natively as the Share button, e.g. by Nightjar; a Steam host can treat it as Quick Access) / Android Back / a keyboard key (Print Screen, F13 or any key combo you type) / gamepad button L4 (gamepad button 17, the left partner of M = R4; needs M as its own button) | Share, Back and L4 tested; keyboard key tested with F13 on a test build (2 bytes different from the current version) |
| Bluetooth address | stock (a new address every time you pair) / fixed (keeps the same address, so a phone's or PC's old pairing could stay valid) | Tested 2026-12-09 on one controller with 2 devices (Android phone + Linux PC): after pairing both, each reconnects without pairing again. Not tested with 3+ devices or iPhone/iPad. The controller still connects to one device at a time |

Faster input speed makes the Bluetooth radio work more often, so it probably uses more battery (not measured yet).
It can also disturb DS4 mode if your phone is paired with the controller in both modes. Combinations without the
back-button mod have not been tested on a controller yet; the app warns about them.

### G8+ MFi (wired, Android/HID mode): build-only

The app builds `G8-Plus-MFi-firmware-99xx.zip` from GameSir's **official firmware 8900**; you copy it to your phone
and flash it with the GameSir phone app ("local file"). The app does not flash the MFi itself. With the controller
plugged into the laptop it shows the USB mode and, for builds made by this app, which mods are installed (read from
what Linux already knows about the device; nothing is sent to the controller).

| Mod | Options | Status |
|---|---|---|
| Back buttons | stock (copy a face button) / independent: left back button (M2) = BUTTON_C, right (M1) = BUTTON_Z (set both paddles to unmapped, "null", in the GameSir app first) / independent + **M as its own button** (gamepad button 18, which Android shows as R4; M's stock combos are gone) | tested |
| Home button | stock (held back ~0.8 s, Home + D-pad = volume) / remove Home button delay (Home + D-pad volume shortcut removed) | tested together with independent back buttons |
| Stick smoothing | Stock / Light (first filter's averaging off, est. 1-3 ms faster) / Off (also the second filter, "anti_shake", which GameSir's app has no switch for; est. ~3 ms more) | tested (no idle jitter measured, fine in games) |
| Screenshot button | stock (phone screenshot) / **Share** (seen natively as the Share button) / Android Back / gamepad button L4 (gamepad button 17, the left partner of M = R4; comes with M as its own button: one firmware change on the MFi) | tested |

**File names:** `G8-Plus-MFi-firmware-99<number>.zip`, where the number is the sum of the chosen mods:

| Mod | Number |
|---|---|
| Independent back buttons | 1 |
| Remove Home button delay | 2 |
| Stick averaging off | 4 |
| Screenshot = Android Back | 8 |
| Screenshot = Share | 16 |
| Stick smoothing Off (adds to 4) | 32 |

So 9901 = back buttons only, 9903 = back buttons + Home delay fix, 9907 = + stick averaging off, 9923 = + Share (9915 = + Back instead), 9955 = 9923 with stick smoothing Off. Starting at 9900 keeps the number above GameSir's
own firmware (8900), so the phone app accepts the file as a newer version, and the name tells you what's inside.
With M as its own button the number is 9980-9985 (9980 + 1 for the Home fix + 2 for Light or 4 for Off smoothing), above
every other file. The phone app only installs a higher number than the installed one: to go back to a lower one, rename
the file to a number above what is on the controller.

Files from this app also carry a one-byte build marker in the controller's descriptor, so the app can show which mods
are installed (tested: 9903 on a G8+ MFi, Android phone and Linux).

### Tested combinations

Combinations tested on a real controller (the app also marks these as "Tested combination"; anything else gets a
warning). Updated with each release.

**G8+ Bluetooth** (firmware 2.20)

| Back buttons | Input speed | Stick smoothing | Tested |
|---|---|---|---|
| independent | Standard | Stock | yes |
| independent | Fast | Stock | yes |
| independent | Fastest | Stock | yes |
| independent | Fastest | Light | yes |
| independent | Fastest | Off | yes |
| independent | Fastest | Off, screenshot = Share | yes |
| independent + M as its own button (R4) | Fastest | Off, screenshot = gamepad button L4 | yes |
| independent | Fastest | Off, screenshot = Android Back | yes |

**G8+ MFi** (firmware 8900)

| Back buttons | Home button | Stick smoothing | File | Tested |
|---|---|---|---|---|
| independent | stock | stock | 9901 | yes |
| independent | delay removed | stock | 9903 | yes |
| independent | delay removed | averaging off | 9907 | yes |
| independent | delay removed | averaging off, screenshot = Android Back | 9915 | yes |
| independent | delay removed | averaging off, screenshot = Share | 9923 | yes |
| independent | delay removed | smoothing Off, screenshot = Share | 9955 | yes |
| independent + M as its own button (R4) | delay removed | smoothing Off, screenshot = gamepad button L4 | 9985 | yes (same code as test build 9970) |

## What it does NOT include

**No GameSir firmware is included or distributed here**, only our own code and small edit files (lists of
"position: new bytes"). The app gets the official firmware 2.20 one of these ways:

1. you put `g8-bluetooth-firmware-2.20.zip` next to `g8tui.py` or in a `firmware/` folder there; or
2. you pick the file in the app; or
3. only if you choose so in the app: it downloads it from GameSir's own update server and saves it to `firmware/`.

Whatever the source, the app only applies mods to a file that is byte-identical to the official 2.20
(sha256 `8e5d2d0c49eecbc9e9bad78adf11e9e43a501c088693c9fdd4eea46978768160`). For the MFi the same applies to
`G8-Plus-MFi-firmware-8900.zip` (ota.bin sha256 `3c35f03453e97eedcc0e47bc59423f8c4c27d242e651918114737a98c0774fc5`).

## Browser version (G8+ Bluetooth and G8+ MFi)

No install needed: open **https://jun182.github.io/controller-mod-tool/web/app.html** in **Chrome or Edge** (Firefox, Safari
and iPhone/iPad browsers can't talk to Bluetooth devices). Building works on any OS; flashing over Bluetooth was tested
with Edge on Windows and does not work in Chrome on Linux (use the terminal app there); macOS and Android are untested. Pick GameSir's
official firmware file (the page links to GameSir's download; it can keep the file in your browser so you pick it
only once), choose the mods or a preset (**Stock**, **Faster**, **Fastest**: every non-stock preset turns on the
independent back buttons and makes the screenshot button Android Back), then either save the zip for the GameSir phone app ("local
file") or flash over Bluetooth. To flash, the controller must be in Android mode (green light) **and in pairing mode**
(light flashing rapidly), not connected to a phone or PC. A flash takes about 3 minutes.

The **G8+ MFi (wired)** tab builds the MFi zip from the official 8900 file; flash it with the GameSir phone app
("local file"), like the terminal app. The page says when a combination has not been tested on a controller.

It builds the same firmware as the terminal app, checked byte for byte. It can't read back which mods a controller
already has.

## Updates

The app shows its version in the top line (`python3 g8tui.py --version` prints it too). **Check for updates** in the
menu asks GitHub for the newest release and tells you; it never downloads or installs anything. Update with
`git pull` in the app's folder. Versions follow [Semantic Versioning](https://semver.org); 0.x versions are beta.

## Requirements

- Linux with BlueZ (`bluetoothctl`) and Bluetooth LE. Tested on Arch-based CachyOS.
- Python **3.14** or newer (no extra packages, no root).
- The controller in **Android mode** (A + Home, green light). Turn your phone's Bluetooth off while flashing: if the
  controller is connected to the phone, the laptop can't see it.

## Download and run

There is nothing to install or build: the app is a Python script.

1. Download it: on the [latest release](https://github.com/jun182/controller-mod-tool/releases/latest) click
   **Source code (zip)** and unzip it, or `git clone https://github.com/jun182/controller-mod-tool`.
2. Open a terminal in that folder and start it:

```
python3 g8tui.py
```

The first time you build a firmware, the app offers to download GameSir's official firmware for you (or put the file
in a `firmware/` folder next to `g8tui.py` yourself).

## Use

Up/Down move, Left/Right or Enter change a mod, Enter runs an action, Esc goes back / quits. Before flashing:
charge the controller, plug the laptop in, keep both close together, and don't touch the controller until the
app says Done (about 2 minutes).

**How long a flash takes:**
- **G8+ Bluetooth** (flashed by this app over Bluetooth): about **2 minutes**, with a progress percentage. Keep the
  controller on and close by until the app says Done.
- **G8+ MFi** (flashed with the GameSir phone app over the cable): **under a second**. That is normal, not a failed
  update: the controller restarts with the new firmware straight away.

Optional: you can name your own controllers in `known_controllers.json` next to the script, for example
`{"A0:5A:59:12:34:56": "spare"}`. If you name one "spare" or "test", the app warns before flashing any other.

## Back to stock firmware

To remove every mod, for example before you sell or give the controller away, flash GameSir's official firmware
back, unchanged. It is a normal flash, so the same risks and precautions apply: read the warning at the top,
[Requirements](#requirements) and [Use](#use) (charge the controller, keep it close, don't interrupt the flash) first. Use the official file the app
builds from: the terminal app finds or downloads it (see [What it does NOT include](#what-it-does-not-include)), and
the [browser version](https://jun182.github.io/controller-mod-tool/web/app.html) links to GameSir's download.

**G8+ Bluetooth** (official firmware 2.20):

- **Terminal app (Linux):** choose **Reset controller to stock firmware** (controller in Android mode, green light;
  phone Bluetooth off). It checks that the file is the official 2.20, flashes it unchanged (about 2 minutes) and
  then reads the controller back; it should say it runs stock GameSir firmware. **Tested** on one controller
  (modded -> stock 2.20 -> modded again). This is the recommended way.
- **GameSir phone app: not tested.** The app wants a file named `g8-bluetooth-firmware-<version>.zip` with a
  version higher than the controller's (stock reports 2.20). The official zip already holds only `ota.bin`, as the app requires: rename the
  zip itself (don't unzip or repack it) to `g8-bluetooth-firmware-2.22.zip` and install it as a "local file". We don't know whether the app
  compares with the controller's own version or with the last file you installed; if it refuses, use the terminal
  app on Linux, or try the browser version below.
- **Browser version (Chrome/Edge, any OS): not tested for going back.** The **Stock** preset builds the official firmware unchanged;
  flashing over Bluetooth from the browser was only tested on Windows (Edge). The controller must be in Android
  mode (green light) and in pairing mode (light flashing rapidly), not connected to a phone or PC.
  A flash takes about 3 minutes; details in [Browser version](#browser-version-g8-bluetooth-and-g8-mfi).

**G8+ MFi** (official firmware 8900, phone app; **this exact method is not tested**): rename the downloaded zip
itself to `G8-Plus-MFi-firmware-9999.zip` and install it with the GameSir phone app ("local file"). The file inside stays the
official one. The flash takes under a second, and the app may show the stock firmware as "8911". **Tested only
partly:** the official file renamed to 9100 installed fine over one of our test builds (9101) and the controller
worked normally; going back from the released 99xx builds, and the name 9999, are not tested yet.

**Afterwards:**
- G8+ Bluetooth only: remove the controller's old pairing on your phone or PC (pair again only if you keep it).
- We don't know whether a reflash resets the back-button mapping in the GameSir app. Check it: if they are still
  unmapped ("null") from the mods, map them again.

## If something goes wrong

- The flash failed but the controller still turns on in Android mode: flash again from the app.
- The controller doesn't work any more: hold **screenshot + Start for ~1 s** while it's on (recovery mode, blinking
  light blue) and update it with the **GameSir phone app**, or reset it to stock from this app.
- There is no guarantee that recovery works in every case (see the disclaimer above).

## How it works (short)

Firmware images are encrypted and protected by checksums. `g8fw.py` decrypts the official image, applies the edit
files in `mods/`, writes a one-byte marker (in the controller's HID descriptor, so the app can later read which mods
are installed), fixes the checksums, encrypts it again and checks that nothing else changed. `g8ota.py` sends it to the
controller over Bluetooth LE with the same update protocol the GameSir app uses.
`python3 g8tui.py --selftest` builds every mod combination and checks its marker (needs the official file, no network).

## Credits

Built on the work of **enij90** and their firmware patches for the Lenovo Legion G9 controller
(https://github.com/enij90/legion-g9-firmware), which runs on the same Jieli chip family. From that project we learned:

- how these Jieli firmware images are scrambled and how to unscramble them (the SFC keystream; the G8+ uses the same
  scheme with a different key, which we found ourselves),
- the approach of shipping no firmware: download the official image and apply small edit files (`offset:bytes`),
- how the back buttons are wired and remapped on a Jieli controller, which guided our G8+ work.

Our code is our own implementation; no code was copied from that project. Thank you, enij90!

## Licence

[MIT](LICENSE) for this project's own code and edit files. It covers nothing of GameSir's: their firmware stays
theirs, is not included here, and is downloaded by you from their own server.

This is an independent hobby project made for interoperability (letting the back buttons and sticks work as their
own inputs on Android and Linux). It is not affiliated with, endorsed by or supported by GameSir. If you represent
GameSir and have a concern, please open an issue and we will respond.
