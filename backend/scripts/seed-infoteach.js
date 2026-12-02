/**
 * 信师通（InfoTeach）· 高中信息技术教资全流程种子数据脚本
 * 覆盖：科一《综合素质（中学）》+ 科二《教育知识与能力（中学）》+ 科三《高中信息技术》+ 面试（无生试讲 + 结构化）
 * 用法：
 *   node scripts/seed-infoteach.js                 （幂等初始化）
 *   node scripts/seed-infoteach.js --reset-content （重置课程与题库为最新全科高中示范数据）
 */
import mysql from 'mysql2/promise'
import { config } from '../src/config.js'
import { hashPassword } from '../src/utils/password.js'
import { buildLessonPlanReport } from '../src/rules/lesson-plan-rule.js'
import { buildSpeakingReport } from '../src/rules/speaking-rule.js'

const RESET_CONTENT = process.argv.includes('--reset-content')

const COURSES_SEED = [
  {
    title: '科一高频：综合素质“三观”、法规与材料分析模板',
    subject: '科一·综合素质',
    category: '必修',
    summary: '紧扣中学《综合素质》必考大题：学生观、教师观、教学观与《教育法》《教师法》高频法条速记。',
    cover: '/uploads/videos/posters/metacognition-dunning-kruger.jpg',
    lessons: [
      { title: '01 职业理念“两爱一终身”与材料分析满分框架', video: '/uploads/videos/metacognition-dunning-kruger.mp4', dur: 420 },
      { title: '02 教育法律法规常考侵权场景与作文立意拆解', video: '/uploads/videos/active-learning-method.mp4', dur: 450 },
    ],
  },
  {
    title: '科二核心：教育基础知识与中学课程教学精讲',
    subject: '科二·教育知识与能力',
    category: '必修',
    summary: '系统梳理中学《教育知识与能力》教育学萌芽人物、学制、教学原则与教学方法，攻克单选与辨析。',
    cover: '/uploads/videos/posters/flipped-high-school-classroom.jpg',
    lessons: [
      { title: '01 教育学创立人物口诀与个体身心发展五大规律', video: '/uploads/videos/flipped-high-school-classroom.mp4', dur: 480 },
      { title: '02 中学八大教学原则与辨析题三步答题法', video: '/uploads/videos/montessori-inquiry-method.mp4', dur: 460 },
    ],
  },
  {
    title: '科二冲刺：中学生学习心理、发展心理与德育高分课',
    subject: '科二·教育知识与能力',
    category: '专项',
    summary: '直击皮亚杰/维果斯基、学习迁移、记忆遗忘规律、德育原则与班级突发管理高频简答与材料分析。',
    cover: '/uploads/videos/posters/elementary-digital-classroom.jpg',
    lessons: [
      { title: '01 学习动机、迁移理论与建构主义真题拆解', video: '/uploads/videos/elementary-digital-classroom.mp4', dur: 440 },
      { title: '02 中学德育原则与材料分析题高频得分点', video: '/uploads/videos/language-classroom-interaction.mp4', dur: 430 },
    ],
  },
  {
    title: '科三高频：高中 Python 算法与程序结构精讲',
    subject: '科三·学科知识',
    category: '必修',
    summary: '紧扣普通高中《信息技术》必修1与选择性必修1，系统梳理分支、循环、递归、栈队列与二分查找考点。',
    cover: '/uploads/videos/posters/active-learning-method.jpg',
    lessons: [
      { title: '01 分支与循环核心考点拆解（for / while / range）', video: '/uploads/videos/active-learning-method.mp4', dur: 420 },
      { title: '02 枚举、递归、栈队列与二分查找真题精练', video: '/uploads/videos/metacognition-dunning-kruger.mp4', dur: 480 },
    ],
  },
  {
    title: '科三必考：计算机网络、数据库与信息安全突破',
    subject: '科三·学科知识',
    category: '必修',
    summary: '攻克 OSI/TCP-IP 模型、IPv4 子网划分、关系模型、SQL 聚合查询与非对称加密等高中科三高频难点。',
    cover: '/uploads/videos/posters/chemistry-micro-lesson-fuseschool.jpg',
    lessons: [
      { title: '01 IPv4 地址分类、子网掩码与 DNS 域名解析', video: '/uploads/videos/chemistry-micro-lesson-fuseschool.mp4', dur: 390 },
      { title: '02 关系数据库 E-R 模型、SQL 查询与 RSA 加密', video: '/uploads/videos/montessori-inquiry-method.mp4', dur: 410 },
    ],
  },
  {
    title: '科三 35 分高中教学设计满分模板与案例分析',
    subject: '科三·教学设计与案例',
    category: '专项',
    summary: '手把手拆解普通高中信息技术四大核心素养目标写法、机房任务驱动设计与 40 分案例分析拿分框架。',
    cover: '/uploads/videos/posters/flipped-high-school-classroom.jpg',
    lessons: [
      { title: '01 高中信息素养目标与教学重难点精准表述', video: '/uploads/videos/flipped-high-school-classroom.mp4', dur: 510 },
      { title: '02 40 分机房案例分析题三步拿分框架', video: '/uploads/videos/montessori-inquiry-method.mp4', dur: 450 },
    ],
  },
  {
    title: '高中面试 10 分钟无生试讲高分示范课集锦',
    subject: '面试·无生试讲与结构化',
    category: '示范课',
    summary: '聚焦高中《信息技术》高频试讲课题，完整示范情境导入、机房模拟互动、代码板书布局与 7–10 分钟节奏控制。',
    cover: '/uploads/videos/posters/language-classroom-interaction.jpg',
    lessons: [
      { title: '01 高中示范：《Python for 循环遍历》10 分钟无生试讲', video: '/uploads/videos/language-classroom-interaction.mp4', dur: 540 },
      { title: '02 高中示范：《二分查找算法思想》交互板书试讲', video: '/uploads/videos/elementary-digital-classroom.mp4', dur: 520 },
    ],
  },
  {
    title: '高中教资面试结构化 5 分钟应急应变模板',
    subject: '面试·无生试讲与结构化',
    category: '专项',
    summary: '整理机房断网、学生偷玩游戏、编程进度分化等高中信息技术特色结构化答辩与时政问答思路。',
    cover: '/uploads/videos/posters/metacognition-dunning-kruger.jpg',
    lessons: [
      { title: '01 机房课堂突发事件与师生沟通高频答辩模板', video: '/uploads/videos/metacognition-dunning-kruger.mp4', dur: 360 },
    ],
  },
]

const QUIZ_SEED = [
  /* ===================== 科一《综合素质（中学）》（10 题） ===================== */
  {
    subject: '科一', stage: '高中', module: '职业理念', q_type: 'single', difficulty: 1,
    stem: '高一信息课上，李老师认为“只要会敲代码拿竞赛奖就行，其他同学听不听无所谓”。李老师的做法主要违背了素质教育的（ ）要求。',
    options: ['A. 面向全体学生', 'B. 促进学生个性发展', 'C. 培养学生创新精神', 'D. 提高国民素质'],
    answer: 'A',
    analysis: '素质教育面向全体学生，要求尊重和保障每一个学生的受教育权，不能只关注少数尖子生。',
  },
  {
    subject: '科一', stage: '高中', module: '职业理念', q_type: 'single', difficulty: 2,
    stem: '“以人为本”的学生观强调学生是发展的人。下列教师做法中，最能体现“学生具有巨大发展潜能”的是（ ）。',
    options: [
      'A. 给编程基础弱的高一学生贴上“不适合学理科”的标签',
      'B. 相信基础薄弱的学生通过支架式引导也能写出完整算法程序',
      'C. 只让成绩前三名的学生担任机房小组长',
      'D. 要求全班学生必须用完全相同的思路完成项目作品',
    ],
    answer: 'B',
    analysis: '学生是发展的人，具有巨大的发展潜能，教师应以发展的眼光看待学生，坚信每个学生都可以通过适当引导获得进步。',
  },
  {
    subject: '科一', stage: '高中', module: '教育法律法规', q_type: 'single', difficulty: 2,
    stem: '根据《中华人民共和国教育法》，学校及其他教育机构具备法人条件的，自（ ）之日起取得法人资格。',
    options: ['A. 提交申请', 'B. 批准设立或者登记注册', 'C. 首次招生开学', 'D. 颁发教师资格证'],
    answer: 'B',
    analysis: '《教育法》第三十二条规定：学校及其他教育机构具备法人条件的，自批准设立或者登记注册之日起取得法人资格。',
  },
  {
    subject: '科一', stage: '高中', module: '教育法律法规', q_type: 'single', difficulty: 2,
    stem: '某高中教师因学生未按时提交上机作业，在全班同学面前公开宣读该生私下写的日记。该教师的行为侵犯了学生的（ ）。',
    options: ['A. 财产权', 'B. 隐私权', 'C. 著作权', 'D. 受教育权'],
    answer: 'B',
    analysis: '私下日记属于学生个人隐私，未经允许公开宣读侵犯了学生的隐私权与人格尊严权。',
  },
  {
    subject: '科一', stage: '高中', module: '教师职业道德', q_type: 'single', difficulty: 1,
    stem: '《中小学教师职业道德规范》中，被称为教师职业本质要求的是（ ）。',
    options: ['A. 爱国守法', 'B. 爱岗敬业', 'C. 关爱学生', 'D. 终身学习'],
    answer: 'B',
    analysis: '记忆口诀：爱国守法（基本要求）、爱岗敬业（本质要求）、关爱学生（灵魂）、教书育人（天职）、为人师表（内在要求）、终身学习（不竭动力）。',
  },
  {
    subject: '科一', stage: '高中', module: '教师职业道德', q_type: 'single', difficulty: 2,
    stem: '面对人工智能与新课标的快速更新，高中信息技术张老师坚持利用寒暑假自学大模型与数据可视化前沿工具并融入课堂，这主要体现了（ ）。',
    options: ['A. 爱国守法', 'B. 终身学习', 'C. 廉洁从教', 'D. 依法执教'],
    answer: 'B',
    analysis: '终身学习要求教师崇尚科学精神，拓宽知识视野，更新知识结构，不断提高专业素养和教育教学水平。',
  },
  {
    subject: '科一', stage: '高中', module: '文化素养', q_type: 'single', difficulty: 2,
    stem: '被誉为“中国 17 世纪的工艺百科全书”，系统总结明代农业和手工业生产技术的著作是（ ）。',
    options: ['A. 《齐民要术》', 'B. 《梦溪笔谈》', 'C. 《天工开物》', 'D. 《农政全书》'],
    answer: 'C',
    analysis: '明代宋应星所著《天工开物》被称为“中国 17 世纪的工艺百科全书”；《梦溪笔谈》为北宋沈括所著。',
  },
  {
    subject: '科一', stage: '高中', module: '基本能力', q_type: 'single', difficulty: 2,
    stem: '下列逻辑推理中，与“只有热爱教育事业，才能成为一名优秀教师”意思完全等价的是（ ）。',
    options: [
      'A. 如果热爱教育事业，就一定能成为优秀教师',
      'B. 如果成为了一名优秀教师，那么一定热爱教育事业',
      'C. 只要不热爱教育事业，就可能成为优秀教师',
      'D. 没有成为优秀教师，一定是不热爱教育事业',
    ],
    answer: 'B',
    analysis: '“只有 P，才 Q”等价于“Q → P”（后推前），即“成为优秀教师 → 热爱教育事业”。',
  },
  {
    subject: '科一', stage: '高中', module: '职业理念', q_type: 'case', difficulty: 2,
    stem: '【材料分析题】高二班上有位学生小周平时成绩平平，但在机房课上展现出极强的网页交互设计天赋。信息技术陈老师发现后，没有只盯着他文化课分数，而是邀请他负责校园科技节官网原型设计，并在全班展示表扬。小周由此重拾自信，其他学科成绩也稳步提升。请从“以人为本”的学生观角度评析陈老师的教育行为。',
    options: null,
    answer: '【总评】陈老师的教育行为科学合理，充分践行了“以人为本”的学生观。\n1. 学生是发展的人：陈老师用发展的眼光看待暂时成绩平平的小周，坚信其具有发展潜能，通过正向激励促进其全面进步。\n2. 学生是独特的人：陈老师尊重学生的个体差异，敏锐发现小周在网页设计上的特长并因材施教，扬长避短。\n3. 学生是具有独立意义的人：陈老师调动了小周的主观能动性，让他在真实项目中体验成功与自我价值。',
    analysis: '科一 14 分材料分析题固定套路：总评定性 + 理论要点（发展/独特/独立意义）+ 紧扣材料分析 + 总结启示。',
  },
  {
    subject: '科一', stage: '高中', module: '基本能力', q_type: 'essay', difficulty: 3,
    stem: '【写作立意训练】阅读材料：“在算法推荐无处不在的时代，有人担心技术让人越来越懒于思考，也有人认为善用技术恰恰能释放人的创造力。”请结合中学教育与教师角色，写出你的中心论点与三个分论点提纲。',
    options: null,
    answer: '【参考立意】驾驭技术浪潮，守护思考与育人初心（技术为器，育人为本）。\n【分论点参考】\n1. 技术是提质增效的“脚手架”，善用数字化工具能拓宽中学课堂的探究边界；\n2. 独立思考与计算思维是不可替代的“压舱石”，警惕工具依赖导致思维惰性；\n3. 教师应做技术时代的“点灯人”，引导学生在拥抱科技的同时坚守信息伦理与人文温度。',
    analysis: '中学综合素质作文（50 分）需不少于 1000 字，切忌跑题，尽量自然联系“中学教育 / 教师育人 / 学生成长”展开论证。',
  },

  /* ===================== 科二《教育知识与能力（中学）》（12 题） ===================== */
  {
    subject: '科二', stage: '高中', module: '教育基础知识', q_type: 'single', difficulty: 1,
    stem: '世界上最早专门论述教育教学问题的著作是（ ）。',
    options: ['A. 《论语》', 'B. 《学记》', 'C. 《大教学论》', 'D. 《普通教育学》'],
    answer: 'B',
    analysis: '战国后期《礼记·学记》是人类历史上最早专门论述教育问题的著作；夸美纽斯《大教学论》是教育学成为独立学科的标志。',
  },
  {
    subject: '科二', stage: '高中', module: '教育基础知识', q_type: 'single', difficulty: 2,
    stem: '“拔苗助长”“凌节而施”违背了个体身心发展的（ ）规律。',
    options: ['A. 顺序性', 'B. 阶段性', 'C. 不平衡性', 'D. 互补性'],
    answer: 'A',
    analysis: '顺序性强调身心发展是由低级到高级、由简单到复杂的不可逆过程，教育必须循序渐进，切忌拔苗助长。',
  },
  {
    subject: '科二', stage: '高中', module: '中学课程与教学', q_type: 'single', difficulty: 2,
    stem: '高中信息技术课上，教师先展示真实校园交通流量数据，引导学生自己归纳排序算法步骤，而不是直接灌输结论。这主要贯彻了（ ）教学原则。',
    options: ['A. 巩固性原则', 'B. 启发性原则', 'C. 直观性原则', 'D. 量力性原则'],
    answer: 'B',
    analysis: '启发性原则强调充分调动学生学习主动性，引导其独立思考、积极探索、自觉掌握知识。',
  },
  {
    subject: '科二', stage: '高中', module: '中学课程与教学', q_type: 'single', difficulty: 2,
    stem: '以学生生活经验和社会热点问题为中心，打破学科界限组织的课程类型称为（ ）。',
    options: ['A. 学科课程', 'B. 活动课程（经验课程）', 'C. 显性课程', 'D. 地方课程'],
    answer: 'B',
    analysis: '活动课程（经验课程）代表人物是杜威，主张从儿童兴趣和需要出发，以活动为中心组织课程。',
  },
  {
    subject: '科二', stage: '高中', module: '中学生学习心理', q_type: 'single', difficulty: 2,
    stem: '学生学会了 Python 的 `for` 循环后，迁移学习 JavaScript 的 `for` 循环时感到非常轻松。这种迁移属于（ ）。',
    options: ['A. 负迁移', 'B. 顺向正迁移', 'C. 逆向正迁移', 'D. 垂直迁移'],
    answer: 'B',
    analysis: '先前学习对后继学习产生积极促进作用，称为顺向正迁移。',
  },
  {
    subject: '科二', stage: '高中', module: '中学生学习心理', q_type: 'single', difficulty: 2,
    stem: '德国心理学家艾宾浩斯发现的遗忘曲线表明，遗忘的进程具有（ ）的特点。',
    options: ['A. 先慢后快', 'B. 匀速遗忘', 'C. 先快后慢，呈负加速型', 'D. 几乎不遗忘'],
    answer: 'C',
    analysis: '艾宾浩斯遗忘曲线表明遗忘在学习之后立即开始，进程不均衡，呈“先快后慢”趋势，因此复习必须及时。',
  },
  {
    subject: '科二', stage: '高中', module: '中学生发展心理', q_type: 'single', difficulty: 2,
    stem: '根据皮亚杰的认知发展阶段理论，高中生普遍处于（ ），具备了抽象逻辑思维和假设—演绎推理能力。',
    options: ['A. 感知运动阶段', 'B. 前运算阶段', 'C. 具体运算阶段', 'D. 形式运算阶段'],
    answer: 'D',
    analysis: '11 岁至成人处于形式运算阶段，能够脱离具体事物进行抽象逻辑推理和命题运算。',
  },
  {
    subject: '科二', stage: '高中', module: '中学德育与班级管理', q_type: 'single', difficulty: 2,
    stem: '马卡连柯提出“要尽量多地要求一个人，也要尽可能地尊重一个人”，这体现了中学德育的（ ）原则。',
    options: ['A. 疏导原则', 'B. 尊重学生与严格要求学生相结合原则', 'C. 因材施教原则', 'D. 长善救失原则'],
    answer: 'B',
    analysis: '马卡连柯这句名言是“尊重学生与严格要求学生相结合”德育原则的经典考题。',
  },
  {
    subject: '科二', stage: '高中', module: '教育基础知识', q_type: 'judge', difficulty: 2,
    stem: '【辨析题】教学就是教师向学生传授书本知识的过程，只要把知识讲透了就完成了教学任务。',
    options: null,
    answer: '【判断】该说法是错误的。\n【理由】1. 教学是教师的教和学生的学共同组成的双边活动，不是单向灌输；2. 我国中学教学的基本任务除了传授系统的科学文化基础知识与基本技能（双基）外，还包括发展学生智力与创造才能、增强体质、培养高尚品德与审美情趣、关注个性发展。因此“只讲透书本知识”片面窄化了教学本质。',
    analysis: '科二辨析题（8 分×4）：第一步必须明确表态“正确/错误”，第二步拆解概念并分点阐述理由，第三步简要总结。',
  },
  {
    subject: '科二', stage: '高中', module: '中学生学习心理', q_type: 'judge', difficulty: 2,
    stem: '【辨析题】学习动机越强，中学生的学习效率就一定越高。',
    options: null,
    answer: '【判断】该说法是错误的。\n【理由】根据耶克斯—多德森定律（倒 U 型曲线），学习动机强度与学习效率之间并非简单的线性正相关：总体上中等强度的动机最有利于任务完成；且最佳动机水平随任务难度而变化——任务较容易时，较高动机效率更高；任务较困难复杂时，较低动机反而更有利于发挥。',
    analysis: '耶克斯—多德森定律是科二单选与辨析超高频考点，务必记住“倒 U 型曲线”和“任务难度反比”两条规律。',
  },
  {
    subject: '科二', stage: '高中', module: '中学课程与教学', q_type: 'short', difficulty: 2,
    stem: '【简答题】简述一堂好课的基本标准（至少答出 5 点）。',
    options: null,
    answer: '1. 目标明确；2. 重点突出；3. 内容正确；4. 方法得当；5. 表达清晰；6. 组织严密；7. 气氛热烈；8. 板书有序；9. 充分发挥学生的主体性（最根本标准）。',
    analysis: '记忆口诀：“目重内方，表组气板主”，科二 10 分简答题稳拿高分。',
  },
  {
    subject: '科二', stage: '高中', module: '中学德育与班级管理', q_type: 'case', difficulty: 3,
    stem: '【材料分析题】高二学生小林性格内向，平时很少举手发言，但在一次班级信息安全主题班会中主动制作了防诈骗演示动画。班主任抓住这次闪光点在班里大力表扬，并委任他担任班级宣传委员。此后小林越来越开朗，不仅积极参与班级活动，学习成绩也明显提高。请结合中学德育原则评析班主任的做法。',
    options: null,
    answer: '【要点】班主任的做法非常得当，主要体现了以下中学德育原则：\n1. 依靠积极因素、克服消极因素原则（长善救失原则）：一分为二看待学生，敏锐捕捉小林擅长制作动画的闪光点并加以发扬，带动其克服内向自卑的弱点。\n2. 疏导原则（循循善诱原则）：通过表扬鼓励、正向引导激发学生的内在动力。\n3. 因材施教原则：针对小林的性格特点与专长安排宣传委员岗位，促使其个性潜能充分施展。',
    analysis: '科二 18 分材料分析题建议采用“理论点明 + 原理简述 + 结合材料具体分析”三段式结构，分点清晰。',
  },

  /* ===================== 科三《高中信息技术学科知识与教学能力》（14 题） ===================== */
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 2,
    stem: '在 Python 中，执行代码 `s = 0\nfor i in range(1, 6, 2): s += i` 后，变量 s 的值是（ ）。',
    options: ['A. 6', 'B. 9', 'C. 15', 'D. 10'],
    answer: 'B',
    analysis: 'range(1, 6, 2) 生成序列 1, 3, 5（左闭右开不含 6），累加和为 1 + 3 + 5 = 9。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 2,
    stem: '某 IPv4 地址为 192.168.10.25，默认子网掩码为 255.255.255.0，该地址属于（ ）类地址。',
    options: ['A. A 类', 'B. B 类', 'C. C 类', 'D. D 类'],
    answer: 'C',
    analysis: 'IPv4 地址首字节 192–223 属于 C 类地址，默认子网掩码为 255.255.255.0。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 2,
    stem: '对包含 15 个有序元素的数组进行二分查找（折半查找），在最坏情况下最多需要比较（ ）次。',
    options: ['A. 3', 'B. 4', 'C. 5', 'D. 7'],
    answer: 'B',
    analysis: '二分查找最坏比较次数为 floor(log2(n)) + 1 = floor(log2(15)) + 1 = 3 + 1 = 4 次。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 2,
    stem: '在关系型数据库中，用于唯一标识数据表中每一条记录且不允许为空的字段称为（ ）。',
    options: ['A. 外键（Foreign Key）', 'B. 主键（Primary Key）', 'C. 索引（Index）', 'D. 视图（View）'],
    answer: 'B',
    analysis: '主键满足实体完整性约束，必须唯一且非空，用于唯一区分关系表中的每个元组。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 3,
    stem: '下列关于非对称加密算法（如 RSA）的说法，正确的是（ ）。',
    options: [
      'A. 加密与解密使用同一把密钥',
      'B. 公钥加密的数据只能由对应的私钥解密',
      'C. 加密速度比对称加密（AES）更快',
      'D. 私钥需要向所有通信方公开',
    ],
    answer: 'B',
    analysis: '非对称加密使用公钥与私钥配对：公钥公开、私钥保密，用公钥加密的密文只能由对应私钥解开。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 2,
    stem: '在 TCP/IP 参考模型中，负责将域名解析为对应 IP 地址的应用层协议是（ ）。',
    options: ['A. HTTP', 'B. FTP', 'C. DNS', 'D. SMTP'],
    answer: 'C',
    analysis: 'DNS（Domain Name System）负责域名与 IP 地址之间的映射解析。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'single', difficulty: 2,
    stem: '栈（Stack）是一种线性数据结构，其元素进出的核心原则是（ ）。',
    options: ['A. 先进先出（FIFO）', 'B. 后进先出（LIFO）', 'C. 随机访问', 'D. 按值排序出栈'],
    answer: 'B',
    analysis: '栈遵循后进先出（LIFO）原则；队列遵循先进先出（FIFO）原则。',
  },
  {
    subject: '科三', stage: '高中', module: '学科知识', q_type: 'short', difficulty: 2,
    stem: '【简答题】请简述《普通高中信息技术课程标准》中“信息技术学科四大核心素养”的具体名称及核心内涵。',
    options: null,
    answer: '1. 信息意识：对信息的敏感度与价值判断力；\n2. 计算思维：运用计算机科学思想界定问题、抽象特征、建立结构模型与设计算法；\n3. 数字化学习与创新：有效利用数字化工具协作学习与创新创造；\n4. 信息社会责任：遵守信息法律法规、伦理道德与安全规范。',
    analysis: '四大核心素养是高中科三简答、案例分析与 35 分教学设计题的必背总纲，写教学目标时须自然融入。',
  },
  {
    subject: '科三', stage: '高中', module: '教学设计', q_type: 'single', difficulty: 2,
    stem: '在编写高中信息技术教学目标时，下列哪项表述最符合“可观察、可测量”的行为目标要求？（ ）',
    options: [
      'A. 让学生深刻体会 Python 循环的魅力',
      'B. 理解算法的重要性，培养良好的计算思维',
      'C. 能使用 for 循环编写程序，计算 1 到 100 之间所有偶数之和并正确调试运行',
      'D. 掌握循环结构的相关知识',
    ],
    answer: 'C',
    analysis: 'ABCD 目标写法要求包含明确的行为主体、可观察的行为动词（编写、调试运行）、条件与标准，“体会/理解/掌握”均不可直接测量。',
  },
  {
    subject: '科三', stage: '高中', module: '教学设计', q_type: 'single', difficulty: 2,
    stem: '在确定高中《二分查找》新授课的教学难点时，最核心的依据是（ ）。',
    options: [
      'A. 教材中篇幅最长的段落',
      'B. 教师自己最熟悉的部分',
      'C. 结合高中学情分析，学生最难理解的左右边界收缩条件与循环终止判定',
      'D. 课后习题的数量',
    ],
    answer: 'C',
    analysis: '教学重点取决于教材与课标地位，而教学难点必须紧扣“学情”，即学生认知最容易卡壳的地方。',
  },
  {
    subject: '科三', stage: '高中', module: '教学设计', q_type: 'short', difficulty: 3,
    stem: '【教学设计要点】若以高中必修1《Python for 循环结构》为课题设计 45 分钟机房课，请列出 4 个必备核心教学环节及合理的时间分配。',
    options: null,
    answer: '1. 情境导入（5 分钟）：对比重复打印 100 次的痛点引出循环需求；\n2. 新知讲授与范例演示（12 分钟）：剖析 for 语法、range() 参数与缩进规范；\n3. 分层上机任务驱动（20 分钟）：基础任务实现 1–100 累加，进阶任务实现九九乘法表，教师巡视指导；\n4. 作品展示、多元评价与总结（8 分钟）：学生代码投屏互评 + 梳理流程图。',
    analysis: '高中科三 35 分教案必须体现“机房实操时长占比充分（约 40%–50%）”与“分层任务+课堂评价”。',
  },
  {
    subject: '科三', stage: '高中', module: '教学实施', q_type: 'single', difficulty: 2,
    stem: '高中学生在 Python 编程实践时频繁出现 `IndentationError` 报错，教师最恰当的课堂引导方式是（ ）。',
    options: [
      'A. 直接替学生把代码全部改好',
      'B. 批评学生粗心大意',
      'C. 引导学生阅读报错英文提示与行号，启发其自主发现缩进层级问题',
      'D. 跳过该学生不管',
    ],
    answer: 'C',
    analysis: '培养学生读懂报错信息与自主调试（Debugging）能力，正是高中计算思维的重要组成部分。',
  },
  {
    subject: '科三', stage: '高中', module: '教学实施', q_type: 'case', difficulty: 3,
    stem: '【案例分析题】王老师在高一讲授《数据可视化图表制作》时，前 25 分钟用 PPT 详细讲完柱状图、折线图、饼图的概念和全部菜单按钮，剩下 15 分钟让学生自由练习，期间有 4 名学生偷偷打开网页小游戏，王老师非常生气，立刻切断全班网络并严厉批评。请结合高中信息技术教学原则指出王老师存在的问题并给出改进建议。',
    options: null,
    answer: '【问题定位】1. 讲练时间失衡（前 25 分钟纯讲授，违背精讲多练原则）；2. 任务缺乏真实情境与明确产出要求（“自由练习”导致学生无事可做转向小游戏）；3. 课堂管理情绪化，一刀切全班断网影响守纪学生。\n【改进建议】1. 压缩讲授至 10 分钟内，改为真实校园调研数据驱动的任务单；2. 设计分层任务与时间节点，加强机房巡视与个别温和提醒；3. 善用白名单网络管控与课堂过程性积分激励。',
    analysis: '科三 40 分案例分析题黄金结构：先分点定位具体教学行为问题 → 挂钩新课标/教学原则归因 → 给出可落地的机房改进措施。',
  },
  {
    subject: '科三', stage: '高中', module: '教学评价', q_type: 'single', difficulty: 2,
    stem: '在《普通高中信息技术课程标准》倡导的课程评价中，为全面反映学生完成一个数据分析项目的过程与成果，最适合采用（ ）。',
    options: [
      'A. 仅靠期末一张纸笔闭卷考试',
      'B. 表现性评价量规（Rubric）结合电子成长档案袋',
      'C. 只看提交速度快慢',
      'D. 教师主观给一个印象分',
    ],
    answer: 'B',
    analysis: '高中信息技术强调实践创造，表现性评价量规 + 电子作品档案袋能兼顾过程性评价与终结性评价。',
  },
]

const SAMPLE_PLAN_TEXT = `一、教材内容与学情分析
本课选自普通高中《信息技术》必修1《数据与计算》第三章，旨在帮助学生从顺序、分支结构过渡到循环结构。高一学生已掌握变量、数据类型与 if 分支语句，但在理解循环变量迭代变化与 range() 左闭右开边界时容易出现认知困难。

二、核心素养与教学目标
1. 信息意识与计算思维：能抽象生活中重复计算问题，使用流程图描述循环逻辑；
2. 数字化学习与创新：能在 Python 环境中熟练使用 for 循环与 range() 函数编写 1–100 累加及偶数求和程序并自主调试运行；
3. 信息社会责任：养成规范代码缩进、添加注释与尊重原创代码版权的习惯。

三、教学重难点与突破策略
教学重点：for 循环语法结构与 range(start, stop, step) 参数应用。
教学难点：循环体内累加变量的动态变化追踪。突破策略：通过“变量追踪表”动画逐步演示每次迭代值。

四、教学过程与上机任务设计（45分钟）
1. 情境导入（5分钟）：演示手动写 100 行 print 的繁琐场景，引发认知冲突，引出循环结构。
2. 新知讲授（10分钟）：精讲 for 语法与缩进规则，现场演示 range(1, 6) 输出结果。
3. 分层上机任务驱动（22分钟）：
   - 基础必做任务：编写程序计算 1 到 100 的整数和；
   - 进阶挑战任务：结合 if 分支计算 1 到 100 中所有 3 的倍数之和并统计个数。
   教师机房巡视，针对缩进报错引导学生读懂英文提示自主调试。
4. 评价展示与总结（8分钟）：投屏 2 份学生代码开展自评与同伴互评，对照评价量规打分，梳理本课板书与课后作业。

五、学习评价、作业与教学反思
采用随堂代码运行检测 + 同伴互评量规（功能正确、代码规范、注释清晰）。课后作业为用循环绘制正多边形图形。教学反思：需预设机房部分学生进度较快时的拓展支架。`

const SAMPLE_SPEAKING_TEXT = `各位评委老师好！今天我试讲的课题是高中信息技术《Python for 循环结构》。
【导入与目标】同学们，如果老师让大家在屏幕上打印 100 遍“加油备考”，一行一行写 print 是不是太累了？今天我们就一起学习让计算机自动高效重复工作的法宝——for 循环，通过本节课掌握 for 语法与 range() 函数，提升计算思维。
【学科知识讲解】请看大屏幕和黑板板书：for 变量 in 序列: 冒号不能漏，下面一行必须缩进 4 个空格。我们结合变量追踪表来看 range(1, 6, 2)，它是左闭右开，依次取出 1、3、5。
【上机任务驱动与互动】接下来请大家在电脑上打开 IDLE，完成 5 分钟分层上机任务：基础任务计算 1 到 100 的累加和，学有余力的同学挑战只求偶数和。好，我看到第三排这位同学遇到缩进报错了，大家看报错提示 IndentationError，记住循环体要统一缩进。
【评价与小结】请两组同学投屏分享代码并互评，大家都掌握得非常扎实！最后我们一起回顾黑板上的流程图和语法要点，课后请大家思考如何用循环打印九九乘法表。我的试讲到此结束，谢谢各位评委老师！`

async function seed() {
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: 'utf8mb4',
  })

  try {
    console.log('[seed] 开始初始化信师通（高中信息技术全流程）演示数据...')

    // 1. 三角色演示账号（全部聚焦高中信息技术教资）
    const demoUsers = [
      {
        username: 'student_lin',
        email: 'student@infoteach.edu.cn',
        nickname: '林思琪',
        role: 'student',
        password: 'demo1234',
        gender: 'female',
        age: 21,
        bio: '计算机师范大三在读，全力冲刺高中信息技术教资科一、科二、科三与面试！',
        examStage: '高中',
        examDate: '2027-03-13',
      },
      {
        username: 'student_chen',
        email: 'chenming@infoteach.edu.cn',
        nickname: '陈明宇',
        role: 'student',
        password: 'demo1234',
        gender: 'male',
        age: 22,
        bio: '跨专业冲刺高中信息技术教师资格证，重点攻克科二背诵与科三算法教学设计。',
        examStage: '高中',
        examDate: '2027-03-13',
      },
      {
        username: 'teacher_zhou',
        email: 'teacher@infoteach.edu.cn',
        nickname: '周文远 老师',
        role: 'teacher',
        password: 'teacher1234',
        gender: 'male',
        age: 42,
        bio: '高中信息技术教研员、教资面试资深考官，专注教学设计与无生试讲指导。',
        examStage: '高中',
        examDate: null,
      },
      {
        username: 'admin_infoteach',
        email: 'admin@infoteach.edu.cn',
        nickname: '教务管理员',
        role: 'admin',
        password: 'admin1234',
        gender: 'undisclosed',
        age: null,
        bio: '信师通平台教务与全科题库管理员。',
        examStage: '高中',
        examDate: null,
      },
    ]

    const userIds = {}
    for (const u of demoUsers) {
      const hash = await hashPassword(u.password)
      const [existing] = await conn.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [u.email])
      if (existing.length > 0) {
        userIds[u.email] = Number(existing[0].id)
        await conn.execute('UPDATE users SET exam_stage = ?, bio = ? WHERE id = ?', ['高中', u.bio, existing[0].id])
      } else {
        const [res] = await conn.execute(
          `INSERT INTO users (username, password_hash, nickname, gender, age, bio, email, role, exam_stage, exam_date, timezone)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Asia/Shanghai')`,
          [u.username, hash, u.nickname, u.gender, u.age, u.bio, u.email, u.role, u.examStage, u.examDate],
        )
        userIds[u.email] = Number(res.insertId)
      }
    }

    const studentId = userIds['student@infoteach.edu.cn']
    const student2Id = userIds['chenming@infoteach.edu.cn']
    const teacherId = userIds['teacher@infoteach.edu.cn']

    if (RESET_CONTENT) {
      console.log('[seed] --reset-content 已开启：重置微课、全科题库与演示刷题记录...')
      await conn.execute('DELETE FROM quiz_wrong_books')
      await conn.execute('DELETE FROM quiz_attempts')
      await conn.execute('DELETE FROM quiz_questions')
      await conn.execute('DELETE FROM learning_progress')
      await conn.execute('DELETE FROM lessons')
      await conn.execute('DELETE FROM courses')
    }

    // 2. 写入 8 门全流程高中考点微课与章节
    const [[{ cnt: courseCnt }]] = await conn.execute('SELECT COUNT(*) AS cnt FROM courses')
    let firstLessonId = null
    if (Number(courseCnt) === 0) {
      for (const c of COURSES_SEED) {
        const [cRes] = await conn.execute(
          `INSERT INTO courses (title, subject, category, summary, cover_url, status)
           VALUES (?, ?, ?, ?, ?, 'published')`,
          [c.title, c.subject, c.category, c.summary, c.cover],
        )
        const courseId = Number(cRes.insertId)
        for (let i = 0; i < c.lessons.length; i += 1) {
          const l = c.lessons[i]
          const [lRes] = await conn.execute(
            `INSERT INTO lessons (course_id, title, video_url, duration_seconds, sort_order)
             VALUES (?, ?, ?, ?, ?)`,
            [courseId, l.title, l.video, l.dur, i + 1],
          )
          if (!firstLessonId) firstLessonId = Number(lRes.insertId)
        }
      }
      console.log(`[seed] 已写入 ${COURSES_SEED.length} 门全流程高中教资微课`)
    } else {
      const [lRows] = await conn.execute('SELECT id FROM lessons ORDER BY id ASC LIMIT 1')
      firstLessonId = lRows[0] ? Number(lRows[0].id) : null
    }

    // 3. 写入 36 道全科真题（科一 10 + 科二 12 + 科三 14）
    const [[{ cnt: qCnt }]] = await conn.execute('SELECT COUNT(*) AS cnt FROM quiz_questions')
    const questionBySub = { 科一: [], 科二: [], 科三: [] }
    if (Number(qCnt) === 0) {
      for (const q of QUIZ_SEED) {
        const [res] = await conn.execute(
          `INSERT INTO quiz_questions (subject, stage, module, q_type, stem, options_json, answer, analysis, difficulty, status)
           VALUES (?, '高中', ?, ?, ?, ?, ?, ?, ?, 'published')`,
          [
            q.subject,
            q.module,
            q.q_type,
            q.stem,
            q.options ? JSON.stringify(q.options) : null,
            q.answer,
            q.analysis,
            q.difficulty,
          ],
        )
        questionBySub[q.subject].push({ id: Number(res.insertId), ...q })
      }
      console.log(`[seed] 已写入 ${QUIZ_SEED.length} 道全科真题（科一 ${questionBySub['科一'].length} / 科二 ${questionBySub['科二'].length} / 科三 ${questionBySub['科三'].length}）`)
    } else {
      const [qRows] = await conn.execute('SELECT id, subject, module FROM quiz_questions ORDER BY id ASC')
      qRows.forEach((r) => {
        const s = r.subject || '科三'
        if (!questionBySub[s]) questionBySub[s] = []
        questionBySub[s].push({ id: Number(r.id), subject: s, module: r.module })
      })
    }

    // 4. 演示微课进度
    if (firstLessonId) {
      await conn.execute(
        `INSERT IGNORE INTO learning_progress (user_id, lesson_id, watched_seconds, last_position_seconds, status)
         VALUES (?, ?, 340, 260, 'in_progress')`,
        [studentId, firstLessonId],
      )
      await conn.execute(
        `INSERT IGNORE INTO learning_progress (user_id, lesson_id, watched_seconds, last_position_seconds, status)
         VALUES (?, ?, 420, 420, 'completed')`,
        [student2Id, firstLessonId],
      )
    }

    // 5. 全科演示刷题与错题本（覆盖科一 / 科二 / 科三）
    const [[{ cnt: attCnt }]] = await conn.execute('SELECT COUNT(*) AS cnt FROM quiz_attempts WHERE user_id = ?', [studentId])
    if (Number(attCnt) === 0 && questionBySub['科一'].length && questionBySub['科二'].length && questionBySub['科三'].length) {
      await conn.execute(
        `INSERT INTO quiz_attempts (user_id, subject, stage, module, total_count, correct_count, accuracy, answers_json)
         VALUES
           (?, '科一', '高中', '职业理念', 5, 4, 80.00, JSON_ARRAY()),
           (?, '科一', '高中', '教育法律法规', 3, 3, 100.00, JSON_ARRAY()),
           (?, '科二', '高中', '教育基础知识', 4, 3, 75.00, JSON_ARRAY()),
           (?, '科二', '高中', '中学生学习心理', 4, 2, 50.00, JSON_ARRAY()),
           (?, '科三', '高中', '学科知识', 8, 7, 87.50, JSON_ARRAY()),
           (?, '科三', '高中', '教学设计', 4, 3, 75.00, JSON_ARRAY()),
           (?, '科三', '高中', '教学实施', 3, 2, 66.67, JSON_ARRAY())`,
        [studentId, studentId, studentId, studentId, studentId, studentId, studentId],
      )
      // 每科写入 1 道演示错题，方便体验全科错题闪卡
      const wrongSeedIds = [
        questionBySub['科一'][3]?.id,
        questionBySub['科二'][5]?.id,
        questionBySub['科三'][4]?.id,
      ].filter(Boolean)
      for (const qId of wrongSeedIds) {
        await conn.execute(
          `INSERT IGNORE INTO quiz_wrong_books (user_id, question_id, wrong_count, last_answer, is_mastered)
           VALUES (?, ?, 1, 'A', 0)`,
          [studentId, qId],
        )
      }
      await conn.execute(
        `INSERT INTO quiz_attempts (user_id, subject, stage, module, total_count, correct_count, accuracy, answers_json)
         VALUES (?, '科三', '高中', '学科知识', 6, 4, 66.67, JSON_ARRAY())`,
        [student2Id],
      )
    }

    // 6. 演示教案评价 + 教师点评 + 通知
    const [[{ cnt: planCnt }]] = await conn.execute('SELECT COUNT(*) AS cnt FROM lesson_plan_submissions WHERE user_id = ?', [studentId])
    if (Number(planCnt) === 0) {
      const [pRes] = await conn.execute(
        `INSERT INTO lesson_plan_submissions
           (user_id, version, grade, subject, plan_title, lesson_title, concern, input_mode, text_content, char_count, self_reflection, status)
         VALUES (?, 1, '高中', '信息技术', '《Python for 循环结构》教学设计', '高中必修1 · 循环结构与 range() 函数', '核心素养目标是否可测量？上机时间分配是否合理？', 'paste', ?, ?, '已根据 AI 建议补充了变量追踪表演示和分层上机任务评价量规，下一版再细化板书结构图。', 'completed')`,
        [studentId, SAMPLE_PLAN_TEXT, [...SAMPLE_PLAN_TEXT].length],
      )
      const subId = Number(pRes.insertId)
      const rep = buildLessonPlanReport({ text: SAMPLE_PLAN_TEXT })
      await conn.execute(
        `INSERT INTO lesson_plan_reports
           (submission_id, rubric_version, total_score, dimension_results, text_evidence, missing_items, suggestions, disclaimer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          subId,
          rep.rubricVersion,
          rep.totalScore,
          JSON.stringify(rep.dimensionResults),
          JSON.stringify(rep.textEvidence),
          JSON.stringify(rep.missingItems),
          JSON.stringify(rep.suggestions),
          rep.disclaimer,
        ],
      )
      await conn.execute(
        `INSERT IGNORE INTO teacher_feedbacks (teacher_id, student_id, target_type, target_id, score, comment)
         VALUES (?, ?, 'lesson_plan', ?, 91, '四大核心素养目标表述非常具体可测，分层上机任务贴合高中机房实况！建议在导入环节补充一个学生常见出错的缩进对比小例题，35 分教学设计题能稳拿 31+。')`,
        [teacherId, studentId, subId],
      )
      await conn.execute(
        `INSERT INTO notifications (user_id, kind, title, body, link_url, is_read)
         VALUES (?, 'teacher_feedback', '周文远 老师点评了你的教案《Python for 循环结构》', '复核得分 91 分：四大核心素养目标表述非常具体可测，分层上机任务贴合高中机房实况！建议在导入环节补充缩进对比小例题。', ?, 0)`,
        [studentId, `lesson-review-report.html?id=${subId}`],
      )
    }

    // 7. 演示模拟试讲
    const [[{ cnt: spkCnt }]] = await conn.execute('SELECT COUNT(*) AS cnt FROM speaking_submissions WHERE user_id = ?', [studentId])
    if (Number(spkCnt) === 0) {
      const [sRes] = await conn.execute(
        `INSERT INTO speaking_submissions
           (user_id, mode, topic, subject, mentor, transcript_text, video_name, video_size_bytes, video_url, duration_seconds, status)
         VALUES (?, 'trial', '高中信息技术《Python for 循环结构》10分钟无生试讲', '高中信息技术', '周文远 老师', ?, 'demo-python-trial.mp4', 4200000, '/uploads/videos/language-classroom-interaction.mp4', 530, 'completed')`,
        [studentId, SAMPLE_SPEAKING_TEXT],
      )
      const spkId = Number(sRes.insertId)
      const sRep = buildSpeakingReport({
        topic: '高中信息技术《Python for 循环结构》10分钟无生试讲',
        transcriptText: SAMPLE_SPEAKING_TEXT,
        durationSeconds: 530,
        mode: 'trial',
      })
      await conn.execute(
        `INSERT INTO speaking_reports (submission_id, rubric_version, total_score, level, dimensions, suggestions, disclaimer)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          spkId,
          sRep.rubricVersion,
          sRep.totalScore,
          sRep.level,
          JSON.stringify(sRep.dimensions),
          JSON.stringify(sRep.suggestions),
          sRep.disclaimer,
        ],
      )
    }

    // 8. 近 3 天连续打卡 + 今日学习事件
    const today = new Date()
    for (let offset = 3; offset >= 1; offset -= 1) {
      const d = new Date(today.getTime() - offset * 86400000).toISOString().slice(0, 10)
      await conn.execute(
        'INSERT IGNORE INTO daily_checkins (user_id, local_date) VALUES (?, ?)',
        [studentId, d],
      )
    }
    await conn.execute(
      `INSERT INTO learning_events (user_id, kind, ref_type, detail, occurred_at)
       VALUES (?, 'quiz_submit', 'quiz_attempt', JSON_OBJECT('subject', '科二', 'totalCount', 6, 'correctCount', 5), UTC_TIMESTAMP())`,
      [studentId],
    )

    console.log('[seed] 信师通高中全流程演示数据初始化完成！')
    console.log('  考生演示账号：student@infoteach.edu.cn / demo1234')
    console.log('  教师演示账号：teacher@infoteach.edu.cn / teacher1234')
    console.log('  管理演示账号：admin@infoteach.edu.cn / admin1234')
  } finally {
    await conn.end()
  }
}

seed().catch((err) => {
  console.error('[seed-error]', err)
  process.exit(1)
})
