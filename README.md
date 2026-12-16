# PokeEnglish — 寶可夢英語圖鑑冒險 v2.0

結合寶可夢收集、屬性對戰、道館挑戰與英語自適應學習的互動 Web 遊戲。

- **線上試玩（GitHub Pages）**：`https://hippoking1.github.io/Pokemon_English_Game/`
- **後端雲端**：Firebase Authentication + Cloud Firestore（未設定 `.env` 時自動啟用本機 Demo 模式）

## 核心特色

- **6 種動態互動題型（一字多考）**：英選中、中選英、聽力辨識、拼字字母重組、情境例句挖空（完整支援縮寫句點如 `a.m.`/`Mr.`、連字號與撇號單字）、16 組語意綁定動態文法。
- **內建教育部 1,200 字分級題庫與 SRS 工作坊**：內建 Lv.1~Lv.10 共 **1,324 個去重核心單字**（含 10 組主題核心包 ＋ 教育部國中小基本英語字彙 1,200 字依難度切分為 Lv.1–Lv.6 六包，與既有核心題庫自動去重並共享 Leitner SRS 記憶盒），另支援快速建表、內建 AI 轉檔 Prompt（PDF/Word/圖片轉 JSON）與 JSON 題庫包匯入／匯出。
- **深度對戰與養成**：150 隻初代寶可夢皆可設為現役出戰夥伴，具備屬性相剋、答題連擊 Combo、速度爆擊、必殺技充能、道具商店、10 座道館徽章與進化試煉。
- **順暢節奏與全平台 RWD**：答對自動推進（可隨時切換）、完整鍵盤熱鍵（`1-4`、`Space`、`H`、`U`、`Enter`）、亮／暗雙主題、GSAP 60fps 戰鬥動畫，適配手機直橫屏、平板與桌面寬螢幕。

## 內建分級題庫結構

| 題庫系列 | 涵蓋難度 | 單字數 | 檔案位置 |
| --- | --- | ---: | --- |
| 核心主題題庫 | Lv.1 – Lv.10 | 200 | `src/data/packs/core-lv1-5.ts`、`core-lv6-10.ts` |
| 教育部國中小基本英語字彙 1200 字 | Lv.1 – Lv.6（6 包獨立 JSON） | 1,200 | `src/data/packs/moe-1200/moe-lv1.json` – `moe-lv6.json` |
| 動態文法題型 | Lv.3 – Lv.10 | 16 組模板 | `src/data/packs/grammar-templates.ts` |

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
