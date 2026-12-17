# PokeEnglish — 寶可夢多語星系圖鑑冒險 v2.1

結合寶可夢收集、150 隻角色專有招式動畫、四語星系群島探索與各語零基礎入門殿堂的互動 Web 學習遊戲。

- **線上試玩（GitHub Pages）**：`https://hippoking1.github.io/Pokemon_English_Game/`
- **後端雲端**：Firebase Authentication + Cloud Firestore（未設定 `.env` 時自動啟用本機 Demo 模式）

## 核心特色

- **四大語言星系與獨立經驗值系統**：支援 **英語（EN）、日語（JA）、義大利語（IT）、德語（DE）**，附互動星體群島總覽（5 階段島嶼演化）與 GSAP 60fps 星球躍遷轉場；各語言模式的等級、XP、自適應難度、道館徽章、SRS 記憶盒與入門殿堂進度**完全獨立計算不疊加**，寶可夢圖鑑、強化與金幣跨語共用。
- **全站 5,044 筆檢定分級核心題庫（按語懶載入）**：英語 2,044 詞（MOE 1200 + 學測／多益）+ 日語 JLPT N5–N1 1,000 詞 + 義大利語 CILS/CELI A1–C2 1,000 詞 + 德語 Goethe A1–C1+ 1,000 詞，搭配 **46 組**四語語意綁定動態文法模板、日文 `<ruby>` 振假名與假名拼組、德／義名詞陰陽中性冠詞色標。
- **四語零基礎「入門殿堂（Beginner Hall）」**：專為完全沒有語言基礎的玩家設計，提供「互動發音學習表（0.75x 慢速／隱藏提示自測／整組連續朗讀）→ 無壓聽辨快練 → 啟蒙小考頒章與該語獨立 XP」。
- **150 隻初代寶可夢專有技能與 17 套招式動畫**：`#001 妙蛙種子` 至 `#150 超夢` 全員配置專屬一般技＋必殺奧義（共 300 招設定）、舞台招式宣言橫幅、17 套 GSAP + 動態 SVG 招式演出與 8-bit 專屬合成音效。
- **順暢節奏與全平台 RWD**：答對自動推進（可隨時切換）、完整鍵盤熱鍵（`1-4`、`Space`、`H`、`U`、`Enter`）、四語 Web Speech + MP3 雙備援發音、亮／暗雙主題與四語星域主題色。

## 四語言檢定分級題庫結構（全站 5,044 詞 + 46 組動態文法）

| 語言星域 | 檢定框架 | 去重單字數 | 動態文法 | 入門殿堂課程 | Vite 懶載入分塊 |
| :--- | :--- | ---: | ---: | :--- | :--- |
| **🇬🇧 關都英語星（`en`）** | MOE 1200 · 學測 · 多益 | 2,044 | 16 組 | 26 字母音素、Phonics 短長母音、雙字母組合、生存 20 句 | `moe-1200-vocab` / `adv-lv7-10-vocab` |
| **🇯🇵 櫻花日語星（`ja`）** | JLPT N5 – N1（Lv.1–10 各 100 詞） | 1,000 | 10 組 | 平假名 46 音、片假名 46 音、濁拗促長音、生存 20 句 | `vocab-ja` |
| **🇮🇹 地中海義語星（`it`）** | CILS / CELI A1–C2（Lv.1–10 各 100 詞） | 1,000 | 10 組 | 21 字母與 5 母音、關鍵拼讀規則、名詞陰陽性、生存 20 句 | `vocab-it` |
| **🇩🇪 阿爾卑斯德語星（`de`）** | Goethe A1–C1+（Lv.1–10 各 100 詞） | 1,000 | 10 組 | 26 字母＋`Ä/Ö/Ü/ß`、拼讀陷阱、`der/die/das` 三性、生存 20 句 | `vocab-de` |

詳細詞庫來源與檢定分級對照請參閱 [`docs/VOCAB_SOURCES.md`](docs/VOCAB_SOURCES.md)。

## 快速啟動、驗證與部署

```bash
npm install
cp .env.example .env   # 選填：填入 Firebase 設定啟用雲端同步
npm run dev
```

```bash
# 驗證全站詞庫完整性、型別、單元測試與正式建置
node scripts/vocab-pipeline/validate-vocab.mjs
npm run typecheck
npm test
npm run build

# 部署 Firestore 安全規則至 Firebase
firebase deploy --only firestore:rules
```

詳細 Firebase 與 GitHub Pages 設定請見 [`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)。
