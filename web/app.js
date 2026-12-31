/**
 * SCS Commons v0.2 — High-Clarity Step Wizard, 3-Bucket Gap Hub & Formatted A4 Policy Studio
 * Zero External Network Communication (100% Client-Side)
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const STORAGE_KEY = "scs_commons_state_v2";

  const rulesById = {};
  DATA.star3.rules.forEach((r) => {
    rulesById[r.criterionId] = r;
  });

  // 5 Focused Wizard Stages (3-4 questions per stage instead of a 20-question wall!)
  const WIZARD_STAGES = [
    {
      title: "使っているIT環境を教えてください（6項目）",
      sub: "選んだ環境専用の「お金をかけない設定手順」への切り替えと、不要な審査項目の自動免除に使います。",
      type: "ENV"
    },
    {
      title: "ログインと認証の現状（3問）",
      sub: "不正ログイン乗っ取りを防ぐ一番大事な3項目です。迷ったら「一部・曖昧」でOK！",
      clusterIds: ["CL-01", "CL-06", "CL-08"]
    },
    {
      title: "パソコンとルータの守り（4問）",
      sub: "高額な機器を買わなくても、今あるルータとOS標準機能の設定見直しで埋められる項目です。",
      clusterIds: ["CL-03", "CL-04", "CL-05", "CL-07"]
    },
    {
      title: "社内ルール・台帳・取引先との取決め（5問）",
      sub: "あとで『パパっと規程メーカー』を使えば、会社名を入れるだけでまとめてクリアできる項目です。",
      clusterIds: ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"]
    },
    {
      title: "バックアップと緊急時の初動確認（最後の2問！）",
      sub: "ランサムウェア被害から生き残る最後の砦です。これが終わればギャップ分析結果が出ます！",
      clusterIds: ["CL-02", "CL-14"]
    }
  ];

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function defaultState() {
    return {
      screen: "welcome", // "welcome" | "wizard" | "hub"
      wizardStep: 0,
      hubFilter: "GAP_ONLY",
      activeDocId: "SCS-DOC-01",
      openCards: { "CL-01": true },
      env: {
        cloudSuite: "M365_BIZ_STANDARD",
        endpointOs: "WIN11_DEFENDER",
        serverInfra: "NO_ONPREM_SERVER",
        networkBoundary: "ROUTER_FW_STANDARD",
        hasInHouseDev: "NO",
        scopeFlags: {
          sharesConfidentialWithPartners: true,
          storesHighConfidentialInCloud: true,
          hasBcpCriticalSystem: true,
          hasDispatchOrSeconded: true,
          hasGuestWifi: true
        }
      },
      clusterAnswers: {
        "CL-01": "PARTIAL",
        "CL-02": "NO",
        "CL-03": "DONE",
        "CL-04": "PARTIAL",
        "CL-05": "DONE",
        "CL-06": "NO",
        "CL-07": "NO",
        "CL-08": "PARTIAL",
        "CL-09": "NO",
        "CL-10": "NO",
        "CL-11": "NO",
        "CL-12": "NO",
        "CL-13": "NO",
        "CL-14": "NO"
      },
      criterionDone: {},
      customCellAnswers: {},
      company: {
        org_name: "株式会社サンプル製作所",
        representative_title: "代表取締役",
        representative_name: "山田 太郎",
        hq_location: "東京都大田区蒲田X-X-X",
        scope_unit_label: "a. 法人全体",
        security_executive_title: "代表取締役",
        security_executive_name: "山田 太郎",
        security_dept_name: "総務・情報システム担当",
        security_lead_name: "佐藤 健一",
        exec_phone: "090-XXXX-0001",
        exec_email: "yamada@example.co.jp",
        dept_phone: "03-XXXX-0002",
        dept_email: "sec-contact@example.co.jp",
        it_vendor_name: "地域ITサポート株式会社",
        it_vendor_phone: "03-XXXX-9999",
        it_vendor_contact: "support@it-vendor.example.jp",
        bcp_business_system: "クラウド受発注・生産管理システム",
        router_maker: "YAMAHA",
        router_model: "RTX830",
        router_maintainer: "地域ITサポート株式会社",
        pc_maker_1: "Lenovo / Dell",
        pc_count_1: "28",
        partner_1_name: "主要発注元メーカー株式会社",
        competent_ministry: "経済産業省",
        competent_ministry_contact: "経済産業省 / IPA窓口",
        annual_review_month: "2",
        password_min_length: "12",
        screen_lock_minutes: "5",
        bcp_rto_hours: "24",
        bcp_rpo_hours: "24",
        count_exec: "3",
        count_emp: "24",
        count_temp: "3",
        last_inspection_date: todayStr(),
        last_drill_date: todayStr()
      },
      drillChecks: {
        scene1: true,
        scene2: true,
        scene3: true,
        scene4: true,
        insp1: true,
        insp2: true,
        insp3: true,
        insp4: true,
        insp5: true,
        insp6: true
      },
      drillCompleted: false
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign(defaultState(), JSON.parse(raw));
    } catch (_) {}
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function getCriterionNaInfo(cid) {
    const env = state.env;
    const flags = env.scopeFlags || {};
    if (cid === "3-1-1-2" && env.serverInfra === "NO_ONPREM_SERVER") {
      return {
        isNa: true,
        reason: "自社で保有・管理する物理サーバ・仮想サーバが存在せず、全て外部SaaSを利用しているため。"
      };
    }
    if (cid === "4-1-2-4" && env.hasInHouseDev === "NO") {
      return {
        isNa: true,
        reason: "適用範囲内にシステム開発環境を保有しておらず、市販ソフト・外部SaaSのみを利用しているため。"
      };
    }
    if ((cid === "2-1-2-1" || cid === "2-1-4-1") && !flags.sharesConfidentialWithPartners) {
      return { isNa: true, reason: "機密情報を共有する子会社・取引先が存在しないため。" };
    }
    if (cid === "4-1-3-2" && !flags.storesHighConfidentialInCloud) {
      return { isNa: true, reason: "重要な機密情報をクラウドサービス上で取り扱っていないため。" };
    }
    if (cid === "7-1-1-1" && !flags.hasBcpCriticalSystem) {
      return { isNa: true, reason: "事業継続上重要なシステムが存在しないため。" };
    }
    return { isNa: false, reason: "" };
  }

  function applyClusterChoice(clusterId, choice) {
    state.clusterAnswers[clusterId] = choice;
    const cl = DATA.actionClusters.find((c) => c.clusterId === clusterId);
    if (!cl) return;
    cl.criteriaIds.forEach((cid, idx) => {
      if (choice === "DONE") state.criterionDone[cid] = true;
      else if (choice === "NO") state.criterionDone[cid] = false;
      else state.criterionDone[cid] = cl.criteriaIds.length > 2 && idx === 0;
    });
    saveState();
  }

  function ensureCriteriaInitialized() {
    if (Object.keys(state.criterionDone).length === 0) {
      DATA.actionClusters.forEach((cl) => {
        applyClusterChoice(cl.clusterId, state.clusterAnswers[cl.clusterId] || "NO");
      });
    }
  }

  function buildTemplateVars() {
    const c = state.company;
    const env = state.env;
    const cloudMap = {
      M365_BIZ_STANDARD: "Microsoft 365",
      M365_BIZ_PREMIUM: "Microsoft 365 Business Premium",
      GOOGLE_WORKSPACE: "Google Workspace",
      OTHER_SAAS: "業務クラウドサービス"
    };
    const osMap = {
      WIN11_DEFENDER: "Windows 11 Pro",
      WIN11_EDR: "Windows 11 Pro (EDR保護)",
      MACOS_STANDARD: "macOS",
      MIXED_WIN_MAC: "Windows 11 / macOS"
    };
    const avMap = {
      WIN11_DEFENDER: "Microsoft Defender ウイルス対策",
      WIN11_EDR: "法人向け次世代マルウェア対策・EDR製品",
      MACOS_STANDARD: "macOS XProtect / 標準保護",
      MIXED_WIN_MAC: "Microsoft Defender / macOS XProtect"
    };
    const totalStaff =
      (parseInt(c.count_exec, 10) || 0) +
      (parseInt(c.count_emp, 10) || 0) +
      (parseInt(c.count_temp, 10) || 0);

    return Object.assign({}, c, {
      doc_version: "1.0",
      established_date: c.last_inspection_date || todayStr(),
      updated_date: c.last_inspection_date || todayStr(),
      declaration_date: todayStr(),
      fiscal_year: String(new Date().getFullYear()),
      primary_cloud_suite: cloudMap[env.cloudSuite] || "Microsoft 365",
      approved_storage_name:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 共有ドライブ（権限管理フォルダ）"
          : "Microsoft 365 SharePoint / OneDrive（権限管理サイト）",
      policy_portal_location:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 全社共有ドライブおよび事業所内掲示"
          : "Microsoft 365 SharePoint 全社ポータルおよび事業所内掲示",
      policy_notify_method: "全社メール・ビジネスチャット通知および定例朝礼",
      scope_summary: `${c.hq_location}の社内業務ネットワーク、全業務端末、および${cloudMap[env.cloudSuite] || "業務クラウド"}一式`,
      excluded_scope_summary: env.scopeFlags.hasGuestWifi
        ? "来客用ゲストWi-Fi（VLAN分離済）およびMFAアプリ・通話のみに用いる私物スマホ"
        : "MFAアプリ・通話のみに用いる私物スマホ",
      antimalware_product: avMap[env.endpointOs] || "Microsoft Defender",
      pc_os_1: osMap[env.endpointOs] || "Windows 11",
      server_maker_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "該当なし（フルSaaS）" : "自社サーバ",
      server_usage_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "保有なし" : "社内業務サーバ",
      server_os_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "Windows Server / Linux",
      server_count: env.serverInfra === "NO_ONPREM_SERVER" ? "0" : "1",
      server_support_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "有効",
      server_update_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "有効",
      server_av_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "導入済",
      mobile_maker_or_none: "対象外（MFA・通話専用）",
      mobile_os_or_none: "—",
      mobile_count: "0",
      mobile_clause: "",
      detection_mechanism:
        env.networkBoundary === "UTM_MANAGED"
          ? `境界UTM（${c.router_maker} ${c.router_model}）IPS/C2遮断＋端末保護`
          : `境界FW（${c.router_maker} ${c.router_model}）＋端末Microsoft Defenderリアルタイム・ネットワーク保護`,
      backup_targets: `重要な機密情報（図面・顧客・受発注・人事財務）および${c.bcp_business_system}データ`,
      backup_frequency: "日次自動取得",
      backup_retention: "30日以上の世代保持",
      backup_location_high_conf: "業務ネットワークから分離された専用クラウドバックアップ領域および施錠オフラインSSD",
      bcp_system_1_name: `${cloudMap[env.cloudSuite] || "Microsoft 365"} 及び ${c.bcp_business_system}`,
      asset_owner_1: c.security_lead_name,
      asset_dept_1: c.security_dept_name,
      asset_contact_1: c.dept_email,
      asset_owner_2: c.security_lead_name,
      asset_contact_2: c.dept_email,
      admin_count: "2",
      high_conf_cloud_list: `${cloudMap[env.cloudSuite] || "Microsoft 365"}、${c.bcp_business_system}`,
      count_total: String(totalStaff),
      sample_onboard_date: todayStr()
    });
  }

  function interpolate(text, vars) {
    if (!text) return "";
    return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{{${k}}}`));
  }

  function resolveCriterionAnswers(rule) {
    const vars = buildTemplateVars();
    const env = state.env;
    const map = rule.answerTemplates_ColR;
    let chosen = map.DEFAULT;
    if (env.cloudSuite === "M365_BIZ_PREMIUM" && map.M365_BIZ_PREMIUM) chosen = map.M365_BIZ_PREMIUM;
    else if (env.cloudSuite.startsWith("M365") && map.M365) chosen = map.M365;
    else if (env.cloudSuite === "GOOGLE_WORKSPACE" && map.GOOGLE_WORKSPACE) chosen = map.GOOGLE_WORKSPACE;
    else if (env.networkBoundary === "UTM_MANAGED" && map.UTM_MANAGED) chosen = map.UTM_MANAGED;
    else if (env.networkBoundary === "ROUTER_FW_STANDARD" && map.ROUTER_FW_STANDARD) chosen = map.ROUTER_FW_STANDARD;
    else if (env.endpointOs === "WIN11_EDR" && map.WIN11_EDR) chosen = map.WIN11_EDR;
    else if (env.endpointOs === "WIN11_DEFENDER" && map.WIN11_DEFENDER) chosen = map.WIN11_DEFENDER;
    else if (env.endpointOs === "MACOS_STANDARD" && map.MACOS_STANDARD) chosen = map.MACOS_STANDARD;
    else if (env.serverInfra === "ONPREM_SERVER" && map.ONPREM_SERVER) chosen = map.ONPREM_SERVER;
    else if (env.serverInfra === "CLOUD_IAAS" && map.CLOUD_IAAS) chosen = map.CLOUD_IAAS;
    else if (env.hasInHouseDev === "YES" && map.HAS_DEV) chosen = map.HAS_DEV;

    if (Array.isArray(chosen)) {
      return chosen.map((item, idx) => {
        const cell = rule.excelAnswerCells[idx];
        return state.customCellAnswers[cell] || interpolate(item, vars);
      });
    }
    const cell = rule.excelAnswerCells[0];
    return [cell && state.customCellAnswers[cell] ? state.customCellAnswers[cell] : interpolate(chosen, vars)];
  }

  function resolveClusterSteps(cluster) {
    const vars = buildTemplateVars();
    const env = state.env;
    const p = cluster.prescriptions;
    let steps = p.DEFAULT;
    if (env.cloudSuite.startsWith("M365") && p.M365) steps = p.M365;
    else if (env.cloudSuite === "GOOGLE_WORKSPACE" && p.GOOGLE_WORKSPACE) steps = p.GOOGLE_WORKSPACE;
    else if (env.networkBoundary === "UTM_MANAGED" && p.UTM_MANAGED) steps = p.UTM_MANAGED;
    else if (env.networkBoundary === "ROUTER_FW_STANDARD" && p.ROUTER_FW_STANDARD) steps = p.ROUTER_FW_STANDARD;
    else if (env.endpointOs === "WIN11_DEFENDER" && p.WIN11_DEFENDER) steps = p.WIN11_DEFENDER;
    return steps.map((s) => interpolate(s, vars));
  }

  function computeStats() {
    let totalApplicable = 0;
    let totalCleared = 0;
    let totalNa = 0;
    let gapTech = 0;
    let gapPolicy = 0;
    let gapDrill = 0;

    DATA.star3.rules.forEach((r) => {
      if (getCriterionNaInfo(r.criterionId).isNa) {
        totalNa++;
        return;
      }
      totalApplicable++;
      if (state.criterionDone[r.criterionId]) totalCleared++;
    });

    DATA.actionClusters.forEach((cl) => {
      cl.criteriaIds.forEach((cid) => {
        if (getCriterionNaInfo(cid).isNa || state.criterionDone[cid]) return;
        if (cl.howType === "TECH") gapTech++;
        else if (cl.howType === "POLICY") gapPolicy++;
        else gapDrill++;
      });
    });

    const pct = totalApplicable === 0 ? 100 : Math.round((totalCleared / totalApplicable) * 100);
    return {
      totalApplicable,
      totalCleared,
      totalNa,
      remainingGaps: totalApplicable - totalCleared,
      pct,
      gapTech,
      gapPolicy,
      gapDrill
    };
  }

  // Clean Markdown -> Publication HTML Renderer for A4 Policy Preview & PDF Print
  function renderFormattedMarkdown(md) {
    const esc = (s) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const inlineFormat = (line) =>
      esc(line)
        .replace(/`\[SCS対応:([^\]]+)\]`/g, '<span class="scs-ref-chip">SCS基準:$1</span>')
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

    const lines = md.split("\n");
    const out = [];
    let inTable = false;
    let inList = false;
    let inCode = false;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();

      if (trimmed.startsWith("```")) {
        if (!inCode) {
          inCode = true;
          out.push('<pre style="background:#f8fafc;padding:0.75rem;border:1px solid #cbd5e1;border-radius:6px;font-size:0.76rem;overflow-x:auto;">');
        } else {
          inCode = false;
          out.push("</pre>");
        }
        continue;
      }
      if (inCode) {
        out.push(esc(raw) + "\n");
        continue;
      }

      // Table rows
      if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
        if (/^\|[\s:|-]+\|$/.test(trimmed)) continue; // separator line
        const cells = trimmed
          .slice(1, -1)
          .split("|")
          .map((c) => inlineFormat(c.trim()).replace(/&lt;br&gt;/gi, "<br/>"));
        if (!inTable) {
          if (inList) { out.push("</ul>"); inList = false; }
          inTable = true;
          out.push("<table><thead><tr>" + cells.map((c) => `<th>${c}</th>`).join("") + "</tr></thead><tbody>");
        } else {
          out.push("<tr>" + cells.map((c) => `<td>${c}</td>`).join("") + "</tr>");
        }
        continue;
      } else if (inTable) {
        out.push("</tbody></table>");
        inTable = false;
      }

      if (!trimmed) {
        if (inList) { out.push("</ul>"); inList = false; }
        continue;
      }
      if (trimmed === "---") {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push('<hr style="border:none;border-top:1px solid #e2e8f0;margin:1rem 0;"/>');
        continue;
      }
      if (trimmed.startsWith("# ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<h1>${inlineFormat(trimmed.slice(2))}</h1>`);
      } else if (trimmed.startsWith("## ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<h2>${inlineFormat(trimmed.slice(3))}</h2>`);
      } else if (trimmed.startsWith("### ") || trimmed.startsWith("#### ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        const lvl = trimmed.startsWith("#### ") ? 5 : 4;
        out.push(`<h3>${inlineFormat(trimmed.slice(lvl))}</h3>`);
      } else if (trimmed.startsWith("> ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<blockquote>${inlineFormat(trimmed.slice(2))}</blockquote>`);
      } else if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        if (!inList) {
          inList = true;
          out.push('<ul style="padding-left:1.3rem;margin:0.4rem 0 0.8rem;">');
        }
        const body = trimmed.replace(/^([-*]|\d+\.)\s+/, "");
        out.push(`<li style="margin-bottom:0.3rem;">${inlineFormat(body)}</li>`);
      } else {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<p style="margin:0.35rem 0;">${inlineFormat(trimmed)}</p>`);
      }
    }
    if (inList) out.push("</ul>");
    if (inTable) out.push("</tbody></table>");
    return out.join("");
  }

  // Screen & Wizard Controls
  window.goScreen = function (scr) {
    state.screen = scr;
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.startWizard = function (stepIdx) {
    state.wizardStep = stepIdx || 0;
    state.screen = "wizard";
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.prevWizardStep = function () {
    if (state.wizardStep > 0) {
      state.wizardStep--;
      saveState();
      renderWizard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.goScreen("welcome");
    }
  };

  window.nextWizardStep = function () {
    if (state.wizardStep < WIZARD_STAGES.length - 1) {
      state.wizardStep++;
      saveState();
      renderWizard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.goScreen("hub");
      toast("診断完了！優先度順に★3とのギャップと埋め方（How）を整理しました");
    }
  };

  window.loadSampleAndOpenHub = function () {
    const fresh = defaultState();
    fresh.screen = "hub";
    state = fresh;
    DATA.actionClusters.forEach((cl) => {
      applyClusterChoice(cl.clusterId, state.clusterAnswers[cl.clusterId]);
    });
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast("サンプル町工場（30名・M365＋Windows 11・規程未作成）のギャップ分析を表示しています");
  };

  window.setHubFilter = function (flt) {
    state.hubFilter = flt;
    saveState();
    renderHub();
    const toolbar = document.querySelector(".roadmap-toolbar");
    if (toolbar && flt === "TECH") toolbar.scrollIntoView({ behavior: "smooth" });
  };

  window.openModal = function (id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add("open");
      renderModals();
    }
  };

  window.closeModal = function (id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  };

  function renderWizard() {
    const idx = state.wizardStep;
    const stage = WIZARD_STAGES[idx];
    const pct = Math.round(((idx + 1) / WIZARD_STAGES.length) * 100);

    document.getElementById("wiz-step-counter").textContent = `STEP ${idx + 1} / ${WIZARD_STAGES.length}`;
    document.getElementById("wiz-bar-fill").style.width = `${pct}%`;
    document.getElementById("wiz-stage-title").textContent = stage.title;
    document.getElementById("wiz-stage-sub").textContent = stage.sub;

    const nextBtn = document.getElementById("btn-wiz-next");
    nextBtn.textContent = idx === WIZARD_STAGES.length - 1 ? "ギャップ分析結果を見る →" : "次へ進む →";

    const body = document.getElementById("wiz-questions-body");

    if (stage.type === "ENV") {
      body.innerHTML = DATA.envQuestions
        .map((q) => {
          if (q.isMulti) {
            const flags = state.env.scopeFlags || {};
            return `
              <div class="wiz-q-card">
                <div class="wiz-q-label">
                  <span class="wiz-q-badge">環境 ${q.stepNo}</span>
                  <div class="wiz-q-text">${q.title}</div>
                </div>
                <div style="display:grid;gap:0.5rem;">
                  ${q.options
                    .map(
                      (opt) => `
                    <label class="choice-tile ${flags[opt.value] ? "active" : ""}" style="flex-direction:row;align-items:center;gap:0.65rem;padding:0.7rem 0.95rem;">
                      <input type="checkbox" data-wiz-flag="${opt.value}" ${flags[opt.value] ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--primary);" />
                      <span style="font-size:0.87rem;font-weight:700;">${opt.label}</span>
                    </label>`
                    )
                    .join("")}
                </div>
              </div>`;
          }
          const cur = state.env[q.id];
          return `
            <div class="wiz-q-card">
              <div class="wiz-q-label">
                <span class="wiz-q-badge">環境 ${q.stepNo}</span>
                <div class="wiz-q-text">${q.title}</div>
              </div>
              <div class="wiz-choices-grid">
                ${q.options
                  .map(
                    (opt) => `
                  <button type="button" class="choice-tile ${cur === opt.value ? "active" : ""}"
                    data-wiz-env="${q.id}" data-wiz-val="${opt.value}">
                    <span class="choice-tile-title">${opt.label}</span>
                    <span class="choice-tile-desc">${opt.sub}</span>
                  </button>`
                  )
                  .join("")}
              </div>
            </div>`;
        })
        .join("");

      body.querySelectorAll("[data-wiz-env]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.env[btn.dataset.wizEnv] = btn.dataset.wizVal;
          saveState();
          renderWizard();
        });
      });
      body.querySelectorAll("[data-wiz-flag]").forEach((chk) => {
        chk.addEventListener("change", () => {
          state.env.scopeFlags[chk.dataset.wizFlag] = chk.checked;
          saveState();
          renderWizard();
        });
      });
      return;
    }

    // Status questions for this stage
    const stageClusters = stage.clusterIds.map((id) => DATA.actionClusters.find((c) => c.clusterId === id));
    body.innerHTML = stageClusters
      .map((cl, i) => {
        const cur = state.clusterAnswers[cl.clusterId] || "NO";
        return `
          <div class="wiz-q-card">
            <div class="wiz-q-label">
              <span class="wiz-q-badge">質問 ${i + 1}</span>
              <div>
                <div style="font-size:0.76rem;font-weight:800;color:var(--primary-dark);margin-bottom:0.15rem;">${cl.title}</div>
                <div class="wiz-q-text">${cl.question}</div>
              </div>
            </div>
            <div class="answer-3-grid">
              <button type="button" class="ans-pill ${cur === "DONE" ? "active-done" : ""}"
                data-wiz-cid="${cl.clusterId}" data-wiz-ans="DONE">✓ できている</button>
              <button type="button" class="ans-pill ${cur === "PARTIAL" ? "active-partial" : ""}"
                data-wiz-cid="${cl.clusterId}" data-wiz-ans="PARTIAL">△ 一部のみ・曖昧</button>
              <button type="button" class="ans-pill ${cur === "NO" ? "active-no" : ""}"
                data-wiz-cid="${cl.clusterId}" data-wiz-ans="NO">✕ まだ・規程なし</button>
            </div>
          </div>`;
      })
      .join("");

    body.querySelectorAll("[data-wiz-cid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyClusterChoice(btn.dataset.wizCid, btn.dataset.wizAns);
        renderWizard();
      });
    });
  }

  function renderHub() {
    const stats = computeStats();
    const circumference = 2 * Math.PI * 64; // 402.12
    const offset = circumference * (1 - stats.pct / 100);
    const ring = document.getElementById("donut-ring-circle");
    if (ring) ring.style.strokeDashoffset = String(offset);

    document.getElementById("hub-pct").textContent = `${stats.pct}%`;
    document.getElementById("hub-fraction").textContent = `${stats.totalCleared} / ${stats.totalApplicable} 評価基準クリア`;
    document.getElementById("hub-na-note").textContent = `（環境診断により自動免除：${stats.totalNa} 項目）`;

    // Update 3 Buckets
    const bPolicy = document.getElementById("bucket-policy-card");
    document.getElementById("bucket-policy-count").textContent =
      stats.gapPolicy === 0 ? "✓ すべて完了！" : `あと ${stats.gapPolicy} 項目`;
    bPolicy.classList.toggle("bucket-done", stats.gapPolicy === 0);

    const bTech = document.getElementById("bucket-tech-card");
    document.getElementById("bucket-tech-count").textContent =
      stats.gapTech === 0 ? "✓ すべて完了！" : `あと ${stats.gapTech} 項目`;
    bTech.classList.toggle("bucket-done", stats.gapTech === 0);

    const bDrill = document.getElementById("bucket-drill-card");
    document.getElementById("bucket-drill-count").textContent =
      stats.gapDrill === 0 ? "✓ すべて完了！" : `あと ${stats.gapDrill} 項目`;
    bDrill.classList.toggle("bucket-done", stats.gapDrill === 0);

    document.querySelectorAll("[data-hub-filter]").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.hubFilter === state.hubFilter);
    });

    const prioRank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
    const sorted = DATA.actionClusters.slice().sort((a, b) => prioRank[a.priority] - prioRank[b.priority] || a.qNo - b.qNo);

    const html = sorted
      .map((cl) => {
        const activeIds = cl.criteriaIds.filter((cid) => !getCriterionNaInfo(cid).isNa);
        const doneIds = activeIds.filter((cid) => state.criterionDone[cid]);
        const isDone = activeIds.length === 0 || doneIds.length === activeIds.length;

        if (state.hubFilter === "GAP_ONLY" && isDone) return "";
        if (state.hubFilter === "TECH" && cl.howType !== "TECH") return "";
        if (state.hubFilter === "POLICY" && cl.howType !== "POLICY") return "";

        const isOpen = !!state.openCards[cl.clusterId];
        const steps = resolveClusterSteps(cl);

        const prioBadge = isDone
          ? `<span class="badge badge-green">完了済</span>`
          : cl.priority === "CRITICAL"
          ? `<span class="badge badge-red">${cl.priorityLabel}</span>`
          : cl.priority === "HIGH"
          ? `<span class="badge badge-amber">${cl.priorityLabel}</span>`
          : `<span class="badge badge-slate">${cl.priorityLabel}</span>`;

        const typeBadge =
          cl.howType === "TECH"
            ? `<span class="badge badge-blue">🔧 技術対策</span>`
            : cl.howType === "POLICY"
            ? `<span class="badge badge-amber">📄 規程メーカー対応</span>`
            : `<span class="badge badge-green">🏃 15分訓練ガイド対応</span>`;

        const quickModalBtn =
          cl.howType === "POLICY" && !isDone
            ? `<button type="button" class="btn btn-navy btn-sm" onclick="openModal('policy-modal')">パパっと規程スタジオで作成する →</button>`
            : cl.howType === "DRILL" && !isDone
            ? `<button type="button" class="btn btn-primary btn-sm" onclick="openModal('drill-modal')">15分ガイドを開いて記録を作る →</button>`
            : "";

        const detailSubItems = cl.criteriaIds
          .map((cid) => {
            const rule = rulesById[cid];
            const na = getCriterionNaInfo(cid);
            if (na.isNa) {
              return `<div style="padding:0.5rem 0.7rem;background:var(--bg-subtle);border-radius:6px;font-size:0.8rem;color:var(--ink-500);margin-bottom:0.4rem;">
                <strong>[${cid}] 自動対象外：</strong>${na.reason}
              </div>`;
            }
            const cDone = !!state.criterionDone[cid];
            const ansArr = resolveCriterionAnswers(rule);
            return `
              <div style="padding:0.65rem 0.8rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.45rem;background:${cDone ? "var(--green-soft)" : "#fff"};">
                <label style="display:flex;align-items:flex-start;gap:0.55rem;cursor:pointer;font-size:0.84rem;font-weight:700;">
                  <input type="checkbox" data-sub-crit="${cid}" ${cDone ? "checked" : ""} style="margin-top:0.2rem;accent-color:var(--primary);" />
                  <span>[${cid}] ${rule.plainQuestion}</span>
                </label>
                ${
                  rule.excelAnswerCells.length > 0
                    ? `<div style="padding-left:1.5rem;margin-top:0.3rem;font-size:0.76rem;color:var(--ink-500);">
                        公式シート（${rule.excelAnswerCells.join(", ")}）自動記入案：${ansArr.join(" / ")}
                       </div>`
                    : ""
                }
              </div>`;
          })
          .join("");

        return `
          <article class="action-card ${isDone ? "done-card" : ""} ${isOpen ? "open" : ""}">
            <div class="action-card-head" data-card-toggle="${cl.clusterId}">
              <div class="action-head-left">
                <div class="status-circle">${isDone ? "✓" : doneIds.length + "/" + activeIds.length}</div>
                <div>
                  <div style="display:flex;flex-wrap:wrap;gap:0.4rem;align-items:center;">
                    ${prioBadge}
                    ${typeBadge}
                    <span style="font-size:0.75rem;color:var(--ink-500);">目安 ${cl.estimatedMinutes}分 ・ ★3基準 ${activeIds.length}項目分</span>
                  </div>
                  <h4 class="action-title">${cl.title}</h4>
                </div>
              </div>
              <span style="font-size:0.82rem;font-weight:800;color:var(--primary-dark);white-space:nowrap;">
                ${isOpen ? "閉じる ▲" : "やり方を見る ▼"}
              </span>
            </div>

            <div class="action-card-body">
              <div class="how-grid">
                <p style="margin:0;font-size:0.88rem;color:var(--ink-700);">
                  <strong>なぜ必要か：</strong>${cl.whyItMatters}
                </p>
                <div class="cost-tip-banner">
                  <strong>💡 お金をかけずにクリアするポイント：</strong>${cl.zeroCostNote}
                </div>
                <div class="how-steps-box">
                  <h4>具体的なやり方（あなたのIT環境向け手順）</h4>
                  ${steps
                    .map(
                      (s, idx) => `
                    <div class="visual-step-row">
                      <span class="step-num-circle">${idx + 1}</span>
                      <div>${s}</div>
                    </div>`
                    )
                    .join("")}
                </div>
              </div>

              <div class="action-complete-bar">
                <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                  ${quickModalBtn}
                  <details style="font-size:0.8rem;">
                    <summary style="cursor:pointer;font-weight:700;color:var(--ink-500);padding:0.4rem 0;">
                      内訳の審査基準（${activeIds.length}項目）と公式シート自動回答文を見る
                    </summary>
                    <div style="margin-top:0.6rem;">${detailSubItems}</div>
                  </details>
                </div>
                <button type="button" class="btn ${isDone ? "" : "btn-primary"}"
                  data-batch-cid="${cl.clusterId}" data-batch-val="${isDone ? "0" : "1"}">
                  ${isDone ? "未完了に戻す" : `✓ この対策を完了にする（+${activeIds.length - doneIds.length}項目）`}
                </button>
              </div>
            </div>
          </article>`;
      })
      .join("");

    const list = document.getElementById("hub-action-list");
    list.innerHTML =
      html ||
      `<div style="background:#fff;border:1px solid var(--green-border);border-radius:18px;padding:2.4rem;text-align:center;">
         <div style="font-size:2rem;margin-bottom:0.3rem;">🎉</div>
         <h3 style="margin:0 0 0.4rem;color:var(--green);">未完了のギャップがすべて埋まりました！</h3>
         <p style="margin:0 0 1.2rem;font-size:0.9rem;color:var(--ink-700);">右上のボタンまたは下から、整備した5大規程とIPA公式『別紙アセスメントシート』全108行の回答データを出力できます。</p>
         <button type="button" class="btn btn-primary btn-xl" onclick="openModal('export-modal')">IPA提出シート＆規程一式を出力する →</button>
       </div>`;

    list.querySelectorAll("[data-card-toggle]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.cardToggle;
        state.openCards[id] = !state.openCards[id];
        saveState();
        renderHub();
      });
    });

    list.querySelectorAll("[data-batch-cid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cl = DATA.actionClusters.find((c) => c.clusterId === btn.dataset.batchCid);
        const done = btn.dataset.batchVal === "1";
        if (!cl) return;
        cl.criteriaIds.forEach((cid) => {
          if (!getCriterionNaInfo(cid).isNa) state.criterionDone[cid] = done;
        });
        state.clusterAnswers[cl.clusterId] = done ? "DONE" : "NO";
        if (done) state.openCards[cl.clusterId] = false;
        saveState();
        renderAll();
        toast(done ? `「${cl.title}」を完了にしました！` : "未完了に戻しました");
      });
    });

    list.querySelectorAll("[data-sub-crit]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.criterionDone[chk.dataset.subCrit] = chk.checked;
        saveState();
        renderAll();
      });
    });
  }

  function renderModals() {
    // Policy Studio inputs & A4 formatted preview
    document.querySelectorAll("[data-company-field]").forEach((inp) => {
      const k = inp.dataset.companyField;
      if (document.activeElement !== inp) inp.value = state.company[k] || "";
    });
    document.querySelectorAll("[data-doc-id]").forEach((b) => {
      b.classList.toggle("active", b.dataset.docId === state.activeDocId);
    });
    const vars = buildTemplateVars();
    const rawMd = interpolate(DATA.templates[state.activeDocId] || "", vars);
    const previewEl = document.getElementById("formatted-doc-preview");
    if (previewEl) previewEl.innerHTML = renderFormattedMarkdown(rawMd);

    // Drill Modal
    document.querySelectorAll("[data-drill-chk]").forEach((chk) => {
      chk.checked = !!state.drillChecks[chk.dataset.drillChk];
    });
    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el && document.activeElement !== el) el.value = state.company[k] || "0";
    });

    // Export Linter summary
    const stats = computeStats();
    const linterEl = document.getElementById("export-linter-box");
    if (linterEl) {
      linterEl.innerHTML = `
        <div style="padding:0.6rem 0.85rem;border-radius:8px;font-size:0.82rem;background:${stats.remainingGaps === 0 ? "var(--green-soft)" : "var(--amber-soft)"};">
          <strong>[網羅性チェック]</strong> ${
            stats.remainingGaps === 0
              ? "★3の全評価基準（自動免除を除く）が100%適合済です！"
              : `現在 ${stats.totalCleared}/${stats.totalApplicable} 項目完了（未完了 ${stats.remainingGaps} 項目も下書き回答つきでCSV出力できます）。`
          }
        </div>
        <div style="padding:0.6rem 0.85rem;border-radius:8px;font-size:0.82rem;background:var(--green-soft);">
          <strong>[一貫性チェック]</strong> Sheet 1（適用範囲 Q1〜Q12）と Sheet 2（MFA・バックアップ・BCP・FW）のシステム名・機密区分が自動同期済です。
        </div>`;
    }
  }

  window.applyPoliciesAndClose = function () {
    let added = 0;
    DATA.star3.rules.forEach((r) => {
      if (r.archetype === "DOC_REF" && !getCriterionNaInfo(r.criterionId).isNa) {
        if (!state.criterionDone[r.criterionId]) added++;
        state.criterionDone[r.criterionId] = true;
      }
    });
    ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"].forEach((cid) => {
      const cl = DATA.actionClusters.find((c) => c.clusterId === cid);
      if (cl) {
        cl.criteriaIds.forEach((cr) => {
          if (!getCriterionNaInfo(cr).isNa) {
            if (!state.criterionDone[cr]) added++;
            state.criterionDone[cr] = true;
          }
        });
        state.clusterAnswers[cid] = "DONE";
      }
    });
    saveState();
    window.closeModal("policy-modal");
    renderAll();
    toast(`標準5大規程・台帳を採用し、規程・台帳ギャップ（+${added}項目）を一括クリアしました！`);
  };

  window.completeDrillAndClose = function () {
    Object.keys(state.drillChecks).forEach((k) => {
      state.drillChecks[k] = true;
    });
    const today = todayStr();
    state.company.last_inspection_date = today;
    state.company.last_drill_date = today;
    state.drillCompleted = true;

    const cl14 = DATA.actionClusters.find((c) => c.clusterId === "CL-14");
    let added = 0;
    if (cl14) {
      cl14.criteriaIds.forEach((cid) => {
        if (!getCriterionNaInfo(cid).isNa) {
          if (!state.criterionDone[cid]) added++;
          state.criterionDone[cid] = true;
        }
      });
      state.clusterAnswers["CL-14"] = "DONE";
    }
    saveState();
    window.closeModal("drill-modal");
    renderAll();
    toast(`本日（${today}）実施として記録簿を作成し、訓練・点検ギャップ（+${added}項目）をクリアしました！`);
  };

  window.printCurrentDocFormatted = function () {
    const vars = buildTemplateVars();
    const htmlDoc = renderFormattedMarkdown(interpolate(DATA.templates[state.activeDocId] || "", vars));
    const win = window.open("", "_blank");
    if (!win) {
      toast("ポップアップがブロックされました。「全5文書ダウンロード」をご利用ください。");
      return;
    }
    win.document.write(`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"/>
      <title>${state.activeDocId} - ${state.company.org_name}</title>
      <style>
        body { font-family: "BIZ UDPGothic", "Hiragino Sans", sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1.5rem; line-height: 1.75; color: #0f172a; font-size: 13.5px; }
        h1 { font-size: 1.4rem; text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 0.5rem; }
        h2 { font-size: 1.05rem; background: #f1f5f9; border-left: 4px solid #0d9488; padding: 0.3rem 0.65rem; margin-top: 1.4rem; }
        table { width: 100%; border-collapse: collapse; margin: 0.8rem 0; font-size: 12px; }
        th, td { border: 1px solid #94a3b8; padding: 0.4rem 0.55rem; text-align: left; }
        th { background: #f1f5f9; }
        .scs-ref-chip { font-size: 10px; color: #64748b; margin-left: 6px; }
        @media print { .no-print { display: none; } body { margin: 0; } }
      </style></head><body>
      <div class="no-print" style="margin-bottom:1.2rem;padding:0.75rem 1rem;background:#f0fdfa;border:1px solid #0d9488;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
        <span>ブラウザの印刷画面で<strong>「PDFに保存」</strong>を選ぶとそのまま社内規程PDFになります。</span>
        <button onclick="window.print()" style="padding:0.45rem 1rem;background:#0d9488;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">印刷 / PDF保存</button>
      </div>
      ${htmlDoc}</body></html>`);
    win.document.close();
  };

  function csvCell(v) {
    return `"${String(v === undefined || v === null ? "" : v).replace(/"/g, '""')}"`;
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  window.downloadAllPoliciesMd = function () {
    const vars = buildTemplateVars();
    const allText = Object.keys(DATA.templates)
      .sort()
      .map((id) => interpolate(DATA.templates[id], vars))
      .join("\n\n\n====================================================================\n\n\n");
    downloadBlob(`SCS_Commons_標準5大規程・台帳一式_${state.company.org_name}.md`, allText, "text/markdown;charset=utf-8");
    toast("標準5大規程・台帳一式をダウンロードしました");
  };

  window.exportStar3SheetCsv = function () {
    const header = [
      "Excel行", "大分類", "中分類", "要求事項No.", "要求事項名", "評価基準No.",
      "L列:対象外", "M列:対象外理由", "N列:適合基準", "P列:自己評価結果", "Q列:質問事項", "R列:回答欄（自動生成）"
    ];
    const rows = [header.map(csvCell).join(",")];
    DATA.star3.rules.forEach((r) => {
      const na = getCriterionNaInfo(r.criterionId);
      const isDone = !!state.criterionDone[r.criterionId];
      const ans = resolveCriterionAnswers(r);
      let qi = 0;
      r.officialChecks.forEach((ch) => {
        let aText = "";
        if (!na.isNa && ch.question_Q) {
          aText = ans[qi] || ans[0] || "";
          qi++;
        }
        rows.push(
          [
            ch.row,
            `${r.categoryNo}. ${r.categoryName}`,
            `${r.subCategoryNo} ${r.subCategoryName}`,
            r.requirementNo,
            r.requirementName,
            r.criterionId,
            na.isNa ? "○" : "",
            na.isNa ? na.reason : "",
            ch.conformity_N,
            na.isNa ? "" : isDone ? "適合" : "対策中",
            ch.question_Q,
            aText
          ]
            .map(csvCell)
            .join(",")
        );
      });
    });
    downloadBlob(`SCS-410AP_星3全108行回答_${state.company.org_name}.csv`, "\uFEFF" + rows.join("\r\n"), "text/csv;charset=utf-8");
    toast("IPA公式『★3アセスメントシート』回答CSVをダウンロードしました");
  };

  window.exportScopeSheetCsv = function () {
    const vars = buildTemplateVars();
    const rows = [["質問No.", "Excel行", "質問事項", "回答欄（自動生成）"].map(csvCell).join(",")];
    DATA.scopeQuestions.forEach((sq) => {
      let ans = "";
      if (sq.qNo === "1.") ans = "a. 法人全体";
      else if (sq.qNo === "3.") ans = sq.autoMapping.NONE;
      else if (sq.qNo === "5." || sq.qNo === "6.")
        ans = state.env.scopeFlags.hasGuestWifi ? sq.autoMapping.HAS_GUEST_OR_OT : sq.autoMapping.DEFAULT_NO_EXCLUSION;
      else ans = interpolate(sq.template || "", vars);
      rows.push([sq.qNo, sq.excelRow, sq.question, ans].map(csvCell).join(","));
    });
    downloadBlob(`SCS-410AP_Sheet1適用範囲_${state.company.org_name}.csv`, "\uFEFF" + rows.join("\r\n"), "text/csv;charset=utf-8");
    toast("Sheet1（適用範囲 Q1〜Q12）回答CSVをダウンロードしました");
  };

  window.saveBackupJson = function () {
    downloadBlob(`scs-commons_${state.company.org_name}.json`, JSON.stringify(state, null, 2), "application/json");
    toast("進捗データを手元にJSON保存しました");
  };

  function renderAll() {
    ensureCriteriaInitialized();
    document.querySelectorAll(".screen").forEach((s) => {
      s.classList.toggle("active", s.id === `screen-${state.screen}`);
    });
    const topHubBtn = document.getElementById("btn-top-hub");
    if (topHubBtn) topHubBtn.style.display = state.screen === "hub" ? "none" : "inline-flex";

    if (state.screen === "wizard") renderWizard();
    if (state.screen === "hub") renderHub();
    renderModals();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-hub-filter]").forEach((btn) => {
      btn.addEventListener("click", () => window.setHubFilter(btn.dataset.hubFilter));
    });

    document.querySelectorAll("[data-company-field]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.company[inp.dataset.companyField] = inp.value;
        saveState();
        renderModals();
      });
    });

    document.querySelectorAll("[data-doc-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeDocId = btn.dataset.docId;
        saveState();
        renderModals();
      });
    });

    document.querySelectorAll("[data-drill-chk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.drillChecks[chk.dataset.drillChk] = chk.checked;
        saveState();
      });
    });

    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el) {
        el.addEventListener("input", () => {
          state.company[k] = el.value;
          saveState();
        });
      }
    });

    // Close modal on backdrop click
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.remove("open");
      });
    });

    const backupInp = document.getElementById("backup-file-input");
    if (backupInp) {
      backupInp.addEventListener("change", (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = (ev) => {
          try {
            state = Object.assign(defaultState(), JSON.parse(ev.target.result));
            saveState();
            renderAll();
            toast("保存データを復元しました");
          } catch (_) {
            toast("JSONファイルを読み込めませんでした");
          }
        };
        r.readAsText(f);
      });
    }

    const hashInp = document.getElementById("hash-file-input");
    if (hashInp) {
      hashInp.addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const buf = await f.arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", buf);
        const hex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        const box = document.getElementById("hash-result-box");
        box.style.display = "block";
        box.innerHTML = `対象ファイル: ${f.name}<br/>SHA-256: <strong>${hex}</strong>`;
        toast("SHA-256ハッシュ値を算出しました");
      });
    }

    renderAll();
  });
})();
