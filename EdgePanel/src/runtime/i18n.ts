import dayjs from "dayjs";

import enUSMessages from "../locales/en-US.ts";
import zhCNMessages from "../locales/zh-CN.ts";
import zhTWMessages from "../locales/zh-TW.ts";

export const UMI_LOCALE_STORAGE_KEY = "umi_locale";

export const SUPPORTED_PANEL_LOCALES = ["zh-CN", "zh-TW", "en-US"] as const;

export type SupportedPanelLocale = (typeof SUPPORTED_PANEL_LOCALES)[number];

const LOCALE_LABELS: Record<SupportedPanelLocale, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  "en-US": "English",
};

const DAYJS_LOCALE_MAP: Record<SupportedPanelLocale, string> = {
  "zh-CN": "zh-cn",
  "zh-TW": "zh-tw",
  "en-US": "en",
};

type LocaleMessages = Record<string, string>;

const LOCALE_MESSAGES: Record<SupportedPanelLocale, LocaleMessages> = {
  "zh-CN": zhCNMessages,
  "zh-TW": zhTWMessages,
  "en-US": enUSMessages,
};

const LEGACY_TEXT_IDS: Record<string, string> = {
  创建网站: "page.createServer",
  网站设置: "page.serverSettings",
  网站看板: "page.serverDashboard",
  编辑缓存策略: "page.editCachePolicy",
  刷新缓存: "page.refreshCache",
  修改指标: "page.editMetric",
  WAF策略设置: "page.wafPolicySettings",
  IP列表: "page.ipList",
  创建集群: "page.createCluster",
  添加节点: "page.addNode",
  创建SSH认证: "page.createSSHGrant",
  SSH认证详情: "page.sshGrantDetails",
  终端: "page.monitorTerminal",
  终端详情: "page.monitorTerminalDetails",
  DNS域名管理: "page.dnsDomainManagement",
  接收人: "page.recipients",
  接收人分组: "page.recipientGroups",
  媒介: "page.media",
  发送记录: "page.sendLogs",
  任务队列: "page.taskQueue",
  统计: "metric.stats",
  分组: "monitor.groups",
  设置: "monitor.settings",
  黑名单: "ipList.black",
  白名单: "ipList.white",
  预热缓存: "cacheTask.fetch",
  所有任务: "cacheTask.all",
  用户系统设置: "settings.userUi",
  网站: "entity.server",
  集群: "entity.cluster",
  节点: "entity.node",
  DNS服务商: "entity.dnsProvider",
  指标: "entity.metric",
  未知: "common.unknown",
  未知任务: "task.unknown",
  未知对象: "task.unknownTarget",
  成功: "status.success",
  失败: "status.failed",
  同步中: "status.syncing",
  "同步失败，未返回错误信息": "task.syncFailedWithoutDetails",
  删除IP名单: "task.deleteIpList",
  同步配置: "task.syncConfiguration",
  同步IP名单: "task.syncIpList",
  同步脚本: "task.syncScripts",
  同步L2节点: "task.syncL2Nodes",
  DDoS配置: "task.ddosConfiguration",
  用户网站状态: "task.userWebsiteStatus",
  同步节点版本: "task.syncNodeVersion",
  UAM策略: "task.uamPolicy",
  自定义页面: "task.customPage",
  CC防护策略: "task.ccPolicy",
  "HTTP/3配置": "task.http3Configuration",
  网络安全策略: "task.networkSecurityPolicy",
  WebP配置: "task.webpConfiguration",
  更新网站: "task.updateWebsites",
  同步扩展配置: "task.syncExtraConfiguration",
  TOA配置: "task.toaConfiguration",
  域名: "entity.domain",
  "同步集群 DNS 配置": "task.syncClusterDns",
  同步集群节点记录: "task.syncClusterNodeRecords",
  移除集群域名记录: "task.removeClusterDomainRecords",
  "同步节点 DNS 记录": "task.syncNodeDnsRecords",
  "同步网站 DNS 记录": "task.syncWebsiteDnsRecords",
  "同步域名 DNS 记录": "task.syncDomainDnsRecords",
  系统消息: "message.system",
  错误: "status.error",
  警告: "status.warning",
  信息: "status.info",
  健康检查失败: "message.healthCheckFailed",
  健康检查节点恢复: "message.healthCheckNodeUp",
  健康检查节点下线: "message.healthCheckNodeDown",
  健康检查: "message.healthCheck",
  节点离线: "message.nodeInactive",
  节点恢复在线: "message.nodeActive",
  节点状态: "message.nodeStatus",
  "集群 DNS 同步失败": "message.clusterDnsSyncFailed",
  "DNS 同步": "message.dnsSync",
  "SSL 证书即将过期": "message.sslCertExpiring",
  "SSL 证书续期失败": "message.sslCertRenewalFailed",
  "SSL 证书续期成功": "message.sslCertRenewalSucceeded",
  "SSL 证书": "message.sslCert",
  日志容量超限: "message.logCapacityOverflow",
  系统日志: "message.systemLog",
  网站域名审核通过: "message.domainReviewSucceeded",
  网站域名审核失败: "message.domainReviewFailed",
  网站域名等待审核: "message.domainReviewPending",
  域名审核: "message.domainReview",
  节点阈值触发: "message.nodeThresholdTriggered",
  节点阈值: "message.nodeThreshold",
  防火墙事件: "message.firewallEvent",
  安全事件: "message.securityEvent",
  "节点 IP 恢复": "message.nodeIpUp",
  "节点 IP 异常": "message.nodeIpDown",
  "节点 IP": "message.nodeIp",
  "DNS 节点离线": "message.dnsNodeInactive",
  "DNS 节点恢复在线": "message.dnsNodeActive",
  "DNS 节点": "message.dnsNode",
  监控节点离线: "message.monitorNodeInactive",
  监控节点恢复在线: "message.monitorNodeActive",
  区域监控: "message.regionalMonitoring",
  节点连通性异常: "message.nodeConnectivityFailed",
  节点连通性: "message.nodeConnectivity",
  节点调度状态变更: "message.nodeScheduleChanged",
  节点调度: "message.nodeSchedule",
  节点租期已结束: "message.nodeLeaseEnded",
  节点租期: "message.nodeLease",
  请求失败: "common.requestFailed",
  操作失败: "common.operationFailed",
  保存失败: "common.saveFailed",
  保存成功: "common.saveSucceeded",
  删除成功: "common.deleteSucceeded",
  删除失败: "common.deleteFailed",
  创建失败: "common.createFailed",
  创建成功: "common.createSucceeded",
  修改失败: "common.updateFailed",
  修改成功: "common.updateSucceeded",
  加载更多失败: "common.loadMoreFailed",
  同步失败: "common.syncFailed",
  测试失败: "common.testFailed",
  发送失败: "common.sendFailed",
  "操作已处理。": "common.operationProcessed",
  复制失败: "common.copyFailed",
  启动失败: "common.startFailed",
  停止失败: "common.stopFailed",
  安装失败: "common.installFailed",
  排序: "common.sort",
  启用: "common.enable",
  禁用: "common.disable",
  已启用: "common.enabled",
  已停用: "common.disabled",
  在线: "common.online",
  离线: "common.offline",
  处理中: "common.processing",
  已读: "common.read",
  未读: "common.unread",
  取消: "common.cancel",
  确定: "common.confirm",
  关闭: "common.close",
  保存: "common.save",
  添加: "common.add",
  编辑: "common.edit",
  修改: "common.edit",
  删除: "common.delete",
  重试: "common.retry",
  详情: "common.details",
  名称: "common.name",
  描述: "common.description",
  状态: "common.status",
  类型: "common.type",
  操作: "common.actions",
  关键词: "common.keyword",
  默认: "common.default",
  其他: "common.other",
  没有数据: "common.noData",
  没有设置: "common.notConfigured",
  未设置: "common.notSet",
  是: "common.yes",
  否: "common.no",
  级别: "common.level",
  区域: "common.region",
  时间: "common.time",
  时间范围: "common.timeRange",
  创建时间: "common.createdAt",
  触发时间: "common.triggeredAt",
  值: "common.value",
  端口: "common.port",
  协议: "common.protocol",
  IP地址: "common.ipAddress",
  集群名称: "common.clusterName",
  节点名称: "common.nodeName",
  网站名称: "common.websiteName",
  分组名称: "common.groupName",
  请填写条件参数和操作符: "validation.conditionRequired",
  请输入用户名: "login.usernameRequired",
  请输入密码: "login.passwordRequired",
  未知错误: "login.unknownError",
  "请求出错，请稍后重试": "login.requestFailed",
  "请确认以下操作后继续。": "ai.confirmAction",
  访问日志: "menu.servers.accessLogs",
  网站分组: "menu.servers.groups",
  证书管理: "menu.servers.certs",
  集群看板: "page.clusterDashboard",
  集群设置: "page.clusterSettings",
  节点列表: "menu.clusters.nodes",
  节点看板: "page.nodeDashboard",
  节点详情: "page.nodeDetails",
  运行日志: "page.nodeLogs",
  安装节点: "page.installNode",
  节点设置: "page.nodeSettings",
  管理界面设置: "page.adminUiSettings",
  安全设置: "page.securitySettings",
  检查更新: "page.updateSettings",
  API节点: "page.apiNodes",
  "IP 库": "page.ipLibrary",
  IP库: "page.ipLibrary",
  IP庫: "page.ipLibrary",
  日志数据库: "page.logDatabase",
  数据库清理: "page.databaseCleanup",
  "AI Agent": "page.aiAgent",
};

export function normalizePanelLocale(locale?: string): SupportedPanelLocale {
  const normalizedLocale = locale?.trim().replace(/_/g, "-").toLowerCase();
  const supportedLocale = SUPPORTED_PANEL_LOCALES.find((supported) => supported.toLowerCase() === normalizedLocale);
  if (supportedLocale) {
    return supportedLocale;
  }

  if (normalizedLocale?.startsWith("zh")) {
    const subtags = normalizedLocale.split("-");
    if (subtags.includes("hans")) {
      return "zh-CN";
    }
    if (subtags.some((subtag) => ["hant", "tw", "hk", "mo"].includes(subtag))) {
      return "zh-TW";
    }
    return "zh-CN";
  }

  return "en-US";
}

export function readBootPanelLocale(storedLocale?: string | null, browserLanguages: readonly string[] = []): SupportedPanelLocale {
  if (storedLocale && SUPPORTED_PANEL_LOCALES.includes(storedLocale as SupportedPanelLocale)) {
    return storedLocale as SupportedPanelLocale;
  }

  for (const language of browserLanguages) {
    const normalizedLanguage = language.trim().toLowerCase();
    if (normalizedLanguage.startsWith("zh")) {
      return normalizePanelLocale(language);
    }
    if (normalizedLanguage === "en" || normalizedLanguage.startsWith("en-") || normalizedLanguage.startsWith("en_")) {
      return "en-US";
    }
  }

  return "en-US";
}

export function readWindowBootPanelLocale(): SupportedPanelLocale {
  if (typeof window === "undefined") {
    return "en-US";
  }

  const browserLanguages = [...(window.navigator.languages ?? []), window.navigator.language ?? ""];
  let storedLocale: string | null = null;
  try {
    storedLocale = window.localStorage?.getItem(UMI_LOCALE_STORAGE_KEY) ?? null;
  } catch {
    return readBootPanelLocale(null, browserLanguages);
  }

  return readBootPanelLocale(storedLocale, browserLanguages);
}

export function getLocaleLabel(locale: SupportedPanelLocale): string {
  return LOCALE_LABELS[locale];
}

export function hasPanelMessage(id: string): boolean {
  return Object.getOwnPropertyDescriptor(zhCNMessages, id) !== undefined;
}

export function formatPanelMessage(id: string, defaultMessage?: string, locale?: string): string {
  const messages = LOCALE_MESSAGES[normalizePanelLocale(locale ?? readWindowBootPanelLocale())];
  return messages[id] ?? defaultMessage ?? id;
}

export function translatePanelText(text: string, locale?: string): string {
  const id = LEGACY_TEXT_IDS[text] ?? text;
  return formatPanelMessage(id, text, locale);
}

export function getDayjsLocale(locale?: string): string {
  return DAYJS_LOCALE_MAP[normalizePanelLocale(locale)];
}

export function applyDayjsLocale(locale?: string): string {
  const nextDayjsLocale = getDayjsLocale(locale);
  dayjs.locale(nextDayjsLocale);
  return nextDayjsLocale;
}
