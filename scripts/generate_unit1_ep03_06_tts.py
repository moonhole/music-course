#!/usr/bin/env python3
"""
Synthesize studio-mastered Azure Neural Mandarin voiceovers + synced sentence cues
for Grade 1 Unit 1 Lessons 03, 04, 05, and 06 (48 MP3 tracks + 4 manifest.json files).

Usage:
  uv run --with edge-tts python3 scripts/generate_unit1_ep03_06_tts.py
"""

import asyncio
import json
import subprocess
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
AUDIO_ROOT = ROOT / "web" / "public" / "assets" / "audio"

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

EPISODES = {
    "ep03": {
        "episodeId": "g1-u1-l03",
        "beats": [
            (
                0,
                "欢迎回到音枢课堂！前面两课我们解开了音高和纯八度的物理密码，今天，我们走进音乐的第二大支柱：时间与心跳。"
                "竖起耳朵听接下来的两段钢琴伴奏：哪一段像士兵迈着整齐的左右两步前进，也就是二四拍的强弱律动呢？",
            ),
            (
                1,
                "听得很准！二四拍就像左右脚交替走路：第一拍强，第二拍弱。"
                "真正的演奏家不靠大概感觉，而是把节拍刻进毫秒级的肌肉记忆里。"
                "现在请盯着机械节拍器摆锤，跟着强弱拍稳稳按下敲击键，看看你的起拍毫秒误差能控制在多少以内！",
            ),
            (
                2,
                "跟着节拍器敲稳只是热身，音乐学院考官最看重的，是内心恒拍。"
                "接下来进入静音续拍挑战：前两小节节拍器会响着带你起步，第三、第四小节节拍器将突然完全静音！"
                "请保持心里匀速数着一二、一二继续敲完，看看你的内心时钟会不会越敲越快。",
            ),
            (
                3,
                "音乐里不仅发出的声音重要，沉默同样算数！遇到这个闪电形状的四分休止符时，你必须把那一拍稳稳屏住呼吸、千万不能手痒多敲。"
                "来挑战四小节二四拍节奏，在休止符那一拍精准收手停住！",
            ),
            (
                4,
                "现在把二四拍的强弱重心放到真实的三角钢琴上。"
                "看林汐老师示范这首二四拍进行曲：左手低音落在每一小节第一强拍，右手清晰跟上第二弱拍，整首曲子立刻像迈着步伐一样立体起来！",
            ),
            (
                5,
                "恭喜通过第三课！你已经拿下了音乐时间建筑的第一块基石：二四拍强弱律动、静音内心稳拍和四分休止控制。"
                "下一课，我们要把一拍拆解与合并，学习四四拍与音符的分身术！",
            ),
        ],
    },
    "ep04": {
        "episodeId": "g1-u1-l04",
        "beats": [
            (
                0,
                "如果二四拍像两步一循环的轻快步伐，那四四拍就像一座宏伟的四柱大厅：强、弱、次强、弱。"
                "先盲听下面两组同样占满四拍的钢琴声音：哪一组只按了一次键、却稳稳拖满了整整四拍的全音符呢？",
            ),
            (
                1,
                "没错！在音乐的时值二叉树里，一个全音符等于整整四拍；把它一分为二，就是两个各占两拍的二分音符；"
                "再各自一分为二，就是四个各占一拍的四分音符。"
                "依次点击下面三种音符卡片，对照节拍木鱼声，亲耳感受四拍、两拍与一拍的长度比例！",
            ),
            (
                2,
                "现在轮到你当一次音乐建筑师！请你在宣纸谱面上，用全音符、二分音符、四分音符和四分休止符这四种砖块，"
                "拼出三小节互不相同、但每一小节都严丝合缝刚好等于四拍的四四拍标准乐句，再点播放听听你的作品！",
            ),
            (
                3,
                "看懂了四拍的数学，更要用气息唱满四拍！很多初学者唱长音只唱了两拍半就悄悄偷懒断气。"
                "现在请盯着屏幕上的四拍指挥光点，深吸一口气，平稳唱满整整四拍中央多，让尾音干干净净停在第四拍结束的那一瞬间！",
            ),
            (
                4,
                "最后，来看林汐老师在三角钢琴上同屏示范四四拍长短音对照："
                "左手稳稳托住四拍全音符，右手依次走过二分音符与四分音符，感受声部之间像钟表齿轮一样严密的咬合。",
            ),
            (
                5,
                "太出色了！你已经打通了全音符、二分音符、四分音符的数学换算与四拍长音控制。"
                "下一课是第一单元最硬核的童子功特训：向业余唱法的头号大敌——起音滑音——宣战！",
            ),
        ],
    },
    "ep05": {
        "episodeId": "g1-u1-l05",
        "beats": [
            (
                0,
                "在央音、上音附小的入学面试里，考官听三秒就能分辨一个孩子是不是经过专业训练，秘密就藏在起音的前一百二十毫秒里。"
                "请对比听下面两声中央多，同时盯住音高轨迹曲线：哪一声是干脆利落的零滑音专业起音呢？",
            ),
            (
                1,
                "为什么很多人会忍不住先唱低半个音、再慢慢滑上去找音？因为他们嘴比大脑快，还没在心里听清就急着出声！"
                "记住音乐学院的三步零滑音口诀：第一步，听清标准音；第二步，闭嘴在心里默唱两秒，把声音先建在脑海里；第三步，直接干脆命中靶心！",
            ),
            (
                2,
                "现在开启一百二十毫秒起音滑音雷达特训！系统会依次给出中央多、来、米、梭四个目标音。"
                "如果你起音前一百二十毫秒偏低滑行，雷达就会亮起红牌拦截。"
                "请逐一攻克四个目标音，把无滑音率冲到百分之七十五以上！",
            ),
            (
                3,
                "来看看刚才四个目标音在宣纸五线谱上的红铅笔诊断成绩单！"
                "绿色对勾代表干净起音直接命中，红色圆圈代表起音阶段出现了找音滑行。"
                "点击任意一个音符，可以随时复听标准音高、巩固内心听觉记忆。",
            ),
            (
                4,
                "接下来跟着林汐老师的三角钢琴预听节奏练一遍：每当老师弹响一个单音，键盘会安静留白两拍，供你在心里默唱并干净回唱。"
                "这是顶尖视唱练耳课每天必练的黄金习惯。",
            ),
            (
                5,
                "了不起！你已经建立起让考官眼前一亮的零滑音起音意识。"
                "第一单元全部五节核心精讲课圆满收官，下一课，我们将走进制琴工坊考场，完成第一单元阶段声学体检并签发初始天赋基线报告！",
            ),
        ],
    },
    "ep06": {
        "episodeId": "g1-u1-l06",
        "beats": [
            (
                0,
                "欢迎来到音枢第一单元阶段验收考场！今天没有冗长讲解，由我担任你的声学考官，带你完成四站式全真声学体检："
                "第一关键盘门牌定位，第二关纯八度与微音差盲听，第三关二四拍静音稳拍，第四关零滑音单音模唱。"
                "准备好了吗？让我们冷静、专注地迎接第一关！",
            ),
            (
                1,
                "第一关：三角钢琴键盘门牌无提示定位。"
                "请按照考官依次报出的三个目标音高，在下方三角钢琴键床上零迟疑点击对应琴键，系统将记录你的空间定位准确率与反应速度。",
            ),
            (
                2,
                "进入第二关：纯八度与微音差综合听辨。"
                "考场将连续播放四组钢琴与音叉双音，混合考查纯八度、同度与细微音高起伏。"
                "安静闭上眼睛听清后再作答，每一题都会计入你的初始听觉分辨档案。",
            ),
            (
                3,
                "进入第三关：二四拍内心恒拍与静音漂移验收。"
                "前两小节跟随机械节拍器稳定起拍，后两小节节拍器完全静音。"
                "稳住呼吸，依靠你大脑里的内置节拍器平稳敲完四小节！",
            ),
            (
                4,
                "最后一关：零滑音单音模唱验收。"
                "先听标准中央多，在心里默唱两秒，再用最平稳干脆的一口气锁定黄铜校音仪绿区，守住前一百二十毫秒零滑音防线！",
            ),
            (
                5,
                "第一单元四关声学体检全部完成！你的专属《一年级第一单元初始音乐认知基线档案》与六维能力雷达图已经正式签发。"
                "请和爸爸妈妈一起阅读这份客观的声学体检报告，下周起，我们将正式推开第二单元《五线谱固定调地图》的大门！",
            ),
        ],
    },
}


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


async def synthesize_one(sem: asyncio.Semaphore, ep_key: str, voice_cfg: dict, beat_id: int, text: str) -> dict:
    async with sem:
        target_dir = AUDIO_ROOT / ep_key / voice_cfg["id"]
        target_dir.mkdir(parents=True, exist_ok=True)
        raw_path = target_dir / f"beat-{beat_id}.raw.mp3"
        final_path = target_dir / f"beat-{beat_id}.mp3"

        communicate = edge_tts.Communicate(
            text=text,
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

        await asyncio.to_thread(master_audio, raw_path, final_path)
        raw_path.unlink(missing_ok=True)
        duration = await asyncio.to_thread(probe_duration_sec, final_path)
        print(f"✓ [{ep_key}/{voice_cfg['id']}] beat-{beat_id}.mp3 ({duration}s, {len(cues)} cues)")
        return {
            "beatId": beat_id,
            "url": f"/assets/audio/{ep_key}/{voice_cfg['id']}/beat-{beat_id}.mp3",
            "durationSec": duration,
            "cues": cues,
        }


async def main() -> None:
    sem = asyncio.Semaphore(4)
    for ep_key, ep_data in EPISODES.items():
        ep_dir = AUDIO_ROOT / ep_key
        ep_dir.mkdir(parents=True, exist_ok=True)
        manifest = {
            "episode": ep_data["episodeId"],
            "engine": "Azure Neural TTS (edge-tts) + FFmpeg Broadcast Loudnorm (-16 LUFS)",
            "voices": {},
        }
        for v_key, v_cfg in VOICES.items():
            tasks = [
                synthesize_one(sem, ep_key, v_cfg, beat_id, text)
                for beat_id, text in ep_data["beats"]
            ]
            tracks = await asyncio.gather(*tasks)
            tracks.sort(key=lambda t: t["beatId"])
            manifest["voices"][v_key] = {
                "id": v_cfg["id"],
                "label": v_cfg["label"],
                "edgeVoice": v_cfg["edgeVoice"],
                "tracks": tracks,
            }
        mpath = ep_dir / "manifest.json"
        mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"==> Manifest written: {mpath}")


if __name__ == "__main__":
    asyncio.run(main())
