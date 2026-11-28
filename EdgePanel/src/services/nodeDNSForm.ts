export type NodeDNSIPAddress = {
  id?: string | number | bigint;
  ip?: string;
  name?: string;
  canAccess?: boolean;
  isOn?: boolean;
  isUp?: boolean;
  nodeClusters?: { id?: string | number | bigint }[];
};

export type NodeDNSClusterOption = { value: string; label: string };

export type NodeDNSDraft = Record<string, { domainId: string; addresses: Record<string, string[]> }>;

export const dnsAddressKey = (address: NodeDNSIPAddress) => {
  const id = String(address.id ?? "0");
  return id === "0" ? `new:${address.ip?.trim() ?? ""}` : id;
};

export function canConfigureDNSAddress(address: NodeDNSIPAddress, clusterId: string) {
  return (
    Boolean(address.ip?.trim()) &&
    address.canAccess !== false &&
    address.isOn !== false &&
    (!address.nodeClusters?.length || address.nodeClusters.some((cluster) => String(cluster.id) === clusterId))
  );
}

export function dnsAddressOverrides(addressKey: string, drafts: NodeDNSDraft, clusterIds: string[]) {
  return clusterIds.flatMap((nodeClusterId) => {
    const draft = drafts[nodeClusterId];
    const routeCodes = draft?.addresses[addressKey];
    return routeCodes ? [{ nodeClusterId, dnsDomainId: draft.domainId, routeCodes }] : [];
  });
}

export function buildNodeDNSAddressChanges(drafts: NodeDNSDraft, clusterIds: string[]) {
  const ids = new Set(clusterIds.flatMap((clusterId) => Object.keys(drafts[clusterId]?.addresses ?? {})));
  return Array.from(ids, (id) => ({ id, dnsRouteOverrides: dnsAddressOverrides(id, drafts, clusterIds) }));
}

export function buildNodeIPAddressPayload(addresses: NodeDNSIPAddress[], drafts: NodeDNSDraft, clusterIds: string[]) {
  const seen = new Set<string>();
  return addresses.map((address) => {
    const key = dnsAddressKey(address);
    const dnsRouteOverrides = dnsAddressOverrides(key, drafts, clusterIds).filter(
      (override) => !override.routeCodes.length || canConfigureDNSAddress(address, override.nodeClusterId),
    );
    if (dnsRouteOverrides.length && seen.has(key)) throw new Error("Duplicate IP address in DNS settings");
    seen.add(key);
    return { ...address, ip: address.ip?.trim(), dnsRouteOverrides };
  });
}
