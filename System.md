# PokeEnglish v2.0 系統架構文件 (System.md)

PokeEnglish v2.0 已由原 Google Apps Script（歸檔於 `legacy-gas/`）完整重構為現代靜態 Web App，部署於 GitHub Pages 並支援 Firebase Auth + Firestore 雲端同步。

## 目錄與模組架構

| 路徑 | 職責 |
| :--- | :--- |
| `src/types/domain.ts` | 核心領域型別（寶可夢、題庫包、SRS 熟練度、訓練家存檔、公開戰績） |
| `src/data/pokemon.ts` | 150 隻初代寶可夢（屬性、基礎能力、官方立繪、進化鏈）與 10 座關都道館館主 |
| `src/data/items.ts` | 商店與戰鬥道具定義（精靈球／超級球／高級球／傷藥／提示卡／活力能量飲） |
| `src/data/packs/` | 內建 Lv.1~Lv.10 共 200 筆單字題庫包 + 16 組語意綁定動態文法模板 |
| `src/engine/question-engine.ts` | 6 種題型策略引擎（英選中／中選英／聽力／拼字重組／例句挖空／文法）、Leitner SRS 權重抽題、JSON 題庫驗證器 |
| `src/engine/battle-engine.ts` | 純函數戰鬥狀態機（野外／道館／進化試煉／競技場／錯題特訓）、屬性相剋、Combo、速度爆擊與必殺技 |
| `src/engine/progression-engine.ts` | 每日重置、每日任務、升級曲線、自適應難度、屬性強化、進化繼承與商店交易 |
| `src/storage/` | 雙儲存層 Seam：`FirebaseAdapter`（Auth + Firestore 離線快取 + 防抖寫入）與 `LocalFallbackAdapter`（LocalStorage + SHA-256 + 內建模擬對手） |
| `src/ui/animation-director.ts` | GSAP 60fps 戰鬥、延遲白條 HP、精靈球拋物線捕捉與進化演出（含 `prefers-reduced-motion`） |
| `src/ui/theme-manager.ts` | 基於 `<meta name="color-scheme">` 與 CSS `light-dark()` 的亮／暗／跟隨系統三態切換 |
| `src/audio/sound-engine.ts` | Web Audio 8-bit 音效合成器（含連擊升調）與 Web Speech API 英語發音 |
| `src/ui/screens/` | Auth、Hub、Battle、Pokedex（含原生 `<dialog>` 養成）、Arena、Shop、Studio（題庫工作坊）、Settings |

## 常用指令

```bash
npm install        # 安裝依賴
npm run dev        # 啟動本地開發伺服器
npm run typecheck  # TypeScript 嚴格型別檢查
npm run test       # 執行 Vitest 單元測試
npm run build      # 產生生產版 dist/
```

Firebase 串接與 GitHub Pages 設定請參閱 [`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)。
