#!/usr/bin/env python3
"""
Synthesize studio-mastered Azure Neural Mandarin voiceovers + synced sentence cues
for Grade 1 Unit 2 Lessons 07, 08, 09, 10, 11, and 12 (72 MP3 tracks + 6 manifest.json files).

Usage:
  uv run --with edge-tts python3 scripts/generate_unit2_ep07_12_tts.py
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
    "ep07": {
        "episodeId": "g1-u2-l07",
        "beats": [
            (
                0,
                "欢迎来到第二单元：五线谱地图与固定调条件反射！"
                "很多小朋友学琴总喜欢在音符下面悄悄标一二三简谱，但专业音乐学院从第一天就教大家直接看线间坐标。"
                "先来解开一个历史谜题：这个优雅旋转的高音谱号，其实脱胎于拉丁字母 G，它的螺旋正中心紧紧锁住了五条线里的哪一条呢？",
            ),
            (
                1,
                "答对了！高音谱号的螺旋圆心死死锁住第二线，也就是第二线梭。"
                "今天我们先认牢五线谱大楼最底层的三间黄金门牌：挂在下加一线、自带横杠的中央多，紧贴第一线下方站立的来，以及稳稳穿在第一线正中央的米。"
                "点击下方宣纸五线谱上的三个门牌，听听它们的真实琴声并在三角钢琴上找到对应琴键！",
            ),
            (
                2,
                "看懂位置只是第一步，真正摆脱简谱拐杖，靠的是三秒以内的条件反射！"
                "接下来开启八轮固定调限时闪卡特训：宣纸谱面会随机亮出中央多、来、米其中一个音符，没有任何文字和简谱提示。"
                "请你盯住线间高度，在三秒沙漏走完前干脆按出正确固定唱名！",
            ),
            (
                3,
                "现在把刚才认熟的三个音符连成真正的音乐线条。"
                "请用眼睛跟着宣纸谱面上的光标，听一遍这三个音如何像爬楼梯一样级进上下，再用林汐老师的示范指法把它们稳稳连接起来。",
            ),
            (
                4,
                "看林汐老师在三角钢琴上同屏示范：右手一指、二指、三指分别自然落位中央多、来、米，"
                "眼睛始终平视前方五线谱，尽量不要低头偷看琴键，这就是专业视奏的黄金习惯！",
            ),
            (
                5,
                "太棒了！你已经正式扔掉简谱拐杖，拿下了高音谱号密码与中央多、来、米三音固定调反射。"
                "下一课，我们要拿起节拍手术刀，把一拍精准切开成两半，解锁灵动跳跃的八分音符！",
            ),
        ],
    },
    "ep08": {
        "episodeId": "g1-u2-l08",
        "beats": [
            (
                0,
                "在第一单元我们学会了四拍、两拍和一拍，但如果世界只有这些长短，许多欢快的进行曲和小步舞曲就没法写下来了。"
                "先竖起耳朵听下面两段同样是二四拍、同样持续两小节的敲击：哪一段把一拍精准切成了均匀的嗒嗒两半拍呢？",
            ),
            (
                1,
                "好耳力！把一个四分音符精准对半切开，就诞生了两个各占半拍的八分音符。"
                "当两个八分音符结伴出现时，它们头顶的旗帜会拉起手连成一道平直的黑色横杠，叫做符杠。"
                "现在请盯着节拍器，跟着四分与双八分交替口令稳定拍击，看看你的半拍均匀度能不能逼近完美对半！",
            ),
            (
                2,
                "听得懂还不够，音乐学院的硬核基本功，是能把听到的节奏准确记录回五线谱，叫做节奏听记。"
                "接下来进入两小节二四拍盲听听写台：系统会播放三组节奏考题，请你只用耳朵听清每一拍是四分音符、双八分还是四分休止，再用砖块在宣纸上严丝合缝还原出来！",
            ),
            (
                3,
                "来看看你的节奏听记复盘！"
                "记住一个专业作曲家秘诀：写二四拍或四四拍节奏时，每满一拍就把属于这一拍的两个八分音符连杠成组，叫做音值组合法，这样演奏家一眼就能看清拍点在哪里！",
            ),
            (
                4,
                "现在来看林汐老师在三角钢琴上示范带有双八分跑动的欢快短句。"
                "注意听左手四分音符稳稳托底，右手双八分音符颗粒分明、前后两个半拍时长一模一样，绝不拖成一长一短的瘸腿节奏！",
            ),
            (
                5,
                "恭喜闯过第八课！你已经掌握了八分音符均分型、符杠规则和人生第一份两小节节奏听记成绩单。"
                "下一课，我们要集齐第一间发与第二线梭，完成人生第一条真正的无伴奏五线谱视唱！",
            ),
        ],
    },
    "ep09": {
        "episodeId": "g1-u2-l09",
        "beats": [
            (
                0,
                "欢迎来到第二单元最激动人心的里程碑课程！"
                "我们已经认识了下加一线中央多、下加一间来、第一线米。今天只要再拿下楼上两位邻居——稳稳住在第一间里的第一间发，和被高音谱号螺旋圈住的第二线梭——五音核心区就全员集结了！"
                "先用耳朵和眼睛帮高音谱号把这两位新邻居送回正确的楼层吧！",
            ),
            (
                1,
                "五音核心区全部到位！现在启动十轮全五音三秒极速闪卡大测验。"
                "屏幕会随机亮出中央多、来、米、发、梭任意一个音位，不给任何简谱提示。"
                "记住定位锚点：下加一线是多、第一线是米、第一间是发、谱号中心第二线是梭，一口气冲刺九十以上准确率！",
            ),
            (
                2,
                "真正的视唱练耳高光时刻到了：人生第一条四小节无伴奏视唱！"
                "专业考场里，钢琴老师不会陪你从头弹到尾，而只给你敲响一声标准中央多建立音高坐标。"
                "请你先看清宣纸上四小节二四拍级进旋律，默唱两拍，再跟着预备拍干脆唱完，系统将为你亮出专业红铅笔逐音批改！",
            ),
            (
                3,
                "这就是音乐学院视唱课最珍贵的红铅笔诊断谱面！"
                "绿色音符说明你的音高误差牢牢锁在正负二十八音分以内、且起音零滑音；红色圈注的地方提示音准略有偏离。"
                "点击任意一个音符，都能立刻复听标准琴声，把耳朵的刻度擦得更亮！",
            ),
            (
                4,
                "接下来跟着林汐老师的三角钢琴五指示范完整走一遍这条四小节旋律。"
                "注意看右手五根手指刚好一根指头对应一个门牌：一指中央多、二指来、三指米、四指发、五指梭，一个都不挪窝！",
            ),
            (
                5,
                "了不起的里程碑！你已经独立完成了人生第一条无伴奏四小节视唱，真正站上了专业音乐学习的起跑线。"
                "下一课，我们将回到物理琴弦，揭开音乐史上最黄金的比例：三比二纯五度共鸣！",
            ),
        ],
    },
    "ep10": {
        "episodeId": "g1-u2-l10",
        "beats": [
            (
                0,
                "在第二课，我们把琴弦精准折成二分之一，得到了完美合一的二比一纯八度。"
                "如果今天我们把琴弦按在三分之二的位置，会发生什么神奇的声学共鸣呢？"
                "先盲听下面两组双音：哪一组听起来像号角与钟声般宽广、空灵、稳如泰山，而另一组像两颗靠太近的石子互相摩擦呢？",
            ),
            (
                1,
                "直觉非常敏锐！当你把琴弦缩短到三分之二，也就是百分之六十六点七弦长时，"
                "频率会精准提升到原来的三比二倍——从二百六十一点六赫兹跃升到三百九十二赫兹的梭！这就是音乐里仅次于纯八度的黄金共鸣：纯五度。"
                "亲手拖动下方琴码找到三分之二节点，观察两条声波每三比二周期完美重合的画面！",
            ),
            (
                2,
                "耳朵已经记住纯五度的宽广稳重和大二度的紧贴摩擦了吗？"
                "现在进入六轮音程盲听辨别室！系统会在钢琴与独奏小提琴之间切换，随机播放大二度与纯五度和声音程。"
                "闭上眼睛感受两音碰撞的声学质感，把纯五度听辨准确率冲过八十以上！",
            ),
            (
                3,
                "听得出来，更要空口唱得准！纯五度构唱是央音、上音附小面试必考项目。"
                "接下来，钢琴只给你一个低音中央多，请你先在心里搭好从多到梭的黄金桥梁，不靠伴奏直接开口构唱高五度的第二线梭，稳稳锁定黄铜校音仪！",
            ),
            (
                4,
                "你知道为什么小提琴的四根空弦听起来那么和谐吗？因为小提琴相邻琴弦就是严格按三比二纯五度定弦的！"
                "来看林汐老师在钢琴上演示纯五度宽广骨架与大二度邻音对比，感受这种跨越千年的黄金比例。",
            ),
            (
                5,
                "恭喜攻克第十课！你已经从物理三分之二弦长、盲听辨别到无伴奏构唱，彻底掌握了三比二纯五度。"
                "下一课，我们将把纯五度中间点亮一颗温暖的宝石——五比四大三度，奏响阳光明媚的主三和弦！",
            ),
        ],
    },
    "ep11": {
        "episodeId": "g1-u2-l11",
        "beats": [
            (
                0,
                "上节课我们认识了空旷庄严的纯五度，它像一座宏伟的石桥骨架，但还缺一点阳光的温度。"
                "只要在中央多和梭正中间放进一颗米，一切立刻变得温暖明亮起来！"
                "先盲听下面三组双音：哪一组既不像大二度那样拥挤摩擦，也不像纯五度那样空旷遥远，而是像清晨阳光一样甜美饱满的大三度呢？",
            ),
            (
                1,
                "正是它！多到米跨越四个半音，在纯律中对应柔和的五比四比例，这就是温暖明亮的大三度。"
                "现在打开三类核心音程混淆盲听台：系统将随机混合大二度、大三度与纯五度，考考你能不能一口气听出紧贴摩擦、阳光甜美、宽广空灵三种截然不同的色彩！",
            ),
            (
                2,
                "把大三度和纯五度叠在一起，中央多、米、梭三颗音符就构成了古典音乐最核心的定海神针——C 大三和弦！"
                "先在宣纸五线谱上点亮这三颗叠罗汉一样的线音，听听它们同时奏响时的饱满协和感。",
            ),
            (
                3,
                "光用耳朵听还不够，今天我们要启动五指独立弹唱同步检验！"
                "请用右手一指到五指依次对照谱面敲击主和弦分解与级进乐句：先跟林汐老师看清指法，再亲手在三角钢琴键盘上准确按出整条乐句，边弹边唱出固定唱名！",
            ),
            (
                4,
                "来看林汐老师完整示范这首五指独立弹唱小曲：左手稳稳托住低音多，右手大三度与纯五度清脆分解，五根手指各自独立站稳，不压键、不粘连！",
            ),
            (
                5,
                "太精彩了！大二度、大三度、纯五度三足鼎立，加上五指独立弹唱，第二单元全部新知识已经融会贯通。"
                "下一课，我们将走进独奏厅，迎接一年级上学期结业半期考核，绘制属于你的第一份双期进步曲线！",
            ),
        ],
    },
    "ep12": {
        "episodeId": "g1-u2-l12",
        "beats": [
            (
                0,
                "欢迎走进音枢独奏厅！今天是一年级上学期结业半期考核，也是检阅你十二周硬核音乐素养成长的荣耀时刻。"
                "本次考核共设三站：第一站固定调闪卡与三类音程综合听辨，第二站两小节八分音符节奏听记，第三站四小节无伴奏新谱视唱终审。"
                "深吸一口气，让我们以演奏家的专注走进第一站！",
            ),
            (
                1,
                "第一站：高音谱表五音极速反射与三类音程盲听。"
                "请先完成五轮无简谱提示的中央多到梭三秒读谱闪卡，再连续辨别四组混合的大二度、大三度与纯五度音程。"
                "每一题的准确率与反应毫秒数都将实时汇入你的上学期结业档案！",
            ),
            (
                2,
                "进入第二站：两小节二四拍八分音符节奏听记考核。"
                "考官将播放一条融合四分音符、双八分均分型与四分休止符的原创两小节节奏。"
                "仔细听辨每一拍的切分与静默，在宣纸谱面上精准还原整条节奏！",
            ),
            (
                3,
                "进入第三站，也是含金量最高的终审项目：四小节无伴奏新谱视唱。"
                "考场只给一声中央多标准音高与两拍预备木鱼，请你独立盯住宣纸新谱、划拍唱完四小节旋律，接受红铅笔逐音精度检验！",
            ),
            (
                4,
                "三站考核全部收卷完毕！在正式签发你的半期鉴定档案之前，先听林汐老师在独奏厅三角钢琴上奏响这段上学期结业典藏小品，"
                "感受你已经亲手读懂、听懂、唱懂的每一个音符与和声！",
            ),
            (
                5,
                "恭喜你圆满通过一年级上学期半期考核！你的《上学期独奏厅结业鉴定与双期进步曲线档案》已经盖印签发。"
                "从第一单元的初始声学基线，到今天独立视唱、听写与三类音程全通，这份看得见的成长曲线就是给热爱音乐的孩子最好的科学答案！",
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
        print(f"✓ [{ep_key}/{voice_cfg['id']}] beat-{beat_id}.mp3 ({duration}s, {len(cues)} cues)", flush=True)
        return {
            "beatId": beat_id,
            "url": f"/assets/audio/{ep_key}/{voice_cfg['id']}/beat-{beat_id}.mp3",
            "durationSec": duration,
            "cues": cues,
        }


async def main() -> None:
    sem = asyncio.Semaphore(6)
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
        print(f"==> Manifest written: {mpath}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
