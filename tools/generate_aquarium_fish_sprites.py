#!/usr/bin/env python3
"""
Generate all Aquarium World marine creature sprites (17 stock species + 7 investor forces)
using local Draw Things HTTP API (127.0.0.1:7860) + ffmpeg flood-fill transparent PNG cutout.
"""
import base64
import json
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT_DIR = Path("/Users/mywellplus_release/.gemini/antigravity-cli/brain/ec130d75-135e-4b04-9f24-d104f08b699a")
ANIMALS_OUT = ROOT / "public/assets/worlds/aquarium/animals"
INVESTORS_OUT = ROOT / "public/assets/worlds/aquarium/investors"
RAW_OUT = ROOT / "tools/raw/aquarium"
ANIMALS_OUT.mkdir(parents=True, exist_ok=True)
INVESTORS_OUT.mkdir(parents=True, exist_ok=True)
RAW_OUT.mkdir(parents=True, exist_ok=True)

sys.path.insert(0, str(ROOT / "tools"))
from process_aquarium_images import process_sprite  # noqa: E402

TXT2IMG_URL = "http://127.0.0.1:7860/sdapi/v1/txt2img"
NEG_PROMPT = (
    "text, watermark, signature, logo, label, UI, border, frame, blurry, deformed, "
    "extra limbs, multiple heads, collage, grid, shadow, floor, water background, ocean background"
)

# Already generated via image-generator in artifact dir
PREGENERATED = [
    ("aq_sp_bison_*.jpg", ANIMALS_OUT / "buffalo.png", 180),
    ("aq_sp_parrot_*.jpg", ANIMALS_OUT / "parrot.png", 160),
    ("aq_sp_wolf_*.jpg", ANIMALS_OUT / "wolf.png", 180),
    ("aq_sp_cheetah_*.jpg", ANIMALS_OUT / "cheetah.png", 180),
]

DRAW_THINGS_ITEMS = [
    # Remaining 12 stock species
    ("sp_lion", ANIMALS_OUT / "lion.png", 190, 2026401,
     "a single cute 3d clay toy royal blue whale with tiny golden crown fin, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_rhino", ANIMALS_OUT / "rhino.png", 180, 2026402,
     "a single cute 3d clay toy sky-blue narwhal whale with pearl spiral horn, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_white_tiger", ANIMALS_OUT / "white_tiger.png", 180, 2026403,
     "a single cute 3d clay toy sleek white and silver great white shark, smiling, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_crane", ANIMALS_OUT / "crane.png", 180, 2026404,
     "a single cute 3d clay toy pure pearl-white beluga whale, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_antelope", ANIMALS_OUT / "antelope.png", 170, 2026405,
     "a single cute 3d clay toy sleek aqua-blue dolphin jumping slightly, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_owl", ANIMALS_OUT / "owl.png", 165, 2026406,
     "a single cute 3d clay toy wise golden-purple octopus with big glossy eyes, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_deer", ANIMALS_OUT / "deer.png", 160, 2026407,
     "a single cute 3d clay toy golden-amber seahorse facing right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_hippo", ANIMALS_OUT / "hippo.png", 175, 2026408,
     "a single cute 3d clay toy chubby round lavender-grey manatee sea cow, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_giraffe", ANIMALS_OUT / "giraffe.png", 165, 2026409,
     "a single cute 3d clay toy tall yellow and navy-blue angelfish tropical fish, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_zebra", ANIMALS_OUT / "zebra.png", 165, 2026410,
     "a single cute 3d clay toy black and white striped zebra lionfish, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_flamingo", ANIMALS_OUT / "flamingo.png", 160, 2026411,
     "a single cute 3d clay toy pastel pink coral tang tropical fish, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("sp_panda", ANIMALS_OUT / "panda.png", 160, 2026412,
     "a single cute 3d clay toy round black and white spotted pufferfish, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),

    # 7 investor force sprites
    ("inv_ant", INVESTORS_OUT / "ant.png", 110, 2026413,
     "a single cute 3d clay toy tiny bright coral-red shrimp, facing right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("inv_eagle", INVESTORS_OUT / "eagle.png", 150, 2026414,
     "a single cute 3d clay toy silver-blue flying fish with wide wing fins, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("inv_elephant", INVESTORS_OUT / "elephant.png", 200, 2026415,
     "a single cute 3d clay toy giant deep-blue humpback whale, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("inv_mammoth", INVESTORS_OUT / "mammoth.png", 200, 2026416,
     "a single cute 3d clay toy giant slate-purple sperm whale, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("inv_robot", INVESTORS_OUT / "robot.png", 135, 2026417,
     "a single cute 3d clay toy mini yellow and cyan submarine robot drone with round viewport, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("inv_bull", INVESTORS_OUT / "bull.png", 180, 2026418,
     "a single cute 3d clay toy powerful golden-blue swordfish, swimming to the right, isolated on pure solid white background, centered, clean vinyl toy style"),
    ("inv_bear", INVESTORS_OUT / "bear.png", 175, 2026419,
     "a single cute 3d clay toy chubby brown-grey walrus with cute tusks, isolated on pure solid white background, centered, clean vinyl toy style"),
]


def generate_via_draw_things(item_id: str, prompt: str, seed: int) -> Path:
    raw_path = RAW_OUT / f"{item_id}.png"
    payload = {
        "prompt": prompt,
        "negative_prompt": NEG_PROMPT,
        "width": 512,
        "height": 512,
        "steps": 6,
        "cfg_scale": 1.0,
        "sampler_name": "UniPC Trailing",
        "seed": seed,
    }
    req = urllib.request.Request(
        TXT2IMG_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    images = data.get("images") or []
    if not images:
        raise RuntimeError(f"No image returned for {item_id}")
    raw_bytes = base64.b64decode(images[0].split(",")[-1])
    raw_path.write_bytes(raw_bytes)
    return raw_path


def main() -> None:
    # 1. Process pregenerated sprites from artifact dir
    for pattern, dst, max_dim in PREGENERATED:
        if dst.exists():
            continue
        matches = sorted(ARTIFACT_DIR.glob(pattern))
        if matches:
            process_sprite(matches[-1], dst, max_dim=max_dim)

    # Reuse tropical_fish.png as fox.png (clownfish)
    fox_dst = ANIMALS_OUT / "fox.png"
    if not fox_dst.exists():
        shutil.copy2(ROOT / "public/assets/worlds/aquarium/environments/tropical_fish.png", fox_dst)
        print(f"[COPY] {fox_dst.relative_to(ROOT)}")

    # 2. Generate remaining sprites via Draw Things
    for item_id, dst, max_dim, seed, prompt in DRAW_THINGS_ITEMS:
        if dst.exists():
            print(f"[SKIP] {dst.relative_to(ROOT)} exists")
            continue
        raw_path = generate_via_draw_things(item_id, prompt, seed)
        process_sprite(raw_path, dst, max_dim=max_dim)


if __name__ == "__main__":
    main()
