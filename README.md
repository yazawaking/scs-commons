# SCS評価ドットコム（`yazawaking/scs-commons`）

> **経産省・IPA「サプライチェーン強化に向けたセキュリティ対策評価制度（SCS評価制度・★3）」の5分簡易チェック、環境別対策手順、標準5大規程（Word/PDF）、公式形式Excel（`SCS-410AP.xlsx`）、適用範囲図を、ブラウザ内完結・外部通信ゼロで無料提供する非公式・公益オープンソース支援ポータル。**

- **公開Webポータル（Product 1 / PC・スマホ対応・登録不要・完全無料）**：**https://yazawaking.github.io/scs-commons/** （独自ドメイン移行先：`scs-hyoka.com`）

---

## v2.0 アーキテクチャ：2プロダクト完全分離（Security by Design）

本リポジトリは **Product 1（完全静的・外部通信ゼロのセルフ診断＆書類作成MVP）** です。個人情報・証跡画像・専門家の署名権限を扱う **Product 2（`cert.scs-hyoka.com`）** とはリポジトリ・オリジン・データ境界を物理的に分離しています。

| プロダクト | 役割 | 通信・データ保持 |
| :--- | :--- | :--- |
| **Product 1（本リポジトリ）**<br/>`scs-hyoka.com` | 5分簡易診断・対策手順・標準5大規程（Word/PDF）・公式 `SCS-410AP.xlsx`・適用範囲図生成・引き継ぎパッケージ（`.scs-handoff.json`）出力 | **`Content-Security-Policy: connect-src 'none'`**<br/>外部通信0件・DB0個・タブを閉じると消去 |
| **Product 2（別リポジトリ・開発予定）**<br/>`cert.scs-hyoka.com` | Cloudflare Turnstile＋法人メールOTP＋社名と回答を結合保持しない **Split-Vault二重盲検DB**＋保持ゼロAI一次採点＋登録セキスペ最終確認＆署名（2027年3月IPA申請開始に合わせ本稼働） | `.scs-handoff.json` のみ受付（白紙フォームなし） |

---

## 主な機能（5ステップ完結）

1. **はじめに・全体像**：登録不要・営業勧誘なし・3つの成果物・情シス/調達部門向け検証仕様・よくある質問（Microdata FAQPage）。
2. **5分簡易チェック（全20問・5分割）**：IT環境6問＋現状対策14問で、全81評価基準のうち「対象外（自動免除）項目」と「対応が必要な項目」を自動仕分け。
3. **診断結果と対策手順**：Microsoft 365 / Google Workspace / Windows 11 / Mac / 法人ルータ別に、追加費用なしで基準を満たす手順と保守業者確認メール文例を提示。
4. **標準5大規程・台帳メーカー（純正 Word `.docx` ／ PDF 出力）**：会社名を入れるだけで、SCS ★3全条項に対応した5文書（取引先覚書ひな形つき）をブラウザ内で直接生成。
5. **点検記録・公式Excel（`SCS-410AP.xlsx`）・適用範囲図・引き継ぎ出力**：
   - 年次点検6項目＋初動確認4ステップの記録確定
   - `SCS-410 図1` 準拠ネットワーク境界概要図（SVG/PDF）
   - `SCS-410AP v1.0.1` 準拠2シート全108行 `.xlsx` および `.csv`（数式インジェクション対策済）
   - 署名後PDFの `SHA-256` ハッシュ値計算（様式-1用）
   - 全5項目プレフライト合格時のみ出力できる **引き継ぎパッケージ（`.scs-handoff.json`）** と途中保存・再開（`.scs-draft.json`）

---

## セキュリティ保証（CIで毎回自動検証）

- **厳格CSP強制**：`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`
- **インラインJS・`on*=` 属性・外部通信API（`fetch` 等）すべて0件**（開発者ツールの Network タブで外部送信0件を即座に確認可能）
- **XSS・数式インジェクション・Prototype Pollution 防御**：全 `innerHTML`/Markdown/SVG エスケープ、`.xlsx`/`.csv` の `= + - @ \t \r`（全角含む）無害化、インポートJSONの512KB上限・SHA-256改ざん検知・`__proto__`/`constructor` 拒否
- **GitHub Actions 40桁コミットSHA固定** および `scripts/verify_static_security.py` によるデプロイ前自動ゲート

---

## 運営・監修者

- **中川 紘輔（ナカガワ コウスケ）**
- **保有資格**：情報処理安全確保支援士（登録セキスペ・登録番号：第029779号）
- **略歴・運営趣旨**：2021年東京大学工学部卒、2023年東京大学大学院情報理工学系研究科電子情報学専攻修了、修士（情報理工学）。日系大手企業の情報システム部門でセキュリティ対策業務に従事。「日本のサイバーセキュリティを向上させたい」という志から、営業電話・製品販売・有償コンサル勧誘を一切行わない個人発の公益オープンソースプロジェクトとして無償公開しています。

---

## ビルド・自動セキュリティ検証コマンド

```bash
python3 scripts/build_rules_dictionary.py
python3 scripts/validate_commons_spec.py
python3 scripts/build_webapp_data.py
python3 scripts/verify_static_security.py
```

独自ドメイン（`scs-hyoka.com`）のGitHub Pages接続手順は [`docs/DOMAIN_AND_FEEDBACK_SETUP.md`](docs/DOMAIN_AND_FEEDBACK_SETUP.md) を参照してください。

## 免責事項

当サイト（SCS評価ドットコム）および本リポジトリは、経済産業省・IPA公開資料（SCS-400 Ver.1.1 / SCS-410 v1.0.1 / SCS-710 等）に基づき個人で開発・無償公開している非公式の支援ツールであり、経済産業省・IPAの公式ツールではありません。各組織の実態に合わせた確認および記載内容の真実性に関する責任は利用組織に帰属し、本ツールの利用により完全なセキュリティ確保や審査適合を保証するものではありません。
