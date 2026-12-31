#!/usr/bin/env python3
"""
Builds and validates the complete SCS Commons Star 3 Reverse-Lookup Rule Dictionary:
- data/it_cartridges_v1.json (SME 15-question IT profile & stack cartridges)
- data/scope_questions_v1.json (Sheet 1 Q1-Q12 reverse-lookup & consistency rules)
- data/star3_rules_v1.json (All 81 Star 3 criteria / 108 check rows mapped 1:1 to SCS-410AP v1.0.1)
- docs/STAR3_81_REVERSE_LOOKUP_DICTIONARY.md (Human-readable complete 81-criteria reference)
"""
import json
import os
import re

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

os.makedirs(f"{REPO}/data", exist_ok=True)
os.makedirs(f"{REPO}/docs", exist_ok=True)
os.makedirs(f"{REPO}/scripts", exist_ok=True)

with open(f"{REPO}/data/ipa_scs410ap_star3_source.json", encoding="utf-8") as f:
    raw_criteria = json.load(f)

# 1. IT Profile & Stack Cartridges Schema (15 simple selections for SMEs)
it_cartridges = {
    "schemaVersion": "1.0.0",
    "targetStandard": "IPA SCS-400 Ver.1.1 / SCS-410 v1.0.1",
    "profileQuestions": [
        {"id": "scopeUnit", "label": "取得単位（Sheet1 Q1）", "options": ["FULL_CORP", "DIVISION", "GROUP"], "default": "FULL_CORP"},
        {"id": "cloudSuite", "label": "主要グループウェア・クラウドストレージ", "options": ["M365_BIZ_PREMIUM", "M365_BIZ_STANDARD", "GOOGLE_WORKSPACE", "OTHER_SAAS"], "default": "M365_BIZ_STANDARD"},
        {"id": "endpointOs", "label": "主な業務PCのOS・保護構成", "options": ["WIN11_DEFENDER", "WIN11_EDR", "MACOS_STANDARD", "MIXED_WIN_MAC"], "default": "WIN11_DEFENDER"},
        {"id": "serverInfra", "label": "サーバ保有形態", "options": ["NO_ONPREM_SERVER", "ONPREM_SERVER", "CLOUD_IAAS"], "default": "NO_ONPREM_SERVER"},
        {"id": "publicServer", "label": "インターネット公開サーバ（自社管理Web/メールサーバ等）の有無", "options": ["NONE", "HAS_PUBLIC_SERVER"], "default": "NONE"},
        {"id": "networkBoundary", "label": "拠点インターネット境界機器", "options": ["ROUTER_FW_STANDARD", "UTM_MANAGED"], "default": "ROUTER_FW_STANDARD"},
        {"id": "hasGuestWifi", "label": "来客用Wi-Fiや製造設備等の適用除外ネットワークの有無", "options": [True, False], "default": True},
        {"id": "hasInHouseDev", "label": "自社システム・ソフトウェアの開発環境保有有無", "options": [True, False], "default": False},
        {"id": "hasSmartDevices", "label": "業務データを扱うスマホ・タブレット（通話/SMS/MFA専用機を除く）の有無", "options": [True, False], "default": False},
        {"id": "usesUsbMedia", "label": "USBメモリ等の外部記憶媒体の業務利用有無", "options": [True, False], "default": False},
        {"id": "hasDispatchOrSeconded", "label": "派遣社員・受入出向者の有無", "options": [True, False], "default": False},
        {"id": "sharesConfidentialWithPartners", "label": "取引先・子会社との機密情報共有の有無", "options": [True, False], "default": True},
        {"id": "storesHighConfidentialInCloud", "label": "クラウドサービス上での「重要な機密情報」取扱いの有無", "options": [True, False], "default": True},
        {"id": "backupIsolationType", "label": "重要な機密情報の遠隔地・分離バックアップ方式", "options": ["SEPARATE_CLOUD_BACKUP", "OFFLINE_EXTERNAL_MEDIA", "IMMUTABLE_STORAGE"], "default": "SEPARATE_CLOUD_BACKUP"},
        {"id": "hasBcpCriticalSystem", "label": "事業継続上重要なシステムの有無", "options": [True, False], "default": True}
    ]
}

# 2. Sheet 1 Scope Questions (Q1 - Q12) Reverse-Lookup Rules
scope_questions = [
    {
        "qNo": "1.",
        "excelRow": 3,
        "question": "取得単位は、以下のいずれに該当しますか？（a. 法人全体 / b. 法人のうちの一部 / c. 複数法人を含む企業グループ）",
        "autoMapping": {
            "FULL_CORP": "a. 法人全体",
            "DIVISION": "b. 法人のうちの一部(事業部等)",
            "GROUP": "c. 複数法人を含む企業グループ"
        },
        "branches": {
            "1-1.": "（b選択時のみ）対象事業部名および当該事業部における情報セキュリティ責任者（役職・所属）を明記",
            "1-2.": "（c選択時のみ）グループ共通IT基盤の利用有無（はい／いいえ）",
            "1-3.": "（c選択時のみ）グループ共通セキュリティ対応方針（SCS-DOC-01）の適用有無（はい／いいえ）"
        }
    },
    {
        "qNo": "2.",
        "excelRow": 7,
        "question": "適用範囲として設定した範囲を説明してください。",
        "template": "{{org_name}}（{{scope_unit_label}}）における全ての業務ネットワーク（{{hq_location}}等の社内LAN・業務用Wi-Fi）、全従業者等が業務利用する情報端末（PC{{mobile_clause}}）、および業務で利用するクラウドサービス（{{primary_cloud_suite}}等）を含むIT基盤一式。"
    },
    {
        "qNo": "3.",
        "excelRow": 8,
        "question": "適用範囲に含まれるインターネット公開サーバの一覧を回答してください。",
        "autoMapping": {
            "NONE": "該当なし（自社で管理・運用するインターネット公開サーバは保有しておらず、コーポレートサイト・メール等は外部SaaS/レンタル事業者管理サービスを利用）",
            "HAS_PUBLIC_SERVER": "SCS-DOC-04（統合管理台帳 台帳2・台帳3-C）に記載の公開サーバ：{{public_server_list}}"
        },
        "consistencyRule": "NONEの場合、Sheet2 4-5-1-5のインバウンド許可ポートは原則0件（またはVPNのみ）でなければならない。"
    },
    {
        "qNo": "4.",
        "excelRow": 9,
        "question": "適用範囲の境界を構成する機器等に対してどのような保護対策を講じているかを説明してください。",
        "template": "インターネットとの境界にファイアウォール機能を有する業務用ルータ／UTM（{{router_maker}} {{router_model}}）を設置し、①初期管理パスワードの強固な一意パスワードへの変更およびWAN側からのリモート管理無効化、②未認証インバウンド通信の原則全遮断（Deny All）、③ファームウェア最新化（重大脆弱性は14日以内適用）を実施している。"
    },
    {
        "qNo": "5.",
        "excelRow": 10,
        "question": "適用範囲から除外したものには具体的に何が含まれるかを説明してください。",
        "autoMapping": {
            "DEFAULT_NO_EXCLUSION": "除外対象なし（ただし、SCS-620解説書に基づき、業務上の通話・SMS・多要素認証アプリのみに利用する個人所有スマートフォンは適用範囲に含めない）。",
            "HAS_GUEST_OR_OT": "①来客用ゲストWi-Fiネットワーク、②社内業務LANから物理的・論理的に分離されたスタンドアロン工作機械／専用設備、③通話・SMS・多要素認証アプリのみに利用する個人所有スマートフォン。"
        }
    },
    {
        "qNo": "6.",
        "excelRow": 11,
        "question": "適用範囲との境界においてどのような保護対策を講じているかを説明してください。",
        "autoMapping": {
            "DEFAULT_NO_EXCLUSION": "適用範囲から除外した業務ネットワークは存在しないため該当なし。",
            "HAS_GUEST_OR_OT": "境界ルータ／スイッチのVLAN分離およびファイアウォールアクセス制御（ゲスト分離機能）により、除外ネットワーク（来客用ゲストWi-Fi等）から適用範囲内の社内業務LAN・端末への通信を全面遮断している。"
        }
    },
    {
        "qNo": "7.",
        "excelRow": 12,
        "question": "適用範囲内で保有する「機密情報」の一覧を回答してください。",
        "template": "①取引先受領図面・仕様書・技術資料、②顧客・取引先担当者情報および受発注・見積データ、③社内人事・給与・財務情報、④社内業務マニュアル・システム設定情報（SCS-DOC-04 台帳1【極秘】【社外秘】登録情報）。",
        "consistencyRule": "質問No.8（重要な機密情報）の全てを包含していること（Q7 ⊇ Q8）。"
    },
    {
        "qNo": "8.",
        "excelRow": 13,
        "question": "適用範囲内で保有する「重要な機密情報」の一覧を回答してください。",
        "template": "①取引先から受領した非公開の設計図面・仕様書・技術データ、②顧客・取引先の受発注・単価情報、③人事労務・マイナンバー・非公開財務情報（SCS-DOC-04 台帳1【極秘】区分情報）。",
        "consistencyRule": "Sheet2 3-1-4-3（6項目台帳）、4-1-3-2（クラウドMFA）、4-3-4-2（遠隔地バックアップ）の対象と完全一致させること。"
    },
    {
        "qNo": "9.",
        "excelRow": 14,
        "question": "適用範囲内で保有する「事業継続上重要な情報」の一覧を回答してください。",
        "template": "①受注・発注・納品管理データおよび顧客連絡先情報、②製造・業務遂行に不可欠な最新設計・作業指示データ、③システム管理者認証・復旧設定情報。"
    },
    {
        "qNo": "10.",
        "excelRow": 15,
        "question": "適用範囲における「事業継続上重要なシステム」の一覧を回答してください。",
        "template": "①{{primary_cloud_suite}}（業務メール・連絡・ファイル共有基盤）、②{{bcp_business_system}}（受発注・請求・基幹業務システム）。",
        "consistencyRule": "Sheet2 7-1-1-1（目標復旧レベル設定対象システム）と完全一致させること。"
    },
    {
        "qNo": "11.",
        "excelRow": 16,
        "question": "適用範囲における「重要な機密情報を取り扱うシステム」の一覧を回答してください。",
        "template": "①{{primary_cloud_suite}}（クラウドストレージ・メール）、②{{bcp_business_system}}（受発注・顧客管理システム）、③労務・会計クラウドシステム。",
        "consistencyRule": "クラウドサービスが含まれる場合、Sheet2 4-1-3-2の多要素認証（MFA）適用対象と完全一致させること。"
    },
    {
        "qNo": "12.",
        "excelRow": 17,
        "question": "適用範囲における「重要なシステム」の一覧を回答してください。",
        "template": "①{{primary_cloud_suite}}、②{{bcp_business_system}}、③労務・会計クラウドシステム（※質問No.10「事業継続上重要なシステム」および質問No.11「重要な機密情報を取り扱うシステム」の和集合すべてを含む）。",
        "consistencyRule": "IPA定義により必ず Q12 ⊇ (Q10 ∪ Q11) を満たすこと（自動和集合生成により不整合を物理的に防止）。"
    }
]

# 3. Complete 81-Criteria Rule Mapping Specifications
# Keyed by criterionId -> (archetype, policyRef, naSpec, plainCheck, realAction, answersByCartridge, reviewerHint, table3Axis)
RULE_SPECS = {
    # === 大分類1: ガバナンスの整備 (8 criteria) ===
    "1-2-1-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-01 第3項 / SCS-DOC-02 第2章 第2条 第1項・第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "セキュリティ統括役員（社長や担当役員）と担当部署（総務・情シス等）を決め、役割を規程に明記していますか？",
        "realAction": "統括責任者（役員1名）と実務担当部署（兼任1名でも可）を指名し、SCS-DOC-02 第2条に役職・部署名を刻印する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ基本方針（SCS-DOC-01）』第3項および『情報セキュリティ管理規程（SCS-DOC-02）』第2章 第2条（セキュリティ統括役員および担当部署の役割・責任）"
        },
        "reviewerHint": "統括役員と担当部署の双方の役割・責任が記載された文書名が挙げられているか確認。",
        "table3Axis": "網羅性"
    },
    "1-2-1-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第2条 第3項 / SCS-DOC-03 第3章 別表1",
        "na": {"type": "MANDATORY"},
        "plainCheck": "平時のセキュリティ推進で連絡を取る統括役員と担当者の連絡先リストはありますか？",
        "realAction": "SCS-DOC-03 別表1（平時・緊急時統合連絡網）に統括役員・担当窓口・IT保守会社の電話番号とメールを記入する。",
        "answers": {
            "DEFAULT": "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第3章 別表1「社内連絡先リスト（平時推進・緊急時共通）」"
        },
        "reviewerHint": "緊急時だけでなく平時の推進活動用の連絡先リスト文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "1-2-1-3": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第2条 第4項 / SCS-DOC-05 記録1-①",
        "na": {"type": "MANDATORY"},
        "plainCheck": "平時のセキュリティ体制と連絡先リストにズレがないか、年1回以上点検していますか？",
        "realAction": "SCS-DOC-05「記録1-①」を用いて現在の役職・連絡先に変更がないか初回点検を実施し、実施日を記録する。",
        "answers": {
            "DEFAULT": "・実施頻度：年1回以上（毎年{{annual_review_month}}月の年次統合点検時および組織変更時）\n・直近の実施日：{{last_inspection_date}}（『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録1-①に記録）"
        },
        "reviewerHint": "実施頻度（年1回以上）と直近実施日（確認日から1年以内）の2点が漏れなく記載されているか確認。",
        "table3Axis": "適時性"
    },
    "1-2-3-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第2章 第3条 第1項（および就業規則・秘密保持誓約書）",
        "na": {"type": "MANDATORY"},
        "plainCheck": "役員・正社員だけでなく、パート・派遣社員・受入出向者も含めた守秘義務ルールを定めていますか？",
        "realAction": "就業規則だけで役員や派遣社員が漏れるケースが多いため、全従業者等を対象と明記したSCS-DOC-02 第3条を制定・適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第2章 第3条 第1項、就業規則（服務規律・秘密保持条項）、および秘密保持誓約書（派遣・出向契約書を含む）"
        },
        "reviewerHint": "正社員だけでなく「役員、従業員、派遣社員及び受入出向者」全員をカバーする文書構成か確認。",
        "table3Axis": "網羅性"
    },
    "1-2-3-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第2章 第3条 第2項 / SCS-DOC-05 記録3",
        "na": {"type": "MANDATORY"},
        "plainCheck": "入社時や派遣・出向者の受入れ時に、守秘義務ルールをどうやって説明していますか？",
        "realAction": "受入れ初日のオリエンテーションでSCS-DOC-01/02の要点を説明し、誓約確認をSCS-DOC-05 記録3に残す運用にする。",
        "answers": {
            "DEFAULT": "入社時および派遣社員・受入出向者の受入れ初日のオリエンテーションにおいて、受入担当者より『情報セキュリティ管理規程（SCS-DOC-02）』第3条（守秘義務）および情報取扱ハンドブックを配布・口頭説明し、秘密保持誓約書の提出および『統合点検・教育訓練記録簿（SCS-DOC-05）』記録3への受領記録を行っている。"
        },
        "reviewerHint": "従業員の入社時だけでなく「社外要員（派遣・出向）の受入れ時」の説明方法が含まれているか確認。",
        "table3Axis": "正確性"
    },
    "1-3-1-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-01 全文",
        "na": {"type": "MANDATORY"},
        "plainCheck": "会社の情報セキュリティ対応方針（基本方針）を策定していますか？",
        "realAction": "代表者名入りの『情報セキュリティ基本方針（SCS-DOC-01）』を制定する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ基本方針（SCS-DOC-01）』"
        },
        "reviewerHint": "取得単位（Sheet1 Q1）全体に効力を持つ基本方針文書名が記載されているか確認。",
        "table3Axis": "網羅性"
    },
    "1-3-1-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-01 第5項 第1号",
        "na": {"type": "MANDATORY"},
        "plainCheck": "その基本方針を、全スタッフ（派遣・出向含む）がいつでも見られる状態にしていますか？",
        "realAction": "社内共有ドライブ（SharePoint/Googleドライブ）のトップまたは社内掲示板にSCS-DOC-01を常時掲載する。",
        "answers": {
            "M365": "Microsoft 365 社内ポータル（SharePoint全社共有サイト）への常時掲載および事業所内掲示により、役員・従業員・派遣社員・受入出向者の全員が定常的に最新版を参照できる状態としている（当社Webサイトにも公開）。",
            "GOOGLE_WORKSPACE": "Google Workspace 全社共有ドライブ（規程ポータルフォルダ）への常時掲載および事業所内掲示により、役員・従業員・派遣社員・受入出向者の全員が定常的に最新版を参照できる状態としている（当社Webサイトにも公開）。",
            "DEFAULT": "社内共有フォルダ（規程ポータル）への常時掲載および事業所内掲示により、役員・従業員・派遣社員・受入出向者の全員が定常的に最新版を参照できる状態としている。"
        },
        "reviewerHint": "一時的なメール送付だけでなく「定常的に最新版を参照できる手段」が示されているか確認。",
        "table3Axis": "正確性"
    },
    "1-3-1-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-01 第5項 第2号",
        "na": {"type": "MANDATORY"},
        "plainCheck": "基本方針を改定したとき、どうやって全員に知らせますか？",
        "realAction": "改定時は社内全体メール／チャット通知＋定例朝礼等で周知しポータル版を差し替える手順とする。",
        "answers": {
            "DEFAULT": "改正時は社内ポータル上の文書を最新版へ更新するとともに、全社メール（および社内ビジネスチャット全体アナウンス・定例会議）にて役員・従業員・派遣社員・受入出向者の全員へ改正内容と新旧変更点を通知して周知している（SCS-DOC-01 第5項第2号）。"
        },
        "reviewerHint": "派遣・受入出向者も含め全員に届く周知媒体・手段が明記されているか確認。",
        "table3Axis": "正確性"
    },

    # === 大分類2: 取引先管理 (4 criteria) ===
    "2-1-1-1": {
        "archetype": "SCOPE_LINKED",
        "policyRef": "SCS-DOC-02 第3章 第4条 第1項 / SCS-DOC-04 台帳4",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "自社以外の組織（顧客・子会社・関係会社・クラウドサービス提供者を含む取引先）が管理・提供し、自社の資産が接続しているシステムが存在し得ない場合",
            "autoWhen": "NEVER_FOR_INTERNET_CONNECTED_ORG",
            "naReasonTemplate": "自社以外の組織（クラウドサービス提供者・取引先を含む）が提供し自社資産が接続する外部システムが一切存在しない完全クローズド環境であるため。"
        },
        "plainCheck": "取引先のポータル（EDI等）や外部クラウド（M365/GWS等）など、自社が接続している社外システムを台帳で把握していますか？",
        "realAction": "利用中のクラウドSaaSと取引先受発注ポータル等を『統合管理台帳（SCS-DOC-04）』台帳4に一覧登録する（※クラウド利用者も本項目は対象外にせず回答するのが安全）。",
        "answers": {
            "DEFAULT": "新規取引開始時および外部クラウドサービス導入時の事前承認申請（SCS-DOC-02 第4条・第6条）を通じて、『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳4（取引先接続システム・外部情報サービス管理台帳）に提供組織名、システム名、扱う機密区分、認証方式を一元登録して把握している。"
        },
        "reviewerHint": "「取引先」にはクラウドサービス提供者も含まれる点に注意。SaaS利用企業が誤って対象外にしていないか確認。",
        "table3Axis": "一貫性"
    },
    "2-1-1-2": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第3章 第4条 第1項 / SCS-DOC-05 記録1-②",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "自社以外の組織が管理・提供し、自社の資産が接続しているシステムが存在し得ない場合"
        },
        "plainCheck": "外部接続システム・クラウド台帳の内容を年1回以上点検していますか？",
        "realAction": "SCS-DOC-05 記録1-②にて台帳4の接続先一覧を棚卸しし、直近実施日を記録する。",
        "answers": {
            "DEFAULT": "・実施頻度：年1回以上（毎年{{annual_review_month}}月の年次統合点検時）\n・直近の実施日：{{last_inspection_date}}（『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録1-②に記録）"
        },
        "reviewerHint": "2-1-1-1と対象外有無が一貫しており、実施頻度と1年以内の直近実施日が記載されているか確認。",
        "table3Axis": "適時性"
    },
    "2-1-2-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第4条 第2項・別紙覚書",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "自社の機密情報を共有する子会社又は取引先が存在しない場合",
            "autoWhen": "sharesConfidentialWithPartners == false",
            "naReasonTemplate": "自社の機密情報を共有する子会社および取引先が存在しないため。"
        },
        "plainCheck": "機密情報を渡す取引先と、NDA（定義・利用制限・保管・複製/第三者提供可否・返還廃棄）を結んでいますか？",
        "realAction": "取引先とのNDA（または業務委託契約書＋SCS-DOC-02別紙覚書）に必須3要素（定義／利用・保管・複製・再提供制限／返還・廃棄）が含まれることを確認する。",
        "answers": {
            "DEFAULT": "『秘密保持契約書（NDA）』、『取引基本契約書（機密保持条項）』、および『情報セキュリティ管理規程（SCS-DOC-02）』第4条第2項・別紙『取引先との機密情報・セキュリティインシデント対応に関する覚書』"
        },
        "reviewerHint": "単なる社内規程だけでなく、取引先との取り決め文書（秘密保持契約書等）の名称が回答されているか確認。",
        "table3Axis": "正確性"
    },
    "2-1-4-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第4条 第3項・別紙覚書",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "自社の機密情報を共有する子会社又は取引先が存在しない場合",
            "autoWhen": "sharesConfidentialWithPartners == false",
            "naReasonTemplate": "自社の機密情報を共有する子会社および取引先が存在しないため。"
        },
        "plainCheck": "機密情報を共有する取引先との間で、万一インシデントが起きた時の連絡・役割分担を取り決めていますか？",
        "realAction": "一般的な古いNDAにはインシデント役割分担が抜けやすいため、主要共有先とは業務委託契約のセキュリティ条項またはSCS-DOC-02別紙『1枚覚書』を取り交わす。",
        "answers": {
            "DEFAULT": "『業務委託基本契約書（情報セキュリティ・事故報告条項）』および『情報セキュリティ管理規程（SCS-DOC-02）』別紙『取引先との機密情報・セキュリティインシデント対応に関する覚書』（第2項：インシデント発生時の速報・初動封じ込め・連携役割責任）"
        },
        "reviewerHint": "2-1-2-1と対象外判定が一致しているか、インシデント時の自社と取引先の役割・責任を定めた合意文書名か確認。",
        "table3Axis": "一貫性"
    },

    # === 大分類3: リスクの特定 (11 criteria) ===
    "3-1-1-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第3章 第5条 第1項 / SCS-DOC-04 台帳2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "業務PCのメーカー、OS、台数を台帳（またはMDMツール）で把握していますか？",
        "realAction": "SCS-DOC-04 台帳2に業務PCの製造元・OS・台数を登録する（Intune/Endpoint管理がある場合は併用）。",
        "answers": {
            "M365_BIZ_PREMIUM": "Microsoft Intune デバイス管理コンソールによる自動インベントリ収集および『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳2への登録により、全業務PCの製造元、OSバージョンおよび台数を一元把握している。",
            "DEFAULT": "機器購入・支給時の申請承認フロー（SCS-DOC-02 第5条）と連動した『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳2（情報機器台帳）により、全業務PCの製造元、OSバージョンおよび台数を登録・把握している。"
        },
        "reviewerHint": "「製造元、OS、台数」の3要素を把握する仕組み（台帳や管理ツール）が具体的に書かれているか確認。",
        "table3Axis": "正確性"
    },
    "3-1-1-2": {
        "archetype": "SCOPE_LINKED",
        "policyRef": "SCS-DOC-02 第3章 第5条 第1項 / SCS-DOC-04 台帳2",
        "na": {
            "type": "INFRA_REVIEWER_APPROVED",
            "officialCondition": "該当なし（※SCS-410 p.16に基づき、自社管理サーバ・仮想サーバを一切保有しないIT基盤状況では理由を記録の上で対象外可）",
            "autoWhen": "serverInfra == 'NO_ONPREM_SERVER'",
            "naReasonTemplate": "適用範囲内に自社で保有・管理する物理サーバ、仮想サーバ及びハイパーバイザが存在せず、業務システムは全て外部SaaSを利用しているため（SCS-410 3.2/別紙のIT基盤状況に基づく対象外）。"
        },
        "plainCheck": "自社管理サーバ（オンプレ・IaaS上の仮想サーバ）のメーカー/基盤、OS、台数を把握していますか？（フルSaaS企業は対象外判定）",
        "realAction": "サーバ保有企業はSCS-DOC-04 台帳2に登録。サーバ無し（フルSaaS）企業は対象外理由を明記（または台帳2に0台管理と記載）。",
        "answers": {
            "ONPREM_SERVER": "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳2（情報機器台帳）において、全物理サーバ・仮想サーバおよびハイパーバイザの製造元、OSバージョンおよび台数を登録・把握している。",
            "CLOUD_IAAS": "クラウドIaaS管理コンソールのインスタンス一覧および『統合管理台帳（SCS-DOC-04）』台帳2により、全仮想サーバの基盤提供元、OSバージョンおよび台数を常時把握している。",
            "NO_ONPREM_SERVER": "（※L列「○」対象外選択を推奨。回答記載とする場合：当社はフルSaaS構成であり自社管理サーバ・仮想サーバは0台であることを『統合管理台帳（SCS-DOC-04）』台帳2にて管理・把握している。）"
        },
        "reviewerHint": "Sheet1 Q3/Q10のシステム構成と矛盾がないか（オンプレ基幹サーバがあるのにサーバ対象外にしていないか）確認。",
        "table3Axis": "一貫性"
    },
    "3-1-1-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第5条 第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "機器・OS・ソフトの「導入・設置・NW接続・パッチ適用」の4つを含む管理ルールがありますか？",
        "realAction": "SCS-DOC-02 第5条第2項（導入申請・設置保護・未許可機NW接続禁止・パッチ適用）を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第3章 第5条 第2項（情報機器・OS・ソフトウェア管理4原則：導入、設置、ネットワーク接続、セキュリティパッチ適用）および第11条"
        },
        "reviewerHint": "導入・設置・NW接続・パッチ適用の4要素を含む規程文書名が挙げられているか確認。",
        "table3Axis": "網羅性"
    },
    "3-1-1-4": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第3章 第5条 第3項 / SCS-DOC-05 記録1-③",
        "na": {"type": "MANDATORY"},
        "plainCheck": "機器・ソフト管理ルールが守られているか、年1回以上点検していますか？",
        "realAction": "SCS-DOC-05 記録1-③で端末台数一致・サポート期限・自動更新・未許可ソフト無しの年次点検を実施する。",
        "answers": {
            "DEFAULT": "・実施頻度：年1回以上（毎年{{annual_review_month}}月の年次統合点検時）\n・直近の実施日：{{last_inspection_date}}（『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録1-③に記録）"
        },
        "reviewerHint": "実施頻度（年1回以上）と1年以内の直近実施日が明記されているか確認。",
        "table3Axis": "適時性"
    },
    "3-1-2-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第3章 第5条 第1項 / SCS-DOC-04 台帳3-A",
        "na": {"type": "MANDATORY"},
        "plainCheck": "社内の各ネットワーク（社内LAN、Wi-Fi等）の「所在地」と「用途」を台帳や構成図で把握していますか？",
        "realAction": "SCS-DOC-04 台帳3-Aに拠点ネットワークごとの所在地と用途（業務LAN／来客除外Wi-Fi等）を記載する。",
        "answers": {
            "DEFAULT": "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳3-A（ネットワーク一覧）およびネットワーク構成図を整備し、各ネットワークの所在地（拠点住所・フロア）および用途（社内業務LAN、業務用Wi-Fi、分離ゲストWi-Fi等）を登録・把握している。"
        },
        "reviewerHint": "適合基準が求める「各ネットワークの所在地及び用途」を把握する仕組みになっているか確認。",
        "table3Axis": "正確性"
    },
    "3-1-2-2": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第3章 第5条 第1項 / SCS-DOC-04 台帳3-B",
        "na": {"type": "MANDATORY"},
        "plainCheck": "ルータ・FW・スイッチ等のNW機器の「製造元・モデル（型番）・保守事業者」を台帳で把握していますか？",
        "realAction": "SCS-DOC-04 台帳3-Bに境界ルータ/FW/Wi-Fi APの製造元・型番・保守会社名を記入する。",
        "answers": {
            "DEFAULT": "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳3-B（ネットワーク機器台帳）において、適用範囲内の全ネットワーク機器（ルータ・FW・スイッチ・無線AP）の製造元、モデル（型番）および保守事業者を一覧登録して把握している。"
        },
        "reviewerHint": "適合基準が求める「製造元、モデル及び保守事業者」の3点を含む台帳等の仕組みが回答されているか確認。",
        "table3Axis": "正確性"
    },
    "3-1-3-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第6条 第1項 / SCS-DOC-04 台帳4",
        "na": {"type": "MANDATORY"},
        "plainCheck": "クラウドサービス（SaaS等）を使うときのセキュリティ選定基準を文書で定めていますか？",
        "realAction": "SCS-DOC-02 第6条第1項（暗号化・MFA対応・SOC2/ISMS確認・データ削除仕様）を適用し、台帳4で確認結果を記録する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第3章 第6条 第1項（外部情報サービスのセキュリティ要件と事前確認）および『統合管理台帳（SCS-DOC-04）』台帳4"
        },
        "reviewerHint": "外部情報サービス利用時のセキュリティ要件を定めた文書名が回答されているか確認。",
        "table3Axis": "正確性"
    },
    "3-1-3-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第6条 第2項 / SCS-DOC-04 台帳4",
        "na": {"type": "MANDATORY"},
        "plainCheck": "利用中のクラウド事業者と機密情報の取扱いについて規約・DPA確認または契約をしていますか？",
        "realAction": "M365（Microsoft Product Terms / DPA）やGoogle Workspace（Cloud Data Processing Addendum）等の規約・説明書を確認し、台帳4に合意・確認済と記録する。",
        "answers": {
            "M365": "Microsoft 365 利用規約・データ保護補遺（Microsoft Products and Services Data Protection Addendum: DPA）等のサービス仕様・約款、ならびに『情報セキュリティ管理規程（SCS-DOC-02）』第6条第2項（確認記録：『統合管理台帳（SCS-DOC-04）』台帳4）",
            "GOOGLE_WORKSPACE": "Google Workspace 利用規約・Cloud データ処理追加条項（CDPA）等のサービス仕様・約款、ならびに『情報セキュリティ管理規程（SCS-DOC-02）』第6条第2項（確認記録：『統合管理台帳（SCS-DOC-04）』台帳4）",
            "DEFAULT": "各外部情報サービスの利用規約・データ処理契約（DPA）・セキュリティ仕様説明書、ならびに『情報セキュリティ管理規程（SCS-DOC-02）』第6条第2項（確認記録：『統合管理台帳（SCS-DOC-04）』台帳4）"
        },
        "reviewerHint": "SCS-410適合基準に基づき、個別契約困難な標準クラウドでは公開規約・説明書での確認記録でも適合となる。",
        "table3Axis": "正確性"
    },
    "3-1-4-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第7条 第1項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "機密情報の区分・表示・取扱方法・取扱エリア制限の4つを定めた情報管理ルールがありますか？",
        "realAction": "SCS-DOC-02 第7条第1項（極秘／社外秘／公開の3区分、表示、指定ストレージ保管、執務・来客・機密エリア制限）を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第3章 第7条 第1項（保有情報の管理4要件：①機密の特定、②機密区分のレベル判定及び表示、③区分に応じた取扱方法、④取扱エリアの区分及び制限）"
        },
        "reviewerHint": "規程に4要素（特に抜けやすい「取扱エリアの区分及び制限」）が含まれている文書名か確認。",
        "table3Axis": "網羅性"
    },
    "3-1-4-2": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第3章 第7条 第3項 / SCS-DOC-05 記録1-④",
        "na": {"type": "MANDATORY"},
        "plainCheck": "情報の管理ルールの内容を年1回以上点検していますか？",
        "realAction": "SCS-DOC-05 記録1-④にて機密区分ルールと重要機密台帳の妥当性を点検し実施日を記録する。",
        "answers": {
            "DEFAULT": "・実施頻度：年1回以上（毎年{{annual_review_month}}月の年次統合点検時）\n・直近の実施日：{{last_inspection_date}}（『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録1-④に記録）"
        },
        "reviewerHint": "実施頻度（年1回以上）と1年以内の直近実施日が記載されているか確認。",
        "table3Axis": "適時性"
    },
    "3-1-4-3": {
        "archetype": "SCOPE_LINKED",
        "policyRef": "SCS-DOC-02 第3章 第7条 第2項 / SCS-DOC-04 台帳1",
        "na": {"type": "MANDATORY"},
        "plainCheck": "「重要な機密情報」ごとに①管理者名、②部署、③保管場所、④保管期限、⑤開示先、⑥連絡先の6項目を台帳で把握していますか？",
        "realAction": "Sheet1 Q8で挙げた重要な機密情報を『統合管理台帳（SCS-DOC-04）』台帳1に登録し、必須6カラムをすべて埋める。",
        "answers": {
            "DEFAULT": "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳1（機密情報・重要な機密情報管理台帳）において、Sheet1 Q8で特定した全ての重要な機密情報ごとに①管理者名、②部署名、③保管場所、④保管期限、⑤開示先、⑥管理者の連絡先の6項目を登録し一元把握している。"
        },
        "reviewerHint": "必須6項目（管理者名・部署名・保管場所・保管期限・開示先・連絡先）すべてを把握する仕組みであること、Sheet1 Q8と整合していることを確認。",
        "table3Axis": "一貫性"
    },

    # === 大分類4: 攻撃等の防御 (48 criteria) ===
    "4-1-1-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第8条 第1項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "スタッフ（派遣・出向含む）のユーザID発行・変更・削除を申請・承認制にするルール文書がありますか？",
        "realAction": "SCS-DOC-02 第8条第1項を適用し、メールやチャット・チケットでの上長申請→担当部署承認でIDを発行する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第8条 第1項（ユーザID発行・変更・削除の申請・承認制）"
        },
        "reviewerHint": "派遣社員・受入出向者を含む全従業者等のID付与・変更・削除を申請承認制とする文書名か確認。",
        "table3Axis": "網羅性"
    },
    "4-1-1-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第8条 第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "ユーザIDの使い回し（共有）禁止、またはやむを得ず共有する場合の利用者特定ルールを定めていますか？",
        "realAction": "原則1人1IDとし、SCS-DOC-02 第8条第2項で共有禁止（例外時は承認＋利用者特定記録）を規定する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第8条 第2項（ユーザID共有の原則禁止および例外時の利用者特定手続）"
        },
        "reviewerHint": "共有禁止（または例外共有時の利用者特定）の手続を定めた文書名が回答されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-1-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第8条 第3項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "退職者や契約終了者のユーザIDを速やかに削除・無効化する手続文書がありますか？",
        "realAction": "退職・契約終了の最終稼働日にM365/GWS等のアカウントをブロック・削除する手続（第8条第3項）を徹底する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第8条 第3項（不要ユーザIDの速やかな削除・無効化手続）"
        },
        "reviewerHint": "不要になったユーザIDの削除・無効化手続を定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-1-4": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第8条 第3項・第4項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "部署異動などで不要になったアクセス権（フォルダ権限等）を速やかに外す手続文書がありますか？",
        "realAction": "SCS-DOC-02 第8条第3項・第4項にて異動時の権限剥奪・変更申請手続を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第8条 第3項および第4項（アクセス権の付与・不要時の速やかな削除手続）"
        },
        "reviewerHint": "ID自体の削除（4-1-1-3）だけでなくアクセス権の付与・削除手続を定めた文書名か確認。",
        "table3Axis": "正確性"
    },
    "4-1-2-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第9条 第1項 / SCS-DOC-04 台帳3-B・台帳5",
        "na": {"type": "MANDATORY"},
        "plainCheck": "すべてのサーバ（ある場合）とネットワーク機器について、システム管理者と責任者を文書・台帳で定めていますか？",
        "realAction": "SCS-DOC-04 台帳3-Bおよび台帳5に機器ごとのシステム管理者氏名と管理責任者氏名を明記する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第9条 第1項、および『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳3-B・台帳5（システム管理者・特権ID管理台帳）"
        },
        "reviewerHint": "サーバ無し企業であってもネットワーク機器（ルータ/FW）の管理者・責任者の指定は必要である点に注意。",
        "table3Axis": "網羅性"
    },
    "4-1-2-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第9条 第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "管理者IDの共有禁止（機器仕様上1つしかない場合は誰が操作したか特定する手続）を定めた文書がありますか？",
        "realAction": "クラウド管理者は個人別管理者IDを発行し、ルータ等の単一admin機器はパスワード管理庫の貸出/作業記録で操作者を特定する（第9条第2項）。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第9条 第2項（管理者IDの共有原則禁止および単一管理アカウント機器における操作者特定手続）"
        },
        "reviewerHint": "管理者ID共有に係る手続文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-2-3": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第4章 第9条 第2項 / SCS-DOC-04 台帳5",
        "na": {"type": "MANDATORY"},
        "plainCheck": "管理者IDをどんな用途に使い、どの範囲の権限を与えていますか？（日常メール閲覧と分離し最小権限にしていますか？）",
        "realAction": "M365/GWSの全体管理者は日常業務アカウントと分ける（または管理作業時のみ使用）設定にし、役割別管理権限（ユーザー管理者等）を使い分ける。",
        "answers": {
            "M365": "・用途：Microsoft 365テナント設定・ID管理、および境界ネットワーク機器の設定変更作業に限定（日常のメール閲覧・一般業務には一般ユーザIDを使用）。\n・権限範囲：全体管理者権限は必要最小限のシステム管理者（{{admin_count}}名）のみに限定し、その他の管理補助作業には用途別の最小ロール（ユーザー管理者等）のみを付与している（SCS-DOC-04 台帳5）。",
            "GOOGLE_WORKSPACE": "・用途：Google Workspace管理コンソールでの設定・ID管理、および境界ネットワーク機器の設定変更作業に限定（日常業務用の一般アカウントとは用途分離）。\n・権限範囲：特権管理者ロールは必要最小限のシステム管理者（{{admin_count}}名）のみに限定し、用途に応じた最小限のカスタム管理者ロールのみを付与している（SCS-DOC-04 台帳5）。",
            "DEFAULT": "・用途：クラウド基盤・サーバ・ネットワーク機器のシステム設定変更およびアカウント管理作業のみに限定（日常業務用IDとは分離）。\n・権限範囲：各管理者IDの担当職務に応じた必要最低限の権限ロールのみを付与し、不要な特権は付与していない（SCS-DOC-04 台帳5）。"
        },
        "reviewerHint": "「管理者IDの用途」と「付与している権限の範囲（最小権限）」の双方が具体的に回答されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-2-4": {
        "archetype": "SCOPE_LINKED",
        "policyRef": "SCS-DOC-02 第4章 第9条 第3項",
        "na": {
            "type": "INFRA_REVIEWER_APPROVED",
            "officialCondition": "該当なし（※SCS-410 p.16に基づき、自社内に開発環境を一切保有しない場合は理由を記録の上で対象外可）",
            "autoWhen": "hasInHouseDev == false",
            "naReasonTemplate": "適用範囲内にシステム・ソフトウェアの開発環境を保有しておらず、市販パッケージおよび外部SaaSのみを利用しているため（SCS-410 IT基盤状況に基づく対象外）。"
        },
        "plainCheck": "自社開発環境がある場合、開発環境の管理者権限で本番環境を操作できないよう分離していますか？（開発無し企業は対象外）",
        "realAction": "開発環境がある場合は本番とクラウドアカウント/テナント/ADを分離する。開発無し企業はL列「○」対象外＋理由記載。",
        "answers": {
            "HAS_DEV": "本番環境と開発環境で認証基盤（クラウドアカウント／IAMおよび管理者ID）を完全に分離し、開発環境の管理者IDでは本番環境へ認証・アクセスできないようアクセス制御を実施している（SCS-DOC-02 第9条第3項）。",
            "DEFAULT": "（※開発環境非保有の場合はL列「○」対象外を選択。記載する場合は「自社で開発環境を保有していないため開発環境管理者権限は存在せず、本番環境の管理者IDは情報セキュリティ担当部署のみに厳格制限している」と回答。）"
        },
        "reviewerHint": "Sheet1 Q5（開発環境を適用除外にした場合等）や事業内容と矛盾がないか確認。",
        "table3Axis": "一貫性"
    },
    "4-1-2-5": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第4章 第9条 第1項 / SCS-DOC-04 台帳5",
        "na": {"type": "MANDATORY"},
        "plainCheck": "社内の誰（派遣・出向含む）が管理者IDを持っているか、どうやって把握していますか？",
        "realAction": "M365/GWSの管理者ロール一覧とルータ等の管理者保持者を『統合管理台帳（SCS-DOC-04）』台帳5に一覧化し、異動・年次点検時に照合する。",
        "answers": {
            "DEFAULT": "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳5（システム管理者・特権ID保持者把握台帳）に、全対象システム・機器の管理者IDと保持者氏名（役員・従業員・派遣・出向の区分含む）を一元登録し、管理コンソールのロール一覧と照合することで常時把握している。"
        },
        "reviewerHint": "誰が管理者IDを保持しているかを把握する具体的な仕組み（台帳・管理コンソール棚卸）が示されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-2-6": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第9条 第4項 / SCS-DOC-04 台帳5",
        "na": {"type": "MANDATORY"},
        "plainCheck": "異動や退職で管理者IDが不要になったら、どう処理していますか？",
        "realAction": "異動日・最終出社日に即座に管理者IDを削除（または特権ロール剥奪・無効化）し、単一admin機器は管理パスワードを変更する。",
        "answers": {
            "DEFAULT": "退職・異動・担当変更により管理者IDが不要になった時点で、SCS-DOC-02 第9条第4項に基づき直ちに当該管理者IDを削除または無効化（機器固有の単一管理IDを共有していた場合は管理パスワードを即時変更）し、SCS-DOC-04 台帳5を更新している。"
        },
        "reviewerHint": "「速やかに削除または無効化」する具体的な処理方法が書かれているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-2-7": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第4章 第9条 第4項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "管理者IDの付与・変更・削除を申請・承認制にするルール文書名は？",
        "realAction": "SCS-DOC-02 第9条第4項を適用し、統括責任者承認なしで特権IDを増やせない運用にする。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第9条 第4項（管理者IDの付与・変更・削除の申請承認制）"
        },
        "reviewerHint": "管理者IDの付与・変更・削除を申請・承認制と定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-2-8": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第4章 第9条 第4項 / SCS-DOC-04 台帳5",
        "na": {"type": "MANDATORY"},
        "plainCheck": "①管理者IDを発行・削除できる権限と、②サーバ・NW機器の設定を変える権限を、それぞれ誰に限定していますか？（2問回答）",
        "realAction": "一般社員や派遣社員には一切付与せず、情報セキュリティ担当部署の指名システム管理者（例：1〜2名）のみに限定する。",
        "answers": {
            "DEFAULT": [
                "情報セキュリティ統括責任者の承認を受けた情報セキュリティ担当部署（{{security_dept_name}}）の指名システム管理者（{{admin_count}}名）のみに限定（SCS-DOC-04 台帳5）。",
                "情報セキュリティ担当部署（{{security_dept_name}}）の指名システム管理者（および契約に基づく保守事業者の事前承認作業時）のみに限定（SCS-DOC-04 台帳5）。"
            ]
        },
        "reviewerHint": "本基準はExcel上で2行（R62：管理者ID操作権限の範囲、R63：サーバ・NW設定変更権限の範囲）に分かれているため双方回答されているか確認。",
        "table3Axis": "網羅性"
    },
    "4-1-3-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第5章 第10条 第1項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "すべてのPC・システム・クラウドで、ログイン前に個別IDごとの認証（PW・PIN・生体・MFA）を行っていますか？",
        "realAction": "自動ログイン（パスワードなし起動）のPCがあれば廃止し、全端末・全クラウドで個別ID認証＋MFAを有効化する。",
        "answers": {
            "M365": "全ての業務PCで個人別アカウントによるWindows Hello（6桁以上PIN＋生体認証）またはパスワード認証を実施し、クラウドサービス（Microsoft 365等）および業務システムでは個人別ユーザID／管理者IDごとのパスワード＋多要素認証（Microsoft Authenticator等）により認証している。",
            "GOOGLE_WORKSPACE": "全ての業務端末で個人別アカウントによるOSログオン認証（6桁以上PIN/パスワード＋生体認証）を実施し、Google Workspace等のクラウドおよび業務システムでは個人別IDごとのパスワード＋2段階認証プロセス（Google認証システム/パスキー等）により認証している。",
            "DEFAULT": "全てのユーザIDおよび管理者IDについて、端末ログオン時および各業務システム・クラウドアクセス時に、IDごとに固有に設定されたパスワード（またはPIN・生体認証）および多要素認証による個別認証を実施している。"
        },
        "reviewerHint": "ユーザIDと管理者IDの双方、かつ情報機器とシステムの双方の認証方法が示されているか確認。",
        "table3Axis": "網羅性"
    },
    "4-1-3-2": {
        "archetype": "SCOPE_LINKED",
        "policyRef": "SCS-DOC-02 第5章 第10条 第1項 / SCS-DOC-04 台帳4",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "重要な機密情報をクラウドサービス上で取り扱っていない場合",
            "autoWhen": "storesHighConfidentialInCloud == false",
            "naReasonTemplate": "Sheet1 Q8およびQ11に記載の通り、重要な機密情報をクラウドサービス上で一切取り扱っていないため。"
        },
        "plainCheck": "クラウド上で「重要な機密情報」を扱っていますか？扱っている全クラウドでMFA（2要素以上）を強制していますか？（2問回答）",
        "realAction": "【最重要実効対策】M365（セキュリティ既定値群または条件付きアクセス）やGoogle Workspace（2段階認証の強制適用）で、全ユーザ・全管理者のMFAを100%強制ONにし、管理画面スクショを証跡保存する！",
        "answers": {
            "M365": [
                "取り扱っている。Sheet1 Q8・Q11に記載の通り、Microsoft 365（SharePoint/OneDrive/Exchange）および業務クラウド上で「取引先受領図面・仕様書、顧客・受発注情報、人事財務情報」を取り扱っている。",
                "対象クラウドの全ユーザID・管理者IDに対し、知識情報（8文字以上のパスワード）＋所有情報（スマートフォンMicrosoft Authenticatorアプリによるワンタイムパスワード／プッシュ認証要求、またはFIDO2セキュリティキー）の2要素以上の多要素認証を常時強制適用している。"
            ],
            "GOOGLE_WORKSPACE": [
                "取り扱っている。Sheet1 Q8・Q11に記載の通り、Google Workspace（Googleドライブ/Gmail）および業務クラウド上で「取引先受領図面・仕様書、顧客・受発注情報、人事財務情報」を取り扱っている。",
                "対象クラウドの全ユーザID・管理者IDに対し、知識情報（8文字以上のパスワード）＋所有情報（Google認証システムOTP／Googleプロンプト端末認証またはパスキー・セキュリティキー）の2要素以上の多要素認証を常時強制適用している。"
            ],
            "DEFAULT": [
                "取り扱っている。Sheet1 Q8・Q11に記載の重要な機密情報をクラウドサービス（{{high_conf_cloud_list}}）上で取り扱っている。",
                "対象クラウドごとに全ユーザ・管理者に対し、知識情報（8文字以上のパスワード）＋所有情報（認証アプリによるワンタイムパスワード等）の異なる2種類以上の認証要素による多要素認証を常時適用している。"
            ]
        },
        "reviewerHint": "Excel上2行（R65：取扱有無と情報内容、R66：クラウドごとの2要素組み合わせ）。Sheet1 Q8/Q11と100%一致しているか最重点確認！またIPアドレス制限単体は単一要素にならない点に注意。",
        "table3Axis": "一貫性"
    },
    "4-1-3-3": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第5章 第10条 第1項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "MFAの要素は「知識（PW）」「所有（スマホOTP/証明書）」「生体（指紋/顔）」等から異なる2種類以上を選んでいますか？",
        "realAction": "パスワード＋秘密の質問（知識×知識＝NG）ではなく、パスワード（知識）＋スマホ認証アプリOTPまたは生体認証（パスキー/Windows Hello）にする。（※Excel上はQ/R列が4-1-3-2と結合、P列に「適合」を入力）",
        "answers": {
            "DEFAULT": "（※SCS-410AP様式上、Q列・R列はNo.4-1-3-2の2行目とセル結合。P列［自己評価結果］を「適合」とする。）"
        },
        "reviewerHint": "4-1-3-2の回答にある認証要素が「知識×知識」等の同一カテゴリ重複になっておらず、異なる2種類以上か確認。",
        "table3Axis": "正確性"
    },
    "4-1-3-4": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第5章 第10条 第1項",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "多要素認証においてパスワードを利用していない場合は対象外",
            "autoWhen": "mfaUsesPassword == false",
            "naReasonTemplate": "パスワードレス認証（FIDO2セキュリティキー／証明書＋生体認証）のみで構成し、パスワードを利用していないため。"
        },
        "plainCheck": "MFAで使うパスワードは何文字以上に設定していますか？（IPA適合基準：8文字以上必須）",
        "realAction": "M365/Entra IDやGoogle Workspaceのパスワードポリシー最小文字数を8文字以上（推奨12文字以上）に設定する。",
        "answers": {
            "DEFAULT": "{{password_min_length}}文字以上（システム上の最低文字数制限として8文字以上、社内標準ルールとして12文字以上を設定）"
        },
        "reviewerHint": "適合基準「8文字以上」を満たす桁数が明記されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-4-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第5章 第10条 第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "PCや業務スマホのログイン・ロック解除で、連続失敗時にロック（10回以下等）または試行間隔延長がかかりますか？",
        "realAction": "Windows 11のアカウントロックアウトしきい値（10回失敗でロックアウト、Windows既定で有効）およびiOS/Androidの連続失敗待機延長・ロックを確認する。",
        "answers": {
            "WIN11_DEFENDER": "業務PC（Windows 11）において、アカウントロックアウトポリシー（およびWindows Hello保護）により連続10回認証に失敗した場合にアカウントをロックする制御を適用している（スマートデバイス利用時は連続失敗ごとの試行間隔延長および10回失敗ロックを適用）。",
            "MACOS_STANDARD": "業務Mac（macOS）およびスマートデバイスにおいて、連続ログイン失敗時に試行待機時間が段階的に延長され、10回以下の連続失敗でアカウントロックがかかる制御を適用している。",
            "DEFAULT": "業務PCおよびスマートデバイスのログオン・ロック解除において、連続10回以下の認証失敗による端末アカウントロックおよび失敗ごとの試行間隔延長制御を適用している。"
        },
        "reviewerHint": "スマートデバイスを適用範囲に含む場合はPCとスマートデバイス双方の制御が示されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-4-2": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第5章 第10条 第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "PCログオンやスマホロック解除のパスワード／PINは何桁以上にしていますか？（IPA適合基準：6文字/6桁以上必須！）",
        "realAction": "【要注意トラップ】Windows Helloの4桁PINやiPhoneの4桁パスコードが残っていないか確認し、全員「6桁以上のPIN（または8文字以上のパスワード）」に変更させる！",
        "answers": {
            "DEFAULT": "パソコンのログオンパスワードは8文字以上（Windows Hello PIN利用時は6桁以上）、スマートデバイスのロック解除パスコード／PINは6桁以上に設定している。"
        },
        "reviewerHint": "適合基準「6文字以上」を満たしているか（4桁PINが混在していないか）確認。",
        "table3Axis": "正確性"
    },
    "4-1-5-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第3項 第1号",
        "na": {"type": "MANDATORY"},
        "plainCheck": "機器やクラウドの初期（デフォルト）パスワードを変更するよう定めた社内ルール文書名は？",
        "realAction": "SCS-DOC-02 第10条第3項第1号を適用し、納品PC・ルータ・SaaS初期PWの放置をゼロにする。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第5章 第10条 第3項 第1号（初期パスワードの即時変更ルール）"
        },
        "reviewerHint": "PC・サーバ・スマートデバイス・クラウドの初期PW変更を定めた文書名か確認。",
        "table3Axis": "正確性"
    },
    "4-1-5-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第3項 第2号",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "推測しやすい単語（passwordや社名・生年月日など）を禁止する社内ルール文書名は？",
        "realAction": "SCS-DOC-02 第10条第3項第2号を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第5章 第10条 第3項 第2号（推測容易な単語の設定禁止ルール）"
        },
        "reviewerHint": "推測容易なパスワード禁止を定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-5-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第3項 第3号",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "パスワード保護対策（MFAまたは10回ロック併用で8文字以上、それ以外は15文字以上等）を定めた社内ルール文書名は？",
        "realAction": "SCS-DOC-02 第10条第3項第3号を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第5章 第10条 第3項 第3号（パスワード長および多要素認証・ロック保護基準）"
        },
        "reviewerHint": "SCS-410適合基準（MFA/10回ロック時は8文字以上、設定不可時は高強度長桁数）を満たすルール文書名か確認。",
        "table3Axis": "正確性"
    },
    "4-1-5-4": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第3項 第4号",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "サービス間・機器間でのパスワード使い回し禁止を定めた社内ルール文書名は？",
        "realAction": "SCS-DOC-02 第10条第3項第4号を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第5章 第10条 第3項 第4号（機器・サービス間のパスワード使い回し禁止）"
        },
        "reviewerHint": "パスワード使い回し禁止を定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-5-5": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第5項 / SCS-DOC-05 記録2・記録3",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "パスワード設定ルールを、役員・社員・派遣・出向者にどうやって周知していますか？",
        "realAction": "社内ポータルへの常時掲載＋受入れ時オリエンテーション＋年1回教育で周知する。",
        "answers": {
            "DEFAULT": "社内ポータルへの『情報セキュリティ管理規程（SCS-DOC-02）』常時掲載、受入れ時オリエンテーションでのハンドブック配布説明（SCS-DOC-05 記録3）、および年1回以上の全従業者等（役員・従業員・派遣・受入出向者）向けセキュリティ教育（SCS-DOC-05 記録2）により周知している。"
        },
        "reviewerHint": "派遣・受入出向者を含む全対象者への具体的な周知媒体・手段が回答されているか確認。",
        "table3Axis": "網羅性"
    },
    "4-1-6-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第4項",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "パスワードの安全な保管方法（付箋禁止、PW管理アプリまたは施錠保管）を定めた社内ルール文書名は？",
        "realAction": "会社公認のパスワードマネージャー（またはブラウザ組織保護・金庫施錠保管）を指定し、付箋メモやデスクトップ平文保存を禁じる（第10条第4項）。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第5章 第10条 第4項（パスワードの安全な保管ルール）"
        },
        "reviewerHint": "パスワード保管方法を定めた社内ルール文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-6-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第4項 / SCS-DOC-03 第2章 2-2 Step1",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "パスワード漏洩が判明・疑われた時に速やかにパスワード変更する手順の文書名は？",
        "realAction": "漏洩疑いの定義（外部通知・フィッシング入力等）と即時PW変更＋セッション強制失効手順を定めたSCS-DOC-02 第10条第4項＆SCS-DOC-03 第2章を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第5章 第10条 第4項、および『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第2章 2-1・2-2 Step1（パスワード漏洩疑い時の即時変更・セッション失効手順）"
        },
        "reviewerHint": "漏洩疑い時の該当状況と速やかな変更手順の双方が整備された文書名が挙げられているか確認。",
        "table3Axis": "正確性"
    },
    "4-1-6-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第5章 第10条 第5項 / SCS-DOC-05 記録2・記録3",
        "na": {"type": "EXPLICIT_IPA", "officialCondition": "ユーザ認証にパスワードを利用しない場合"},
        "plainCheck": "パスワード管理・漏洩時変更ルールを全員にどうやって周知していますか？",
        "realAction": "4-1-5-5と同様にポータル常時掲載＋受入れ時説明＋年1回訓練で周知する。",
        "answers": {
            "DEFAULT": "社内ポータルへの『情報セキュリティ管理規程（SCS-DOC-02）』および『インシデント対応手順書（SCS-DOC-03）』の常時掲載、受入れ時オリエンテーション（SCS-DOC-05 記録3）、ならびに年1回以上の全従業者等向けセキュリティ教育・机上訓練（SCS-DOC-05 記録2）により周知している。"
        },
        "reviewerHint": "4-1-5-5の周知方法と一貫しているか確認。",
        "table3Axis": "一貫性"
    },
    "4-1-7-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第3章 第7条 第1項④・第4章 第8条 第4項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "システム・PCのアクセス権と、機密エリア/重要機器室への入室許可を「申請承認制・最小範囲限定」とするルール文書名は？",
        "realAction": "論理アクセス権だけでなく物理入室（サーバルーム・施錠書庫区画等）も含めて規定したSCS-DOC-02 第7条・第8条第4項を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第4章 第8条 第4項（アクセス権および機密エリア入室管理ルール：申請承認制・最小範囲限定）および第3章 第7条 第1項"
        },
        "reviewerHint": "システムアクセス権だけでなく「機密上の配慮が必要な場所及び部屋への入室」を含む規程文書名か確認。",
        "table3Axis": "網羅性"
    },
    "4-2-2-1": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第7章 第14条 第1項 / SCS-DOC-05 記録2・記録3",
        "na": {"type": "MANDATORY"},
        "plainCheck": "全員（派遣・出向含む）に新規受入時＋年1回以上、①初動対応資料の配布・掲示と、②集合教育（机上訓練）またはeラーニングを実施していますか？（2問回答）",
        "realAction": "Web内の『20分ランサムウェア机上訓練ランナー』を使って実際にスタッフと初動訓練を行い、ハンドブックをポータル掲示・配布して今日の日付を記録する！",
        "answers": {
            "DEFAULT": [
                "全従業者等（役員・従業員・派遣社員・受入出向者）に対し、新規受入れ時および年1回以上、『インシデント初動対応ハンドブック』を配布・社内ポータルへ常時掲示するとともに、集合形式（オンライン併用）でのランサムウェア初動対応・机上訓練（欠席者には録画・確認テストによるeラーニング補講）を実施している。",
                "・実施頻度：年1回以上（および新規受入れ時都度）\n・直近の実施日：{{last_drill_date}}"
            ]
        },
        "reviewerHint": "Excel上2行（R83：資料配布/掲示＋集合教育/eラーニングの両方を含む実施方法、R84：実施頻度と1年以内の直近実施日）。",
        "table3Axis": "適時性"
    },
    "4-2-2-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第7章 第14条 第2項 / SCS-DOC-05 記録2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "教育・訓練の「実施内容・実施方法・実施時期・受講状況」の4項目を記録した文書名は？",
        "realAction": "必須4項目フォーマットを備えたSCS-DOC-05 記録2に受講人数・100%完了状況を記録・保管する。",
        "answers": {
            "DEFAULT": "『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録2（セキュリティインシデント教育・机上訓練 実施記録）"
        },
        "reviewerHint": "実施内容・実施方法・実施時期・受講状況の4項目を記録した文書名が挙げられているか確認。",
        "table3Axis": "正確性"
    },
    "4-2-2-3": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第7章 第14条 第2項 / SCS-DOC-05 記録1-⑤",
        "na": {"type": "MANDATORY"},
        "plainCheck": "教育・訓練の実施内容と遵守状況を年1回以上点検していますか？",
        "realAction": "SCS-DOC-05 記録1-⑤にて未受講者ゼロ確認および日常遵守状況の点検を行い実施日を記録する。",
        "answers": {
            "DEFAULT": "・実施頻度：年1回以上（毎年{{annual_review_month}}月の年次統合点検時）\n・直近の実施日：{{last_inspection_date}}（『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録1-⑤に記録）"
        },
        "reviewerHint": "4-2-2-1の訓練実施日と整合しており、確認時点から1年以内の点検実施日か確認。",
        "table3Axis": "適時性"
    },
    "4-3-4-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第6章 第13条 第1項 / SCS-DOC-04 台帳1",
        "na": {"type": "MANDATORY"},
        "plainCheck": "データのバックアップ対象・取得頻度・保管期間を定めた文書名は？",
        "realAction": "SCS-DOC-02 第13条第1項およびSCS-DOC-04 台帳1にバックアップ対象・日次取得・30日以上世代保持を定義し実稼働を確認する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第6章 第13条 第1項（バックアップ対象・取得頻度・保管期間）および『統合管理台帳（SCS-DOC-04）』台帳1"
        },
        "reviewerHint": "バックアップの「取得対象、取得頻度及び保管期間」の3点を定めた文書名か確認。",
        "table3Axis": "正確性"
    },
    "4-3-4-2": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第13条 第2項 / SCS-DOC-04 台帳1",
        "na": {"type": "MANDATORY"},
        "plainCheck": "「重要な機密情報」の遠隔地（またはネットワーク分離クラウド／オフライン外付け媒体）バックアップ場所はどこですか？",
        "realAction": "【ランサム対策の急所】同期フォルダだけではPC感染時に道連れ暗号化される場合があるため、別テナント/専用クラウドバックアップまたは普段抜いてある外付けSSD（オフライン保管）にバックアップを取る！",
        "answers": {
            "SEPARATE_CLOUD_BACKUP": "通常業務用のクラウドストレージ（{{primary_cloud_suite}}）のバージョン履歴保持に加え、社内ネットワークおよび一般ユーザ権限から論理的に分離された別クラウドバックアップストレージ（{{backup_location_high_conf}}）へ遠隔地バックアップを取得・保管している。",
            "OFFLINE_EXTERNAL_MEDIA": "クラウド上の冗長保管に加え、通常時はPC・社内ネットワークから物理的に切り離して施錠保管しているオフライン外付けストレージ媒体（{{backup_location_high_conf}}）へ定期バックアップを取得・保管している。",
            "DEFAULT": "通常業務環境からネットワーク的に分離された遠隔地クラウドバックアップ領域（または物理的に切り離して施錠保管するオフライン記憶媒体：{{backup_location_high_conf}}）に保管している（SCS-DOC-04 台帳1）。"
        },
        "reviewerHint": "SCS-410注記の通り「ネットワーク的に分離されたクラウドストレージ」または「物理的に接続されていない媒体」が遠隔地相当として明記されているか確認。",
        "table3Axis": "正確性"
    },
    "4-3-4-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-03 第5章 5-2（手順A・手順B）",
        "na": {"type": "MANDATORY"},
        "plainCheck": "バックアップからデータを戻す「リストア手順書」の文書名は？",
        "realAction": "感染端末へバックアップ媒体を直接挿さない鉄則を明記したSCS-DOC-03 第5章 5-2を整備し、年1回テスト復元してみる。",
        "answers": {
            "DEFAULT": "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第5章 5-2「バックアップ対象ごとのリストア（復元）手順書（クラウド環境用 手順A ／ 業務システム・分離媒体用 手順B）」"
        },
        "reviewerHint": "バックアップ対象ごとのリストア手順書の文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-4-1-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第11条 第1項 / SCS-DOC-04 台帳2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "PC・サーバ・スマホで、勝手なフリーソフト等のインストールをどう制限（または不要ソフト削除）していますか？",
        "realAction": "全社員の日常PCアカウントを「標準ユーザー（ローカル管理者権限なし）」にし、管理者承認なしではソフトを入れられないようにする（最も安くて最強の防御）！",
        "answers": {
            "M365_BIZ_PREMIUM": "全業務PCで一般利用者を標準ユーザ権限（ローカル管理者権限なし）として運用し、Microsoft Intuneポリシーおよび管理者承認なしでの非許可ソフトウェアのインストールを技術的に制限するとともに、不要・非許可ソフトの削除を徹底している。",
            "DEFAULT": "全業務PCにおいて日常業務アカウントを標準ユーザ権限（ローカル管理者権限なし）で運用することで、情報セキュリティ担当部署の管理者認証なしに許可外ソフトウェアをインストールできないよう制限している（併せて年次点検で非許可ソフトの有無を確認し削除している）。"
        },
        "reviewerHint": "非許可ソフトの削除・無効化、またはインストール制限の具体的方法が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-4-1-2": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第11条 第1項 / SCS-DOC-04 台帳2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "USB等の外部記憶媒体を挿したときの「自動実行（Auto-run）／自動再生（Auto-play）」をOFFにしていますか？",
        "realAction": "Windows 11「設定 ＞ Bluetoothとデバイス ＞ 自動再生」を『オフ』にする（またはUSB記憶媒体自体を禁止する）。",
        "answers": {
            "WIN11_DEFENDER": "全ての業務PC（Windows 11）において、OS設定（「自動再生」機能オフおよびグループポリシー／レジストリ設定）により、外部記憶媒体接続時の自動実行（auto-run）および自動再生（auto-play）機能を全て無効化して利用していない（加えて原則として許可なきUSBメモリの業務利用自体を禁止している）。",
            "MACOS_STANDARD": "macOSはOS仕様上外部メディア接続時の自動実行（auto-run）機能を有しておらず無効であり、CD/DVD・メディア挿入時の自動再生動作も全て無効に設定している。",
            "DEFAULT": "外部記憶媒体を接続し得る全ての端末において、OS設定およびポリシー制御により自動実行（auto-run）および自動再生（auto-play）機能を無効化している。"
        },
        "reviewerHint": "自動実行・自動再生が無効化（不使用）であることが明確に回答されているか確認。",
        "table3Axis": "正確性"
    },
    "4-4-1-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第6章 第11条 第2項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "サーバやネットワーク機器（ルータ・FW）の設定変更を申請・承認制にするルール文書名は？",
        "realAction": "SCS-DOC-02 第11条第2項を適用し、ルータやFW設定の独断変更を禁止する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第6章 第11条 第2項（サーバ・ネットワーク機器設定変更の申請・承認制）"
        },
        "reviewerHint": "サーバ・ネットワーク機器の設定変更を申請承認制と定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-4-4-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第11条 第3項 / SCS-DOC-04 台帳2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "OS・機器・ソフトについて、①正規ライセンス有効化、②サポート終了時の削除/通信遮断対応、③自動アップデート有効化の3点をどうしていますか？",
        "realAction": "Windows 10等のサポート終了OSが残っていないか台帳2で確認し、Windows Update・ブラウザ・Officeの自動更新をONにする。",
        "answers": {
            "DEFAULT": "・ライセンスの有効化有無：適用範囲内の全てのOS、情報機器、ソフトウェアおよびクラウドサービスで正規ライセンスを有効化し、メーカーサポート期間内のもののみを利用している（SCS-DOC-04 台帳2）。\n・有効でない（サポート終了）場合の対応方法：サポート終了（EOL）前に更新・廃棄削除を実施し、万一業務設備等で移行完了前にEOLを迎えた場合はインターネットとの全通信を遮断して適用範囲から切り離す（SCS-DOC-02 第11条第3項）。\n・自動アップデートの有効化有無：OS（Windows Update / macOSソフトウェアアップデート）、Webブラウザ、Officeアプリおよびマルウェア対策ソフトの全てで自動アップデートを有効化している。"
        },
        "reviewerHint": "質問が指定する3項目（ライセンス有効化有無／有効でない場合の対応／自動アップデート有効化有無）すべてに回答しているか確認。",
        "table3Axis": "網羅性"
    },
    "4-4-4-2": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第11条 第3項 / SCS-DOC-04 台帳2・台帳3-B",
        "na": {"type": "MANDATORY"},
        "plainCheck": "重大な脆弱性（CVSS 7.0以上等）について、①対象把握、②情報収集（IPA/ベンダー）、③適用判断、④14日以内のパッチ適用（不可時の緩和策）をどう行っていますか？（4問回答）",
        "realAction": "IPA『重要なセキュリティ情報』メールニュース／RSSとルータメーカー通知を購読登録し、重大脆弱性が出たら14日以内にファームウェア・OS更新を適用する運用にする！",
        "answers": {
            "DEFAULT": [
                "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳2（PC・サーバ・主要ソフト）および台帳3-B（ネットワーク機器）に製造元・モデル・OS/ファームウェアバージョンおよび利用機能を一元登録して把握している。",
                "利用ベンダー（Microsoft、Google、ルータ製造元等）のセキュリティアドバイザリ通知メールに加え、IPA「重要なセキュリティ情報」およびJPCERT/CC注意喚起メールを情報セキュリティ担当部署で購読・定期確認して収集している。",
                "ベンダーが「重大（Critical）」「高リスク（High）」と評価した脆弱性、CVSS基本値7.0以上の脆弱性、または悪用が確認された脆弱性について、自社保有機器・ソフト（SCS-DOC-04）への該当有無を照合し、原則14日以内の即時アップデート適用を決定している（SCS-DOC-02 第11条第3項）。",
                "原則として全て14日以内に自動更新または臨時メンテナンスにて適用している。万一、業務システム互換性検証やベンダーパッチ未提供等により14日以内に適用できない場合がある際は、対象機器・機能を特定した上で、FWによる該当通信ポート遮断・リモート機能無効化・ネットワーク分離等のリスク低減（緩和）措置を直ちに講じ、統括責任者承認のもと最短の適用計画を管理する。"
            ]
        },
        "reviewerHint": "Excel上4行（①対象機器把握方法、②脆弱性情報把握方法、③適用判断方法、④14日以内適用不可ケースの有無と対応方法）すべてに漏れなく回答されているか最重点確認！",
        "table3Axis": "網羅性"
    },
    "4-4-5-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第1項 / SCS-DOC-04 台帳2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "ネットワークにつながる全てのPCとサーバにマルウェア対策ソフトを導入していますか？",
        "realAction": "全Windows 11 PCでMicrosoft Defenderウイルス対策（または法人向けEDR/AV）が有効になっていることを台帳2で確認する。",
        "answers": {
            "WIN11_DEFENDER": "ネットワークに接続している全ての業務パソコンに Microsoft Defender ウイルス対策を導入・有効化している（自社管理サーバは非保有／保有サーバがある場合はWindows Defenderまたは法人用マルウェア対策ソフトを全機に導入済）。",
            "WIN11_EDR": "ネットワークに接続している全てのパソコンおよびサーバに、法人向け次世代マルウェア対策／EDR製品（{{antimalware_product}}）を100%導入・稼働させている。",
            "DEFAULT": "ネットワークに接続している全てのパソコン（およびサーバ）にマルウェア対策ソフトウェア（{{antimalware_product}}）を導入し常時有効化している（SCS-DOC-04 台帳2にて全機導入確認済）。"
        },
        "reviewerHint": "「全てのパソコン及びサーバ」への導入状況が明記されているか（サーバ非保有ならその旨と整合しているか）確認。",
        "table3Axis": "一貫性"
    },
    "4-4-5-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第6章 第12条 第1項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "マルウェア対策ソフトのスキャン範囲と頻度（常時リアルタイム保護＋週次スキャン等）を定めた文書名は？",
        "realAction": "SCS-DOC-02 第12条第1項を適用し、OSのリアルタイム保護ON＋週1回自動クイック/フルスキャンを有効にする。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第6章 第12条 第1項（マルウェア対策ソフトの常時リアルタイム保護および週1回以上の定期スキャン基準）"
        },
        "reviewerHint": "スキャン範囲及び頻度を定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-4-5-3": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第1項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "マルウェア対策ソフトのパターン（定義）ファイルはどうやって最新化していますか？",
        "realAction": "インターネット経由の自動更新（Windows Update / セキュリティインテリジェンス自動更新）を常時ONにしておく。",
        "answers": {
            "WIN11_DEFENDER": "Windows Update（Microsoft Defender セキュリティインテリジェンスの自動更新機能）により、ベンダー推奨に従い日次複数回、自動的に最新パターンファイルへアップデートしている。",
            "DEFAULT": "マルウェア対策ソフトウェア（{{antimalware_product}}）の自動アップデート機能を有効化し、ベンダーの配信に従い常時自動的に最新のパターンファイルおよびエンジンへ更新している。"
        },
        "reviewerHint": "ベンダー推奨に従った自動アップデート等の具体的方法が回答されているか確認。",
        "table3Axis": "正確性"
    },
    "4-5-1-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第2項① / SCS-DOC-04 台帳3-B",
        "na": {"type": "MANDATORY"},
        "plainCheck": "すべてのルータ・FWで、①初期管理パスワードの変更 と ②インターネット側（WAN）からのリモート管理画面アクセス無効化を実施していますか？",
        "realAction": "【超重要実効対策】ルータ管理画面にログインし、①初期PW（admin/password等）を15文字以上の固有乱数PWへ変更、②WAN側からのWeb/SSH/Telnet管理ログインを完全無効化し、スクショを撮る！",
        "answers": {
            "DEFAULT": "適用範囲内の全てのファイアウォールおよびルータ（{{router_maker}} {{router_model}}）において、①デフォルトの管理パスワードを15文字以上の強固かつ一意のパスワードへ変更済であり、かつ②インターネット（WAN）側からのリモート管理アクセス機能を完全に無効化している（両方実施済）。"
        },
        "reviewerHint": "デフォルト管理PW変更またはリモートアクセス無効化（推奨は両方）の実施有無が明確か確認。",
        "table3Axis": "正確性"
    },
    "4-5-1-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第6章 第12条 第2項②",
        "na": {"type": "MANDATORY"},
        "plainCheck": "FW・ルータの管理パスワードを変更する手順を定めた文書名は？",
        "realAction": "SCS-DOC-02 第12条第2項②（担当部署承認・管理画面変更・暗号化パスワード台帳即時更新）を適用する。",
        "answers": {
            "DEFAULT": "『情報セキュリティ管理規程（SCS-DOC-02）』第6章 第12条 第2項 第2号（FW・ルータ管理パスワード変更手順）"
        },
        "reviewerHint": "FW・ルータのパスワード変更手順を定めた文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-5-1-3": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第2項②・第5章 第10条 第3項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "FW・ルータの管理パスワードは、No.4-1-5の基準（初期PW変更・推測容易語禁止・使い回し禁止・15文字以上またはロック併用8文字以上）を満たしていますか？",
        "realAction": "ルータ管理PWはMFAが付けられない機種が多いため、15文字以上の英大小数記号混在・他と一切使い回さない一意のパスワードを設定してパスワードマネージャーに保管する。",
        "answers": {
            "DEFAULT": "No.4-1-5の評価基準に完全準拠し、①初期パスワードから変更済、②推測容易な単語を含まない英大文字・小文字・数字・記号混在の15文字以上の高強度文字列を設定、③他機器・他サービスとの使い回し一切なし、の設定としている。"
        },
        "reviewerHint": "4-1-5の4要件（特にMFA非対応機器での十分な文字数強度・使い回し禁止）を満たす設定状況が書かれているか確認。",
        "table3Axis": "一貫性"
    },
    "4-5-1-4": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第2項③ / SCS-DOC-04 台帳3-C",
        "na": {"type": "MANDATORY"},
        "plainCheck": "すべてのFWで、外部からの認証を経ていないインバウンド通信をどう処理していますか？（原則すべて遮断！）",
        "realAction": "ルータ/FWのWAN→LANフィルタが「デフォルト遮断（Deny All）」かつ不要なポート開放（UPnPやDMZ設定含む）がOFFであることを確認する。",
        "answers": {
            "DEFAULT": "全てのファイアウォール（境界ルータ {{router_maker}} {{router_model}} のステートフルパケットインスペクション／IPフィルタ機能）において、外部（インターネット）からの認証・許可を経ていないインバウンド通信を全て遮断（デフォルトDeny All、UPnP・DMZ無効）している。"
        },
        "reviewerHint": "認証を経ていないインバウンド通信を「遮断している」ことが明確か、Sheet1 Q3（公開サーバ有無）と整合しているか確認。",
        "table3Axis": "一貫性"
    },
    "4-5-1-5": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-04 台帳3-C（FWインバウンド通信許可ルール記録）",
        "na": {"type": "MANDATORY"},
        "plainCheck": "インバウンド通信に関するFWルールを記録した台帳・文書名は？",
        "realAction": "公開ポートが0件（全面遮断）の場合も「FW-IN-00：外部インバウンド全面遮断（開放ポート0件）」としてSCS-DOC-04 台帳3-Cに明記して証跡化する。",
        "answers": {
            "DEFAULT": "『IT資産・外部接続・特権・FW統合管理台帳（SCS-DOC-04）』台帳3-C「ファイアウォール（FW）インバウンド通信許可ルール記録」"
        },
        "reviewerHint": "インバウンド通信ルールを記録した文書・台帳名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "4-5-1-6": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第2項③ / SCS-DOC-04 台帳3-C",
        "na": {"type": "MANDATORY"},
        "plainCheck": "不要になったFWルールはどう処理していますか？",
        "realAction": "システム廃止・構成変更時および年次統合点検時に不要ルールを速やかに削除・無効化し、台帳3-Cを更新する。",
        "answers": {
            "DEFAULT": "システム廃止・構成変更により不要になった時点で担当部署の承認のもと速やかに当該ファイアウォール・ルールを削除または無効化し、『統合管理台帳（SCS-DOC-04）』台帳3-Cを更新している（併せて年1回の統合点検時に不要ルールの残存がないか棚卸している）。"
        },
        "reviewerHint": "不要になった時点で「速やかに削除または無効化」する処理方法が示されているか確認。",
        "table3Axis": "正確性"
    },
    "4-5-1-7": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第2項④",
        "na": {"type": "MANDATORY"},
        "plainCheck": "FWルールをインターネット経由で変更する場合、MFAまたは接続元IP制限をかけていますか？（そもそも社内LAN限定にしてインターネット経由変更を禁止していますか？）",
        "realAction": "社内LAN内からのみ管理画面に入れる設定（WAN側変更完全無効）にするか、クラウド管理型UTM/IaaS FWの場合は管理者MFA＋固定IP制限をかける。",
        "answers": {
            "ROUTER_FW_STANDARD": "インターネット（WAN）経由でのファイアウォール設定変更アクセス自体を完全に無効化しており、社内業務LAN内の管理端末からのみ変更可能に制限している（リモート保守が必要な場合もMFA認証付きVPNまたは保守事業者固定IPアドレスからのみに制限）。",
            "UTM_MANAGED": "クラウド管理コンソールへのアクセスに多要素認証（知識情報＋認証アプリOTP）を強制適用し、かつ機器へのリモート管理接続元を保守事業者および自社管理用の信頼できる固定IPアドレスのみに制限している。",
            "DEFAULT": "原則としてインターネット経由でのFWルール変更を無効化（社内LAN内限定）しており、クラウド管理画面等からインターネット経由で変更する場合は必ず多要素認証（MFA）を適用し接続元を信頼できる固定IPアドレスに制限している。"
        },
        "reviewerHint": "4-5-1-1（リモートアクセス無効化有無）の回答と矛盾していないか確認（WAN無効化済ならその旨＋クラウド/VPN時のMFA・IP制限を書けば完璧）。",
        "table3Axis": "一貫性"
    },

    # === 大分類5: 攻撃等の検知 (3 criteria) ===
    "5-1-1-1": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第3項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "【重要】境界（UTM等）または端末（Defender/EDR等）で、①外から社内への不正通信と、②社内から不正サーバ（C2・フィッシング等）への通信の双方をリアルタイム検知・遮断していますか？",
        "realAction": "SCS-410適合基準は『境界又は端末において』双方向検知・遮断を求めている！UTM導入企業はUTMのIPS/アンチマルウェア/C2遮断を有効化。UTM未導入企業もWindows 11『Microsoft Defender ファイアウォール＋ネットワーク保護（SmartScreen悪意サイト/C2通信ブロック）＋リアルタイム保護』（またはMicrosoft Defender for Business / お助け隊EDR）を全端末でONにすることで端末側で確実に双方向リアルタイム検知・遮断を実現する！",
        "answers": {
            "UTM_MANAGED": "社内外ネットワーク境界に設置したUTM（{{router_maker}} {{router_model}}）のIPS（侵入防止）・アンチマルウェア・Webレピュテーション／C2通信遮断機能、および全端末のマルウェア対策・ネットワーク保護機能の多層防御により、インターネットから社内への不正侵入通信および社内から外部不正サーバへの通信の双方をリアルタイムに検知・遮断している。",
            "M365_BIZ_PREMIUM": "境界ルータのステートフルファイアウォール（外部不正インバウンド遮断）に加え、全端末に導入した Microsoft Defender for Business（次世代保護・ネットワーク保護・Web保護・EDR）により、外部からの侵入試行および端末から外部不正サーバ（C2・フィッシングサイト等）への通信の双方をリアルタイムに検知・遮断している。",
            "DEFAULT": "境界ファイアウォール（{{router_maker}} {{router_model}}）による不正インバウンド通信の遮断・不正アクセス検知機能に加え、全端末における Microsoft Defender（リアルタイム保護・Defenderファイアウォール・ネットワーク保護／SmartScreen悪性通信ブロック機能）により、外部からの侵入および社内から不正な外部サーバへの通信の双方をリアルタイムに検知・遮断している。"
        },
        "reviewerHint": "適合基準のポイントは「境界又は端末」かつ「外→内 と 内→不正サーバ の双方向リアルタイム検知・遮断」。単なる静的パケットフィルタだけでなく端末ネットワーク保護やUTM IPSが含まれているか確認。",
        "table3Axis": "正確性"
    },
    "5-1-1-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-02 第6章 第12条 第3項 / SCS-DOC-03 第2章 2-1",
        "na": {"type": "MANDATORY"},
        "plainCheck": "ログ・アラートで不審な事象を見つけた時にインシデントかどうか判断する①文書名と、②判断プロセスの内容を回答してください（2問回答）。",
        "realAction": "SCS-DOC-03 第2章 2-1（4つの明確なインシデント判定トリガー）を適用し、アラートメール受信時に担当部署が即判定する運用にする。",
        "answers": {
            "DEFAULT": [
                "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第2章 2-1「ログ・アラート分析時の不審事象判断プロセス」（および『情報セキュリティ管理規程（SCS-DOC-02）』第12条第3項）",
                "情報セキュリティ担当部署（{{security_dept_name}}）がネットワーク機器（FW/UTM）および端末・クラウド保護基盤のログ・アラート通知を確認し、SCS-DOC-03 第2章2-1の判断基準（①隔離失敗マルウェアや複数台同時検知・C2通信試行、②不審IPからのログイン成功や身に覚えのない特権ID操作、③外部からの認証情報漏洩通知、④重要機密の誤送信・異常暗号化）に照らしてインシデント該当性を判定し、該当時は直ちに初動封じ込めおよび統括責任者へのエスカレーションを実施している。"
            ]
        },
        "reviewerHint": "Excel上2行（①判断プロセスを定めた文書名、②ログ・アラート分析からインシデント判断までの具体的プロセス内容）の双方に回答があるか確認。",
        "table3Axis": "網羅性"
    },
    "5-1-1-3": {
        "archetype": "TECH_STACK",
        "policyRef": "SCS-DOC-02 第6章 第12条 第3項",
        "na": {"type": "MANDATORY"},
        "plainCheck": "No.5-1-1-1の検知機器またはサービスで、異常時に「速やかなアラート発報」と「インシデント速報レポート作成・通知」を行う仕組みはどう実装していますか？",
        "realAction": "UTMまたはM365 Defenderポータル／法人向けセキュリティ管理画面／サイバーセキュリティお助け隊サービスで、脅威検知時の担当部署メールへの即時アラート通知＆検知サマリレポート通知をONにする！",
        "answers": {
            "UTM_MANAGED": "境界UTM（{{router_maker}} {{router_model}}）および保守監視サービスのアラート通知機能により、不正アクセス・マルウェア通信検知時に即座に情報セキュリティ担当部署（{{dept_email}}）へアラートメールを発報するとともに、検知日時・通信元/先・脅威種別・遮断結果をまとめたインシデント速報レポートを自動生成・通知する仕組みを稼働させている。",
            "M365_BIZ_PREMIUM": "Microsoft Defender ポータル（セキュリティ管理センター）のアラート通知ルールおよび境界ルータの異常検知メール通知機能を有効化し、脅威・不正通信検知時に即座に情報セキュリティ担当部署（{{dept_email}}）へアラートを発報するとともに、影響端末・脅威詳細・自動遮断状況をまとめたインシデント速報レポートを自動生成・通知している。",
            "DEFAULT": "ネットワーク境界機器（{{router_maker}} {{router_model}} の異常検知メール通知機能）およびクラウド／エンドポイントセキュリティ管理基盤のアラート通知機能により、異常・脅威検知時に速やかに情報セキュリティ担当部署（{{dept_email}}）へアラートを発報し、検知事象の概要・対象機器・遮断状況をまとめた速報レポートを通知する仕組みを運用している。"
        },
        "reviewerHint": "適合基準の2要件（①アラートを速やかに発報すること、②インシデントの速報レポートを作成し通知すること）を満たす仕組みか確認。",
        "table3Axis": "網羅性"
    },

    # === 大分類6: インシデントへの対応 (6 criteria) ===
    "6-1-1-1": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-03 第2章 2-2（全5段階フロー）",
        "na": {"type": "MANDATORY"},
        "plainCheck": "「発見報告・初動・調査対応・復旧・最終報告」の5プロセスを含むインシデント対応手順書の文書名は？",
        "realAction": "5段階すべてを網羅した『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第2章を適用する。",
        "answers": {
            "DEFAULT": "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第2章 2-2「インシデント対応の5段階標準フロー（発見報告・初動・調査対応・復旧・最終報告）」"
        },
        "reviewerHint": "発見報告〜最終報告の5プロセスを含む手順書文書名が回答されているか確認。",
        "table3Axis": "正確性"
    },
    "6-1-1-2": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-03 第3章 別表1・別表2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "インシデント発生時の社内外（取引先・IPA・警察・個人情報保護委員会・所管省庁含む）の連絡先と報告ルートを定めた文書名は？",
        "realAction": "SCS-DOC-03 第3章 別表1・別表2に主要取引先緊急窓口と所管省庁・警察・IPA・JPCERT・個人情報保護委員会を明記する。",
        "answers": {
            "DEFAULT": "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第3章 別表1「社内連絡先リスト」および別表2「社外関係機関・取引先への報告・情報共有ルート」"
        },
        "reviewerHint": "関係当局及び所管省庁を含む社内外連絡先と報告ルートを定めた文書名か確認。",
        "table3Axis": "網羅性"
    },
    "6-1-1-3": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-03 第1章",
        "na": {"type": "MANDATORY"},
        "plainCheck": "インシデント発生時における統括役員と担当部署の役割・責任を定めた文書名は？",
        "realAction": "平時（1-2-1-1）とは別に、緊急時の停止決断・対外報告承認・封じ込め指揮を明記したSCS-DOC-03 第1章を整備する。",
        "answers": {
            "DEFAULT": "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第1章「緊急時体制・役割と責任」"
        },
        "reviewerHint": "平時（1-2-1-1）ではなく「インシデント発生時」の統括役員・担当部署の役割責任を定めた文書名か確認。",
        "table3Axis": "正確性"
    },
    "6-1-1-4": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-03 第1章 / SCS-DOC-05 記録1-⑥",
        "na": {"type": "MANDATORY"},
        "plainCheck": "インシデント発生時の緊急連絡網と体制を、年1回以上点検していますか？",
        "realAction": "SCS-DOC-05 記録1-⑥にて緊急連絡網・当局URL・取引先窓口の年次点検を実施し実施日を記録する。",
        "answers": {
            "DEFAULT": "・実施頻度：年1回以上（毎年{{annual_review_month}}月の年次統合点検・机上訓練実施時）\n・直近の実施日：{{last_inspection_date}}（『年次セキュリティ統合点検・教育訓練記録簿（SCS-DOC-05）』記録1-⑥に記録）"
        },
        "reviewerHint": "実施頻度（年1回以上）と確認時点から1年以内の直近実施日が記載されているか確認。",
        "table3Axis": "適時性"
    },
    "6-1-1-5": {
        "archetype": "DOC_REF",
        "policyRef": "SCS-DOC-03 第4章",
        "na": {"type": "MANDATORY"},
        "plainCheck": "インシデント報告書フォーマットを定めた文書名は？",
        "realAction": "SCS-DOC-03 第4章の報告書様式を整備する。",
        "answers": {
            "DEFAULT": "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第4章「セキュリティインシデント報告書フォーマット」"
        },
        "reviewerHint": "報告フォーマットを整備した文書名が記載されているか確認。",
        "table3Axis": "正確性"
    },
    "6-1-1-6": {
        "archetype": "ANNUAL_RECORD",
        "policyRef": "SCS-DOC-02 第7章 第14条 第3項 / SCS-DOC-03 第2章 Step5 / SCS-DOC-05 記録2",
        "na": {"type": "MANDATORY"},
        "plainCheck": "①インシデント事例と対策の社内周知方法（年1回以上＋重大事案発生時）と、②社内外での重大インシデント発生有無を回答してください（2問回答）。",
        "realAction": "年1回の教育・机上訓練（SCS-DOC-05 記録2 第1部）で最新ランサム被害事例を共有し、日常もIPA重大注意喚起等を社内チャット/メールで共有する。",
        "answers": {
            "DEFAULT": [
                "年1回以上の全社セキュリティ教育（SCS-DOC-05 記録2 第1部）において最新のサイバー攻撃被害事例と対策を配布・解説しているほか、社内外（同業他社・利用クラウドサービス・IPA緊急注意喚起等）で重大なインシデントが発生した際には、情報セキュリティ担当部署より全社メール／社内チャットにて速やかに事例概要と注意喚起・対策を全従業者等へ周知している。",
                "直近1年間において、当社内での重大なセキュリティインシデントの発生は「無し」。社外（国内サプライチェーン・ランサムウェア被害報道事案等）の重大事例については、上記周知ルートにて社内への注意喚起・対策共有を実施済。"
            ]
        },
        "reviewerHint": "Excel上2行（①年1回以上＋重大事案時の周知方法、②社内外における重大インシデント発生有無）。特に②で社外一般事案も含め丁寧に回答されていると非常に信頼性が高い。",
        "table3Axis": "網羅性"
    },

    # === 大分類7: インシデントからの復旧 (1 criterion) ===
    "7-1-1-1": {
        "archetype": "SCOPE_LINKED",
        "policyRef": "SCS-DOC-03 第5章 5-1",
        "na": {
            "type": "EXPLICIT_IPA",
            "officialCondition": "事業継続上重要なシステムが存在しない場合",
            "autoWhen": "hasBcpCriticalSystem == false",
            "naReasonTemplate": "Sheet1 Q10に記載の通り、当社の事業形態上、稼働停止許容時間の短い事業継続上重要なシステムが存在しないため。"
        },
        "plainCheck": "Sheet1 Q10で挙げた「事業継続上重要なシステム」について、①サイバー攻撃想定の目標復旧レベル（RTO/RPO）を定めた文書名と、②回復のために整備している対策内容を回答してください（2問回答）。",
        "realAction": "SCS-DOC-03 第5章 5-1にSheet1 Q10のシステムごとの目標復旧時間（例：24〜48時間以内）と分離バックアップ・代替クリーン端末・緊急連絡手段を明記する。",
        "answers": {
            "DEFAULT": [
                "『セキュリティインシデント対応・事業継続手順書（SCS-DOC-03）』第5章 5-1「事業継続上重要なシステムの目標復旧レベルと回復対策」",
                "Sheet1 Q10で定めた事業継続上重要なシステム（{{primary_cloud_suite}}、{{bcp_business_system}}）について、目標復旧時間（RTO：{{bcp_rto_hours}}時間以内）・目標復旧時点（RPO：直近日次バックアップ時点）を設定し、①ネットワーク分離された遠隔地／クラウド世代バックアップの日次自動取得、②クリーンOS代替端末・初期化手順および管理者MFA緊急復旧コードの施錠保管、③システム停止中の電話等による取引先代替連絡体制およびリストア手順書（SCS-DOC-03 第5章5-2）を整備している。"
            ]
        },
        "reviewerHint": "Excel上2行（①目標復旧レベルを定めた文書名、②整備している対策内容）。Sheet1 Q10のシステム名と完全一致しているか確認！",
        "table3Axis": "一貫性"
    }
}

# Verify we have 100% of all 81 criteria in RULE_SPECS!
assert len(raw_criteria) == 81, f"Expected 81 raw criteria, got {len(raw_criteria)}"
missing_specs = [c["crit_no"] for c in raw_criteria if c["crit_no"] not in RULE_SPECS]
assert not missing_specs, f"Missing specs for: {missing_specs}"

# Merge official IPA metadata + check rows + our reverse-lookup rules
compiled_rules = []
for c in raw_criteria:
    cid = c["crit_no"]
    spec = RULE_SPECS[cid]
    q_rows = [ch for ch in c["checks"] if ch["question_Q"]]
    answer_cells = [f"R{ch['row']}" for ch in q_rows]
    # Assert strict cell-level parity between Excel Q prompts and answer templates!
    for stack_key, ans_val in spec["answers"].items():
        if len(q_rows) == 0:
            assert isinstance(ans_val, str), f"{cid} {stack_key}: expected string note for 0-question merged row"
        elif len(q_rows) == 1:
            assert isinstance(ans_val, str) and len(ans_val) > 5, f"{cid} {stack_key}: expected single string answer"
        else:
            assert isinstance(ans_val, list) and len(ans_val) == len(q_rows), (
                f"{cid} {stack_key}: expected list of {len(q_rows)} answers for {answer_cells}, got {type(ans_val)}"
            )
    compiled_rules.append({
        "criterionId": cid,
        "categoryNo": c["cat_no"],
        "categoryName": c["cat"],
        "subCategoryNo": c["sub_no"],
        "subCategoryName": c["sub"],
        "requirementNo": c["req_no"],
        "requirementName": c["req_name"],
        "requirementText": c["req_text"],
        "starLevel": 3,
        "nistFunction": c["nist"],
        "criterionText": c["crit_text"],
        "excelRows": [ch["row"] for ch in c["checks"]],
        "excelAnswerCells": answer_cells,
        "checkCount": len(c["checks"]),
        "questionCount": len(q_rows),
        "officialChecks": c["checks"],
        "archetype": spec["archetype"],
        "policyRef": spec["policyRef"],
        "notApplicableRule": spec["na"],
        "plainQuestion": spec["plainCheck"],
        "realSecurityAction": spec["realAction"],
        "answerTemplates_ColR": spec["answers"],
        "reviewerCheckpoint": {
            "table3Axis": spec["table3Axis"],
            "hint": spec["reviewerHint"]
        }
    })

with open(f"{REPO}/data/it_cartridges_v1.json", "w", encoding="utf-8") as f:
    json.dump(it_cartridges, f, ensure_ascii=False, indent=2)

with open(f"{REPO}/data/scope_questions_v1.json", "w", encoding="utf-8") as f:
    json.dump(scope_questions, f, ensure_ascii=False, indent=2)

with open(f"{REPO}/data/star3_rules_v1.json", "w", encoding="utf-8") as f:
    json.dump({
        "schemaVersion": "1.0.0",
        "ipaSource": {
            "criteriaDoc": "SCS-400 Ver.1.1 (2026-10-28)",
            "guideDoc": "SCS-410 v1.0.1 (2026-12-01)",
            "sheetDoc": "SCS-410AP v1.0.1 (2026-12-01)"
        },
        "totalRequirements": 26,
        "totalCriteria": len(compiled_rules),
        "totalExcelCheckRows": sum(r["checkCount"] for r in compiled_rules),
        "totalQuestionPrompts": sum(r["questionCount"] for r in compiled_rules),
        "rules": compiled_rules
    }, f, ensure_ascii=False, indent=2)

# 4. Generate complete human-readable Markdown dictionary covering ALL 81 criteria
md = []
md.append("# SCS Commons ★3 全81評価基準 逆引きルール＆5大規程マッピング完全辞書（v1.0）\n")
md.append("> **準拠原本**：IPA `SCS-400 Ver.1.1` ／ `SCS-410 v1.0.1` ／ `SCS-410AP 別紙アセスメントシート v1.0.1`（全26要求事項・81評価基準・108適合チェック行・89回答欄＋適用範囲12問）\n")

# Archetype stats
from collections import Counter
arch_counts = Counter(r["archetype"] for r in compiled_rules)
md.append("## 1. 全体サマリ（なぜ約15問の環境選択＋5大規程で全81基準が埋まるのか）\n")
md.append("| アーキタイプ分類 | 該当評価基準数 | 自動導出ロジック |")
md.append("| :--- | :---: | :--- |")
md.append(f"| `DOC_REF`（規程・手順・文書名参照系） | **{arch_counts['DOC_REF']} 基準** | 標準5大規程・台帳キット（`SCS-DOC-01`〜`05`）の該当条番号・文書名を自動マッピング |")
md.append(f"| `TECH_STACK`（ITカートリッジ技術設定系） | **{arch_counts['TECH_STACK']} 基準** | M365 / Google Workspace / Win11 / ルータ・UTM等の選択に応じた実設定手順と技術回答を自動導出 |")
md.append(f"| `ANNUAL_RECORD`（年次統合点検・机上訓練記録系） | **{arch_counts['ANNUAL_RECORD']} 基準** | 年1回・60分の「SCS統合点検＆20分机上訓練（`SCS-DOC-05`）」実施日から全点検・訓練日を自動刻印 |")
md.append(f"| `SCOPE_LINKED`（適用範囲Sheet1連動・対象外判定系） | **{arch_counts['SCOPE_LINKED']} 基準** | `Sheet 1（Q1〜Q12）` の重要機密・重要システム・サーバ/開発環境有無と連動し矛盾ゼロで導出（またはL/M列の対象外自動設定） |")
md.append(f"| **合計** | **81 基準（全108行）** | **未カバー基準 0件（100%決定論的マッピング完了）** |\n")

md.append("---\n## 2. Sheet 1『適用範囲に関する質問事項（Q1〜Q12）』逆引き＆一貫性制約ルール\n")
md.append("| Q番号 | 公式質問概要 | 自動導出・テンプレート概要 | セキスペ確認・Linter一貫性ルール（`SCS-410` 表3） |")
md.append("| :---: | :--- | :--- | :--- |")
for sq in scope_questions:
    rule_note = sq.get("consistencyRule", "選択プロファイルと自動同期")
    tmpl_note = sq.get("template") or " / ".join(f"`{k}`→{v[:28]}…" for k, v in sq.get("autoMapping", {}).items())
    md.append(f"| **{sq['qNo']}** (Row {sq['excelRow']}) | {sq['question']} | {tmpl_note} | {rule_note} |")

md.append("\n---\n## 3. Sheet 2『★3アセスメントシート（全81評価基準）』完全逆引き辞書\n")

current_cat = None
for r in compiled_rules:
    cat_header = f"{r['categoryNo']}. {r['categoryName']}"
    if cat_header != current_cat:
        current_cat = cat_header
        md.append(f"\n### 大分類 {cat_header}\n")
    na = r["notApplicableRule"]
    na_badge = "必須" if na["type"] == "MANDATORY" else ("条件付対象外可(IPA明示)" if na["type"] == "EXPLICIT_IPA" else "IT基盤状況により対象外可")
    rows_str = ",".join(str(x) for x in r["excelRows"])
    ans = r["answerTemplates_ColR"].get("DEFAULT", "")
    if isinstance(ans, list):
        ans_disp = "<br>".join(f"**[回答{i+1}]** {a}" for i, a in enumerate(ans))
    else:
        ans_disp = ans.replace("\n", "<br>")
    extra_stacks = [k for k in r["answerTemplates_ColR"].keys() if k != "DEFAULT"]
    stack_note = f"<br>*(分岐プリセットあり: `{', '.join(extra_stacks)}`)*" if extra_stacks else ""

    md.append(f"#### `{r['criterionId']}` {r['requirementName']}（Excel行: `{rows_str}` / 分類: `{r['archetype']}` / 対象外区分: `{na_badge}`）")
    md.append(f"- **IPA評価基準**：{r['criterionText'].replace(chr(10), ' ')}")
    md.append(f"- **対応する標準5大文書**：`{r['policyRef']}`")
    if na["type"] != "MANDATORY":
        md.append(f"- **対象外（L列`○`・M列理由）自動判定**：条件＝*{na.get('officialCondition','')}* → M列テンプレ：`{na.get('naReasonTemplate','プロファイル連動')}`")
    md.append(f"- **中小企業向け噛み砕き確認**：{r['plainQuestion']}")
    md.append(f"- **本当に強くなる実効アクション**：{r['realSecurityAction']}")
    md.append(f"- **R列 模範回答テンプレート**：{ans_disp}{stack_note}")
    md.append(f"- **セキスペ90分レビュー急所（表3 `{r['reviewerCheckpoint']['table3Axis']}`）**：{r['reviewerCheckpoint']['hint']}\n")

with open(f"{REPO}/docs/STAR3_81_REVERSE_LOOKUP_DICTIONARY.md", "w", encoding="utf-8") as f:
    f.write("\n".join(md))

print(f"Successfully generated 81 criteria rules ({sum(r['checkCount'] for r in compiled_rules)} rows) and docs!")
