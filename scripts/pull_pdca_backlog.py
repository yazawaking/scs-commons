#!/usr/bin/env python3
"""
Weekly RISS PDCA & Anonymous Benchmark Report Puller (SCS評価ドットコム v3.0).

Fetches live aggregated telemetry (/api/v3/benchmarks) and RISS-weighted PDCA priority
signals (/api/v3/pdca/backlog) from the zero-PII telemetry hub, cross-references official
SCS-400/410 criterion definitions in data/star3_rules_v1.json, and renders an actionable
Markdown backlog for continuous tool improvement.
"""
import argparse
import datetime
import json
import os
import sys
import urllib.request

DEFAULT_API_BASE = "https://scs-cert-portal-779828330890.asia-east1.run.app"
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RULES_PATH = os.path.join(REPO_ROOT, "data", "star3_rules_v1.json")

SIGNAL_LABELS = {
    "COMMON_FAKE_POINT": "形骸化・勘違い回答が多い要注意箇所",
    "CRITERION_AMBIGUOUS": "基準解釈・対象外判定に迷いやすい",
    "GUIDE_NEEDS_UPDATE": "対策手順・管理画面名を最新化すべき",
    "UI_FRICTION": "UI・出力様式の使い勝手改善希望",
    "TIME_SAVED_GOOD": "実査時間短縮に有効（高評価）",
}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "scs-commons-pdca-cli/3.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def load_rules_map() -> dict:
    if not os.path.isfile(RULES_PATH):
        return {}
    with open(RULES_PATH, encoding="utf-8") as f:
        doc = json.load(f)
    return {r["criterionId"]: r for r in doc.get("rules", [])}


def build_markdown_report(api_base: str, bench_res: dict, pdca_res: dict, rules_map: dict) -> str:
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    b = bench_res.get("benchmarks", {})
    p = pdca_res.get("backlog", {})

    lines = [
        "# SCS評価ドットコム 週次PDCA・全国匿名対策統計レポート",
        "",
        f"- **取得日時**: `{now_iso}`",
        f"- **統計エンドポイント**: `{api_base}`",
        f"- **累計匿名診断・確認サンプル数**: **{b.get('total_samples', 0)} 件**（全国平均達成率: **{b.get('avg_readiness_pct', 0)}%**）",
        f"- **累計PDCA改善シグナル数**: **{p.get('total_signals', 0)} 件**（自由記述メモは非公開保護・構造化集計のみ取得）",
        "",
        "## 1. 登録セキスペ主導・ツール改善優先バックログ（支援士重み2倍ソート）",
        "",
    ]

    items = p.get("priority_items", [])
    if not items:
        lines.append("_現在登録されているPDCAシグナルはありません。_")
    else:
        lines.extend([
            "| 優先順位 | カテゴリ | 対象ID | 項目名 | 総シグナル (うち支援士) | シグナル内訳 | 推奨改善アクション |",
            "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
        ])
        for idx, it in enumerate(items, start=1):
            tid = it.get("target_id", "")
            ttype = it.get("target_type", "")
            rule = rules_map.get(tid)
            title = rule.get("requirementName", tid) if rule else tid
            by_sig = it.get("by_signal", {})
            sig_str = " / ".join(f"{SIGNAL_LABELS.get(k, k)}:{v}" for k, v in by_sig.items())

            if by_sig.get("COMMON_FAKE_POINT", 0) > 0:
                action = "`web/src/app.js` のプリ監査Linterまたは30分Zoom実査カンペに確認急所を追記"
            elif by_sig.get("GUIDE_NEEDS_UPDATE", 0) > 0:
                action = "環境別対策ステップ（M365/Google/Win/ルータ画面名）を最新UI表記へ更新"
            elif by_sig.get("CRITERION_AMBIGUOUS", 0) > 0:
                action = "`data/star3_rules_v1.json` の対象外判定説明・OK目安文言を具体化"
            else:
                action = "`web/src/template.html` / `app.js` の該当導線・出力フォーマットを確認"

            lines.append(
                f"| #{idx} | `{ttype}` | `{tid}` | {title} | **{it.get('total_signals', 0)}** ({it.get('riss_signals', 0)}) | {sig_str} | {action} |"
            )

    lines.extend([
        "",
        "## 2. 支援士による実査所要時間の分布",
        "",
    ])
    dur = p.get("duration_distribution", {})
    if not dur:
        lines.append("_所要時間データ蓄積中_")
    else:
        for band, cnt in dur.items():
            lines.append(f"- `{band}`: **{cnt} 件**")

    lines.extend([
        "",
        "## 3. 全国企業の初期未達（つまずき）評価基準 TOP12",
        "",
    ])
    top_gaps = b.get("top_initial_gap_criteria", [])
    if not top_gaps:
        lines.append("_初期ギャップ統計蓄積中_")
    else:
        lines.extend([
            "| 順位 | 基準ID | 要求事項名 | 未達率 | 件数 |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ])
        for idx, g in enumerate(top_gaps, start=1):
            cid = g.get("criterionId", "")
            rule = rules_map.get(cid)
            rname = rule.get("requirementName", cid) if rule else cid
            lines.append(f"| #{idx} | `{cid}` | {rname} | **{g.get('pct', 0)}%** | {g.get('count', 0)} |")

    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Pull weekly RISS PDCA backlog and anonymous SCS benchmarks.")
    parser.add_argument("--api-base", default=DEFAULT_API_BASE, help="Telemetry API base URL")
    parser.add_argument("--out", default="", help="Optional output markdown file path")
    args = parser.parse_args()

    api_base = args.api_base.rstrip("/")
    try:
        bench_res = fetch_json(f"{api_base}/api/v3/benchmarks")
        pdca_res = fetch_json(f"{api_base}/api/v3/pdca/backlog")
    except Exception as exc:
        print(f"ERROR: Failed to fetch v3.0 telemetry/PDCA endpoints from {api_base}: {exc}", file=sys.stderr)
        return 1

    rules_map = load_rules_map()
    report_md = build_markdown_report(api_base, bench_res, pdca_res, rules_map)

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(report_md)
        print(f"Wrote PDCA report to {args.out}")
    else:
        print(report_md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
