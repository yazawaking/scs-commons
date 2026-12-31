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

    # 1. Strict CSP
    if len(parser.csp_values) != 1:
        fail(f"Expected exactly 1 Content-Security-Policy meta tag, found {len(parser.csp_values)}")
    csp = parser.csp_values[0]
    required_directives = [
        "default-src 'none'",
        "script-src 'self'",
        "connect-src 'none'",
        "form-action 'none'",
        "base-uri 'none'",
        "object-src 'none'",
    ]
    for d in required_directives:
        if d not in csp:
            fail(f"CSP missing required directive: {d} (got: {csp})")
    if "frame-ancestors" in csp.lower():
        fail(f"CSP meta tag must not contain frame-ancestors (got: {csp})")
    print("[PASS] 1. Strict CSP meta tag verified")

    # 2. Zero inline scripts and zero inline on*= event attributes
    if not parser.scripts:
        fail("No <script> tags found in web/index.html")
    for attrs, body in parser.scripts:
        src = attrs.get("src", "").strip()
        if not src:
            fail("Found inline <script> tag without src attribute in web/index.html")
        if src.startswith("http://") or src.startswith("https://") or src.startswith("//"):
            fail(f"External origin <script src={src}> forbidden in Product 1")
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

    # 3. Zero network egress APIs
    egress_patterns = [
        (r"\bfetch\s*\(", "fetch("),
        (r"\bXMLHttpRequest\b", "XMLHttpRequest"),
        (r"\bsendBeacon\b", "sendBeacon"),
        (r"\bWebSocket\b", "WebSocket"),
        (r"\bEventSource\b", "EventSource"),
    ]
    for target_name, content in [("web/index.html", html), ("web/app.js", app_js)]:
        for pat, label in egress_patterns:
            if re.search(pat, content):
                fail(f"Forbidden network egress API '{label}' found in {target_name}")
    print("[PASS] 3. Zero network egress APIs verified")

    # 4. Zero residual Step 6 / Reviewer / Redactor / ClickFix / localStorage.setItem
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
    print("[PASS] 4. Zero Step 6/Reviewer/Redactor/ClickFix/localStorage.setItem tokens verified")

    # 8. GitHub Actions SHA pinning
    uses_lines = re.findall(r"^\s*-?\s*uses:\s*(.+?)\s*$", workflow, re.M)
    if not uses_lines:
        fail("No 'uses:' lines found in deploy-pages.yml")
    for u in uses_lines:
        u_clean = u.split("#", 1)[0].strip()
        if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+@[0-9a-f]{40}", u_clean):
            fail(f"GitHub Action not pinned to 40-char commit SHA: {u}")
    print(f"[PASS] 8. All {len(uses_lines)} GitHub Actions pinned to 40-char commit SHAs")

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
  // ----- Check 0 (UX): Initial fresh load shows 未診断, switches to % on sample load -----
  const initState = api.getState();
  if (initState.diagnosticStarted !== false) {
    throw new Error("Fresh state must start with diagnosticStarted === false");
  }
  if (doc.getElementById("nav-pct").textContent !== "未診断") {
    throw new Error(`Expected initial #nav-pct === '未診断', got '${doc.getElementById("nav-pct").textContent}'`);
  }
  sandbox.loadSampleCompany();
  if (!/^\d+%$/.test(doc.getElementById("nav-pct").textContent)) {
    throw new Error(`Expected #nav-pct to show percentage after loadSampleCompany(), got '${doc.getElementById("nav-pct").textContent}'`);
  }

  // ----- Check 5: XSS payload resilience across all 5 pages -----
  const xssPayload = '<img src=x onerror=alert(1)>';
  const stXss = JSON.parse(JSON.stringify(api.getState()));
  stXss.company.org_name = xssPayload;
  stXss.company.hq_location = xssPayload;
  stXss.company.router_maker = xssPayload;
  stXss.company.representative_name = xssPayload;
  stXss.company.dept_email = xssPayload;
  stXss.company.last_inspection_date = xssPayload;
  stXss.customAnswers["4-1-3-1"] = xssPayload;
  stXss.gapFilter = "ALL";
  stXss.openTasks = { "CL-01": true, "CL-03": true };

  for (const p of ["intro", "check", "gaps", "policies", "export"]) {
    stXss.page = p;
    api.setState(stXss);
  }
  sandbox.printOrSavePdf(true);
  sandbox.printScopeDiagramPdf();

  const inspectedIds = [
    "gap-task-list",
    "doc-preview-sheet",
    "scope-diagram-container",
    "export-check-summary",
    "handoff-preflight-list",
    "chk-questions-container",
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
  if (!doc.getElementById("doc-preview-sheet").innerHTML.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside #doc-preview-sheet");
  }
  if (!doc.getElementById("scope-diagram-container").innerHTML.includes("&lt;img")) {
    throw new Error("Expected escaped &lt;img payload inside #scope-diagram-container");
  }

  // ----- Check 6: Formula injection sanitization for .xlsx and .csv -----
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

  const xlsxBytes = api.buildOfficialXlsxBytes(stFormula, null);
  capturedBlobs.length = 0;
  sandbox.exportStar3SheetCsv();
  const csvBlob = capturedBlobs[capturedBlobs.length - 1];
  const csvText = csvBlob.parts.join("");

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
  if (restored.mergedState.company.org_name !== "テスト製作所株式会社") {
    throw new Error("Round-trip import did not preserve org_name");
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

  console.log(JSON.stringify({
    ok: true,
    xlsxB64: Buffer.from(xlsxBytes).toString("base64"),
    csvText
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
    print("[PASS] 5. XSS payload escaping verified across all 5 pages & print/SVG views")

    # Verify XLSX ZIP CRC32, XML parsing & formula sanitization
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
    ]
    for marker in expected_sanitized:
        if marker not in joined_xlsx:
            fail(f"Expected sanitized formula string {marker!r} missing in .xlsx XML")
    for txt in sheet_texts:
        if txt.startswith('=CMD|"/C calc"!A0') or txt.startswith("+SUM(1,1)") or txt.startswith("@evil") or txt.startswith("-1+1"):
            fail(f"Unsanitized formula cell found in .xlsx XML: {txt!r}")

    # Verify CSV formula sanitization
    csv_text = res["csvText"].lstrip("\ufeff")
    reader = csv.reader(io.StringIO(csv_text))
    csv_cells = [cell for row in reader for cell in row]
    if not any('\'=CMD|"/C calc"!A0' in c for c in csv_cells):
        fail("Expected sanitized '=CMD... cell missing in exported CSV")
    for cell in csv_cells:
        if cell.startswith(('=CMD|"/C calc"!A0', "+SUM(1,1)", "@evil", "-1+1")):
            fail(f"Unsanitized formula cell found in CSV: {cell!r}")
    print("[PASS] 6. Formula-injection sanitization & ECMA-376 .xlsx/.csv integrity verified")
    print("[PASS] 7. scs-handoff/v1 gate, round-trip, tamper, __proto__/constructor & 512KB checks verified")


def main():
    element_ids = check_static_rules()
    sitemap_path = os.path.join(REPO, "web", "sitemap.xml")
    robots_path = os.path.join(REPO, "web", "robots.txt")
    if not os.path.isfile(robots_path):
        fail("Missing web/robots.txt")
    if not os.path.isfile(sitemap_path):
        fail("Missing web/sitemap.xml")
    with open(sitemap_path, encoding="utf-8") as f:
        ET.fromstring(f.read())
    print("[PASS] SEO: web/robots.txt present and web/sitemap.xml valid XML")
    check_runtime_security(element_ids)
    print("[PASS] UX: Fresh load '未診断' -> sample load '%' transition verified")
    print("=== ALL 8 STATIC SECURITY ACCEPTANCE CHECKS PASSED ===")


if __name__ == "__main__":
    main()
