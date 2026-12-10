#!/usr/bin/env python3
"""
YuE Studio (yue2_worker.py) 기반 사파리 감성 BGM 생성 스크립트 — 증권의 숲 (STOCK SAFARI)
기존 Night Series(nighthospital/starrynight)의 YuE2 파이프라인을 재사용하고,
평화롭고 귀여운 자연 다큐멘터리 감성의 OGG 루프로 변환한다.
"""
import importlib.util
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "nighthospital" / "tools" / "generate_music.py"
spec = importlib.util.spec_from_file_location("night_series_yue", SOURCE)
pipeline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipeline)
pipeline.ROOT = ROOT
pipeline.TRACKS = [
    {
        "id": "safari_day",
        "out": "public/assets/music/safari_day.ogg",
        "seed": 202611,
        "style": (
            "pure instrumental, no vocals, no singing, no speech, "
            "cozy peaceful acoustic guitar, warm marimba and kalimba, gentle wooden flute, "
            "Animal Crossing and nature documentary inspired, sunny African savanna meadow, "
            "cheerful calm relaxing melody, seamless loop"
        ),
    },
    {
        "id": "safari_night",
        "out": "public/assets/music/safari_night.ogg",
        "seed": 202612,
        "style": (
            "pure instrumental, no vocals, no singing, no speech, "
            "soft warm acoustic harp, gentle kalimba lullaby, mellow cello and soft pads, "
            "tranquil starry safari night, cozy peaceful campfire ambience, slow gentle tempo"
        ),
    },
    {
        "id": "safari_bull",
        "out": "public/assets/music/safari_bull.ogg",
        "seed": 202613,
        "style": (
            "pure instrumental, no vocals, no singing, no speech, "
            "bright uplifting acoustic guitar, cheerful marimba, playful wooden flute and light percussion, "
            "sunny joyful safari adventure, optimistic upbeat Animal Crossing style, warm happy major key"
        ),
    },
    {
        "id": "safari_rain",
        "out": "public/assets/music/safari_rain.ogg",
        "seed": 202614,
        "style": (
            "pure instrumental, no vocals, no singing, no speech, "
            "melancholic solo piano, warm expressive cello, gentle rainy day lo-fi acoustic mood, "
            "bittersweet nostalgic minor key, soft slow comforting rain theme, emotional nature documentary"
        ),
    },
    {
        "id": "safari_cloudy",
        "out": "public/assets/music/safari_cloudy.ogg",
        "seed": 202615,
        "style": (
            "pure instrumental, no vocals, no singing, no speech, "
            "dreamy soft Rhodes electric piano, mellow oboe and warm ambient pads, "
            "quiet overcast afternoon in the meadow, calm contemplative neutral mood, gentle slow waltz"
        ),
    },
]


def convert_to_ogg(src_audio: Path, dst_ogg: Path):
    dst_ogg.parent.mkdir(parents=True, exist_ok=True)
    filt = (
        "[0:a]atrim=start=2:end=32,asetpts=PTS-STARTPTS[body];"
        "[0:a]atrim=start=32:end=34,asetpts=PTS-STARTPTS[tail];"
        "[0:a]atrim=start=0:end=2,asetpts=PTS-STARTPTS[head];"
        "[tail][head]acrossfade=d=2:c1=tri:c2=tri[bridge];"
        "[body][bridge]concat=n=2:v=0:a=1,loudnorm=I=-18:TP=-1.5:LRA=11[out]"
    )
    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(src_audio),
                "-filter_complex", filt, "-map", "[out]",
                "-ar", "44100", "-ac", "2",
                "-c:a", "vorbis", "-strict", "-2", "-q:a", "5",
                str(dst_ogg),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    except subprocess.CalledProcessError:
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(src_audio),
                "-t", "34",
                "-af", "afade=t=in:st=0:d=1.0,afade=t=out:st=32:d=2,loudnorm=I=-18:TP=-1.5:LRA=11",
                "-ar", "44100", "-ac", "2",
                "-c:a", "vorbis", "-strict", "-2", "-q:a", "5",
                str(dst_ogg),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )


pipeline.convert_to_mp3 = convert_to_ogg

if __name__ == "__main__":
    pipeline.main()
