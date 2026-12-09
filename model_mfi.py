"""GameSir G8+ MFi (wired USB) model for the mod tool: mods, build, file check and a read-only USB look.

Build-only (user decision 2026-11-22): the app saves G8-Plus-MFi-firmware-<ver>.zip and the user flashes it with the
GameSir phone app ("local file"). Nothing here sends anything to the controller.

Build marker: hat physical max in the Android-mode descriptor, area offset 0x30a36 (stock `46 3b 01`). Our builds
write 0x20 | mask (0x40 | (mask & 0xF) when mask has bit 0x10; 0x80 | mask when it has bit 0x20). 0x3b = stock 8900 or a build without a marker (e.g. our 9106/9107 test builds).
MKEY + SHOTPAD (M = R4, screenshot = L4; always together on MFi) is not in the marker byte (no bits left): the marker holds
the other mods and MKEY_SIG in the descriptor (buttons 17-24, not in stock) says M is on, like the BT model.
"""

import base64
import hashlib
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS.parent / "mfi"))  # private repo layout; in the release repo mfifw.py sits next to this
import mfifw  # noqa: E402

KEY = "mfi"
NAME = "G8+ MFi (wired)"
BLURB = ("USB cable only. The app builds a firmware file; you flash it with the GameSir phone app (takes under a "
         "second; that is normal).")
BASE = "8900"
STOCK_NAME = "G8-Plus-MFi-firmware-8900.zip"
# GameSir's update server, base64 (same as in g8tui.py: not plain text in the source; nothing secret about it).
STOCK_URL = base64.b64decode("aHR0cHM6Ly9vdGEueGlhb2ppLmNvbS9kb3dubG9hZC8=").decode() + STOCK_NAME
IMAGE_SIZE = mfifw.IMAGE_SIZE
CAN_FLASH = False
MARKER_TESTED = True  # 9903 (mask 3, marker 0x23) flashed 2026-11-22: buttons OK on phone + Linux, marker read back over USB

MARKER_OFFSET = 0x30a36
MARKER_STOCK, MARKER_BASE, MARKER_BASE2 = 0x3B, 0x20, 0x40  # 0x20|mask; masks with bit 0x10: 0x40|(mask & 0xF)
HAT_ITEM = re.compile(rb"\x35\x00\x46(.)\x01\x65\x14", re.S)

PADDLES, HOME, STICKAVG, SHOTBACK, SHOTSHARE, ANTISHAKE = 1, 2, 4, 8, 16, 32
MKEY, SHOTPAD = 64, 128  # M = gamepad button 18 (R4) / screenshot = button 17 (L4): one edit file, so always together
MKEY_SIG = bytes.fromhex("050919112918")  # descriptor with MKEY: usage page button, usages 17-24 (stock has none)
MKEY_SIG_OFFSET = 0x30a67
MODS_DIRS = [TOOLS / "mods/mfi", TOOLS.parent / "mfi/v9106", TOOLS.parent / "mfi/v9107"]
EDITS = {PADDLES: ["edits.txt"], HOME: ["edits_home.txt"], STICKAVG: ["edits_stick_avg.txt"],
         SHOTBACK: ["edits_shotback.txt"], SHOTSHARE: ["edits_shotshare.txt"],
         ANTISHAKE: ["edits_antishake_off.txt"],  # the files the tested 9106 / 9107 were built from
         MKEY: ["edits_mkey.txt"], SHOTPAD: []}  # = mfi/v9970; its builder replaces PADDLES' edits.txt (see mod_files)
TESTED = {0: "stock", PADDLES: "9106", PADDLES | HOME: "9107, 9903 (marked, 2026-11-22)",
          PADDLES | HOME | STICKAVG | SHOTBACK: "9915 (2026-11-22)",
          PADDLES | HOME | STICKAVG | SHOTSHARE: "9923 (2026-11-22)",
          PADDLES | HOME | STICKAVG | ANTISHAKE | SHOTSHARE: "9955 (2026-11-22, smoothing Off)",
          PADDLES | HOME | STICKAVG | ANTISHAKE | MKEY | SHOTPAD: "9970 (unmarked, M = R4 + screenshot = L4, 2026-12-09)"}
FEATURES = [
    ("Back buttons", False, [
        (0, "Stock back buttons", "copy a face button (programmable)", None),
        (PADDLES, "Independent back buttons", "left back button (M2) = BUTTON_C, right (M1) = BUTTON_Z (Android/HID mode); set both paddles to "
         "unmapped (null) in the GameSir app, or they still copy a face button", None),
        (PADDLES | MKEY, "Independent back buttons + M as its own button", "M and the screenshot button next to it become two "
         "extra buttons, sent only to the game: screenshot = gamepad button 17, M = 18 (Android shows them as L4 and R4, "
         "left to right as they sit). No stock M combos (turbo, mapping, M + Home mode switch)", None),
    ]),
    ("Home button", False, [
        (0, "Stock Home button", "Home is held back ~0.8 s; Home + D-pad = volume", None),
        (HOME, "Remove Home button delay", "Home is sent at once; the Home + D-pad volume shortcut is removed", None),
    ]),
    ("Stick smoothing", False, [
        (0, "Stick smoothing: Stock", "two filters each average a stick move with the previous value (est. ~3 ms "
         "each)", None),
        (STICKAVG, "Stick smoothing: Light (averaging off)", "filter 1 passes stick (and trigger) moves straight "
         "through (est. 1-3 ms faster); its tiny noise deadband and filter 2 (anti_shake) stay", None),
        (STICKAVG | ANTISHAKE, "Stick smoothing: Off", "both filters off: also filter 2 (anti_shake, the GameSir "
         "setting the phone app doesn't show); est. ~3 ms more", None),
    ]),
    ("Screenshot button", False, [
        (0, "Screenshot button: phone screenshot (stock)", "Volume Down + Power: Android takes a screenshot", None),
        (SHOTBACK, "Screenshot button: Android Back", "the system Back key (like the back gesture); apps such as "
         "Moonlight/Nightjar/Steam Link can bind it to their menu or exit. Replaces the Power key in the media report", None),
        (SHOTSHARE, "Screenshot button: Share", "the media Record key, which Android calls MEDIA_RECORD: streaming apps such as "
         "Nightjar show it as 'Share' and send it to the PC as the controller's Share button", None),
        (SHOTPAD, "Screenshot button: gamepad button L4", "gamepad button 17, which Android shows as L4 (the left partner of M); "
         "held while you hold it; comes with M as its own button (one firmware change on the MFi)", None),
    ]),
]
BACK_FEATURE, BACK_MKEY, SHOT_FEATURE, SHOT_PAD = 0, 2, 3, 3  # feature / level indexes of the M and L4 choices
FASTER_NOTE = ""
USB_VID = "3537"
USB_PID_ANDROID = "0112"
USB_PID_BOOT = "2001"
HID_ROOT = Path("/sys/bus/hid/devices")


def is_stock(enc: bytes) -> bool:
    return hashlib.sha256(enc).hexdigest() == mfifw.STOCK_SHA256


def fix_levels(levels: list[int], changed: int) -> list[int]:
    """M and screenshot = L4 come together on the MFi: picking one picks the other; leaving one leaves the other
    (back buttons fall back to independent, screenshot to stock)."""
    if (levels[BACK_FEATURE] == BACK_MKEY) != (levels[SHOT_FEATURE] == SHOT_PAD):
        if changed == SHOT_FEATURE:
            levels[BACK_FEATURE] = BACK_MKEY if levels[SHOT_FEATURE] == SHOT_PAD else 1
        else:
            levels[SHOT_FEATURE] = SHOT_PAD if levels[BACK_FEATURE] == BACK_MKEY else 0
    return levels


def valid_mask(mask: int) -> bool:
    return bool(mask & MKEY) == bool(mask & SHOTPAD) and not (mask & MKEY and not mask & PADDLES)


def marker_of(mask: int) -> int:
    mask &= 0x3F  # MKEY/SHOTPAD: read back from MKEY_SIG, not the marker
    if mask & 0x20:
        return 0x80 | mask  # 0xA0..0xBF
    return (MARKER_BASE2 if mask & 0x10 else MARKER_BASE) | mask & 0x0F


def all_masks() -> int:
    m = 0
    for _t, _s, levels in FEATURES:
        for bits, *_ in levels:
            m |= bits
    return m


def valid_masks() -> set[int]:
    """Every mask the mod list can produce (one level per feature)."""
    out = {0}
    for _t, _s, levels in FEATURES:
        out = {m | bits for m in out for bits, *_ in levels}
    return {m for m in out if valid_mask(m)}


def mask_from_report_map(report_map: bytes) -> tuple[int | None, str]:
    m = HAT_ITEM.search(report_map)
    if not m:
        return None, "unknown (no hat descriptor found)"
    b = m.group(1)[0]
    mkey = MKEY_SIG in report_map
    if b == MARKER_STOCK:
        if mkey:
            return None, f"Modified firmware ({BASE} + M as its own button; other mods unknown: no marker, e.g. 9970)"
        return None, f"GameSir stock {BASE}, or a mod build without a marker (e.g. 9106/9107)"
    mask = (b & 0x0F if b & 0xF0 == MARKER_BASE else 0x10 | b & 0x0F if b & 0xF0 == MARKER_BASE2
            else b & 0x3F if b & 0xE0 == 0xA0 else 0)
    if mask and mkey:
        mask |= MKEY | SHOTPAD
    if mask and mask in valid_masks():
        return mask, f"Modified firmware (GameSir {BASE} + mods)"
    return None, f"Unknown firmware (marker 0x{b:02x}, newer than this tool?)"


def describe_image(enc: bytes) -> tuple[bool, str, int | None]:
    """(valid G8+ MFi image based on 8900?, description, mods mask or None)."""
    if is_stock(enc):
        return True, f"official GameSir {BASE}, unmodified", None
    if len(enc) != IMAGE_SIZE:
        return False, f"not a G8+ MFi firmware based on {BASE} (size {len(enc)}, expected {IMAGE_SIZE})", None
    try:
        plain = mfifw.decode(enc)
        if not mfifw.check(plain, quiet=True):
            return False, "not a valid G8+ MFi firmware (checksums don't match)", None
    except Exception:
        return False, "not a G8+ MFi firmware file", None
    hat = bytes(plain[MARKER_OFFSET - 3:MARKER_OFFSET + 4])
    if not HAT_ITEM.fullmatch(hat):
        return False, f"not a G8+ MFi firmware based on {BASE} (descriptor not where expected)", None
    sig = bytes(plain[MKEY_SIG_OFFSET:MKEY_SIG_OFFSET + len(MKEY_SIG)])
    mask, desc = mask_from_report_map(hat + (sig if sig == MKEY_SIG else b""))
    return True, desc, mask


def edit_file(name: str) -> str:
    for d in MODS_DIRS:
        if (d / name).is_file():
            return str(d / name)
    raise FileNotFoundError(f"mod file {name} not found (looked in {', '.join(map(str, MODS_DIRS))})")


def mod_files(mask: int) -> list[str]:
    """Edit file names for a mask. MKEY's builder replaces the paddles one (both write 0x1cb46)."""
    if not valid_mask(mask):
        raise ValueError(f"MFi mods {mask:#x}: M as its own button and screenshot = L4 go together and need the back buttons")
    return [f for bit, fs in EDITS.items() if mask & bit and not (bit == PADDLES and mask & MKEY) for f in fs]


def build_bytes(stock_enc: bytes, mask: int, marker: int | None, step=lambda name: None) -> bytes:
    files = [edit_file(f) for f in mod_files(mask)]
    edits = mfifw.read_edits(files) if files else []
    if marker is not None:
        edits = edits + [(MARKER_OFFSET, bytes([marker]))]
    step("build")
    return mfifw.build(stock_enc, edits)


def save_name(mask: int) -> str:
    # The phone app only takes a file whose version is above the installed one; 99xx is above stock 8900 and all of
    # our test builds (91xx, 9800). 99<mask> runs out at mask 64 (MKEY), so M builds get 9980-9985 (above the 9970-9972
    # test/recovery builds): 9980 + Home + 2 * smoothing level. Going back to a lower number needs a renumbered file.
    if mask & MKEY:
        smooth = 2 if mask & ANTISHAKE else 1 if mask & STICKAVG else 0
        return f"G8-Plus-MFi-firmware-{9980 + (1 if mask & HOME else 0) + 2 * smooth}.zip"
    return f"G8-Plus-MFi-firmware-99{mask:02d}.zip"


def usb_devices() -> list[dict]:
    """GameSir USB HID devices, from the kernel's sysfs (no I/O to the controller at all). For Android/HID mode
    (3537:0112) the report descriptor the kernel already read is parsed for the build marker."""
    out = {}
    try:
        devs = sorted(HID_ROOT.iterdir())
    except OSError:
        return []
    for d in devs:
        parts = d.name.split(":")  # 0003:3537:0112.000A
        if len(parts) != 3 or parts[1].upper() != USB_VID:
            continue
        pid = parts[2].split(".")[0].upper()
        name = ""
        try:
            for line in (d / "uevent").read_text().splitlines():
                if line.startswith("HID_NAME="):
                    name = line[9:]
            desc = (d / "report_descriptor").read_bytes()
        except OSError:
            continue
        dev = out.setdefault(pid, {"pid": pid, "name": name, "mask": None, "firmware": None})
        if pid == USB_PID_ANDROID and HAT_ITEM.search(desc):  # the gamepad interface (the other one is vendor-only)
            dev["mask"], dev["firmware"] = mask_from_report_map(desc)
    return list(out.values())


def usb_status(devs: list[dict]) -> tuple[str, str | None, int | None]:
    """(one-line USB status, firmware description or None, mods mask or None)."""
    if not devs:
        return "no G8+ MFi on USB (plug it in; after ~5 s it switches to Android mode by itself)", None, None
    for d in devs:
        if d["pid"] == USB_PID_ANDROID:
            return f"connected in Android/HID mode ({USB_VID}:{d['pid']} {d['name']})", d["firmware"], d["mask"]
    d = devs[0]
    if d["pid"] == USB_PID_BOOT:
        return f"in update (bootloader) mode ({USB_VID}:{d['pid']}): finish or retry the update in the phone app", \
            None, None
    return (f"connected in another mode ({USB_VID}:{d['pid']} {d['name']}); switch to Android mode to read its "
            "firmware"), None, None


def selftest(stock: bytes) -> bool:
    ok = True
    root = TOOLS.parent / "mfi"
    for mask, ref in ((PADDLES, "v9106/ota.bin"), (PADDLES | HOME, "v9107/ota.bin"),
                      (PADDLES | HOME | STICKAVG | ANTISHAKE | MKEY | SHOTPAD, "v9970/ota.bin")):
        if not (root / ref).is_file():
            print(f"MFi mods {mask:x}: skipped, mfi/{ref} not here (firmware files aren't in git)")
            continue
        same = build_bytes(stock, mask, None) == (root / ref).read_bytes()
        print(f"MFi mods {mask:x} -> mfi/{ref}: {'identical' if same else 'DIFFERENT'}")
        ok &= same
    for mask in sorted(valid_masks() - {0}):
        valid, _desc, back = describe_image(build_bytes(stock, mask, marker_of(mask)))
        print(f"MFi mods {mask:x}: valid {valid}, marker reads back as {back}")
        ok &= valid and back == mask
    valid, desc, back = describe_image(stock)
    ok &= valid and back is None
    return ok
