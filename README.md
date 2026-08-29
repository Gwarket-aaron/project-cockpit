# Project Cockpit

[![Package validation](https://github.com/Gwarket-aaron/project-cockpit/actions/workflows/validate.yml/badge.svg)](https://github.com/Gwarket-aaron/project-cockpit/actions/workflows/validate.yml)
[![Release](https://img.shields.io/github/v/release/Gwarket-aaron/project-cockpit)](https://github.com/Gwarket-aaron/project-cockpit/releases/latest)

一個只在瀏覽器本機運作的多專案工作台。它保存每個專案的目前階段、狀況、問題與下一步，讓你在工作中斷後快速接回脈絡。

沒有帳號、後端、資料庫、追蹤程式或線上服務。所有示範內容均為合成資料。

Current release: `v1.0.0`

## 快速檢視

| 時間 | 建議操作 | 可以確認什麼 |
| --- | --- | --- |
| 30 秒 | 閱讀下方「目前功能」與「資料邊界」 | 產品解決的問題、刻意不做的範圍 |
| 2 分鐘 | 下載 [latest release](https://github.com/Gwarket-aaron/project-cockpit/releases/latest)，開啟 `index.html` | 不需帳號或安裝即可操作的完整本機流程 |
| 5 分鐘 | 查看 [VALIDATION.md](VALIDATION.md) 與上方通過的檢查徽章 | 自動檢查、手動驗收與尚未宣稱的證據 |

面試官或第一次造訪的使用者，可以依序檢查：新增專案 → 更新階段與下一步 → 匯出 JSON 備份。

## 使用方式

最簡單的方式是雙擊 `start.cmd`，也可以直接開啟 `index.html`。

若瀏覽器限制本機檔案功能，可在此資料夾執行：

```powershell
python -m http.server 4173
```

接著開啟 <http://localhost:4173>。

第一次開啟會顯示三個合成示範專案。按下「重設示範資料」會以這些資料取代目前瀏覽器中的 Project Cockpit 資料，操作前請先匯出備份。

## 目前功能

- 大專案分為定義、規劃、執行、收尾四階段
- 每個階段保存狀況、問題與下一步紀錄
- 標記目前階段與是否卡住
- 日常待辦快速輸入與完成
- 完成的專案及待辦集中移到「已解決」
- 已解決項目可恢復
- 專案搜尋與階段篩選
- 瀏覽器 `localStorage` 自動保存
- JSON 匯出與匯入

## 資料邊界

所有資料只存在目前瀏覽器。清除瀏覽器網站資料時可能一併刪除，請用「匯出」定期備份。

匯出的 JSON 可能包含你輸入的專案內容。請依資料敏感度自行保管，不要提交到公開 repository。

## 目前不包含

- 雲端同步與多人協作
- 帳號與權限管理
- 通知與外部整合
- 行動裝置原生應用程式

## 驗證

執行公開套件檢查：

```powershell
pwsh -File ./tests/validate-package.ps1
```

手動驗收項目與已知邊界請見 [VALIDATION.md](VALIDATION.md)。

## License

Project Cockpit 以 [MIT License](LICENSE) 發布。
