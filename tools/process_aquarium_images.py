#!/usr/bin/env python3
"""
Convert generated aquarium .jpg assets into optimized local .jpg (backgrounds)
and transparent-background .png sprites using ffmpeg + flood-fill alpha cutout.
"""
import glob
import json
import subprocess
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT_DIR = Path("/Users/mywellplus_release/.gemini/antigravity-cli/brain/ec130d75-135e-4b04-9f24-d104f08b699a")
BG_OUT = ROOT / "public/assets/worlds/aquarium/backgrounds"
ENV_OUT = ROOT / "public/assets/worlds/aquarium/environments"
PROP_OUT = ROOT / "public/assets/worlds/aquarium/props"
BG_OUT.mkdir(parents=True, exist_ok=True)
ENV_OUT.mkdir(parents=True, exist_ok=True)
PROP_OUT.mkdir(parents=True, exist_ok=True)


def find_latest(pattern: str) -> Path:
    matches = sorted(ARTIFACT_DIR.glob(pattern))
    if not matches:
        raise FileNotFoundError(f"No match for {pattern} in {ARTIFACT_DIR}")
    return matches[-1]


def probe_size(path: Path) -> tuple[int, int]:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-select_streams", "v:0",
            "-show_entries", "stream=width,height",
            "-of", "json",
            str(path),
        ],
        text=True,
    )
    info = json.loads(out)["streams"][0]
    return int(info["width"]), int(info["height"])


def process_background(src: Path, dst: Path, width: int = 1280, height: int = 720) -> None:
    subprocess.run(
        [
            "ffmpeg", "-loglevel", "error", "-y",
            "-i", str(src),
            "-vf", f"scale={width}:{height}:flags=lanczos",
            "-q:v", "4",
            str(dst),
        ],
        check=True,
    )
    print(f"[BG] {dst.relative_to(ROOT)} ({dst.stat().st_size} bytes)")


def process_sprite(src: Path, dst: Path, max_dim: int = 256, threshold: int = 58) -> None:
    w, h = probe_size(src)
    # Downscale first via ffmpeg for speed and clean edges
    scale = min(1.0, max_dim / max(w, h))
    nw = max(32, int(round(w * scale)))
    nh = max(32, int(round(h * scale)))

    raw = subprocess.check_output(
        [
            "ffmpeg", "-loglevel", "error",
            "-i", str(src),
            "-vf", f"scale={nw}:{nh}:flags=lanczos",
            "-f", "rawvideo", "-pix_fmt", "rgba", "pipe:1",
        ]
    )
    buf = bytearray(raw)

    def idx(x: int, y: int) -> int:
        return (y * nw + x) * 4

    corners = [(0, 0), (nw - 1, 0), (0, nh - 1), (nw - 1, nh - 1)]
    bg_r = sum(buf[idx(cx, cy)] for cx, cy in corners) // 4
    bg_g = sum(buf[idx(cx, cy) + 1] for cx, cy in corners) // 4
    bg_b = sum(buf[idx(cx, cy) + 2] for cx, cy in corners) // 4

    def is_bg(pos: int) -> bool:
        return (
            abs(buf[pos] - bg_r) + abs(buf[pos + 1] - bg_g) + abs(buf[pos + 2] - bg_b)
        ) <= threshold

    visited = bytearray(nw * nh)
    q: deque[tuple[int, int]] = deque()
    for x in range(nw):
        for y in (0, nh - 1):
            p = y * nw + x
            if not visited[p]:
                visited[p] = 1
                q.append((x, y))
    for y in range(nh):
        for x in (0, nw - 1):
            p = y * nw + x
            if not visited[p]:
                visited[p] = 1
                q.append((x, y))

    while q:
        x, y = q.popleft()
        pos = idx(x, y)
        if not is_bg(pos):
            continue
        buf[pos + 3] = 0
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < nw and 0 <= ny < nh:
                np_idx = ny * nw + nx
                if not visited[np_idx]:
                    visited[np_idx] = 1
                    q.append((nx, ny))

    # Soften 1px fringe adjacent to transparent pixels
    for y in range(1, nh - 1):
        for x in range(1, nw - 1):
            pos = idx(x, y)
            if buf[pos + 3] == 0:
                continue
            adj_clear = any(
                buf[idx(x + dx, y + dy) + 3] == 0
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            )
            if adj_clear:
                d = abs(buf[pos] - bg_r) + abs(buf[pos + 1] - bg_g) + abs(buf[pos + 2] - bg_b)
                if d < threshold * 1.45:
                    buf[pos + 3] = int(buf[pos + 3] * 0.45)

    # Bounding box trim
    min_x, min_y, max_x, max_y = nw, nh, -1, -1
    for y in range(nh):
        for x in range(nw):
            if buf[idx(x, y) + 3] > 8:
                if x < min_x: min_x = x
                if y < min_y: min_y = y
                if x > max_x: max_x = x
                if y > max_y: max_y = y

    if max_x <= min_x or max_y <= min_y:
        min_x, min_y, max_x, max_y = 0, 0, nw - 1, nh - 1

    cw = max_x - min_x + 1
    ch = max_y - min_y + 1
    cropped = bytearray(cw * ch * 4)
    for y in range(ch):
        src_start = ((min_y + y) * nw + min_x) * 4
        dst_start = y * cw * 4
        cropped[dst_start:dst_start + cw * 4] = buf[src_start:src_start + cw * 4]

    subprocess.run(
        [
            "ffmpeg", "-loglevel", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{cw}x{ch}", "-i", "pipe:0",
            "-compression_level", "9",
            str(dst),
        ],
        input=bytes(cropped),
        check=True,
    )
    print(f"[SPRITE] {dst.relative_to(ROOT)} ({cw}x{ch}, {dst.stat().st_size} bytes)")


def main() -> None:
    process_background(find_latest("aquarium_day_*.jpg"), BG_OUT / "aquarium_day.jpg")
    process_background(find_latest("aquarium_night_*.jpg"), BG_OUT / "aquarium_night.jpg")

    process_sprite(find_latest("aquarium_manta_ray_*.jpg"), ENV_OUT / "manta_ray.png", max_dim=280)
    process_sprite(find_latest("aquarium_sea_turtle_*.jpg"), ENV_OUT / "sea_turtle.png", max_dim=220)
    process_sprite(find_latest("aquarium_jellyfish_*.jpg"), ENV_OUT / "jellyfish.png", max_dim=200)
    process_sprite(find_latest("aquarium_tropical_fish_*.jpg"), ENV_OUT / "tropical_fish.png", max_dim=160)
    process_sprite(find_latest("aquarium_coral_reef_*.jpg"), ENV_OUT / "coral_reef.png", max_dim=280)
    process_sprite(find_latest("aquarium_diving_goggles_*.jpg"), PROP_OUT / "diving_goggles.png", max_dim=140)


if __name__ == "__main__":
    main()
