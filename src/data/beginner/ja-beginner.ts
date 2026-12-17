import type { BeginnerItem, BeginnerLesson } from '../../languages/types';

// 完整 46 個平假名清音（含對應片假名、羅馬拼音、字源記憶口訣與代表字）
const RAW_KANA_46: ReadonlyArray<
  readonly [string, string, string, string, string, string, string]
> = [
  ['あ', 'ア', 'a', '源自「安」字草書', 'あさ', '早上', 'あ行'],
  ['い', 'イ', 'i', '源自「以」字左右兩筆', 'いぬ', '狗', 'あ行'],
  ['う', 'ウ', 'u', '嘴型扁平不嘟嘴唸 u', 'うみ', '大海', 'あ行'],
  ['え', 'エ', 'e', '源自「衣」字草書', 'えき', '車站', 'あ行'],
  ['お', 'オ', 'o', '源自「於」字，像打高爾夫', 'おちゃ', '茶', 'あ行'],

  ['か', 'カ', 'ka', '源自「加」字，加一點', 'かさ', '雨傘', 'か行'],
  ['き', 'キ', 'ki', '像一把鑰匙 key', 'きって', '郵票', 'か行'],
  ['く', 'ク', 'ku', '像小鳥張嘴哭哭 <', 'くも', '雲', 'か行'],
  ['け', 'ケ', 'ke', '源自「計」字草書', 'けさ', '今早', 'か行'],
  ['こ', 'コ', 'ko', '上下兩條平行弧線', 'こども', '小孩', 'か行'],

  ['さ', 'サ', 'sa', '像向左微笑的臉', 'さくら', '櫻花', 'さ行'],
  ['し', 'シ', 'shi', '像釣魚鉤，唸「西」', 'しろ', '白色', 'さ行'],
  ['す', 'ス', 'su', '中間打個圈再往下', 'すし', '壽司', 'さ行'],
  ['せ', 'セ', 'se', '源自「世」字（世界）', 'せかい', '世界', 'さ行'],
  ['そ', 'ソ', 'so', '像縫衣針一筆畫下來', 'そら', '天空', 'さ行'],

  ['た', 'タ', 'ta', '源自「太」字左邊加こ', 'たまご', '雞蛋', 'た行'],
  ['ち', 'チ', 'chi', '長得像數字 5，唸「七」', 'ちず', '地圖', 'た行'],
  ['つ', 'ツ', 'tsu', '像一朵海浪，唸「次」', 'つき', '月亮', 'た行'],
  ['て', 'テ', 'te', '源自「天」字草書', 'てがみ', '信', 'た行'],
  ['と', 'ト', 'to', '像一根腳趾頭 toe', 'とり', '鳥', 'た行'],

  ['な', 'ナ', 'na', '源自「奈」字草書', 'なつ', '夏天', 'な行'],
  ['に', 'ニ', 'ni', '源自「仁」字，二（に）', 'にく', '肉', 'な行'],
  ['ぬ', 'ヌ', 'nu', '源自「奴」，結尾繞圈', 'ぬの', '布', 'な行'],
  ['ね', 'ネ', 'ne', '像捲尾巴的貓 neko', 'ねこ', '貓', 'な行'],
  ['の', 'ノ', 'no', '像禁止符號 🚫 no', 'のみもの', '飲料', 'な行'],

  ['は', 'ハ', 'ha', '源自「波」字，右邊繞圈', 'はな', '花', 'は行'],
  ['ひ', 'ヒ', 'hi', '像張嘴笑嘻嘻 hi', 'ひと', '人', 'は行'],
  ['ふ', 'フ', 'fu', '雙唇輕吹氣，不咬唇', 'ふゆ', '冬天', 'は行'],
  ['へ', 'ヘ', 'he', '平片假名幾乎長一樣，像山坡', 'へや', '房間', 'は行'],
  ['ほ', 'ホ', 'ho', '比 は 多上面一橫', 'ほし', '星星', 'は行'],

  ['ま', 'マ', 'ma', '兩橫加一豎繞圈', 'まど', '窗戶', 'ま行'],
  ['み', 'ミ', 'mi', '長得像 21 歲的我 me', 'みず', '水', 'ま行'],
  ['む', 'ム', 'mu', '像一頭乳牛 moo', 'むし', '昆蟲', 'ま行'],
  ['め', 'メ', 'me', '比 ぬ 少最後一個小圈', 'めがね', '眼鏡', 'ま行'],
  ['も', 'モ', 'mo', '源自「毛」字，多釣魚鉤', 'もり', '森林', 'ま行'],

  ['や', 'ヤ', 'ya', '源自「也」字草書', 'やま', '山', 'や行'],
  ['ゆ', 'ユ', 'yu', '像一條圓圓的小魚', 'ゆき', '雪', 'や行'],
  ['よ', 'ヨ', 'yo', '像音符或溜溜球 yo-yo', 'よる', '夜晚', 'や行'],

  ['ら', 'ラ', 'ra', '唸輕彈舌 la，像 5 戴帽', 'らいねん', '明年', 'ら行'],
  ['り', 'リ', 'ri', '源自「利」字右偏旁', 'りんご', '蘋果', 'ら行'],
  ['る', 'ル', 'ru', '結尾有個圓圈（對比 ろ）', 'るす', '不在家', 'ら行'],
  ['れ', 'レ', 're', '結尾向外勾出', 'れきし', '歷史', 'ら行'],
  ['ろ', 'ロ', 'ro', '長得像數字 3，結尾沒圈', 'ろく', '六', 'ら行'],

  ['わ', 'ワ', 'wa', '左豎配大弧線，對比 れ/ね', 'わたし', '我', 'わ行'],
  ['を', 'ヲ', 'wo/o', '現代多作受詞助詞，唸 o', 'みずをのむ', '喝水', 'わ行'],
  ['ん', 'ン', 'n', '撥音，永遠不出現在字首', 'ほん', '書本', 'わ行'],
];

const JA_HIRAGANA_ITEMS: readonly BeginnerItem[] = RAW_KANA_46.map(
  ([hira, kata, romaji, tip, sampleWord, sampleMeaning, group], idx) => ({
    id: `ja-hira-${idx + 1}`,
    symbol: hira,
    secondary: kata,
    reading: romaji,
    tip,
    speakText: hira,
    sampleWord,
    sampleMeaning,
    group,
  }),
);

const JA_KATAKANA_ITEMS: readonly BeginnerItem[] = RAW_KANA_46.map(
  ([hira, kata, romaji, tip, sampleWord, sampleMeaning, group], idx) => ({
    id: `ja-kata-${idx + 1}`,
    symbol: kata,
    secondary: hira,
    reading: romaji,
    tip: `對應平假名「${hira}」，多用於外來語；${tip}`,
    speakText: kata,
    sampleWord,
    sampleMeaning,
    group,
  }),
);

const JA_VOICED_RULES: readonly BeginnerItem[] = [
  { id: 'ja-vr-1', symbol: 'が・ぎ・ぐ・げ・ご', reading: 'ga–go', tip: 'か行加兩點（濁點 ゛）變 g 音', speakText: 'がっこう', sampleWord: 'がっこう', sampleMeaning: '學校', group: '濁音・半濁音' },
  { id: 'ja-vr-2', symbol: 'ざ・じ・ず・ぜ・ぞ', reading: 'za–zo', tip: 'さ行加濁點變 z/j 音', speakText: 'じかん', sampleWord: 'じかん', sampleMeaning: '時間', group: '濁音・半濁音' },
  { id: 'ja-vr-3', symbol: 'だ・ぢ・づ・で・ど', reading: 'da–do', tip: 'た行加濁點變 d 音（ぢ/づ少見）', speakText: 'でんわ', sampleWord: 'でんわ', sampleMeaning: '電話', group: '濁音・半濁音' },
  { id: 'ja-vr-4', symbol: 'ば・び・ぶ・べ・ぼ', reading: 'ba–bo', tip: 'は行加兩點變 b 音', speakText: 'ばんごはん', sampleWord: 'ばんごはん', sampleMeaning: '晚餐', group: '濁音・半濁音' },
  { id: 'ja-vr-5', symbol: 'ぱ・ぴ・ぷ・ぺ・ぽ', reading: 'pa–po', tip: 'は行加小圓圈（半濁點 ゜）變 p 音', speakText: 'パン', sampleWord: 'パン', sampleMeaning: '麵包', group: '濁音・半濁音' },
  { id: 'ja-vr-6', symbol: 'きゃ・きゅ・きょ', reading: 'kya/kyu/kyo', tip: 'い段假名＋小寫 ゃ/ゅ/ょ 合成一拍', speakText: 'きょう', sampleWord: 'きょう', sampleMeaning: '今天', group: '拗音' },
  { id: 'ja-vr-7', symbol: 'しゃ・しゅ・しょ', reading: 'sha/shu/sho', tip: 'し＋小寫 ゃ/ゅ/ょ', speakText: 'しゃしん', sampleWord: 'しゃしん', sampleMeaning: '照片', group: '拗音' },
  { id: 'ja-vr-8', symbol: 'ちゃ・ちゅ・ちょ', reading: 'cha/chu/cho', tip: 'ち＋小寫 ゃ/ゅ/ょ', speakText: 'おちゃ', sampleWord: 'おちゃ', sampleMeaning: '茶', group: '拗音' },
  { id: 'ja-vr-9', symbol: 'じゃ・じゅ・じょ', reading: 'ja/ju/jo', tip: '濁音 じ＋小寫 ゃ/ゅ/ょ', speakText: 'じゅうしょ', sampleWord: 'じゅうしょ', sampleMeaning: '住址', group: '拗音' },
  { id: 'ja-vr-10', symbol: 'っ（促音）', reading: '停頓一拍', tip: '小寫 っ 不發音，短暫憋氣停一拍再唸下一字', speakText: 'きっぷ', sampleWord: 'きっぷ', sampleMeaning: '車票', group: '特殊節拍' },
  { id: 'ja-vr-11', symbol: 'ー（長音）', reading: '拉長一拍', tip: '片假名長音符「ー」將前一母音拉長為兩拍', speakText: 'コーヒー', sampleWord: 'コーヒー', sampleMeaning: '咖啡', group: '特殊節拍' },
  { id: 'ja-vr-12', symbol: 'おう / えい', reading: 'ō / ē', tip: '平假名 お段＋う、え段＋い 通常唸成長母音', speakText: 'せんせい', sampleWord: 'せんせい', sampleMeaning: '老師', group: '特殊節拍' },
];

const JA_SURVIVAL_ITEMS: readonly BeginnerItem[] = [
  ['おはようございます', 'ohayō gozaimasu', '禮貌早安（對熟人可只說 おはよう）', '早安'],
  ['こんにちは', 'konnichiwa', '白天的標準打招呼（は 唸 wa）', '你好'],
  ['こんばんは', 'konbanwa', '傍晚後的問候語', '晚安（見面）'],
  ['ありがとうございます', 'arigatō gozaimasu', '禮貌致謝，日旅最常用句', '非常感謝'],
  ['すみません', 'sumimasen', '借過、道歉、叫店員三用神句', '不好意思／請問'],
  ['ごめんなさい', 'gomen nasai', '真誠向人道歉時使用', '對不起'],
  ['はい / いいえ', 'hai / iie', '肯定「是」與否定「不是」', '是／不是'],
  ['お願いします', 'onegaishimasu', '點餐或請對方幫忙時必用', '拜託您了／請給我'],
  ['いくらですか', 'ikura desu ka', '購物詢問價格', '請問多少錢？'],
  ['これをください', 'kore o kudasai', '指著菜單或商品點單', '請給我這個'],
  ['トイレはどこですか', 'toire wa doko desu ka', '詢問洗手間位置', '請問洗手間在哪？'],
  ['はじめまして', 'hajimemashite', '初次見面自我介紹起手句', '初次見面'],
  ['よろしくお願いします', 'yoroshiku onegaishimasu', '自我介紹結尾定番句', '請多多指教'],
  ['いただきます', 'itadakimasu', '開動前雙手合十說的感恩語', '我要開動了'],
  ['ごちそうさまでした', 'gochisōsama deshita', '用餐結束向店家致謝', '謝謝款待'],
  ['わかりました', 'wakarimashita', '表示聽懂或收到訊息', '我知道了'],
  ['もういちどお願いします', 'mō ichido onegaishimasu', '沒聽清楚請對方再說一次', '請再說一次'],
  ['大丈夫です', 'daijōbu desu', '表示沒關係、沒問題，也可婉拒袋子', '沒問題／不用了'],
  ['さようなら', 'sayōnara', '正式道別（日常常用 またね）', '再見'],
  ['いち・に・さん・よん・ご', 'ichi, ni, san, yon, go', '日語基礎數字 1 到 5', '一、二、三、四、五'],
].map(([phrase, reading, tip, meaning], idx) => ({
  id: `ja-surv-${idx + 1}`,
  symbol: phrase!,
  reading: reading!,
  tip: tip!,
  speakText: phrase!,
  sampleWord: phrase!,
  sampleMeaning: meaning!,
  group: idx < 10 ? '基礎挨拶' : '旅日實用句',
}));

export const JA_BEGINNER_LESSONS: readonly BeginnerLesson[] = [
  {
    id: 'ja-beg-1',
    title: '平假名 46 音互動表',
    subtitle: 'あ行～わ行完整清音矩陣，點擊即聽標準日語發音與字源口訣',
    kind: 'script-grid',
    items: JA_HIRAGANA_ITEMS,
    xpReward: 30,
    coinReward: 25,
  },
  {
    id: 'ja-beg-2',
    title: '片假名 46 音對照表',
    subtitle: '專攻外來語片假名，每張卡片同步對照平假名強化記憶',
    kind: 'script-grid',
    items: JA_KATAKANA_ITEMS,
    xpReward: 30,
    coinReward: 25,
  },
  {
    id: 'ja-beg-3',
    title: '濁音・拗音・促音・長音',
    subtitle: '一次打通日語所有變音規則與拍數節奏',
    kind: 'phonics-rules',
    items: JA_VOICED_RULES,
    xpReward: 30,
    coinReward: 25,
  },
  {
    id: 'ja-beg-4',
    title: '零基礎生存日語 20 句',
    subtitle: '從挨拶問候到日本點餐購物，零基礎馬上能開口',
    kind: 'survival-phrases',
    items: JA_SURVIVAL_ITEMS,
    xpReward: 35,
    coinReward: 30,
  },
];
