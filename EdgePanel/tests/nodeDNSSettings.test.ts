import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildNodeDNSAddressChanges, buildNodeIPAddressPayload, canConfigureDNSAddress, dnsAddressKey, type NodeDNSDraft } from "../src/services/nodeDNSForm.ts";
import { nodeSettingsTabItems } from "../src/pages/clusters/settingsTabItems.ts";
import { findSettingsTabByKey, shouldForceRenderSettingsTab } from "../src/pages/clusters/settingsHelpers.ts";

const workspaceRoot = resolve(import.meta.dirname, "..");
const source = (path: string) => readFileSync(resolve(workspaceRoot, path), "utf8");

test("standalone DNS saves group edits by address and preserve explicit clears by cluster", () => {
  const drafts: NodeDNSDraft = {
    "10": { domainId: "28", addresses: { "9007199254740993": ["Telecom"], "4": ["Default"] } },
    "11": { domainId: "28", addresses: { "9007199254740993": [] } },
  };
  const changes = buildNodeDNSAddressChanges(drafts, ["10", "11"]);
  assert.deepEqual(changes.find(({ id }) => id === "9007199254740993")?.dnsRouteOverrides, [
    { nodeClusterId: "10", dnsDomainId: "28", routeCodes: ["Telecom"] },
    { nodeClusterId: "11", dnsDomainId: "28", routeCodes: [] },
  ]);
  assert.equal(buildNodeDNSAddressChanges(drafts, ["11"]).length, 1);
});

test("detail saves attach drafts to new and existing IPs without changing IP metadata", () => {
  const addresses = [
    { id: 3n, ip: "192.0.2.1", isUp: false, nodeClusters: [{ id: "10" }] },
    { id: "0", ip: "2001:db8::1", canAccess: true, isOn: true, isUp: true },
  ];
  const drafts: NodeDNSDraft = {
    "10": { domainId: "28", addresses: { "3": [], [dnsAddressKey(addresses[1])]: ["Unicom"] } },
    "11": { domainId: "28", addresses: { "3": ["Telecom"] } },
  };
  assert.deepEqual(buildNodeIPAddressPayload(addresses, drafts, ["10", "11"]), [
    { ...addresses[0], dnsRouteOverrides: [{ nodeClusterId: "10", dnsDomainId: "28", routeCodes: [] }] },
    { ...addresses[1], dnsRouteOverrides: [{ nodeClusterId: "10", dnsDomainId: "28", routeCodes: ["Unicom"] }] },
  ]);
  assert.deepEqual(buildNodeIPAddressPayload([], drafts, ["10"]), []);
});

test("offline addresses can be configured and cluster restrictions are respected", () => {
  const address = { ip: "192.0.2.1", isUp: false, nodeClusters: [{ id: 10n }] };
  assert.equal(canConfigureDNSAddress(address, "10"), true);
  assert.equal(canConfigureDNSAddress(address, "11"), false);
  assert.equal(canConfigureDNSAddress({ ...address, isOn: false }, "10"), false);
  assert.equal(canConfigureDNSAddress({ ...address, canAccess: false }, "10"), false);
});

test("node DNS settings use the main form footer and shared editor", () => {
  const tab = findSettingsTabByKey(nodeSettingsTabItems, "dns");
  assert.equal(tab?.independent, false);
  assert.equal(shouldForceRenderSettingsTab(tab), true);
  const settings = source("src/pages/clusters/node-settings.tsx");
  assert.match(settings, /<NodeDNSSettingsFields/);
  assert.match(settings, /!activeTabConfig\?\.independent \? \(\s*<FooterToolbar>/);
  const panel = source("src/pages/clusters/_shared/NodeDNSSettingsPanel.tsx");
  assert.match(panel, /<Form\s+layout="vertical"/);
  assert.match(panel, /<NodeDNSSettingsFields/);
  assert.match(panel, /await updateNodeDNS\(/);
  for (const page of ["src/pages/clusters/nodes.tsx", "src/pages/clusters/cluster-nodes.tsx"]) {
    assert.match(source(page), /<NodeDNSSettingsPanel/);
  }
});

test("smart scheduling stays independent with read-only overview and modal editing", () => {
  assert.equal(findSettingsTabByKey(nodeSettingsTabItems, "schedule")?.independent, true);
  const schedule = source("src/pages/clusters/_shared/ScheduleSettingsPanel.tsx");
  const base = schedule.slice(schedule.indexOf("function ScheduleBaseSettings("), schedule.indexOf("function NodeActionEditor("));
  assert.match(base, /<Descriptions/);
  assert.doesNotMatch(base.slice(0, base.indexOf("<Modal")), /<Form\s/);
  assert.match(base, /<Modal\s+title=\{text\("schedule\.editBasic"\)\}/);
  assert.match(base, /onOk=\{\(\) => form\.submit\(\)\}/);
  assert.match(base, /if \(await onSubmit\(values\)\) setEditing\(false\)/);
});
