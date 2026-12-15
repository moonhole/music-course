# 09 · 总谱合奏混音引擎与多声部听觉分离工坊规格书（Ensemble & Polyphonic Stem Mixer）

配套研究见 [10 · TFT S19 的分轨怎样对齐](./10-tft-s19-music-mixer.md)。其中的第 28 小节低音对照、跨小节预入和分轨移位实验，分别对应声部独立性、换轨时机与听辨练习。本文的四层总线与切换规则属于音枢的设计方案。

> **定位**：补齐「音枢 · OpusCore AI」九年螺旋课程体系中**「多声部听觉分离」**与**「结构可视化创作」**的核心中枢能力。本规格书借鉴互动音乐混音器（如 OP.GG TFT Set 19 Music Mixer）的**“乐团席位摆卡 + 音乐语法羁绊 + 实时分轨开关 + 节拍对齐无缝切轨 + URL 即时分享”**交互范式，将其彻底重构为服务于**学院派硬核音乐素养、中国民族调式实证、斯波索宾四声部规范及省统考/附中二声部听写**的第六大 AI-Native 引擎。

---

## 1. 战略动因与“反玩具化”红线

### 1.1 现有体系的两大结构性缺口

对照 [`01-vision-and-positioning.md`](./01-vision-and-positioning.md)、[`02-nine-year-spiral-curriculum.md`](./02-nine-year-spiral-curriculum.md) 与当前 Web 工程实现，体系存在两处亟待打通的瓶颈：

1. **声学引擎与多声部教学断层**：
   - 六维音乐认知天赋模型明确将**「多声部听觉分离（Polyphonic Auditory Separation）」**列为核心指标，且 G2–G9 课程大量涉及巴赫双声部反向进行、莫扎特阿尔贝蒂低音、民族七声偏音、四声部和弦连接与二声部复调听写；
   - 然而当前 [`web/src/engine/audioSynth.ts`](../web/src/engine/audioSynth.ts) 采用离散一次性触发模式（`playNote / playMelody / playChord` 播完即止），缺少**持续循环的节拍时钟、分声部独立总线（Mute / Solo / Ducking / 频谱）以及节拍对齐热切换能力**；
   - 原有 [`HarmonyAnatomyLab.tsx`](../web/src/modules/HarmonyAnatomyLab.tsx) 目前被归入家长端，学生端缺少一个可自由实验织体与声部的互动工坊。
2. **练功动力与家长口碑传播出口缺口**：
   - 学生端现有五大工作台（选器 / 闯关课 / 陪练 / 视唱 / 练耳）偏“硬核单点训练室”，缺少一个能把日常 15 分钟练功成果（解锁的乐器、和弦、节奏型、原创 4 小节旋律）瞬间变成**“可听、可拆轨、可看总谱、可微信分享的完整室内乐作品”**的高成就感出口。

### 1.2 范式转化矩阵：借“混音游戏”之壳，装“学院派硬核”之魂

本模块严禁做成脱离乐理与五线谱的“休闲电音拼贴玩具”。每一项交互机制都必须精确映射到硬核音乐学科目标：

| 互动混音器成熟范式（参考 TFT Set 19 Mixer） | 音枢 · OpusCore AI 学院派转化设计 | 直接强化的专业素养与考纲能力 |
| :--- | :--- | :--- |
| **棋盘（My board）摆角色** | **乐团席位（My Ensemble）**：4–6 个席位，放置「乐器 × 织体」卡片（钢琴、小提琴、古典吉他、古筝、长笛、声乐、大提琴、打击乐） | 建立声部角色分工、音域配置与室内乐配器直觉 |
| **音乐羁绊（Active traits）** | **实时音乐语法羁绊（Music Grammar Traits）**：自动识别并点亮当前生效的调式、织体与和声语法（如 `清乐偏音`、`反向复调`、`黄金终止式`）；违规时红笔标警 `平行五度` | 告别死背口诀，用“点亮结构羁绊 + 消除红笔违规”驱动乐理内化 |
| **4 层动态分轨 + 独立开关** | **四层教学声部（主旋律 / 和声伴奏 / 低音进行 / 色彩与节奏）**：每层支持 **Mute / Solo + 实时频谱柱**，并与**同步滚动五线谱/大谱表**严格绑定 | 专项训练**多声部听觉分离**，实现“耳—眼—谱面”实时互证 |
| **英雄星级（1★ / 2★ / 3★）** | **织体复杂度星级（印章驱动升级）**：`1★` 强拍骨干/柱式 → `2★` 分解和弦/阿尔贝蒂/附点切分 → `3★` 复调对位/偏音润饰/大师变奏 | 将枯燥练耳与闯关印章转化为创作素材升级的正循环激励 |
| **Act 1/2 + Planning/Combat 切换** | **双维度踩拍热切换**：<br/>① **结构态**：`大师原版 ↔ 变奏展开 ↔ 破坏对比实验版`（循环不停、踩小节线无缝切换）；<br/>② **演练态**：`全乐团合奏 ↔ Minus-One 留白伴奏`（自动静音主旋律，留伴奏给学生唱/弹） | 彻底升级“大师总谱 A/B 破坏解剖”，并让视唱/陪练告别干巴巴的节拍器 |
| **特殊角色加入不同乐队变奏** | **调式染色器（Mode Modulator）**：同一组乐团卡片实时在自然大小调、和声小调、五声宫/徵与七声清乐/雅乐/燕乐间踩拍切换 | 1 秒听懂中外调式及偏音开关（清角 / 变徵 / 变宫 / 闰）的声学边界 |
| **URL 编码分享 + 社区作品墙** | **零后端 URL 作品链接 + 班级/同年级作品广场**：分享含完整乐团编配与自创短句的短链接，点开可试听、拆轨、看五线谱，并一键导入「数字老师陪练」 | 让家长晒出“能拆声部看五线谱的硬核编曲成果”，自然裂变 |

### 1.3 核心技术超越：为什么我们采用「符号化混音为主 + 真实分轨为辅」

游戏混音器依赖数百条预录固定音频（如 678 条 `.ogg / .binka`），只能做预设曲目的排列组合，无法改写单个音符、无法移调、也无法与乐谱诊断联动。
音枢已拥有 **59 路真实多采样音源 + 音乐厅卷积混响 + 完整乐理与四声部规则引擎 + SVG 五线谱雕版组件**，因此采用 **Hybrid 双模引擎**：
- **主力模式（Symbolic Beat-Quantized Mixer，覆盖 G1–G9 全学段）**：全部声部以结构化音乐 IR（音高、时值、和弦级数、声部角色、奏法）驱动本地真声多采样实时循环混音——**任意增删卡片、升星、改一个音、换调式、导入学生原创 4 小节旋律都能实时发声，且五线谱 100% 精准同步高亮**；
- **进阶模式（Pre-rendered Opus Stems，P2 面向 G6–G9 大型管弦/民乐总谱）**：加载真实乐团分轨（弦乐 / 木管 / 铜管 / 打击乐 64kbps Opus `.ogg`），采用节拍对齐 `setValueCurveAtTime` 交叉淡入淡出，供大型交响与民乐总谱拆轨解剖。

---

## 2. 核心业务模型：四声部、卡片星级、语法羁绊与双切换器

### 2.1 四大标准教学声部层（4 Polyphonic Layers）

所有作品模板与自由合奏统一映射至 4 条正交声部总线，对应中国音乐学院与省统考多声部听觉分析框架：

| 声部 ID | 中文名称 | 音乐与教学职责 | 典型织体举例 |
| :--- | :--- | :--- | :--- |
| `melody` | **主旋律层（Melody / Soprano）** | 乐句主题、动机变形、歌唱性线条；开启 `Minus-One` 时默认静音此层供学生视唱或演奏 | 莫扎特主题旋律、巴赫右手线条、《春江花月夜》主线、学生自创 4/8 小节旋律 |
| `harmony` | **和声 / 对位层（Harmony / Counterpoint）** | 内声部填充、三/七和弦功能色彩、复调二声部模仿与呼应 | 柱式和弦、分解和弦、内声部长音铺底、古筝/吉他伴奏织体、巴赫中声部 |
| `bass` | **低音与骨架层（Bass & Foundation）** | 决定和弦原转位（`6` / `64` / `V43` / `V2`）、终止式根音进行与反向复调低音线 | 阿尔贝蒂低音、巴赫左手反向低音、大提琴主属长音、中国五声空五度持续低音（Drone） |
| `extra` | **色彩与节奏层（Color & Rhythm）** | 显化拍号强弱规律（2/4、3/4、4/4、6/8）、附点/切分推进力，或独立叠加民族偏音润饰与装饰音 | 3/4 舞曲强弱弱木鱼/定音鼓、小切分节奏骨、清乐偏音经过润饰、高八度钟琴/长笛华彩 |

### 2.2 乐器 × 织体卡片体系与 1★ / 2★ / 3★ 演进规则

卡片统一定义**音色载体**与**织体演进阶梯**。其中 `1★` 对所有学员默认开放（保障零门槛体验）；`2★ / 3★` 与 [`studentProgressStore.ts`](../web/src/engine/studentProgressStore.ts) 的闯关印章联动解锁（亦提供 15 秒“大师试听预览”以激发学习目标）：

| 卡片 ID | 乐器 / 角色 | 音源来源 | 默认偏好层 | 1★ 骨干层（免费开放） | 2★ 织体层（印章解锁） | 3★ 大师层（高阶解锁） | 关联解锁里程碑 |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `piano_lead` | 音乐厅钢琴 · 主题 | 现有 C5 真声 | `melody` | 清晰单音主题 | 附加平行三/六度和声双音 | 莫扎特八分/十六分穿花变奏 | G1-L24 结业印章 |
| `piano_alberti` | 钢琴 · 古典织体 | 现有 C5 真声 | `harmony` / `bass` | 柱式三和弦骨架 | 维也纳阿尔贝蒂低音（低高中高） | 含 `V43`/`I6`/`K64` 转位平稳低音 | G2-L16 和弦印章 |
| `piano_bach` | 钢琴 · 巴洛克复调 | 现有 C5 真声 | `bass` / `harmony` | 强拍根音稳步下行 | 巴赫双声部反向进行对位 | 三声部模仿与经过音织体 | G2-L20 巴赫印章 |
| `violin_solo` | 独奏小提琴 | 现有小提琴真声 | `melody` | 连弓（Legato）主旋律 | 附点分弓（Détaché）推进 | 跳弓（Spiccato）高八度华彩对位 | G1-L08 弓弦印章 |
| `guitar_nylon` | 古典尼龙吉他 | 现有吉他真声 | `harmony` | 拨弦柱式和声 | `p-i-m-a` 分解琶音织体 | 带低音级进过渡的古典伴奏 | G2-L14 三和弦印章 |
| `guzheng_pent` | 丝竹古筝 · 五声 | 现有古筝引擎 | `melody` / `harmony` | 宫商角徵羽纯五声主线 | 八度托劈 + 刮奏呼应 | 含清角/变宫按音微颤润饰 | G2-L17 五声印章 |
| `flute_silver` | 交响长笛 | 现有长笛引擎 | `melody` / `extra` | 清亮主题独奏 | 乐句尾音长音漂浮与回声 | 高八度鸟鸣/经过音装饰变奏 | G2-L06 八度印章 |
| `vocal_choir` | 学院童声 / 合唱 | 现有共振峰声乐 | `melody` / `harmony` | 无滑音纯净主旋律示范 | 三度/五度温暖人声和声铺底 | 复调支声部轮唱呼应 | 视唱台 RMS ≤ 20¢ |
| `perc_pulse` | 学院节拍组（木鱼/鼓） | 现有木鱼 + P1 鼓组 | `extra` | 2/4、3/4、4/4 强弱拍脉冲 | 附点与小切分重音偏移律动 | 6/8 复合拍与变拍子微时值骨架 | G2-L09 切分印章 |
| `cello_anchor` | 大提琴 · 低音支柱 *(P1)* | P1 增补 Opus 真声 | `bass` | 主属根音长音锚点 | 空五度（Drone）或平稳阶梯低音 | 独立巴洛克通奏低音（Basso Continuo） | G3 调性筑基印章 |

### 2.3 音乐语法羁绊引擎（Rules & Anti-Collision Engine）

借鉴 TFT Mixer 的 `Contribution1/2/3/4` 分配与 `PreferNoRepeat` 错层策略，但全部改为**声学与乐理确定性规则**：

1. **声部自动错层算法（Anti-Collision Voice Allocation）**：
   - 学生最多向席位放入 4–6 张卡片；
   - 系统按卡片的 `rolePriority`（旋律 / 和声 / 低音 / 色彩）与乐器舒适音域打分，按顺序分配 `melody → bass → harmony → extra`；
   - 对 `harmony` 和 `bass` 强制启用 **`PreferNoRepeat`**：优先分配尚未占用高声部的乐器/织体，自动拉开音区（高音 `C4–C6`、中音 `G3–G4`、低音 `C2–G3`），防止多件乐器挤在同一八度产生低频浑浊；
   - 学生可点击任意卡片上的声部徽章，手动覆盖其负责的声部层。
2. **实时激活的 10 类音乐语法羁绊（右侧 `Active Music Grammar` 面板）**：

| 羁绊类别 | 羁绊名称 | 触发条件 | 声学与教学反馈 |
| :---: | :--- | :--- | :--- |
| **调式羁绊** | `纯五声协和（无半音）` | 调式为 `pent_gong / pent_zhi` 且不含偏音卡片 | 高亮显示宫商角徵羽音阶；实时计算并展示高协和度指数（`computeConsonanceIndex ≥ 85`） |
| **调式羁绊** | `清乐偏音密码` | 激活 `hept_qingyue` 或放入 3★ 古筝/清角润饰卡 | 谱面用琥珀色虚线圆圈标出清角（4）与变宫（7）经过张力 |
| **调式羁绊** | `雅乐古韵 / 燕乐色彩` | 调式染色器切至 `hept_yayue`（#4）或 `hept_yanyue`（b7） | 实时重映射旋律与伴奏中的偏音音高，直观对比不同地域民族色彩 |
| **织体羁绊** | `古典阿尔贝蒂永动机` | `piano_alberti ≥ 2★` 且存在主旋律层 | 展示每小节十六分/八分分解形态与 `I–V43–I6` 低音平稳级进轨迹 |
| **复调羁绊** | `巴赫反向进行（Contrary）` | `melody` 与 `bass` 存在 ≥ 50% 反向音高运动（如 `piano_bach ≥ 2★`） | 谱面实时画出高低声部“↗ / ↘”反向箭头，标明声部独立性提升 |
| **和声羁绊** | `黄金终止式（K64–V7–I）` | 当前进行包含标准属准备 → 属七 → 主和弦解决 | 高亮导音上行与七音下行解决箭头，点亮“学院典范”金色印记 |
| **节拍羁绊** | `3/4 宫廷舞步 / 切分推进` | 拍号为 3/4 或启用 `perc_pulse ≥ 2★` 切分骨架 | 强拍与切分失重拍在顶部脉冲网格同步闪烁 |
| **跨界羁绊** | `中西声学对话` | 同时存在中国民族乐器（古筝）与西方弦乐/键盘 | 提示系统自动将西方伴奏规避强导音撞击、转为非三度/空五度融合和声 |
| **⚠️ 红笔告警** | `平行五度 / 平行八度冲突` | 复用 [`analyzeFourPartProgression`](../web/src/engine/musicTheory.ts#L208-L296) 检出同向纯五/纯八度 | **触发红色教授铅笔批注**，在总谱连线标红违规声部，并提供「一键修正并对比试听」 |
| **⚠️ 红笔告警** | `声部超越 / 导音未解决` | 检出低声部高于高声部或 `V7` 七音/导音未解决 | 标红对应小节号并给出苏格拉底式纠偏提示，绝不放任错误进行 |

### 2.4 双维度实时状态切换器

在右侧 **Layers（声部控制台）** 顶部设置两组与 OP.GG `Act 1/2` + `Planning/Combat` 同等直觉的切换器，所有切换均**踩拍对齐、音乐不断**：

1. **结构态切换（Structure State · 按小节边界无缝切换）**：
   - **`原版（Original）`**：忠实还原大师总谱织体或学生原创编配；
   - **`变奏（Variation）`**：自动触发更高密度织体/加花或属调展开（类似 Act 1 → Act 2 能量升级）；
   - **`破坏实验（Contrast / Broken）`**：一键抹除关键语法要素（如删去《春江花月夜》偏音、抹去莫扎特 K.545 临时 `#F` 导音、把巴赫反向低音改成呆板平行八度、触发 `IV → V` 平行五度），让学生在不停播的循环中凭耳朵一秒听出“结构崩塌”。
2. **演练态切换（Practice Mode · 即时平滑过渡）**：
   - **`全乐团合奏（Full Band）`**：四层声部按设定比例正常发声；
   - **`留白我来演（Minus-One）`**：自动将 `melody` 层淡出静音（或保留 `-18dB` 极微弱引导线），保持 `harmony + bass + extra` 循环伴奏，并在顶部亮出「开启麦克风视唱 / 进入数字老师跟奏」入口。

---

## 3. 九年螺旋课程与全站模块融合蓝图

### 3.1 G1–G9 分学段硬核教学映射

| 学段 | 合奏混音台核心任务 | 对应考纲与素养支柱 | 验收量化红线 |
| :--- | :--- | :--- | :--- |
| **G1–G2（小学低段）** | ① 莫扎特《小星星》问答句 + 骨架 vs 穿花变奏对比；<br/>② 巴赫《小步舞曲 BWV Anh.114》双声部拆轨（单听左手/右手、原版 vs 平行破坏）；<br/>③ 把 `MiniComposerBench` / `PentatonicImprovBench` 原创短句送上合奏台配 2–3 轨伴奏 | 五声宫/徵调式、3/4 舞步、大小三和弦 `I–IV–V–I`、初阶双声部听觉 | 能独立在混音台拆出低音声部并指出反向进行小节；完成 1 首原创 4 小节多轨配乐作品 |
| **G3–G4（小学中段 · 附小窗）** | ① 为给定 1–2 升降号旋律配置平稳低音（`I–IV64–I–V6–I` 与阿尔贝蒂分解）；<br/>② 巴赫《二部创意曲 No.1》动机倒影/模仿分轨追踪；<br/>③ 6/8 复合拍与切分打击乐层叠加实验 | 附小复试二声部骨架意识、和声小调 `#VII` 导音、三和弦转位与 V7 解决 | 在 3 轨合奏中盲听辨别大/小/减三和弦与转位低音准确率 ≥ 85% |
| **G5–G6（小学高段 · 分流节点）** | ① 莫扎特 K.545 呈示部 `#F` 转属调实时抹除对比；<br/>② 《春江花月夜》清乐/雅乐/燕乐三套偏音实时踩拍切换；<br/>③ 斯波索宾 `I–ii6–K64–V7–I` 四声部连接实时防平行五八度 | 省统考 90% 覆盖、七和弦原转位、民族七声三大体系、四声部排列规范 | 零违规完成 4 和弦四声部室内乐配器；多声部听觉分离专项 ≥ 85 分写入 G6 分流白皮书 |
| **G7–G9 Track A（附中拔尖轨）** | ① 巴赫四声部众赞歌分声部拆听（弹低音唱高音 / 留白内声部听写）；<br/>② 重属（DD7）与近关系转调多轨沙盒；<br/>③ 交响/民乐总谱真实 Opus 分轨（弦/木/铜/打）配器分析 *(P2)* | 央/上音附中 B→A 级、二声部复调听写、斯波索宾中后段和声 | 关闭高声部仅凭低音+和声轨写出完整功能进行与二声部对位，准确率 ≥ 88% |
| **G7–G9 Track B（学霸双修轨）** | ① 省统考高频考点（民族偏音辨识、和弦功能连接、转调标志）高效“听觉放大镜”复盘；<br/>② 跨学科声学/作品分析研学作品一键生成与导出 | 省统考 108%–120% 冗余、中考季每周 10–15 分钟保鲜 | 仅需极短微练锁死多声部与民族调式混淆率 < 8%，零挤占文化课 |

### 3.2 首批 6 套官方标杆示例盘（Example Ensembles）

对应 OP.GG 页面的 6 个一键切换 `Example boards`，打开即播、零门槛体验学院派混音的魅力：

1. **`mozart_twinkle_alberti` · 莫扎特《小星星》变奏工坊（G1–G2）**
   - 4/4 拍 · 96 BPM · C 自然大调 · 钢琴主题(2★) + 钢琴阿尔贝蒂(2★) + 木鱼强弱拍(1★)
   - 结构切换：`原版（阿尔贝蒂伴奏）` ↔ `变奏（八分穿花变奏）` ↔ `破坏（末尾悬空停在 d1 不回主音）`
2. **`bach_minuet_contrary` · 巴赫《小步舞曲》双声部复调（G2–G4）**
   - 3/4 拍 · 108 BPM · G 自然大调 · 小提琴高声部(2★) + 钢琴巴赫反向低音(2★) + 长笛回声(1★)
   - 结构切换：`原版（高低声部反向进行）` ↔ `变奏（三声部加花）` ↔ `破坏（低音改同向平行八度）`
3. **`chunjiang_qingyue` · 《春江花月夜》偏音密码（G5–G8）**
   - 4/4 拍 · 76 BPM · C 宫清乐七声 · 古筝五声主线(3★) + 钢琴空五度低音(2★) + 长笛偏音润饰(2★)
   - 结构切换：`原版（清角 F + 变宫 B 经过张力）` ↔ `变奏（雅乐变徵 #F 苍凉古韵）` ↔ `破坏（强行摘除全部偏音退化为纯五声）`
4. **`mozart_k545_modulation` · 莫扎特 K.545 属调远征（G5）**
   - 4/4 拍 · 98 BPM · C 大调转 G 属调 · 钢琴主题(2★) + 钢琴阿尔贝蒂(3★) + 小提琴长音托底(1★)
   - 结构切换：`原版（第 4 小节 #F 导音强力牵引转 G 调）` ↔ `变奏（完整终止式扩展）` ↔ `破坏（抹除 #F 改为还原 F 导致转调塌陷）`
5. **`sposobin_cadence_lab` · 斯波索宾四声部避坑台（G5–G7）**
   - 4/4 拍 · 80 BPM · C 自然大调 · 声乐高音(S) + 小提琴中音(A) + 吉他次中音(T) + 钢琴/大提琴低音(B)
   - 结构切换：`原版（I–ii6–K64–V7–I 零违规）` ↔ `变奏（分解织体室内乐化）` ↔ `破坏（I–IV–V平行五度触发红笔警报）`
6. **`pentatonic_meets_chamber` · 国风五声 × 室内乐跨界（全学段）**
   - 4/4 拍 · 92 BPM · G 徵五声 · 古筝主旋律(2★) + 古典吉他琶音(2★) + 小提琴副旋律(2★) + 切分打击乐(2★)
   - 演示中西乐器如何通过空五度与附加音织体实现零违和融合（支持随时切调式染色）。

### 3.3 与全站现有模块的闭环联动

```mermaid
flowchart TB
    subgraph CREATE["素材与创作入口"]
        M1["InstrumentDiscoveryLab<br/>选器盲盒 → 迷你乐团试配"]
        M2["MiniComposerBench / PentatonicImprovBench<br/>原创 4-8 小节旋律一键送入"]
        M3["ScoreAnatomyBench / HarmonyAnatomyLab<br/>大师总谱案例同源数据"]
    end

    MIXER["🎛️ 音枢合奏混音台（Ensemble Mixer Lab）<br/>4 声部总线 · 语法羁绊 · 同步滚动五线谱 · URL 作品分享"]

    subgraph DRILL["硬核训练与评估闭环"]
        D1["SightSingingLab / DigitalTeacherPlayer<br/>Minus-One 伴奏 + YIN 实时开麦视唱/跟奏打分"]
        D2["AdaptiveEarLab<br/>多声部听觉分离题型 + 答错自动 Stem Ducking (-12dB)"]
        D3["studentProgressStore & TalentAndRoiLab<br/>闯关印章解锁 2★/3★ · 写入六维天赋雷达"]
    end

    M1 & M2 & M3 -->|"统一 CustomMelody / Preset IR"| MIXER
    MIXER -->|"留白伴奏流（Mute Melody）"| D1
    MIXER <-->|"多轨渲染与 Ducking API"| D2
    D1 & D2 -->|"练习成绩 / 印章进度"| D3
    D3 -->|"解锁新乐器与高星织体"| MIXER
```

具体打通规则：
1. **接通 `MiniComposerBench` / `PentatonicImprovBench`**：孩子完成 4 小节创作后，点击「送到合奏混音台配乐 →」，以 `CustomMelodyPayload` 注入 `melody` 轨，其余 3 轨按所选调式自动匹配和声与低音织体。
2. **接通 `InstrumentDiscoveryLab`**：在盲听（Stage 1）与试玩（Stage 2）之间或 Stage 2 内增加“把心动的 2–3 件乐器组成迷你乐团听一听”，直觉印证 Stage 3 的「舞台角色」问答。
3. **接通 `SightSingingLab` & `DigitalTeacherPlayer`**：点击合奏台底部「由我来唱/弹主旋律」，携当前伴奏配置跳转视唱台或陪练台；后台循环播放 `harmony + bass + extra`，前台开启 YIN 基频追踪（保持 `±18¢` 音准与起音滑音预警红线）。
4. **接通 `AdaptiveEarLab`（听觉放大镜 Stem Ducking）**：新增 4 类多声部专项题（低音线追踪、和声功能听辨、隐藏偏音抓捕、反向 vs 平行复调辨识）。一旦答错，引擎不直接剧透文字，而是自动调用 `duckExcept(targetLayer, -12)` 将无关声部压低 `12 dB` 重播一遍，让大脑在 3 秒听觉工作记忆窗口内锁定目标声部。

---

## 4. 前端 UI 信息架构与交互规范

### 4.1 角色分流与导航集成（[`audienceMode.ts`](../web/src/engine/audienceMode.ts)）

- **学生端（`StudentTabId`）**：新增 `'mixer'`（「合奏混音台 · 组乐团拆声部」），与 `discover / course / teacher / sight / ear` 并列构成学生端完整六大工作台，面向孩子保持“去学术黑话、所见即所听、卡片化直觉操作”。
- **家长端（`ParentTabId`）**：保留 `'harmony'`（「作品与和声解剖室」），但底层切换至与学生端完全共享的 `stemMixerEngine` + `ensembleRulesEngine`，并支持在家长端查看孩子保存的合奏作品集与“多声部听觉分离”实测分。

### 4.2 页面布局线框（遵循学院派暖黑描金视觉系统）

延续全站 `urtext-sheet`（宣纸雕版）+ `#140f0b` 暖黑胡桃木 + `#d4a853` 烫金 + `#8f2026` 朱红印章美学，桌面端采用 12 栅格双栏 + 吸底播放器布局（直接吸收 OP.GG 一屏可控的紧凑效率）：

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ RoomAtmosphereBanner：音枢合奏混音台 · 摆上乐器卡片，听见多声部总谱如何生长   │
├───────────────────────────────────────────────┬──────────────────────────────┤
│ 【左栏 7 列】                                 │ 【右栏 5 列】                 │
│ 1. My Ensemble 我的乐团席位 (4/6 席)          │ 1. 音乐语法羁绊 (2 active)    │
│    [小提琴 2★ ×] [钢琴织体 2★ ×] [+] [+]      │    ✓ 巴赫反向复调 (Contrary)  │
│    操作栏：[分享链接] [去跟奏] [清空席位]     │    ✓ 3/4 宫廷舞步律动         │
│                                               │    ⚠ (如有平行五度则红笔告警)│
│ 2. 调式染色器：[G 自然大调 ▾] (支持五声/七声) │                              │
│ 3. 标杆示例盘（6 枚快捷芯片）：               │ 2. Layers 分轨控制台          │
│    [莫扎特变奏] [巴赫复调] [春江偏音] ...     │    结构：[原版][变奏][破坏对比]│
│                                               │    模式：[全乐团][留白我来演] │
│ 4. 实时同步总谱窗（可折叠 · 宣纸雕版样式）    │    ♪ 主旋律  小提琴·2★ [==][●]│
│    𝄞 —♩—♪—♪—♩— (随节拍实时滚动高亮当前拍)    │    ♫ 和声层  — 空席 —  [  ][○]│
│    𝄢 —𝅗𝅥———♩——— (静音某层时对应声部置灰)      │    𝄢 低音层  钢琴·2★   [==][●]│
│                                               │    ✦ 色彩层  木鱼·1★   [= ][●]│
│ 5. 乐器与织体卡片池（按声部/乐器/学段筛选）   │                              │
│    [钢琴主题] [钢琴阿尔贝蒂] [巴赫复调] ...   │    [💾 存入我的作品] [🔗 分享] │
├───────────────────────────────────────────────┴──────────────────────────────┤
│ 吸底播放器条：[▶/⏸] 当前混音名 · 3/4 · ♩=108 | 小节进度 1..4 | 音量 | 混响  │
│              [🎤 由我来唱/弹主旋律 (Minus-One)]                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. 核心引擎技术架构与 TypeScript 接口契约

### 5.1 音频总线拓扑架构

```mermaid
flowchart LR
    subgraph SRC["双模声源调度层"]
        S1["SymbolicLoopScheduler<br/>25ms Lookahead + 100ms Horizon<br/>驱动 59 路真声多采样 & 合成音源"]
        S2["AudioStemPlayer (P2 可选)<br/>Opus 64kbps 真实分轨 Buffer<br/>setValueCurveAtTime 交叉淡入淡出"]
    end

    subgraph BUS["四声部独立混音总线（每层独立控制与频谱采样）"]
        L1["melody: LayerGain → Analyser(256)"]
        L2["harmony: LayerGain → Analyser(256)"]
        L3["bass: LayerGain → Analyser(256)"]
        L4["extra: LayerGain → Analyser(256)"]
    end

    subgraph MASTER["复用 audioSynth.ts 现有音乐厅母带总线"]
        DRY["Dry Studio Bus (0.92)"]
        REV["Recital Hall Convolver Reverb (0.22)"]
        COMP["DynamicsCompressor (-14dB, 3:1)"]
        OUT["AudioContext.destination"]
    end

    CLK["BeatClockEmitter<br/>同步驱动五线谱光标 / 琴键高亮 / YIN 视唱拍点"]

    S1 & S2 --> L1 & L2 & L3 & L4
    L1 & L2 & L3 & L4 --> DRY & REV
    DRY & REV --> COMP --> OUT
    S1 -.-> CLK
```

> **对 [`audioSynth.ts`](../web/src/engine/audioSynth.ts) 的最小侵入改造**：
> 在 `ConservatoryAcousticEngine` 中新增一个轻量方法 `playNoteToBus(instrument, midi, durationSec, startAtCtxTime, velocity, destinationNode, options)`，将单音节点连接到调用方传入的声部 `LayerGainNode`（而非硬编码连向全局 `dryBus`），并暴露现有 `dryBus` / `reverbSend` 挂载点。原有所有 48 课、视唱台、陪练台调用路径 **100% 零破坏兼容**。

### 5.2 核心引擎文件与数据结构契约

#### A. `web/src/engine/ensembleRulesEngine.ts`（纯函数规则与 URL 编解码层，100% 可单测）

```ts
import type { FourPartChord, VoiceLeadingIssue } from './musicTheory';

export type MixerLayerId = 'melody' | 'harmony' | 'bass' | 'extra';
export type CardStarLevel = 1 | 2 | 3;
export type MixStructureVariant = 'original' | 'variation' | 'broken';
export type MixPracticePhase = 'full' | 'minus_one';

export type MixerInstrumentId =
  | 'piano'
  | 'violin'
  | 'guitar'
  | 'guzheng'
  | 'flute'
  | 'vocal'
  | 'percussion'
  | 'cello';

export interface EnsembleCardDef {
  id: string;
  name: string;
  shortDesc: string;
  instrument: MixerInstrumentId;
  preferredRoles: MixerLayerId[];        // 声部错层优先级（PreferNoRepeat）
  roleWeights: Record<MixerLayerId, number>;
  unlockRequirement?: {
    star2LessonKey?: string;             // 例如 'g2-ep16'
    star3LessonKey?: string;
    label: string;
  };
  starLabels: Record<CardStarLevel, string>;
}

export interface BoardSlotState {
  cardId: string;
  stars: CardStarLevel;
  lockedLayer?: MixerLayerId;            // 用户手动指定声部时覆盖自动分配
}

export interface CustomMelodyNote {
  midi: number;
  beats: number;
}

export interface EnsembleMixState {
  workId: string;                        // 6 套标杆示例盘 ID 或 'custom'
  modeId: string;                        // 复用 musicTheory.ts MODES[].id
  bpm: number;
  timeSignature: [number, number];
  variant: MixStructureVariant;
  phase: MixPracticePhase;
  slots: BoardSlotState[];
  mutedLayers: MixerLayerId[];
  soloLayer: MixerLayerId | null;
  customMelody?: CustomMelodyNote[];     // 从 MiniComposerBench / PentatonicImprovBench 注入
}

export interface ScheduledMixerEvent {
  layer: MixerLayerId;
  instrument: MixerInstrumentId;
  midi: number;
  startBeat: number;                     // 循环内相对起拍 [0, totalBeats)
  durationBeats: number;
  velocity: number;
  measure: number;                       // 1-based，供五线谱同步高亮
  label?: string;                        // 级数 / 偏音 / 反向进行标注
  highlight?: 'normal' | 'tonic' | 'pianYin' | 'warning';
}

export interface GrammarTraitBadge {
  id: string;
  label: string;
  category: 'mode' | 'texture' | 'harmony' | 'counterpoint' | 'rhythm' | 'warning';
  detail: string;
  severity: 'info' | 'gold' | 'error';
  relatedMeasures?: number[];
}

export interface ResolvedEnsemblePlan {
  signature: string;                     // 确定性哈希，用于判断热切换是否需要更新
  totalBeats: number;
  beatsPerBar: number;
  bpm: number;
  layerAssignments: Record<MixerLayerId, BoardSlotState | null>;
  events: ScheduledMixerEvent[];
  traits: GrammarTraitBadge[];
  voiceLeadingIssues: VoiceLeadingIssue[];
  consonanceAvg: number;                 // 0..100 实时声学协和度均值
  fourPartPreview?: FourPartChord[];     // 含四声部连接时供 GrandStaffHarmony 渲染
}

export function resolveEnsemblePlan(state: EnsembleMixState): ResolvedEnsemblePlan;
export function encodeMixToUrlParams(state: EnsembleMixState): string;
export function decodeMixFromUrlParams(search: string): Partial<EnsembleMixState> | null;
```

#### B. `web/src/engine/stemMixerEngine.ts`（Web Audio 节拍对齐多轨混音引擎）

```ts
export interface LayerMeterSnapshot {
  layer: MixerLayerId;
  rms: number;          // 0..1，由 AnalyserNode 实时计算，驱动 UI 频谱柱
  muted: boolean;
  ducked: boolean;
}

export interface MixerPlaybackSnapshot {
  playing: boolean;
  currentBeat: number;  // [0, totalBeats)
  currentBar: number;   // 1-based
  totalBeats: number;
  bpm: number;
  pendingSwapAtBeat: number | null; // 正在等待踩拍生效的切换提示
  meters: Record<MixerLayerId, LayerMeterSnapshot>;
}

export interface QuantizePolicy {
  cardChangeBeats: number;      // 增删卡片/调星：默认 1 beat（下一拍无缝切换）
  variantChangeBars: number;    // 切换原版/变奏/破坏：默认 1 bar（下一小节线切换）
  modeChangeBars: number;       // 切换调式：默认 1 bar
  gainRampTimeConstSec: number; // Mute/Solo/Ducking 渐变时间常数：0.02s（零爆音）
}
```

### 5.3 节拍对齐热切换（Beat-Quantized Hot Swap）执行规约

借鉴 OP.GG 的节拍量化逻辑，确保学生在播放中频繁点选卡片、升降星、切原版/破坏版时**绝不出现断拍、叠音爆音或相位漂移**：

1. **Lookahead 精确时钟**：
   - 使用 `setInterval(..., 25)` 驱动调度器，每次向前扫描 `[nextBeat, nextBeat + lookaheadSec]`（`lookaheadSec = 0.12s`），把落入该窗口的 `ScheduledMixerEvent` 按 `AudioContext.currentTime` 精确排程；
   - 严禁使用 `setTimeout` 直接触发发声（避免浏览器切后台或主线程抖动导致节奏走飘）；UI 光标更新通过 `requestAnimationFrame` 读取 `(ctx.currentTime - loopStartTime) % loopDurationSec` 渲染。
2. **热切换挂起队列（Pending Plan Swap）**：
   - 当 `updatePlan(nextPlan, changeReason)` 被调用时：
     - 若为 `mute / solo / duck / phase(full↔minus_one)`：不改调度相位，直接通过对应声部 `GainNode.gain.setTargetAtTime(targetGain, now, 0.02)` 20ms 平滑响应；
     - 若为 `card_change / star_change`：计算下一个整数拍边界 `swapBeat = Math.ceil(currentBeat)`，在 `swapBeat` 之后改用 `nextPlan` 生成事件，并向 UI 显示 0.3 秒微亮“踩拍切入中”反馈；
     - 若为 `variant_change / mode_change`：对齐至下一个小节线 `swapBeat = Math.ceil(currentBeat / beatsPerBar) * beatsPerBar`，保持乐句结构完整；
     - 若 `workId` 或 `timeSignature` 变化：在 `120ms` 快速淡出当前总线后，从第 1 小节第 1 拍重新起播。
3. **Stem Ducking（供练耳放大镜使用）**：
   - `duckExcept(focusLayer, duckDb = -12, durationSec?)` 将其余 3 层增益平滑降至 $10^{-12/20} \approx 0.25$，焦点层维持 `1.0`（可微抬至 `1.12`），播完后自动恢复原混音比例。

### 5.4 URL 分享压缩协议（零后端即时分享）

模仿 `?units=Zeri,Sona&act=2` 的极简可读风格，支持复制到微信/飞书后打开直接进入播放就绪态：

```text
https://opuscore.local/?view=lab&mode=student&tab=mixer
  &work=bach_minuet_contrary
  &slots=violin_solo.2,piano_bach.2,flute_silver.1
  &modeId=nat_major
  &variant=original
  &phase=full
  &bpm=108
  &mute=extra
```

- 当包含学生自创 4–8 小节旋律时，追加紧凑编码 `&mel=60:1,64:1,67:1,64:1,69:1,67:1,64:1,60:1`（`midi:beats` 序列，长度上限 32 音符）；
- 解码器对非法 `workId / cardId / midi / bpm` 做严格白名单兜底与区间钳位（`bpm ∈ [52, 160]`、`midi ∈ [36, 96]`），防止畸形 URL 导致音频异常。

### 5.5 采样资产与性能策略

- **P0 阶段（零增量资产）**：100% 复用现有 `web/public/assets/samples/` 的 59 路真声采样与 4 类合成器，零新增网络加载负担。
- **P1 阶段（轻量补齐低音与打击乐）**：扩展 [`scripts/fetch_acoustic_samples.mjs`](../scripts/fetch_acoustic_samples.mjs)，拉取大提琴（12–15 路）与学院打击乐（定音鼓/响板/木鱼/三角铁 6 路），统一转码为 **64kbps Opus `.ogg`**（总增量 `< 400 KB`），继续沿用 `OfflineAudioContext` 静默后台解码。
- **P2 阶段（高年级真实分轨流式播放器）**：对 G6–G9 大型管弦/民乐示范总谱引入默认 `opus64` + 可选 48kHz 高保真档位与 **LRU AudioBuffer 缓存（上限 12 轨）**，保障平板与低内存设备稳定运行。

---

## 6. 质量控制红线与自动化测试验收标准

### 6.1 教育专业度红线（反注水、反娱乐化）

1. **有声必有谱**：混音台任何发声组合都必须可展开对应的实时五线谱/大谱表与和声级数标注，严禁做成“只听不看谱的纯节奏盒子”。
2. **违规必批注**：一旦四声部配置出现平行五八度、声部超越或导音/七音未解决，必须以教授红笔醒目提示并给出声学理由，杜绝审美误导。
3. **护航文化课（Track B 约束）**：G9 中考前 8 周降载期，混音台自动切换为仅推荐“省统考多声部/民族偏音 5 分钟保鲜微实验”，不以收集解锁机制诱导超时刷屏。

### 6.2 自动化单元测试矩阵（接入现有 `cd web && npm run test`）

| 新增/扩展测试文件 | 核心断言覆盖 |
| :--- | :--- |
| `web/src/engine/__tests__/ensembleRulesEngine.test.ts` | ① 6 套官方示例盘全部生成非空合法事件且拍数闭合；<br/>② `PreferNoRepeat` 声部错层正确拉开多乐器声部；<br/>③ `sposobin_cadence_lab` 的 `original` 零告警、`broken` 精准检出 `parallel_fifths`；<br/>④ `chunjiang_qingyue` 切换 `original / variation / broken` 正确变更偏音（F / #F / B）；<br/>⑤ URL 编解码往返一致（含 `customMelody`）及畸形参数安全兜底 |
| `web/src/engine/__tests__/stemMixerEngine.test.ts` | ① 节拍对齐点计算（`cardChangeBeats`、`variantChangeBars`）在 2/4、3/4、4/4、6/8 拍下精确无误；<br/>② Mute / Solo / Ducking / `minus_one` 增益状态机组合逻辑正确；<br/>③ BPM 切换后循环相位保持连续不跳变 |
| `web/src/engine/__tests__/audienceMode.test.ts` | 扩展验证 `?tab=mixer` 正确路由至学生端，且不影响家长门禁与原有 5 个学生 Tab |
| `web/src/engine/__tests__/studentProgressStore.test.ts` | 验证印章解锁 `2★ / 3★` 卡片与保存个人混音作品快照的持久化读写与降级兼容 |

---

## 7. 分期落地路线图（P0 → P1 → P2）

| 阶段 | 核心交付范围 | 涉及新建 / 修改文件 | 里程碑验收标准 |
| :--- | :--- | :--- | :--- |
| **P0 · 纯前端 MVP**<br/>（核心混音台上线） | 1. 扩展 `audioSynth.ts` 支持自定义输出总线；<br/>2. 实现 `ensembleRulesEngine.ts` + `stemMixerEngine.ts`；<br/>3. 上线学生端 `EnsembleMixerLab.tsx`（4 声部席位 + 1★–3★ + 6 套示例盘 + 语法羁绊 + 实时频谱 + 同步滚动五线谱 + 原版/变奏/破坏踩拍切换 + URL 分享）；<br/>4. 打通 `MiniComposerBench` 一键送入混音台 | **新建**：`engine/ensembleRulesEngine.ts`、`engine/stemMixerEngine.ts`、`modules/EnsembleMixerLab.tsx`、对应单测；<br/>**修改**：`engine/audioSynth.ts`、`engine/audienceMode.ts`、`App.tsx`、`components/MiniComposerBench.tsx` | 零外部依赖跑通全部 6 套示例盘与自由配器；切轨无爆音、五线谱同步高亮；`npm run test` 与 `npm run build` 100% 通过 |
| **P1 · 教学全链路闭环**<br/>（反哺视唱/陪练/练耳） | 1. 打通 `Minus-One` 伴奏直连 `SightSingingLab` / `DigitalTeacherPlayer` 开麦跟唱跟奏；<br/>2. 在 `AdaptiveEarLab` 新增多声部听觉分离题型与答错自动 Stem Ducking；<br/>3. 接入 `studentProgressStore` 印章解锁高星与作品收藏；<br/>4. 选器馆新增迷你乐团试配；补齐大提琴/打击乐 Opus 采样 | **修改**：`SightSingingLab.tsx`、`DigitalTeacherPlayer.tsx`、`AdaptiveEarLab.tsx`、`InstrumentDiscoveryLab.tsx`、`studentProgressStore.ts`、`ParentDossierPanel.tsx`、`scripts/fetch_acoustic_samples.mjs` | 孩子能带着自己搭的伴奏开麦视唱并拿到实时音分报告；练耳答错自动高亮目标声部；家长端可见多声部实测雷达分 |
| **P2 · 高年级真实分轨与社区广场**<br/>（配合 Phase 2 后端） | 1. 接入 PostgreSQL 作品库，上线「最新合奏 / 我的作品 / 收藏」广场、点赞、Fork 二创与微信分享卡片；<br/>2. 引入 G6–G9 管弦/民乐真实 Opus64 分轨播放器与 LRU 缓存；<br/>3. 接入苏格拉底 LLM 导师对学生编配做结构化反问指导 | **后端 API + 前端社区页**；扩展 `stemMixerEngine.ts` 支持 `AudioBufferSourceNode` 真实分轨混合通道 | 支持跨设备保存/浏览同年级精选合奏作品，并可一键拆解他人和声编配进行二次学习 |

---

## 8. 卡农母谱架构（V1 乐谱 + 乐器版 → V2 AI 生成版演进契约）

结合 [`10-tft-s19-music-mixer.md`](./10-tft-s19-music-mixer.md) 与 [`docs/research/tft-s19/`](./research/tft-s19/README.md) 的实证研究，音枢合奏混音台确立**帕赫贝尔《卡农》8 和弦进行（`I – V – vi – iii – IV – I – IV – V`）作为默认统一母谱**，并在工程上严格拆分「母谱契约」与「声部生成源」两层：

1. **不变底座 · `CanonMotherScore`（母谱契约）**：
   - 统一锁定 8 小节（32 拍 = 2 轮完整 4 小节卡农循环）拍网与 8 个共同和声会合点；
   - 支持 **C 大调（零升降号，适配 G1–G2 识谱）** 与 **D 大调（2 升号，帕赫贝尔原调）** 一键切换，以及 **Act 1（80 BPM 慢板） / Act 2（104 BPM 跃动）** 双幕速度；
   - 原生支持调研第 6 节提出的 3 项硬核对齐实验：
     - **① 低音分岔 → 共同会合点**：第 4/8 小节可在原典根音、半音/级进经过走句、中国五声空五度间切换，并在下轮第 1 拍共同落回主音 `I`；
     - **② 提前半拍预入（Anticipation）vs 正拍进入**：偶数和弦与第 5 小节主和弦可提前 `0.5` 拍预入并跨小节线延音，配合 `stemMixerEngine.ts` 的 `computeAnticipationSafeSwapBeat` 避免热切换时重触发；
     - **③ 严格卡农移位（+16 拍）vs 错位对照（+2 拍）**：同一套声部材料，`+16 拍`（晚 1 轮）严丝合缝形成帕赫贝尔二声部严格复调，`+2 拍` 则立即复现调研中的强拍错位撞击。
2. **可插拔上层 · `CanonStemProvider`（V1 → V2 无缝升级接口）**：
   - **V1（当前已实现 · `deterministicCanonScoreProvider`）**：确定性学院乐谱 + 真声乐器版（4 条直觉乐器轨 × 1★/2★/3★ 织体），100% 可看五线谱、可验证音准、零外部 API 依赖；
   - **V2（后续 AI 生成升级）**：直接将 `CanonMotherScore`（调性、8 个会合点、预入时间网、BPM）作为硬约束输入 AI 符号/音频生成模型，产出的新变奏或新曲风轨实现同一个 `CanonStemProvider` 接口即可无缝接入现有四声部总线、实时频谱与五线谱同步视窗。
