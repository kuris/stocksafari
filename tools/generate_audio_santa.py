#!/usr/bin/env python3
"""
산타마을 (SANTA VILLAGE) — 겨울/크리스마스 효과음 생성기 (DSP + ffmpeg)
"""
import math
import random
import struct
import subprocess
from pathlib import Path

RATE = 24000
ROOT = Path(__file__).resolve().parents[1]
SFX_OUT = ROOT / "public/assets/worlds/santa/sfx"
SFX_OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(202612)


def tone(f: float, t: float) -> float:
    return math.sin(2 * math.pi * f * t)


def env(t: float, start: float, length: float) -> float:
    if t < start or t >= start + length:
        return 0.0
    v = (t - start) / length
    return min(1.0, v * 18.0) * (1.0 - v) ** 2


def render_ogg(
    out_path: Path,
    duration: float,
    fn,
    gain: float = 1.0,
    af: str = "highpass=f=60,loudnorm=I=-18:TP=-2:LRA=7",
):
    pcm = bytearray()
    total = round(duration * RATE)
    for n in range(total):
        v = max(-1.0, min(1.0, fn(n / RATE) * gain))
        pcm.extend(struct.pack("<h", round(v * 32767)))
    subprocess.run(
        [
            "ffmpeg", "-loglevel", "error", "-y",
            "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
            "-af", af,
            "-ac", "2", "-c:a", "vorbis", "-strict", "-2", "-q:a", "4",
            str(out_path),
        ],
        input=pcm,
        check=True,
    )
    print(f"[SFX] {out_path.relative_to(ROOT)} ({out_path.stat().st_size} bytes)")


# 1. winter_wind: 은은한 겨울 바람 (seamless loop)
render_ogg(
    SFX_OUT / "winter_wind.ogg",
    5.0,
    lambda t: (
        0.10 * (rng.random() * 2 - 1) * (0.45 + 0.35 * math.sin(2 * math.pi * 0.4 * t))
        + 0.04 * tone(240 + 35 * math.sin(2 * math.pi * 0.2 * t), t)
    ),
    af="lowpass=f=480,highpass=f=80,loudnorm=I=-24:TP=-3:LRA=8",
)

# 2. sleigh_bells: 경쾌한 썰매 방울 소리
render_ogg(
    SFX_OUT / "sleigh_bells.ogg",
    0.75,
    lambda t: sum(
        0.18 * (tone(f, t) + 0.4 * tone(f * 2.02, t)) * env(t, st, 0.22)
        for st, f in [(0.0, 2637.0), (0.09, 3135.96), (0.18, 2637.0), (0.28, 3520.0), (0.38, 3135.96)]
    ),
)

# 3. world_switch: 부드러운 마법 차임 월드 전환 효과음
render_ogg(
    SFX_OUT / "world_switch.ogg",
    0.85,
    lambda t: (
        0.22 * tone(523.25, t) * env(t, 0.0, 0.35)
        + 0.22 * tone(659.25, t) * env(t, 0.08, 0.35)
        + 0.24 * tone(783.99, t) * env(t, 0.16, 0.40)
        + 0.26 * tone(1046.50, t) * env(t, 0.24, 0.55)
    ),
)

# 4. gift_deliver: 선물 전달 반짝임 효과음
render_ogg(
    SFX_OUT / "gift_deliver.ogg",
    0.95,
    lambda t: (
        0.22 * tone(659.25, t) * env(t, 0.0, 0.35)
        + 0.22 * tone(880.0, t) * env(t, 0.10, 0.35)
        + 0.24 * tone(1174.66, t) * env(t, 0.20, 0.40)
        + 0.26 * tone(1567.98, t) * env(t, 0.30, 0.60)
    ),
)

# 5. santa_appear: 산타 관리인 등장 따뜻한 종소리
render_ogg(
    SFX_OUT / "santa_appear.ogg",
    0.70,
    lambda t: (
        0.24 * tone(392.0, t) * env(t, 0.0, 0.30)
        + 0.24 * tone(523.25, t) * env(t, 0.12, 0.35)
        + 0.20 * (tone(1975.53, t) + 0.3 * tone(2637.0, t)) * env(t, 0.22, 0.42)
    ),
)
