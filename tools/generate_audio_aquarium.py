#!/usr/bin/env python3
"""
아쿠아리움 월드 (AQUARIUM WORLD) — 수중 BGM 및 환경음/효과음 로컬 에셋 생성기 (DSP + ffmpeg)
외부 URL/CDN 없이 100% 로컬 .ogg 파일을 생성합니다.
"""
import math
import random
import struct
import subprocess
from pathlib import Path

RATE = 24000
ROOT = Path(__file__).resolve().parents[1]
MUSIC_OUT = ROOT / "public/assets/worlds/aquarium/music"
SFX_OUT = ROOT / "public/assets/worlds/aquarium/sfx"
MUSIC_OUT.mkdir(parents=True, exist_ok=True)
SFX_OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(20261214)


def tone(f: float, t: float, phase: float = 0.0) -> float:
    return math.sin(2.0 * math.pi * f * t + phase)


def env(t: float, start: float, length: float) -> float:
    if t < start or t >= start + length:
        return 0.0
    v = (t - start) / length
    return min(1.0, v * 16.0) * ((1.0 - v) ** 2.2)


def render_ogg(
    out_path: Path,
    duration: float,
    fn,
    gain: float = 1.0,
    af: str = "highpass=f=45,loudnorm=I=-20:TP=-2:LRA=8",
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
            "-ac", "2", "-c:a", "vorbis", "-strict", "-2", "-q:a", "5",
            str(out_path),
        ],
        input=pcm,
        check=True,
    )
    print(f"[AQUARIUM AUDIO] {out_path.relative_to(ROOT)} ({out_path.stat().st_size} bytes)")


# 1. aquarium_day.ogg (16s seamless loop — integer cycles for pads + dreamy marimba/harp arpeggio)
DAY_DUR = 16.0
# Frequencies chosen so pad harmonics blend smoothly; loop crossfaded via periodic envelope
DAY_CHORDS = [
    (261.63, 329.63, 392.00, 493.88),  # Cmaj7
    (220.00, 261.63, 329.63, 392.00),  # Am7
    (174.61, 220.00, 261.63, 329.63),  # Fmaj7
    (196.00, 246.94, 293.66, 392.00),  # G6
]
ARP_NOTES = [
    (0.5, 523.25), (1.5, 659.25), (2.5, 783.99), (3.5, 659.25),
    (4.5, 440.00), (5.5, 523.25), (6.5, 659.25), (7.5, 523.25),
    (8.5, 349.23), (9.5, 440.00), (10.5, 523.25), (11.5, 659.25),
    (12.5, 392.00), (13.5, 493.88), (14.5, 587.33), (15.25, 493.88),
]


def aquarium_day_fn(t: float) -> float:
    bar = int(t // 4.0) % 4
    local_t = t % 4.0
    # Smooth chord crossfade envelope within each 4s bar
    pad_env = math.sin(math.pi * (local_t / 4.0)) ** 0.55
    chord = DAY_CHORDS[bar]
    pad = sum(0.08 * tone(f, t) + 0.03 * tone(f * 0.5, t) for f in chord) * pad_env
    # Gentle underwater shimmer
    shimmer = 0.025 * tone(chord[2] * 2.0, t) * (0.5 + 0.5 * math.sin(2 * math.pi * 0.25 * t))
    # Soft harp/marimba plucks
    arp = 0.0
    for st, freq in ARP_NOTES:
        e = env(t, st, 1.35)
        if e > 0:
            arp += 0.14 * (tone(freq, t) + 0.3 * tone(freq * 2.0, t)) * e
    return pad + shimmer + arp


render_ogg(
    MUSIC_OUT / "aquarium_day.ogg",
    DAY_DUR,
    aquarium_day_fn,
    af="lowpass=f=3200,highpass=f=50,loudnorm=I=-20:TP=-2:LRA=8",
)


# 2. aquarium_night.ogg (16s seamless loop — tranquil deep-sea bioluminescent lullaby)
NIGHT_CHORDS = [
    (196.00, 246.94, 293.66, 369.99),  # Gmaj7
    (164.81, 196.00, 246.94, 293.66),  # Em7
    (130.81, 164.81, 196.00, 246.94),  # Cmaj7
    (146.83, 196.00, 220.00, 293.66),  # D6sus4
]
NIGHT_BELLS = [
    (1.0, 587.33), (2.8, 739.99), (5.0, 493.88), (7.0, 659.25),
    (9.0, 523.25), (11.2, 783.99), (13.0, 587.33), (14.8, 440.00),
]


def aquarium_night_fn(t: float) -> float:
    bar = int(t // 4.0) % 4
    local_t = t % 4.0
    pad_env = math.sin(math.pi * (local_t / 4.0)) ** 0.55
    chord = NIGHT_CHORDS[bar]
    pad = sum(0.08 * tone(f, t) + 0.04 * tone(f * 0.5, t) for f in chord) * pad_env
    bell = 0.0
    for st, freq in NIGHT_BELLS:
        e = env(t, st, 1.8)
        if e > 0:
            bell += 0.11 * (tone(freq, t) + 0.25 * tone(freq * 2.0, t)) * e
    return pad + bell


render_ogg(
    MUSIC_OUT / "aquarium_night.ogg",
    DAY_DUR,
    aquarium_night_fn,
    af="lowpass=f=2400,highpass=f=45,loudnorm=I=-22:TP=-2:LRA=8",
)


# 3. underwater_ambience.ogg (8s seamless loop — gentle water flow + soft bubbles + distant whale hum)
BUBBLE_TIMES = [(0.6, 520), (1.3, 640), (2.1, 480), (3.4, 720), (4.5, 560), (5.8, 690), (6.9, 510)]


def underwater_amb_fn(t: float) -> float:
    # Soft filtered water current
    flow = 0.09 * (rng.random() * 2 - 1) * (0.55 + 0.35 * math.sin(2 * math.pi * 0.25 * t))
    # Deep resonant ocean swell
    swell = 0.04 * tone(68 + 8 * math.sin(2 * math.pi * 0.125 * t), t)
    # Subtle rising bubbles
    bub = 0.0
    for st, base_f in BUBBLE_TIMES:
        if st <= t < st + 0.11:
            dt = t - st
            f = base_f + dt * 2400
            bub += 0.12 * tone(f, t) * math.sin(math.pi * (dt / 0.11))
    # Distant whale resonance around t=2.5..5.5
    whale = 0.0
    if 2.5 <= t <= 5.5:
        wt = (t - 2.5) / 3.0
        w_env = math.sin(math.pi * wt) ** 1.5
        wf = 195.0 - 45.0 * wt + 12.0 * math.sin(2 * math.pi * 1.2 * wt)
        whale = 0.06 * (tone(wf, t) + 0.35 * tone(wf * 1.5, t)) * w_env
    return flow + swell + bub + whale


render_ogg(
    SFX_OUT / "underwater_ambience.ogg",
    8.0,
    underwater_amb_fn,
    af="lowpass=f=900,highpass=f=50,loudnorm=I=-24:TP=-3:LRA=8",
)


# 4. bubble_pop.ogg (0.35s crisp bubble pop SFX)
def bubble_pop_fn(t: float) -> float:
    s1 = 0.0
    if t < 0.14:
        f = 420.0 + t * 4200.0
        s1 = 0.35 * tone(f, t) * math.sin(math.pi * (t / 0.14))
    s2 = 0.0
    if 0.12 <= t < 0.26:
        dt = t - 0.12
        f2 = 620.0 + dt * 3600.0
        s2 = 0.25 * tone(f2, t) * math.sin(math.pi * (dt / 0.14))
    return s1 + s2


render_ogg(
    SFX_OUT / "bubble_pop.ogg",
    0.32,
    bubble_pop_fn,
    af="highpass=f=120,loudnorm=I=-18:TP=-2:LRA=6",
)


# 5. whale_call.ogg (2.2s gentle distant whale call SFX)
def whale_call_fn(t: float) -> float:
    w_env = math.sin(math.pi * (t / 2.2)) ** 1.3
    wf = 240.0 - 75.0 * (t / 2.2) + 18.0 * math.sin(2 * math.pi * 1.4 * t)
    return 0.26 * (tone(wf, t) + 0.4 * tone(wf * 1.5, t) + 0.15 * tone(wf * 2.0, t)) * w_env


render_ogg(
    SFX_OUT / "whale_call.ogg",
    2.2,
    whale_call_fn,
    af="lowpass=f=1100,highpass=f=70,loudnorm=I=-19:TP=-2:LRA=7",
)
