import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl, useLocation, useNavigate, useParams, useSearchParams } from "@umijs/max";
import { Button, Card, Divider, Form, Input, InputNumber, Radio, Select, Switch, Tabs, message } from "antd";
import { FooterToolbar, PageContainer, ProFormDependency } from "@ant-design/pro-components";
import { FormInstance } from "antd/es/form";
import type { Node } from "@/pb/models/model_node_pb";
import { clusterQueryKeys } from "@/queries/keys";
import { getNodeSettings } from "@/services/clusters";
import { NodeGrantSelector, NodeRegionSelector, NodeGroupSelector } from "@/components/BusinessSelectors";
import { ClusterSelector } from "@/components/ClusterSelector";
import type { NetworkAddress } from "@/pb/models/model_network_address_pb";
import { SizeCapacityInput } from "@/components/SharedInput";
import { NodeIPAddressesInput } from "@/components/NodeIPAddressesInput";
import { getNodeLevel, normalizeNodeLnAddrs } from "@/components/nodeLevel";
import { getNodeTabList } from "./_shared/nodeTabList";
import { ScheduleSettingsPanel } from "./_shared/ScheduleSettingsPanel";
import { ThresholdSettingsPanel } from "./_shared/ThresholdSettingsPanel";
import { NodeDNSSettingsFields } from "./_shared/NodeDNSSettingsFields";
import { buildNodeIPAddressPayload, type NodeDNSDraft, type NodeDNSIPAddress } from "@/services/nodeDNSForm";
import { findSettingsTabByKey, shouldForceRenderSettingsTab } from "./settingsHelpers";
import { nodeSettingsTabItems } from "./settingsTabItems";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const cardStyles = {
  header: { borderBottom: 0 },
};

interface NodeSettingsLoaderData {
  node: Node;
}

type NodeClusterSummary = {
  id: bigint;
  name: string;
};

type NodeSettingsFormValues = Record<string, unknown> & {
  nodeClusterId?: string;
  nodeGroupId?: string;
  nodeRegionId?: string;
  secondaryNodeClusterIds?: string[];
  ipAddresses?: NodeDNSIPAddress[];
  level?: number;
  lnAddrs?: { addrs?: string[] };
  nodeLogin?: {
    sshParams?: {
      grantId?: string;
    } & Record<string, unknown>;
  } & Record<string, unknown>;
};

const BasicSettings = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  return (
    <Card title={text("clusterSettings.basic")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item label={text("common.nodeName")} name="name" rules={[{ required: true, message: text("nodeSettings.nameRequired") }]}>
        <Input placeholder={text("nodeSettings.nameExample")} />
      </Form.Item>

      <Form.Item
        label={text("nodeSettings.cluster")}
        name="nodeClusterId"
        rules={[{ required: true, message: text("nodeSettings.clusterRequired") }]}
      >
        <ClusterSelector />
      </Form.Item>

      <Form.Item label={text("nodeSettings.secondaryClusters")} name="secondaryNodeClusterIds" help={text("nodeSettings.secondaryHelp")}>
        <LocalClusterMultiSelect />
      </Form.Item>

      <ProFormDependency name={["nodeClusterId"]}>
        {({ nodeClusterId }) => (
          <Form.Item label={text("nodeSettings.group")} name="nodeGroupId" help={text("nodeSettings.groupHelp")}>
            <NodeGroupSelector nodeClusterId={nodeClusterId} />
          </Form.Item>
        )}
      </ProFormDependency>

      <Form.Item label={text("nodeSettings.region")} name="nodeRegionId" help={text("nodeSettings.regionHelp")}>
        <NodeRegionSelector />
      </Form.Item>

      <Form.Item
        label={text("common.ipAddress")}
        name="ipAddresses"
        rules={[{ required: true, message: text("nodeSettings.ipRequired") }]}
        help={text("nodeSettings.ipHelp")}
      >
        <NodeIPAddressesInput />
      </Form.Item>

      <Divider />

      <Form.Item label={text("nodeSettings.level")} name="level" initialValue={1} help={text("nodeSettings.levelHelp")}>
        <Radio.Group
          options={[
            { label: text("nodeSettings.edgeNode"), value: 1 },
            { label: text("nodeSettings.l2Node"), value: 2 },
          ]}
        />
      </Form.Item>

      <ProFormDependency name={["level"]}>
        {({ level }) => (
          <Form.Item
            label={text("nodeSettings.l2Addresses")}
            name={["lnAddrs", "addrs"]}
            hidden={getNodeLevel(level) <= 1}
            help={text("nodeSettings.l2Help")}
          >
            <Select mode="tags" placeholder={text("nodeSettings.enterIp")} tokenSeparators={[",", " ", "\n", "\r"]} allowClear />
          </Form.Item>
        )}
      </ProFormDependency>

      <Form.Item label={text("nodeSettings.syncIpLists")} name="enableIPLists" valuePropName="checked" help={text("nodeSettings.syncIpListsHelp")}>
        <Switch />
      </Form.Item>

      <Form.Item label={text("nodeSettings.enable")} name="isOn" valuePropName="checked" help={text("nodeSettings.enableHelp")}>
        <Switch />
      </Form.Item>
    </Card>
  );
};

export const LocalClusterMultiSelect = ({ value, onChange }: { value?: string[]; onChange?: (val: string[]) => void }) => {
  const intl = useIntl();
  const [options, setOptions] = useState<{ label: string; value: string }[]>([]);
  const [loading, setLoading] = useState(false);

  const loadClusters = async (keyword: string) => {
    setLoading(true);
    try {
      const response = await request<{ nodeClusters?: NodeClusterSummary[] }>("/api/clusters", { params: { size: 20, keyword } });
      if (response?.nodeClusters) {
        setOptions(response.nodeClusters.map((c) => ({ label: c.name, value: String(c.id) })));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadInitialClusters = async () => {
      setLoading(true);
      try {
        const response = await request<{ nodeClusters?: NodeClusterSummary[] }>("/api/clusters", { params: { size: 20, keyword: "" } });
        if (!ignore && response?.nodeClusters) {
          setOptions(response.nodeClusters.map((c) => ({ label: c.name, value: String(c.id) })));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    void loadInitialClusters();

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <Select
      mode="multiple"
      value={value}
      onChange={onChange}
      loading={loading}
      options={options}
      showSearch={{ onSearch: (val) => loadClusters(val), filterOption: false }}
      allowClear
      placeholder={intl.formatMessage({ id: "nodeSettings.selectSecondary" })}
    />
  );
};

const CacheSettings = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  return (
    <Card title={text("clusterSettings.cache")} variant="borderless" size="small" styles={cardStyles}>
      <Card title={text("nodeSettings.diskCache")} size="small" variant="borderless" styles={cardStyles}>
        <Form.Item label={text("nodeSettings.diskCapacity")} name="maxCacheDiskCapacity" help={text("nodeSettings.diskCapacityHelp")}>
          <SizeCapacityInput />
        </Form.Item>
        <Form.Item label={text("nodeSettings.diskDirectory")} name="cacheDiskDir" help={text("nodeSettings.diskDirectoryHelp")}>
          <Input placeholder="/opt/cache" />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("nodeSettings.memoryCache")} size="small" variant="borderless" styles={cardStyles}>
        <Form.Item label={text("nodeSettings.memoryCapacity")} name="maxCacheMemoryCapacity" help={text("nodeSettings.memoryCapacityHelp")}>
          <SizeCapacityInput />
        </Form.Item>
      </Card>
    </Card>
  );
};

const DDoSSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isOn = Form.useWatch(["ddosProtection", "tcp", "isOn"], form);
  const fieldsetStyle: CSSProperties = {
    opacity: isOn ? 1 : 0.5,
    pointerEvents: isOn ? "auto" : "none",
    transition: "opacity 0.2s ease",
  };

  return (
    <Card title={text("clusterSettings.ddos")} variant="borderless" size="small" styles={cardStyles}>
      <Card title={text("nodeSettings.tcpProtection")} size="small" variant="borderless" styles={cardStyles}>
        <Form.Item label={text("common.enable")} name={["ddosProtection", "tcp", "isOn"]} valuePropName="checked">
          <Switch />
        </Form.Item>

        <div aria-disabled={!isOn} style={fieldsetStyle}>
          <Form.Item
            label={text("nodeSettings.maxConnections")}
            name={["ddosProtection", "tcp", "maxConnections"]}
            help={text("nodeSettings.maxConnectionsHelp")}
          >
            <InputNumber disabled={!isOn} min={0} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item
            label={text("nodeSettings.maxIpConnections")}
            name={["ddosProtection", "tcp", "maxConnectionsPerIP"]}
            help={text("nodeSettings.maxIpConnectionsHelp")}
          >
            <InputNumber disabled={!isOn} min={0} style={{ width: 180 }} />
          </Form.Item>
        </div>
      </Card>
    </Card>
  );
};

const SSHSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [sshTestLoading, setSshTestLoading] = useState(false);

  const handleTestSSH = async () => {
    const host = form.getFieldValue(["nodeLogin", "sshParams", "host"]) as string;
    const port = form.getFieldValue(["nodeLogin", "sshParams", "port"]) as string;
    const grantId = form.getFieldValue(["nodeLogin", "sshParams", "grantId"]) as string;

    if (!host || !port || !grantId) {
      message.error(text("nodeSettings.sshRequired"));
      return;
    }

    setSshTestLoading(true);
    try {
      const response = await request<{ isOk?: boolean; error?: string }>(`/api/node-grants/${grantId}/test-connection`, {
        method: "POST",
        data: {
          host,
          port: Number(port),
        },
      });
      if (response.isOk) {
        message.success(text("nodeSettings.sshSuccess"));
      } else {
        message.error(response.error || text("nodeSettings.sshFailed"));
      }
    } catch (error) {
      console.error(error);
      message.error(formatErrorMessage(text("nodeSettings.testFailed"), error));
    } finally {
      setSshTestLoading(false);
    }
  };

  return (
    <Card title={text("clusterSettings.ssh")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item name={["nodeLogin", "sshParams", "host"]} label={text("nodeSettings.sshHost")} help={text("nodeSettings.hostExample")}>
        <Input placeholder={text("nodeSettings.sshHost")} />
      </Form.Item>

      <Form.Item
        name={["nodeLogin", "sshParams", "port"]}
        label={text("nodeSettings.sshPort")}
        help={text("nodeSettings.portExample")}
        wrapperCol={{ span: 6 }}
      >
        <InputNumber min={1} max={65535} style={{ width: "100%" }} placeholder="22" />
      </Form.Item>

      <Form.Item name={["nodeLogin", "sshParams", "grantId"]} label={text("nodeSettings.sshGrant")}>
        <NodeGrantSelector />
      </Form.Item>

      <Form.Item shouldUpdate noStyle>
        {() => {
          const host = form.getFieldValue(["nodeLogin", "sshParams", "host"]);
          const port = form.getFieldValue(["nodeLogin", "sshParams", "port"]);
          const grantId = form.getFieldValue(["nodeLogin", "sshParams", "grantId"]);
          return (
            <Button loading={sshTestLoading} disabled={!host || !port || !grantId} onClick={handleTestSSH}>
              {text("nodeSettings.testConnection")}
            </Button>
          );
        }}
      </Form.Item>
    </Card>
  );
};

const SystemSettings = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  return (
    <Card title={text("clusterSettings.system")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item label={text("nodeSettings.cpu")} name="maxCPU" help={text("nodeSettings.cpuHelp")}>
        <InputNumber min={0} style={{ width: 180 }} />
      </Form.Item>

      <Form.Item label={text("nodeSettings.apiAddresses")} name="apiNodeAddrs" help={text("nodeSettings.apiAddressesHelp")}>
        <APINodeAddrInput />
      </Form.Item>
    </Card>
  );
};

const APINodeAddrInput = ({ value, onChange }: { value?: NetworkAddress[]; onChange?: (val: NetworkAddress[]) => void }) => {
  const intl = useIntl();
  const triggerChange = (newVal: string[]) => {
    const addrs: NetworkAddress[] = newVal.map((v) => {
      const parts = v.split(":");
      const portRange = parts.length > 1 ? parts[parts.length - 1] : "";
      const host = parts.length > 1 ? parts.slice(0, parts.length - 1).join(":") : v;
      return { protocol: "tcp", host, portRange } as unknown as NetworkAddress;
    });
    onChange?.(addrs);
  };

  const selectedValues = (value || []).map((v) => `${v.host}:${v.portRange}`);

  return (
    <Select
      mode="tags"
      value={selectedValues}
      onChange={triggerChange}
      placeholder={intl.formatMessage({ id: "nodeSettings.apiAddressesPlaceholder" })}
      tokenSeparators={[",", " "]}
    />
  );
};

export default function NodeSettings() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const navigate = useNavigate();
  const { nodeId } = useParams();
  const query = useQuery<NodeSettingsLoaderData>({
    queryKey: clusterQueryKeys.nodeSettings(nodeId),
    queryFn: () => getNodeSettings(nodeId),
    enabled: Boolean(nodeId),
  });
  const data = query.data;
  const queryClient = useQueryClient();
  const pageContainerLoading = query.isPending && !query.data;
  const [form] = Form.useForm();
  const initializedNodeId = useRef<string | undefined>(undefined);
  const [dnsDrafts, setDNSDrafts] = useState<NodeDNSDraft>({});
  const primaryClusterId = String(Form.useWatch("nodeClusterId", form) ?? data?.node?.nodeCluster?.id ?? 0);
  const secondaryClusterIds =
    (Form.useWatch("secondaryNodeClusterIds", form) as string[] | undefined) ??
    data?.node?.secondaryNodeClusters?.map((cluster) => String(cluster.id)) ??
    [];
  const currentAddresses = Form.useWatch("ipAddresses", { form, preserve: true }) as NodeDNSIPAddress[] | undefined;
  const dnsClusterIds = Array.from(new Set([primaryClusterId, ...secondaryClusterIds])).filter((id) => id !== "0" && id !== "undefined");
  const clusterNames = new Map(
    [data?.node?.nodeCluster, ...(data?.node?.secondaryNodeClusters ?? [])].map((cluster) => [String(cluster?.id), cluster?.name]),
  );
  const dnsClusters = dnsClusterIds.map((value) => ({ value, label: clusterNames.get(value) || value }));
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "basic";
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();

  const initialNodeValues = useMemo(() => {
    if (data && data.node) {
      return {
        ...data.node,
        level: getNodeLevel(data.node.level),
        lnAddrs: { addrs: normalizeNodeLnAddrs(data.node.lnAddrs?.addrs) },
        secondaryNodeClusterIds: data.node.secondaryNodeClusters?.map((c) => String(c.id)) || [],
        nodeClusterId: String(data.node.nodeCluster?.id),
        nodeGroupId: data.node.nodeGroup?.id ? String(data.node.nodeGroup.id) : undefined,
        nodeRegionId: data.node.nodeRegion?.id ? String(data.node.nodeRegion.id) : undefined,
        ipAddresses: data.node.ipAddresses,
        nodeLogin: data.node.nodeLogin
          ? {
              ...data.node.nodeLogin,
              sshParams: {
                ...data.node.nodeLogin.sshParams,
                grantId: String(data.node.nodeLogin.sshParams?.grantId || ""),
              },
            }
          : undefined,
      };
    }
    return undefined;
  }, [data]);

  useEffect(() => {
    if (!initialNodeValues) return;
    const isNewNode = initializedNodeId.current !== String(initialNodeValues.id);
    if (isNewNode) {
      form.resetFields();
      setDNSDrafts({});
    }
    // Independent scheduling saves can refetch the node while the main form has unsaved edits.
    if (isNewNode || !form.isFieldsTouched()) {
      form.setFields(Object.entries(initialNodeValues).map(([name, value]) => ({ name, value, touched: false })));
    }
    initializedNodeId.current = String(initialNodeValues.id);
  }, [initialNodeValues, form]);

  const handleSave = async (values: NodeSettingsFormValues) => {
    setSubmitting(true);
    try {
      const {
        nodeClusterId,
        nodeGroupId,
        nodeRegionId,
        secondaryNodeClusterIds,
        nodeCluster: _nodeCluster,
        nodeGroup: _nodeGroup,
        nodeRegion: _nodeRegion,
        dnsRoutes: _dnsRoutes,
        dnsAddresses: _dnsAddresses,
        dnsScopeClusterId: _dnsScopeClusterId,
        ipAddresses,
        ...nodeValues
      } = values;
      const clusterIds = Array.from(new Set([String(nodeClusterId ?? 0), ...(secondaryNodeClusterIds ?? [])]));
      const replaceIPAddresses = form.isFieldTouched("ipAddresses");
      const addresses = buildNodeIPAddressPayload(ipAddresses ?? [], dnsDrafts, clusterIds);
      const addressChanges = replaceIPAddresses
        ? addresses
        : addresses.filter((address) => address.dnsRouteOverrides.length).map(({ id, dnsRouteOverrides }) => ({ id, dnsRouteOverrides }));
      const payload = {
        ...nodeValues,
        ...(replaceIPAddresses || addressChanges.length > 0 ? { ipAddresses: addressChanges, replaceIPAddresses } : {}),
        level: getNodeLevel(values.level),
        lnAddrs: { addrs: normalizeNodeLnAddrs(values.lnAddrs?.addrs) },
        nodeCluster: { id: Number(nodeClusterId) },
        nodeGroup: { id: nodeGroupId ? Number(nodeGroupId) : 0 },
        nodeRegion: { id: nodeRegionId ? Number(nodeRegionId) : 0 },
        secondaryNodeClusters: (secondaryNodeClusterIds || []).map((id: string) => ({ id: Number(id) })),
        nodeLogin: values.nodeLogin?.type
          ? {
              ...values.nodeLogin,
              sshParams: {
                ...values.nodeLogin.sshParams,
                grantId: Number(values.nodeLogin.sshParams?.grantId),
              },
            }
          : undefined,
      };

      await request(`/api/node/${data?.node?.id}`, {
        method: "PUT",
        data: {
          node: payload,
        },
      });
      message.success(text("common.saveSucceeded"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeSettings(nodeId) }),
        ...clusterIds.map((clusterId) => queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeDNS(nodeId, clusterId) })),
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeDetail(nodeId) }),
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodesBase() }),
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.clusterNodesBase() }),
      ]);
      navigate("/clusters/nodes");
    } catch (error) {
      console.error(error);
      message.error(formatErrorMessage(text("common.saveFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  const itemChildren = {
    basic: <BasicSettings />,
    dns: (
      <Card title={text("clusterSettings.dns")} variant="borderless" size="small" styles={cardStyles}>
        <NodeDNSSettingsFields
          key={nodeId}
          nodeId={nodeId ?? ""}
          clusters={dnsClusters}
          drafts={dnsDrafts}
          onChange={setDNSDrafts}
          addresses={currentAddresses ?? data?.node?.ipAddresses ?? []}
          layout="horizontal"
        />
      </Card>
    ),
    cache: <CacheSettings />,
    ddos: <DDoSSettings form={form} />,
    schedule: <ScheduleSettingsPanel scope="node" clusterId={String(data?.node?.nodeCluster?.id ?? 0)} nodeId={nodeId!} />,
    threshold: <ThresholdSettingsPanel scope="node" clusterId={String(data?.node?.nodeCluster?.id ?? 0)} nodeId={nodeId!} />,
    ssh: <SSHSettings form={form} />,
    system: <SystemSettings />,
  } as const;
  const activeTabConfig = findSettingsTabByKey(nodeSettingsTabItems, activeTab);
  const items = nodeSettingsTabItems.map((item) => ({
    key: item.key,
    label: intl.formatMessage({ id: `clusterSettings.${item.key}`, defaultMessage: item.label }),
    forceRender: shouldForceRenderSettingsTab(item),
    children: itemChildren[item.key as keyof typeof itemChildren],
  }));

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: data?.node?.name,
        fallbackEntityLabel: text("entity.node"),
        tabList: getNodeTabList(nodeId!),
      })}
      header={{ title: data?.node?.name || text("page.nodeSettings") }}
      tabList={getNodeTabList(nodeId!)}
      tabActiveKey={location.pathname}
      loading={pageContainerLoading}
      onTabChange={(key) => navigate(key)}
    >
      <Card style={{ marginBottom: "80px" }}>
        <Form
          form={form}
          name="nodeSettings"
          initialValues={initialNodeValues}
          onFinish={handleSave}
          labelCol={{ span: 4 }}
          wrapperCol={{ span: 14 }}
          layout="horizontal"
        >
          <Form.Item name="id" hidden>
            <Input />
          </Form.Item>
          <Tabs activeKey={activeTab} onChange={setActiveTab} items={items} tabPlacement="top" />
          {!activeTabConfig?.independent ? (
            <FooterToolbar>
              <Button
                onClick={() => {
                  form.resetFields();
                  setDNSDrafts({});
                }}
              >
                {text("waf.reset")}
              </Button>
              <Button type="primary" onClick={() => form.submit()} loading={submitting}>
                {text("common.save")}
              </Button>
            </FooterToolbar>
          ) : null}
        </Form>
      </Card>
    </PageContainer>
  );
}
