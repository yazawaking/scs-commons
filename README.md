# SCS Commons（SCSコモンズ）

> **日本のサプライチェーン防衛は、不安を煽る高額コンサルの食い物ではなく、すべての企業がアクセスできる「共有財（コモンズ）」であるべきだ。**

`SCS Commons` は、経済産業省・内閣官房およびIPA（情報処理推進機構）が推進する **「サプライチェーン強化に向けたセキュリティ対策評価制度（SCS評価制度）」** において、中小企業が高額な「コンプライアンス翻訳税」を払うことなく、**通信ゼロ・運営維持費ゼロ・完全無料**で実質的なセキュリティ強化と ★3（および将来の ★4）申請準備・証跡パッケージ化を完結できるデジタル公共財（Digital Public Goods）OSSプロジェクトです。

---

## 4つのプロジェクト憲章（Manifesto）

1. **「書類代」ではなく「本当の守り」に予算を回そう（No More FUD Tax）**  
   中小企業の貴重なキャッシュは、ガイドラインを翻訳してExcelを埋める100万円のコンサル代ではなく、多要素認証（MFA）・分離バックアップ・パッチ管理という「本当に会社を守る対策」に使われるべきである。
2. **ハリボテの★3は1社も作らない（Real Security by UX）**  
   嘘のテンプレで審査だけ通すツールは作らない。「一番ラクなガイドに従って手を動かしたら、自然とランサムウェアで死なない設定と初動訓練が完了していた」というUXで日本の産業基盤を底上げする。
3. **ゼロ知識・外部通信ゼロ・永久無料（Zero-Knowledge Public Good）**  
   企業の未対策情報や社内構成は外部サーバへ1バイトも送信しない。すべて手元のブラウザ内で完結し、広告も営業リスト化も一切存在しないことをオープンソースコードで証明する。
4. **専門家の知性に敬意と連帯の仕組みを（Empower Ethical Specialists）**  
   ソフトウェアが95%の棚卸し・規程整備・網羅性/一貫性検証（`SCS-410` 表3 Linter）・SHA-256ハッシュ計算（`SCS-610`）を標準化することで、情報処理安全確保支援士（SCSセキュリティ専門家）が90分で確認・助言を完結できる共通規格（`SCS Commons Bundle`）を提供し、**明朗定額確認・地域プロボノ・企業内セキスペ同士の0円相互確認（ピアレビュー）**を実現する。

---

## リポジトリ構成（Specification & Rule Engine Foundation）

| パス | 内容 |
| :--- | :--- |
| [`web/index.html`](web/index.html) | **SCS Commons コアWebアプリ（v0.1 MVP）**：5分ライト診断（20問）→ ★3ギャップ分析 → 環境別技術助言・パパっと規程メーカー・15分訓練記録・公式CSV＆SHA-256出力（外部通信0バイト） |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | **普及・日本のデファクト化までの全体ロードマップ（仮）**（Phase 1〜Phase 4） |
| [`docs/STAR3_81_REVERSE_LOOKUP_DICTIONARY.md`](docs/STAR3_81_REVERSE_LOOKUP_DICTIONARY.md) | **★3 全81評価基準（全108チェック行・89回答セル）＋適用範囲12問の完全逆引き辞書** |
| [`docs/BLUEPRINT.md`](docs/BLUEPRINT.md) | 戦略・思想・ゼロコストAI連携（ローカル匿名化プロンプトコンパイラ）・90分レビュアーモード設計書 |
| [`templates/SCS-DOC-01_basic_policy.md`](templates/SCS-DOC-01_basic_policy.md) | 標準文書①：**情報セキュリティ基本方針**（`1-3-1-1`〜`1-3-1-3` 完全準拠） |
| [`templates/SCS-DOC-02_management_regulations.md`](templates/SCS-DOC-02_management_regulations.md) | 標準文書②：**情報セキュリティ管理規程＋別紙『取引先機密・インシデント覚書』**（IPA付録5互換・全規程系要求網羅） |
| [`templates/SCS-DOC-03_incident_bcp_manual.md`](templates/SCS-DOC-03_incident_bcp_manual.md) | 標準文書③：**セキュリティインシデント対応・事業継続（BCP）手順書**（5段階フロー・連絡網・報告様式・RTO/リストア手順） |
| [`templates/SCS-DOC-04_integrated_asset_ledgers.md`](templates/SCS-DOC-04_integrated_asset_ledgers.md) | 標準文書④：**IT資産・ネットワーク・外部接続・特権・FW統合管理台帳**（`3-1-4-3` 重要機密6項目等完全一致） |
| [`templates/SCS-DOC-05_annual_inspection_and_drill_log.md`](templates/SCS-DOC-05_annual_inspection_and_drill_log.md) | 標準文書⑤：**年次セキュリティ統合点検・教育訓練記録簿**（全6年次点検項目＋20分机上訓練4必須記録を年1回60分に統合） |
| [`data/star3_rules_v1.json`](data/star3_rules_v1.json) | 機械可読ルールエンジン辞書（`SCS-410AP v1.0.1` の全セル座標 `R19`〜`R126` 1対1バインディング済） |
| [`data/it_cartridges_v1.json`](data/it_cartridges_v1.json) | 中小企業向け15問IT環境プロファイル＆技術スタック・カートリッジ定義 |
| [`data/scope_questions_v1.json`](data/scope_questions_v1.json) | `Sheet 1（適用範囲 Q1〜Q12）` 逆引き＆一貫性制約ルール定義 |
| [`data/experts_schema_v1.json`](data/experts_schema_v1.json) | GitHub PR連動・サーバーレス良心的SCSセキュリティ専門家＆0円相互確認ギルド名鑑スキーマ |
| [`scripts/validate_commons_spec.py`](scripts/validate_commons_spec.py) | 公式Excelセル座標・全81基準網羅性・5大文書参照整合性の自動検証テスト |

## 仕様検証の実行方法

```bash
python3 scripts/build_rules_dictionary.py
python3 scripts/validate_commons_spec.py
```
