import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "@umijs/max";
import { Alert, Button, Empty, Form, Select, Space, Spin, Typography, message } from "antd";

import { clusterQueryKeys } from "@/queries/keys";
import { findNodeDNS, listDNSDomainRoutes, syncDNSDomainRoutes } from "@/services/nodeDNS";
import { canConfigureDNSAddress, dnsAddressKey, type NodeDNSClusterOption, type NodeDNSDraft, type NodeDNSIPAddress } from "@/services/nodeDNSForm";
import { formatErrorMessage } from "@/utils";

type Props = {
  nodeId: string;
  clusters: NodeDNSClusterOption[];
  initialClusterId?: string;
  drafts: NodeDNSDraft;
  onChange: (drafts: NodeDNSDraft) => void;
  addresses?: NodeDNSIPAddress[];
  layout?: "horizontal" | "vertical";
};

export function NodeDNSSettingsFields({ nodeId, clusters, initialClusterId, drafts, onChange, addresses, layout = "vertical" }: Props) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [selection, setSelection] = useState<{ clusterId?: string; addressKey?: string }>({ clusterId: initialClusterId });
  const [refreshing, setRefreshing] = useState(false);
  const clusterId = clusters.find((cluster) => cluster.value === selection.clusterId)?.value ?? clusters[0]?.value ?? "0";
  const dnsQuery = useQuery({
    queryKey: clusterQueryKeys.nodeDNS(nodeId, clusterId),
    queryFn: async () => (await findNodeDNS(nodeId, clusterId)).node,
    enabled: Boolean(nodeId) && clusterId !== "0",
  });
  const dns = dnsQuery.data;
  const domainId = String(dns?.dnsDomainId ?? 0);
  const routesQuery = useQuery({
    queryKey: clusterQueryKeys.nodeDNSRoutes(domainId),
    queryFn: async () => (await listDNSDomainRoutes(domainId)).routes ?? [],
    enabled: domainId !== "0" && Boolean(dns?.nodeClusterDNSName),
  });
  const savedAddresses = dns?.addresses ?? [];
  const addressOptions = addresses
    ? addresses
        .filter((address) => canConfigureDNSAddress(address, clusterId))
        .map((address) => ({
          key: dnsAddressKey(address),
          ip: address.ip?.trim(),
          name: address.name,
          isUp: address.isUp,
        }))
    : savedAddresses.map((address) => ({ key: String(address.nodeIPAddressId), ip: address.ip, name: address.name, isUp: address.isUp }));
  const selected = addressOptions.find((address) => address.key === selection.addressKey) ?? addressOptions[0];
  const saved = savedAddresses.find((address) => String(address.nodeIPAddressId) === selected?.key);
  const draft = drafts[clusterId]?.domainId === domainId ? drafts[clusterId] : undefined;
  const savedCodes = saved && !saved.inherits ? (saved.routes ?? []).map((route) => route.code) : [];
  const routeCodes = selected ? (draft?.addresses[selected.key] ?? savedCodes) : [];
  const options = (routesQuery.data ?? []).map((route) => ({ label: route.name || route.code, value: route.code }));
  const knownRoutes = new Set(options.map((route) => route.value));
  for (const code of routeCodes) {
    if (!knownRoutes.has(code)) options.push({ label: code, value: code });
  }

  const refreshRoutes = async () => {
    setRefreshing(true);
    try {
      const refreshed = await syncDNSDomainRoutes(domainId);
      if (!refreshed.isOk) throw new Error(refreshed.error || text("nodeSettings.routesFailed"));
      const result = await routesQuery.refetch();
      if (result.isError) throw result.error;
      message.success(text("nodeSettings.routesSuccess"));
    } catch (error) {
      message.error(formatErrorMessage(text("nodeSettings.routesFailed"), error));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <>
      <Form.Item layout={layout} label={text("nodeSettings.dnsCluster")} htmlFor="node-dns-cluster">
        <Select
          id="node-dns-cluster"
          value={clusterId === "0" ? undefined : clusterId}
          options={clusters}
          disabled={clusters.length <= 1}
          onChange={(clusterId) => setSelection({ clusterId })}
        />
      </Form.Item>
      {dnsQuery.isPending && clusterId !== "0" ? (
        <Spin />
      ) : dnsQuery.isError ? (
        <Alert type="error" title={formatErrorMessage(text("nodeSettings.waitDns"), dnsQuery.error)} />
      ) : !dns?.nodeClusterDNSName || domainId === "0" ? (
        <Empty description={text("nodeSettings.noDomain")} />
      ) : dns.recordNameConflict ? (
        <Alert type="error" title={text("nodeSettings.dnsNameConflict")} />
      ) : (
        <>
          <Form.Item layout={layout} label={text("nodeSettings.dnsRecordName")}>
            <Typography.Text>{`${dns.nodeClusterDNSName}.${dns.dnsDomainName}`}</Typography.Text>
          </Form.Item>
          <Form.Item layout={layout} label={text("common.ipAddress")} htmlFor="node-dns-ip">
            <Select
              id="node-dns-ip"
              value={selected?.key}
              options={addressOptions.map((address) => ({
                value: address.key,
                label: [address.ip, address.name, address.isUp === false ? text("common.offline") : undefined].filter(Boolean).join(" · "),
              }))}
              placeholder={text("nodeSettings.selectDnsIp")}
              showSearch={{ optionFilterProp: "label" }}
              disabled={addressOptions.length === 0}
              onChange={(addressKey) => setSelection({ clusterId, addressKey })}
            />
          </Form.Item>
          {!selected ? (
            <Empty description={text("nodeSettings.noDnsAddress")} />
          ) : (
            <Form.Item
              layout={layout}
              label={text("nodeSettings.routes")}
              htmlFor="node-dns-routes"
              extra={
                <Space wrap size={8}>
                  <Typography.Text type="secondary">
                    {routeCodes.length
                      ? text("nodeSettings.routesForIp")
                      : intl.formatMessage(
                          { id: "nodeSettings.inheritedDnsRoutes" },
                          {
                            routes:
                              dns.inheritedRoutes?.map((route) => route.name || route.code).join(", ") ||
                              text("nodeSettings.providerDefaultDnsRoute"),
                          },
                        )}
                  </Typography.Text>
                  <Button type="link" size="small" style={{ paddingInline: 0 }} loading={refreshing} onClick={() => void refreshRoutes()}>
                    {text(options.length ? "nodeSettings.refreshRoutes" : "nodeSettings.fetchRoutes")}
                  </Button>
                </Space>
              }
            >
              <Select
                id="node-dns-routes"
                mode="multiple"
                value={routeCodes}
                options={options}
                placeholder={text("nodeSettings.selectRoutes")}
                loading={routesQuery.isFetching}
                showSearch={{ optionFilterProp: "label" }}
                allowClear
                onChange={(codes: string[]) =>
                  onChange({ ...drafts, [clusterId]: { domainId, addresses: { ...draft?.addresses, [selected.key]: codes } } })
                }
              />
            </Form.Item>
          )}
        </>
      )}
    </>
  );
}
