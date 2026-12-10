#!/usr/bin/env python3
"""
증권의 숲 (STOCK SAFARI) — 평화로운 자연 다큐멘터리 감성 BGM & 효과음 생성기
기존 Night Series의 DSP(tone/noise layering) + ffmpeg 마스터링 파이프라인 계승.
"""
import math
import random
import struct
import subprocess
from pathlib import Path

RATE = 24000
ROOT = Path(__file__).resolve().parents[1]
SFX_OUT = ROOT / "public/assets/sfx"
MUSIC_OUT = ROOT / "public/assets/music"
SFX_OUT.mkdir(parents=True, exist_ok=True)
MUSIC_OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(2026)


def tone(f: float, t: float) -> float:
    return math.sin(2 * math.pi * f * t)


def env(t: float, start: float, length: float) -> float:
    if t < start or t >= start + length:
        return 0.0
    v = (t - start) / length
    return min(1.0, v * 18.0) * (1.0 - v) ** 2


def render_ogg(out_path: Path, duration: float, fn, gain: float = 1.0, af: str = "highpass=f=60,loudnorm=I=-18:TP=-2:LRA=7"):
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


# 1. click: 부드러운 나무 칼림바 터치음
render_ogg(
    SFX_OUT / "click.ogg",
    0.11,
    lambda t: 0.28 * (tone(784, t) + 0.3 * tone(1568, t)) * math.exp(-38 * t),
)

# 2. ant_march: 작은 개미들의 사부작 발걸음
render_ogg(
    SFX_OUT / "ant_march.ogg",
    0.26,
    lambda t: (
        0.16 * (rng.random() * 2 - 1) * env(t, 0.01, 0.05)
        + 0.14 * (rng.random() * 2 - 1) * env(t, 0.09, 0.05)
        + 0.15 * (rng.random() * 2 - 1) * env(t, 0.17, 0.05)
    ),
)

# 3. lion: 따뜻하고 듬직한 사자 울음 (다큐멘터리 감성)
render_ogg(
    SFX_OUT / "lion.ogg",
    0.65,
    lambda t: (
        0.30 * tone(115 - 28 * t, t) + 0.15 * tone(230 - 40 * t, t) + 0.08 * (rng.random() * 2 - 1)
    ) * env(t, 0.02, 0.60),
)

# 4. eagle: 상쾌한 독수리 울음
render_ogg(
    SFX_OUT / "eagle.ogg",
    0.45,
    lambda t: 0.28 * (tone(1950 - 700 * (t / 0.45), t) + 0.2 * tone(2900 - 900 * t, t)) * env(t, 0.02, 0.40),
)

# 5. elephant: 정겨운 코끼리 나팔 소리
render_ogg(
    SFX_OUT / "elephant.ogg",
    0.55,
    lambda t: 0.28 * (tone(320 + 180 * math.sin(6 * t), t) + 0.4 * tone(640 + 240 * math.sin(6 * t), t)) * env(t, 0.02, 0.50),
)

# 6. drone: 부드러운 미래형 스캔 비프음
render_ogg(
    SFX_OUT / "drone.ogg",
    0.25,
    lambda t: 0.22 * (tone(1046.5, t) * env(t, 0.0, 0.10) + tone(1318.5, t) * env(t, 0.11, 0.12)),
)

# 7. market_open: 상쾌한 장 시작 차임벨 (도-미-솔-도)
render_ogg(
    SFX_OUT / "market_open.ogg",
    1.1,
    lambda t: (
        0.22 * tone(523.25, t) * env(t, 0.00, 0.45)
        + 0.22 * tone(659.25, t) * env(t, 0.15, 0.45)
        + 0.22 * tone(783.99, t) * env(t, 0.30, 0.45)
        + 0.26 * tone(1046.5, t) * env(t, 0.45, 0.60)
    ),
)

# 8. market_close: 포근한 장 마감 차임벨 (솔-미-도)
render_ogg(
    SFX_OUT / "market_close.ogg",
    1.1,
    lambda t: (
        0.24 * tone(783.99, t) * env(t, 0.00, 0.45)
        + 0.24 * tone(659.25, t) * env(t, 0.20, 0.45)
        + 0.28 * tone(523.25, t) * env(t, 0.40, 0.65)
    ),
)

# 9. nature_ambience: 잔잔한 바람 + 시냇물 + 간헐적 새소리 (12초 루프)
def nature_fn(t: float) -> float:
    # 부드러운 바람/물소리
    wind = 0.05 * (rng.random() * 2 - 1) * (0.6 + 0.4 * math.sin(2 * math.pi * t / 6.0))
    # 간헐적 새소리 (3초, 7.5초, 10.2초)
    bird1 = 0.14 * tone(2400 + 400 * math.sin(22 * t), t) * env(t, 2.8, 0.18)
    bird2 = 0.12 * tone(2750 + 350 * math.sin(28 * t), t) * env(t, 3.05, 0.15)
    bird3 = 0.14 * tone(2150 + 500 * math.sin(18 * t), t) * env(t, 7.4, 0.20)
    bird4 = 0.12 * tone(2600 + 300 * math.sin(25 * t), t) * env(t, 10.1, 0.16)
    return wind + bird1 + bird2 + bird3 + bird4


render_ogg(
    SFX_OUT / "nature_ambience.ogg",
    12.0,
    nature_fn,
    af="lowpass=f=3600,highpass=f=120,loudnorm=I=-22:TP=-2:LRA=6",
)

# 9b. rain_ambience: 평화로운 사파리 빗소리 루프 (10초)
def rain_fn(t: float) -> float:
    base = 0.08 * (rng.random() * 2 - 1)
    drop = 0.0
    if int(t * 14) != int((t - 1 / RATE) * 14):
        drop = 0.05 * math.sin(2 * math.pi * (900 + rng.random() * 800) * t)
    return base + drop


render_ogg(
    SFX_OUT / "rain_ambience.ogg",
    10.0,
    rain_fn,
    af="lowpass=f=2800,highpass=f=180,loudnorm=I=-22:TP=-2:LRA=5",
)

# 10. safari_day.ogg: 평화로운 칼림바 & 어쿠스틱 마림바 16초 루프 BGM (C major pentatonic)
NOTES = [
    (0.0, 523.25), (0.5, 659.25), (1.0, 783.99), (1.5, 659.25),
    (2.0, 880.00), (2.5, 783.99), (3.0, 659.25), (3.5, 587.33),
    (4.0, 523.25), (4.5, 587.33), (5.0, 659.25), (5.5, 783.99),
    (6.0, 659.25), (6.5, 523.25), (7.0, 392.00), (7.5, 523.25),
    (8.0, 659.25), (8.5, 783.99), (9.0, 1046.50), (9.5, 880.00),
    (10.0, 783.99), (10.5, 659.25), (11.0, 587.33), (11.5, 659.25),
    (12.0, 523.25), (12.5, 659.25), (13.0, 783.99), (13.5, 587.33),
    (14.0, 523.25), (14.5, 392.00), (15.0, 440.00), (15.5, 523.25),
]
BASS = [
    (0.0, 130.81), (2.0, 174.61), (4.0, 130.81), (6.0, 196.00),
    (8.0, 220.00), (10.0, 174.61), (12.0, 130.81), (14.0, 196.00),
]


def bgm_fn(t: float) -> float:
    s = 0.0
    for st, freq in NOTES:
        if st <= t < st + 0.85:
            dt = t - st
            e = min(1.0, dt * 40.0) * math.exp(-4.2 * dt)
            s += 0.16 * (tone(freq, t) + 0.25 * tone(freq * 2, t)) * e
    for st, freq in BASS:
        if st <= t < st + 1.95:
            dt = t - st
            e = min(1.0, dt * 15.0) * math.exp(-1.4 * dt)
            s += 0.14 * (tone(freq, t) + 0.3 * tone(freq * 2, t)) * e
    return s


render_ogg(
    MUSIC_OUT / "safari_day.ogg",
    16.0,
    bgm_fn,
    af="lowpass=f=3200,highpass=f=80,loudnorm=I=-20:TP=-2:LRA=6",
)

print("Generated all Stock Safari audio assets successfully!")
