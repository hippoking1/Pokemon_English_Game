# Firebase 後端串接設定指南

PokeEnglish v2.0 內建雙儲存層架構：
- **未設定 Firebase 金鑰時**：自動啟用本機 Demo Fallback 模式（LocalStorage + SHA-256 密碼雜湊 + 內建 5 名模擬競技場對手），零設定即可完整遊玩。
- **設定 Firebase 金鑰後**：自動切換為 Firebase Auth + Firestore 雲端同步與全服多人排行榜／競技場。

---

## 步驟 1：建立 Firebase 專案與 Web App

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立新專案（例如 `poke-english-game`）。
2. 點選專案首頁的 **Web 圖示 (`</>`)** 註冊 Web 應用程式，取得 `firebaseConfig` 六組參數。

## 步驟 2：開啟 Authentication 登入方式

前往 **Build → Authentication → Sign-in method**，啟用：
1. **電子郵件/密碼（Email/Password）**：供「訓練家名稱＋密碼」免信箱加密登入使用（系統自動將名稱 SHA-256 雜湊為內部虛擬帳號，不存明文密碼）。
2. **Google**：供「Google 帳號一鍵登入」使用。
3. 前往 **Authentication → Settings → Authorized domains**，新增 GitHub Pages 網域：`hippoking1.github.io`。

## 步驟 3：建立 Firestore 資料庫與安全規則

1. 前往 **Build → Firestore Database → 建立資料庫**（建議選擇 `asia-east1` 台灣機房）。
2. 切換到 **Rules（規則）** 分頁，完整貼入本專案根目錄的 [`firestore.rules`](../firestore.rules) 並點選 **發佈**。
3. **建立排行榜複合索引**：首次開啟競技場排行榜時，若瀏覽器 Console 出現 Firestore composite index 連結，點擊一次即可自動建立 `publicProfiles (level DESC, pvpWins DESC)` 索引。

## 步驟 4：本機與 GitHub Pages 環境變數

### 本機開發
複製 `.env.example` 為 `.env` 並填入六組參數：
```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

### GitHub Pages 自動部署
1. 前往 GitHub Repo **Settings → Pages**，將 **Source** 設為 **GitHub Actions**。
2. 前往 **Settings → Secrets and variables → Actions → New repository secret**，依序新增上述 6 個 `VITE_FIREBASE_*` Secret。
3. 之後每次推送至 `main`（或手動觸發 Actions Workflow），GitHub Actions 會自動測試、編譯並注入金鑰部署上線。
