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
 * 義大利語語意綁定（Semantic Collocation）動態文法模板引擎
 * 涵蓋 Lv.3 ~ Lv.10（共 10 組模板），每次動態抽取語意自然的句子並打亂 4 個不重複選項。
 */
export const IT_GRAMMAR_TEMPLATES: readonly GrammarTemplate[] = [
  // ================= Lv.3 =================
  {
    id: 'it-lv3-definite-articles',
    levelTier: 3,
    topic: "定冠詞 il / lo / la / l'",
    generate(rng = Math.random) {
      const items = [
        {
          id: 'treno',
          q: '_____ treno per Firenze parte alle otto.',
          a: 'Il',
          opts: ['Il', 'Lo', 'La', "L'"],
          zh: '開往佛羅倫斯的火車八點發車。',
          exp: 'treno 是以一般子音開頭的陽性單數名詞，定冠詞用 Il。',
        },
        {
          id: 'studente',
          q: '_____ studente prepara l\'esame in biblioteca.',
          a: 'Lo',
          opts: ['Il', 'Lo', 'La', "L'"],
          zh: '這位男學生在圖書館準備考試。',
          exp: 'studente 是以「s + 子音」開頭的陽性單數名詞，定冠詞必須用 Lo。',
        },
        {
          id: 'zaino',
          q: '_____ zaino verde è sulla scrivania.',
          a: 'Lo',
          opts: ['Il', 'Lo', 'La', "L'"],
          zh: '那個綠色背包在書桌上。',
          exp: 'zaino 是以 z 開頭的陽性單數名詞，定冠詞用 Lo。',
        },
        {
          id: 'stazione',
          q: '_____ stazione centrale è molto vicina al centro.',
          a: 'La',
          opts: ['Il', 'Lo', 'La', "L'"],
          zh: '中央車站離市中心非常近。',
          exp: 'stazione 是以子音開頭的陰性單數名詞，即使以 st 開頭，陰性仍用 La。',
        },
        {
          id: 'amica',
          q: '_____ amica di Giulia vive a Bologna.',
          a: "L'",
          opts: ['Il', 'Lo', 'La', "L'"],
          zh: '茱莉亞的女性朋友住在波隆那。',
          exp: "amica 以母音 a 開頭，陰性單數定冠詞縮寫為 L'。",
        },
        {
          id: 'albero',
          q: '_____ albero nel cortile ha più di cento anni.',
          a: "L'",
          opts: ['Il', 'Lo', 'La', "L'"],
          zh: '中庭裡的那棵樹已經超過一百歲了。',
          exp: "albero 以母音 a 開頭，陽性單數定冠詞縮寫為 L'。",
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-art-${item.id}`,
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
    id: 'it-lv3-essere-avere',
    levelTier: 3,
    topic: '基礎動詞 essere / avere 現在式',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'io-sono',
          q: 'Io _____ uno studente di lingua italiana.',
          a: 'sono',
          opts: ['sono', 'sei', 'è', 'ho'],
          zh: '我是一名義大利語學生。',
          exp: '表達身分職業用 essere，第一人稱單數 Io 搭配 sono。',
        },
        {
          id: 'noi-siamo',
          q: 'Noi _____ molto contenti del risultato.',
          a: 'siamo',
          opts: ['siamo', 'siete', 'sono', 'abbiamo'],
          zh: '我們對這個結果非常高興。',
          exp: '表達狀態感受用 essere，第一人稱複數 Noi 搭配 siamo。',
        },
        {
          id: 'marco-ha',
          q: 'Marco _____ due fratelli e una sorella.',
          a: 'ha',
          opts: ['ha', 'è', 'ho', 'hanno'],
          zh: '馬可有兩個兄弟和一個姊妹。',
          exp: '表達「擁有」用 avere，第三人稱單數 Marco 搭配 ha。',
        },
        {
          id: 'tu-hai',
          q: 'Tu _____ tempo per prendere un caffè adesso?',
          a: 'hai',
          opts: ['hai', 'sei', 'ha', 'avete'],
          zh: '你現在有時間喝杯咖啡嗎？',
          exp: 'avere tempo 表示「有時間」，第二人稱單數 Tu 搭配 hai。',
        },
        {
          id: 'loro-hanno',
          q: 'I ragazzi _____ molta fame dopo la partita.',
          a: 'hanno',
          opts: ['hanno', 'sono', 'ha', 'avete'],
          zh: '比賽結束後孩子們非常餓。',
          exp: '義大利語用「avere fame」表示飢餓，主詞 I ragazzi（第三人稱複數）搭配 hanno。',
        },
        {
          id: 'voi-siete',
          q: 'Voi _____ pronti per iniziare la lezione?',
          a: 'siete',
          opts: ['siete', 'siamo', 'avete', 'sono'],
          zh: '你們準備好開始上課了嗎？',
          exp: 'essere pronti 表示「準備好」，第二人稱複數 Voi 搭配 siete。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-essav-${item.id}`,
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
    id: 'it-lv4-present-regular',
    levelTier: 4,
    topic: '規則動詞現在式 -are / -ere / -ire',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'parlano',
          q: 'I miei colleghi _____ italiano e francese sul lavoro.',
          a: 'parlano',
          opts: ['parlano', 'parla', 'parliamo', 'parlate'],
          zh: '我的同事們在工作中說義大利語和法語。',
          exp: '-are 動詞 parlare 搭配第三人稱複數（I miei colleghi）字尾為 -ano：parlano。',
        },
        {
          id: 'leggiamo',
          q: 'Noi _____ sempre un quotidiano locale la mattina.',
          a: 'leggiamo',
          opts: ['leggiamo', 'leggete', 'leggono', 'legge'],
          zh: '我們早上總是閱讀一份地方日報。',
          exp: '-ere 動詞 leggere 搭配第一人稱複數 Noi 字尾為 -iamo：leggiamo。',
        },
        {
          id: 'scrivi',
          q: 'Tu _____ spesso messaggi ai tuoi amici all\'estero?',
          a: 'scrivi',
          opts: ['scrivi', 'scrive', 'scrivo', 'scrivete'],
          zh: '你常寫訊息給國外的朋友嗎？',
          exp: '-ere 動詞 scrivere 搭配第二人稱單數 Tu 字尾為 -i：scrivi。',
        },
        {
          id: 'partono',
          q: 'I turisti _____ per Venezia domani mattina presto.',
          a: 'partono',
          opts: ['partono', 'parte', 'partiamo', 'partiscono'],
          zh: '遊客們明天一大早出發前往威尼斯。',
          exp: 'partire 屬於一般 -ire 動詞（不加 -isc-），第三人稱複數為 partono。',
        },
        {
          id: 'capisce',
          q: 'Elena _____ bene la spiegazione del professore.',
          a: 'capisce',
          opts: ['capisce', 'cape', 'capisco', 'capiscono'],
          zh: '艾蓮娜非常理解教授的講解。',
          exp: 'capire 屬於 -isc- 型 -ire 動詞，第三人稱單數為 capisce。',
        },
        {
          id: 'preferisco',
          q: 'Io _____ viaggiare in treno piuttosto che in auto.',
          a: 'preferisco',
          opts: ['preferisco', 'prefero', 'preferisce', 'preferiamo'],
          zh: '我寧願搭火車旅行，而不是開車。',
          exp: 'preferire 屬於 -isc- 型 -ire 動詞，第一人稱單數為 preferisco。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-pres-${item.id}`,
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
    id: 'it-lv5-articulated-prepositions',
    levelTier: 5,
    topic: '縮合介系詞 nel / sul / al / dal',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'nel-parco',
          q: 'Ogni domenica corriamo _____ parco vicino al fiume.',
          a: 'nel',
          opts: ['nel', 'sul', 'dal', 'al'],
          zh: '每個星期日我們都在河邊的公園裡跑步。',
          exp: 'in + il = nel，表示「在公園裡面」使用 nel parco。',
        },
        {
          id: 'sul-tavolo',
          q: 'Ho lasciato le chiavi di casa _____ tavolo della cucina.',
          a: 'sul',
          opts: ['sul', 'nel', 'dal', 'al'],
          zh: '我把家裡的鑰匙留在廚房的桌子上。',
          exp: 'su + il = sul，表示「在桌子表面上方」使用 sul tavolo。',
        },
        {
          id: 'al-museo',
          q: 'Sabato pomeriggio andiamo _____ museo d\'arte moderna.',
          a: 'al',
          opts: ['al', 'dal', 'sul', 'nel'],
          zh: '星期六下午我們去現代美術館。',
          exp: 'andare a + 場所，a + il = al，故為 al museo。',
        },
        {
          id: 'dal-medico',
          q: 'Giovedì mattina devo andare _____ medico per un controllo.',
          a: 'dal',
          opts: ['dal', 'al', 'nel', 'sul'],
          zh: '星期四早上我必須去醫生那裡做檢查。',
          exp: '前往某人（如醫生、朋友）處固定使用介系詞 da；da + il = dal。',
        },
        {
          id: 'nella-stanza',
          q: 'C\'è molta luce naturale _____ stanza principale.',
          a: 'nella',
          opts: ['nella', 'sulla', 'dalla', 'alla'],
          zh: '主房間裡有充足的自然光線。',
          exp: 'stanza 為陰性單數名詞，「在房間裡」使用 in + la = nella。',
        },
        {
          id: 'dallo-stadio',
          q: 'I tifosi escono _____ stadio cantando dopo la vittoria.',
          a: 'dallo',
          opts: ['dallo', 'dal', 'nello', 'sullo'],
          zh: '勝利後球迷們唱著歌從體育場走出來。',
          exp: 'uscire da 表示「從…出來」；stadio 定冠詞為 lo，故 da + lo = dallo。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-prep-${item.id}`,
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
    id: 'it-lv6-passato-prossimo',
    levelTier: 6,
    topic: '近過去式 Passato prossimo',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'andata',
          q: 'Ieri sera Lucia _____ al teatro con i suoi genitori.',
          a: 'è andata',
          opts: ['è andata', 'ha andato', 'è andato', 'ha andata'],
          zh: '昨晚露琪亞和她的父母去了劇院。',
          exp: '移動動詞 andare 的近過去式用 essere 當助動詞，且過去分詞須與陰性主詞 Lucia 一致，作 è andata。',
        },
        {
          id: 'preparato',
          q: 'Abbiamo _____ una relazione dettagliata sul progetto ambientale.',
          a: 'preparato',
          opts: ['preparato', 'preparati', 'preparata', 'preparando'],
          zh: '我們針對環境計畫準備了一份詳細報告。',
          exp: '及物動詞 preparare 搭配助動詞 avere 時，過去分詞維持陽性單數形式 preparato。',
        },
        {
          id: 'partiti',
          q: 'I miei amici _____ per Roma con il primo treno.',
          a: 'sono partiti',
          opts: ['sono partiti', 'hanno partito', 'sono partito', 'hanno partiti'],
          zh: '我的朋友們搭首班火車出發去羅馬了。',
          exp: 'partire 搭配助動詞 essere，主詞 I miei amici 為陽性複數，過去分詞變為 partiti。',
        },
        {
          id: 'letto',
          q: 'Hai già _____ l\'articolo pubblicato oggi sul giornale?',
          a: 'letto',
          opts: ['letto', 'legguto', 'letta', 'leggendo'],
          zh: '你已經讀了今天報紙上刊登的那篇文章嗎？',
          exp: 'leggere 的不規則過去分詞為 letto，搭配助動詞 avere 保持不變。',
        },
        {
          id: 'rimaste',
          q: 'Le studentesse _____ in aula per discutere la proposta.',
          a: 'sono rimaste',
          opts: ['sono rimaste', 'hanno rimasto', 'sono rimasti', 'hanno rimaste'],
          zh: '女學生們留在教室裡討論提案。',
          exp: 'rimanere 搭配助動詞 essere，主詞 Le studentesse 為陰性複數，故作 sono rimaste。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-pp-${item.id}`,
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
    id: 'it-lv7-imperfetto',
    levelTier: 7,
    topic: '未完成過去式 Imperfetto',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'andavo',
          q: 'Da bambino _____ sempre al mare con i nonni in agosto.',
          a: 'andavo',
          opts: ['andavo', 'sono andato', 'andrò', 'andrei'],
          zh: '小時候我八月總是和祖父母去海邊。',
          exp: 'Da bambino 與 sempre 提示過去的重複習慣，須使用未完成過去式 andavo。',
        },
        {
          id: 'pioveva',
          q: 'Mentre _____ forte, siamo rimasti al riparo in libreria.',
          a: 'pioveva',
          opts: ['pioveva', 'ha piovuto', 'pioverà', 'piova'],
          zh: '當時正下著大雨，我們便留在書店裡躲雨。',
          exp: 'mentre 引導過去持續進行的背景動作，使用未完成過去式 pioveva。',
        },
        {
          id: 'era',
          q: 'Quando _____ giovane, questo quartiere aveva molte botteghe artigiane.',
          a: 'ero',
          opts: ['ero', 'sono stato', 'sarò', 'fossi'],
          zh: '我年輕的時候，這個街區有許多手工藝小店。',
          exp: '描述過去年齡或持續狀態用 essere 的未完成過去式：Io ero。',
        },
        {
          id: 'facevamo',
          q: 'Ogni estate _____ lunghe passeggiate lungo i sentieri alpini.',
          a: 'facevamo',
          opts: ['facevamo', 'abbiamo fatto', 'faremo', 'facciamo'],
          zh: '以前每年夏天我們都會沿著阿爾卑斯步道長途健行。',
          exp: 'fare 的未完成過去式詞幹為 facev-，第一人稱複數 Noi 為 facevamo。',
        },
        {
          id: 'leggevano',
          q: 'Negli anni Settanta molti cittadini _____ il giornale ogni mattina.',
          a: 'leggevano',
          opts: ['leggevano', 'hanno letto', 'leggeranno', 'leggano'],
          zh: '一九七〇年代許多市民每天早上都會讀報。',
          exp: '敘述過去某時期的普遍習慣，第三人稱複數用未完成過去式 leggevano。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-imp-${item.id}`,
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
    id: 'it-lv7-pronomi',
    levelTier: 7,
    topic: '直接與間接受詞代名詞',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'lo-vedo',
          q: 'Conosci quel giornalista? Sì, _____ seguo spesso in televisione.',
          a: 'lo',
          opts: ['lo', 'la', 'gli', 'le'],
          zh: '你認識那位記者嗎？是的，我常在電視上看他的節目。',
          exp: 'seguire 為及物動詞，代替陽性單數直接受詞 quel giornalista 用 lo。',
        },
        {
          id: 'la-compro',
          q: 'Questa rivista è interessante: _____ compro ogni mese.',
          a: 'la',
          opts: ['la', 'lo', 'le', 'li'],
          zh: '這本雜誌很有趣：我每個月都會買它。',
          exp: '代替陰性單數直接受詞 questa rivista 使用直接受詞代名詞 la。',
        },
        {
          id: 'gli-scrivo',
          q: 'Marco aspetta una risposta; _____ scrivo un\'e-mail subito.',
          a: 'gli',
          opts: ['gli', 'lo', 'la', 'li'],
          zh: '馬可正在等回覆；我馬上寫封電子郵件給他。',
          exp: 'scrivere a qualcuno 需要間接受詞，代替「給他（a Marco）」用 gli。',
        },
        {
          id: 'li-leggo',
          q: 'I rapporti sono arrivati ieri e _____ controllo stamattina.',
          a: 'li',
          opts: ['li', 'le', 'lo', 'gli'],
          zh: '報告昨天送達了，我今天早上來核對它們。',
          exp: '代替陽性複數直接受詞 i rapporti 使用 li。',
        },
        {
          id: 'le-telefono',
          q: 'Non vedo Sara da settimane; stasera _____ telefono per salutarla.',
          a: 'le',
          opts: ['le', 'la', 'gli', 'li'],
          zh: '我好幾週沒見到莎拉了；今晚我打電話給她問候一下。',
          exp: 'telefonare a qualcuno 需要間接受詞，代替「給她（a Sara）」使用 le。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-pron-${item.id}`,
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
    id: 'it-lv8-condizionale',
    levelTier: 8,
    topic: '條件式現在式 Condizionale presente',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'vorrei',
          q: 'Scusi, _____ prenotare un tavolo per quattro persone stasera.',
          a: 'vorrei',
          opts: ['vorrei', 'voglio', 'volevo', 'vorrò'],
          zh: '不好意思，我想預訂今晚四人座的桌子。',
          exp: '禮貌表達請求時使用 volere 的條件式 vorrei（「我想要／請問可以…」）。',
        },
        {
          id: 'potrebbe',
          q: 'Gentile Direttore, _____ inoltrarmi il verbale della riunione?',
          a: 'potrebbe',
          opts: ['potrebbe', 'può', 'poteva', 'potrà'],
          zh: '敬愛的處長，能否麻煩您轉寄會議紀錄給我？',
          exp: '正式書信中對尊稱 Lei 提出委婉請求，使用 potere 的第三人稱單數條件式 potrebbe。',
        },
        {
          id: 'dovresti',
          q: 'Secondo me _____ leggere il contratto prima di firmarlo.',
          a: 'dovresti',
          opts: ['dovresti', 'devi', 'dovevi', 'dovrai'],
          zh: '依我看，你在簽署合約前應該先讀一遍。',
          exp: '給予對方建議時使用 dovere 的條件式 dovresti（你應該…）。',
        },
        {
          id: 'sarebbe',
          q: '_____ opportuno verificare tutte le fonti prima della stampa.',
          a: 'Sarebbe',
          opts: ['Sarebbe', 'È', 'Era', 'Sarà'],
          zh: '在付印之前查證所有消息來源會比較妥當。',
          exp: 'Sarebbe opportuno + 不定詞 是書面語常用的委婉建言句型。',
        },
        {
          id: 'preferiremmo',
          q: 'Noi _____ spostare l\'incontro a giovedì pomeriggio.',
          a: 'preferiremmo',
          opts: ['preferiremmo', 'preferiamo', 'preferivamo', 'preferiremo'],
          zh: '我們比較希望把會面改到星期四下午。',
          exp: '委婉表達己方偏好，第一人稱複數條件式字尾為 -emmo：preferiremmo。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-cond-${item.id}`,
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
    id: 'it-lv9-congiuntivo-presente',
    levelTier: 9,
    topic: '虛擬式現在式 Congiuntivo presente',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'sia',
          q: 'Penso che questa riforma _____ necessaria per la trasparenza.',
          a: 'sia',
          opts: ['sia', 'è', 'sarà', 'fosse'],
          zh: '我認為這項改革對於透明度是必要的。',
          exp: 'Penso che 引導主觀意見子句，須搭配虛擬式現在式；essere 第三人稱單數為 sia。',
        },
        {
          id: 'abbia',
          q: 'Spero che il comitato _____ abbastanza risorse per la ricerca.',
          a: 'abbia',
          opts: ['abbia', 'ha', 'avrà', 'aveva'],
          zh: '我希望委員會擁有足夠的研究資源。',
          exp: 'Spero che 表達願望期待，從句動詞 avere 用虛擬式現在式 abbia。',
        },
        {
          id: 'venga',
          q: 'È fondamentale che ogni cittadino _____ informato con chiarezza.',
          a: 'venga',
          opts: ['venga', 'viene', 'verrà', 'veniva'],
          zh: '讓每位公民都能獲得清楚資訊至關重要。',
          exp: '無人稱評價句 È fondamentale che 後方須接虛擬式；venire 第三人稱單數虛擬式為 venga。',
        },
        {
          id: 'conoscano',
          q: 'Dubito che gli studenti _____ già tutte le clausole del bando.',
          a: 'conoscano',
          opts: ['conoscano', 'conoscono', 'conosceranno', 'conoscevano'],
          zh: '我懷疑學生們是否已經知道公告的所有條款。',
          exp: 'Dubito che 表達懷疑，-ere 動詞 conoscere 的第三人稱複數虛擬式現在式為 conoscano。',
        },
        {
          id: 'possa',
          q: 'Benché il tema _____ sembrare complesso, la sintesi lo chiarisce.',
          a: 'possa',
          opts: ['possa', 'può', 'potrà', 'poteva'],
          zh: '雖然這個主題看似複雜，摘要將其闡述得很清楚。',
          exp: '讓步連接詞 benché 永遠要求接虛擬式；potere 的虛擬式現在式為 possa。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-cong-${item.id}`,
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
    id: 'it-lv10-periodo-ipotetico',
    levelTier: 10,
    topic: '假設句 Periodo ipotetico（虛擬式＋條件式）',
    generate(rng = Math.random) {
      const items = [
        {
          id: 'avessi',
          q: 'Se _____ più tempo libero, studierei la filologia romanza.',
          a: 'avessi',
          opts: ['avessi', 'avevo', 'avrò', 'avrei'],
          zh: '如果我有更多空閒時間，我就會研究羅曼語文獻學。',
          exp: '第二型假設句（與現在相反或可能性低）：Se 子句必須用虛擬式未完成過去式 avessi，不可用條件式 avrei。',
        },
        {
          id: 'fosse',
          q: 'Se la norma _____ più chiara, eviterebbe molte controversie.',
          a: 'fosse',
          opts: ['fosse', 'sarebbe', 'era', 'sia'],
          zh: '如果這條法規更明確，就能避免許多爭議。',
          exp: 'Se 子句配主句條件式 eviterebbe，essere 須用虛擬式未完成過去式 fosse。',
        },
        {
          id: 'potessimo',
          q: 'Se _____ consultare l\'archivio originale, chiariremmo ogni dubbio.',
          a: 'potessimo',
          opts: ['potessimo', 'potremmo', 'potevamo', 'possiamo'],
          zh: '如果我們能查閱原始檔案，就能釐清所有疑問。',
          exp: 'Se + 虛擬式未完成過去式（Noi potessimo），搭配主句條件式 chiariremmo。',
        },
        {
          id: 'sceglierebbe',
          q: 'Se il curatore avesse più fondi, _____ opere di artisti emergenti.',
          a: 'sceglierebbe',
          opts: ['sceglierebbe', 'scegliesse', 'sceglieva', 'sceglierà'],
          zh: '如果策展人有更多資金，他會挑選新銳藝術家的作品。',
          exp: 'Se 子句已用虛擬式未完成過去式 avesse，主句須用條件式現在式 sceglierebbe。',
        },
        {
          id: 'avessero',
          q: 'Qualora i delegati _____ già firmato, l\'accordo sarebbe già vigente.',
          a: 'avessero',
          opts: ['avessero', 'avrebbero', 'avevano', 'abbiano'],
          zh: '倘若代表們當初已經簽署，這項協議現在早就生效了。',
          exp: '混合型假設句中，Qualora 引導與過去相反的條件，使用虛擬式愈過去式 avessero firmato。',
        },
      ];
      const item = pick(items, rng);
      return {
        id: `it-gram-ipot-${item.id}`,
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
