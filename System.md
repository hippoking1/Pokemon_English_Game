# PokeEnglish v2.0 系統架構文件 (System.md)

PokeEnglish v2.0 已由原 Google Apps Script（歸檔於 `legacy-gas/`）完整重構為現代靜態 Web App，部署於 GitHub Pages 並支援 Firebase Auth + Firestore 雲端同步。

## 目錄與模組架構

| 路徑 | 職責 |
| :--- | :--- |
| `src/types/domain.ts` | 核心領域型別（寶可夢、題庫包、SRS 熟練度、訓練家存檔、公開戰績） |
| `src/data/pokemon.ts` & `pokemon-moves.ts` | 150 隻初代寶可夢（屬性、基礎能力、官方立繪、進化鏈、全員專屬一般技＋必殺奧義）與 10 座道館館主 |
| `src/languages/` | 多語深模組 Seam（`en`/`ja`/`it`/`de`：題庫懶載入、假名／變音拼字規則、Unicode 挖空比對、檢定分級映射） |
| `src/data/packs/` | 四語檢定核心題庫共 5,044 單字（英 2,044 + 日 JLPT N5–N1 1,000 + 義 CILS A1–C2 1,000 + 德 Goethe A1–C1 1,000）+ 各語動態文法模板 |
| `src/data/beginner/` | 四語零基礎「入門殿堂」課程（英 Phonics、日五十音矩陣、義拼讀與陰陽性、德變音與三性冠詞） |
| `src/engine/question-engine.ts` | 6 種多語動態題型策略引擎、Leitner SRS 權重抽題、JSON 題庫驗證器 |
| `src/engine/battle-engine.ts` | 純函數戰鬥狀態機（野外／道館／進化試煉／競技場／錯題特訓）、專有招式結算、屬性相剋、Combo、速度爆擊與必殺技 |
| `src/engine/progression-engine.ts` | 各語言完全獨立 XP／等級／難度／徽章／SRS 與入門殿堂進度、跨語共用圖鑑／金幣／能量、舊存檔自動遷移 |
| `src/storage/` | 雙儲存層 Seam：`FirebaseAdapter`（Auth + Firestore 離線快取 + 防抖寫入）與 `LocalFallbackAdapter`（LocalStorage + SHA-256 + 內建模擬對手） |
| `src/ui/animation-director.ts` & `move-vfx.ts` | GSAP 60fps 星球躍遷轉場、17 套專有招式 SVG 特效、招式宣言橫幅、延遲白條 HP、精靈球拋物線捕捉與進化演出 |
| `src/ui/theme-manager.ts` | 基於 `<meta name="color-scheme">`、`theme-color`、`data-lang` 與 CSS `light-dark()` 的亮／暗／四語星域主題 |
| `src/pwa/` & `public/manifest.webmanifest` | 跨裝置 PWA 安裝（手機／平板／電腦一鍵提示＋iOS/iPadOS/Safari 引導）、Network-First Service Worker、啟動優先版本檢查與自動更新機制 |
| `src/audio/sound-engine.ts` | Web Audio 8-bit 音效與 17 套招式合成音效、四語 Web Speech API 與多語備援 MP3 發音 |
| `src/ui/screens/` | Auth、Language Atlas（語言星系群島）、Beginner Hall（入門殿堂）、Hub、Battle、Pokedex、Arena、Shop、Studio、Settings |

## 常用指令

```bash
npm install        # 安裝依賴
npm run dev        # 啟動本地開發伺服器
npm run typecheck  # TypeScript 嚴格型別檢查
npm run test       # 執行 Vitest 單元測試
npm run build      # 產生生產版 dist/
```

Firebase 串接與 GitHub Pages 設定請參閱 [`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)。
