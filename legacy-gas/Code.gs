/**
 * Google Apps Script 核心後端腳本 (Code.gs)
 * 負責渲染網頁，以及與前端 google.script.run 對接的資料存取函數
 */

/**
 * 安全取得 Sheet1 工作表或當前活動工作表，防止多 Sheet 衝突
 */
function getSheetSafe() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Sheet1");
  if (!sheet) {
    sheet = ss.getActiveSheet() || ss.getSheets()[0];
  }
  return sheet;
}

function doGet(e) {
  // 如果請求有 ?action=getUsers 參數，才進行 JSON 形式的 API 回傳 (保留傳統對接)
  if (e && e.parameter && e.parameter.action === "getUsers") {
    const requester = e.parameter.username || "";
    return getUsersApi(requester);
  }
  
  // 預設渲染並返回 HTML 遊戲畫面
  return HtmlService.createTemplateFromFile('index')
      .evaluate()
      .setTitle("寶可夢英語冒險世界 PokeEnglish")
      .setSandboxMode(HtmlService.SandboxMode.IFRAME)
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// 傳統的 POST API 對接 (保留傳統對接)
function doPost(e) {
  try {
    const postData = JSON.parse(e.postData.contents);
    const result = saveSingleUser(postData);
    if (result.status === "success") {
      return createJsonResponse({ status: "success", message: "Data synchronized successfully" });
    } else {
      return createJsonResponse({ status: "error", message: result.message });
    }
  } catch (error) {
    return createJsonResponse({ status: "error", message: error.toString() });
  }
}

// 提供給傳統 POST API 的回覆格式
function createJsonResponse(data) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// 供傳統 API doGet 呼叫的函數
function getUsersApi(requesterUsername) {
  const users = getCloudUsers(requesterUsername);
  return createJsonResponse(users);
}

// ==========================================
// 🚀 供前端 google.script.run 直接異步呼叫的雲端函數
// ==========================================

/**
 * 自動檢查並升級試算表表頭，確保包含所有最新欄位
 */
function upgradeHeadersIfNeeded(sheet) {
  const expectedHeaders = [
    "Username", 
    "Avatar", 
    "Level", 
    "XP", 
    "CapturedPokemons", 
    "LastPlayed", 
    "TodayPlayTime", 
    "EnergyLeft",
    "PvPWins",
    "PvPLosses",
    "Password",
    "BattleHistory",
    "DifficultyLevel",
    "DifficultyScore",
    "Coins",
    "PokemonTraining",
    "PlayTimeLimit",
    "SoundEnabled"
  ];
  
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(expectedHeaders);
    return expectedHeaders;
  }
  
  const currentHeaders = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0];
  let modified = false;
  
  expectedHeaders.forEach(header => {
    if (currentHeaders.indexOf(header) === -1) {
      currentHeaders.push(header);
      modified = true;
    }
  });
  
  if (modified) {
    sheet.getRange(1, 1, 1, currentHeaders.length).setValues([currentHeaders]);
  }
  return currentHeaders;
}

/**
 * 取得試算表內的所有訓練家資料，抹除除了請求者以外的密碼欄位以策安全
 */
function getCloudUsers(requesterUsername) {
  try {
    const sheet = getSheetSafe();
    const headers = upgradeHeadersIfNeeded(sheet);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) {
      return [];
    }
    
    const users = [];
    const passwordIndex = headers.indexOf("Password");
    const usernameIndex = headers.indexOf("Username");
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const user = {};
      for (let j = 0; j < headers.length; j++) {
        let value = row[j];
        if (value === undefined) {
          value = "";
        }
        
        // 安全轉換 Date 物件為字串，防止 google.script.run 序列化失敗卡死
        if (value instanceof Date) {
          try {
            value = Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
          } catch (e) {
            try {
              value = value.toISOString().split('T')[0];
            } catch (e2) {
              value = "";
            }
          }
        }
        
        // 解析 JSON 字串
        if ((headers[j] === "CapturedPokemons" || headers[j] === "PokemonTraining") && typeof value === "string") {
          try {
            value = JSON.parse(value);
          } catch (err) {
            value = {};
          }
        }
        
        // 解析 BattleHistory JSON 字串
        if (headers[j] === "BattleHistory" && typeof value === "string") {
          try {
            value = JSON.parse(value);
          } catch (err) {
            value = [];
          }
        }
        
        // 安全防護：如果是密碼欄位且非請求者本人，則抹除
        if (headers[j] === "Password" && passwordIndex !== -1 && usernameIndex !== -1) {
          const rowUsername = row[usernameIndex];
          if (!requesterUsername || rowUsername !== requesterUsername) {
            value = "";
          }
        }
        
        user[headers[j]] = value;
      }
      users.push(user);
    }
    return users;
  } catch (error) {
    Logger.log("getCloudUsers error: " + error.toString());
    return [];
  }
}

/**
 * 儲存或更新單一訓練家進度至試算表
 */
function saveSingleUser(postData) {
  try {
    const sheet = getSheetSafe();
    const headers = upgradeHeadersIfNeeded(sheet);
    
    const data = sheet.getDataRange().getValues();
    const usernameIndex = headers.indexOf("Username");
    
    let userRowIndex = -1;
    if (usernameIndex !== -1) {
      for (let i = 1; i < data.length; i++) {
        if (data[i][usernameIndex] === postData.Username) {
          userRowIndex = i + 1; // 轉為試算表以 1 為起始的行數
          break;
        }
      }
    }
    
    // 根據 headers 的順序，動態構建要寫入的陣列
    const rowData = headers.map(header => {
      switch (header) {
        case "Username": return postData.Username;
        case "Avatar": return postData.Avatar || "🐹";
        case "Level": return Number(postData.Level) || 1;
        case "XP": return Number(postData.XP) || 0;
        case "CapturedPokemons": 
          return typeof postData.CapturedPokemons === "object" ? JSON.stringify(postData.CapturedPokemons) : postData.CapturedPokemons;
        case "LastPlayed": return postData.LastPlayed || "";
        case "TodayPlayTime": return Number(postData.TodayPlayTime) || 0;
        case "EnergyLeft": return Number(postData.EnergyLeft) !== undefined ? Number(postData.EnergyLeft) : 900;
        case "PvPWins": return Number(postData.PvPWins) || 0;
        case "PvPLosses": return Number(postData.PvPLosses) || 0;
        case "Password": return postData.Password || "";
        case "BattleHistory":
          return typeof postData.BattleHistory === "object" ? JSON.stringify(postData.BattleHistory) : postData.BattleHistory;
        case "DifficultyLevel": return Number(postData.DifficultyLevel) || 1;
        case "DifficultyScore": return Number(postData.DifficultyScore) || 50;
        case "Coins": return Number(postData.Coins) || 0;
        case "PokemonTraining":
          return typeof postData.PokemonTraining === "object" ? JSON.stringify(postData.PokemonTraining) : postData.PokemonTraining;
        case "PlayTimeLimit": return Number(postData.PlayTimeLimit) || 15;
        case "SoundEnabled": return postData.SoundEnabled !== undefined ? postData.SoundEnabled : true;
        default: return "";
      }
    });
    
    if (userRowIndex !== -1) {
      const range = sheet.getRange(userRowIndex, 1, 1, rowData.length);
      range.setValues([rowData]);
    } else {
      // 追加新訓練家
      sheet.appendRow(rowData);
    }
    
    return { status: "success" };
  } catch (error) {
    Logger.log("saveSingleUser error: " + error.toString());
    return { status: "error", message: error.toString() };
  }
}
