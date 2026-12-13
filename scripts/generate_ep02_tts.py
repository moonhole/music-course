#!/usr/bin/env python3
"""
Generate studio-quality Azure Neural Mandarin voiceovers + synced subtitle cues
for OpusCore AI Grade 1 Lesson 02 (《翻倍的魔法：纯八度（2:1）与键盘门牌》)
using edge-tts + ffmpeg broadcast loudnorm (-16 LUFS).

Usage:
  uv run --with edge-tts python3 scripts/generate_ep02_tts.py
"""

import asyncio
import json
import subprocess
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "web" / "public" / "assets" / "audio" / "ep02"

VOICES = {
    "xiaoxiao": {
        "id": "xiaoxiao",
        "label": "林汐老师（温润女声）",
        "edgeVoice": "zh-CN-XiaoxiaoNeural",
        "rate": "-4%",
        "pitch": "+0Hz",
    },
    "yunxi": {
        "id": "yunxi",
        "label": "沈砚老师（清朗男声）",
        "edgeVoice": "zh-CN-YunxiNeural",
        "rate": "-3%",
        "pitch": "-2Hz",
    },
}

BEATS = [
    {
        "id": 0,
        "ttsText": (
            "欢迎回到音枢制琴工坊！上一课我们发现了弦长越短、音高越高的物理秘密。"
            "今天，我们要揭开音乐世界里最神奇的一对亲兄弟：纯八度。"
            "先竖起耳朵盲听接下来的两组双音：哪一组听起来像同一个声音一高一低、完美融为一体呢？"
        ),
    },
    {
        "id": 1,
        "ttsText": (
            "好耳力！当你把一根琴弦精准折成一半，也就是百分之五十弦长时，"
            "它的每秒振动频率刚好翻整整一倍，从二百六十一点六赫兹，跃升到五百二十三点三赫兹！"
            "因为每两次快振动刚好对齐一次慢振动，所以它们听起来像亲兄弟一样高度融合。"
            "现在请你亲手把琴码拖到折半点，点亮二比一纯八度共鸣！"
        ),
    },
    {
        "id": 2,
        "ttsText": (
            "既然每隔一倍频率声音就会重逢，钢琴的八十八个键就不需要八十八个新名字，"
            "而是沿着七个音名不断循环！"
            "看林汐老师在三角钢琴上的示范：黑键总是按两颗一组、三颗一组交替排列，"
            "每一组两颗黑键左边的第一扇白门，全都是音名 C！"
            "看完示范后，请你在键盘上把全部四个 C 键门牌一一敲亮！"
        ),
    },
    {
        "id": 3,
        "ttsText": (
            "找到了键盘门牌，现在轮到耳朵接受真正的纯八度考验。"
            "接下来有五组钢琴双音，它们可能是完全重合的同度、相差整倍频率的纯八度，或者贴在一起的邻音干扰。"
            "答对四组以上，就能突破一年级纯八度听辨红线！"
        ),
    },
    {
        "id": 4,
        "ttsText": (
            "最后，让你的声带也来感受一次二比一的稳态锚定！"
            "先听林汐老师弹响的标准中央多，先在心里悄悄默唱，再用干净平稳的气息唱出来，锁定黄铜校音仪绿区。"
            "随后对照听一听高八度的亮音，把纯八度的空间距离刻进大脑里！"
        ),
    },
    {
        "id": 5,
        "ttsText": (
            "太棒了！你已经彻底掌握了音乐建筑里最核心的二比一纯八度法则，再也不会在浩瀚的钢琴键上迷路。"
            "下一课，我们将走进节拍的世界，用身体和耳朵精准捕捉音乐的心跳！"
        ),
    },
]


def probe_duration_sec(audio_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(audio_path),
        ],
        text=True,
    ).strip()
    return round(float(out), 3)


def master_audio(raw_mp3: Path, final_mp3: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(raw_mp3),
            "-af",
            "highpass=f=75,loudnorm=I=-16:TP=-1.5:LRA=9",
            "-ar",
            "44100",
            "-b:a",
            "128k",
            str(final_mp3),
        ],
        check=True,
    )


async def synthesize_track(voice_cfg: dict, beat: dict, target_dir: Path) -> dict:
    raw_path = target_dir / f"beat-{beat['id']}.raw.mp3"
    final_path = target_dir / f"beat-{beat['id']}.mp3"

    communicate = edge_tts.Communicate(
        text=beat["ttsText"],
        voice=voice_cfg["edgeVoice"],
        rate=voice_cfg["rate"],
        pitch=voice_cfg["pitch"],
        boundary="SentenceBoundary",
    )

    cues = []
    with raw_path.open("wb") as f:
        async for chunk in communicate.stream():
            ctype = chunk["type"]
            if ctype == "audio":
                f.write(chunk["data"])
            elif ctype in ("SentenceBoundary", "WordBoundary"):
                start_sec = round(chunk["offset"] / 10_000_000, 3)
                dur_sec = round(chunk["duration"] / 10_000_000, 3)
                cues.append(
                    {
                        "start": start_sec,
                        "end": round(start_sec + dur_sec, 3),
                        "text": chunk["text"],
                    }
                )

    master_audio(raw_path, final_path)
    raw_path.unlink(missing_ok=True)
    duration = probe_duration_sec(final_path)

    return {
        "beatId": beat["id"],
        "url": f"/assets/audio/ep02/{voice_cfg['id']}/beat-{beat['id']}.mp3",
        "durationSec": duration,
        "cues": cues,
    }


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {
        "episode": "g1-u1-l02",
        "engine": "Azure Neural TTS (edge-tts) + FFmpeg Broadcast Loudnorm (-16 LUFS)",
        "voices": {},
    }

    for key, cfg in VOICES.items():
        vdir = OUT_DIR / key
        vdir.mkdir(parents=True, exist_ok=True)
        tracks = []
        for beat in BEATS:
            info = await synthesize_track(cfg, beat, vdir)
            tracks.append(info)
            print(
                f"✓ [ep02/{key}] beat-{beat['id']}.mp3 ({info['durationSec']}s, {len(info['cues'])} cues)"
            )
        manifest["voices"][key] = {
            "id": cfg["id"],
            "label": cfg["label"],
            "edgeVoice": cfg["edgeVoice"],
            "tracks": tracks,
        }

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nManifest written to {manifest_path}")


if __name__ == "__main__":
    asyncio.run(main())
