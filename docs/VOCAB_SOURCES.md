# 多語言檢定題庫資料來源與分級標準 (`VOCAB_SOURCES.md`)

本專案內建四語言核心檢定題庫，合計 **5,044 筆零重複單字**（皆採 Vite 動態分塊按語懶載入）：

| 語言模式 | 對應語言檢定框架 | 內建詞量 | 分級映射 | 參考開源詞彙標準 |
| :--- | :--- | ---: | :--- | :--- |
| **英語（`en`）** | 教育部 1200 字彙 × 學測／多益 | 2,044 詞 | Lv.1–Lv.6 (MOE 1200) / Lv.7–Lv.10 (學測／多益) | 台灣教育部國中小基本英語字彙 1,200 字、CEFR / 學測／多益高頻字表 |
| **日語（`ja`）** | 日本語能力試驗 JLPT N5–N1 | 1,000 詞 | Lv.1–2 (N5)、Lv.3–4 (N4)、Lv.5–6 (N3)、Lv.7–8 (N2)、Lv.9–10 (N1) | `evanclan/OpenJLPT`（JMdict 校對）、`elzup/jlpt-word-list` |
| **義大利語（`it`）** | CILS / CELI（CEFR A1–C2） | 1,000 詞 | Lv.1–2 (A1)、Lv.3–4 (A2)、Lv.5–6 (B1)、Lv.7–8 (B2)、Lv.9–10 (C1–C2) | `kotoshu/frequency-list-kelly`、`massimomazzariol/Lexicon` |
| **德語（`de`）** | Goethe-Zertifikat（CEFR A1–C1） | 1,000 詞 | Lv.1–2 (A1)、Lv.3–4 (A2)、Lv.5–6 (B1)、Lv.7–8 (B2)、Lv.9–10 (C1–C1+) | `ilkermeliksitki/goethe-institute-wordlist`、`vbvss199/Language-Learning-decks` |

## 檢核與擴充流程

所有 JSON 題庫皆可透過以下指令進行自動化完整度、零重複與例句挖空驗證：

```bash
node scripts/vocab-pipeline/validate-vocab.mjs
```
