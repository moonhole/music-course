#!/usr/bin/env python3
"""
Synthesize studio-mastered Azure Neural Mandarin voiceovers + synced sentence cues
for Grade 2 Semester 2 (Unit 3 & Unit 4: G2 Lessons 13–24 -> 144 MP3 tracks + 12 manifests).

Usage:
  uv run --with edge-tts python3 scripts/generate_g2_sem2_tts.py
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
    "g2-ep13": {
        "episodeId": "g2-u3-l13",
        "beats": [
            (0, "欢迎进入二年级下学期第三单元！从今天起，音乐从两条线正式立体成一座和声大厦！三个隔线叠罗汉的音同时敲响，就叫三和弦。先盲听下面两个原位三和弦：哪一个像清晨阳光般明朗辉煌，哪一个像秋夜微风般深沉忧郁？"),
            (1, "揭开三和弦色彩的神奇开关——中间的三音！大三和弦底层是大三度四个半音、上层是小三度三个半音，上下合起来稳稳框住一个纯五度；小三和弦正好反过来，底下小三度、上面大三度。只要把中间三音悄悄降下半个音，阳光立刻化作月光！"),
            (2, "现在开启大三和弦与小三和弦原位盲听实验台！系统将随机奏响 C、F、G、Dm、Em、Am 六个自然三和弦，请你凭借色彩直觉与三音位置一一精准判别！"),
            (3, "在三角钢琴键盘上亲手敲响 C 大三和弦与 a 小三和弦！注意把一、三、五指同时稳稳按到底，听清三个琴键合成一个完整音响柱的立体共振！"),
            (4, "来看林汐老师同屏示范大小三和弦色彩对比：右手同步落下柱式和弦，左手轻托根音低音，感受和声如何像画家的调色盘一样瞬间改变整首乐曲的冷暖色调！"),
            (5, "恭喜拿下第十三课！你已经能一耳朵听辨大小三和弦并找到决定冷暖的三音开关。下一课，我们将把三个柱式和弦连成音乐世界最伟大的引擎——C 大调一、四、五、一进行！"),
        ],
    },
    "g2-ep14": {
        "episodeId": "g2-u3-l14",
        "beats": [
            (0, "如果单个三和弦是一块精致的积木，那把主和弦、下属和弦、属和弦连起来，就构成了一座完整的音乐故事：出发、远行、悬念、回家！先听下面这段 C 大调和弦进行，感受最后落回主和弦瞬间的踏实圆满感！"),
            (1, "记住 C 大调的三大和声支柱：一级主和弦 C 是温暖的家，四级下属和弦 F 是走出家门的开阔田野，五级属和弦 G 带着强烈的牵引张力，把我们稳稳送回一级主和弦 C！"),
            (2, "现在进入 C 大调一级、四级、五级、一级柱式和弦拼搭台！请你依次在键盘与界面上亲手拼出 C、F、G、C 四个原位三和弦，并一键试听整段辉煌的和声连接！"),
            (3, "考考你的和声功能听辨力！盲听下面一段和弦进行，当它停在充满悬念、好像话还没说完的半空中时，你听出它停在了一级主和弦还是五级属和弦吗？"),
            (4, "来看林汐老师示范双手 C 大调一、四、五、一柱式原位连接：左手根音 C、F、G、C 如定海神针般移动，右手三个手指整齐同步落地！"),
            (5, "太稳了！你已经掌握了全世界无数古典与现代名曲共同的和声骨架：C 大调一、四、五、一。下一课，我们把这套和声引擎搬进月光世界——征服 a 自然小调小三和弦进行！"),
        ],
    },
    "g2-ep15": {
        "episodeId": "g2-u3-l15",
        "beats": [
            (0, "昨天我们在阳光明媚的 C 大调搭出了辉煌的一、四、五、一进行；今天全白键不动，把重心移到 a 自然小调，听听同样的一、四、五、一连接如何瞬间化作深邃迷人的暗夜叙事诗！"),
            (1, "在 a 自然小调里，三大功能柱全都是温柔深沉的小三和弦：一级主和弦 Am，四级下属和弦 Dm，五级自然小属和弦 Em，最后再次收拢回 Am！"),
            (2, "现在启动 a 自然小调一级、四级、五级、一级柱式和弦拼搭台！亲手依次构建 Am、Dm、Em、Am 四个原位小三和弦，听听它们首尾呼应的深情呼吸感！"),
            (3, "来一次大小调和声进行盲听终极对决！听下面两段柱式和弦连接：哪一段是温暖明快的 C 大调进行，哪一段是深沉诗意的 a 自然小调进行？"),
            (4, "来看林汐老师完整示范双手 a 自然小调一、四、五、一连接：左手低音拉、来、米、拉缓缓铺陈，右手小三和弦柔和沉静，如同一幅月下水墨夜景！"),
            (5, "恭喜通关第十五课！你已经同时驾驭大调与小调两大基础和声引擎。下一课，我们回到东方古韵世界，揭开同音不同心的五声 G 徵调式魔法！"),
        ],
    },
    "g2-ep16": {
        "episodeId": "g2-u3-l16",
        "beats": [
            (0, "同样只用宫商角徵羽这五个中国五声音阶白键，为什么有的民歌温柔典雅，有的却明朗豪迈像山歌一样奔放呢？先盲听两段同样用这五个音弹奏的旋律：哪一段把结尾稳稳落在高亢明亮的梭上？"),
            (1, "这就是中国民族调式最迷人的同音不同心魔法！以多为主音收尾的叫做 C 宫调式，中正典雅；把同一套五个音改以梭为主音中心，就化作明快奔放、极富中国北方民歌色彩的 G 徵调式！"),
            (2, "现在进入中国五声 G 徵调式左手根音弹唱台！系统为你开启深沉的 G3 持续低音支柱，请你用右手自由即兴敲出六个五声音符，最后潇洒稳落在主音梭上！"),
            (3, "耳朵辨调大检验！接下来盲听一段以梭为最终归宿音的五声旋律，判断它属于温柔中正的 C 宫调式，还是明快爽朗的 G 徵调式！"),
            (4, "来看林汐老师示范这首左手 G3 根音托底、右手 G 徵五声弹唱的四小节东方小品，感受同一套五声素材如何因主音切换焕发全新生命力！"),
            (5, "太有东方韵味了！你已经打通中西大调、小调与五声宫徵四大调性听觉。下一课，我们冲刺央音附小低段硬核指标——三音跳进记忆与 c1 到 c2 跳进视唱！"),
        ],
    },
    "g2-ep17": {
        "episodeId": "g2-u3-l17",
        "beats": [
            (0, "一年级我们记熟了挨着走的级进三音组，而二年级附小考官的杀手锏，是藏着三度、四度、五度小跳的三音旋律组！先热身盲听下面这组包含跳进的三音动机，感受它是先大步向上跳还是向下落？"),
            (1, "攻克跳进三音组的考场秘诀就是和弦框架定位法：耳朵不要孤立地去记三个散落的音，而是瞬间把它们套进主和弦多米梭或纯四纯五骨架里，记忆速度立刻翻三倍！"),
            (2, "现在开启二年级附小高阶三音跳进记忆重建台！连续攻克五组含大三度、纯四度与纯五度跳进的盲听考题，直接用琴键精准还原在宣纸谱面上！"),
            (3, "紧接着把跳进记忆迁移到嗓音上！进入 c1 到 c2 跳进无伴奏视唱台，仅听一声基准中央多，干净唱准含主和弦分解与纯四跳进的四小节旋律！"),
            (4, "跟着林汐老师示范走一遍跳进三音动机与视唱旋律，感受钢琴手型跨度与内心音程坐标的高度一致！"),
            (5, "太稳了！你已经达到央音与上音附小低段三音组记忆与跳进视唱高水准。下一课是第三单元阶段验收考场，检验你的立体和声与记忆真本领！"),
        ],
    },
    "g2-ep18": {
        "episodeId": "g2-u3-l18",
        "beats": [
            (0, "欢迎走进二年级第三单元阶段验收考场！今天我们将分四站闭环校验：大小三和弦原位盲听、C 大调功能进行拼搭、附小三音跳进记忆以及 c1 到 c2 无伴奏跳进视唱。准备好了吗？"),
            (1, "第一站：大小三和弦原位盲听检验！靠阳光与月光的色彩直觉与三音位置，迅速精准判定每一个和弦属性！"),
            (2, "第二站：C 大调一级、四级、五级、一级柱式原位拼搭！把三大和声支柱完整连接起来并试听共鸣！"),
            (3, "第三站：附小低段高阶三音跳进记忆测试！沉心静听每一组三音跳进，精准复现在宣纸上！"),
            (4, "第四站：c1 到 c2 无伴奏跳进视唱验收！守住起音零滑音与高音 c2 稳定气息！"),
            (5, "第三单元阶段验收全线飘红！你的和声与调式认知成长档案已正式生成。最后六周第四单元，我们将走进古典音乐殿堂，亲手解剖巴赫《G 大调小步舞曲》并冲刺二年级结业白皮书！"),
        ],
    },
    "g2-ep19": {
        "episodeId": "g2-u4-l19",
        "beats": [
            (0, "欢迎来到二年级收官第四单元！真正的音乐学者从不把听名曲当成讲童话，而是拿手术刀一样的眼睛看透总谱里的力学结构！先听这段全世界最著名的巴洛克舞曲——巴赫《小步舞曲》，听出它是几拍子的宫廷步态吗？"),
            (1, "解剖巴赫《小步舞曲》第一刀：三四拍高雅步态与推进力！第一小节第一拍从明朗的四分音符高高站起，第二三拍立刻接上流畅的四个八分音符像丝带一样滑向下一小节，制造出优雅向前的宫廷舞蹈推进力！"),
            (2, "现在开启巴赫《小步舞曲 BWV Anh.114》交互总谱解剖台第一部！你可以单独聆听旋律或合奏，并亲手在总谱上标出第一强拍重音与推动乐句前进的八分音符连流！"),
            (3, "再听两遍《小步舞曲》开头四小节：哪一遍精准奏出了三四拍「重–轻–轻」的宫廷舞步呼吸，而哪一遍弹得像僵硬的机器人没有重音起伏？"),
            (4, "来看林汐老师在三角钢琴上完整示范《小步舞曲》前半段：体会右手灵巧的三拍舞步呼吸与左手优雅低音线条的默契对话！"),
            (5, "太专业了！你已经学会用节奏推进力拆解巴赫名作。下一课，我们将切下更硬核的第二刀——揭开巴赫复调艺术的灵魂：高低声部反向进行！"),
        ],
    },
    "g2-ep20": {
        "episodeId": "g2-u4-l20",
        "beats": [
            (0, "在单旋律世界里，左手只是简单敲拍子的伴奏；但在巴赫的复调殿堂里，左手和右手是两位平等对话的歌唱家！先闭眼细听《小步舞曲》里右手旋律与左手低音的走向：当右手往上走时，左手悄悄往哪儿走了？"),
            (1, "这就是复调音乐最精妙的力学平衡——反向进行！当高声部下行时低声部上行，或者高声部上行时低声部下行，就像两艘迎面优雅错开的帆船，让两个声部既独立清晰又紧紧咬合！"),
            (2, "现在开启巴赫《小步舞曲》高低声部反向进行交互解剖台！先分别点击独听高声部与独听低声部，再找出总谱里清晰呈现「一上一下」反向进行的关键小节！"),
            (3, "耳朵对位检验！盲听下面两组双声部片段：哪一组两个声部像照镜子一样一上一下展开反向进行，而不是一起往同一个方向平行挪动？"),
            (4, "来看林汐老师慢速清晰示范巴赫高低声部反向进行：紧盯键盘上左手与右手手指像镜像一样拉开或聚拢，体会三百年前巴洛克大师的几何建筑美！"),
            (5, "令人赞叹！你不仅会弹巴赫，还能像音乐学院附中生一样看穿总谱里的复调反向进行！下一课，我们将破译乐谱上所有的意大利速度与表情密码！"),
        ],
    },
    "g2-ep21": {
        "episodeId": "g2-u4-l21",
        "beats": [
            (0, "翻开任何一份原版古典总谱，左上角和音符下方都写满神秘的意大利文：Allegro、Andante、Crescendo、Ritardando！它们绝不是枯燥的英文单词，而是作曲家留下的声学物理指令！先盲听两段演奏：哪一段是轻快奔跑的快板 Allegro？"),
            (1, "把四个艺考高频意大利指令和物理刻度绑定起来：Allegro 快板就像欢快小跑，每分钟一百二十拍以上；Andante 行板就像从容散步，每分钟七十六拍左右；Crescendo 是分贝稳步爬升的渐强，Ritardando 是像列车进站般优雅放缓的渐慢！"),
            (2, "现在开启渐强与渐弱分贝实时控制包络台！试着用均匀稳定的气息或滑块推起一条平滑的 Crescendo 渐强弧线，再优雅地收拢成 Diminuendo 渐弱！"),
            (3, "来一道全真乐理实听题！盲听下面这段尾声演奏：它的速度正在像列车缓缓靠站一样逐渐放慢，对应哪一个专业意大利表情术语？"),
            (4, "来看林汐老师在同一条乐句里综合示范行板、渐强到高潮再优雅渐慢收束：感受专业音乐家如何把纸面上的意大利符号变成有血有肉的呼吸！"),
            (5, "恭喜攻克第二十一课！以后翻开任何原版 Urtext 总谱，这些意大利密码再也难不倒你！下一课，轮到你当小作曲家，亲手谱写一首带左手低音的二重奏并转入 AI 实时跟奏！"),
        ],
    },
    "g2-ep22": {
        "episodeId": "g2-u4-l22",
        "beats": [
            (0, "作曲并不是遥不可及的魔法，只要掌握了主音引力、节奏动机与低音支柱，八岁的你也能写出结构严谨的双声部小品！先听一段我们用 a 自然小调写出的四小节双声部小曲，感受主低音拉与属低音米托住旋律的呼吸！"),
            (1, "记住小作曲家双声部黄金法则：第一小节从主音出发亮明调性，第二第三小节展开旋律起伏并配以下属或属低音制造张力，第四小节右手与左手共同稳稳落回主音画上完美句号！"),
            (2, "现在进入双声部迷你作曲台！请你在 a 自然小调音池里谱写属于自己的四小节原创旋律，系统会自动为你匹配深沉优雅的左手低音进行，谱写完成立刻试听你的双声部处女作！"),
            (3, "检验你的结构直觉！如果一首 a 自然小调小品在第 4 小节结尾停在悬空的米上、左手停在属音上，听起来像句号还是问号呢？"),
            (4, "来看林汐老师示范如何把四小节小调旋律加上饱满的左手低音弹成音乐会安可小品！你还可以点击下方按钮直接去数字老师播放器开启 AI 实时逐音跟奏！"),
            (5, "太有成就感了！你已经正式拥有了自己的第一首双声部原创作品。下一课是二年级最硬核的实战演练——附小低段全真模拟考！"),
        ],
    },
    "g2-ep23": {
        "episodeId": "g2-u4-l23",
        "beats": [
            (0, "欢迎走进二年级附小低段全真模拟考场！本场模拟严格对齐央音与上音附小低段面试及省统考前瞻要求：涵盖三音跳进记忆、大小三和弦原位盲听、四小节附点切分听记与三四拍 c1 到 c2 无伴奏视唱！深呼吸，准备亮剑！"),
            (1, "第一关：附小三音跳进记忆还原！全神贯注盲听每一组三音动机，用最快的速度在宣纸上精准复现！"),
            (2, "第二关：大三和弦与小三和弦原位综合盲听！精准锁定每一个和弦的明暗色彩与三音位置！"),
            (3, "第三关：二年级四小节附点与小切分进阶节奏听写！守住木鱼内心恒拍，零失误落笔！"),
            (4, "第四关：三四拍 c1 到 c2 宽音域无伴奏终极视唱！边划三拍子边干净零滑音唱完整曲！"),
            (5, "全真模拟考圆满落幕！你用硬核数据证明了自己的专业音乐认知实力。下一课，我们一起步入二年级年度结业盛典，正式签发对标省统考百分之二十四的音乐认知晋级白皮书！"),
        ],
    },
    "g2-ep24": {
        "episodeId": "g2-u4-l24",
        "beats": [
            (0, "热烈欢迎来到音枢二年级年度结业盛典！整整两学年、四十八节硬核精讲课走过，你从一年级第一次拨动琴弦看懂振动，一路成长为能读大谱表、算全自然音程、搭大小三和弦并亲手解剖巴赫总谱的准专业小音乐家！"),
            (1, "盛典第一幕热身巡礼：用大谱表双坐标系再次点亮高音与低音五大地标，重温你如何用两双眼睛同时驾驭八十八个琴键！"),
            (2, "盛典第二幕和声献礼：亲手在钢琴上奏响 C 大调一级、四级、五级、一级柱式进行，为你的两年成长拉响最辉煌的和声礼炮！"),
            (3, "盛典第三幕学者风范：再次回到巴赫《小步舞曲》总谱前，标记出高低声部精妙的反向进行，铭记专业音乐教育“看得见结构、听得出物理”的初心！"),
            (4, "现在聆听林汐老师在金色大厅为你奏响结业保留曲目——巴赫《G 大调小步舞曲》双手示范！也欢迎立刻点击下方进入数字老师播放器，用麦克风 AI 实时跟奏模式挑战完整演奏！"),
            (5, "恭喜你正式以优异成绩完成小学一、二年级全部四十八节 AI 原生专业音乐课程！你的《二年级音乐认知晋级白皮书》已正式封存，累计达成省级艺考统考覆盖度百分之二十四。三年级的五度循环与调号世界正等待你继续扬帆起航！"),
        ],
    },
}


def probe_duration_sec(mp3_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(mp3_path),
        ],
        text=True,
    ).strip()
    return round(float(out), 2)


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
            "-ac",
            "1",
            "-ar",
            "44100",
            "-b:a",
            "64k",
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

        last_err = None
        for attempt in range(3):
            try:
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
                return {
                    "beatId": beat_id,
                    "url": f"/assets/audio/{ep_key}/{voice_cfg['id']}/beat-{beat_id}.mp3",
                    "durationSec": duration,
                    "cues": cues,
                }
            except Exception as exc:  # noqa: BLE001
                last_err = exc
                await asyncio.sleep(1.2 * (attempt + 1))
        raise RuntimeError(f"Failed synthesizing {ep_key}/{voice_cfg['id']}/beat-{beat_id}: {last_err}")


async def main() -> None:
    sem = asyncio.Semaphore(10)
    for ep_key, ep_data in EPISODES.items():
        ep_dir = AUDIO_ROOT / ep_key
        ep_dir.mkdir(parents=True, exist_ok=True)
        manifest = {
            "episode": ep_data["episodeId"],
            "engine": "Azure Neural TTS (edge-tts) + FFmpeg Broadcast Loudnorm (-16 LUFS, 64k Mono)",
            "voices": {},
        }
        all_tasks = []
        for v_key, v_cfg in VOICES.items():
            for beat_id, text in ep_data["beats"]:
                all_tasks.append((v_key, synthesize_one(sem, ep_key, v_cfg, beat_id, text)))
        results = await asyncio.gather(*(t for _, t in all_tasks))
        grouped = {v_key: [] for v_key in VOICES}
        for (v_key, _), track in zip(all_tasks, results):
            grouped[v_key].append(track)
        for v_key, v_cfg in VOICES.items():
            tracks = sorted(grouped[v_key], key=lambda t: t["beatId"])
            manifest["voices"][v_key] = {
                "id": v_cfg["id"],
                "label": v_cfg["label"],
                "edgeVoice": v_cfg["edgeVoice"],
                "tracks": tracks,
            }
        mpath = ep_dir / "manifest.json"
        mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"✓ [{ep_key}] 12 tracks + manifest written", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
