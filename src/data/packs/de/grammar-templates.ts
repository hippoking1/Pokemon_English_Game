import type { GrammarTemplate } from '../grammar-templates';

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
 * 德語語意綁定（Semantic Collocation）動態文法模板引擎
 * 涵蓋 Lv.3 ~ Lv.10，共 10 組核心德語文法模板，確保每題皆回傳 4 個不重複隨機選項與繁體中文翻譯解析。
 */
export const DE_GRAMMAR_TEMPLATES: readonly GrammarTemplate[] = [
  // ================= Lv.3 =================
  {
    id: 'de-lv3-articles',
    levelTier: 3,
    topic: '定冠詞 der / die / das',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'bahnhof',
          q: '_____ Bahnhof liegt direkt im Stadtzentrum.',
          opts: ['Der', 'Die', 'Das', 'Den'],
          a: 'Der',
          zh: '火車站就位在市中心。',
          exp: 'Bahnhof 為陽性名詞（der Bahnhof），在此作主詞第一格（Nominativ），故填 Der。',
        },
        {
          id: 'universitaet',
          q: '_____ Universität bietet viele internationale Kurse an.',
          opts: ['Die', 'Der', 'Das', 'Dem'],
          a: 'Die',
          zh: '這所大學提供許多國際課程。',
          exp: '以 -tät 結尾的名詞幾乎皆為陰性（die Universität），作主詞第一格填 Die。',
        },
        {
          id: 'museum',
          q: '_____ Museum öffnet am Sonntag erst um zehn Uhr.',
          opts: ['Das', 'Der', 'Die', 'Den'],
          a: 'Das',
          zh: '博物館在星期天早上十點才開門。',
          exp: '以 -um 結尾的外來名詞多為中性（das Museum），作主詞第一格填 Das。',
        },
        {
          id: 'zeitung',
          q: '_____ Zeitung liegt heute Morgen schon auf dem Küchentisch.',
          opts: ['Die', 'Der', 'Das', 'Des'],
          a: 'Die',
          zh: '報紙今天早上已經放在餐桌上了。',
          exp: '以 -ung 結尾的名詞一律為陰性（die Zeitung），主詞第一格填 Die。',
        },
        {
          id: 'maedchen',
          q: '_____ Mädchen lernt seit zwei Jahren begeistert Geige.',
          opts: ['Das', 'Die', 'Der', 'Dem'],
          a: 'Das',
          zh: '那位女孩兩年來一直興致勃勃地學小提琴。',
          exp: '以縮小後綴 -chen 結尾的名詞一律為中性（das Mädchen），故填 Das。',
        },
        {
          id: 'klima',
          q: '_____ Klima in den Alpen verändert sich spürbar.',
          opts: ['Das', 'Der', 'Die', 'Den'],
          a: 'Das',
          zh: '阿爾卑斯山區的氣候正明顯改變。',
          exp: 'Klima 為中性名詞（das Klima），在此作主詞第一格填 Das。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-art-${item.id}`,
        levelTier: 3,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'de-lv3-sein-haben',
    levelTier: 3,
    topic: '動詞 sein / haben 現在式變化',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'ich-bin',
          q: 'Ich _____ heute zum ersten Mal in München.',
          opts: ['bin', 'bist', 'ist', 'habe'],
          a: 'bin',
          zh: '我今天是第一次來到慕尼黑。',
          exp: '表示「身在某地／狀態」用 sein；主詞 ich 對應變化為 bin。',
        },
        {
          id: 'du-hast',
          q: '_____ du am Nachmittag Zeit für einen Kaffee?',
          opts: ['Hast', 'Bist', 'Habt', 'Hat'],
          a: 'Hast',
          zh: '你下午有時間一起喝杯咖啡嗎？',
          exp: '「有時間」為 Zeit haben；主詞 du 對應第二人稱單數變化為 hast。',
        },
        {
          id: 'wir-sind',
          q: 'Wir _____ sehr froh über das gute Prüfungsergebnis.',
          opts: ['sind', 'seid', 'haben', 'ist'],
          a: 'sind',
          zh: '我們對這次良好的考試成績感到非常高興。',
          exp: '形容詞 froh 搭配 sein 表示狀態；主詞 wir 對應變化為 sind。',
        },
        {
          id: 'ihr-habt',
          q: 'Ihr _____ eine wirklich schöne Wohnung in der Altstadt.',
          opts: ['habt', 'seid', 'haben', 'hat'],
          a: 'habt',
          zh: '你們在舊城區有一間非常漂亮的公寓。',
          exp: '表示「擁有」使用 haben；主詞 ihr（你們）對應變化為 habt。',
        },
        {
          id: 'er-hat',
          q: 'Mein Bruder _____ morgen ein wichtiges Vorstellungsgespräch.',
          opts: ['hat', 'ist', 'haben', 'hast'],
          a: 'hat',
          zh: '我哥哥明天有一場重要的求職面試。',
          exp: '表示「有面試」用 haben；第三人稱單數 Mein Bruder 對應 hat。',
        },
        {
          id: 'sie-sind',
          q: 'Die Studierenden _____ bereits im Hörsaal.',
          opts: ['sind', 'haben', 'ist', 'seid'],
          a: 'sind',
          zh: '大學生們已經在階梯教室裡了。',
          exp: '表示位置狀態使用 sein；複數主詞 Die Studierenden 對應 sind。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-sh-${item.id}`,
        levelTier: 3,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },

  // ================= Lv.4 =================
  {
    id: 'de-lv4-akkusativ-dativ',
    levelTier: 4,
    topic: '第四格 Akkusativ 與第三格 Dativ',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'helfen-dat',
          q: 'Anna hilft _____ neuen Kollegen bei der Anmeldung.',
          opts: ['dem', 'den', 'der', 'das'],
          a: 'dem',
          zh: '安娜協助這位新男同事辦理註冊手續。',
          exp: '動詞 helfen 固定支配第三格（Dativ）；陽性名詞 Kollege 的第三格定冠詞為 dem。',
        },
        {
          id: 'kaufen-akk',
          q: 'Ich kaufe heute _____ warmen Mantel für den Winter.',
          opts: ['einen', 'einem', 'ein', 'einer'],
          a: 'einen',
          zh: '我今天要買一件保暖大衣過冬。',
          exp: 'kaufen 支配直接受詞第四格（Akkusativ）；陽性 der Mantel 的第四格不定冠詞為 einen。',
        },
        {
          id: 'danken-dat',
          q: 'Wir danken _____ Lehrerin für die geduldige Erklärung.',
          opts: ['der', 'die', 'dem', 'den'],
          a: 'der',
          zh: '我們感謝女老師耐心的講解。',
          exp: '動詞 danken 支配第三格（Dativ）；陰性 die Lehrerin 的第三格定冠詞變為 der。',
        },
        {
          id: 'gehoeren-dat',
          q: 'Dieser blaue Rucksack gehört _____ Kind dort drüben.',
          opts: ['dem', 'das', 'den', 'der'],
          a: 'dem',
          zh: '這個藍色背包屬於那邊的那位孩子。',
          exp: '動詞 gehören（屬於）固定搭配第三格（Dativ）；中性 das Kind 的第三格為 dem。',
        },
        {
          id: 'suchen-akk',
          q: 'Seit zehn Minuten suche ich _____ Schlüssel für das Fahrrad.',
          opts: ['den', 'dem', 'der', 'des'],
          a: 'den',
          zh: '我已經找腳踏車鑰匙找了十分鐘。',
          exp: 'suchen（尋找）支配第四格（Akkusativ）；陽性 der Schlüssel 的第四格定冠詞為 den。',
        },
        {
          id: 'gefallen-dat',
          q: 'Der neue Dokumentarfilm gefällt _____ Besuchern sehr gut.',
          opts: ['den', 'die', 'dem', 'der'],
          a: 'den',
          zh: '觀眾們非常喜歡這部新的紀錄片。',
          exp: 'gefallen（令…喜歡）支配第三格（Dativ）；複數名詞 die Besucher 第三格冠詞為 den（且名詞字尾加 -n）。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-kasus-${item.id}`,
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
    id: 'de-lv5-modalverben',
    levelTier: 5,
    topic: '情態助動詞 Modalverben',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'duerfen-nicht',
          q: 'Im gesamten Krankenhaus _____ man nicht rauchen.',
          opts: ['darf', 'muss', 'will', 'kann'],
          a: 'darf',
          zh: '整間醫院內都禁止吸菸。',
          exp: '表達「禁止／不被允許（nicht dürfen）」使用 darf（第三人稱單數 man）。',
        },
        {
          id: 'koennen-sprechen',
          q: 'Meine Großmutter _____ fließend Deutsch und Französisch sprechen.',
          opts: ['kann', 'darf', 'soll', 'muss'],
          a: 'kann',
          zh: '我祖母能流利地說德語和法語。',
          exp: '表達具備某種能力（會／能夠）使用 können；單數主詞對應 kann。',
        },
        {
          id: 'muessen-abgeben',
          q: 'Wir _____ die Hausarbeit spätestens am Montag abgeben.',
          opts: ['müssen', 'dürfen', 'mögen', 'möchten'],
          a: 'müssen',
          zh: '我們最遲必須在星期一繳交作業。',
          exp: '表達客觀必要性「必須」使用 müssen；主詞 wir 對應 müssen。',
        },
        {
          id: 'sollen-arzt',
          q: 'Der Arzt sagt, ich _____ viel Wasser trinken und mich ausruhen.',
          opts: ['soll', 'darf', 'mag', 'kann'],
          a: 'soll',
          zh: '醫生說我應該多喝水並好好休息。',
          exp: '轉述他人建議或指示「應該」使用 sollen；主詞 ich 對應 soll。',
        },
        {
          id: 'moechten-bestellen',
          q: 'Entschuldigung, ich _____ gern eine Tasse Pfefferminztee bestellen.',
          opts: ['möchte', 'muss', 'darf', 'soll'],
          a: 'möchte',
          zh: '不好意思，我想點一杯薄荷茶。',
          exp: '餐廳點餐時禮貌表達「想要」固定使用 möchten；主詞 ich 對應 möchte。',
        },
        {
          id: 'wollen-reisen',
          q: 'Nächsten Sommer _____ Lukas mit dem Zug durch Österreich reisen.',
          opts: ['will', 'darf', 'soll', 'muss'],
          a: 'will',
          zh: '明年夏天盧卡斯打算搭火車暢遊奧地利。',
          exp: '表達個人強烈意願與計畫「想要／打算」使用 wollen；第三人稱單數為 will。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-modal-${item.id}`,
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
    id: 'de-lv6-wechselpraepositionen',
    levelTier: 6,
    topic: '靜三動四雙向介系詞 Wechselpräpositionen',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'legen-akk',
          q: 'Bitte leg das neue Wörterbuch auf _____ Schreibtisch.',
          opts: ['den', 'dem', 'der', 'des'],
          a: 'den',
          zh: '請把這本新字典放到書桌上。',
          exp: 'legen 表示方向移動（Wohin? 放到哪裡），雙向介系詞 auf 後接第四格；陽性 der Schreibtisch 變為 den。',
        },
        {
          id: 'liegen-dat',
          q: 'Das neue Wörterbuch liegt schon auf _____ Schreibtisch.',
          opts: ['dem', 'den', 'der', 'das'],
          a: 'dem',
          zh: '那本新字典已經放在書桌上了。',
          exp: 'liegen 表示靜止位置（Wo? 在哪裡），雙向介系詞 auf 後接第三格；陽性 der Schreibtisch 變為 dem。',
        },
        {
          id: 'haengen-akk',
          q: 'Wir hängen das bunte Gemälde an _____ Wand im Wohnzimmer.',
          opts: ['die', 'der', 'den', 'dem'],
          a: 'die',
          zh: '我們把這幅色彩繽紛的畫掛到客廳牆上。',
          exp: 'hängen（掛上去）表方向移動（Wohin?），接第四格；陰性 die Wand 第四格仍為 die。',
        },
        {
          id: 'haengen-dat',
          q: 'Das bunte Gemälde hängt seit gestern an _____ Wand im Wohnzimmer.',
          opts: ['der', 'die', 'den', 'das'],
          a: 'der',
          zh: '那幅色彩繽紛的畫從昨天起就掛在客廳牆上。',
          exp: 'hängen（掛著）表靜止狀態（Wo?），接第三格；陰性 die Wand 第三格變為 der。',
        },
        {
          id: 'gehen-akk',
          q: 'Am Samstagabend gehen wir gemeinsam in _____ Kino.',
          opts: ['das', 'dem', 'den', 'der'],
          a: 'das',
          zh: '星期六晚上我們一起去電影院。',
          exp: 'gehen 表方向移動（Wohin?），介系詞 in 接第四格；中性 das Kino 第四格為 das（口語常縮寫成 ins）。',
        },
        {
          id: 'sitzen-dat',
          q: 'Die Kinder sitzen ganz ruhig in _____ kleinen Bibliothek.',
          opts: ['der', 'die', 'dem', 'den'],
          a: 'der',
          zh: '孩子們非常安靜地坐在小圖書館裡。',
          exp: 'sitzen 表靜止位置（Wo?），介系詞 in 接第三格；陰性 die Bibliothek 第三格為 der。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-wech-${item.id}`,
        levelTier: 6,
        question: item.q,
        options: shuffle(item.opts, rng),
        answer: item.a,
        translation: item.zh,
        explanation: item.exp,
      };
    },
  },
  {
    id: 'de-lv6-perfekt',
    levelTier: 6,
    topic: '現在完成式 Perfekt（haben / sein）',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'fahren-sein',
          q: 'Am Wochenende _____ wir mit dem Regionalzug nach Hamburg gefahren.',
          opts: ['sind', 'haben', 'waren', 'werden'],
          a: 'sind',
          zh: '週末我們搭區域列車去了漢堡。',
          exp: 'fahren 表示位置移動，完成式助動詞須使用 sein；主詞 wir 對應 sind。',
        },
        {
          id: 'schreiben-haben',
          q: 'Ich _____ gestern eine ausführliche E-Mail an die Redaktion geschrieben.',
          opts: ['habe', 'bin', 'hatte', 'werde'],
          a: 'habe',
          zh: '我昨天寫了一封詳細的電子郵件給編輯部。',
          exp: 'schreiben 為及物動作動詞，完成式助動詞使用 haben；主詞 ich 對應 habe。',
        },
        {
          id: 'bleiben-sein',
          q: 'Wegen des starken Regens _____ die ganze Gruppe im Hotel geblieben.',
          opts: ['ist', 'hat', 'war', 'wird'],
          a: 'ist',
          zh: '因為下大雨，整個團隊都留在飯店裡。',
          exp: 'bleiben（停留）是少數雖無移動但固定搭配 sein 構成完成式的動詞，故填 ist。',
        },
        {
          id: 'einladen-pp',
          q: 'Meine Nachbarn haben uns zum Abendessen _____.',
          opts: ['eingeladen', 'geeinladen', 'einladen', 'luden ein'],
          a: 'eingeladen',
          zh: '我的鄰居邀請我們共進晚餐。',
          exp: '可分動詞 einladen 的過去分詞將 -ge- 置於前綴與詞幹之間：eingeladen。',
        },
        {
          id: 'verstehen-pp',
          q: 'Hast du den komplizierten Vortrag über Klimapolitik gut _____?',
          opts: ['verstanden', 'geverstanden', 'versteht', 'verstehen'],
          a: 'verstanden',
          zh: '你聽懂那場關於氣候政策的複雜演講了嗎？',
          exp: '不可分前綴 ver- 開頭的動詞（verstehen）構成過去分詞時不加 ge-，答案為 verstanden。',
        },
        {
          id: 'aufstehen-sein',
          q: 'Heute Morgen _____ ich schon um halb sechs aufgestanden.',
          opts: ['bin', 'habe', 'war', 'werde'],
          a: 'bin',
          zh: '今天早上我五點半就起床了。',
          exp: 'aufstehen 表示狀態改變（從躺到起），完成式助動詞搭配 sein，主詞 ich 用 bin。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-perf-${item.id}`,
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
    id: 'de-lv7-nebensatz-wortstellung',
    levelTier: 7,
    topic: '從屬子句（weil / dass / obwohl 動詞置尾）',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'weil-end',
          q: 'Wir verschieben die Besprechung, weil zwei Kollegen heute krank _____.',
          opts: ['sind', 'haben', 'sein', 'waren wir'],
          a: 'sind',
          zh: '我們延期這場會議，因為兩位同事今天生病了。',
          exp: '從屬連接詞 weil 引導子句時，變化後的動詞必須放在句尾（Verb-Endstellung），故填 sind。',
        },
        {
          id: 'obwohl-conj',
          q: '_____ die Verhandlungen sehr schwierig waren, fanden beide Seiten einen Kompromiss.',
          opts: ['Obwohl', 'Weil', 'Dass', 'Denn'],
          a: 'Obwohl',
          zh: '雖然談判非常艱難，雙方仍然找到了折衷方案。',
          exp: '前後語意為讓步轉折（「雖然…但是…」），且子句動詞 waren 置於句尾，應填從屬連接詞 Obwohl。',
        },
        {
          id: 'dass-end',
          q: 'Die Geschäftsleitung hofft, dass der Umsatz im nächsten Quartal weiter _____.',
          opts: ['steigt', 'steigen', 'stieg zu', 'ist gestiegen wir'],
          a: 'steigt',
          zh: '公司管理層希望下一季營業額持續成長。',
          exp: 'dass 引導名詞子句，變化後的現在式動詞 steigt 須置於子句最後。',
        },
        {
          id: 'weil-modal',
          q: 'Er lernt intensiv Deutsch, weil er in Berlin Medizin _____.',
          opts: ['studieren möchte', 'möchte studieren', 'studiert möchte', 'möchten studiert'],
          a: 'studieren möchte',
          zh: '他密集學習德語，因為他想在柏林讀醫學。',
          exp: '從屬子句含情態助動詞時，原形動詞在前、變化後的情態助動詞置於最末：studieren möchte。',
        },
        {
          id: 'obwohl-trennbar',
          q: 'Sie nimmt an der Weiterbildung teil, obwohl der Kurs schon um acht Uhr _____.',
          opts: ['anfängt', 'fängt an', 'anfangen', 'gefangen an'],
          a: 'anfängt',
          zh: '儘管課程早上八點就開始，她還是參加了這場在職進修。',
          exp: '可分動詞 anfangen 在從屬子句句尾時「不再分開」，合寫並依主詞變化為 anfängt。',
        },
        {
          id: 'weil-perfekt',
          q: 'Der Zug hatte Verspätung, weil es auf der Strecke heftig _____.',
          opts: ['geschneit hat', 'hat geschneit', 'schneit hat', 'geschneit ist'],
          a: 'geschneit hat',
          zh: '火車誤點了，因為鐵路沿線下起大雪。',
          exp: '從屬子句的完成式將過去分詞置於倒數第二、變化助動詞 hat 放最尾：geschneit hat。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-ns-${item.id}`,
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
    id: 'de-lv8-konjunktiv-ii',
    levelTier: 8,
    topic: '第二虛擬式 Konjunktiv II',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'haette-zeit',
          q: 'Wenn ich mehr Freizeit _____, würde ich öfter ins Theater gehen.',
          opts: ['hätte', 'habe', 'hatte', 'würde'],
          a: 'hätte',
          zh: '如果我有更多空閒時間，我就會更常去劇院。',
          exp: '與現在事實相反的條件句使用第二虛擬式；haben 的 Konjunktiv II 為 hätte。',
        },
        {
          id: 'waere-stelle',
          q: 'An deiner Stelle _____ ich dieses attraktive Jobangebot sofort annehmen.',
          opts: ['würde', 'werde', 'wäre', 'hätte'],
          a: 'würde',
          zh: '如果我是你，我會立刻接受這份誘人的工作邀約。',
          exp: '一般動詞 annehmen 的第二虛擬式常以 würde + 原形動詞構成：würde ... annehmen。',
        },
        {
          id: 'koennten-bitte',
          q: '_____ Sie mir bitte die aktuellen Zahlen per E-Mail zusenden?',
          opts: ['Könnten', 'Konnten', 'Können Sie', 'Würdet'],
          a: 'Könnten',
          zh: '請問您方便把最新數據透過電子郵件寄給我嗎？',
          exp: '職場禮貌請求使用 können 的第二虛擬式，尊稱 Sie 對應 Könnten。',
        },
        {
          id: 'waere-gut',
          q: 'Es _____ sehr hilfreich, wenn alle Teams denselben Zeitplan nutzen würden.',
          opts: ['wäre', 'ist', 'war', 'hätte'],
          a: 'wäre',
          zh: '如果所有團隊都採用同一份時程表，將會非常有幫助。',
          exp: 'sein 的第二虛擬式不加 würde，直接使用單字形式 wäre。',
        },
        {
          id: 'haetten-vergangenheit',
          q: 'Wenn wir früher losgefahren _____, hätten wir den Anschlusszug noch erreicht.',
          opts: ['wären', 'hätten', 'sind', 'wurden'],
          a: 'wären',
          zh: '如果我們當初早一點出發，就趕得上那班轉乘火車了。',
          exp: '過去第二虛擬式由 wäre/hätte + 過去分詞構成；losfahren 搭 sein，故用 wären。',
        },
        {
          id: 'duerfte-frage',
          q: '_____ ich Ihnen noch eine kurze Rückfrage zu Ihrer Studie stellen?',
          opts: ['Dürfte', 'Darf', 'Durfte', 'Hätte'],
          a: 'Dürfte',
          zh: '請問我可以再針對您的研究提出一個簡短問題嗎？',
          exp: '特別客氣地徵詢許可使用 dürfen 的第二虛擬式 Dürfte。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-k2-${item.id}`,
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
    id: 'de-lv9-passiv',
    levelTier: 9,
    topic: '被動語態 Vorgangspassiv（werden / wurden）',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'praesens-sg',
          q: 'Die Daten für den Umweltbericht _____ jedes Jahr im Herbst neu erhoben.',
          opts: ['werden', 'wird', 'sind', 'haben'],
          a: 'werden',
          zh: '環境報告的數據每年秋天都會重新蒐集。',
          exp: '動作被動現在式為 werden + 過去分詞；複數主詞 Die Daten 對應 werden。',
        },
        {
          id: 'praeteritum-sg',
          q: 'Die historische Bibliothek _____ im Jahr 1894 feierlich eröffnet.',
          opts: ['wurde', 'wird', 'hat', 'worden'],
          a: 'wurde',
          zh: '這座歷史圖書館於一八九四年隆重開幕。',
          exp: '過去時間 im Jahr 1894 搭配過去被動 wurde + Partizip II（eröffnet）。',
        },
        {
          id: 'von-agent',
          q: 'Der Gesetzentwurf wurde gestern _____ einer breiten Mehrheit verabschiedet.',
          opts: ['von', 'durch', 'bei', 'aus'],
          a: 'von',
          zh: '這項法案昨天以壓倒性多數獲得通過。',
          exp: '被動句中引出行為者（人或團體機構）固定使用介系詞 von + Dativ。',
        },
        {
          id: 'durch-mittel',
          q: 'Die Stromversorgung der Insel wurde _____ ein starkes Unwetter unterbrochen.',
          opts: ['durch', 'von', 'mit', 'seit'],
          a: 'durch',
          zh: '這座島嶼的電力供應因一場強烈暴風雨而中斷。',
          exp: '被動句中引出自然現象、媒介或非人類原因時使用 durch + Akkusativ。',
        },
        {
          id: 'perfekt-worden',
          q: 'Alle eingereichten Unterlagen sind bereits sorgfältig geprüft _____.',
          opts: ['worden', 'geworden', 'werden', 'wurden'],
          a: 'worden',
          zh: '所有遞交的文件都已經過仔細審核。',
          exp: '被動語態的現在完成式結構為 sein + Partizip II + worden（不帶 ge-）。',
        },
        {
          id: 'praesens-wird',
          q: 'In diesem Labor _____ derzeit ein neues Verfahren zur Wasserfilterung getestet.',
          opts: ['wird', 'werden', 'ist', 'hat'],
          a: 'wird',
          zh: '這間實驗室目前正在測試一種新的水質過濾製程。',
          exp: '主詞 ein neues Verfahren 為單數，現在動作被動助動詞用 wird。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-pass-${item.id}`,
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
    id: 'de-lv10-passiv-modal-stil',
    levelTier: 10,
    topic: '高階學術書面語：情態被動與準被動結構',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'modal-passiv',
          q: 'Die langfristigen Folgen dieser Reform müssen sehr genau untersucht _____.',
          opts: ['werden', 'worden', 'sein', 'haben'],
          a: 'werden',
          zh: '這項改革的長期後果必須受到非常精密的調查。',
          exp: '含情態助動詞的被動句（Passiv mit Modalverb）句尾固定為「Partizip II + werden」。',
        },
        {
          id: 'sich-lassen',
          q: 'Komplexe gesellschaftliche Probleme _____ sich selten durch einfache Parolen lösen.',
          opts: ['lassen', 'werden', 'müssen', 'bleiben'],
          a: 'lassen',
          zh: '複雜的社會問題很少能透過簡單口號獲得解決。',
          exp: '「sich lassen + 原形動詞」是德語 C1+ 常見被動替代形式，等同於 können + 被動。',
        },
        {
          id: 'sein-zu-inf',
          q: 'Angesichts der knappen Frist _____ sämtliche Anträge noch heute einzureichen.',
          opts: ['sind', 'haben', 'werden', 'lassen'],
          a: 'sind',
          zh: '鑑於期限緊迫，所有申請案都必須在今天內遞交。',
          exp: '「sein + zu + 原形動詞」為高階被動替代語法，表「必須被…／可以被…」，複數主詞配 sind。',
        },
        {
          id: 'nebensatz-passiv-modal',
          q: 'Die Kommission betont, dass die Stichprobe deutlich erweitert _____.',
          opts: ['werden muss', 'muss werden', 'wird müssen', 'worden muss'],
          a: 'werden muss',
          zh: '委員會強調，抽樣樣本必須大幅擴大。',
          exp: '從屬子句中的情態被動語序為「Partizip II + werden + 變化情態助動詞」，故為 werden muss。',
        },
        {
          id: 'genitiv-praep',
          q: '_____ der anhaltenden Kritik hielt der Ausschuss an seinem Konzept fest.',
          opts: ['Ungeachtet', 'Entsprechend', 'Gemäß', 'Zufolge'],
          a: 'Ungeachtet',
          zh: '不顧持續不斷的批評，委員會仍堅持其構想。',
          exp: '句意為讓步轉折（「儘管／不顧」），高階第二格介系詞 Ungeachtet + Genitiv 正合語境。',
        },
        {
          id: 'als-ob-k2',
          q: 'Manche Kommentare klingen, als ob sich das Problem von selbst lösen _____.',
          opts: ['würde', 'wird', 'wurde', 'hat'],
          a: 'würde',
          zh: '某些評論聽起來彷彿這個問題會自動迎刃而解似的。',
          exp: 'als ob（彷彿…似的）引導非真實比較從句，動詞置尾且須使用虛擬式，故填 würde。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `de-gram-c1-${item.id}`,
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
