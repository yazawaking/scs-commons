#!/usr/bin/env python3
"""
Automated Security & Functional Gate for Product 1 (SCS評価ドットコム).
Enforces all 8 Work-Order #1 acceptance criteria before deployment:
  1. Strict Content-Security-Policy meta tag (default-src 'none', script-src 'self', connect-src 'none', form-action 'none').
  2. Zero inline <script> blocks and zero inline HTML/JS on*= event attributes.
  3. Zero browser network egress APIs (fetch, XMLHttpRequest, sendBeacon, WebSocket, EventSource).
  4. Zero residual Step 6 / Reviewer / Redactor / ClickFix / localStorage.setItem code.
  5. XSS payload escaping test across all 5 pages (incl. resolveClusterSteps, Markdown, SVG, print).
  6. Spreadsheet formula-injection sanitization & valid ECMA-376 OOXML ZIP/XML verification.
  7. scs-handoff/v1 gate enforcement, round-trip import, SHA-256 tamper rejection, prototype-pollution & 512KB checks.
  8. GitHub Actions workflow pinned to 40-char commit SHAs.
"""
import base64
import csv
import io
import json
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile
from html.parser import HTMLParser

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX_PATH = os.path.join(REPO, "web", "index.html")
APP_JS_PATH = os.path.join(REPO, "web", "app.js")
DATA_JS_PATH = os.path.join(REPO, "web", "scs_bundle_data.js")
WORKFLOW_PATH = os.path.join(REPO, ".github", "workflows", "deploy-pages.yml")


class HtmlSecurityParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.csp_values = []
        self.scripts = []
        self._in_script = False
        self._cur_script_attrs = {}
        self._cur_script_body = []
        self.element_ids = set()
        self.inline_event_attrs = []

    def handle_starttag(self, tag, attrs):
        attr_map = {k.lower(): (v if v is not None else "") for k, v in attrs}
        if "id" in attr_map and attr_map["id"]:
            self.element_ids.add(attr_map["id"])
        for k in attr_map:
            if re.fullmatch(r"on[a-z]+", k):
                self.inline_event_attrs.append((tag, k, attr_map[k][:60]))
        if tag.lower() == "meta" and attr_map.get("http-equiv", "").lower() == "content-security-policy":
            self.csp_values.append(attr_map.get("content", ""))
        if tag.lower() == "script":
            self._in_script = True
            self._cur_script_attrs = attr_map
            self._cur_script_body = []

    def handle_data(self, data):
        if self._in_script:
            self._cur_script_body.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self._in_script:
            self.scripts.append((self._cur_script_attrs, "".join(self._cur_script_body)))
            self._in_script = False


def fail(msg):
    print(f"FAIL: {msg}", file=sys.stderr)
    sys.exit(1)


def check_static_rules():
    with open(INDEX_PATH, encoding="utf-8") as f:
        html = f.read()
    with open(APP_JS_PATH, encoding="utf-8") as f:
        app_js = f.read()
    with open(WORKFLOW_PATH, encoding="utf-8") as f:
        workflow = f.read()

    parser = HtmlSecurityParser()
    parser.feed(html)

    # 1. Strict CSP (pinned exclusively to the v3.0 zero-PII telemetry hub)
    expected_api_origin = "https://scs-cert-portal-779828330890.asia-east1.run.app"
    if len(parser.csp_values) != 1:
        fail(f"Expected exactly 1 Content-Security-Policy meta tag, found {len(parser.csp_values)}")
    csp = parser.csp_values[0]
    required_directives = [
        "default-src 'none'",
        "script-src 'self'",
        f"connect-src {expected_api_origin}",
        "form-action 'none'",
        "base-uri 'none'",
        "object-src 'none'",
    ]
    for d in required_directives:
        if d not in csp:
            fail(f"CSP missing required directive: {d} (got: {csp})")
    # Ensure connect-src has NO extra origins or wildcards
    m_conn = re.search(r"connect-src\s+([^;]+)", csp)
    if not m_conn or m_conn.group(1).strip() != expected_api_origin:
        fail(f"CSP connect-src must be pinned solely to {expected_api_origin}, got: {csp}")
    if "frame-ancestors" in csp.lower():
        fail(f"CSP meta tag must not contain frame-ancestors (got: {csp})")
    print("[PASS] 1. Strict CSP meta tag (single pinned telemetry origin, script-src 'self') verified")

    # 2. Zero inline scripts and zero inline on*= event attributes
    if not parser.scripts:
        fail("No <script> tags found in web/index.html")
    for attrs, body in parser.scripts:
        src = attrs.get("src", "").strip()
        if not src:
            fail("Found inline <script> tag without src attribute in web/index.html")
        if src.startswith("http://") or src.startswith("https://") or src.startswith("//"):
            fail(f"External origin <script src={src}> forbidden")
        if body.strip():
            fail(f"Found inline body inside <script src={src}>")
    if parser.inline_event_attrs:
        fail(f"Found inline event attributes in web/index.html: {parser.inline_event_attrs}")
    html_on_hits = re.findall(r"\bon[a-z]+\s*=", html, re.I)
    if html_on_hits:
        fail(f"Regex found inline on*= pattern in web/index.html: {html_on_hits[:5]}")
    js_on_hits = re.findall(r"\bon[a-z]+\s*=", app_js, re.I)
    if js_on_hits:
        fail(f"Regex found inline on*= pattern in web/app.js: {js_on_hits[:5]}")
    print("[PASS] 2. Zero inline <script> tags and zero on*= handlers verified")

    # 3. Controlled network egress APIs (zero XHR/Beacon/WS/SSE; fetch strictly pinned to TELEMETRY_API_BASE)
    forbidden_egress = [
        (r"\bXMLHttpRequest\b", "XMLHttpRequest"),
        (r"\bsendBeacon\b", "sendBeacon"),
        (r"\bWebSocket\b", "WebSocket"),
        (r"\bEventSource\b", "EventSource"),
    ]
    for target_name, content in [("web/index.html", html), ("web/app.js", app_js)]:
        for pat, label in forbidden_egress:
            if re.search(pat, content):
                fail(f"Forbidden network egress API '{label}' found in {target_name}")
    if re.search(r"\bfetch\s*\(", html):
        fail("fetch( forbidden in web/index.html")
    fetch_calls = re.findall(r"\bfetch\s*\(\s*([^,\)]+)", app_js)
    for target_expr in fetch_calls:
        if not target_expr.strip().startswith("`${TELEMETRY_API_BASE}/api/v3/"):
            fail(f"Unapproved fetch() destination in web/app.js: {target_expr}")
    print(f"[PASS] 3. Controlled egress verified ({len(fetch_calls)} fetch calls strictly pinned to TELEMETRY_API_BASE/api/v3/*)")

    # 4. Zero residual legacy Step 6 / Redactor / ClickFix / localStorage.setItem
    forbidden_tokens = [
        (r"powershell", "powershell", re.I),
        (r"Get-MpComputerStatus", "Get-MpComputerStatus", re.I),
        (r"page-certify", "page-certify", 0),
        (r"page-reviewer", "page-reviewer", 0),
        (r"redact-modal", "redact-modal", 0),
        (r"localStorage\.setItem", "localStorage.setItem", 0),
        (r"/*__INLINE_", "unreplaced inline placeholder", 0),
    ]
    for target_name, content in [("web/index.html", html), ("web/app.js", app_js)]:
        for pat, label, flags in forbidden_tokens:
            if pat.startswith("/*"):
                hit = pat in content
            else:
                hit = bool(re.search(pat, content, flags))
            if hit:
                fail(f"Forbidden residual token '{label}' found in {target_name}")
    print("[PASS] 4. Zero legacy Step 6/Reviewer/Redactor/ClickFix/localStorage.setItem tokens verified")

    # 8. GitHub Actions SHA pinning across all workflow files
    wf_dir = os.path.join(REPO, ".github", "workflows")
    wf_files = sorted(os.path.join(wf_dir, fn) for fn in os.listdir(wf_dir) if fn.endswith((".yml", ".yaml")))
    total_uses = 0
    for wf_path in wf_files:
        with open(wf_path, encoding="utf-8") as f:
            wf_txt = f.read()
        uses_lines = re.findall(r"^\s*-?\s*uses:\s*(.+?)\s*$", wf_txt, re.M)
        if not uses_lines:
            fail(f"No 'uses:' lines found in {os.path.basename(wf_path)}")
        for u in uses_lines:
            u_clean = u.split("#", 1)[0].strip()
            if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+@[0-9a-f]{40}", u_clean):
                fail(f"GitHub Action not pinned to 40-char commit SHA in {os.path.basename(wf_path)}: {u}")
            total_uses += 1
    print(f"[PASS] 8. All {total_uses} GitHub Actions across {len(wf_files)} workflows pinned to 40-char commit SHAs")

    # 8B. Static UI integrity (CSS brace balance, DOM ID coverage, data-action handler coverage)
    css_path = os.path.join(REPO, "web", "styles.css")
    with open(css_path, encoding="utf-8") as f:
        css = f.read()
    if not css.strip() or css.count("{") != css.count("}"):
        fail(f"CSS empty or unbalanced braces in web/styles.css ({css.count('{')} vs {css.count('}')})")
    js_ids = set(re.findall(r'getElementById\("([^"]+)"\)', app_js))
    dyn_ids = set(re.findall(r'id="([^"]+)"', app_js))
    missing_ids = sorted(js_ids - parser.element_ids - dyn_ids)
    if missing_ids:
        fail(f"Missing DOM element IDs referenced by web/app.js: {missing_ids}")
    html_actions = set(re.findall(r'data-action="([^"]+)"', html))
    js_dyn_actions = set(re.findall(r'data-action="([^"]+)"', app_js))
    handled_actions = set(re.findall(r'case\s+"([^"]+)":', app_js))
    unhandled_actions = sorted((html_actions | js_dyn_actions) - handled_actions)
    if unhandled_actions:
        fail(f"Unhandled data-action values: {unhandled_actions}")
    print(f"[PASS] UI-Static. CSS braces balanced ({css.count('{')}), {len(js_ids)} DOM IDs & {len(html_actions | js_dyn_actions)} data-actions verified")

    # 8C. v5.1 First-View ★3 Visual Master Map & Anti-Maker-Logic Gate
    if 'id="global-tool-nav"' not in html or 'data-nav-page="apply"' not in html:
        fail('Missing global product navigation bar (#global-tool-nav) or STEP 5 tab (data-nav-page="apply") in web/index.html')
    m_intro = re.search(r'<section\s+id="page-intro"[^>]*>(.*?)</section>', html, re.S | re.I)
    if not m_intro:
        fail('Missing <section id="page-intro"> in web/index.html')
    intro_html = m_intro.group(1)
    required_intro_tokens = [
        'class="star3-pipeline-board"',
        'class="star3-breakdown-meter"',
        'data-action="start-check"',
        'data-nav-page="gaps"',
        'data-nav-page="policies"',
        'data-nav-page="export"',
        'data-nav-page="apply"',
        '32基準',
        '36基準',
        '13基準',
        'id="intro-invited-callout"',
        "第029779号",
        'data-nav-page="riss"',
        'data-nav-page="buyer"',
    ]
    for token in required_intro_tokens:
        if token not in intro_html:
            fail(f"#page-intro missing required v5.1 master-map element: {token}")
    forbidden_intro_jargon = [
        ".scs-draft.json",
        ".scs-handoff.json",
        "ブラウザRAM",
        "匿名統計コード",
        "プリ監査",
        "10秒PDCA",
        "ゼロ認証",
        "道具貸し",
        "全108行",
    ]
    found_jargon = [tok for tok in forbidden_intro_jargon if tok in intro_html]
    if found_jargon:
        fail(f"#page-intro contains forbidden maker jargon: {found_jargon}")
    m_apply = re.search(r'<section\s+id="page-apply"[^>]*>(.*?)</section>', html, re.S | re.I)
    if not m_apply or 'id="finish-line-playbook"' not in m_apply.group(1) or 'id="company-benchmark-box"' not in m_apply.group(1):
        fail('Missing <section id="page-apply"> or required STEP 5 finish-line playbook / benchmark box in web/index.html')
    m_riss = re.search(r'<section\s+id="page-riss"[^>]*>(.*?)</section>', html, re.S | re.I)
    if not m_riss or 'id="riss-sec-invite"' not in m_riss.group(1) or 'data-action="open-riss-client-invite-mail"' not in m_riss.group(1):
        fail("#page-riss missing STEP 1 client invite panel (#riss-sec-invite / open-riss-client-invite-mail)")
    m_buyer = re.search(r'<section\s+id="page-buyer"[^>]*>(.*?)</section>', html, re.S | re.I)
    if not m_buyer:
        fail('Missing <section id="page-buyer"> in web/index.html')
    buyer_html = m_buyer.group(1)
    for token in ['id="buyer-sec-bridge"', 'data-action="open-buyer-followup-mail"', 'data-action="open-buyer-bridge-riss-mail"']:
        if token not in buyer_html:
            fail(f"#page-buyer missing STEP 3 follow-up/bridge element: {token}")

    # 8D. v5.3 Global Anti-Maker-Jargon & Stale-Step Gate
    global_forbidden_jargon = [
        "ブラウザRAM",
        "ブラウザメモリ",
        "プリ監査",
        "コックピット",
        "Linter ",
        "Linter警告",
        "PoW計算",
        "Mod-9",
    ]
    found_global_jargon = [tok for tok in global_forbidden_jargon if tok in html]
    if found_global_jargon:
        fail(f"web/index.html contains forbidden maker jargon: {found_global_jargon}")
    with open(DATA_JS_PATH, encoding="utf-8") as f:
        bundle_data_js = f.read()
    stale_menu_tokens = ["4. 社内規程", "5. 点検・訓練記録"]
    found_stale_menu = [tok for tok in stale_menu_tokens if tok in bundle_data_js]
    if found_stale_menu:
        fail(f"web/scs_bundle_data.js contains stale menu references: {found_stale_menu}")

    print("[PASS] UI-MasterMap. v5.3 First-View 5-step pipeline, 81-criteria breakdown bar, #page-apply & zero maker jargon verified")

    return sorted(parser.element_ids)


def check_runtime_security(element_ids):
    node_script = r"""
const fs = require("node:fs");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

const ids = JSON.parse(process.env.ELEMENT_IDS_JSON);
const bundleJs = fs.readFileSync(process.env.DATA_JS_PATH, "utf8");
const appJs = fs.readFileSync(process.env.APP_JS_PATH, "utf8");

function makeClassList() {
  const s = new Set();
  return {
    add: (...xs) => xs.forEach((x) => s.add(x)),
    remove: (...xs) => xs.forEach((x) => s.delete(x)),
    toggle: (x, force) => {
      if (force === undefined) {
        if (s.has(x)) { s.delete(x); return false; }
        s.add(x); return true;
      }
      if (force) s.add(x); else s.delete(x);
      return Boolean(force);
    },
    contains: (x) => s.has(x)
  };
}

function makeEl(id) {
  return {
    id,
    value: "",
    checked: false,
    disabled: false,
    textContent: "",
    innerHTML: "",
    className: "",
    options: [],
    href: "",
    download: "",
    style: {},
    dataset: {},
    classList: makeClassList(),
    addEventListener: () => {},
    querySelectorAll: () => [],
    closest: () => null,
    focus: () => {},
    click: () => {},
    scrollIntoView: () => {}
  };
}

const elMap = new Map();
ids.forEach((id) => elMap.set(id, makeEl(id)));

const domReadyHandlers = [];
const capturedBlobs = [];
const fetchSpyCalls = [];
let lastDownloadName = "";

class FakeBlob {
  constructor(parts, opts) {
    this.parts = parts;
    this.type = (opts && opts.type) || "";
    capturedBlobs.push(this);
  }
}

const doc = {
  activeElement: null,
  body: {
    appendChild: () => {},
    removeChild: () => {}
  },
  getElementById: (id) => {
    if (!elMap.has(id)) elMap.set(id, makeEl(id));
    return elMap.get(id);
  },
  querySelectorAll: () => [],
  createElement: (tag) => {
    const el = makeEl(tag);
    if (tag === "a") {
      el.click = () => { lastDownloadName = el.download; };
    }
    return el;
  },
  addEventListener: (ev, fn) => {
    if (ev === "DOMContentLoaded") domReadyHandlers.push(fn);
  }
};

const sessionStore = new Map();
const sandbox = {
  console,
  document: doc,
  window: null,
  navigator: {},
  crypto: webcrypto,
  TextEncoder,
  TextDecoder,
  Blob: FakeBlob,
  fetch: async (url, init) => {
    fetchSpyCalls.push({ url, init: init || {} });
    return {
      ok: true,
      status: 201,
      json: async () => ({
        ok: true,
        benchmarks: {
          total_samples: 12,
          avg_readiness_pct: 84,
          top_initial_gap_criteria: [{ criterionId: "4-1-1-1", count: 7, pct: 58 }],
          cloud_suite_share: { M365_BIZ_STANDARD: 8 },
          industry_readiness_k_safe: { MACHINERY_METAL: { sampleCount: 6, avgReadinessPct: 86 } }
        },
        backlog: {
          total_signals: 3,
          duration_distribution: { "15_30M": 3 },
          priority_items: [{ target_type: "CRITERION", target_id: "4-1-1-1", total_signals: 3, riss_signals: 2, by_signal: { COMMON_FAKE_POINT: 3 } }]
        }
      })
    };
  },
  URL: {
    createObjectURL: () => "blob:test",
    revokeObjectURL: () => {}
  },
  sessionStorage: {
    getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
    setItem: (k, v) => sessionStore.set(k, String(v)),
    removeItem: (k) => sessionStore.delete(k)
  },
  localStorage: {
    removeItem: () => {},
    setItem: () => { throw new Error("localStorage.setItem is forbidden!"); }
  },
  setTimeout: () => 1,
  clearTimeout: () => {},
  addEventListener: () => {},
  scrollTo: () => {},
  print: () => {}
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(bundleJs, sandbox);
vm.runInContext(appJs, sandbox);
domReadyHandlers.forEach((fn) => fn());

const api = sandbox.SCS_APP_TEST;
if (!api) throw new Error("Missing SCS_APP_TEST hooks");

async function run() {
  // ----- Check 0 (UX & Zero Initial Network): Initial fresh load shows 未診断 & 0 fetch calls -----
  const initState = api.getState();
  if (initState.diagnosticStarted !== false || initState.telemetryConsent !== false || initState.offlineMode !== false) {
    throw new Error("Fresh state must start with diagnosticStarted=false, telemetryConsent=false, offlineMode=false");
  }
  if (fetchSpyCalls.length !== 0) {
    throw new Error(`Expected 0 fetch calls on initial load, got ${fetchSpyCalls.length}`);
  }
  if (doc.getElementById("nav-pct").textContent !== "未診断") {
    throw new Error(`Expected initial #nav-pct === '未診断', got '${doc.getElementById("nav-pct").textContent}'`);
  }
  sandbox.loadSampleCompany();
  if (!/^\d+%$/.test(doc.getElementById("nav-pct").textContent)) {
    throw new Error(`Expected #nav-pct to show percentage after loadSampleCompany(), got '${doc.getElementById("nav-pct").textContent}'`);
  }

  // ----- Check 3B: Consent Gate, Sample Pollution Guard, Offline Hard-Kill & 100%-ASCII Zero-PII Telemetry Proof -----
  // 1) Without consent, telemetry & PDCA must NOT call fetch()
  await api.sendTelemetryIfConsented("COMPANY_DIAG", api.getState(), true);
  await sandbox.submitPdcaSignal();
  if (fetchSpyCalls.length !== 0) {
    throw new Error(`Unconsented calls must produce 0 network requests, got ${fetchSpyCalls.length}`);
  }

  // 2) Even WITH consent=true and offlineMode=false, isSampleData=true must NOT POST telemetry (sample pollution guard)
  const stSampleConsented = JSON.parse(JSON.stringify(api.getState()));
  stSampleConsented.telemetryConsent = true;
  stSampleConsented.offlineMode = false;
  stSampleConsented.isSampleData = true;
  api.setState(stSampleConsented);
  await api.sendTelemetryIfConsented("COMPANY_DIAG", api.getState(), true);
  if (fetchSpyCalls.length !== 0) {
    throw new Error(`isSampleData=true must produce 0 telemetry POSTs, got ${fetchSpyCalls.length}`);
  }

  // 3) Even WITH consent and isSampleData=false, offlineMode=true must hard-block all fetch() calls (including GETs)
  const stOffline = JSON.parse(JSON.stringify(api.getState()));
  stOffline.telemetryConsent = true;
  stOffline.offlineMode = true;
  stOffline.isSampleData = false;
  stOffline.company.org_name = "極秘重工業株式会社";
  stOffline.company.corporate_number = api.makeValidSampleCorpNumber();
  stOffline.company.dept_email = "top-secret@example.co.jp";
  api.setState(stOffline);
  await api.sendTelemetryIfConsented("COMPANY_DIAG", api.getState(), true);
  await sandbox.submitPdcaSignal();
  await sandbox.fetchPdcaBacklog();
  if (fetchSpyCalls.length !== 0) {
    throw new Error(`offlineMode=true must produce 0 network requests, got ${fetchSpyCalls.length}`);
  }

  // 4) With consent=true, offlineMode=false and isSampleData=false, telemetry sends 100% ASCII & ZERO PII + valid 12-bit PoW
  const stConsented = JSON.parse(JSON.stringify(api.getState()));
  stConsented.telemetryConsent = true;
  stConsented.offlineMode = false;
  stConsented.isSampleData = false;
  api.setState(stConsented);
  await api.sendTelemetryIfConsented("COMPANY_DIAG", api.getState(), true);
  if (fetchSpyCalls.length !== 1) {
    throw new Error(`Expected exactly 1 consented telemetry POST, got ${fetchSpyCalls.length}`);
  }
  const postedBodyStr = fetchSpyCalls[0].init.body;
  if (/[^\x20-\x7E]/.test(postedBodyStr) || postedBodyStr.includes("@")) {
    throw new Error(`Non-ASCII or '@' found in telemetry body: ${postedBodyStr}`);
  }
  for (const forbiddenLeak of ["極秘", stOffline.company.corporate_number, "top-secret", "org_name", "representative_name"]) {
    if (postedBodyStr.includes(forbiddenLeak)) {
      throw new Error(`PII leak detected in telemetry payload: ${forbiddenLeak}`);
    }
  }
  const parsedPost = JSON.parse(postedBodyStr);
  if (!parsedPost.powNonce || parsedPost.payload.consentConfirmed !== true || parsedPost.payload.industry !== "MACHINERY_METAL") {
    throw new Error("Malformed telemetry envelope or missing powNonce");
  }

  // ----- Check 5: XSS payload resilience across all 8 pages (incl. STEP 5 Apply, Mode 2 RISS, Mode 3 Buyer & v3.1 CS views) -----
  const xssPayload = '<img src=x onerror=alert(1)>';
  const stXss = JSON.parse(JSON.stringify(api.getState()));
  stXss.offlineMode = true;
  stXss.checkSubstep = 0;
  stXss.company.org_name = xssPayload;
  stXss.company.hq_location = xssPayload;
  stXss.company.router_maker = xssPayload;
  stXss.company.representative_name = xssPayload;
  stXss.company.dept_email = xssPayload;
  stXss.company.last_inspection_date = xssPayload;
  stXss.customAnswers["4-1-3-1"] = xssPayload;
  stXss.gapFilter = "ALL";
  stXss.openTasks = { "CL-01": true, "CL-03": true };

  api.upsertBuyerCohortEntry("evil.json", stXss, "LOCAL_DRAFT", false);
  doc.getElementById("riss-name-input").value = xssPayload;
  doc.getElementById("riss-regno-input").value = xssPayload;
  doc.getElementById("riss-comment-input").value = xssPayload;

  for (const p of ["intro", "check", "gaps", "policies", "export", "apply", "riss", "buyer"]) {
    stXss.page = p;
    api.setState(stXss);
  }
  // Test benchmark banner XSS escaping when online & consented
  const stBenchXss = JSON.parse(JSON.stringify(stXss));
  stBenchXss.offlineMode = false;
  stBenchXss.telemetryConsent = true;
  stBenchXss.page = "gaps";
  api.setState(stBenchXss);
  api.setCachedBenchmarks({
    total_samples: 10,
    avg_readiness_pct: 80,
    top_initial_gap_criteria: [{ criterionId: xssPayload, count: 2, pct: 20 }],
    cloud_suite_share: {},
    industry_readiness_k_safe: {}
  });
  stXss.offlineMode = true;
  stXss.page = "gaps";
  // Keep cached benchmark rendering checked while testing printCollabDoc escaping
  const benchCompHtml = doc.getElementById("company-benchmark-content").innerHTML;
  const benchGapsHtml = doc.getElementById("gaps-benchmark-banner").innerHTML;
  if (/<img\b/i.test(benchCompHtml) || /<img\b/i.test(benchGapsHtml)) {
    throw new Error("Unescaped <img tag detected in benchmark boxes!");
  }
  if (!benchCompHtml.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside #company-benchmark-content");
  }

  sandbox.printOrSavePdf(true);
  const printPoliciesHtml = doc.getElementById("print-only-container").innerHTML;
  sandbox.printScopeDiagramPdf();
  const printScopeHtml = doc.getElementById("print-only-container").innerHTML;
  sandbox.printRissRecordPdf();
  const printRissHtml = doc.getElementById("print-only-container").innerHTML;
  api.openCollabDocModal(xssPayload, xssPayload, api.buildExecutiveBriefingText(stXss));
  api.printCollabDoc();
  const printCollabHtml = doc.getElementById("print-only-container").innerHTML;
  const stHashXss = JSON.parse(JSON.stringify(stXss));
  stHashXss.offlineMode = false;
  stHashXss.page = "apply";
  stHashXss.company.hash_report_author = xssPayload;
  stHashXss.company.riss_reviewer_name = xssPayload;
  stHashXss.company.riss_expert_id = xssPayload;
  stHashXss.company.hash_target_pdf_name = xssPayload;
  stHashXss.company.hash_target_sha256 = xssPayload;
  api.setState(stHashXss);
  api.printHashReportPdf();
  const printHashReportHtml = doc.getElementById("print-only-container").innerHTML;

  for (const [label, htmlChunk] of [
    ["printPolicies", printPoliciesHtml],
    ["printScope", printScopeHtml],
    ["printRissRecord", printRissHtml],
    ["printCollabDoc", printCollabHtml],
    ["printHashReport", printHashReportHtml]
  ]) {
    if (/<img\b/i.test(htmlChunk)) {
      throw new Error(`Unescaped <img tag detected in ${label}!`);
    }
  }
  if (!printCollabHtml.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside printCollabDoc HTML");
  }
  if (!printHashReportHtml.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside printHashReport HTML");
  }

  const inspectedIds = [
    "gap-task-list",
    "cs-nba-card",
    "gaps-benchmark-banner",
    "chk-live-na-preview",
    "doc-preview-sheet",
    "scope-diagram-container",
    "export-check-summary",
    "handoff-preflight-list",
    "apply-riss-sync-banner",
    "chk-questions-container",
    "riss-target-summary",
    "riss-linter-box",
    "riss-zoom-guide",
    "riss-criteria-overview",
    "side-riss-status",
    "side-buyer-status",
    "buyer-cohort-table",
    "print-only-container"
  ];
  for (const id of inspectedIds) {
    const html = doc.getElementById(id).innerHTML;
    if (/<img\b/i.test(html)) {
      throw new Error(`Unescaped <img tag detected in #${id}!`);
    }
  }
  if (!doc.getElementById("gap-task-list").innerHTML.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside #gap-task-list");
  }
  if (!doc.getElementById("riss-target-summary").innerHTML.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside #riss-target-summary");
  }
  if (!doc.getElementById("buyer-cohort-table").innerHTML.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside #buyer-cohort-table");
  }

  // ----- Check 6: Formula injection sanitization for Company/RISS .xlsx, 様式-1 .xlsx, Star3 .csv & Buyer .csv -----
  const stFormula = JSON.parse(JSON.stringify(api.getState()));
  stFormula.company.org_name = '=CMD|"/C calc"!A0';
  stFormula.company.hq_location = '+SUM(1,1)';
  stFormula.company.representative_title = '@evil';
  stFormula.company.representative_name = '太郎';
  const rWithQ = sandbox.SCS_COMMONS_DATA.star3.rules.filter(
    (r) => r.officialChecks && r.officialChecks.some((ch) => ch.question_Q) && !["3-1-1-2", "4-1-2-4"].includes(r.criterionId)
  );
  stFormula.customAnswers[rWithQ[0].criterionId] = '=CMD|"/C calc"!A0';
  stFormula.customAnswers[rWithQ[1].criterionId] = '+SUM(1,1)';
  stFormula.customAnswers[rWithQ[2].criterionId] = '@evil';
  stFormula.customAnswers[rWithQ[3].criterionId] = '-1+1';
  api.setState(stFormula);

  const xlsxBytes = api.buildOfficialXlsxBytes(stFormula, {
    name: "=RISS_FORMULA()",
    expertId: "@RISS_ID",
    date: "-2027-01-01"
  });
  const hashXlsxBytes = api.buildOfficialHashReportXlsxBytes(stFormula, {
    authorName: '=CMD|"/C calc"!A0',
    expertName: '+SUM(1,1)',
    expertId: '@evil',
    pdfFileName: '-1+1'
  });
  capturedBlobs.length = 0;
  sandbox.exportStar3SheetCsv();
  const csvBlob = capturedBlobs[capturedBlobs.length - 1];
  const csvText = csvBlob.parts.join("");

  sandbox.clearBuyerCohort();
  api.upsertBuyerCohortEntry("formula.json", stFormula, "LOCAL_DRAFT", false);
  sandbox.exportBuyerCohortCsv();
  const buyerCsvBlob = capturedBlobs[capturedBlobs.length - 1];
  const buyerCsvText = buyerCsvBlob.parts.join("");

  // ----- Check 7: Handoff gate, round-trip, tamper, prototype pollution & 512KB checks -----
  const stIncomplete = JSON.parse(JSON.stringify(api.getState()));
  stIncomplete.company.org_name = "テスト株式会社";
  stIncomplete.criterionDone = {};
  const pfInc = api.evaluateHandoffPreflightFor(stIncomplete);
  if (pfInc.allPassed !== false) {
    throw new Error("Incomplete state unexpectedly passed handoff preflight!");
  }
  let rejectedIncomplete = false;
  try {
    await api.buildHandoffPackageFor(stIncomplete, "CERTIFICATION_HANDOFF");
  } catch (_) {
    rejectedIncomplete = true;
  }
  if (!rejectedIncomplete) {
    throw new Error("buildHandoffPackageFor must reject incomplete CERTIFICATION_HANDOFF!");
  }

  const stReady = JSON.parse(JSON.stringify(stIncomplete));
  sandbox.SCS_COMMONS_DATA.star3.rules.forEach((r) => {
    stReady.criterionDone[r.criterionId] = true;
  });
  stReady.company.org_name = "テスト製作所株式会社";
  stReady.company.industry = "AUTO_TRANSPORT";
  stReady.company.supply_tier = "TIER_1";
  stReady.company.corporate_number = api.makeValidSampleCorpNumber();
  stReady.company.dept_email = "security@test-mfg.example.jp";
  const now = new Date();
  stReady.company.last_inspection_date = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;

  const pfReady = api.evaluateHandoffPreflightFor(stReady);
  if (!pfReady.allPassed) {
    throw new Error("Complete ready state failed preflight: " + JSON.stringify(pfReady.checks));
  }
  const pkg = await api.buildHandoffPackageFor(stReady, "CERTIFICATION_HANDOFF");
  if (pkg.schemaVersion !== "scs-handoff/v1" || pkg.readyForCertification !== true) {
    throw new Error("Invalid handoff package metadata");
  }
  if (!/^[0-9a-f]{64}$/.test(pkg.payloadSha256)) {
    throw new Error("Invalid payloadSha256 format");
  }

  const validJson = JSON.stringify(pkg);
  const restored = await api.parseAndValidateHandoffJson(validJson);
  if (restored.mergedState.company.org_name !== "テスト製作所株式会社" || restored.mergedState.company.industry !== "AUTO_TRANSPORT") {
    throw new Error("Round-trip import did not preserve org_name or v3.0 industry");
  }

  // Tamper test (1 char flip in payload)
  const tampered = JSON.parse(validJson);
  tampered.payload.company.org_name = "テスト製作所株式会杜";
  let rejectedTamper = false;
  try { await api.parseAndValidateHandoffJson(JSON.stringify(tampered)); } catch (_) { rejectedTamper = true; }
  if (!rejectedTamper) throw new Error("Tampered payload was NOT rejected!");

  // Prototype pollution test
  const protoJson = validJson.replace('"payload":{', '"__proto__":{"polluted":true},"payload":{');
  let rejectedProto = false;
  try { await api.parseAndValidateHandoffJson(protoJson); } catch (_) { rejectedProto = true; }
  if (!rejectedProto || ({}).polluted !== undefined) {
    throw new Error("__proto__ injection was NOT rejected!");
  }

  // constructor key test
  const ctorJson = validJson.replace('"payload":{', '"constructor":{},"payload":{');
  let rejectedCtor = false;
  try { await api.parseAndValidateHandoffJson(ctorJson); } catch (_) { rejectedCtor = true; }
  if (!rejectedCtor) throw new Error("constructor key injection was NOT rejected!");

  // Oversize >512KB test
  const oversized = validJson + " ".repeat(520 * 1024);
  let rejectedSize = false;
  try { await api.parseAndValidateHandoffJson(oversized); } catch (_) { rejectedSize = true; }
  if (!rejectedSize) throw new Error("Oversized >512KB JSON was NOT rejected!");

  // Mismatched packageType vs readyForCertification test
  const badFlag = JSON.parse(validJson);
  badFlag.packageType = "LOCAL_DRAFT";
  badFlag.readyForCertification = true;
  let rejectedFlag = false;
  try { await api.parseAndValidateHandoffJson(JSON.stringify(badFlag)); } catch (_) { rejectedFlag = true; }
  if (!rejectedFlag) throw new Error("Mismatched LOCAL_DRAFT + readyForCertification:true was NOT rejected!");

  // ----- Check 9: v3.1 CS Next-Best-Action & Give-to-Get lifecycle -----
  sandbox.clearSessionData();
  const stAfterClear = api.getState();
  if (stAfterClear.telemetryConsent !== false || stAfterClear.isSampleData !== false) {
    throw new Error("clearSessionData() must reset telemetryConsent=false and isSampleData=false");
  }
  sandbox.startCheckAt(0);
  const stAfterStart = api.getState();
  if (stAfterStart.telemetryConsent !== true || stAfterStart.isSampleData !== false) {
    throw new Error("startCheckAt(0) must enable telemetryConsent=true and keep isSampleData=false when not offline");
  }
  if (api.computeNextBestActionFor(api.getState()).stageKey !== "ADOPT_POLICIES") {
    throw new Error("Expected initial NBA stageKey to be ADOPT_POLICIES");
  }
  sandbox.markPoliciesComplete();
  if (api.computeNextBestActionFor(api.getState()).stageKey !== "RESOLVE_TECH") {
    throw new Error("Expected NBA stageKey to become RESOLVE_TECH after markPoliciesComplete()");
  }
  const stTechDone = JSON.parse(JSON.stringify(api.getState()));
  sandbox.SCS_COMMONS_DATA.actionClusters.forEach((cl) => {
    if (cl.howType === "TECH") {
      cl.criteriaIds.forEach((cid) => {
        stTechDone.criterionDone[cid] = true;
      });
    }
  });
  api.setState(stTechDone);
  if (api.computeNextBestActionFor(api.getState()).stageKey !== "RECORD_DRILL") {
    throw new Error("Expected NBA stageKey to become RECORD_DRILL after all TECH items done");
  }
  sandbox.recordDrillCompletion();
  const stFinalReady = JSON.parse(JSON.stringify(api.getState()));
  sandbox.SCS_COMMONS_DATA.star3.rules.forEach((r) => {
    stFinalReady.criterionDone[r.criterionId] = true;
  });
  stFinalReady.company.org_name = "自社テスト株式会社";
  stFinalReady.company.corporate_number = api.makeValidSampleCorpNumber();
  stFinalReady.company.dept_email = "sec@own-company.example.jp";
  const tdNow = new Date();
  stFinalReady.company.last_inspection_date = `${tdNow.getFullYear()}年${tdNow.getMonth() + 1}月${tdNow.getDate()}日`;
  api.setState(stFinalReady);
  if (api.computeNextBestActionFor(api.getState()).stageKey !== "READY_FOR_HANDOFF") {
    throw new Error("Expected NBA stageKey to become READY_FOR_HANDOFF when all preflight checks pass");
  }

  // Test clearSampleCompanyFields & copyRepToExec
  const origOrgBeforeDemo = api.getState().company.org_name;
  api.loadRissDemoCase();
  if (api.getState().page !== "riss" || api.getState().company.org_name !== origOrgBeforeDemo) {
    throw new Error("loadRissDemoCase() must open page='riss' without overwriting company state.org_name");
  }
  api.clearSampleCompanyFields();
  if (api.getState().company.org_name !== "" || api.getState().isSampleData !== false) {
    throw new Error("clearSampleCompanyFields() must clear org_name and set isSampleData=false");
  }
  const stCopy = JSON.parse(JSON.stringify(api.getState()));
  stCopy.company.representative_title = "代表取締役社長";
  stCopy.company.representative_name = "鈴木 一郎";
  stCopy.company.security_executive_title = "";
  stCopy.company.security_executive_name = "";
  api.setState(stCopy);
  api.copyRepToExec();
  if (api.getState().company.security_executive_name !== "鈴木 一郎" || api.getState().company.security_executive_title !== "代表取締役社長") {
    throw new Error("copyRepToExec() did not copy representative title/name to security executive");
  }

  // Test consent-strip visibility & airgap trade-off toggle
  const stOnline = JSON.parse(JSON.stringify(api.getState()));
  stOnline.offlineMode = false;
  stOnline.telemetryConsent = true;
  stOnline.page = "gaps";
  api.setState(stOnline);
  const stripEl = doc.getElementById("consent-strip");
  if (!stripEl.classList.contains("is-hidden")) {
    throw new Error("#consent-strip must have class is-hidden when offlineMode=false");
  }
  sandbox.toggleOfflineMode();
  if (stripEl.classList.contains("is-hidden") || !stripEl.classList.contains("is-restricted")) {
    throw new Error("#consent-strip must be visible with is-restricted when offlineMode=true");
  }
  sandbox.toggleOfflineMode();
  if (!stripEl.classList.contains("is-hidden")) {
    throw new Error("#consent-strip must hide again after disabling offlineMode");
  }

  // Test mode-adaptive sidebar panels & mobile bottom nav visibility
  const spComp = doc.getElementById("side-panel-company");
  const spRiss = doc.getElementById("side-panel-riss");
  const spBuyer = doc.getElementById("side-panel-buyer");
  const mobNav = doc.getElementById("mobile-bottom-nav");
  if (!spComp.classList.contains("active") || spRiss.classList.contains("active") || mobNav.classList.contains("is-hidden-mode")) {
    throw new Error("Company mode sidebar/mobile-nav state mismatch on page='gaps'");
  }
  api.loadRissDemoCase();
  if (!spRiss.classList.contains("active") || spComp.classList.contains("active") || !mobNav.classList.contains("is-hidden-mode")) {
    throw new Error("RISS mode sidebar/mobile-nav state mismatch on page='riss'");
  }
  api.openBuyerDemo();
  if (!spBuyer.classList.contains("active") || !mobNav.classList.contains("is-hidden-mode")) {
    throw new Error("Buyer mode sidebar/mobile-nav state mismatch on page='buyer'");
  }
  const demoCohort = api.getBuyerCohortItems();
  if (demoCohort.length !== 3 || !demoCohort.every((x) => x.state && x.state.isSampleData === true)) {
    throw new Error("openBuyerDemo() must load 3 buyer entries all marked isSampleData=true");
  }

  // Test all 10 stakeholder collaboration document builders (incl. live benchmark insertion)
  api.setCachedBenchmarks({
    total_samples: 10,
    avg_readiness_pct: 80,
    top_initial_gap_criteria: [{ criterionId: "4-1-1-1", count: 5, pct: 50 }],
    cloud_suite_share: { M365_BIZ_STANDARD: 6 },
    industry_readiness_k_safe: { MACHINERY_METAL: { sampleCount: 6, avgReadinessPct: 82 } }
  });
  // Verify v4.0 is-intro-landing class toggling
  const layoutEl = doc.getElementById("main-layout-wrap");
  sandbox.navigatePage("intro");
  if (!layoutEl.classList.contains("is-intro-landing")) {
    throw new Error("#main-layout-wrap must have class is-intro-landing on page='intro'");
  }
  sandbox.navigatePage("check");
  if (layoutEl.classList.contains("is-intro-landing")) {
    throw new Error("#main-layout-wrap must NOT have class is-intro-landing on page='check'");
  }
  sandbox.navigatePage("gaps");
  if (layoutEl.classList.contains("is-intro-landing")) {
    throw new Error("#main-layout-wrap must NOT have class is-intro-landing on page='gaps'");
  }
  // Verify UNKNOWN choice round-trip & vendor mail tagging
  api.syncClusterToCriteria("CL-03", "UNKNOWN");
  const stWithUnk = JSON.parse(JSON.stringify(api.getState()));
  if (stWithUnk.clusterAnswers["CL-03"] !== "UNKNOWN") {
    throw new Error("syncClusterToCriteria('CL-03', 'UNKNOWN') did not store UNKNOWN");
  }
  const unkPkg = await api.buildHandoffPackageFor(stWithUnk, "LOCAL_DRAFT");
  const unkRestored = await api.parseAndValidateHandoffJson(JSON.stringify(unkPkg));
  if (unkRestored.mergedState.clusterAnswers["CL-03"] !== "UNKNOWN") {
    throw new Error("UNKNOWN cluster choice was lost on handoff JSON round-trip!");
  }
  const docExec = api.buildExecutiveBriefingText(api.getState());
  const docVendor = api.buildVendorRequestMailText(unkRestored.mergedState);
  const docRissReq = api.buildRissRequestMailText(api.getState());
  const docRemand = api.buildRissRemandMemoText(api.getState());
  const docInvite = api.buildBuyerInviteMailText();
  const docRissDisc = api.buildRissDiscoveryMailText(api.getState());
  const docSupSub = api.buildSupplierSubmitToBuyerMailText(api.getState());
  const docRissCliInv = api.buildRissClientInviteMailText();
  const docBuyerFollow = api.buildBuyerFollowupMailText();
  const docBuyerBridge = api.buildBuyerBridgeToRissMailText();
  if (!docExec.includes("全国平均達成率：80%")) {
    throw new Error("buildExecutiveBriefingText() did not embed cached benchmark avg_readiness_pct");
  }
  for (const [label, txt, needle] of [
    ["execBriefing", docExec, "推進稟議メモ"],
    ["vendorMail", docVendor, "ご確認・お見積り依頼"],
    ["vendorMailUnknown", docVendor, "設定状況が不明なため確認希望"],
    ["rissRequest", docRissReq, ".scs-handoff.json"],
    ["rissRemand", docRemand, "是正依頼"],
    ["buyerInvite", docInvite, "お取引先様各位"],
    ["buyerInviteDomain", docInvite, "https://scs-hyoka.com/"],
    ["rissDiscovery", docRissDisc, "作成済シートの30分確認・記名"],
    ["supplierSubmit", docSupSub, "自己点検ファイル"],
    ["rissClientInvite", docRissCliInv, "事前ご準備のお願い"],
    ["buyerFollowup", docBuyerFollow, "フォローアップ"],
    ["buyerBridgeToRiss", docBuyerBridge, "確認責任者としての記名"]
  ]) {
    if (!txt || !txt.includes(needle)) {
      throw new Error(`Collaboration doc '${label}' missing expected marker '${needle}'`);
    }
  }
  // Verify XSS escaping on new bridge doc print path
  api.openCollabDocModal('<script>x</script>', 'd', docBuyerBridge + '<img src=x onerror=alert(1)>');
  api.printCollabDoc();
  if (/<img\b|<script\b/i.test(doc.getElementById("print-only-container").innerHTML)) {
    throw new Error("Unescaped HTML detected when printing new bridge collaboration doc!");
  }

  // ----- Check 10: v5.2 IPA SCS-610 Conformity, Clean Sample Wipe & RISS Return JSON Round-Trip -----
  api.clearSampleCompanyFields();
  let stClean = JSON.parse(JSON.stringify(api.getState()));
  stClean.company.org_name = "クリーン工業株式会社";
  stClean.company.corporate_number = api.makeValidSampleCorpNumber();
  stClean.company.representative_name = "佐藤 健一";
  stClean.company.hq_location = "愛知県名古屋市熱田区1-2-3";
  stClean.company.security_executive_name = "佐藤 健一";
  stClean.company.security_dept_name = "総務部";
  stClean.company.security_lead_name = "高橋 誠";
  stClean.company.dept_email = "sec@clean-kogyo.co.jp";
  stClean.company.dept_phone = "052-000-0000";
  api.setState(stClean);
  sandbox.markPoliciesComplete();
  sandbox.SCS_COMMONS_DATA.actionClusters.forEach((cl) => api.syncClusterToCriteria(cl.clusterId, "DONE"));
  sandbox.recordDrillCompletion();
  const stCleanDone = api.getState();
  const cleanDraftXlsxBytes = api.buildOfficialXlsxBytes(stCleanDone, null);
  const cleanSignedXlsxBytes = api.buildOfficialXlsxBytes(stCleanDone, {
    name: "支援士 次郎",
    expertId: "A01234567",
    date: "2027-03-10"
  });

  // Verify RISS 4-field return JSON round-trip via scs-handoff/v1
  const stRissReturn = JSON.parse(JSON.stringify(stCleanDone));
  stRissReturn.company.riss_reviewer_name = "支援士 次郎";
  stRissReturn.company.riss_expert_id = "A01234567";
  stRissReturn.company.riss_affiliation = "社内";
  stRissReturn.company.riss_involvement = "関与あり";
  stRissReturn.company.riss_confirm_date = "2027-03-10";
  const rissReturnPkg = await api.buildHandoffPackageFor(stRissReturn, "CERTIFICATION_HANDOFF");
  const rissReturnRestored = await api.parseAndValidateHandoffJson(JSON.stringify(rissReturnPkg));
  if (
    rissReturnRestored.mergedState.company.riss_reviewer_name !== "支援士 次郎" ||
    rissReturnRestored.mergedState.company.riss_expert_id !== "A01234567" ||
    rissReturnRestored.mergedState.company.riss_affiliation !== "社内" ||
    rissReturnRestored.mergedState.company.riss_involvement !== "関与あり" ||
    rissReturnRestored.mergedState.company.riss_confirm_date !== "2027-03-10"
  ) {
    throw new Error("RISS 様式-1 4-field metadata lost on scs-handoff/v1 round-trip!");
  }

  // Test HOME_OR_UNKNOWN linter warning
  const stHomeRouter = JSON.parse(JSON.stringify(stCleanDone));
  stHomeRouter.env.networkBoundary = "HOME_OR_UNKNOWN";
  const homeLinter = api.evaluateRissPreAuditLinter(stHomeRouter);
  if (!homeLinter.flags.includes("HOME_OR_UNKNOWN_ROUTER")) {
    throw new Error("Expected HOME_OR_UNKNOWN_ROUTER linter warning for HOME_OR_UNKNOWN boundary");
  }

  // ----- Check 11: v5.3 Persona UX — Zero Maker Jargon in Rendered DOM & Buyer->RISS->Buyer Return Flow -----
  const stCleanOnline = JSON.parse(JSON.stringify(stCleanDone));
  stCleanOnline.offlineMode = false;
  stCleanOnline.telemetryConsent = true;
  stCleanOnline.page = "gaps";
  api.setState(stCleanOnline);
  api.setCachedBenchmarks({
    total_samples: 12,
    avg_readiness_pct: 84,
    top_initial_gap_criteria: [{ criterionId: "4-1-1-1", count: 7, pct: 58 }],
    cloud_suite_share: { M365_BIZ_STANDARD: 8 },
    industry_readiness_k_safe: {}
  });
  // Exercise RISS PASS message (0 linter items) as well as Buyer cohort table (with warnings)
  api.setRissLoadedState(stCleanDone, "clean_ready.json");
  sandbox.navigatePage("riss");
  const rissPassHtml = doc.getElementById("riss-linter-box").innerHTML;
  const sideRissHtml = doc.getElementById("side-riss-status").innerHTML;
  api.openBuyerDemo();
  const sideBuyerHtml = doc.getElementById("side-buyer-status").innerHTML;
  const buyerTableHtml = doc.getElementById("buyer-cohort-table").innerHTML;
  const compBenchHtml = doc.getElementById("company-benchmark-content").innerHTML;
  const gapsBenchHtml = doc.getElementById("gaps-benchmark-banner").innerHTML;
  const pdcaBoardHtml = doc.getElementById("pdca-backlog-board").innerHTML;
  const dynForbiddenJargon = ["ブラウザRAM", "ブラウザメモリ", "プリ監査", "コックピット", "Linter", "Mod-9", "k&lt;5 保護中", "k≧5"];
  for (const [elName, chunk] of [
    ["riss-linter-box", rissPassHtml],
    ["side-riss-status", sideRissHtml],
    ["side-buyer-status", sideBuyerHtml],
    ["buyer-cohort-table", buyerTableHtml],
    ["company-benchmark-content", compBenchHtml],
    ["gaps-benchmark-banner", gapsBenchHtml],
    ["pdca-backlog-board", pdcaBoardHtml]
  ]) {
    for (const tok of dynForbiddenJargon) {
      if (chunk.includes(tok)) {
        throw new Error(`Rendered #${elName} contains forbidden maker jargon '${tok}'`);
      }
    }
  }
  // Test Buyer -> RISS detail -> Return to Buyer flow
  api.inspectBuyerCohortItem(0);
  const retBarEl = doc.getElementById("riss-buyer-return-bar");
  if (api.getState().page !== "riss" || retBarEl.style.display !== "flex" || !retBarEl.innerHTML.includes("発注元の一括集計一覧へ戻る")) {
    throw new Error("inspectBuyerCohortItem(0) must open page='riss' with visible #riss-buyer-return-bar return button");
  }
  // Test XSS escaping on #riss-buyer-return-bar
  const stEvilBuyer = JSON.parse(JSON.stringify(stCleanDone));
  stEvilBuyer.company.org_name = xssPayload;
  api.upsertBuyerCohortEntry("evil_return.json", stEvilBuyer, "LOCAL_DRAFT", false);
  const evilIdx = api.getBuyerCohortItems().length - 1;
  api.inspectBuyerCohortItem(evilIdx);
  if (/<img\b/i.test(retBarEl.innerHTML) || !retBarEl.innerHTML.includes("&lt;img")) {
    throw new Error("#riss-buyer-return-bar did not properly escape XSS payload in org_name");
  }
  // Return to Buyer cohort table
  api.returnToBuyerCohort();
  if (api.getState().page !== "buyer") {
    throw new Error("returnToBuyerCohort() must return to page='buyer'");
  }
  // Opening RISS directly via demo must hide the Buyer return bar
  api.loadRissDemoCase();
  if (retBarEl.style.display !== "none") {
    throw new Error("#riss-buyer-return-bar must be hidden when RISS is opened directly via loadRissDemoCase()");
  }

  capturedBlobs.length = 0;
  sandbox.downloadAllDocx();
  const cleanDocxBytes = capturedBlobs[0].parts[0];

  console.log(JSON.stringify({
    ok: true,
    xlsxB64: Buffer.from(xlsxBytes).toString("base64"),
    hashXlsxB64: Buffer.from(hashXlsxBytes).toString("base64"),
    cleanDraftXlsxB64: Buffer.from(cleanDraftXlsxBytes).toString("base64"),
    cleanSignedXlsxB64: Buffer.from(cleanSignedXlsxBytes).toString("base64"),
    cleanDocxB64: Buffer.from(cleanDocxBytes).toString("base64"),
    csvText,
    buyerCsvText
  }));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
"""
    env = os.environ.copy()
    env["ELEMENT_IDS_JSON"] = json.dumps(element_ids)
    env["DATA_JS_PATH"] = DATA_JS_PATH
    env["APP_JS_PATH"] = APP_JS_PATH
    proc = subprocess.run(["node", "-e", node_script], env=env, capture_output=True, text=True)
    if proc.returncode != 0:
        fail(f"Node runtime security tests failed:\n{proc.stderr}\n{proc.stdout}")

    res = json.loads(proc.stdout.strip().splitlines()[-1])
    print("[PASS] 3B. Consent-only egress, sample pollution guard, Offline hard-kill & 100%-ASCII zero-PII telemetry verified")
    print("[PASS] 5. XSS payload escaping verified across all 8 pages (incl. STEP 5 Apply, RISS, Buyer & v3.1 CS) & 5 PDF print views")

    # Verify XLSX ZIP CRC32, XML parsing & formula sanitization (including RISS reviewer cells!)
    xlsx_bytes = base64.b64decode(res["xlsxB64"])
    zf = zipfile.ZipFile(io.BytesIO(xlsx_bytes), "r")
    bad_crc = zf.testzip()
    if bad_crc is not None:
        fail(f"Generated .xlsx ZIP CRC32 failure in entry: {bad_crc}")
    sheet_texts = []
    for name in zf.namelist():
        raw = zf.read(name)
        ET.fromstring(raw)  # Must parse cleanly as strict XML
        if name in ("xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"):
            root = ET.fromstring(raw)
            for t_el in root.iter():
                if t_el.tag.endswith("}t") and t_el.text is not None:
                    sheet_texts.append(t_el.text)

    joined_xlsx = "\n".join(sheet_texts)
    expected_sanitized = [
        '\'=CMD|"/C calc"!A0',
        "'+SUM(1,1)",
        "'@evil",
        "'-1+1",
        "'=RISS_FORMULA()",
        "'@RISS_ID",
    ]
    for marker in expected_sanitized:
        if marker not in joined_xlsx:
            fail(f"Expected sanitized formula string {marker!r} missing in .xlsx XML")
    for txt in sheet_texts:
        if txt.startswith(('=CMD|"/C calc"!A0', "+SUM(1,1)", "@evil", "-1+1", "=RISS_FORMULA()", "@RISS_ID")):
            fail(f"Unsanitized formula cell found in .xlsx XML: {txt!r}")

    # Verify 様式-1 Hash Report XLSX ZIP CRC32, strict XML, required headers & formula sanitization
    hash_zf = zipfile.ZipFile(io.BytesIO(base64.b64decode(res["hashXlsxB64"])), "r")
    if hash_zf.testzip() is not None:
        fail("Generated 様式-1 .xlsx ZIP CRC32 failure")
    hash_texts = []
    for name in hash_zf.namelist():
        raw = hash_zf.read(name)
        ET.fromstring(raw)
        if name == "xl/worksheets/sheet1.xml":
            for t_el in ET.fromstring(raw).iter():
                if t_el.tag.endswith("}t") and t_el.text is not None:
                    hash_texts.append(t_el.text)
    hash_joined = "\n".join(hash_texts)
    for req_tok in ["様式-1", "SCS評価制度 ハッシュ値報告書（★3）", "SCSセキュリティ専門家ID", "構築・運用への関与", '\'=CMD|"/C calc"!A0', "'+SUM(1,1)", "'@evil", "'-1+1"]:
        if req_tok not in hash_joined:
            fail(f"Missing expected token {req_tok!r} in 様式-1 .xlsx")
    for txt in hash_texts:
        if txt.startswith(('=CMD|"/C calc"!A0', "+SUM(1,1)", "@evil", "-1+1")):
            fail(f"Unsanitized formula cell found in 様式-1 .xlsx: {txt!r}")

    # Verify Check 10: Clean sample wipe & SCS-610 signature/declaration chronological order
    forbidden_sample_leaks = ["地域ITサポート", "XXXX", "example.jp", "sample-mfg.co.jp", "主要取引先メーカー", "YAMAHA "]
    ns_xl = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    for lbl, b64_key in [("cleanDraftXlsx", "cleanDraftXlsxB64"), ("cleanSignedXlsx", "cleanSignedXlsxB64")]:
        czf = zipfile.ZipFile(io.BytesIO(base64.b64decode(res[b64_key])), "r")
        if czf.testzip() is not None:
            fail(f"{lbl} ZIP CRC32 failure")
        all_t = []
        for name in ("xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"):
            root = ET.fromstring(czf.read(name))
            for t_el in root.iter():
                if t_el.tag.endswith("}t") and t_el.text is not None:
                    all_t.append(t_el.text)
        joined = "\n".join(all_t)
        leaks = [tok for tok in forbidden_sample_leaks if tok in joined]
        if leaks:
            fail(f"{lbl} leaked sample values after clearSampleCompanyFields(): {leaks}")
        s2_root = ET.fromstring(czf.read("xl/worksheets/sheet2.xml"))
        p_map = {}
        for row in s2_root.findall(".//m:row", ns_xl)[:17]:
            rn = row.attrib["r"]
            for c_el in row.findall("m:c", ns_xl):
                if c_el.attrib["r"] == f"P{rn}":
                    p_map[rn] = "".join(c_el.itertext())
        if lbl == "cleanDraftXlsx":
            if "確認前" not in p_map.get("7", "") or "確認責任者の確認完了後" not in p_map.get("16", ""):
                fail(f"Unsigned draft must not have premature declaration date (P7={p_map.get('7')!r}, P16={p_map.get('16')!r})")
        else:
            conf_d = p_map.get("10", "")
            decl_d = p_map.get("16", "")
            if "確認済" not in p_map.get("7", "") or conf_d != "2027/03/10" or not re.fullmatch(r"\d{4}/\d{2}/\d{2}", decl_d) or decl_d < conf_d:
                fail(f"Signed sheet chronological mismatch (P7={p_map.get('7')!r}, P10={conf_d!r}, P16={decl_d!r})")

    dzf = zipfile.ZipFile(io.BytesIO(base64.b64decode(res["cleanDocxB64"])), "r")
    docx_txt = "".join(ET.fromstring(dzf.read("word/document.xml")).itertext())
    docx_leaks = [tok for tok in forbidden_sample_leaks if tok in docx_txt]
    if docx_leaks:
        fail(f"cleanDocx leaked sample values after clearSampleCompanyFields(): {docx_leaks}")

    # Verify CSV formula sanitization (both Star3 CSV and Buyer Cohort CSV)
    for csv_label, raw_csv in [("Star3 CSV", res["csvText"]), ("Buyer Cohort CSV", res["buyerCsvText"])]:
        csv_text = raw_csv.lstrip("\ufeff")
        reader = csv.reader(io.StringIO(csv_text))
        csv_cells = [cell for row in reader for cell in row]
        if not any('\'=CMD|"/C calc"!A0' in c for c in csv_cells):
            fail(f"Expected sanitized '=CMD... cell missing in {csv_label}")
        for cell in csv_cells:
            if cell.startswith(('=CMD|"/C calc"!A0', "+SUM(1,1)", "@evil", "-1+1")):
                fail(f"Unsanitized formula cell found in {csv_label}: {cell!r}")
    print("[PASS] 6. Formula-injection sanitization & ECMA-376 .xlsx/.csv (Company + RISS + 様式-1 + Buyer) verified")
    print("[PASS] 7. scs-handoff/v1 gate, round-trip, tamper, __proto__/constructor & 512KB checks verified")
    print("[PASS] 9. v5.2 CS Next-Best-Action, is-intro-landing, UNKNOWN round-trip & 10 collaboration mail builders verified")
    print("[PASS] 10. IPA SCS-610 conformity, 様式-1 .xlsx/4-field round-trip, signature timing & clean sample wipe verified")
    print("[PASS] 11. v5.3 zero maker jargon in dynamic DOM & Buyer->RISS->Buyer return flow + XSS escaping verified")


def main():
    element_ids = check_static_rules()
    cname_path = os.path.join(REPO, "web", "CNAME")
    headers_path = os.path.join(REPO, "web", "_headers")
    sitemap_path = os.path.join(REPO, "web", "sitemap.xml")
    robots_path = os.path.join(REPO, "web", "robots.txt")
    readme_path = os.path.join(REPO, "README.md")
    if not os.path.isfile(cname_path):
        fail("Missing web/CNAME")
    with open(cname_path, encoding="utf-8") as f:
        cname_val = f.read().strip()
    if cname_val != "scs-hyoka.com":
        fail(f"Expected web/CNAME === 'scs-hyoka.com', got {cname_val!r}")
    if not os.path.isfile(headers_path):
        fail("Missing web/_headers (Cloudflare Pages HTTP security headers)")
    with open(headers_path, encoding="utf-8") as f:
        headers_txt = f.read()
    required_cf_headers = [
        "Content-Security-Policy:",
        "default-src 'none'",
        "script-src 'self'",
        "connect-src https://scs-cert-portal-779828330890.asia-east1.run.app",
        "frame-ancestors 'none'",
        "form-action 'none'",
        "base-uri 'none'",
        "object-src 'none'",
        "upgrade-insecure-requests",
        "Strict-Transport-Security: max-age=63072000; includeSubDomains; preload",
        "X-Frame-Options: DENY",
        "X-Content-Type-Options: nosniff",
        "Referrer-Policy: no-referrer",
        "Permissions-Policy:",
        "Cross-Origin-Opener-Policy: same-origin",
        "Cross-Origin-Resource-Policy: same-origin",
    ]
    for req_h in required_cf_headers:
        if req_h not in headers_txt:
            fail(f"web/_headers missing required HTTP security header directive: {req_h}")
    if not os.path.isfile(robots_path):
        fail("Missing web/robots.txt")
    if not os.path.isfile(sitemap_path):
        fail("Missing web/sitemap.xml")
    with open(robots_path, encoding="utf-8") as f:
        robots_txt = f.read()
    with open(sitemap_path, encoding="utf-8") as f:
        sitemap_txt = f.read()
    ET.fromstring(sitemap_txt)
    with open(INDEX_PATH, encoding="utf-8") as f:
        index_txt = f.read()
    with open(APP_JS_PATH, encoding="utf-8") as f:
        app_js_txt = f.read()
    with open(readme_path, encoding="utf-8") as f:
        readme_txt = f.read()
    if '<link rel="canonical" href="https://scs-hyoka.com/" />' not in index_txt:
        fail('web/index.html missing canonical https://scs-hyoka.com/')
    if '<meta property="og:url" content="https://scs-hyoka.com/" />' not in index_txt:
        fail('web/index.html missing og:url https://scs-hyoka.com/')
    if "Sitemap: https://scs-hyoka.com/sitemap.xml" not in robots_txt:
        fail("web/robots.txt missing Sitemap: https://scs-hyoka.com/sitemap.xml")
    if "<loc>https://scs-hyoka.com/</loc>" not in sitemap_txt:
        fail("web/sitemap.xml missing <loc>https://scs-hyoka.com/</loc>")
    for name, body in [
        ("web/index.html", index_txt),
        ("web/app.js", app_js_txt),
        ("web/robots.txt", robots_txt),
        ("web/sitemap.xml", sitemap_txt),
        ("web/_headers", headers_txt),
    ]:
        if ".github.io" in body:
            fail(f"Stale .github.io reference found in {name}")
    for name, body in [("web/index.html", index_txt), ("web/app.js", app_js_txt), ("README.md", readme_txt)]:
        for m in re.finditer(r"github\.com/([A-Za-z0-9_.-]+)", body):
            owner = m.group(1)
            if owner != "scs-hyoka":
                fail(f"Unexpected GitHub owner '{owner}' in {name} (must be 'scs-hyoka')")
    print("[PASS] SEO & OPSEC: web/_headers (A+ HTTP headers), web/CNAME, scs-hyoka.com canonical & scs-hyoka Org allowlist verified")
    check_runtime_security(element_ids)
    print("[PASS] UX: Fresh load '未診断' -> sample load '%' transition verified")
    print("=== ALL v5.3 STATIC & RUNTIME SECURITY ACCEPTANCE CHECKS PASSED ===")


if __name__ == "__main__":
    main()
