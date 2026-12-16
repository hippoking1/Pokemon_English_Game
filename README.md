# PokeEnglish — 寶可夢英語圖鑑冒險 v2.0

結合寶可夢收集、屬性對戰、道館挑戰與英語自適應學習的互動 Web 遊戲。

- **線上試玩（GitHub Pages）**：`https://hippoking1.github.io/Pokemon_English_Game/`
- **後端雲端**：Firebase Authentication + Cloud Firestore（未設定 `.env` 時自動啟用本機 Demo 模式）

## 核心特色

- **6 種動態互動題型（一字多考）**：英選中、中選英、聽力辨識、拼字字母重組、情境例句挖空、16 組語意綁定動態文法。
- **SRS 間隔重複與題庫擴充工作坊**：自動追蹤答錯單字進入錯題特訓池；內建 Lv.1~Lv.10 共 200 題並支援快速建表與 JSON 題庫包匯入／匯出。
- **深度對戰與養成**：150 隻初代寶可夢皆可設為現役出戰夥伴，具備屬性相剋、答題連擊 Combo、速度爆擊、必殺技充能、道具商店、10 座道館徽章與進化試煉。
- **順暢節奏與全平台 RWD**：答對自動推進（可隨時切換）、完整鍵盤熱鍵（`1-4`、`Space`、`H`、`U`、`Enter`）、亮／暗雙主題、GSAP 60fps 戰鬥動畫，適配手機直橫屏、平板與桌面寬螢幕。

## 快速啟動

```bash
npm install
cp .env.example .env   # 選填：填入 Firebase 設定啟用雲端同步
npm run dev
```

詳細 Firebase 與 GitHub Pages 設定請見 [`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)。
