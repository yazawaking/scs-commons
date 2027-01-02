# 『SCS評価ドットコム』独自ドメイン・レビュー受信・本番鍵セットアップ手順（維持費最小・サーバー代0円）

## 1. 独自ドメイン（`scs-hyoka.com`）を GitHub Org (`scs-hyoka`) ＋ Cloudflare Pages で運用する構成

公開OSSとしての監査可能性（誰でもコードを確認できる透明性）と、最高水準のHTTPセキュリティヘッダ（`frame-ancestors 'none'`・`HSTS`・`X-Frame-Options`・`nosniff`・`COOP/CORP`）および DDoS/DNSSEC 保護を **月額0円** で両立するため、以下の構成を採用しています。

1. **公開リポジトリ（GitHub Organization）**：`https://github.com/scs-hyoka/scs-commons`（Orgメンバー公開設定を Private にし、専用メンテナー名義のクリーンな履歴で公開）。
2. **DNS ＆ SSL ＆ エッジ配信（Cloudflare 無料プラン）**：
   - Cloudflare に `scs-hyoka.com` ゾーンを追加し、お名前.com のネームサーバーを Cloudflare 指定の2本へ切り替え（DNSSEC 有効化・SSL/TLS モードは Full (Strict)）。
   - Cloudflare Pages を `scs-hyoka/scs-commons`（`main` ブランチ）に接続し、公開ディレクトリを `web` に設定。
   - `web/_headers` により全HTTPレスポンスへ厳格CSP・HSTS・クリックジャッキング防止ヘッダを自動付与。
   - Custom domain に `scs-hyoka.com`（および必要に応じて `www.scs-hyoka.com` → `https://scs-hyoka.com` リダイレクト）を接続。

---

## 2. ログイン不要の「30秒レビューコメント」を Google スプレッドシートで自動受信する手順（完全0円）

現在の画面には「感想・要望」モーダルが実装済みです（未設定時はクリップボードコピー＋入力内容入りのGitHub Issue投稿リンクが自動で開きます）。
非公開でスプレッドシートに直接集めたい場合は、以下の15行の Google Apps Script（GAS）を貼るだけで**回答者のログイン一切不要・維持費0円**で直結できます。

1. Google スプレッドシートを新規作成し、メニュー「拡張機能 ＞ Apps Script」を開きます。
2. 以下のコードを貼り付けて保存し、「デプロイ ＞ 新しいデプロイ ＞ 種類：ウェブアプリ（アクセスできるユーザー：**全員**）」でデプロイします。

```javascript
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    new Date(),
    data.rating || "",
    data.role || "",
    data.comment || "",
    data.page || ""
  ]);
  return ContentService.createTextOutput("OK");
}
```

3. 発行された `https://script.google.com/macros/s/.../exec` のURLを、`web/src/app.js` 冒頭の `FEEDBACK_WEBHOOK_URL = "..."` に1行入れてビルドすれば、ボタン1発でスプレッドシートにレビューが貯まります。

---

## 3. 2027年3月 本稼働時の「確認責任者 RSA-2048 公開鍵」固定手順

1. サイトの **「専門家レビュアー画面」** を開き、**「本番用RSA-2048鍵ペアを新規生成して保存」** を押します。
2. ダウンロードされた2ファイルのうち：
   - `scs_reviewer_PRIVATE_KEY_DO_NOT_SHARE_*.jwk`（**秘密鍵**）：絶対に外部公開せず、あなたの手元のPC（およびバックアップUSB等）のみに保管します。
   - `scs_reviewer_PUBLIC_KEY_*.jwk`（**公開鍵**）：中身（JSON）を `web/src/app.js` の `activeReviewerPublicJwk` 初期値として埋め込んでデプロイすれば、全申請企業のブラウザが常にあなたの本番公開鍵で `.scs.enc` を暗号化するようになります。
