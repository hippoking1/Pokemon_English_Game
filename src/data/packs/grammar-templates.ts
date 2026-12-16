export interface GrammarQuestionRaw {
  readonly id: string;
  readonly levelTier: number;
  readonly question: string;
  readonly options: readonly string[];
  readonly answer: string;
  readonly translation: string;
  readonly explanation: string;
}

export interface GrammarTemplate {
  readonly id: string;
  readonly levelTier: number;
  readonly topic: string;
  generate(rng?: () => number): GrammarQuestionRaw;
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  const index = Math.floor(rng() * arr.length);
  return arr[index] ?? arr[0]!;
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * 語意綁定（Semantic Collocation）動態文法模板引擎
 * 涵蓋 Lv.3 ~ Lv.10，每級 2 組模板（共 16 組），確保主詞、動詞、受詞語意完全合理。
 */
export const GRAMMAR_TEMPLATES: readonly GrammarTemplate[] = [
  // ================= Lv.3 =================
  {
    id: 'lv3-be-verb',
    levelTier: 3,
    topic: 'Be 動詞現在式',
    generate(rng = Math.random) {
      const items = [
        { subj: 'I', be: 'am', pred: 'a trainer from Pallet Town', zh: '我是來自真新鎮的訓練家。' },
        { subj: 'He', be: 'is', pred: 'my English teacher', zh: '他是我的英文老師。' },
        { subj: 'She', be: 'is', pred: 'very kind to animals', zh: '她對動物非常友善。' },
        { subj: 'It', be: 'is', pred: 'a sunny afternoon', zh: '這是一個晴朗的下午。' },
        { subj: 'We', be: 'are', pred: 'ready for the adventure', zh: '我們準備好去冒險了。' },
        { subj: 'They', be: 'are', pred: 'good friends at school', zh: '他們在學校是好朋友。' },
        { subj: 'The puppies', be: 'are', pred: 'playing in the garden', zh: '小狗們正在花園裡玩耍。' },
        { subj: 'My sister', be: 'is', pred: 'nine years old today', zh: '我妹妹今天九歲了。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-be-${item.subj.toLowerCase()}`,
        levelTier: 3,
        question: `${item.subj} _____ ${item.pred}.`,
        options: shuffle(['am', 'is', 'are', 'be'], rng),
        answer: item.be,
        translation: item.zh,
        explanation: `主詞「${item.subj}」在現在式中應搭配 be 動詞「${item.be}」。`,
      };
    },
  },
  {
    id: 'lv3-articles',
    levelTier: 3,
    topic: '不定冠詞 a / an',
    generate(rng = Math.random) {
      const items = [
        { noun: 'apple', ans: 'an', zh: '桌子上有一顆紅蘋果。', ctx: 'There is _____ red apple on the table.', ansActual: 'a', exp: 'red 以子音音素開頭，故用 a。' },
        { noun: 'orange', ans: 'an', zh: '她每天早餐吃一顆柳橙。', ctx: 'She eats _____ orange every morning.', ansActual: 'an', exp: 'orange 以母音音素 /ɔ/ 開頭，用 an。' },
        { noun: 'umbrella', ans: 'an', zh: '下雨了，記得帶一把雨傘。', ctx: 'Please take _____ umbrella with you.', ansActual: 'an', exp: 'umbrella 以母音音素 /ʌ/ 開頭，用 an。' },
        { noun: 'elephant', ans: 'an', zh: '我們在動物園看到一頭大象。', ctx: 'We saw _____ elephant at the zoo.', ansActual: 'an', exp: 'elephant 以母音音素 /ɛ/ 開頭，用 an。' },
        { noun: 'bicycle', ans: 'a', zh: '他騎腳踏車去公園。', ctx: 'He rides _____ bicycle to the park.', ansActual: 'a', exp: 'bicycle 以子音音素 /b/ 開頭，用 a。' },
        { noun: 'hour', ans: 'an', zh: '我們等了一個小時。', ctx: 'We waited for _____ hour.', ansActual: 'an', exp: 'hour 的 h 不發音，以母音開頭，故用 an。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-art-${item.noun}`,
        levelTier: 3,
        question: item.ctx,
        options: shuffle(['a', 'an', 'the', 'some'], rng),
        answer: item.ansActual,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.4 =================
  {
    id: 'lv4-wh-question',
    levelTier: 4,
    topic: 'Wh- 疑問詞',
    generate(rng = Math.random) {
      const items = [
        { q: '_____ is your favorite subject?', a: 'What', opts: ['What', 'Where', 'Who', 'When'], zh: '你最喜歡的科目是什麼？', exp: '詢問「什麼事物」使用 What。' },
        { q: '_____ is the nearest bus stop?', a: 'Where', opts: ['What', 'Where', 'Who', 'Why'], zh: '最近的公車站在哪裡？', exp: '詢問「地點位置」使用 Where。' },
        { q: '_____ is standing by the gate?', a: 'Who', opts: ['Who', 'What', 'Where', 'How'], zh: '誰正站在大門口？', exp: '詢問「人物」使用 Who。' },
        { q: '_____ does the movie start?', a: 'When', opts: ['When', 'Who', 'Where', 'Which'], zh: '電影什麼時候開始？', exp: '詢問「時間」使用 When。' },
        { q: '_____ are you smiling so happily?', a: 'Why', opts: ['Why', 'Who', 'Where', 'What'], zh: '你為什麼笑得這麼開心？', exp: '詢問「原因」使用 Why。' },
        { q: '_____ many books are in your bag?', a: 'How', opts: ['How', 'What', 'Who', 'When'], zh: '你的書包裡有幾本書？', exp: '詢問可數名詞數量用 How many。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-wh-${item.a.toLowerCase()}`,
        levelTier: 4,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'lv4-can-ability',
    levelTier: 4,
    topic: '情態助動詞 can + 原形動詞',
    generate(rng = Math.random) {
      const items = [
        { q: 'My little brother can _____ very fast.', opts: ['swim', 'swims', 'swimming', 'swam'], a: 'swim', zh: '我弟弟游泳游得非常快。', exp: '助動詞 can 後面必須接原形動詞 swim。' },
        { q: 'Birds can _____ high in the sky.', opts: ['fly', 'flies', 'flying', 'flew'], a: 'fly', zh: '鳥兒可以在高空中飛翔。', exp: 'can 後方一律接動詞原形 fly。' },
        { q: 'Can you _____ the piano?', opts: ['play', 'plays', 'playing', 'played'], a: 'play', zh: '你會彈鋼琴嗎？', exp: 'Can 開頭的疑問句中，主要動詞維持原形 play。' },
        { q: 'She can _____ three languages.', opts: ['speak', 'speaks', 'speaking', 'spoke'], a: 'speak', zh: '她會說三種語言。', exp: '即使主詞是第三人稱單數 She，can 後方仍接原形動詞 speak。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-can-${item.a}`,
        levelTier: 4,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.5 =================
  {
    id: 'lv5-third-person-singular',
    levelTier: 5,
    topic: '現在簡單式第三人稱單數',
    generate(rng = Math.random) {
      // 語意綁定組：確保每個主詞、動詞、受詞都自然通順
      const bundles = [
        {
          subjects: [
            { en: 'She', zh: '她' },
            { en: 'My sister', zh: '我姊姊' },
            { en: 'Tom', zh: 'Tom' },
          ],
          base: 'go',
          s: 'goes',
          past: 'went',
          ing: 'going',
          predEn: 'to school by bike every day',
          predZh: '每天騎腳踏車上學',
        },
        {
          subjects: [
            { en: 'He', zh: '他' },
            { en: 'My brother', zh: '我哥哥' },
            { en: 'Leo', zh: 'Leo' },
          ],
          base: 'play',
          s: 'plays',
          past: 'played',
          ing: 'playing',
          predEn: 'basketball after school',
          predZh: '放學後打籃球',
        },
        {
          subjects: [
            { en: 'My father', zh: '我爸爸' },
            { en: 'She', zh: '她' },
            { en: 'Mr. Chen', zh: '陳先生' },
          ],
          base: 'drink',
          s: 'drinks',
          past: 'drank',
          ing: 'drinking',
          predEn: 'warm milk every morning',
          predZh: '每天早上喝溫牛奶',
        },
        {
          subjects: [
            { en: 'The student', zh: '這位學生' },
            { en: 'Lily', zh: 'Lily' },
            { en: 'He', zh: '他' },
          ],
          base: 'study',
          s: 'studies',
          past: 'studied',
          ing: 'studying',
          predEn: 'English in the library',
          predZh: '在圖書館讀英文',
        },
        {
          subjects: [
            { en: 'My mother', zh: '我媽媽' },
            { en: 'Grandpa', zh: '爺爺' },
          ],
          base: 'watch',
          s: 'watches',
          past: 'watched',
          ing: 'watching',
          predEn: 'the news after dinner',
          predZh: '晚餐後看新聞',
        },
      ];
      const bundle = pick(bundles, rng);
      const subj = pick(bundle.subjects, rng);
      return {
        id: `gram-3ps-${bundle.s}`,
        levelTier: 5,
        question: `${subj.en} _____ ${bundle.predEn}.`,
        options: shuffle([bundle.base, bundle.s, bundle.past, bundle.ing], rng),
        answer: bundle.s,
        translation: `${subj.zh}${bundle.predZh}。`,
        explanation: `主詞「${subj.en}」是第三人稱單數，表示習慣的現在簡單式動詞需加 -s/-es，答案為「${bundle.s}」。`,
      };
    },
  },
  {
    id: 'lv5-present-continuous',
    levelTier: 5,
    topic: '現在進行式 (be + V-ing)',
    generate(rng = Math.random) {
      const items = [
        { q: 'Look! The kids are _____ in the park.', opts: ['run', 'runs', 'running', 'ran'], a: 'running', zh: '看！孩子們正在公園裡奔跑。', exp: 'Look! 與 are 提示動作正在進行，需用現在分詞 running（重複字尾 n）。' },
        { q: 'Be quiet! The baby is _____ now.', opts: ['sleep', 'sleeps', 'sleeping', 'slept'], a: 'sleeping', zh: '安靜！寶寶現在正在睡覺。', exp: 'now 與 is 表示現在進行式，動詞改為 sleeping。' },
        { q: 'She is _____ a letter to her friend right now.', opts: ['write', 'writes', 'writing', 'wrote'], a: 'writing', zh: '她現在正在寫信給朋友。', exp: '字尾不發音的 e 需去 e 加 -ing，故為 writing。' },
        { q: 'We are _____ dinner together at the moment.', opts: ['have', 'has', 'having', 'had'], a: 'having', zh: '我們此刻正在一起吃晚餐。', exp: 'at the moment 與 are 搭配現在分詞 having。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-pc-${item.a}`,
        levelTier: 5,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.6 =================
  {
    id: 'lv6-do-does',
    levelTier: 6,
    topic: '助動詞 Do / Does 疑問句',
    generate(rng = Math.random) {
      const items = [
        { subj: 'you', aux: 'Do', pred: 'enjoy reading comic books', zh: '你喜歡看漫畫書嗎？' },
        { subj: 'she', aux: 'Does', pred: 'practice the violin every evening', zh: '她每天晚上練小提琴嗎？' },
        { subj: 'they', aux: 'Do', pred: 'live near the train station', zh: '他們住在火車站附近嗎？' },
        { subj: 'he', aux: 'Does', pred: 'walk to school with his friends', zh: '他和朋友走路去上學嗎？' },
        { subj: 'your brother', aux: 'Does', pred: 'collect Pokemon cards', zh: '你哥哥有收集寶可夢卡牌嗎？' },
        { subj: 'Tom and Amy', aux: 'Do', pred: 'speak Japanese well', zh: 'Tom 和 Amy 日文說得好嗎？' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-aux-${item.subj.replace(/\s+/g, '-')}`,
        levelTier: 6,
        question: `_____ ${item.subj} ${item.pred}?`,
        options: shuffle(['Do', 'Does', 'Is', 'Are'], rng),
        answer: item.aux,
        translation: item.zh,
        explanation: `一般動詞疑問句使用助動詞 Do/Does；主詞「${item.subj}」${item.aux === 'Does' ? '是第三人稱單數，用 Does' : '為複數或你/我，用 Do'}。`,
      };
    },
  },
  {
    id: 'lv6-comparatives',
    levelTier: 6,
    topic: '形容詞比較級',
    generate(rng = Math.random) {
      const items = [
        { q: 'An elephant is much _____ than a mouse.', opts: ['big', 'bigger', 'biggest', 'more big'], a: 'bigger', zh: '大象比老鼠大得多。', exp: '句中有 than 表比較；單音節短母音形容詞 big 變比較級為 bigger。' },
        { q: 'This story is _____ than the one we read yesterday.', opts: ['interesting', 'more interesting', 'most interesting', 'interestinger'], a: 'more interesting', zh: '這個故事比我們昨天讀的那個更有趣。', exp: '多音節形容詞 interesting 的比較級在前面加 more。' },
        { q: 'Summer in Taiwan is _____ than winter.', opts: ['hot', 'hotter', 'hottest', 'more hot'], a: 'hotter', zh: '台灣的夏天比冬天熱。', exp: 'hot 屬於短母音單音節字，比較級重複字尾 t 加 -er 變 hotter。' },
        { q: 'My English is getting _____ every month.', opts: ['good', 'better', 'best', 'more good'], a: 'better', zh: '我的英文每個月都越來越好。', exp: 'good 是不規則變化，比較級為 better。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-comp-${item.a.replace(/\s+/g, '-')}`,
        levelTier: 6,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.7 =================
  {
    id: 'lv7-past-simple',
    levelTier: 7,
    topic: '過去簡單式不規則動詞',
    generate(rng = Math.random) {
      const items = [
        { q: 'They _____ to the museum last Sunday.', opts: ['go', 'goes', 'went', 'going'], a: 'went', zh: '他們上週日去了博物館。', exp: 'last Sunday 為過去時間副詞，go 的過去式是 went。' },
        { q: 'My mom _____ a chocolate cake for my birthday.', opts: ['make', 'makes', 'made', 'making'], a: 'made', zh: '媽媽為我生日做了一個巧克力蛋糕。', exp: '敘述已發生事件用過去式，make 的過去式為 made。' },
        { q: 'We _____ a shooting star in the sky last night.', opts: ['see', 'sees', 'saw', 'seen'], a: 'saw', zh: '我們昨晚在天空看見一顆流星。', exp: 'last night 提示過去式，see 的過去式為 saw。' },
        { q: 'She _____ a new backpack yesterday afternoon.', opts: ['buy', 'buys', 'bought', 'buying'], a: 'bought', zh: '她昨天下午買了一個新背包。', exp: 'yesterday afternoon 用過去式，buy 的過去式為 bought。' },
        { q: 'He _____ his homework before dinner.', opts: ['finish', 'finishes', 'finished', 'finishing'], a: 'finished', zh: '他在晚餐前完成了作業。', exp: '規則動詞過去式直接加 -ed：finished。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-past-${item.a}`,
        levelTier: 7,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'lv7-future-will',
    levelTier: 7,
    topic: '未來式 will / be going to',
    generate(rng = Math.random) {
      const items = [
        { q: 'Look at those dark clouds! It _____ soon.', opts: ['rains', 'rained', 'is going to rain', 'was raining'], a: 'is going to rain', zh: '看那些烏雲！很快就要下雨了。', exp: '有明顯跡象預測即將發生的事，使用 be going to + 原形動詞。' },
        { q: 'We _____ visit our grandparents next weekend.', opts: ['will', 'did', 'were', 'have'], a: 'will', zh: '我們下週末將會去拜訪祖父母。', exp: 'next weekend 表示未來時間，使用助動詞 will + 原形動詞 visit。' },
        { q: 'I promise I _____ call you when I arrive.', opts: ['will', 'was', 'am', 'did'], a: 'will', zh: '我保證我到了會打電話給你。', exp: '表達承諾（promise）時使用 will。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-fut-${item.a.replace(/\s+/g, '-')}`,
        levelTier: 7,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.8 =================
  {
    id: 'lv8-prepositions',
    levelTier: 8,
    topic: '時間與空間介系詞',
    generate(rng = Math.random) {
      const items = [
        { q: 'Our school trip is _____ October.', a: 'in', opts: ['in', 'on', 'at', 'by'], zh: '我們的校外教學在十月。', exp: '月份與年份前面使用介系詞 in。' },
        { q: 'The concert starts _____ 7:30 p.m.', a: 'at', opts: ['in', 'on', 'at', 'for'], zh: '音樂會在晚上七點半開始。', exp: '精確的時刻（幾點幾分）前面使用 at。' },
        { q: 'We have a science quiz _____ Monday morning.', a: 'on', opts: ['in', 'on', 'at', 'by'], zh: '我們星期一早上有自然小考。', exp: '特定日期或星期幾的早晚使用 on。' },
        { q: 'Many students go to school _____ MRT.', a: 'by', opts: ['in', 'on', 'at', 'by'], zh: '許多學生搭捷運去上學。', exp: '「by + 交通工具（不加冠詞）」表示搭乘方式。' },
        { q: 'The café is right _____ the bookstore and the bank.', a: 'between', opts: ['between', 'among', 'under', 'through'], zh: '咖啡店就在書店和銀行之間。', exp: '兩者之間使用 between A and B。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-prep-${item.a}`,
        levelTier: 8,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'lv8-conjunctions',
    levelTier: 8,
    topic: '對等與從屬連接詞',
    generate(rng = Math.random) {
      const items = [
        { q: '_____ it was raining heavily, they still finished the race.', opts: ['Although', 'Because', 'So', 'And'], a: 'Although', zh: '雖然下著大雨，他們仍然完成了比賽。', exp: '前後語意轉折（「雖然…但是…」），英文中不可與 but 連用，填 Although。' },
        { q: 'She stayed home _____ she had a high fever.', opts: ['because', 'although', 'but', 'unless'], a: 'because', zh: '她待在家裡，因為她發高燒。', exp: '後方引導原因子句，使用 because。' },
        { q: 'Hurry up, _____ we will miss the last train.', opts: ['or', 'and', 'so', 'because'], a: 'or', zh: '快一點，否則我們會錯過末班車。', exp: '祈使句 + or + 句子 表示「否則…」。' },
        { q: 'You cannot play video games _____ you finish your homework.', opts: ['until', 'because', 'so', 'while'], a: 'until', zh: '直到你寫完功課前，都不能玩電動。', exp: 'not ... until 表示「直到…才…」。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-conj-${item.a.toLowerCase()}`,
        levelTier: 8,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.9 =================
  {
    id: 'lv9-present-perfect',
    levelTier: 9,
    topic: '現在完成式 (have/has + p.p.)',
    generate(rng = Math.random) {
      const items = [
        { q: 'She _____ in Taipei for more than five years.', opts: ['lives', 'lived', 'has lived', 'is living'], a: 'has lived', zh: '她已經在台北住了超過五年。', exp: 'for + 一段時間 表示從過去持續到現在，用現在完成式 has lived。' },
        { q: 'We _____ known each other since elementary school.', opts: ['have', 'has', 'are', 'were'], a: 'have', zh: '我們從國小就認識彼此了。', exp: 'since + 過去時間點 搭配現在完成式；主詞 We 用 have。' },
        { q: 'Have you ever _____ to Hokkaido in winter?', opts: ['go', 'went', 'been', 'going'], a: 'been', zh: '你曾經在冬天去過北海道嗎？', exp: 'have been to 表示「曾經去過（且已回來）」。' },
        { q: 'He has already _____ the entire novel.', opts: ['read', 'reads', 'reading', 'to read'], a: 'read', zh: '他已經讀完整本小說了。', exp: 'has already 後接過去分詞，read 的三態同形（發音 /rɛd/）。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-pp-${item.a.replace(/\s+/g, '-')}`,
        levelTier: 9,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'lv9-passive-voice',
    levelTier: 9,
    topic: '被動語態 (be + p.p.)',
    generate(rng = Math.random) {
      const items = [
        { q: 'This ancient bridge _____ over two hundred years ago.', opts: ['built', 'was built', 'is building', 'has built'], a: 'was built', zh: '這座古橋是在兩百多年前建造的。', exp: '橋是被建造的，且時間是過去（ago），用過去被動 was built。' },
        { q: 'English _____ in many countries around the world.', opts: ['speaks', 'is spoken', 'spoke', 'speaking'], a: 'is spoken', zh: '世界上許多國家都說英語。', exp: '事實陳述＋被動語意，用現在被動 is spoken。' },
        { q: 'The classroom _____ by the students every afternoon.', opts: ['cleans', 'is cleaned', 'cleaned', 'is cleaning'], a: 'is cleaned', zh: '教室每天下午都由學生打掃。', exp: 'every afternoon 表習慣，主詞教室是被打掃，故用 is cleaned。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-pass-${item.a.replace(/\s+/g, '-')}`,
        levelTier: 9,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.10 =================
  {
    id: 'lv10-relative-clauses',
    levelTier: 10,
    topic: '關係代名詞子句',
    generate(rng = Math.random) {
      const items = [
        { q: 'The scientist _____ discovered this species won a prize.', opts: ['who', 'which', 'whose', 'where'], a: 'who', zh: '發現這個物種的科學家獲得了獎項。', exp: '先行詞為人（scientist）且在子句當主詞，使用 who。' },
        { q: 'The notebook _____ I left on the desk belongs to Kevin.', opts: ['which', 'who', 'whose', 'whom'], a: 'which', zh: '我留在桌上的那本筆記本是 Kevin 的。', exp: '先行詞為物（notebook），使用 which（或 that）。' },
        { q: 'I know a girl _____ mother is a famous pianist.', opts: ['whose', 'who', 'which', 'that'], a: 'whose', zh: '我認識一個女孩，她的媽媽是知名鋼琴家。', exp: '後方接名詞 mother 表所有格「…的」，使用 whose。' },
        { q: 'This is the town _____ my grandfather grew up.', opts: ['where', 'which', 'who', 'whose'], a: 'where', zh: '這就是我祖父長大的小鎮。', exp: '先行詞為地點且子句結構完整（in the town），使用關係副詞 where。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-rel-${item.a}`,
        levelTier: 10,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'lv10-conditionals',
    levelTier: 10,
    topic: '條件句與假設語氣',
    generate(rng = Math.random) {
      const items = [
        { q: 'If it _____ tomorrow, we will hold the picnic indoors.', opts: ['rains', 'will rain', 'rained', 'is raining'], a: 'rains', zh: '如果明天下雨，我們就在室內野餐。', exp: '真實條件句的 If 子句用現在簡單式代替未來式，填 rains。' },
        { q: 'If I _____ a bird, I would fly across the ocean.', opts: ['were', 'am', 'will be', 'have been'], a: 'were', zh: '如果我是一隻鳥，我會飛越大海。', exp: '與現在事實相反的假設語氣，be 動詞一律用 were。' },
        { q: 'She would buy that camera if she _____ enough money.', opts: ['had', 'has', 'will have', 'having'], a: 'had', zh: '如果她有足夠的錢，她就會買那台相機。', exp: '與現在事實相反的條件句：If + 過去式，主句用 would + 原形動詞。' },
      ];
      const item = pick(items, rng);
      return {
        id: `gram-cond-${item.a}`,
        levelTier: 10,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
];

export function generateGrammarQuestion(
  levelTier: number,
  rng: () => number = Math.random,
): GrammarQuestionRaw | null {
  const candidates = GRAMMAR_TEMPLATES.filter((t) => t.levelTier === levelTier);
  if (candidates.length === 0) return null;
  const tpl = pick(candidates, rng);
  return tpl.generate(rng);
}
