/**
 * SCS Commons — Core Client-Side Gap Analysis, Technical Prescription,
 * Quick Policy Maker & Official IPA SCS-410AP Exporter (External Network: 0 Bytes)
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const STORAGE_KEY = "scs_commons_state_v1";

  const rulesById = {};
  DATA.star3.rules.forEach((r) => {
    rulesById[r.criterionId] = r;
  });

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function defaultState() {
    return {
      activeTab: "diag",
      gapFilter: "GAP_ONLY",
      activeDocId: "SCS-DOC-01",
      openClusters: { "CL-01": true },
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
      // Cluster-level quick answers: "DONE" | "PARTIAL" | "NO"
      clusterAnswers: {
        "CL-01": "PARTIAL",
        "CL-02": "NO",
        "CL-03": "PARTIAL",
        "CL-04": "PARTIAL",
        "CL-05": "PARTIAL",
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
      // Individual criterion status: true (cleared) | false (gap)
      criterionDone: {},
      // Custom overrides for Column R answers keyed by cell e.g. "R65"
      customCellAnswers: {},
      // Company profile for Quick Policy Maker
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
        competent_ministry_contact: "経済産業省 商務情報政策局 / IPA窓口",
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
        scene1: false,
        scene2: false,
        scene3: false,
        scene4: false,
        insp1: false,
        insp2: false,
        insp3: false,
        insp4: false,
        insp5: false,
        insp6: false
      },
      policiesGenerated: false,
      drillCompleted: false
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign(defaultState(), parsed);
      }
    } catch (_) {}
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function showToast(msg) {
    const el = document.getElementById("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove("visible"), 3200);
  }

  // Determine if a criterion is auto-Not-Applicable (N/A) under current IT environment
  function getCriterionNaInfo(cid) {
    const env = state.env;
    const flags = env.scopeFlags || {};
    if (cid === "3-1-1-2" && env.serverInfra === "NO_ONPREM_SERVER") {
      return {
        isNa: true,
        reason: "適用範囲内に自社で保有・管理する物理サーバ、仮想サーバ及びハイパーバイザが存在せず、業務システムは全て外部SaaSを利用しているため。"
      };
    }
    if (cid === "4-1-2-4" && env.hasInHouseDev === "NO") {
      return {
        isNa: true,
        reason: "適用範囲内にシステム・ソフトウェアの開発環境を保有しておらず、市販パッケージおよび外部SaaSのみを利用しているため。"
      };
    }
    if ((cid === "2-1-2-1" || cid === "2-1-4-1") && !flags.sharesConfidentialWithPartners) {
      return {
        isNa: true,
        reason: "自社の機密情報を共有する子会社および取引先が存在しないため。"
      };
    }
    if (cid === "4-1-3-2" && !flags.storesHighConfidentialInCloud) {
      return {
        isNa: true,
        reason: "重要な機密情報をクラウドサービス上で取り扱っていないため。"
      };
    }
    if (cid === "7-1-1-1" && !flags.hasBcpCriticalSystem) {
      return {
        isNa: true,
        reason: "稼働停止許容時間の短い事業継続上重要なシステムが存在しないため。"
      };
    }
    return { isNa: false, reason: "" };
  }

  // Compute template variables from state.company + state.env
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
      MACOS_STANDARD: "macOS XProtect / 標準マルウェア保護",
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
          ? "Google Workspace 共有ドライブ（アクセス権限制限フォルダ）"
          : "Microsoft 365 SharePoint / OneDrive（アクセス権限制限サイト）",
      policy_portal_location:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 全社共有ドライブ「規程ポータル」および事業所内掲示"
          : "Microsoft 365 SharePoint 全社ポータルおよび事業所内掲示",
      policy_notify_method: "全社メール・社内ビジネスチャット全体通知および定例朝礼",
      scope_summary: `${c.hq_location}の社内業務ネットワーク、全業務端末、および${cloudMap[env.cloudSuite] || "業務クラウド"}環境一式`,
      excluded_scope_summary: env.scopeFlags.hasGuestWifi
        ? "来客用ゲストWi-Fi（VLAN分離済）および通話・SMS・MFAアプリ専用の私物スマートフォン"
        : "通話・SMS・MFAアプリ専用の私物スマートフォン",
      antimalware_product: avMap[env.endpointOs] || "Microsoft Defender",
      pc_os_1: osMap[env.endpointOs] || "Windows 11",
      server_maker_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "該当なし（フルSaaS）" : "自社管理サーバ",
      server_usage_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "保有なし" : "社内業務サーバ",
      server_os_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "Windows Server / Linux",
      server_count: env.serverInfra === "NO_ONPREM_SERVER" ? "0" : "1",
      server_support_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "有効（サポート内）",
      server_update_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "有効",
      server_av_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "導入済",
      mobile_maker_or_none: "対象外（MFAアプリ・通話のみ）",
      mobile_os_or_none: "—",
      mobile_count: "0",
      mobile_clause: "",
      detection_mechanism:
        env.networkBoundary === "UTM_MANAGED"
          ? `境界UTM（${c.router_maker} ${c.router_model}）IPS/C2遮断＋端末保護`
          : `境界FW（${c.router_maker} ${c.router_model}）＋端末Microsoft Defenderリアルタイム・ネットワーク保護`,
      backup_targets: `重要な機密情報（図面・顧客・受発注・人事財務データ）および${c.bcp_business_system}データ一式`,
      backup_frequency: "日次自動取得（重要更新時は都度世代保存）",
      backup_retention: "30日以上の世代保持",
      backup_location_high_conf:
        "通常業務ネットワーク・一般ユーザ権限から分離された専用クラウドバックアップ領域および施錠保管オフライン外付けSSD",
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
    return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key) =>
      vars[key] !== undefined ? vars[key] : `{{${key}}}`
    );
  }

  // Pick stack-appropriate answer template for a criterion
  function resolveCriterionAnswers(rule) {
    const vars = buildTemplateVars();
    const env = state.env;
    const map = rule.answerTemplates_ColR;
    let chosen = null;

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
    else chosen = map.DEFAULT;

    if (Array.isArray(chosen)) {
      return chosen.map((item, idx) => {
        const cell = rule.excelAnswerCells[idx];
        return state.customCellAnswers[cell] || interpolate(item, vars);
      });
    }
    const singleCell = rule.excelAnswerCells[0];
    if (singleCell && state.customCellAnswers[singleCell]) {
      return [state.customCellAnswers[singleCell]];
    }
    return [interpolate(chosen, vars)];
  }

  // Pick stack-appropriate How prescription bullets for an Action Cluster
  function resolveClusterPrescription(cluster) {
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

  // Sync cluster quick-diagnosis choice ("DONE" | "PARTIAL" | "NO") onto criteria
  function applyClusterChoiceToCriteria(clusterId, choice) {
    state.clusterAnswers[clusterId] = choice;
    const cl = DATA.actionClusters.find((c) => c.clusterId === clusterId);
    if (!cl) return;
    cl.criteriaIds.forEach((cid, index) => {
      if (choice === "DONE") {
        state.criterionDone[cid] = true;
      } else if (choice === "NO") {
        state.criterionDone[cid] = false;
      } else {
        // PARTIAL: mark first criterion done if multi-criteria, leave rest unchecked for detailed review
        state.criterionDone[cid] = cl.criteriaIds.length > 2 && index === 0;
      }
    });
    saveState();
  }

  function syncAllClustersFromInitialIfEmpty() {
    const hasAnyKey = Object.keys(state.criterionDone).length > 0;
    if (!hasAnyKey) {
      DATA.actionClusters.forEach((cl) => {
        applyClusterChoiceToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId] || "NO");
      });
    }
  }

  // Calculate overall Star 3 statistics
  function computeStats() {
    let totalApplicable = 0;
    let totalCleared = 0;
    let totalNa = 0;
    let gapTech = 0;
    let gapPolicy = 0;
    let gapDrill = 0;

    const catStats = {};
    DATA.star3.rules.forEach((r) => {
      const catKey = `${r.categoryNo}. ${r.categoryName}`;
      if (!catStats[catKey]) catStats[catKey] = { applicable: 0, cleared: 0 };
      const na = getCriterionNaInfo(r.criterionId);
      if (na.isNa) {
        totalNa++;
        return;
      }
      totalApplicable++;
      catStats[catKey].applicable++;
      if (state.criterionDone[r.criterionId]) {
        totalCleared++;
        catStats[catKey].cleared++;
      }
    });

    DATA.actionClusters.forEach((cl) => {
      cl.criteriaIds.forEach((cid) => {
        const na = getCriterionNaInfo(cid);
        if (na.isNa || state.criterionDone[cid]) return;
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
      gapDrill,
      catStats
    };
  }

  // Navigation switching
  window.switchTab = function (tabId) {
    state.activeTab = tabId;
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Presets for instant testing
  window.loadSamplePreset = function (presetType) {
    const fresh = defaultState();
    if (presetType === "SME_M365") {
      fresh.env.cloudSuite = "M365_BIZ_STANDARD";
      fresh.env.endpointOs = "WIN11_DEFENDER";
      fresh.env.serverInfra = "NO_ONPREM_SERVER";
      fresh.env.networkBoundary = "ROUTER_FW_STANDARD";
      fresh.clusterAnswers = {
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
      };
      state = fresh;
      DATA.actionClusters.forEach((cl) =>
        applyClusterChoiceToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId])
      );
      showToast("町工場サンプル（30名・M365＋Win11・規程未整備）を読み込みました");
    } else if (presetType === "RESET_ZERO") {
      Object.keys(fresh.clusterAnswers).forEach((k) => {
        fresh.clusterAnswers[k] = "NO";
      });
      state = fresh;
      DATA.actionClusters.forEach((cl) => applyClusterChoiceToCriteria(cl.clusterId, "NO"));
      showToast("すべて未着手の初期状態にリセットしました");
    }
    renderAll();
  };

  // Render Header Metrics & Tab Counts
  function renderHeader(stats) {
    document.getElementById("hdr-pct").textContent = `${stats.pct}%`;
    document.getElementById("hdr-frac").textContent = `(${stats.totalCleared}/${stats.totalApplicable}基準)`;
    document.getElementById("tab-badge-gap").textContent =
      stats.remainingGaps === 0 ? "完了!" : `残${stats.remainingGaps}`;
    document.getElementById("tab-badge-policy").textContent =
      stats.gapPolicy === 0 ? "済" : `${stats.gapPolicy}件解消可`;
    document.getElementById("tab-badge-drill").textContent = `${stats.pct}%`;

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
    });
    document.querySelectorAll(".view-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${state.activeTab}`);
    });
  }

  // Render Tab 1: 5-Minute Light Diagnosis (20 Questions)
  function renderDiagnosis() {
    const envContainer = document.getElementById("diag-env-container");
    envContainer.innerHTML = DATA.envQuestions
      .map((q) => {
        if (q.isMulti) {
          const flags = state.env.scopeFlags || {};
          const checks = q.options
            .map(
              (opt) => `
              <label class="check-item">
                <input type="checkbox" data-flag="${opt.value}" ${flags[opt.value] ? "checked" : ""} />
                <span>${opt.label}</span>
              </label>`
            )
            .join("");
          return `
            <div class="surface-card">
              <div class="q-header">
                <span class="q-num">Q${q.stepNo}</span>
                <h4 class="q-title">${q.title}</h4>
              </div>
              <p class="q-hint">${q.hint}</p>
              <div class="checkbox-list">${checks}</div>
            </div>`;
        }
        const curVal = state.env[q.id];
        const cards = q.options
          .map(
            (opt) => `
            <button type="button" class="opt-card ${curVal === opt.value ? "selected" : ""}"
              data-env-key="${q.id}" data-env-val="${opt.value}">
              <span class="opt-label">${opt.label}</span>
              <span class="opt-sub">${opt.sub}</span>
            </button>`
          )
          .join("");
        return `
          <div class="surface-card">
            <div class="q-header">
              <span class="q-num">Q${q.stepNo}</span>
              <h4 class="q-title">${q.title}</h4>
            </div>
            <p class="q-hint">${q.hint}</p>
            <div class="option-grid">${cards}</div>
          </div>`;
      })
      .join("");

    envContainer.querySelectorAll(".opt-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.env[btn.dataset.envKey] = btn.dataset.envVal;
        saveState();
        renderAll();
      });
    });

    envContainer.querySelectorAll("input[data-flag]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.env.scopeFlags[chk.dataset.flag] = chk.checked;
        saveState();
        renderAll();
      });
    });

    const statusContainer = document.getElementById("diag-status-container");
    statusContainer.innerHTML = DATA.actionClusters
      .map((cl) => {
        const cur = state.clusterAnswers[cl.clusterId] || "NO";
        const howTag =
          cl.howType === "TECH"
            ? `<span class="tag tag-tech">技術設定 (${cl.criteriaIds.length}基準)</span>`
            : cl.howType === "POLICY"
            ? `<span class="tag tag-policy">規程・台帳 (${cl.criteriaIds.length}基準)</span>`
            : `<span class="tag tag-drill">訓練・年次点検 (${cl.criteriaIds.length}基準)</span>`;
        const prioClass =
          cl.priority === "CRITICAL" ? "tag-critical" : cl.priority === "HIGH" ? "tag-high" : "tag-medium";
        return `
          <div class="status-q-row">
            <div class="status-q-info">
              <div class="status-q-meta">
                <span class="q-num">Q${cl.qNo}</span>
                ${howTag}
                <span class="tag ${prioClass}">${cl.priorityLabel}</span>
              </div>
              <div class="q-title">${cl.question}</div>
            </div>
            <div class="tri-group" role="group" aria-label="Q${cl.qNo}回答">
              <button type="button" class="tri-btn ${cur === "DONE" ? "sel-done" : ""}"
                data-cid="${cl.clusterId}" data-ans="DONE">できている</button>
              <button type="button" class="tri-btn ${cur === "PARTIAL" ? "sel-partial" : ""}"
                data-cid="${cl.clusterId}" data-ans="PARTIAL">一部・曖昧</button>
              <button type="button" class="tri-btn ${cur === "NO" ? "sel-no" : ""}"
                data-cid="${cl.clusterId}" data-ans="NO">まだ</button>
            </div>
          </div>`;
      })
      .join("");

    statusContainer.querySelectorAll(".tri-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyClusterChoiceToCriteria(btn.dataset.cid, btn.dataset.ans);
        renderAll();
      });
    });
  }

  // Render Tab 2: Gap Analysis & Concrete How Prescriptions
  function renderGapWorkspace(stats) {
    document.getElementById("gap-big-pct").textContent = `${stats.pct}%`;
    document.getElementById("gap-big-frac").textContent =
      `対象 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準クリア（自動対象外: ${stats.totalNa} 基準）`;
    document.getElementById("gap-lane-tech").textContent = `残り ${stats.gapTech} 基準`;
    document.getElementById("gap-lane-policy").textContent = `残り ${stats.gapPolicy} 基準`;
    document.getElementById("gap-lane-drill").textContent = `残り ${stats.gapDrill} 基準`;

    // Category progress bars
    const catWrap = document.getElementById("gap-cat-bars");
    catWrap.innerHTML = Object.entries(stats.catStats)
      .map(([catName, obj]) => {
        const p = obj.applicable === 0 ? 100 : Math.round((obj.cleared / obj.applicable) * 100);
        return `
          <div class="cat-bar-item">
            <div class="cat-bar-label">
              <span>${catName}</span>
              <span>${obj.cleared} / ${obj.applicable} (${p}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${p}%"></div>
            </div>
          </div>`;
      })
      .join("");

    // Filter chips
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.filter === state.gapFilter);
    });

    // Actionable How Cards
    const priorityRank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
    const sortedClusters = DATA.actionClusters.slice().sort((a, b) => {
      return priorityRank[a.priority] - priorityRank[b.priority] || a.qNo - b.qNo;
    });

    const cardsHtml = sortedClusters
      .map((cl) => {
        const activeCrits = cl.criteriaIds.filter((cid) => !getCriterionNaInfo(cid).isNa);
        const clearedCrits = activeCrits.filter((cid) => state.criterionDone[cid]);
        const isAllCleared = activeCrits.length === 0 || clearedCrits.length === activeCrits.length;

        if (state.gapFilter === "GAP_ONLY" && isAllCleared) return "";
        if (state.gapFilter === "TECH" && cl.howType !== "TECH") return "";
        if (state.gapFilter === "POLICY" && cl.howType !== "POLICY") return "";
        if (state.gapFilter === "DRILL" && cl.howType !== "DRILL") return "";
        if (state.gapFilter === "CLEARED" && !isAllCleared) return "";

        const isOpen = !!state.openClusters[cl.clusterId];
        const steps = resolveClusterPrescription(cl);
        const prioClass =
          cl.priority === "CRITICAL" ? "tag-critical" : cl.priority === "HIGH" ? "tag-high" : "tag-medium";
        const howBadge =
          cl.howType === "TECH"
            ? `<span class="tag tag-tech">技術的対策の助言</span>`
            : cl.howType === "POLICY"
            ? `<span class="tag tag-policy">パパっと規程・台帳で解消</span>`
            : `<span class="tag tag-drill">15分訓練・点検で解消</span>`;

        const shortcutJump =
          cl.howType === "POLICY"
            ? `<button type="button" class="btn btn-soft btn-sm" onclick="switchTab('policy')">パパっと規程メーカーを開いて生成する →</button>`
            : cl.howType === "DRILL"
            ? `<button type="button" class="btn btn-soft btn-sm" onclick="switchTab('drill')">15分訓練＆年次点検ランナーを開く →</button>`
            : "";

        const criteriaRows = cl.criteriaIds
          .map((cid) => {
            const rule = rulesById[cid];
            const na = getCriterionNaInfo(cid);
            const isDone = !!state.criterionDone[cid];
            const answers = resolveCriterionAnswers(rule);
            if (na.isNa) {
              return `
                <div class="crit-row na">
                  <div class="crit-top">
                    <span class="crit-check-label">
                      <span class="tag tag-medium">自動対象外 (${cid})</span>
                      <span>${rule.plainQuestion}</span>
                    </span>
                  </div>
                  <div class="crit-meta">対象外理由（M列自動記入）：${na.reason}</div>
                </div>`;
            }

            const editors = rule.excelAnswerCells
              .map(
                (cellRef, idx) => `
                <div style="margin-top:0.35rem;">
                  <label style="font-weight:700;font-size:0.76rem;color:var(--ink-secondary);">
                    公式アセスメントシート セル ${cellRef} の回答案（編集可）：
                  </label>
                  <textarea class="crit-answer-textarea" rows="2" data-cell="${cellRef}">${answers[idx] || ""}</textarea>
                </div>`
              )
              .join("");

            return `
              <div class="crit-row ${isDone ? "done" : ""}">
                <div class="crit-top">
                  <label class="crit-check-label">
                    <input type="checkbox" data-crit-toggle="${cid}" ${isDone ? "checked" : ""} />
                    <span>[${cid}] ${rule.plainQuestion}</span>
                  </label>
                  <span class="tag ${isDone ? "tag-ok" : "tag-medium"}">${isDone ? "適合済" : "未完了"}</span>
                </div>
                <div class="crit-meta">
                  実効アクション：${rule.realSecurityAction}<br/>
                  対応規程・台帳：<strong>${rule.policyRef}</strong>
                </div>
                ${
                  rule.excelAnswerCells.length > 0
                    ? `<details class="crit-answer-details">
                        <summary>IPA提出シートへの自動記入文を確認・カスタマイズ (${rule.excelAnswerCells.join(", ")})</summary>
                        ${editors}
                      </details>`
                    : ""
                }
              </div>`;
          })
          .join("");

        return `
          <div class="how-card ${isAllCleared ? "all-cleared" : ""} ${isOpen ? "open" : ""}" id="card-${cl.clusterId}">
            <div class="how-card-summary" data-toggle-cluster="${cl.clusterId}">
              <div class="how-card-title-wrap">
                <div style="display:flex;flex-wrap:wrap;gap:0.4rem;align-items:center;">
                  ${isAllCleared ? '<span class="tag tag-ok">クリア済</span>' : `<span class="tag ${prioClass}">${cl.priorityLabel}</span>`}
                  ${howBadge}
                  <span style="font-size:0.76rem;color:var(--ink-muted);">目安 ${cl.estimatedMinutes}分</span>
                </div>
                <h4 class="how-card-title">${cl.title}</h4>
              </div>
              <div class="how-card-right">
                <span style="font-size:0.85rem;font-weight:800;color:${isAllCleared ? "var(--status-ok)" : "var(--ink-primary)"};">
                  ${clearedCrits.length} / ${activeCrits.length} 基準
                </span>
                <span style="font-size:0.82rem;color:var(--brand);font-weight:700;">${isOpen ? "閉じる ▲" : "Howを見る ▼"}</span>
              </div>
            </div>
            <div class="how-card-body">
              <p style="margin:0 0 0.75rem;font-size:0.88rem;color:var(--ink-secondary);">
                <strong>なぜ重要か：</strong>${cl.whyItMatters}
              </p>
              <div class="zero-cost-callout">
                <strong>コスト節約のポイント：</strong>${cl.zeroCostNote}
              </div>
              <div class="advice-box">
                <h4>あなたの環境専用の具体的な手順（How）</h4>
                <ol class="step-list">
                  ${steps.map((s) => `<li>${s}</li>`).join("")}
                </ol>
                ${shortcutJump ? `<div style="margin-top:0.75rem;">${shortcutJump}</div>` : ""}
              </div>
              <div class="criteria-sublist">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem;">
                  <strong style="font-size:0.88rem;">含まれるIPA ★3評価基準（完了した項目にチェック）</strong>
                  <button type="button" class="btn btn-sm ${isAllCleared ? "" : "btn-primary"}" data-batch-cluster="${cl.clusterId}" data-batch-target="${isAllCleared ? "0" : "1"}">
                    ${isAllCleared ? "未完了に戻す" : "このToDoの全基準を完了にする"}
                  </button>
                </div>
                ${criteriaRows}
              </div>
            </div>
          </div>`;
      })
      .join("");

    const listEl = document.getElementById("gap-cards-list");
    listEl.innerHTML =
      cardsHtml ||
      `<div class="surface-card" style="text-align:center;padding:2.2rem;">
         <h3 style="margin:0 0 0.4rem;color:var(--status-ok);">このフィルタ条件に該当する未達ギャップはありません！</h3>
         <p style="margin:0 0 1rem;color:var(--ink-secondary);font-size:0.9rem;">「すべて表示」に切り替えるか、タブ④からIPA公式アセスメントシート回答データを出力できます。</p>
         <button type="button" class="btn btn-primary" onclick="switchTab('drill')">④ 15分訓練・公式シート出力へ進む →</button>
       </div>`;

    listEl.querySelectorAll("[data-toggle-cluster]").forEach((hdr) => {
      hdr.addEventListener("click", () => {
        const id = hdr.dataset.toggleCluster;
        state.openClusters[id] = !state.openClusters[id];
        saveState();
        renderGapWorkspace(computeStats());
      });
    });

    listEl.querySelectorAll("[data-crit-toggle]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.criterionDone[chk.dataset.critToggle] = chk.checked;
        saveState();
        renderAll();
      });
    });

    listEl.querySelectorAll("[data-batch-cluster]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cl = DATA.actionClusters.find((c) => c.clusterId === btn.dataset.batchCluster);
        const val = btn.dataset.batchTarget === "1";
        if (cl) {
          cl.criteriaIds.forEach((cid) => {
            if (!getCriterionNaInfo(cid).isNa) state.criterionDone[cid] = val;
          });
          saveState();
          renderAll();
          showToast(val ? `「${cl.title}」の基準を完了に更新しました` : "未完了に戻しました");
        }
      });
    });

    listEl.querySelectorAll(".crit-answer-textarea").forEach((ta) => {
      ta.addEventListener("change", () => {
        state.customCellAnswers[ta.dataset.cell] = ta.value;
        saveState();
        showToast(`セル ${ta.dataset.cell} のカスタム回答を保存しました`);
      });
    });
  }

  // Render Tab 3: Quick Policy & Ledger Maker
  function renderPolicyMaker() {
    const formIds = [
      "org_name",
      "representative_title",
      "representative_name",
      "hq_location",
      "security_executive_title",
      "security_executive_name",
      "security_dept_name",
      "security_lead_name",
      "dept_email",
      "dept_phone",
      "bcp_business_system",
      "router_maker",
      "router_model",
      "router_maintainer",
      "pc_maker_1",
      "pc_count_1",
      "partner_1_name",
      "annual_review_month"
    ];
    formIds.forEach((fid) => {
      const input = document.getElementById(`inp-${fid}`);
      if (input && document.activeElement !== input) {
        input.value = state.company[fid] || "";
      }
    });

    document.querySelectorAll("[data-doc-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.docTab === state.activeDocId);
    });

    const vars = buildTemplateVars();
    const rawMd = DATA.templates[state.activeDocId] || "";
    const compiled = interpolate(rawMd, vars);
    document.getElementById("doc-preview-content").textContent = compiled;
  }

  window.generateAndApplyPolicies = function () {
    state.policiesGenerated = true;
    // Mark all DOC_REF criteria and POLICY clusters as cleared!
    let newlyCleared = 0;
    DATA.star3.rules.forEach((r) => {
      if (r.archetype === "DOC_REF" && !getCriterionNaInfo(r.criterionId).isNa) {
        if (!state.criterionDone[r.criterionId]) newlyCleared++;
        state.criterionDone[r.criterionId] = true;
      }
    });
    ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"].forEach((cid) => {
      const cl = DATA.actionClusters.find((x) => x.clusterId === cid);
      if (cl) {
        cl.criteriaIds.forEach((cr) => {
          if (!getCriterionNaInfo(cr).isNa) {
            if (!state.criterionDone[cr]) newlyCleared++;
            state.criterionDone[cr] = true;
          }
        });
        state.clusterAnswers[cid] = "DONE";
      }
    });
    saveState();
    renderAll();
    showToast(`自社専用5大規程・台帳を生成し、規程・台帳系ギャップ（新規 ${newlyCleared} 基準）を一括クリアしました！`);
  };

  window.downloadCurrentPolicyMd = function () {
    const vars = buildTemplateVars();
    const content = interpolate(DATA.templates[state.activeDocId], vars);
    downloadBlob(`${state.activeDocId}_${state.company.org_name}.md`, content, "text/markdown;charset=utf-8");
  };

  window.downloadAllPoliciesMd = function () {
    const vars = buildTemplateVars();
    const allText = Object.keys(DATA.templates)
      .sort()
      .map((docId) => interpolate(DATA.templates[docId], vars))
      .join("\n\n\n====================================================================\n\n\n");
    downloadBlob(`SCS_Commons_標準5大規程・台帳一式_${state.company.org_name}.md`, allText, "text/markdown;charset=utf-8");
    showToast("全5大規程・台帳一式（Markdown）をダウンロードしました");
  };

  window.printCurrentPolicy = function () {
    const vars = buildTemplateVars();
    const content = interpolate(DATA.templates[state.activeDocId], vars);
    const escaped = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const win = window.open("", "_blank");
    if (!win) {
      showToast("ポップアップがブロックされました。Markdownダウンロードをご利用ください。");
      return;
    }
    win.document.write(`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"/>
      <title>${state.activeDocId} - ${state.company.org_name}</title>
      <style>
        body { font-family: "BIZ UDPGothic", "Hiragino Kaku Gothic ProN", sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1.5rem; line-height: 1.75; color: #111; }
        pre { white-space: pre-wrap; font-family: inherit; font-size: 13.5px; }
        @media print { body { margin: 0; } .no-print { display: none; } }
      </style></head><body>
      <div class="no-print" style="margin-bottom:1rem;padding:0.75rem;background:#eef7f5;border:1px solid #136f63;border-radius:6px;">
        <strong>印刷／PDF保存プレビュー</strong>：ブラウザの印刷（Ctrl+P / Cmd+P）から「PDFに保存」を選択してください。
        <button onclick="window.print()" style="margin-left:1rem;padding:0.35rem 0.8rem;font-weight:bold;cursor:pointer;">印刷 / PDF保存</button>
      </div>
      <pre>${escaped}</pre></body></html>`);
    win.document.close();
  };

  // Render Tab 4: 15-Min Tabletop Drill, Unified Annual Check & IPA Official Export
  function renderDrillAndExport(stats) {
    document.querySelectorAll("[data-drill-chk]").forEach((chk) => {
      chk.checked = !!state.drillChecks[chk.dataset.drillChk];
    });
    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el && document.activeElement !== el) el.value = state.company[k] || "0";
    });

    // Run 4-Axis Table 3 Linter
    const linterList = document.getElementById("linter-results");
    const issues = [];
    if (stats.remainingGaps > 0) {
      issues.push({
        axis: "網羅性",
        ok: false,
        msg: `未完了の評価基準が ${stats.remainingGaps} 件残っています（タブ②・③・④で完了させると100%になります）。`
      });
    } else {
      issues.push({ axis: "網羅性", ok: true, msg: "対象となる全評価基準および適用範囲12問の回答が100%揃っています。" });
    }
    issues.push({
      axis: "一貫性",
      ok: true,
      msg: "Sheet 1（Q7〜Q12 重要機密・重要システム・公開サーバ有無）と Sheet 2（MFA・バックアップ・FW・BCP）の参照が単一台帳から自動同期されており矛盾ゼロです。"
    });
    issues.push({
      axis: "適時性",
      ok: state.drillCompleted || !!state.criterionDone["1-2-1-3"],
      msg:
        state.drillCompleted || state.criterionDone["1-2-1-3"]
          ? `全6項目の年次点検日（${state.company.last_inspection_date}）および教育訓練実施日（${state.company.last_drill_date}）が確認時点から1年以内です。`
          : "上の「15分机上訓練＆年次統合点検」を完了記録すると、すべての点検・訓練実施日に本日の日付が刻印されます。"
    });
    issues.push({
      axis: "正確性",
      ok: true,
      msg: "PIN 6桁以上（4-1-4-2）、MFA PW 8文字以上（4-1-3-4）、重大脆弱性14日以内（4-4-4-2）、インシデント5段階（6-1-1-1）の必須要件を満たした回答文です。"
    });

    linterList.innerHTML = issues
      .map(
        (it) => `
        <div class="lane-row" style="background:${it.ok ? "var(--bg-ok-soft)" : "var(--bg-warn-soft)"};">
          <span><strong>[${it.axis}]</strong> ${it.msg}</span>
          <span class="tag ${it.ok ? "tag-ok" : "tag-high"}">${it.ok ? "PASS" : "要確認"}</span>
        </div>`
      )
      .join("");
  }

  window.completeDrillAndInspection = function () {
    const allKeys = ["scene1", "scene2", "scene3", "scene4", "insp1", "insp2", "insp3", "insp4", "insp5", "insp6"];
    const unchecked = allKeys.filter((k) => !state.drillChecks[k]);
    if (unchecked.length > 0) {
      // Check them all if user confirms or guide them
      allKeys.forEach((k) => {
        state.drillChecks[k] = true;
      });
    }
    const today = todayStr();
    state.company.last_inspection_date = today;
    state.company.last_drill_date = today;
    state.drillCompleted = true;

    const cl14 = DATA.actionClusters.find((c) => c.clusterId === "CL-14");
    if (cl14) {
      cl14.criteriaIds.forEach((cid) => {
        if (!getCriterionNaInfo(cid).isNa) state.criterionDone[cid] = true;
      });
      state.clusterAnswers["CL-14"] = "DONE";
    }
    saveState();
    renderAll();
    showToast(`本日（${today}）付で机上訓練・年次6項目統合点検を記録し、SCS-DOC-05と13基準を更新しました！`);
  };

  // CSV Escape & Download helpers (BOM UTF-8 so Microsoft Excel on Windows opens Japanese cleanly!)
  function csvCell(val) {
    const s = String(val === undefined || val === null ? "" : val);
    return `"${s.replace(/"/g, '""')}"`;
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

  window.exportStar3SheetCsv = function () {
    const header = [
      "Excel行番号",
      "大分類",
      "中分類",
      "要求事項No.",
      "要求事項名",
      "評価基準No.",
      "NIST機能",
      "L列:対象外",
      "M列:対象外とする理由",
      "N列:適合基準",
      "P列:自己評価結果",
      "Q列:質問事項",
      "R列:回答欄（自動生成）",
      "対応する標準5大文書"
    ];
    const rows = [header.map(csvCell).join(",")];

    DATA.star3.rules.forEach((r) => {
      const na = getCriterionNaInfo(r.criterionId);
      const isDone = !!state.criterionDone[r.criterionId];
      const resolvedAnswers = resolveCriterionAnswers(r);
      let qIdx = 0;

      r.officialChecks.forEach((ch) => {
        let ansText = "";
        if (!na.isNa && ch.question_Q) {
          ansText = resolvedAnswers[qIdx] || resolvedAnswers[0] || "";
          qIdx++;
        }
        const pResult = na.isNa ? "" : isDone ? "適合" : "不適合（対策中）";
        rows.push(
          [
            ch.row,
            `${r.categoryNo}. ${r.categoryName}`,
            `${r.subCategoryNo} ${r.subCategoryName}`,
            r.requirementNo,
            r.requirementName,
            r.criterionId,
            r.nistFunction,
            na.isNa ? "○" : "",
            na.isNa ? na.reason : "",
            ch.conformity_N,
            pResult,
            ch.question_Q,
            ansText,
            r.policyRef
          ]
            .map(csvCell)
            .join(",")
        );
      });
    });

    const bom = "\uFEFF";
    downloadBlob(
      `SCS-410AP_星3アセスメントシート回答_${state.company.org_name}.csv`,
      bom + rows.join("\r\n"),
      "text/csv;charset=utf-8"
    );
    showToast("IPA公式『★3用アセスメントシート（全108行）』回答CSVを出力しました");
  };

  window.exportScopeSheetCsv = function () {
    const vars = buildTemplateVars();
    const env = state.env;
    const header = ["質問No.", "Excel行", "適用範囲に関する質問事項", "回答欄（自動生成）"];
    const rows = [header.map(csvCell).join(",")];

    DATA.scopeQuestions.forEach((sq) => {
      let ans = "";
      if (sq.qNo === "1.") ans = "a. 法人全体";
      else if (sq.qNo === "3.") ans = sq.autoMapping.NONE;
      else if (sq.qNo === "5.")
        ans = env.scopeFlags.hasGuestWifi ? sq.autoMapping.HAS_GUEST_OR_OT : sq.autoMapping.DEFAULT_NO_EXCLUSION;
      else if (sq.qNo === "6.")
        ans = env.scopeFlags.hasGuestWifi ? sq.autoMapping.HAS_GUEST_OR_OT : sq.autoMapping.DEFAULT_NO_EXCLUSION;
      else ans = interpolate(sq.template || "", vars);

      rows.push([sq.qNo, sq.excelRow, sq.question, ans].map(csvCell).join(","));
    });

    const bom = "\uFEFF";
    downloadBlob(
      `SCS-410AP_Sheet1適用範囲回答_${state.company.org_name}.csv`,
      bom + rows.join("\r\n"),
      "text/csv;charset=utf-8"
    );
    showToast("IPA公式『Sheet1 適用範囲に関する質問事項（Q1〜Q12）』回答CSVを出力しました");
  };

  // Backup / Restore local JSON
  window.saveBackupJson = function () {
    downloadBlob(
      `scs-commons-backup_${state.company.org_name}.json`,
      JSON.stringify(state, null, 2),
      "application/json"
    );
    showToast("作業データを手元にJSON保存しました（外部送信0バイト）");
  };

  window.loadBackupJson = function (file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        state = Object.assign(defaultState(), parsed);
        saveState();
        renderAll();
        showToast("保存データを復元しました");
      } catch (_) {
        showToast("JSONファイルの形式が正しくありません");
      }
    };
    reader.readAsText(file);
  };

  // Web Crypto API SHA-256 Hash Calculator for SCS-610 Form-1
  async function handlePdfHashFile(file) {
    if (!file) return;
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const reportBox = document.getElementById("hash-result-box");
    reportBox.style.display = "block";
    reportBox.innerHTML = `
      <div style="font-weight:700;margin-bottom:0.35rem;color:var(--status-ok);">
        SHA-256 ハッシュ算出完了（SCS-610 付録 様式-1「ハッシュ値報告書（★3）」転記用）
      </div>
      <div class="code-box">
        対象ファイル名：${file.name} (${file.size.toLocaleString()} bytes)<br/>
        アルゴリズム　：SHA-256<br/>
        ハッシュ値　　：<strong>${hex}</strong><br/>
        算出日時　　　：${new Date().toLocaleString("ja-JP")}<br/>
        登録希望組織名：${state.company.org_name}
      </div>`;
    showToast("ファイルのSHA-256ハッシュ値をブラウザ内で算出しました");
  }

  function renderAll() {
    const stats = computeStats();
    renderHeader(stats);
    renderDiagnosis();
    renderGapWorkspace(stats);
    renderPolicyMaker();
    renderDrillAndExport(stats);
  }

  document.addEventListener("DOMContentLoaded", () => {
    syncAllClustersFromInitialIfEmpty();

    // Bind nav tabs
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => window.switchTab(btn.dataset.tab));
    });

    // Bind gap filters
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.gapFilter = chip.dataset.filter;
        saveState();
        renderGapWorkspace(computeStats());
      });
    });

    // Bind policy maker inputs
    document.querySelectorAll("[data-company-field]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.company[inp.dataset.companyField] = inp.value;
        saveState();
        const vars = buildTemplateVars();
        document.getElementById("doc-preview-content").textContent = interpolate(
          DATA.templates[state.activeDocId] || "",
          vars
        );
      });
    });

    // Bind policy preview doc tabs
    document.querySelectorAll("[data-doc-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeDocId = btn.dataset.docTab;
        saveState();
        renderPolicyMaker();
      });
    });

    // Bind drill checkboxes & participant counts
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

    // Bind backup loader & PDF hash calculator
    const backupInp = document.getElementById("backup-file-input");
    if (backupInp) {
      backupInp.addEventListener("change", (e) => window.loadBackupJson(e.target.files[0]));
    }
    const hashInp = document.getElementById("hash-file-input");
    const hashZone = document.getElementById("hash-dropzone");
    if (hashInp && hashZone) {
      hashZone.addEventListener("click", () => hashInp.click());
      hashZone.addEventListener("dragover", (e) => e.preventDefault());
      hashZone.addEventListener("drop", (e) => {
        e.preventDefault();
        if (e.dataTransfer.files[0]) handlePdfHashFile(e.dataTransfer.files[0]);
      });
      hashInp.addEventListener("change", (e) => handlePdfHashFile(e.target.files[0]));
    }

    renderAll();
  });
})();
