import type { EmbeddedDemoPreset } from '../components/EmbeddedTeacherDemo';
import type { EpisodeAudioKey } from '../engine/narrationPlayer';
import type { StructuredLessonSpec } from '../modules/StructuredLessonStage';
import { GRADE1_SEM2_LESSONS } from './grade1Sem2Lessons';
import { UNIT2_LESSON_COURSES } from './grade1Unit2Scripts';
import { GRADE2_SEM1_LESSONS } from './grade2Sem1Lessons';
import { GRADE2_SEM2_LESSONS } from './grade2Sem2Lessons';

export interface StoryBeatSpec {
  id: number;
  shortLabel: string;
  actTitle: string;
  backdrop: string;
  narration: string;
  hasCheckpoint: boolean;
  checkpointTitle?: string;
}

export interface LessonCourseSpec {
  key: EpisodeAudioKey;
  lessonNumber: number;
  badge: string;
  title: string;
  shortTitle: string;
  beats: StoryBeatSpec[];
}

export const EP01_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '工坊悬念',
    actTitle: '第一幕 · 制琴工坊的秘密',
    backdrop: '/assets/layers/s2-scene-3840.webp',
    narration:
      '欢迎来到音枢制琴工坊。很多人以为学音乐只是背歌词、凭感觉哼唱。但其实，每一个音符背后都藏着看得见的物理密码。现在先竖起耳朵听接下来的两声拨弦：哪一声来自更短、振动更快的琴弦？',
    hasCheckpoint: true,
    checkpointTitle: '声学盲听投票',
  },
  {
    id: 1,
    shortLabel: '琴弦物理',
    actTitle: '第二幕 · 看得见的振动',
    backdrop: '/assets/lessons/ep01-string-macro.webp',
    narration:
      '答得漂亮！声音并不是魔法，而是琴弦来回振动推着空气跳舞。弦越长，振得越慢，声音越低沉；手指往右按住琴弦，发声段变短，振动立刻加速，音高就飞了起来。现在请你亲手拖动琴码，分别拨响长弦和短弦，盯着示波器的波峰变化！',
    hasCheckpoint: true,
    checkpointTitle: '物理琴弦与声波实验',
  },
  {
    id: 2,
    shortLabel: '黄铜校音',
    actTitle: '第三幕 · 唤醒黄铜校音仪',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '不光小提琴有琴弦，你的喉咙里也藏着两片会振动的声带。等一下先听一遍标准中央 Do (c1)，先在心里默唱一遍，再干脆平稳地唱出来，用稳定的气息把黄铜校音指针稳稳锁在绿区！记住，千万不要先唱低再滑上去哦。',
    hasCheckpoint: true,
    checkpointTitle: 'YIN 实时发声打靶',
  },
  {
    id: 3,
    shortLabel: '微音侦探',
    actTitle: '第四幕 · 音高显微镜（JND 基线测查）',
    backdrop: '/assets/layers/s2-scene-3840.webp',
    narration:
      '真正的音乐家有一双像显微镜一样敏锐的耳朵。接下来有六组越来越接近的音叉双音，请你仔细辨认：第二声比第一声更高，还是更低？系统会悄悄记录下你耳朵此刻最细腻的音高分辨力。',
    hasCheckpoint: true,
    checkpointTitle: '6 阶渐窄微音差盲听',
  },
  {
    id: 4,
    shortLabel: '师演中央C',
    actTitle: '第五幕 · 宣纸谱面与林汐老师钢琴示范',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '刚才你用耳朵和声带抓住的 261.6 Hz，在五线谱大楼里有一个最著名的名字：下加一线的中央 c1（Do）。在钢琴上，它就住在两个黑键左边的第一扇白键大门。先看林汐老师用右手 1 指示范弹奏，再亲自在宣纸五线谱和三角钢琴上找到并敲响它！',
    hasCheckpoint: true,
    checkpointTitle: '谱面与老师钢琴双锚定',
  },
  {
    id: 5,
    shortLabel: '火漆结业',
    actTitle: '终幕 · 制琴工坊过关印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '恭喜你完成了第一课的全部声学探险！你不仅用物理看懂了声音，还测出了属于自己的第一份音高分辨基线档案。音乐是一门既理性又动人的艺术，下一课我们将把琴弦精准折半，揭开纯八度的倍频魔法！',
    hasCheckpoint: false,
  },
];

export const EP02_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '倍频悬念',
    actTitle: '第一幕 · 双音合一的秘密',
    backdrop: '/assets/lessons/ep02-octave-piano.webp',
    narration:
      '欢迎回到音枢制琴工坊！上一课我们发现了弦长越短、音高越高的物理秘密。今天我们要揭开音乐世界里最神奇的一对亲兄弟：纯八度。先竖起耳朵盲听接下来的两组双音：哪一组听起来像同一个声音一高一低、完美融为一体呢？',
    hasCheckpoint: true,
    checkpointTitle: '纯八度融合感盲听',
  },
  {
    id: 1,
    shortLabel: '折半2:1',
    actTitle: '第二幕 · 弦长折半与 2:1 倍频法则',
    backdrop: '/assets/lessons/ep01-string-macro.webp',
    narration:
      '好耳力！当你把一根琴弦精准折成一半（50% 弦长）时，每秒振动频率刚好翻整整一倍，从 261.6 Hz 跃升到 523.3 Hz！现在请你把琴码拖到折半点，点亮 2:1 纯八度共鸣！',
    hasCheckpoint: true,
    checkpointTitle: '50% 折半倍频实验',
  },
  {
    id: 2,
    shortLabel: '师演找C键',
    actTitle: '第三幕 · 林汐老师同屏示范：黑键 2+3 与四个 C 键门牌',
    backdrop: '/assets/lessons/ep02-octave-piano.webp',
    narration:
      '既然每隔一倍频率声音就会重逢，钢琴的 88 个键就不需要 88 个新名字，而是沿着 7 个音名不断循环！看林汐老师在三角钢琴上的示范，随后请把键盘上全部 4 个 C 键一一敲亮！',
    hasCheckpoint: true,
    checkpointTitle: '点亮全部 4 个 C 键门牌',
  },
  {
    id: 3,
    shortLabel: '八度盲听',
    actTitle: '第四幕 · 同度 vs 纯八度听辨闯关',
    backdrop: '/assets/layers/s2-scene-3840.webp',
    narration:
      '接下来有五组钢琴双音，可能是完全重合的同度、相差整倍频率的纯八度，或贴在一起的邻音干扰。答对四组以上（≥ 80%），就能突破一年级纯八度听辨红线！',
    hasCheckpoint: true,
    checkpointTitle: '5 组纯八度/同度听辨',
  },
  {
    id: 4,
    shortLabel: '声带锚定',
    actTitle: '第五幕 · 声带锚定中央 c1 与高八度对照',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '最后让你的声带也来感受一次 2:1 的稳态锚定！唱准中央 Do (c1) 锁定黄铜校音仪绿区，再对照听一听高八度 c2 的亮音！',
    hasCheckpoint: true,
    checkpointTitle: 'YIN 稳态发声与八度对照',
  },
  {
    id: 5,
    shortLabel: '火漆结业',
    actTitle: '终幕 · 第 02 课纯八度 2:1 通关印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '太棒了！你已经彻底掌握了音乐建筑里最核心的 2:1 纯八度法则。下一课，我们将走进节拍的世界，用身体和耳朵精准捕捉音乐的心跳！',
    hasCheckpoint: false,
  },
];

export const EP03_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '心跳悬念',
    actTitle: '第一幕 · 音乐的心跳与 2/4 拍',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '欢迎回到音枢课堂！今天我们走进音乐的第二大支柱：时间与心跳。竖起耳朵听两段钢琴伴奏：哪一段像士兵迈着整齐的左右两步前进（2/4 拍强-弱律动）？',
    hasCheckpoint: true,
    checkpointTitle: '2/4 vs 3/4 拍律动盲听',
  },
  {
    id: 1,
    shortLabel: '微时值稳拍',
    actTitle: '第二幕 · 机械节拍器与毫秒级拍点',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '2/4 拍就像左右脚交替走路：第一拍强、第二拍弱。现在请盯着机械节拍器摆锤，跟着强弱拍稳稳按下敲击键，看看你的起拍毫秒误差能控制在 65ms 以内吗？',
    hasCheckpoint: true,
    checkpointTitle: '2/4 拍微时值敲击 (<65ms)',
  },
  {
    id: 2,
    shortLabel: '静音续拍',
    actTitle: '第三幕 · 静音 2 小节续拍漂移盲测',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '考官最看重的是“内心恒拍”。前 2 小节节拍器响着领拍，后 2 小节节拍器将突然完全静音！保持心里匀速数“一二、一二”继续敲完，测测你的内心时钟漂移是否 < 10%！',
    hasCheckpoint: true,
    checkpointTitle: '静音 2 小节漂移盲测 (<10%)',
  },
  {
    id: 3,
    shortLabel: '休止屏息',
    actTitle: '第四幕 · 沉默同样算数：四分休止符（𝄽）',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '遇到闪电形状的四分休止符时，你必须把那一拍稳稳屏住呼吸、千万不能手痒多敲！挑战 4 小节 2/4 拍节奏，在休止拍精准收手停住！',
    hasCheckpoint: true,
    checkpointTitle: '四分休止符零误敲挑战',
  },
  {
    id: 4,
    shortLabel: '师演进行曲',
    actTitle: '第五幕 · 林汐老师 2/4 拍进行曲钢琴示范',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '看林汐老师示范 2/4 拍进行曲：左手低音落在每一小节第一强拍，右手清晰跟上第二弱拍，感受强-弱律动如何让音乐迈起整齐步伐！',
    hasCheckpoint: true,
    checkpointTitle: '观摩并试弹 2/4 强弱拍',
  },
  {
    id: 5,
    shortLabel: '火漆结业',
    actTitle: '终幕 · 第 03 课内心恒拍通关印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '恭喜通过第三课！你已拿下 2/4 拍强弱律动、静音内心稳拍和四分休止控制。下一课我们将学习 4/4 拍与音符的分身术！',
    hasCheckpoint: false,
  },
];

export const EP04_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '长短悬念',
    actTitle: '第一幕 · 同样占满 4 拍的两种声音',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '4/4 拍像一座宏伟的四柱大厅：强、弱、次强、弱。先盲听两组同样占满 4 拍的钢琴声音：哪一组只按了一次键、却稳稳拖满整整 4 拍的全音符？',
    hasCheckpoint: true,
    checkpointTitle: '全音符 vs 四分音符盲听',
  },
  {
    id: 1,
    shortLabel: '时值二叉树',
    actTitle: '第二幕 · 音符分身术：全(4) = 二分(2+2) = 四分(1+1+1+1)',
    backdrop: '/assets/lessons/ep02-octave-piano.webp',
    narration:
      '在音乐时值二叉树里，1 个全音符 = 2 个二分音符 = 4 个四分音符。依次点听三种音符对照木鱼拍点，亲耳验证它们的精确数学比例！',
    hasCheckpoint: true,
    checkpointTitle: '时值二叉树三档实听',
  },
  {
    id: 2,
    shortLabel: '小节拼装',
    actTitle: '第三幕 · 宣纸 4/4 拍小节建筑师',
    backdrop: '/assets/layers/s3-scene-3840.webp',
    narration:
      '用全音符、二分音符、四分音符和四分休止符这四种砖块，拼出 3 种互不相同、但每一小节严丝合缝刚好等于 4 拍的标准小节，再试听你的作品！',
    hasCheckpoint: true,
    checkpointTitle: '拼装 3 种合规 4/4 小节',
  },
  {
    id: 3,
    shortLabel: '四拍长音',
    actTitle: '第四幕 · 4 拍长音气息稳态监测',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '唱长音不能两拍半就偷懒断气！盯着四拍指挥光点，深吸一口气，把中央 Do (c1) 平稳唱满整整 4 拍，让尾音干干净净停在第 4 拍结束的瞬间！',
    hasCheckpoint: true,
    checkpointTitle: '4 拍长音完整度 ≥ 85%',
  },
  {
    id: 4,
    shortLabel: '师演4/4拍',
    actTitle: '第五幕 · 林汐老师 4/4 拍全/二分/四分音符对照示范',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '看林汐老师左手稳稳按住 4 拍全音符，右手依次走过二分音符与四分音符，感受声部之间像钟表齿轮一样严密的咬合！',
    hasCheckpoint: true,
    checkpointTitle: '观摩 4/4 长短音合奏示范',
  },
  {
    id: 5,
    shortLabel: '火漆结业',
    actTitle: '终幕 · 第 04 课音值架构通关印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '太出色了！你已打通全/二分/四分音符的数学换算与 4 拍长音控制。下一课我们将向业余唱法的头号大敌——起音滑音——宣战！',
    hasCheckpoint: false,
  },
];

export const EP05_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '滑音探案',
    actTitle: '第一幕 · 考官三秒辨专业：120ms 起音秘密',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '央音、上音附小考官三秒就能分辨孩子是不是受过专业训练，秘密就在起音前 120ms！对比听两声中央 Do 并盯住音高曲线：哪一声是干脆利落的零滑音起音？',
    hasCheckpoint: true,
    checkpointTitle: '零滑音 vs 滑音轨盲听',
  },
  {
    id: 1,
    shortLabel: '默唱三步法',
    actTitle: '第二幕 · 音乐学院内听觉三步协议',
    backdrop: '/assets/lessons/ep06-exam-hall.webp',
    narration:
      '嘴比大脑快就会滑音！跟着下面三步内听觉倒计时完整演练一次：第一步听标准音，第二步闭嘴心里默唱 2 秒，第三步直接命中靶心！',
    hasCheckpoint: true,
    checkpointTitle: '完成三步内听觉默唱演练',
  },
  {
    id: 2,
    shortLabel: '120ms雷达',
    actTitle: '第三幕 · 120ms 起音滑音红牌拦截特训',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '系统依次给出 c1、d1、e1、g1 四个目标音。若前 120ms 偏低滑行，雷达立刻亮红牌拦截！请攻克至少 3 个目标音（无滑音率 ≥ 75%）！',
    hasCheckpoint: true,
    checkpointTitle: '4 音零滑音雷达特训 (≥75%)',
  },
  {
    id: 3,
    shortLabel: '红笔诊断谱',
    actTitle: '第四幕 · 宣纸五线谱红铅笔起音诊断',
    backdrop: '/assets/layers/s3-scene-3840.webp',
    narration:
      '在宣纸谱面上复盘刚才 4 个单音的起音诊断：绿色对勾代表零滑音直中，红色圆圈代表起音滑行。点击任意音符复听巩固内心听觉！',
    hasCheckpoint: true,
    checkpointTitle: '宣纸诊断谱复盘确认',
  },
  {
    id: 4,
    shortLabel: '师演预听',
    actTitle: '第五幕 · 林汐老师单音留白预听示范',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '跟着林汐老师的钢琴预听节奏练一遍：每弹响一个单音，键盘安静留白两拍，供你在心里默唱并干净回唱！',
    hasCheckpoint: true,
    checkpointTitle: '跟随林汐老师预听示范',
  },
  {
    id: 5,
    shortLabel: '火漆结业',
    actTitle: '终幕 · 第 05 课零滑音童子功印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '了不起！第一单元全部五节精讲课圆满收官。下一课，我们将正式走进考场，完成第一单元阶段声学体检并签发初始六维天赋雷达报告！',
    hasCheckpoint: false,
  },
];

export const EP06_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '考官致辞',
    actTitle: '第一单元阶段验收 · AI 考官声学体检说明',
    backdrop: '/assets/lessons/ep06-exam-hall.webp',
    narration:
      '欢迎来到音枢第一单元阶段验收考场！今天由 AI 声学考官带你完成四站式全真体检：键盘门牌定位、纯八度与微差盲听、2/4 静音稳拍、零滑音单音模唱。准备好迎接第一关了吗？',
    hasCheckpoint: true,
    checkpointTitle: '考场入场宣誓就绪',
  },
  {
    id: 1,
    shortLabel: '第一关键盘',
    actTitle: '第一关 · 三角钢琴无提示门牌定位（3 音）',
    backdrop: '/assets/lessons/ep02-octave-piano.webp',
    narration:
      '请按照考官依次报出的三个目标音高（中央 c1、高八度 c2、纯五度 g1），在三角钢琴键床上零迟疑敲响对应琴键！',
    hasCheckpoint: true,
    checkpointTitle: '第一关：3 音零迟疑定位',
  },
  {
    id: 2,
    shortLabel: '第二关听觉',
    actTitle: '第二关 · 纯八度与微音差综合盲听（4 题）',
    backdrop: '/assets/layers/s2-scene-3840.webp',
    narration:
      '考场将连续播放四组钢琴与音叉双音，混合考查纯八度、同度与细微音高起伏，每一题都会计入你的初始听觉分辨档案！',
    hasCheckpoint: true,
    checkpointTitle: '第二关：4 题综合声学听辨',
  },
  {
    id: 3,
    shortLabel: '第三关稳拍',
    actTitle: '第三关 · 2/4 拍静音 2 小节内心恒拍验收',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '前 2 小节跟随机械节拍器稳定起拍，后 2 小节节拍器完全静音。稳住呼吸，依靠内置节拍器平稳敲完 4 小节！',
    hasCheckpoint: true,
    checkpointTitle: '第三关：静音稳拍 drift <10%',
  },
  {
    id: 4,
    shortLabel: '第四关模唱',
    actTitle: '第四关 · 零滑音单音模唱最终验收',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '最后一关！听标准音 c1 与 g1，先在心里默唱 2 秒，再用最平稳干脆的一口气守住前 120ms 零滑音防线！',
    hasCheckpoint: true,
    checkpointTitle: '第四关：零滑音单音验收',
  },
  {
    id: 5,
    shortLabel: '天赋白皮书',
    actTitle: '终幕 · 《G1 第一单元初始音乐认知基线档案》正式签发',
    backdrop: '/assets/lessons/ep06-exam-hall.webp',
    narration:
      '第一单元四关声学体检全部完成！你的专属初始音乐认知基线档案与六维能力雷达图已经正式签发，下周起正式推开第二单元《五线谱固定调地图》的大门！',
    hasCheckpoint: false,
  },
];

export function structuredToCourseSpec(spec: StructuredLessonSpec): LessonCourseSpec {
  return {
    key: spec.key,
    lessonNumber: spec.lessonNumber,
    badge: spec.badge,
    title: spec.title,
    shortTitle: spec.shortTitle,
    beats: spec.beats.map((b) => ({
      id: b.id,
      shortLabel: b.shortLabel,
      actTitle: b.actTitle,
      backdrop: b.backdrop,
      narration: b.narration,
      hasCheckpoint: b.hasCheckpoint,
      checkpointTitle: b.checkpointTitle,
    })),
  };
}

export const STRUCTURED_LESSONS: Partial<Record<EpisodeAudioKey, StructuredLessonSpec>> = {
  ...GRADE1_SEM2_LESSONS,
  ...GRADE2_SEM1_LESSONS,
  ...GRADE2_SEM2_LESSONS,
};

const ALL_STRUCTURED_COURSES = Object.fromEntries(
  Object.entries(STRUCTURED_LESSONS).map(([k, spec]) => [k, structuredToCourseSpec(spec!)]),
) as Record<
  keyof typeof GRADE1_SEM2_LESSONS | keyof typeof GRADE2_SEM1_LESSONS | keyof typeof GRADE2_SEM2_LESSONS,
  LessonCourseSpec
>;

export const LESSON_COURSES: Record<EpisodeAudioKey, LessonCourseSpec> = {
  ep01: {
    key: 'ep01',
    lessonNumber: 1,
    badge: 'G1 · 第 01 课',
    title: '看得见的声音：一根琴弦为什么会唱歌？',
    shortTitle: '01 琴弦与JND',
    beats: EP01_BEATS,
  },
  ep02: {
    key: 'ep02',
    lessonNumber: 2,
    badge: 'G1 · 第 02 课',
    title: '翻倍的魔法：纯八度（2:1）与键盘门牌',
    shortTitle: '02 纯八度2:1',
    beats: EP02_BEATS,
  },
  ep03: {
    key: 'ep03',
    lessonNumber: 3,
    badge: 'G1 · 第 03 课',
    title: '音乐的心跳：2/4 拍强弱律动与四分休止',
    shortTitle: '03 2/4稳拍',
    beats: EP03_BEATS,
  },
  ep04: {
    key: 'ep04',
    lessonNumber: 4,
    badge: 'G1 · 第 04 课',
    title: '音符的分身术：全/二分音符与 4/4 拍',
    shortTitle: '04 4/4音值',
    beats: EP04_BEATS,
  },
  ep05: {
    key: 'ep05',
    lessonNumber: 5,
    badge: 'G1 · 第 05 课',
    title: '拒绝“找音滑上去”：零滑音单音模唱特训',
    shortTitle: '05 零滑音',
    beats: EP05_BEATS,
  },
  ep06: {
    key: 'ep06',
    lessonNumber: 6,
    badge: 'G1 · 第 06 课 · 阶段验收 I',
    title: '【阶段验收 I】制琴工坊声学体检与初始天赋报告',
    shortTitle: '06 阶段体检',
    beats: EP06_BEATS,
  },
  ...UNIT2_LESSON_COURSES,
  ...ALL_STRUCTURED_COURSES,
};

export function getLessonCourse(key: EpisodeAudioKey): LessonCourseSpec {
  return LESSON_COURSES[key] ?? LESSON_COURSES.ep01;
}

// ============================================================================
// EMBEDDED DIGITAL TEACHER DEMONSTRATION PROGRAMS (Piano 10-Finger Exact IR)
// ============================================================================

export const EP01_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep01-b4-middle-c',
    label: '示范：中央 c1 与五指位',
    bpm: 74,
    totalBeats: 8,
    defaultTip: '看林汐老师右手 1 指稳稳落在「两颗黑键左边的白键」中央 c1，再顺势走出 c1-d1-e1-f1-g1 五指位！',
    events: [
      { id: 'e1-0', startBeat: 0, durationBeats: 1.8, midi: 60, hand: 'R', finger: 1, tip: '★ 看这里：两颗黑键左边第一扇白门，就是中央 c1（右手 1 指落键）！' },
      { id: 'e1-1', startBeat: 2, durationBeats: 0.9, midi: 62, hand: 'R', finger: 2, tip: '向右一格：2 指落 d1 (Re)，手掌保持自然圆拱' },
      { id: 'e1-2', startBeat: 3, durationBeats: 0.9, midi: 64, hand: 'R', finger: 3, tip: '3 指落 e1 (Mi)，第一指关节站稳不折指' },
      { id: 'e1-3', startBeat: 4, durationBeats: 0.9, midi: 65, hand: 'R', finger: 4, tip: '4 指落 f1 (Fa)，无名指主动轻抬清晰触键' },
      { id: 'e1-4', startBeat: 5, durationBeats: 0.9, midi: 67, hand: 'R', finger: 5, tip: '5 指落 g1 (Sol)，构成 3:2 纯五度明亮框线' },
      { id: 'e1-5', startBeat: 6, durationBeats: 2.0, midi: 60, hand: 'R', finger: 1, tip: '回到原点：1 指再敲一次中央 c1！现在轮到你在谱面和键盘上点亮 c1！' },
    ],
  },
];

export const EP02_BEAT2_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep02-b2-all-c-keys',
    label: '示范一：四个 C 键纯八度门牌',
    bpm: 72,
    totalBeats: 10,
    defaultTip: '观察每一组「两颗黑键」左侧紧贴的白键：C3 → c1 → c2 → c3，频率逐级翻倍（2:1），名字全都叫 C！',
    events: [
      { id: 'e2-c0', startBeat: 0, durationBeats: 1.8, midi: 48, hand: 'L', finger: 5, tip: '低音 C3（130.8 Hz）：左手 5 指点亮第一组「两黑键左门」！' },
      { id: 'e2-c1', startBeat: 2, durationBeats: 1.8, midi: 60, hand: 'R', finger: 1, tip: '中央 c1（261.6 Hz · 翻倍 2:1）：右手 1 指落第二组两黑键左门！' },
      { id: 'e2-c2', startBeat: 4, durationBeats: 1.8, midi: 72, hand: 'R', finger: 5, tip: '高八度 c2（523.3 Hz · 再翻倍 2:1）：右手 5 指够到第三组两黑键左门！' },
      { id: 'e2-c3', startBeat: 6, durationBeats: 1.8, midi: 84, hand: 'R', finger: 5, tip: '最高 c3（1046.5 Hz）：右手平移直达高音区第四个 C 键！' },
      { id: 'e2-ch0', startBeat: 8, durationBeats: 2.0, midi: 48, hand: 'L', finger: 5, velocity: 0.65, tip: '★ 三重纯八度齐奏（C3 + c1 + c2）：听它们像亲兄弟一样完美融合！现在请你点亮全部 4 个 C 键！' },
      { id: 'e2-ch1', startBeat: 8, durationBeats: 2.0, midi: 60, hand: 'R', finger: 1, velocity: 0.72 },
      { id: 'e2-ch2', startBeat: 8, durationBeats: 2.0, midi: 72, hand: 'R', finger: 5, velocity: 0.72 },
    ],
  },
  {
    id: 'ep02-b2-octave-scale',
    label: '示范二：c1→c2 八度穿指阶梯',
    bpm: 78,
    totalBeats: 9,
    defaultTip: '看林汐老师如何用 1-2-3-1-2-3-4-5 穿指手型，从中央 c1 一口气走到翻倍高八度 c2！',
    events: [
      { id: 'e2-s0', startBeat: 0, durationBeats: 0.95, midi: 60, hand: 'R', finger: 1, tip: '1 指从中央 c1 出发（261.6 Hz）' },
      { id: 'e2-s1', startBeat: 1, durationBeats: 0.95, midi: 62, hand: 'R', finger: 2, tip: '2 指顺行 d1' },
      { id: 'e2-s2', startBeat: 2, durationBeats: 0.95, midi: 64, hand: 'R', finger: 3, tip: '3 指落 e1，1 指准备向掌下穿行' },
      { id: 'e2-s3', startBeat: 3, durationBeats: 0.95, midi: 65, hand: 'R', finger: 1, crossing: 'thumb-under', tip: '★ 穿指 3→1：大拇指从 3 指下方平稳穿入 f1！' },
      { id: 'e2-s4', startBeat: 4, durationBeats: 0.95, midi: 67, hand: 'R', finger: 2, tip: '2 指落 g1' },
      { id: 'e2-s5', startBeat: 5, durationBeats: 0.95, midi: 69, hand: 'R', finger: 3, tip: '3 指落 a1' },
      { id: 'e2-s6', startBeat: 6, durationBeats: 0.95, midi: 71, hand: 'R', finger: 4, tip: '4 指落 b1（紧邻纯八度门口的导音！）' },
      { id: 'e2-s7', startBeat: 7, durationBeats: 2.0, midi: 72, hand: 'R', finger: 5, tip: '5 指抵达高八度 c2（523.3 Hz）！正好走完 7 个音名回到 C！' },
    ],
  },
];

export const EP03_BEAT4_MARCH_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep03-b4-march',
    label: '示范：2/4 拍进行曲（强-弱律动）',
    bpm: 84,
    totalBeats: 8,
    defaultTip: '观察左手在每小节第 1 拍（强）深落低音、右手在第 2 拍（弱）轻巧回应，第 4 拍留出干净的四分休止！',
    events: [
      { id: 'm-l0', startBeat: 0, durationBeats: 0.9, midi: 48, hand: 'L', finger: 5, velocity: 0.85, tip: '第 1 小节强拍（一）：左手 5 指深沉落地 C3！' },
      { id: 'm-r0', startBeat: 0, durationBeats: 0.9, midi: 60, hand: 'R', finger: 1, velocity: 0.82 },
      { id: 'm-r1', startBeat: 1, durationBeats: 0.85, midi: 64, hand: 'R', finger: 3, velocity: 0.58, tip: '第 1 小节弱拍（二）：右手 3 指轻盈上扬 e1' },
      { id: 'm-l2', startBeat: 2, durationBeats: 0.9, midi: 55, hand: 'L', finger: 1, velocity: 0.85, tip: '第 2 小节强拍（一）：属音 G3 + 右手 5 指 g1 齐落，紧接着第 4 拍休止收手！' },
      { id: 'm-r2', startBeat: 2, durationBeats: 0.9, midi: 67, hand: 'R', finger: 5, velocity: 0.84 },
      // Beat 3 is a clean quarter rest!
      { id: 'm-l4', startBeat: 4, durationBeats: 0.9, midi: 53, hand: 'L', finger: 2, velocity: 0.82, tip: '休止一拍后重新起步：第 3 小节强拍 F3 + f1！' },
      { id: 'm-r4', startBeat: 4, durationBeats: 0.9, midi: 65, hand: 'R', finger: 4, velocity: 0.8 },
      { id: 'm-r5', startBeat: 5, durationBeats: 0.85, midi: 64, hand: 'R', finger: 3, velocity: 0.56, tip: '弱拍轻落 e1，准备收拢回主音' },
      { id: 'm-l6', startBeat: 6, durationBeats: 1.0, midi: 48, hand: 'L', finger: 5, velocity: 0.86, tip: '第 4 小节强拍稳收主音 C3 + c1，第 8 拍干脆休止！' },
      { id: 'm-r6', startBeat: 6, durationBeats: 1.0, midi: 60, hand: 'R', finger: 1, velocity: 0.84 },
    ],
  },
];

export const EP04_BEAT4_DURATION_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep04-b4-duration',
    label: '示范：4/4 拍全/二分/四分音符对照',
    bpm: 80,
    totalBeats: 12,
    defaultTip: '左手每小节稳稳按住 1 个 4 拍全音符，右手依次演奏全音符（4拍）→ 二分音符（2+2）→ 四分音符（1+1+1+1）！',
    events: [
      // Bar 1: Both hands Whole Note (4 beats)
      { id: 'd4-l0', startBeat: 0, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.7, tip: '第 1 小节【全音符 4 拍】：手指按住不松，稳稳数完 一、二、三、四！' },
      { id: 'd4-r0', startBeat: 0, durationBeats: 3.9, midi: 60, hand: 'R', finger: 1, velocity: 0.78 },
      // Bar 2: Left Whole, Right 2 Half Notes (2 + 2)
      { id: 'd4-l1', startBeat: 4, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.68 },
      { id: 'd4-r1', startBeat: 4, durationBeats: 1.9, midi: 64, hand: 'R', finger: 3, velocity: 0.76, tip: '第 2 小节【二分音符 2+2】：左手不动，右手把 4 拍一分为二（e1 两拍 → g1 两拍）！' },
      { id: 'd4-r2', startBeat: 6, durationBeats: 1.9, midi: 67, hand: 'R', finger: 5, velocity: 0.76 },
      // Bar 3: Left Whole, Right 4 Quarter Notes (1 + 1 + 1 + 1)
      { id: 'd4-l2', startBeat: 8, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.7 },
      { id: 'd4-r3', startBeat: 8, durationBeats: 0.92, midi: 67, hand: 'R', finger: 5, velocity: 0.78, tip: '第 3 小节【四分音符 1+1+1+1】：一拍一个音匀速下行回中央 c1！' },
      { id: 'd4-r4', startBeat: 9, durationBeats: 0.92, midi: 65, hand: 'R', finger: 4, velocity: 0.74 },
      { id: 'd4-r5', startBeat: 10, durationBeats: 0.92, midi: 64, hand: 'R', finger: 3, velocity: 0.74 },
      { id: 'd4-r6', startBeat: 11, durationBeats: 0.95, midi: 60, hand: 'R', finger: 1, velocity: 0.8 },
    ],
  },
];

export const EP05_BEAT4_PREHEAR_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep05-b4-prehear',
    label: '示范：单音预听留白回唱练法',
    bpm: 72,
    totalBeats: 12,
    defaultTip: '每当林汐老师敲响 1 拍基准音后，钢琴安静留白 2 拍——第 1 拍闭嘴默唱，第 2 拍干脆零滑音唱出！',
    events: [
      { id: 'p5-0', startBeat: 0, durationBeats: 1.0, midi: 60, hand: 'R', finger: 1, tip: '听中央 c1 (Do) → 留白 2 拍：默唱 → 干脆唱出 Do！' },
      { id: 'p5-1', startBeat: 3, durationBeats: 1.0, midi: 62, hand: 'R', finger: 2, tip: '听 d1 (Re) → 留白 2 拍：默唱 → 干脆唱出 Re！' },
      { id: 'p5-2', startBeat: 6, durationBeats: 1.0, midi: 64, hand: 'R', finger: 3, tip: '听 e1 (Mi) → 留白 2 拍：默唱 → 干脆唱出 Mi！' },
      { id: 'p5-3', startBeat: 9, durationBeats: 1.4, midi: 67, hand: 'R', finger: 5, tip: '听纯五度 g1 (Sol) → 留白默唱，直接锁定高音靶心不滑音！' },
    ],
  },
];

// ============================================================================
// LESSON 02 & LESSON 06 QUIZZES & TARGETS
// ============================================================================

export type OctaveQuizKind = 'unison' | 'octave' | 'neighbor';

export interface OctaveQuizTrial {
  id: number;
  label: string;
  midiA: number;
  midiB: number;
  answer: OctaveQuizKind;
  explanation: string;
}

export const EP02_OCTAVE_QUIZ_TRIALS: OctaveQuizTrial[] = [
  {
    id: 1,
    label: '第 1 题',
    midiA: 60,
    midiB: 72,
    answer: 'octave',
    explanation: 'c1 (261.6 Hz) 与 c2 (523.3 Hz) 频率恰好 2:1 翻倍，属于高度融合的「纯八度」！',
  },
  {
    id: 2,
    label: '第 2 题',
    midiA: 64,
    midiB: 64,
    answer: 'unison',
    explanation: '两声都是完全相同的 e1 (329.6 Hz)，频率比 1:1，属于完全重合的「同度」！',
  },
  {
    id: 3,
    label: '第 3 题',
    midiA: 60,
    midiB: 62,
    answer: 'neighbor',
    explanation: 'c1 与 d1 紧紧贴在一起，有明显的“挤在一起摩擦感”，是相邻的大二度邻音，不是八度。',
  },
  {
    id: 4,
    label: '第 4 题',
    midiA: 55,
    midiB: 67,
    answer: 'octave',
    explanation: '低音 g (196 Hz) 与高音 g1 (392 Hz) 正好 2:1 倍频，是一组宽阔明亮的「纯八度」！',
  },
  {
    id: 5,
    label: '第 5 题',
    midiA: 60,
    midiB: 71,
    answer: 'neighbor',
    explanation: '这组是 c1 与 b1（差半音才到八度的大七度），带有尖锐的牵引张力，还差半步才融成纯八度！',
  },
];

export const EP02_TARGET_C_MIDIS = [48, 60, 72, 84] as const;

export const EP06_KEYBOARD_TARGETS: Array<{ midi: number; label: string; hint: string }> = [
  { midi: 60, label: '中央 c1', hint: '钢琴正中「两颗黑键」左侧第一扇白门' },
  { midi: 72, label: '高八度 c2', hint: '中央 c1 往右数一组，频率翻倍的下一个 C 键' },
  { midi: 67, label: '纯五度 g1 (Sol)', hint: '从中央 c1 往右数到第 5 个白键（三颗黑键第一二颗之间）' },
];

export interface Ep06ExamEarQuestion {
  id: number;
  prompt: string;
  hzA: number;
  hzB: number;
  timbre: 'piano' | 'pure_bell';
  midiA?: number;
  midiB?: number;
  options: Array<{ id: string; label: string }>;
  correctId: string;
  explanation: string;
}

export const EP06_EXAM_EAR_QUESTIONS: Ep06ExamEarQuestion[] = [
  {
    id: 1,
    prompt: '第 1 题（纯八度辨别）：这组钢琴双音是什么关系？',
    hzA: 261.63,
    hzB: 523.25,
    timbre: 'piano',
    midiA: 60,
    midiB: 72,
    options: [
      { id: 'octave', label: '纯八度（2:1 融合）' },
      { id: 'unison', label: '同度（1:1 重合）' },
      { id: 'neighbor', label: '相邻摩擦音' },
    ],
    correctId: 'octave',
    explanation: '这是标准的 c1–c2 纯八度（2:1 频率翻倍）。',
  },
  {
    id: 2,
    prompt: '第 2 题（微音差方向）：第二声比第一声更高还是更低？（50 音分微差）',
    hzA: 329.63,
    hzB: 329.63 * Math.pow(2, 50 / 1200),
    timbre: 'pure_bell',
    options: [
      { id: 'higher', label: '第二声更高 ↗' },
      { id: 'lower', label: '第二声更低 ↘' },
    ],
    correctId: 'higher',
    explanation: '第二声上抬了 50 音分（半个半音），属于精细音高分辨区！',
  },
  {
    id: 3,
    prompt: '第 3 题（同度检验）：这两声的高度关系是？',
    hzA: 392.0,
    hzB: 392.0,
    timbre: 'piano',
    midiA: 67,
    midiB: 67,
    options: [
      { id: 'octave', label: '纯八度（2:1）' },
      { id: 'unison', label: '同度（1:1 完全相同）' },
      { id: 'neighbor', label: '大二度邻音' },
    ],
    correctId: 'unison',
    explanation: '两声均为 g1 (392 Hz)，完全重合属于同度！',
  },
  {
    id: 4,
    prompt: '第 4 题（精细音差检验）：第二声比第一声更高还是更低？（35 音分微差）',
    hzA: 293.66,
    hzB: 293.66 * Math.pow(2, -35 / 1200),
    timbre: 'pure_bell',
    options: [
      { id: 'higher', label: '第二声更高 ↗' },
      { id: 'lower', label: '第二声更低 ↘' },
    ],
    correctId: 'lower',
    explanation: '第二声下沉了 35 音分，能听出这题说明初始听觉分辨力已达良好线以上！',
  },
];
