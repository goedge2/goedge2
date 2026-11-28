import { PageContainer } from "@ant-design/pro-components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl, useNavigate, useParams, useSearchParams } from "@umijs/max";
import { Alert, Button, Card, Form, Input, Select, Space, Switch, Table, message } from "antd";
import { useState } from "react";
import { ClusterSelector } from "@/components/ClusterSelector";
import type { FindEnabledNodeClusterResponse } from "@/pb/service_node_cluster_pb";
import type { CreateNodeResponse, FindVirtualNodeResponse, VirtualNodeHostname, VirtualNodeSSLMode } from "@/pb/service_node_pb";
import { listDNSDomainRoutes } from "@/services/nodeDNS";
import { formatErrorMessage } from "@/utils";
import { LocalClusterMultiSelect } from "./node-settings";

type RouteDraft = { domainId: string; codes: string[] };
const sslModes = [
  { value: "flexible", messageKey: "flexible", editable: true },
  { value: "full", messageKey: "full", editable: true },
  { value: "strict", messageKey: "strict", editable: false },
  { value: "origin_pull", messageKey: "originPull", editable: false },
  { value: "off", messageKey: "off", editable: false },
] as const;

type Values = {
  name: string;
  primaryClusterId: string;
  secondaryClusterIds: string[];
  zoneId: string;
  apiToken?: string;
  fallbackTarget?: string;
  isOn: boolean;
};

function RouteField({ clusterId, value, onChange }: { clusterId: string; value?: RouteDraft; onChange: (draft: RouteDraft) => void }) {
  const intl = useIntl();
  const cluster = useQuery({
    queryKey: ["virtual-node-cluster", clusterId],
    queryFn: () => request<FindEnabledNodeClusterResponse>(`/api/cluster/${clusterId}`),
  });
  const domainId = String(cluster.data?.nodeCluster?.dnsDomainId ?? 0);
  const routes = useQuery({ queryKey: ["virtual-node-routes", domainId], queryFn: () => listDNSDomainRoutes(domainId), enabled: domainId !== "0" });
  const currentValue = value?.domainId === domainId ? value.codes : [];
  const options = (routes.data?.routes ?? [])
    .filter(({ code }) => code && code.toLowerCase() !== "default" && code !== "0")
    .map(({ name, code }) => ({ label: name ?? code, value: code }));
  return (
    <Form.Item label={`${cluster.data?.nodeCluster?.name ?? clusterId} · ${intl.formatMessage({ id: "cluster.dnsRoute" })}`}>
      <Select
        aria-label={intl.formatMessage({ id: "cluster.dnsRoute" })}
        mode="multiple"
        options={options}
        value={currentValue}
        loading={cluster.isFetching || routes.isFetching}
        disabled={domainId === "0" || cluster.isError || routes.isError}
        placeholder={intl.formatMessage({ id: "virtualNode.noRoutes" })}
        onChange={(codes: string[]) => onChange({ domainId, codes })}
      />
      {cluster.isError || routes.isError ? <Alert type="error" title={intl.formatMessage({ id: "virtualNode.loadFailed" })} /> : null}
    </Form.Item>
  );
}

function SSLModeCard({ nodeId, zoneName }: { nodeId: string; zoneName: string }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const queryClient = useQueryClient();
  const [toast, toastHolder] = message.useMessage();
  const [draft, setDraft] = useState<string>();
  const queryKey = ["virtual-node-ssl-mode", nodeId];
  const url = `/api/virtual-node/${nodeId}/ssl-mode`;
  const current = useQuery({ queryKey, queryFn: () => request<VirtualNodeSSLMode>(url) });
  const update = useMutation({
    mutationFn: (mode: string) => request<VirtualNodeSSLMode>(url, { method: "PUT", data: { mode } }),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result);
      void queryClient.invalidateQueries({ queryKey: ["virtual-node", nodeId] });
      setDraft(undefined);
      toast.success(text("virtualNode.sslSaved"));
    },
    onError: () => {
      void current.refetch();
    },
  });
  const detected = current.data?.mode;
  const options: { value: string; label: string; disabled: boolean }[] = sslModes.map(({ value, messageKey, editable }) => ({
    value,
    label: text(`virtualNode.ssl.${messageKey}`),
    disabled: !editable,
  }));
  if (detected && !options.some(({ value }) => value === detected)) {
    options.push({ value: detected, label: detected, disabled: true });
  }
  const canSave = !current.isError && Boolean(detected && draft && draft !== detected);

  return (
    <Card title={text("virtualNode.sslMode")}>
      {toastHolder}
      <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
        <Alert type="info" showIcon title={intl.formatMessage({ id: "virtualNode.sslScope" }, { zone: zoneName })} />
        <Space wrap>
          <Select<string>
            aria-label={text("virtualNode.sslMode")}
            options={options}
            value={draft ?? detected}
            placeholder={text("virtualNode.sslLoading")}
            loading={current.isFetching}
            disabled={!detected || current.isError || update.isPending}
            onChange={(value) => {
              update.reset();
              setDraft(value === detected ? undefined : value);
            }}
            style={{ minWidth: 220 }}
          />
          <Button type="primary" loading={update.isPending} disabled={!canSave} onClick={() => draft && update.mutate(draft)}>
            {text("virtualNode.sslSave")}
          </Button>
        </Space>
        {current.isError ? (
          <Alert
            type="error"
            showIcon
            title={formatErrorMessage(text("virtualNode.sslLoadFailed"), current.error)}
            action={<Button onClick={() => void current.refetch()}>{text("virtualNode.retry")}</Button>}
          />
        ) : null}
        {update.isError ? <Alert type="error" showIcon title={formatErrorMessage(text("virtualNode.saveFailed"), update.error)} /> : null}
        <ul style={{ margin: 0, paddingInlineStart: 20 }}>
          {sslModes.map(({ value, messageKey }) => (
            <li key={value}>
              <strong>{text(`virtualNode.ssl.${messageKey}`)}</strong> · {text(`virtualNode.ssl.${messageKey}Help`)}
            </li>
          ))}
        </ul>
      </Space>
    </Card>
  );
}

export default function VirtualNodeSettings() {
  const { nodeId } = useParams();
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const nodeQuery = useQuery({
    queryKey: ["virtual-node", nodeId],
    queryFn: () => request<FindVirtualNodeResponse>(`/api/virtual-node/${nodeId}`),
    enabled: Boolean(nodeId),
    refetchInterval: 10_000,
  });
  return (
    <PageContainer
      title={intl.formatMessage({ id: nodeId ? "virtualNode.title" : "virtualNode.create" })}
      loading={Boolean(nodeId) && nodeQuery.isPending}
    >
      {nodeQuery.isError ? (
        <Alert type="error" title={formatErrorMessage(intl.formatMessage({ id: "virtualNode.loadFailed" }), nodeQuery.error)} />
      ) : null}
      {!nodeId || nodeQuery.data ? (
        <Editor
          key={nodeId ?? "create"}
          nodeId={nodeId}
          data={nodeQuery.data}
          onSaved={(id) => {
            void queryClient.invalidateQueries();
            if (!nodeId) navigate(`/clusters/virtual-nodes/${id}/settings`, { replace: true });
          }}
        />
      ) : null}
    </PageContainer>
  );
}

function Editor({ nodeId, data, onSaved }: { nodeId?: string; data?: FindVirtualNodeResponse; onSaved: (id: string) => void }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [searchParams] = useSearchParams();
  const initialClusterId = nodeId ? undefined : (searchParams.get("clusterId") ?? undefined);
  const [form] = Form.useForm<Values>();
  const [toast, toastHolder] = message.useMessage();
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [fallbackRequired, setFallbackRequired] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, RouteDraft>>(() =>
    Object.fromEntries(
      (data?.settings?.dnsRoutes ?? []).map((route) => [
        String(route.clusterId),
        { domainId: String(route.dnsDomainId ?? 0), codes: route.codes ?? [] },
      ]),
    ),
  );
  const primary = Form.useWatch("primaryClusterId", form);
  const secondary = Form.useWatch("secondaryClusterIds", form);
  const clusterIds = [...new Set([primary, ...(secondary ?? [])].filter(Boolean))];

  const save = async (values: Values) => {
    setBusy(true);
    setSaveError("");
    try {
      const apiToken = values.apiToken?.trim();
      const settings = {
        name: values.name.trim(),
        primaryClusterId: values.primaryClusterId,
        secondaryClusterIds: (values.secondaryClusterIds ?? []).filter((id) => id !== values.primaryClusterId),
        isOn: values.isOn,
        fallbackTarget: values.fallbackTarget?.trim(),
        dnsRoutes: clusterIds.flatMap((id) => {
          const route = drafts[id];
          return route?.codes.length ? [{ clusterId: id, dnsDomainId: route.domainId, codes: route.codes }] : [];
        }),
      };
      if (nodeId) {
        await request(`/api/virtual-node/${nodeId}`, { method: "PUT", data: { settings, ...(apiToken ? { apiToken } : {}) } });
        form.setFieldValue("apiToken", undefined);
        onSaved(nodeId);
      } else {
        const result = await request<CreateNodeResponse>("/api/virtual-node", {
          method: "POST",
          data: { settings, zoneId: values.zoneId.trim(), apiToken },
        });
        onSaved(String(result.nodeId));
      }
      setFallbackRequired(false);
      toast.success(text("virtualNode.saved"));
    } catch (error) {
      const detail = formatErrorMessage(text("virtualNode.saveFailed"), error);
      if (detail.includes("CLOUDFLARE_FALLBACK_REQUIRED")) {
        setFallbackRequired(true);
        form.scrollToField("fallbackTarget", { focus: true });
        setSaveError(text("virtualNode.fallbackRequired"));
      } else {
        setSaveError(detail);
      }
    } finally {
      setBusy(false);
    }
  };

  const retry = async () => {
    setRetrying(true);
    try {
      await request(`/api/virtual-node/${nodeId}/retry`, { method: "POST", data: {} });
      toast.success(text("virtualNode.saved"));
    } catch (error) {
      toast.error(formatErrorMessage(text("virtualNode.saveFailed"), error));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      {toastHolder}
      {data ? (
        <Card
          title={text("virtualNode.initialization")}
          extra={
            <Button loading={retrying} onClick={retry}>
              {text("virtualNode.retry")}
            </Button>
          }
        >
          {data.zoneName} · {data.status} · {data.entrypoint || "—"}
          <br />
          {text("virtualNode.fallbackOrigin")}: {data.fallbackOrigin || "—"}
          {data.error ? <Alert type="warning" title={data.error} /> : null}
          {data.settings?.dnsRoutes
            ?.filter((route) => route.status)
            .map((route) => (
              <div key={String(route.clusterId)}>
                {text("entity.cluster")} #{String(route.clusterId)}: {route.status}
                {route.error ? ` — ${route.error}` : ""}
              </div>
            ))}
        </Card>
      ) : null}
      <Card>
        {saveError ? <Alert type="error" title={saveError} showIcon /> : null}
        <Form<Values>
          form={form}
          layout="vertical"
          onFinish={save}
          initialValues={{
            name: data?.settings?.name,
            isOn: data?.settings?.isOn ?? true,
            primaryClusterId: data?.settings?.primaryClusterId ? String(data.settings.primaryClusterId) : initialClusterId,
            secondaryClusterIds: data?.settings?.secondaryClusterIds?.map(String) ?? [],
            zoneId: data?.zoneId,
            fallbackTarget: data?.settings?.fallbackTarget,
          }}
        >
          <Form.Item name="name" label={text("cluster.nodeName")} rules={[{ required: true, whitespace: true, max: 255 }]}>
            <Input />
          </Form.Item>
          <Form.Item name="primaryClusterId" label={text("nodeCreate.nodeCluster")} rules={[{ required: true }]}>
            <ClusterSelector />
          </Form.Item>
          <Form.Item name="secondaryClusterIds" label={text("nodeSettings.secondaryClusters")}>
            <LocalClusterMultiSelect />
          </Form.Item>
          <Form.Item name="zoneId" label="Cloudflare Zone ID" rules={[{ required: true, pattern: /^[a-f0-9]{32}$/i }]}>
            <Input readOnly={Boolean(nodeId)} />
          </Form.Item>
          <Form.Item
            name="apiToken"
            label="Cloudflare API Token"
            rules={[{ required: !nodeId, whitespace: true }]}
            extra={text("virtualNode.permissions")}
          >
            <Input.Password autoComplete="new-password" placeholder={data?.hasApiToken ? text("virtualNode.tokenStored") : undefined} />
          </Form.Item>
          <Form.Item
            name="fallbackTarget"
            label={text("virtualNode.fallbackTarget")}
            extra={text("virtualNode.fallbackHelp")}
            rules={[{ required: fallbackRequired }]}
          >
            <Input readOnly={Boolean(data?.fallbackOrigin)} />
          </Form.Item>
          {clusterIds.map((id) => (
            <RouteField key={id} clusterId={id} value={drafts[id]} onChange={(draft) => setDrafts((previous) => ({ ...previous, [id]: draft }))} />
          ))}
          <Form.Item name="isOn" label={text("nodeSettings.enable")} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Alert type="info" title={text("virtualNode.routingHelp")} showIcon style={{ marginBottom: 16 }} />
          <Button type="primary" htmlType="submit" loading={busy}>
            {text(nodeId ? "common.save" : "virtualNode.create")}
          </Button>
        </Form>
      </Card>
      {nodeId && data ? <SSLModeCard nodeId={nodeId} zoneName={data.zoneName} /> : null}
      {data ? (
        <Card title={text("virtualNode.hostnames")}>
          <Table<VirtualNodeHostname>
            rowKey="hostname"
            dataSource={data.hostnames}
            columns={[
              { title: text("virtualNode.hostname"), dataIndex: "hostname" },
              { title: text("virtualNode.ownership"), dataIndex: "status" },
              { title: text("virtualNode.certificate"), dataIndex: "certificateStatus" },
              { title: text("virtualNode.error"), dataIndex: "error" },
            ]}
          />
        </Card>
      ) : null}
    </Space>
  );
}
