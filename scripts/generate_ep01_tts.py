#!/usr/bin/env python3
"""
Generate studio-quality Azure Neural Mandarin voiceovers + synced subtitle cues
for OpusCore AI Grade 1 Lesson 01 using edge-tts + ffmpeg loudnorm.

Usage:
  uv run --with edge-tts python3 scripts/generate_ep01_tts.py
"""

import asyncio
import json
import subprocess
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "web" / "public" / "assets" / "audio" / "ep01"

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
            "欢迎来到音枢制琴工坊。"
            "很多人以为，学音乐只是背歌词、凭感觉哼唱。"
            "但其实，每一个音符背后，都藏着看得见的物理密码。"
            "现在，先竖起耳朵听接下来的两声拨弦：哪一声，来自更短、振动更快的琴弦呢？"
        ),
        "displayText": (
            "欢迎来到音枢制琴工坊。很多人以为学音乐只是背歌词、凭感觉哼唱。"
            "但其实，每一个音符背后都藏着看得见的物理密码。"
            "现在先竖起耳朵听接下来的两声拨弦：哪一声来自更短、振动更快的琴弦？"
        ),
    },
    {
        "id": 1,
        "ttsText": (
            "答得漂亮！声音并不是魔法，而是琴弦来回振动，推着空气一起跳舞。"
            "弦越长，振得越慢，声音就越低沉；"
            "手指往右按住琴弦，有效发声段变短，振动立刻加速，音高就飞了起来。"
            "现在请你亲手拖动琴码，分别拨响长弦和短弦，仔细观察示波器波峰的疏密变化。"
        ),
        "displayText": (
            "答得漂亮！声音并不是魔法，而是琴弦来回振动推着空气跳舞。"
            "弦越长，振得越慢，声音越低沉；手指往右按住琴弦，发声段变短，振动立刻加速，音高就飞了起来。"
            "现在请你亲手拖动琴码，分别拨响长弦和短弦，盯着示波器的波峰变化！"
        ),
    },
    {
        "id": 2,
        "ttsText": (
            "不光小提琴有琴弦，你的喉咙里也藏着两片会振动的声带。"
            "等一下先听一遍标准中央多，先在心里默唱一遍，再干脆平稳地唱出来，"
            "用稳定的气息把黄铜校音指针稳稳锁在绿区。"
            "记住，千万不要先唱低，再往上滑音哦。"
        ),
        "displayText": (
            "不光小提琴有琴弦，你的喉咙里也藏着两片会振动的声带。"
            "等一下先听一遍标准中央 Do（c1），先在心里默唱一遍，再干脆平稳地唱出来，"
            "用稳定的气息把黄铜校音指针稳稳锁在绿区！记住，千万不要先唱低再滑上去哦。"
        ),
    },
    {
        "id": 3,
        "ttsText": (
            "真正的音乐家，有一双像显微镜一样敏锐的耳朵。"
            "接下来有六组越来越接近的音叉双音，请你仔细辨认：第二声比第一声更高，还是更低？"
            "系统会悄悄记录下你耳朵此刻最细腻的音高分辨力。"
        ),
        "displayText": (
            "真正的音乐家有一双像显微镜一样敏锐的耳朵。"
            "接下来有六组越来越接近的音叉双音，请仔细辨认：第二声比第一声更高，还是更低？"
            "系统会悄悄记录下你耳朵此刻最细腻的音高分辨力。"
        ),
    },
    {
        "id": 4,
        "ttsText": (
            "刚才你用耳朵和声带抓住的二百六十一点六赫兹，"
            "在五线谱大楼里有一个最著名的名字：下加一线的中央多，也就是小字一组 C。"
            "在钢琴上，它就住在两个黑键左边的第一扇白键大门。"
            "请你分别在宣纸五线谱和三角钢琴上找到并敲响它！"
        ),
        "displayText": (
            "刚才你用耳朵和声带抓住的 261.6 Hz，在五线谱大楼里有一个最著名的名字：下加一线的中央 c1（Do）。"
            "在钢琴上，它就住在两个黑键左边的第一扇白键大门。"
            "请你分别在宣纸五线谱和三角钢琴上找到并敲响它！"
        ),
    },
    {
        "id": 5,
        "ttsText": (
            "恭喜你完成了第一课的全部声学探险！"
            "你不仅用物理看懂了声音，还测出了属于自己的第一份音高分辨基线档案。"
            "音乐是一门既理性又动人的艺术。"
            "下一课，我们将把琴弦精准折半，揭开纯八度的倍频魔法！"
        ),
        "displayText": (
            "恭喜你完成了第一课的全部声学探险！"
            "你不仅用物理看懂了声音，还测出了属于自己的第一份音高分辨基线档案。"
            "音乐是一门既理性又动人的艺术，下一课我们将把琴弦精准折半，揭开纯八度的倍频魔法！"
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
    """Apply gentle conservatory voice broadcast mastering (highpass + loudnorm)."""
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
        "url": f"/assets/audio/ep01/{voice_cfg['id']}/beat-{beat['id']}.mp3",
        "durationSec": duration,
        "cues": cues,
    }


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {
        "episode": "g1-u1-l01",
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
                f"✓ [{key}] beat-{beat['id']}.mp3 ({info['durationSec']}s, {len(info['cues'])} cues)"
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
