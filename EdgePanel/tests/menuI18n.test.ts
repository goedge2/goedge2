import test from "node:test";
import assert from "node:assert/strict";

import enUSMessages from "../src/locales/en-US.ts";
import zhCNMessages from "../src/locales/zh-CN.ts";
import zhTWMessages from "../src/locales/zh-TW.ts";
import {
  SUPPORTED_PANEL_LOCALES,
  formatPanelMessage,
  getDayjsLocale,
  getLocaleLabel,
  hasPanelMessage,
  normalizePanelLocale,
  readBootPanelLocale,
  readWindowBootPanelLocale,
  translatePanelText,
} from "../src/runtime/i18n.ts";
import { edgeMenuData } from "../src/runtime/menuData.ts";
import { ActionTypes, RuleOperators, RuleParams } from "../src/utils/waf.ts";

type EdgeMenuItem = (typeof edgeMenuData)[number];

function collectLocaleIds(items: readonly EdgeMenuItem[]): string[] {
  return items.flatMap((item) => [item.locale, ...(item.children ? collectLocaleIds(item.children) : [])]);
}

test("edge menu data uses stable locale ids for all top-level and direct child items", () => {
  const localeIds = collectLocaleIds(edgeMenuData);

  assert.deepEqual(localeIds, [
    "menu.dashboard",
    "menu.servers.root",
    "menu.servers.list",
    "menu.servers.accessLogs",
    "menu.servers.groups",
    "menu.servers.certs",
    "menu.servers.cachePolicies",
    "menu.servers.cacheTask",
    "menu.servers.wafPolicies",
    "menu.servers.ipLists",
    "menu.servers.metrics",
    "menu.clusters.root",
    "menu.clusters.list",
    "menu.clusters.nodes",
    "menu.clusters.nodeLogs",
    "menu.clusters.nodeRegions",
    "menu.clusters.nodeGrants",
    "menu.clusters.monitor",
    "menu.dns.root",
    "menu.dns.providers",
    "menu.admins.root",
    "menu.admins.list",
    "menu.admins.recipients",
    "menu.logs",
    "menu.settings.root",
    "menu.settings.ui",
    "menu.settings.apiNodes",
  ]);
});

test("locale resource files keep the same key set across supported languages", () => {
  const zhCNKeys = Object.keys(zhCNMessages).sort();
  const zhTWKeys = Object.keys(zhTWMessages).sort();
  const enUSKeys = Object.keys(enUSMessages).sort();

  assert.deepEqual(zhTWKeys, zhCNKeys);
  assert.deepEqual(enUSKeys, zhCNKeys);
});

test("locale messages are non-empty and retain the same interpolation parameters", () => {
  const languages = [zhCNMessages, zhTWMessages, enUSMessages] as Array<Record<string, string>>;
  for (const [key, message] of Object.entries(zhCNMessages)) {
    const parameters = [...message.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((match) => match[1]).sort();
    for (const messages of languages) {
      assert.ok(messages[key]?.trim(), `${key} must be translated`);
      assert.deepEqual([...messages[key].matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((match) => match[1]).sort(), parameters, key);
    }
  }
});

test("shared translations use the requested locale and preserve unknown strings", () => {
  assert.equal(formatPanelMessage("menu.servers.root", undefined, "en-US"), "Websites");
  assert.equal(translatePanelText("同步中", "zh-TW"), "同步中");
  assert.equal(translatePanelText("同步中", "en-US"), "Syncing");
  assert.equal(translatePanelText("custom backend value", "en-US"), "custom backend value");
});

test("message lookup recognizes translated enum IDs and rejects unknown backend codes", () => {
  assert.equal(hasPanelMessage("dnsProviderType.dnspod"), true);
  assert.equal(hasPanelMessage("thresholdEnum.item.cpu"), true);
  assert.equal(hasPanelMessage("thresholdEnum.param.cpu.usage"), true);
  assert.equal(hasPanelMessage("dnsProviderType.custom-provider"), false);
  assert.equal(hasPanelMessage("thresholdEnum.item.custom-item"), false);
  assert.equal(hasPanelMessage("toString"), false);
});

test("known WAF enum codes have labels in every supported locale", () => {
  for (const messages of [zhCNMessages, zhTWMessages, enUSMessages] as Array<Record<string, string>>) {
    for (const param of RuleParams) {
      assert.ok(messages[`wafEnum.param.${param.prefix}`], `parameter ${param.prefix}`);
      assert.ok(messages[`wafEnum.paramDescription.${param.prefix}`], `parameter description ${param.prefix}`);
    }
    for (const operator of RuleOperators) {
      assert.ok(messages[`wafEnum.operator.${operator.code}`], `operator ${operator.code}`);
      assert.ok(messages[`wafEnum.operatorDescription.${operator.code}`], `operator description ${operator.code}`);
    }
    for (const action of ActionTypes) {
      assert.ok(messages[`wafEnum.action.${action.code}`], `action ${action.code}`);
      assert.ok(messages[`wafEnum.actionDescription.${action.code}`], `action description ${action.code}`);
    }
  }
});

test("built-in node threshold definitions have translations in every locale", () => {
  const itemCodes = ["cpu", "memory", "load", "trafficIn", "trafficOut", "connections", "requests", "attackRequests", "disk", "networkPackets"];
  const paramCodes = [
    "cpu.usage", "memory.usage", "disk.usage", "load.load1m", "load.load5m", "load.load15m",
    "trafficIn.total", "trafficOut.total", "connections.total", "requests.total", "attackRequests.total",
    "networkPackets.tcpInPPS", "networkPackets.udpInPPS", "networkPackets.icmpInPPS",
  ];
  const operatorCodes = ["gt", "gte", "lt", "lte", "eq", "neq"];
  const itemHelpCodes = ["trafficIn", "trafficOut", "connections", "requests", "attackRequests"];
  const paramHelpCodes = paramCodes.filter((code) => !code.startsWith("networkPackets."));
  for (const messages of [zhCNMessages, zhTWMessages, enUSMessages] as Array<Record<string, string>>) {
    for (const code of itemCodes) assert.ok(messages[`thresholdEnum.item.${code}`], `monitoring item ${code}`);
    for (const code of paramCodes) assert.ok(messages[`thresholdEnum.param.${code}`], `monitoring parameter ${code}`);
    for (const code of operatorCodes) assert.ok(messages[`thresholdEnum.operator.${code}`], `monitoring operator ${code}`);
    for (const code of itemHelpCodes) assert.ok(messages[`thresholdEnum.itemHelp.${code}`], `monitoring item description ${code}`);
    for (const code of paramHelpCodes) assert.ok(messages[`thresholdEnum.paramHelp.${code}`], `monitoring parameter description ${code}`);
  }
});

test("all menu locale ids are present in each locale resource file", () => {
  const localeIds = collectLocaleIds(edgeMenuData);

  for (const localeId of localeIds) {
    assert.equal(typeof zhCNMessages[localeId], "string", `zh-CN is missing ${localeId}`);
    assert.equal(typeof zhTWMessages[localeId], "string", `zh-TW is missing ${localeId}`);
    assert.equal(typeof enUSMessages[localeId], "string", `en-US is missing ${localeId}`);
  }
});

test("supported panel locales normalize language variants and fall back to English", () => {
  assert.deepEqual(SUPPORTED_PANEL_LOCALES, ["zh-CN", "zh-TW", "en-US"]);
  assert.equal(normalizePanelLocale("zh-CN"), "zh-CN");
  assert.equal(normalizePanelLocale("zh-TW"), "zh-TW");
  assert.equal(normalizePanelLocale("en-US"), "en-US");
  assert.equal(normalizePanelLocale("zh-HK"), "zh-TW");
  assert.equal(normalizePanelLocale("zh-Hant"), "zh-TW");
  assert.equal(normalizePanelLocale(" ZH_tw "), "zh-TW");
  assert.equal(normalizePanelLocale("en-GB"), "en-US");
  assert.equal(normalizePanelLocale("fr-FR"), "en-US");
  assert.equal(normalizePanelLocale(undefined), "en-US");
});

test("dayjs locale mapping follows the active panel locale", () => {
  assert.equal(getDayjsLocale("zh-CN"), "zh-cn");
  assert.equal(getDayjsLocale("zh-TW"), "zh-tw");
  assert.equal(getDayjsLocale("en-US"), "en");
  assert.equal(getDayjsLocale("fr-FR"), "en");
});

test("saved language choices take precedence over browser preferences", () => {
  assert.equal(readBootPanelLocale("zh-CN", ["en-US"]), "zh-CN");
  assert.equal(readBootPanelLocale("zh-TW", ["en-US"]), "zh-TW");
  assert.equal(readBootPanelLocale("en-US", ["zh-CN"]), "en-US");
});

test("boot locale uses simplified Chinese for unmatched Chinese variants", () => {
  for (const language of ["zh", "zh-CN", "zh-SG", "zh-Hans", "zh-Hans-HK", "zh-XY"]) {
    assert.equal(readBootPanelLocale(null, [language]), "zh-CN", language);
  }
});

test("boot locale recognizes traditional Chinese regions and script subtags", () => {
  for (const language of ["zh-TW", "zh-HK", "zh-MO", "zh-Hant", "zh-Hant-TW", "zh-Hant-CN", "ZH_tw"]) {
    assert.equal(readBootPanelLocale(null, [language]), "zh-TW", language);
  }
});

test("boot locale matches browser preferences in order when no valid choice is saved", () => {
  assert.equal(readBootPanelLocale(null, ["en-GB", "zh-CN"]), "en-US");
  assert.equal(readBootPanelLocale(null, ["fr-FR", "zh-HK", "en-US"]), "zh-TW");
  assert.equal(readBootPanelLocale(null, ["ja-JP", "en-AU"]), "en-US");
  assert.equal(readBootPanelLocale("ja-JP", ["zh-CN"]), "zh-CN");
  assert.equal(readBootPanelLocale("", ["zh-CN"]), "zh-CN");
});

test("missing and unsupported browser languages fall back to English", () => {
  assert.equal(readBootPanelLocale(null, ["fr-FR", "ja-JP"]), "en-US");
  assert.equal(readBootPanelLocale(null, [""]), "en-US");
  assert.equal(readBootPanelLocale(null), "en-US");
  assert.equal(readBootPanelLocale(), "en-US");
  assert.equal(readWindowBootPanelLocale(), "en-US");
});

test("window locale resolution handles browser language fallback and blocked storage", () => {
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  try {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        navigator: { languages: [], language: "zh-HK" },
        get localStorage() {
          throw new Error("Storage blocked");
        },
      },
    });
    assert.equal(readWindowBootPanelLocale(), "zh-TW");
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        navigator: { languages: ["fr-FR", "zh-Hant"], language: "fr-FR" },
        localStorage: { getItem: () => "en-US" },
      },
    });
    assert.equal(readWindowBootPanelLocale(), "en-US");
  } finally {
    if (windowDescriptor) {
      Object.defineProperty(globalThis, "window", windowDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  }
});

test("locale labels stay human readable for the header switcher", () => {
  assert.equal(getLocaleLabel("zh-CN"), "简体中文");
  assert.equal(getLocaleLabel("zh-TW"), "繁體中文");
  assert.equal(getLocaleLabel("en-US"), "English");
});
