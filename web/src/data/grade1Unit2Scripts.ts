import type { EmbeddedDemoPreset } from '../components/EmbeddedTeacherDemo';
import type { IntervalTrialSpec, SightPhraseNote } from '../engine/unit2Drills';
import type { LessonCourseSpec, StoryBeatSpec } from './grade1LessonScripts';

// ============================================================================
// LESSON 07: Treble G-Clef & c1-d1-e1 Fixed-Do Reflexes
// ============================================================================

export const EP07_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '谱号之谜',
    actTitle: '第一幕 · 高音谱号（G 谱号）的螺旋坐标',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '欢迎来到第二单元：五线谱地图与固定调条件反射！这个优雅旋转的高音谱号脱胎于拉丁字母 G，它的螺旋正中心紧紧锁住了五条线里的哪一条呢？',
    hasCheckpoint: true,
    checkpointTitle: '高音谱号锚点破译',
  },
  {
    id: 1,
    shortLabel: '三音门牌',
    actTitle: '第二幕 · c1–d1–e1 宣纸五线谱与钢琴联动',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '高音谱号的螺旋圆心锁住第二线 g1 (Sol)。今天我们先认牢最底层的三间门牌：下加一线 c1 (Do)、下加一间 d1 (Re)、第一线 e1 (Mi)。点击宣纸音符并点亮钢琴上对应的三扇白键门！',
    hasCheckpoint: true,
    checkpointTitle: 'c1-d1-e1 谱键联动',
  },
  {
    id: 2,
    shortLabel: '三秒闪卡',
    actTitle: '第三幕 · 告别简谱拐杖：3 秒限时闪卡读谱',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '真正摆脱简谱拐杖，靠的是 3 秒以内的视觉条件反射！请完成 8 轮无简谱提示的 c1、d1、e1 极速闪卡读谱，盯住线间高度干脆作答！',
    hasCheckpoint: true,
    checkpointTitle: '8 轮 3 秒限时闪卡',
  },
  {
    id: 3,
    shortLabel: '级进小阶梯',
    actTitle: '第四幕 · 把三个音连成真正的音乐线条',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '把认熟的 c1、d1、e1 串起来，就像在五线谱大楼里一格一格平稳上下楼梯。先跟随宣纸光标完整听辨，再逐音跟唱！',
    hasCheckpoint: true,
    checkpointTitle: '三音级进视读追踪',
  },
  {
    id: 4,
    shortLabel: '师演三指',
    actTitle: '第五幕 · 林汐老师同屏示范：眼睛看谱不低头',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '看林汐老师在三角钢琴上用右手 1、2、3 指自然落位 c1、d1、e1，双眼始终平视五线谱，这就是专业视奏的黄金习惯！',
    hasCheckpoint: false,
  },
  {
    id: 5,
    shortLabel: '门牌印章',
    actTitle: '终幕 · 告别简谱第一枚火漆印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '恭喜通过第七课！你已经拿下高音谱号螺旋密码与 c1–d1–e1 固定调直读反射。下一课我们将把一拍切开成两半，解锁灵动的八分音符！',
    hasCheckpoint: false,
  },
];

// ============================================================================
// LESSON 08: Eighth-Note Subdivision & 2-Bar Rhythm Dictation
// ============================================================================

export const EP08_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '切开一拍',
    actTitle: '第一幕 · 谁把一拍精准切成了两半？',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '竖起耳朵听下面两段 2/4 拍敲击：哪一段把一拍精准切成了均匀的「哒哒」两半拍（八分音符均分型）呢？',
    hasCheckpoint: true,
    checkpointTitle: '四分 vs 双八分盲听',
  },
  {
    id: 1,
    shortLabel: '均匀拍击',
    actTitle: '第二幕 · 符尾、符杠与 50%:50% 均分拍击检验',
    backdrop: '/assets/lessons/ep03-metronome-desk.webp',
    narration:
      '两个半拍八分音符结伴出现时会连起一道黑色符杠（♫）。盯着节拍器跟着「Ta · Ti-Ti · Ti-Ti · Ta」稳定敲击，检验你的前后半拍是不是严丝合缝 50% : 50%！',
    hasCheckpoint: true,
    checkpointTitle: '双八分均分度实测',
  },
  {
    id: 2,
    shortLabel: '节奏听记',
    actTitle: '第三幕 · 2/4 拍 2 小节盲听节奏听写台',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '音乐学院硬核基本功：把听到的节奏写回谱面！请完成 3 组 2/4 拍 2 小节盲听听写，用雕版音符砖块在宣纸上精准还原每一拍！',
    hasCheckpoint: true,
    checkpointTitle: '3 组 2 小节节奏听写',
  },
  {
    id: 3,
    shortLabel: '音值组合',
    actTitle: '第四幕 · 作曲家秘诀：按拍分组的音值组合法',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '在 2/4 与 4/4 拍里，每满 1 拍把属于该拍的两个八分音符连杠成组，让演奏家一眼看清拍点——对比下面正确与凌乱的记谱，找出专业标准！',
    hasCheckpoint: true,
    checkpointTitle: '标准音值组合法辨别',
  },
  {
    id: 4,
    shortLabel: '师演八分',
    actTitle: '第五幕 · 林汐老师同屏示范：颗粒分明的双八分跑动',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '看林汐老师左手四分音符稳稳托底，右手双八分音符清脆均匀跑动，绝不拖成一长一短的瘸腿节奏！',
    hasCheckpoint: false,
  },
  {
    id: 5,
    shortLabel: '听记结业',
    actTitle: '终幕 · 节奏听记入门火漆通关',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '恭喜通过第八课！你已掌握八分音符均分型、符杠规则与 2 小节节奏听记。下一课我们将集齐 f1、g1，迎来人生首条无伴奏五线谱视唱！',
    hasCheckpoint: false,
  },
];

// ============================================================================
// LESSON 09: f1 & g1 Core Five-Note Closure + First Unaccompanied Sight-Singing
// ============================================================================

export const EP09_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '集齐五音',
    actTitle: '第一幕 · 迎进楼上新邻居：第一间 f1 与第二线 g1',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '今天迎进第一间 f1 (Fa) 与被高音谱号螺旋圈住的第二线 g1 (Sol)，c1–g1 五音核心区全员集结！点亮宣纸与键盘上这两位新邻居吧！',
    hasCheckpoint: true,
    checkpointTitle: 'f1 与 g1 双锚定',
  },
  {
    id: 1,
    shortLabel: '五音闪卡',
    actTitle: '第二幕 · c1–g1 全五音 10 轮极速闪卡测验',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '全五音 3 秒极速反射开始！牢记下加一线 c1、第一线 e1、第一间 f1、谱号螺旋第二线 g1，冲刺高准确率！',
    hasCheckpoint: true,
    checkpointTitle: '10 轮 c1-g1 极速闪卡',
  },
  {
    id: 2,
    shortLabel: '无伴奏视唱',
    actTitle: '第三幕 · 人生第一条 4 小节级进无伴奏视唱',
    backdrop: '/assets/lessons/ep12-midterm-recital.webp',
    narration:
      '专业视唱练耳高光时刻！考场只给一声标准 c1 (261.6 Hz) 与 2 拍木鱼预备拍，请你全程无伴奏唱完 4 小节级进旋律，接受红铅笔逐音精度批改！',
    hasCheckpoint: true,
    checkpointTitle: '4 小节无伴奏视唱过关',
  },
  {
    id: 3,
    shortLabel: '红笔复盘',
    actTitle: '第四幕 · 宣纸红铅笔逐音诊断与耳朵校准',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '逐音回看刚才的视唱诊断记录，点击任意音符立即复听标准 Yamaha C5 音高，把内心听觉刻度擦得雪亮！',
    hasCheckpoint: false,
  },
  {
    id: 4,
    shortLabel: '师演五指',
    actTitle: '第五幕 · 林汐老师五指原位示范整条 4 小节旋律',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '看林汐老师右手 1–2–3–4–5 五指严丝合缝对应 c1–d1–e1–f1–g1 五个白键，一指一门、稳健连贯！',
    hasCheckpoint: false,
  },
  {
    id: 5,
    shortLabel: '首唱里程碑',
    actTitle: '终幕 · 人生首条无伴奏视唱纪念印章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '了不起的里程碑！你已独立完成人生第一条无伴奏四小节视唱。下一课我们将回到物理琴弦，揭开 3:2 纯五度黄金共鸣！',
    hasCheckpoint: false,
  },
];

// ============================================================================
// LESSON 10: 3:2 Golden Ratio Pure Fifth vs Major Second
// ============================================================================

export const EP10_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '号角之声',
    actTitle: '第一幕 · 宽广空灵 vs 紧贴摩擦的声学对比',
    backdrop: '/assets/lessons/ep01-string-macro.webp',
    narration:
      '如果把琴弦按在 2/3（66.7%）的位置会发生什么？先盲听下面两组双音：哪一组如号角与钟声般宽广空灵、稳如泰山呢？',
    hasCheckpoint: true,
    checkpointTitle: '纯五度质感盲听投票',
  },
  {
    id: 1,
    shortLabel: '2/3弦长',
    actTitle: '第二幕 · 2/3 弦长（3:2 倍频）波形重合物理实验',
    backdrop: '/assets/lessons/ep01-string-macro.webp',
    narration:
      '当弦长缩至 66.7%（2/3）时，频率精准跃升至 3:2（261.6 Hz → 392.0 Hz，c1 → g1）！拖动下方琴码停在 2/3 节点，观察两列声波每 3:2 周期完美重合的金色共振！',
    hasCheckpoint: true,
    checkpointTitle: '66.7% 弦长 3:2 共振实验',
  },
  {
    id: 2,
    shortLabel: '五度盲听',
    actTitle: '第三幕 · 钢琴 & 小提琴纯五度 vs 大二度盲听闯关',
    backdrop: '/assets/layers/s2-scene-3840.webp',
    narration:
      '6 轮双乐器盲听室开启！在三角钢琴与独奏小提琴真声之间切换，靠泛音融合感一眼分辨纯五度（3:2）与大二度（9:8）！',
    hasCheckpoint: true,
    checkpointTitle: '6 轮 P5 vs M2 盲听',
  },
  {
    id: 3,
    shortLabel: '构唱纯五',
    actTitle: '第四幕 · 附小面试必考：无伴奏纯五度（c1 → g1）构唱打靶',
    backdrop: '/assets/lessons/ep01-tuning-fork.webp',
    narration:
      '钢琴只给低音 c1，请你先在心里搭好黄金桥梁，不靠伴奏直接开口构唱高五度的 g1 (392.0 Hz)，把黄铜校音指针稳稳锁在绿区！',
    hasCheckpoint: true,
    checkpointTitle: 'c1→g1 纯五度构唱锁定',
  },
  {
    id: 4,
    shortLabel: '师演五度',
    actTitle: '第五幕 · 林汐老师示范：纯五度骨架与小提琴四弦定弦秘密',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '小提琴四根空弦 G–D–A–E 正是按 3:2 纯五度定弦的！看林汐老师在钢琴上用 1–5 指宽广撑开 c1–g1，感受跨越千年的黄金比例。',
    hasCheckpoint: false,
  },
  {
    id: 5,
    shortLabel: '黄金印章',
    actTitle: '终幕 · 3:2 纯五度黄金共鸣结业章',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '恭喜攻克第十课！下一课我们将在纯五度正中点亮一颗温暖阳光的宝石——5:4 大三度，解锁主三和弦与五指独立弹唱！',
    hasCheckpoint: false,
  },
];

// ============================================================================
// LESSON 11: Sunny Major Third (5:4) & Five-Finger Play-and-Sing
// ============================================================================

export const EP11_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '阳光色彩',
    actTitle: '第一幕 · 听出清晨阳光般的 5:4 大三度',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '在空旷的纯五度 c1–g1 正中放进一颗 e1，温暖明亮的阳光立刻洒满琴房！盲听三组双音，揪出唯一甜美饱满的大三度！',
    hasCheckpoint: true,
    checkpointTitle: '大三度色彩初辨',
  },
  {
    id: 1,
    shortLabel: '三音程盲听',
    actTitle: '第二幕 · 大二度 / 大三度 / 纯五度三类音程混淆盲听',
    backdrop: '/assets/layers/s2-scene-3840.webp',
    narration:
      '三足鼎立综合耳力测试！连续辨别 6 组随机混合的大二度（9:8 摩擦）、大三度（5:4 明亮）与纯五度（3:2 空灵）！',
    hasCheckpoint: true,
    checkpointTitle: '6 轮 M2/M3/P5 盲听',
  },
  {
    id: 2,
    shortLabel: '主三和弦',
    actTitle: '第三幕 · 宣纸叠罗汉：c1–e1–g1 主三和弦骨架',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '把大三度（c1–e1）与纯五度（c1–g1）叠在一起，三颗隔线而立的音符组成了古典音乐的定海神针——C 大三和弦！点击谱面点亮三颗骨架音。',
    hasCheckpoint: true,
    checkpointTitle: '点亮 C 大三和弦三音',
  },
  {
    id: 3,
    shortLabel: '五指弹唱',
    actTitle: '第四幕 · 三角钢琴五指独立弹唱同步检验台',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '请按谱面与高亮指示，依次在三角钢琴键盘上用五指精准弹出「c1 → e1 → g1 → f1 → e1 → d1 → c1」主和弦分解与级进收束句，边弹边唱出固定唱名！',
    hasCheckpoint: true,
    checkpointTitle: '7 音五指独立弹唱过关',
  },
  {
    id: 4,
    shortLabel: '师演弹唱',
    actTitle: '第五幕 · 林汐老师双手主三和弦弹唱精讲示范',
    backdrop: '/assets/layers/s1-scene-3840.webp',
    narration:
      '看林汐老师左手稳稳托住低音 C，右手五指清脆独立站稳，把大三度与纯五度的阳光骨架奏得粒粒分明！',
    hasCheckpoint: false,
  },
  {
    id: 5,
    shortLabel: '和弦结业',
    actTitle: '终幕 · 第二单元核心新知全面收官',
    backdrop: '/assets/lessons/ep01-seal-desk.webp',
    narration:
      '太精彩了！第二单元全部核心模块均已打通。下一课我们将步入独奏厅，完成一年级上学期半期考核并绘制双期进步曲线！',
    hasCheckpoint: false,
  },
];

// ============================================================================
// LESSON 12: Semester 1 Midterm Recital Hall Exam & Progress Curve
// ============================================================================

export const EP12_BEATS: StoryBeatSpec[] = [
  {
    id: 0,
    shortLabel: '独奏厅入场',
    actTitle: '第一幕 · 独奏厅上学期结业半期考核入场',
    backdrop: '/assets/lessons/ep12-midterm-recital.webp',
    narration:
      '欢迎走进音枢独奏厅！今天通过三站式上学期结业考核（固定调闪卡与三类音程 → 八分音符节奏听记 → 4 小节无伴奏新谱视唱），签发你的双期进步曲线档案！',
    hasCheckpoint: false,
  },
  {
    id: 1,
    shortLabel: '第一站·读谱音程',
    actTitle: '第二幕 · 第一站：c1–g1 极速闪卡 + M2/M3/P5 音程盲听',
    backdrop: '/assets/lessons/ep12-midterm-recital.webp',
    narration:
      '请依次完成 5 轮 c1–g1 三秒无简谱闪卡与 4 组三类音程混合盲听，准确率与反应速度将同步计入结业雷达！',
    hasCheckpoint: true,
    checkpointTitle: '第一站：读谱与音程考核',
  },
  {
    id: 2,
    shortLabel: '第二站·节奏听记',
    actTitle: '第三幕 · 第二站：2/4 拍八分音符 2 小节节奏听记',
    backdrop: '/assets/lessons/ep07-clef-manuscript.webp',
    narration:
      '盲听考官原创 2 小节 2/4 拍综合节奏，在宣纸槽位中精准还原每一拍的四分、双八分与休止符！',
    hasCheckpoint: true,
    checkpointTitle: '第二站：节奏听记考核',
  },
  {
    id: 3,
    shortLabel: '第三站·无伴奏视唱',
    actTitle: '第四幕 · 第三站：4 小节无伴奏新谱视唱终审',
    backdrop: '/assets/lessons/ep12-midterm-recital.webp',
    narration:
      '只给一声标准 c1 基准音与 2 拍木鱼，独立唱完这条全新的 4 小节 2/4 拍旋律，接受宣纸红铅笔终审！',
    hasCheckpoint: true,
    checkpointTitle: '第三站：无伴奏视唱终审',
  },
  {
    id: 4,
    shortLabel: '结业独奏',
    actTitle: '第五幕 · 林汐老师独奏厅结业致敬小品',
    backdrop: '/assets/lessons/ep12-midterm-recital.webp',
    narration:
      '三站考核全部收卷完毕！先聆听林汐老师在独奏厅三角钢琴上为你奏响上学期结业典藏小品，随后开启你的双期进步雷达档案！',
    hasCheckpoint: false,
  },
  {
    id: 5,
    shortLabel: '进步曲线档案',
    actTitle: '终幕 · 《一年级上学期结业鉴定与双期进步曲线档案》',
    backdrop: '/assets/lessons/ep12-midterm-recital.webp',
    narration:
      '恭喜圆满结业！对比第一单元初始基线与今天实测数据的双层六维雷达档案已正式盖印签发，下学期我们将在第三单元走进中国 C 宫五声世界！',
    hasCheckpoint: false,
  },
];

// ============================================================================
// UNIT 2 DRILL DATA & EMBEDDED LINXI TEACHER DEMOS
// ============================================================================

export const EP07_FLASHCARD_SEQ = [60, 64, 62, 60, 62, 64, 60, 64]; // 8 rounds c1/d1/e1
export const EP09_FLASHCARD_SEQ = [60, 67, 64, 65, 62, 67, 60, 65, 64, 67]; // 10 rounds c1-g1
export const EP12_MIDTERM_FLASHCARD_SEQ = [67, 60, 65, 62, 64]; // 5 rounds c1-g1 exam

export const EP09_FIRST_SIGHT_PHRASE: SightPhraseNote[] = [
  { midi: 60, beats: 1, measure: 1 },
  { midi: 62, beats: 1, measure: 1 },
  { midi: 64, beats: 1, measure: 2 },
  { midi: 65, beats: 1, measure: 2 },
  { midi: 67, beats: 1, measure: 3 },
  { midi: 65, beats: 1, measure: 3 },
  { midi: 64, beats: 1, measure: 4 },
  { midi: 60, beats: 1, measure: 4 },
];

export const EP12_MIDTERM_SIGHT_PHRASE: SightPhraseNote[] = [
  { midi: 60, beats: 1, measure: 1 },
  { midi: 64, beats: 1, measure: 1 },
  { midi: 67, beats: 1, measure: 2 },
  { midi: 65, beats: 1, measure: 2 },
  { midi: 64, beats: 1, measure: 3 },
  { midi: 62, beats: 1, measure: 3 },
  { midi: 64, beats: 1, measure: 4 },
  { midi: 60, beats: 1, measure: 4 },
];

export const EP10_INTERVAL_TRIALS: IntervalTrialSpec[] = [
  { id: 1, rootMidi: 60, topMidi: 67, kind: 'P5', timbre: 'piano', acousticRatioLabel: '3:2 纯五度 (c1–g1)' },
  { id: 2, rootMidi: 60, topMidi: 62, kind: 'M2', timbre: 'piano', acousticRatioLabel: '9:8 大二度 (c1–d1)' },
  { id: 3, rootMidi: 62, topMidi: 69, kind: 'P5', timbre: 'violin', acousticRatioLabel: '3:2 小提琴空弦纯五度 (D4–A4)' },
  { id: 4, rootMidi: 64, topMidi: 66, kind: 'M2', timbre: 'piano', acousticRatioLabel: '9:8 大二度 (e1–f#1)' },
  { id: 5, rootMidi: 67, topMidi: 74, kind: 'P5', timbre: 'violin', acousticRatioLabel: '3:2 小提琴纯五度 (g1–d2)' },
  { id: 6, rootMidi: 65, topMidi: 67, kind: 'M2', timbre: 'piano', acousticRatioLabel: '9:8 大二度 (f1–g1)' },
];

export const EP11_INTERVAL_TRIALS: IntervalTrialSpec[] = [
  { id: 1, rootMidi: 60, topMidi: 64, kind: 'M3', timbre: 'piano', acousticRatioLabel: '5:4 大三度 (c1–e1)' },
  { id: 2, rootMidi: 60, topMidi: 67, kind: 'P5', timbre: 'piano', acousticRatioLabel: '3:2 纯五度 (c1–g1)' },
  { id: 3, rootMidi: 60, topMidi: 62, kind: 'M2', timbre: 'piano', acousticRatioLabel: '9:8 大二度 (c1–d1)' },
  { id: 4, rootMidi: 65, topMidi: 69, kind: 'M3', timbre: 'violin', acousticRatioLabel: '5:4 大三度 (f1–a1)' },
  { id: 5, rootMidi: 62, topMidi: 69, kind: 'P5', timbre: 'violin', acousticRatioLabel: '3:2 纯五度 (d1–a1)' },
  { id: 6, rootMidi: 67, topMidi: 71, kind: 'M3', timbre: 'piano', acousticRatioLabel: '5:4 大三度 (g1–b1)' },
];

export const EP12_MIDTERM_INTERVAL_TRIALS: IntervalTrialSpec[] = [
  { id: 1, rootMidi: 60, topMidi: 64, kind: 'M3', timbre: 'piano', acousticRatioLabel: '5:4 大三度' },
  { id: 2, rootMidi: 60, topMidi: 67, kind: 'P5', timbre: 'violin', acousticRatioLabel: '3:2 纯五度' },
  { id: 3, rootMidi: 62, topMidi: 64, kind: 'M2', timbre: 'piano', acousticRatioLabel: '9:8 大二度' },
  { id: 4, rootMidi: 65, topMidi: 72, kind: 'P5', timbre: 'piano', acousticRatioLabel: '3:2 纯五度' },
];

export const EP11_PLAY_SING_TARGET = [
  { midi: 60, finger: 1, label: 'c1 (Do)' },
  { midi: 64, finger: 3, label: 'e1 (Mi)' },
  { midi: 67, finger: 5, label: 'g1 (Sol)' },
  { midi: 65, finger: 4, label: 'f1 (Fa)' },
  { midi: 64, finger: 3, label: 'e1 (Mi)' },
  { midi: 62, finger: 2, label: 'd1 (Re)' },
  { midi: 60, finger: 1, label: 'c1 (Do)' },
] as const;

export const EP07_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep07-cde-walk',
    label: '右手 1-2-3 指三音视奏示范（c1–d1–e1）',
    bpm: 78,
    totalBeats: 8,
    defaultTip: '1 指 c1、2 指 d1、3 指 e1，一根手指守一扇门，眼睛平视五线谱不低头！',
    events: [
      { id: 'e7-l0', startBeat: 0, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.52 },
      { id: 'e7-l1', startBeat: 4, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.56 },
      { id: 'e7-r0', startBeat: 0, durationBeats: 0.94, midi: 60, hand: 'R', finger: 1, tip: '下加一线 c1（Do）· 右手 1 指稳落' },
      { id: 'e7-r1', startBeat: 1, durationBeats: 0.94, midi: 62, hand: 'R', finger: 2, tip: '下加一间 d1（Re）· 右手 2 指站稳' },
      { id: 'e7-r2', startBeat: 2, durationBeats: 0.94, midi: 64, hand: 'R', finger: 3, tip: '第一线 e1（Mi）· 右手 3 指清晰发声' },
      { id: 'e7-r3', startBeat: 3, durationBeats: 0.94, midi: 62, hand: 'R', finger: 2, tip: '顺阶折返 d1（Re）· 2 指不僵硬' },
      { id: 'e7-r4', startBeat: 4, durationBeats: 0.94, midi: 64, hand: 'R', finger: 3, tip: '再上第一线 e1（Mi）' },
      { id: 'e7-r5', startBeat: 5, durationBeats: 0.94, midi: 62, hand: 'R', finger: 2 },
      { id: 'e7-r6', startBeat: 6, durationBeats: 1.9, midi: 60, hand: 'R', finger: 1, tip: '1 指平稳收束中央 c1，二分音符唱满两拍！' },
    ],
  },
];

export const EP08_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep08-eighth-run',
    label: '2/4 拍双八分均分跑动示范（Ta · Ti-Ti）',
    bpm: 80,
    totalBeats: 8,
    defaultTip: '左手稳守四分拍点，听听右手双八分前后两个半拍多么均匀清脆！',
    events: [
      { id: 'e8-l0', startBeat: 0, durationBeats: 0.9, midi: 48, hand: 'L', finger: 5, velocity: 0.58 },
      { id: 'e8-l1', startBeat: 1, durationBeats: 0.9, midi: 55, hand: 'L', finger: 1, velocity: 0.45 },
      { id: 'e8-l2', startBeat: 2, durationBeats: 0.9, midi: 48, hand: 'L', finger: 5, velocity: 0.58 },
      { id: 'e8-l3', startBeat: 3, durationBeats: 0.9, midi: 55, hand: 'L', finger: 1, velocity: 0.45 },
      { id: 'e8-l4', startBeat: 4, durationBeats: 0.9, midi: 53, hand: 'L', finger: 2, velocity: 0.56 },
      { id: 'e8-l5', startBeat: 5, durationBeats: 0.9, midi: 55, hand: 'L', finger: 1, velocity: 0.45 },
      { id: 'e8-l6', startBeat: 6, durationBeats: 1.9, midi: 48, hand: 'L', finger: 5, velocity: 0.62 },
      { id: 'e8-r0', startBeat: 0, durationBeats: 0.9, midi: 60, hand: 'R', finger: 1, tip: '第 1 拍四分音符 Ta（1 拍稳起步）' },
      { id: 'e8-r1', startBeat: 1, durationBeats: 0.45, midi: 62, hand: 'R', finger: 2, tip: '双八分 Ti-Ti：前 0.5 拍 d1 与后 0.5 拍 e1 严密均分！' },
      { id: 'e8-r2', startBeat: 1.5, durationBeats: 0.45, midi: 64, hand: 'R', finger: 3 },
      { id: 'e8-r3', startBeat: 2, durationBeats: 0.45, midi: 64, hand: 'R', finger: 3, tip: '连贯双八分跑动：手指贴键轻快交替' },
      { id: 'e8-r4', startBeat: 2.5, durationBeats: 0.45, midi: 62, hand: 'R', finger: 2 },
      { id: 'e8-r5', startBeat: 3, durationBeats: 0.9, midi: 60, hand: 'R', finger: 1, tip: '稳稳收住四分音符 c1' },
      { id: 'e8-r6', startBeat: 4, durationBeats: 0.45, midi: 65, hand: 'R', finger: 4, tip: '高音双八分回落：4-3-2-3 粒粒清晰' },
      { id: 'e8-r7', startBeat: 4.5, durationBeats: 0.45, midi: 64, hand: 'R', finger: 3 },
      { id: 'e8-r8', startBeat: 5, durationBeats: 0.45, midi: 62, hand: 'R', finger: 2 },
      { id: 'e8-r9', startBeat: 5.5, durationBeats: 0.45, midi: 64, hand: 'R', finger: 3 },
      { id: 'e8-r10', startBeat: 6, durationBeats: 1.9, midi: 60, hand: 'R', finger: 1, tip: '长音平稳落地 c1！' },
    ],
  },
];

export const EP09_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep09-five-note-sight',
    label: '首条 4 小节五音视唱原位示范（1-2-3-4-5）',
    bpm: 74,
    totalBeats: 8,
    defaultTip: '1 指到 5 指正好守住 c1 到 g1 五扇白键门，一指一音绝不串位！',
    events: [
      { id: 'e9-r0', startBeat: 0, durationBeats: 0.94, midi: 60, hand: 'R', finger: 1, tip: '第 1 小节：1 指 c1 (Do) 稳健起音' },
      { id: 'e9-r1', startBeat: 1, durationBeats: 0.94, midi: 62, hand: 'R', finger: 2, tip: '2 指 d1 (Re)' },
      { id: 'e9-r2', startBeat: 2, durationBeats: 0.94, midi: 64, hand: 'R', finger: 3, tip: '第 2 小节：3 指 e1 (Mi) 接力上行' },
      { id: 'e9-r3', startBeat: 3, durationBeats: 0.94, midi: 65, hand: 'R', finger: 4, tip: '4 指第一间 f1 (Fa)，注意 Mi–Fa 半音紧凑感！' },
      { id: 'e9-r4', startBeat: 4, durationBeats: 0.94, midi: 67, hand: 'R', finger: 5, tip: '第 3 小节：5 指立直触第二线 g1 (Sol) 最高点！' },
      { id: 'e9-r5', startBeat: 5, durationBeats: 0.94, midi: 65, hand: 'R', finger: 4, tip: '4 指柔和回落 f1' },
      { id: 'e9-r6', startBeat: 6, durationBeats: 0.94, midi: 64, hand: 'R', finger: 3, tip: '第 4 小节：3 指 e1 准备完满收束' },
      { id: 'e9-r7', startBeat: 7, durationBeats: 0.95, midi: 60, hand: 'R', finger: 1, tip: '1 指稳收主音中央 c1！' },
    ],
  },
];

export const EP10_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep10-fifth-contrast',
    label: '纯五度 (3:2) vs 大二度 (9:8) 钢琴对比示范',
    bpm: 72,
    totalBeats: 8,
    defaultTip: '感受 1–5 指纯五度（c1–g1）像桥墩一样坚固开阔，对比 1–2 指紧贴大二度！',
    events: [
      { id: 'e10-0', startBeat: 0, durationBeats: 0.94, midi: 60, hand: 'R', finger: 1, tip: '先弹主音 c1 (261.6 Hz)' },
      { id: 'e10-1', startBeat: 1, durationBeats: 0.94, midi: 67, hand: 'R', finger: 5, tip: '5 指直跨纯五度 g1 (392.0 Hz · 3:2)！' },
      { id: 'e10-2', startBeat: 2, durationBeats: 1.9, midi: 60, hand: 'R', finger: 1, tip: '★ 和声纯五度齐响：空灵、宽广、毫无杂波摩擦！' },
      { id: 'e10-3', startBeat: 2, durationBeats: 1.9, midi: 67, hand: 'R', finger: 5 },
      { id: 'e10-4', startBeat: 4, durationBeats: 1.9, midi: 60, hand: 'R', finger: 1, tip: '对照大二度（c1–d1）：两音紧贴碰撞产生明显拍频摩擦' },
      { id: 'e10-5', startBeat: 4, durationBeats: 1.9, midi: 62, hand: 'R', finger: 2 },
      { id: 'e10-6', startBeat: 6, durationBeats: 1.95, midi: 60, hand: 'R', finger: 1, tip: '回归纯五度黄金共鸣收束！' },
      { id: 'e10-7', startBeat: 6, durationBeats: 1.95, midi: 67, hand: 'R', finger: 5 },
    ],
  },
];

export const EP11_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep11-triad-play-sing',
    label: 'C 大三和弦五指独立弹唱示范（1-3-5）',
    bpm: 80,
    totalBeats: 8,
    defaultTip: '1-3-5 弹响阳光明媚的 C 大三和弦，随后 4-3-2-1 逐指优雅收回！',
    events: [
      { id: 'e11-l0', startBeat: 0, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.56 },
      { id: 'e11-l1', startBeat: 4, durationBeats: 3.9, midi: 48, hand: 'L', finger: 5, velocity: 0.6 },
      { id: 'e11-r0', startBeat: 0, durationBeats: 0.94, midi: 60, hand: 'R', finger: 1, tip: '1 指根音 c1 (Do)' },
      { id: 'e11-r1', startBeat: 1, durationBeats: 0.94, midi: 64, hand: 'R', finger: 3, tip: '3 指大三度 e1 (Mi) —— 阳光瞬间点亮！' },
      { id: 'e11-r2', startBeat: 2, durationBeats: 0.94, midi: 67, hand: 'R', finger: 5, tip: '5 指纯五度 g1 (Sol) —— 主三和弦骨架成型！' },
      { id: 'e11-r3', startBeat: 3, durationBeats: 0.94, midi: 65, hand: 'R', finger: 4, tip: '4 指高抬轻落 f1，独立不压键' },
      { id: 'e11-r4', startBeat: 4, durationBeats: 0.94, midi: 64, hand: 'R', finger: 3, tip: '3 指回归 e1' },
      { id: 'e11-r5', startBeat: 5, durationBeats: 0.94, midi: 62, hand: 'R', finger: 2, tip: '2 指经过 d1' },
      { id: 'e11-r6', startBeat: 6, durationBeats: 1.9, midi: 60, hand: 'R', finger: 1, tip: 'C 大三和弦柱式完满收官！' },
      { id: 'e11-r7', startBeat: 6, durationBeats: 1.9, midi: 64, hand: 'R', finger: 3 },
      { id: 'e11-r8', startBeat: 6, durationBeats: 1.9, midi: 67, hand: 'R', finger: 5 },
    ],
  },
];

export const EP12_BEAT4_TEACHER_DEMOS: EmbeddedDemoPreset[] = [
  {
    id: 'ep12-recital-piece',
    label: '上学期结业独奏厅典藏小品《晨光五音》',
    bpm: 84,
    totalBeats: 8,
    defaultTip: '这首小品囊括了你上学期 12 节课的全部核心技能，聆听专业基础组合出的音乐之美！',
    events: [
      { id: 'e12-l0', startBeat: 0, durationBeats: 1.9, midi: 48, hand: 'L', finger: 5, velocity: 0.56 },
      { id: 'e12-l1', startBeat: 2, durationBeats: 1.9, midi: 55, hand: 'L', finger: 1, velocity: 0.52 },
      { id: 'e12-l2', startBeat: 4, durationBeats: 1.9, midi: 53, hand: 'L', finger: 2, velocity: 0.54 },
      { id: 'e12-l3', startBeat: 6, durationBeats: 1.95, midi: 48, hand: 'L', finger: 5, velocity: 0.62 },
      { id: 'e12-r0', startBeat: 0, durationBeats: 0.92, midi: 60, hand: 'R', finger: 1, tip: '第 1 小节：主音 c1 → 大三度 e1 阳光展开' },
      { id: 'e12-r1', startBeat: 1, durationBeats: 0.92, midi: 64, hand: 'R', finger: 3 },
      { id: 'e12-r2', startBeat: 2, durationBeats: 0.45, midi: 67, hand: 'R', finger: 5, tip: '第 2 小节：纯五度 g1 双八分轻盈回旋' },
      { id: 'e12-r3', startBeat: 2.5, durationBeats: 0.45, midi: 65, hand: 'R', finger: 4 },
      { id: 'e12-r4', startBeat: 3, durationBeats: 0.92, midi: 64, hand: 'R', finger: 3 },
      { id: 'e12-r5', startBeat: 4, durationBeats: 0.45, midi: 65, hand: 'R', finger: 4, tip: '第 3 小节：五指级进如流水般均衡下行' },
      { id: 'e12-r6', startBeat: 4.5, durationBeats: 0.45, midi: 64, hand: 'R', finger: 3 },
      { id: 'e12-r7', startBeat: 5, durationBeats: 0.92, midi: 62, hand: 'R', finger: 2 },
      { id: 'e12-r8', startBeat: 6, durationBeats: 1.95, midi: 60, hand: 'R', finger: 1, tip: '第 4 小节：C 大三和弦稳健落槌，上学期圆满结业！' },
      { id: 'e12-r9', startBeat: 6, durationBeats: 1.95, midi: 64, hand: 'R', finger: 3 },
      { id: 'e12-r10', startBeat: 6, durationBeats: 1.95, midi: 67, hand: 'R', finger: 5 },
    ],
  },
];

export const UNIT2_LESSON_COURSES: Record<'ep07' | 'ep08' | 'ep09' | 'ep10' | 'ep11' | 'ep12', LessonCourseSpec> = {
  ep07: {
    key: 'ep07',
    lessonNumber: 7,
    badge: '第二单元 · 第 07 课',
    title: '第 07 课 · 五线谱大楼：G 谱号与 c1–d1–e1 门牌',
    shortTitle: '07 · 谱号与三音',
    beats: EP07_BEATS,
  },
  ep08: {
    key: 'ep08',
    lessonNumber: 8,
    badge: '第二单元 · 第 08 课',
    title: '第 08 课 · 切开一拍：八分音符均分型与节奏听记',
    shortTitle: '08 · 八分音听记',
    beats: EP08_BEATS,
  },
  ep09: {
    key: 'ep09',
    lessonNumber: 9,
    badge: '第二单元 · 第 09 课',
    title: '第 09 课 · 集齐五音核心区：f1、g1 与首条无伴奏视唱',
    shortTitle: '09 · 首条无伴奏',
    beats: EP09_BEATS,
  },
  ep10: {
    key: 'ep10',
    lessonNumber: 10,
    badge: '第二单元 · 第 10 课',
    title: '第 10 课 · 3:2 的黄金共鸣：纯五度与大二度对比',
    shortTitle: '10 · 纯五度 3:2',
    beats: EP10_BEATS,
  },
  ep11: {
    key: 'ep11',
    lessonNumber: 11,
    badge: '第二单元 · 第 11 课',
    title: '第 11 课 · 阳光的色彩：大三度听辨与五指独立弹唱',
    shortTitle: '11 · 大三度弹唱',
    beats: EP11_BEATS,
  },
  ep12: {
    key: 'ep12',
    lessonNumber: 12,
    badge: '第二单元 · 上学期结业',
    title: '第 12 课 · 【上学期结业】独奏厅半期考核与进步曲线',
    shortTitle: '12 · 半期结业考',
    beats: EP12_BEATS,
  },
};
