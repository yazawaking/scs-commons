# 『SCS評価ドットコム』独自ドメイン・レビュー受信・本番鍵セットアップ手順（維持費最小・サーバー代0円）

## 1. 独自ドメイン（例：`scs-hyoka.com`）を GitHub Pages に接続する手順

『応用情報技術者試験ドットコム（`ap-siken.com`）』と同様、検索結果でのクリック率とデファクト感を最大化するには独自ドメインの接続が効果的です（Cloudflare Registrar や お名前.com / Value-Domain 等で `.com` は年額約1,500円前後、ホスティング代は GitHub Pages のまま永久0円です）。

1. **ドメイン取得**：`scs-hyoka.com`（または `scs-seido.com`）を取得します。
2. **DNSレコード設定**：ドメイン管理画面で以下のレコードを設定します。
   - `A` レコード（`@`）：
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - `CNAME` レコード（`www`）：`yazawaking.github.io`
3. **リポジトリ設定**：
   - `web/CNAME` というファイル名で `scs-hyoka.com` と1行だけ書いたファイルを追加して `main` にマージします。
   - GitHubリポジトリの **Settings → Pages → Custom domain** に `scs-hyoka.com` を入力し、**Enforce HTTPS** にチェックを入れます。
   - `web/src/template.html` 内の `og:url` / `og:image` / `canonical` を `https://scs-hyoka.com/` に書き換えれば完了です。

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
