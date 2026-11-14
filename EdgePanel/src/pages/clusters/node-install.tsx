import { PageContainer } from "@ant-design/pro-components";
import { ProCard, ProFormText, ProFormDigit, ProFormGroup } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Button, Form, Timeline, Alert, Typography, Flex, message, theme } from "antd";
import { request, useIntl, useLocation, useNavigate, useParams } from "@umijs/max";
import { getNodeTabList } from "./_shared/nodeTabList";
import { clusterQueryKeys } from "@/queries/keys";
import { getNodeInstall } from "@/services/clusters";
import { NodeGrantSelector } from "@/components/BusinessSelectors";
import type { Node } from "@/pb/models/model_node_pb";
import type { APINode } from "@/pb/models/model_api_node_pb";
import type { NodeInstallStatus } from "@/pb/models/model_node_install_status_pb";
import { useState, useEffect, useRef } from "react";
import { ReloadOutlined, CopyOutlined } from "@ant-design/icons";
import LazySyntaxHighlighter, { type SyntaxThemeName } from "@/components/LazySyntaxHighlighter";
import useThemeStore from "@/stores/themeStore";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const generateYamlConfig = (apiNodes: APINode[], node: Node) => {
  const endpoints = apiNodes.filter((n) => n.isOn).flatMap((n) => n.accessAddrs || []);

  const endpointsYaml = endpoints.map((addr) => `  - "${addr}"`).join("\n");

  return `rpc.endpoints:
${endpointsYaml || '  - ""'}
nodeId: "${node.uniqueId}"
secret: "${node.secret}"`;
};

class EmptyInstallStatusError extends Error {}

export default function NodeInstall() {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const text = (id: string) => intl.formatMessage({ id });
  const { nodeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery<{ node?: Node; apiNodes: APINode[] }>({
    queryKey: clusterQueryKeys.nodeInstall(nodeId),
    queryFn: () => getNodeInstall(nodeId),
    enabled: Boolean(nodeId),
  });
  const data = query.data;
  const [form] = Form.useForm();
  const { token } = theme.useToken();
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const pageContainerLoading = query.isPending && !query.data;

  const [installing, setInstalling] = useState(false);
  const [polling, setPolling] = useState(false);
  const [installLogs, setInstallLogs] = useState<
    Array<{
      kind: "prepare" | "sshUpdated" | "submitted" | "connecting" | "installing" | "complete" | "failed" | "pollFailed" | "pollEmpty";
      error?: unknown;
    }>
  >([]);
  const [installStatus, setInstallStatus] = useState<NodeInstallStatus | undefined>();
  const syntaxTheme: SyntaxThemeName = isDarkMode ? "oneDark" : "oneLight";
  const syntaxCustomStyle = {
    backgroundColor: isDarkMode ? token.colorBgElevated : token.colorBgLayout,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: token.borderRadiusLG,
    fontSize: 14,
    margin: 0,
    padding: 16,
  };

  useEffect(() => {
    if (data?.node?.nodeLogin?.sshParams) {
      form.setFieldsValue({
        host: data.node.nodeLogin.sshParams.host,
        port: data.node.nodeLogin.sshParams.port,
        grantId: data.node.nodeLogin.sshParams.grantId ? String(data.node.nodeLogin.sshParams.grantId) : undefined,
        username: "root", // Keep default for form state even if hidden, or remove if unused
      });
    }
  }, [data?.node, form]);

  const handleInstall = async () => {
    try {
      await form.validateFields();
      const values = form.getFieldsValue();

      setInstalling(true);
      setPolling(false);
      setInstallLogs([{ kind: "prepare" }]);
      setInstallStatus(undefined);

      const currentNode = data?.node;
      const currentLogin = currentNode?.nodeLogin?.sshParams;

      const hasChanged =
        values.host !== currentLogin?.host || values.port !== currentLogin?.port || String(values.grantId) !== String(currentLogin?.grantId || "");

      if (hasChanged) {
        await request(`/api/node/${nodeId}/login`, {
          method: "PUT",
          data: {
            nodeLogin: {
              id: currentNode?.nodeLogin?.id || 0,
              name: "SSH",
              type: "ssh",
              sshParams: {
                host: values.host,
                port: values.port,
                grantId: Number(values.grantId),
                username: "root", // Force root if not in UI
              },
            },
          },
        });
        setInstallLogs((prev) => [...prev, { kind: "sshUpdated" }]);
      }

      await request(`/api/node/${nodeId}/install`, {
        method: "POST",
      });
      setInstallLogs((prev) => [...prev, { kind: "submitted" }, { kind: "connecting" }]);
      setPolling(true);
    } catch (error) {
      message.error(formatErrorMessage(text("nodeInstall.failed"), error));
      setInstalling(false);
    }
  };

  useEffect(() => {
    if (!polling) return;

    let active = true;
    let pending = false;
    const pollInterval = setInterval(async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await request<{ installStatus?: NodeInstallStatus }>(`/api/node/${nodeId}/install-status`);
        if (!active) return;
        const status = response.installStatus;
        if (!status || (!status.isRunning && !status.isFinished)) {
          throw new EmptyInstallStatusError();
        }

        setInstallStatus(status);

        if (status?.isRunning) {
          setInstallLogs((prev) => {
            if (prev[prev.length - 1]?.kind !== "installing") {
              return [...prev, { kind: "installing" }];
            }
            return prev;
          });
        }

        if (status?.isFinished) {
          setPolling(false);
          setInstalling(false);
          clearInterval(pollInterval);
          if (status.isOk) {
            setInstallLogs((prev) => [...prev, { kind: "complete" }]);
            message.success(intlRef.current.formatMessage({ id: "nodeInstall.success" }));
          } else {
            setInstallLogs((prev) => [...prev, { kind: "failed", error: status.error }]);
            message.error(status.error || intlRef.current.formatMessage({ id: "nodeInstall.failed" }));
          }
        }
      } catch (error) {
        if (!active) return;
        console.error("Failed to poll install status:", error);
        setPolling(false);
        setInstalling(false);
        clearInterval(pollInterval);
        if (error instanceof EmptyInstallStatusError) {
          setInstallLogs((prev) => [...prev, { kind: "pollEmpty" }]);
          message.error(intlRef.current.formatMessage({ id: "nodeInstall.pollEmpty" }));
        } else {
          setInstallLogs((prev) => [...prev, { kind: "pollFailed", error }]);
          message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "nodeInstall.pollFailed" }), error));
        }
      } finally {
        pending = false;
      }
    }, 2000);

    return () => {
      active = false;
      clearInterval(pollInterval);
    };
  }, [polling, nodeId]);

  const handleCopyConfig = () => {
    if (!data?.node || !data?.apiNodes) return;
    const config = generateYamlConfig(data.apiNodes, data.node);
    navigator.clipboard.writeText(config);
    message.success(text("nodeInstall.configCopied"));
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: data?.node?.name,
        fallbackEntityLabel: text("entity.node"),
        tabList: getNodeTabList(nodeId!),
      })}
      header={{ title: data?.node?.name || text("page.installNode") }}
      loading={pageContainerLoading}
      tabList={getNodeTabList(nodeId!)}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
    >
      <Flex vertical gap="large" style={{ width: "100%" }}>
        <ProCard title={text("nodeInstall.remote")} variant="borderless">
          <Form form={form} layout="vertical">
            <ProFormGroup>
              <ProFormText
                name="host"
                label={text("nodeInstall.host")}
                width="md"
                placeholder="192.168.1.100"
                rules={[{ required: true, message: text("nodeInstall.hostRequired") }]}
              />
              <ProFormDigit
                name="port"
                label={text("nodeInstall.sshPort")}
                width="sm"
                fieldProps={{ precision: 0 }}
                initialValue={22}
                min={1}
                max={65535}
              />
            </ProFormGroup>
            <Form.Item name="grantId" label={text("nodeInstall.sshGrant")}>
              <NodeGrantSelector />
            </Form.Item>
            <Button type="primary" onClick={handleInstall} loading={installing} disabled={installing} icon={<ReloadOutlined spin={installing} />}>
              {text(installing ? "nodeInstall.installing" : "nodeInstall.start")}
            </Button>
          </Form>

          {installLogs.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <Timeline
                items={installLogs.map((log, index) => ({
                  key: index,
                  children: log.error ? formatErrorMessage(text(`nodeInstall.${log.kind}`), log.error) : text(`nodeInstall.${log.kind}`),
                  color:
                    log.kind === "failed" || log.kind === "pollFailed" || log.kind === "pollEmpty"
                      ? "red"
                      : log.kind === "complete"
                        ? "green"
                        : "blue",
                }))}
              />
            </div>
          )}

          {installStatus?.isFinished && (
            <Alert
              style={{ marginTop: 16 }}
              type={installStatus.isOk ? "success" : "error"}
              title={text(installStatus.isOk ? "nodeInstall.success" : "nodeInstall.failed")}
              description={installStatus.error}
              showIcon
            />
          )}
        </ProCard>

        <ProCard title={text("nodeInstall.manual")} variant="borderless">
          <Typography.Paragraph>
            {intl.formatMessage({ id: "nodeInstall.saveConfig" }, { path: <Typography.Text code>configs/api_node.yaml</Typography.Text> })}
          </Typography.Paragraph>

          <div style={{ position: "relative" }}>
            <LazySyntaxHighlighter
              language="yaml"
              theme={syntaxTheme}
              customStyle={syntaxCustomStyle}
              codeTagProps={{ style: { background: "transparent" } }}
            >
              {data?.node && data?.apiNodes ? generateYamlConfig(data.apiNodes, data.node) : ""}
            </LazySyntaxHighlighter>
          </div>

          <Button type="primary" onClick={handleCopyConfig} style={{ marginTop: 8 }} icon={<CopyOutlined />}>
            {text("nodeInstall.copyConfig")}
          </Button>
        </ProCard>
      </Flex>
    </PageContainer>
  );
}
