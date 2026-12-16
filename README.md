# PokeEnglish — 寶可夢英語圖鑑冒險 v2.0

結合寶可夢收集、屬性對戰、道館挑戰與英語自適應學習的互動 Web 遊戲。

- **線上試玩（GitHub Pages）**：`https://hippoking1.github.io/Pokemon_English_Game/`
- **後端雲端**：Firebase Authentication + Cloud Firestore（未設定 `.env` 時自動啟用本機 Demo 模式）

## 核心特色

- **6 種動態互動題型（一字多考）**：英選中、中選英、聽力辨識、拼字字母重組、情境例句挖空（完整支援縮寫句點如 `a.m.`/`Mr.`、連字號與撇號單字）、16 組語意綁定動態文法。
- **內建 Lv.1–Lv.10 整合分級題庫與 SRS 工作坊**：統一整合為 **Lv.1 ~ Lv.10 共 10 個內建題庫包、2,044 個零重複單字**（Lv.1–Lv.6 融入教育部國中小基本英語字彙 1,200 字，Lv.7–Lv.10 補齊學測／多益／高階學術核心字彙至每級 200 字），另支援快速建表、內建 AI 轉檔 Prompt（PDF/Word/圖片轉 JSON）與 JSON 題庫包匯入／匯出。
- **深度對戰與養成**：150 隻初代寶可夢皆可設為現役出戰夥伴，具備屬性相剋、答題連擊 Combo、速度爆擊、必殺技充能、道具商店、10 座道館徽章與進化試煉。
- **順暢節奏與全平台 RWD**：答對自動推進（可隨時切換）、完整鍵盤熱鍵（`1-4`、`Space`、`H`、`U`、`Enter`）、亮／暗雙主題、GSAP 60fps 戰鬥動畫，適配手機直橫屏、平板與桌面寬螢幕。

## 內建分級題庫結構（統一 Lv.1 – Lv.10，共 2,044 單字）

| 難度等級 | 題庫名稱 | 去重單字數 | 資料來源 |
| --- | --- | ---: | --- |
| Lv.1 | 啟程基礎核心字 | 162 | 核心題庫 + `moe-lv1.json` |
| Lv.2 | 生活日常與校園 | 212 | 核心題庫 + `moe-lv2.json` |
| Lv.3 | 城市探索與交通 | 203 | 核心題庫 + `moe-lv3.json` |
| Lv.4 | 興趣活動與日常動詞 | 218 | 核心題庫 + `moe-lv4.json` |
| Lv.5 | 科學自然與冒險詞彙 | 245 | 核心題庫 + `moe-lv5.json` |
| Lv.6 | 進階閱讀與溝通 | 204 | 核心題庫 + `moe-lv6.json` |
| Lv.7 | 科技文化與策略思維 | 200 | 核心題庫 + `adv-lv7.json`（學測／多益核心） |
| Lv.8 | 批判思考與社會議題 | 200 | 核心題庫 + `adv-lv8.json`（學測中高級／多益進階） |
| Lv.9 | 學術精進與抽象概念 | 200 | 核心題庫 + `adv-lv9.json`（分科測驗／多益金色） |
| Lv.10 | 冠軍大師級精選 | 200 | 核心題庫 + `adv-lv10.json`（高階學術／多益 950+） |
| 動態文法 | Lv.3 – Lv.10 語意綁定文法題 | 16 組模板 | `grammar-templates.ts` |

## 快速啟動與部署

```bash
npm install
cp .env.example .env   # 選填：填入 Firebase 設定啟用雲端同步
npm run dev
```

```bash
# 驗證型別、單元測試與正式建置
npm run typecheck
npm test
npm run build

# 部署 Firestore 安全規則至 Firebase
firebase deploy --only firestore:rules
```

詳細 Firebase 與 GitHub Pages 設定請見 [`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)。
