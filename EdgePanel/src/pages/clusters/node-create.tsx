import { useRef, useState, useEffect, useCallback } from "react";
import { request, useIntl, useNavigate, useSearchParams } from "@umijs/max";
import { PageContainer } from "@ant-design/pro-components";
import { StepsForm, ProCard, ProFormText, ProFormDigit, ProFormDependency, ProFormGroup } from "@ant-design/pro-components";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { ProFormInstance } from "@ant-design/pro-components";
import { Button, Form, Typography, Timeline, Flex, message, Alert, theme } from "antd";
import { CopyOutlined, ReloadOutlined } from "@ant-design/icons";
import { ClusterSelector } from "@/components/ClusterSelector";
import { NodeGrantSelector, NodeRegionSelector, NodeGroupSelector } from "@/components/BusinessSelectors";
import type { Node } from "@/pb/models/model_node_pb";
import type { NodeIPAddress } from "@/pb/models/model_node_ip_address_pb";
import type { NodeInstallStatus } from "@/pb/models/model_node_install_status_pb";
import type { APINode } from "@/pb/models/model_api_node_pb";
import LazySyntaxHighlighter, { type SyntaxThemeName } from "@/components/LazySyntaxHighlighter";
import { NodeIPAddressesInput, isValidIPFormat, parseIPInput } from "@/components/NodeIPAddressesInput";
import useThemeStore from "@/stores/themeStore";
import { formatErrorMessage, getErrorMessage } from "@/utils";

const { Text } = Typography;

const generateYamlConfig = (apiNodes: APINode[], node: Node): string => {
  const endpoints = apiNodes.filter((n) => n.isOn).flatMap((n) => n.accessAddrs || []);

  const endpointsYaml = endpoints.map((addr) => `  - "${addr}"`).join("\n");

  return `rpc.endpoints:
${endpointsYaml || '  - ""'}
nodeId: "${node.uniqueId}"
secret: "${node.secret}"`;
};

interface NodeInfoFormValues {
  nodeClusterId: string;
  nodeGroupId?: string;
  name?: string;
  nodeRegionId?: string;
  ipAddresses: NodeIPAddress[];
  sshHost: string;
  sshPort: number;
  nodeGrantId: string;
}

type InstallLog = {
  messageId: string;
  error?: string;
  color: "blue" | "green" | "red";
};

export default function NodeCreate() {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const formRef = useRef<ProFormInstance>(null);
  const { token } = theme.useToken();
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const [createdNodeId, setCreatedNodeId] = useState<string>();
  const [nodeInfo, setNodeInfo] = useState<Node>();
  const [apiNodes, setApiNodes] = useState<APINode[]>([]);
  const [installing, setInstalling] = useState(false);
  const [polling, setPolling] = useState(false);
  const [installStatus, setInstallStatus] = useState<NodeInstallStatus>();
  const [installLogs, setInstallLogs] = useState<InstallLog[]>([]);
  const syntaxTheme: SyntaxThemeName = isDarkMode ? "oneDark" : "oneLight";
  const syntaxCustomStyle = {
    backgroundColor: isDarkMode ? token.colorBgElevated : token.colorBgLayout,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: token.borderRadiusLG,
    fontSize: 14,
    margin: 0,
    padding: 16,
  };

  const loadNodeInfo = useCallback(async (nodeId: string) => {
    try {
      const [nodeRes, apiNodesRes] = await Promise.all([
        request<{ node?: Node }>(`/api/node/${nodeId}`),
        request<{ apiNodes?: APINode[] }>("/api/api-nodes"),
      ]);
      setNodeInfo(nodeRes.node);
      setApiNodes(apiNodesRes.apiNodes || []);
    } catch (error) {
      message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "nodeCreate.loadNodeFailed" }), error));
    }
  }, []);

  // 当节点名称是合法 IP 时，自动添加到 IP 地址列表
  const handleNameBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const name = e.target.value?.trim();
    if (!name) return;

    // 检查是否为合法的 IP 格式
    if (!isValidIPFormat(name)) return;

    // 获取当前 IP 列表
    const currentIps: NodeIPAddress[] = formRef.current?.getFieldValue("ipAddresses") || [];

    // 解析输入的 IP（支持 CIDR 和 IP 范围）
    const parsedIps = parseIPInput(name);

    // 检查是否已存在
    const existingIps = new Set(currentIps.map((ip) => ip.ip));
    const newIps = parsedIps.filter((ip) => !existingIps.has(ip));

    if (newIps.length === 0) return;

    // 创建新的 IP 地址条目
    const newIPAddresses: NodeIPAddress[] = newIps.map(
      (ip) =>
        ({
          id: "0",
          ip,
          canAccess: true,
          isOn: true,
        }) as NodeIPAddress,
    );

    // 合并到现有列表
    const mergedIps = [...currentIps, ...newIPAddresses];
    formRef.current?.setFieldValue("ipAddresses", mergedIps);
  };

  useEffect(() => {
    if (nodeInfo?.nodeLogin?.sshParams) {
      formRef.current?.setFieldsValue({
        installSshHost: nodeInfo.nodeLogin.sshParams.host,
        installSshPort: nodeInfo.nodeLogin.sshParams.port,
        installNodeGrantId: nodeInfo.nodeLogin.sshParams.grantId ? String(nodeInfo.nodeLogin.sshParams.grantId) : undefined,
      });
    }
  }, [nodeInfo]);

  useEffect(() => {
    if (!createdNodeId || !polling) return;

    let active = true;
    let pending = false;
    const timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try {
        const res = await request<{ installStatus?: NodeInstallStatus }>(`/api/node/${createdNodeId}/install-status`);
        if (!active) return;
        const status = res.installStatus;
        if (!status || (!status.isRunning && !status.isFinished)) {
          throw new Error(intlRef.current.formatMessage({ id: "nodeCreate.emptyStatus" }));
        }
        setInstallStatus(status);

        if (status?.isFinished) {
          setPolling(false);
          clearInterval(timer);
          setInstalling(false);
          if (status.isOk) {
            message.success(intlRef.current.formatMessage({ id: "cluster.installSuccess" }));
            setInstallLogs((prev) => [...prev, { messageId: "cluster.installComplete", color: "green" }]);
          } else {
            message.error(status.error || intlRef.current.formatMessage({ id: "nodeCreate.installFailed" }));
            setInstallLogs((prev) => [...prev, { messageId: "nodeCreate.installFailed", error: status.error, color: "red" }]);
          }
        } else if (status?.isRunning) {
          setInstallLogs((prev) => {
            if (prev[prev.length - 1]?.messageId !== "cluster.installing") {
              return [...prev, { messageId: "cluster.installing", color: "blue" }];
            }
            return prev;
          });
        }
      } catch (error) {
        if (!active) return;
        clearInterval(timer);
        setPolling(false);
        setInstalling(false);
        const prefix = intlRef.current.formatMessage({ id: "nodeCreate.loadStatusFailed" });
        setInstallLogs((prev) => [...prev, { messageId: "nodeCreate.loadStatusFailed", error: getErrorMessage(error, ""), color: "red" }]);
        message.error(formatErrorMessage(prefix, error));
      } finally {
        pending = false;
      }
    }, 1000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [createdNodeId, polling]);

  const handleCreateNode = async (values: NodeInfoFormValues) => {
    const { name, ipAddresses } = values;

    try {
      const res = await request<{ nodeId?: string | number }>("/api/node", {
        method: "POST",
        data: {
          name: name || (ipAddresses?.length > 0 ? ipAddresses[0].ip : ""),
          nodeClusterId: Number(values.nodeClusterId),
          nodeGroupId: values.nodeGroupId ? Number(values.nodeGroupId) : 0,
          nodeRegionId: values.nodeRegionId ? Number(values.nodeRegionId) : 0,
          ipAddresses: ipAddresses,
          nodeLogin: values.sshHost
            ? {
                name: "SSH",
                type: "ssh",
                sshParams: {
                  host: values.sshHost,
                  port: values.sshPort || 22,
                  grantId: values.nodeGrantId ? Number(values.nodeGrantId) : 0,
                },
              }
            : undefined,
        },
      });

      const nodeId = String(res.nodeId);
      setCreatedNodeId(nodeId);
      await loadNodeInfo(nodeId);
      message.success(intl.formatMessage({ id: "cluster.createNodeSuccess" }));
      return true;
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "nodeCreate.createFailed" }), error));
      return false;
    }
  };

  const handleInstall = async () => {
    if (!createdNodeId || !nodeInfo) return;

    try {
      setInstalling(true);
      setPolling(false);
      setInstallLogs([{ messageId: "nodeCreate.starting", color: "blue" }]);
      setInstallStatus(undefined);

      // Check if SSH info has changed
      const sshForm = formRef.current?.getFieldsValue(["installSshHost", "installSshPort", "installNodeGrantId"]);
      const currentLogin = nodeInfo.nodeLogin?.sshParams;

      const hasChanged =
        sshForm.installSshHost !== currentLogin?.host ||
        sshForm.installSshPort !== currentLogin?.port ||
        String(sshForm.installNodeGrantId) !== String(currentLogin?.grantId || 0);

      if (hasChanged) {
        setInstallLogs((prev) => [...prev, { messageId: "nodeCreate.sshChanged", color: "blue" }]);
        await request(`/api/node/${createdNodeId}/login`, {
          method: "PUT",
          data: {
            nodeLogin: {
              id: nodeInfo.nodeLogin?.id || 0,
              name: "SSH",
              type: "ssh",
              sshParams: {
                host: sshForm.installSshHost,
                port: sshForm.installSshPort,
                grantId: Number(sshForm.installNodeGrantId),
              },
            },
          },
        });
        setInstallLogs((prev) => [...prev, { messageId: "nodeCreate.sshUpdated", color: "blue" }]);
        // Refresh node info
        await loadNodeInfo(createdNodeId);
        // const nodeRes = await request(`/api/node/${createdNodeId}`);
        // setNodeInfo(nodeRes.data.node);
      }

      await request(`/api/node/${createdNodeId}/install`, {
        method: "POST",
      });
      setPolling(true);
    } catch (error) {
      setInstalling(false);
      setInstallLogs((prev) => [...prev, { messageId: "cluster.startInstallFailed", color: "red" }]);
      message.error(formatErrorMessage(intl.formatMessage({ id: "cluster.startInstallFailed" }), error));
    }
  };

  const handleCopyConfig = () => {
    if (!nodeInfo) return;
    const config = generateYamlConfig(apiNodes, nodeInfo);
    navigator.clipboard.writeText(config);
    message.success(intl.formatMessage({ id: "nodeCreate.copied" }));
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "nodeCreate.title" }) }}
    >
      <ProCard>
        <StepsForm
          formRef={formRef}
          onFinish={async () => {
            navigate("/clusters/nodes");
            return true;
          }}
          formProps={{
            validateMessages: { required: intl.formatMessage({ id: "nodeCreate.required" }, { label: "${label}" }) },
          }}
          submitter={{
            render: (props) => {
              if (props.step === 0) {
                return (
                  <Button type="primary" onClick={() => props.onSubmit?.()}>
                    {intl.formatMessage({ id: "nodeCreate.next" })}
                  </Button>
                );
              }
              if (props.step === 1) {
                return (
                  <Button type="primary" onClick={() => props.onSubmit?.()}>
                    {intl.formatMessage({ id: "nodeCreate.finish" })}
                  </Button>
                );
              }
              return null;
            },
          }}
        >
          {/* Step 1: 节点信息 */}
          <StepsForm.StepForm<NodeInfoFormValues>
            name="nodeInfo"
            title={intl.formatMessage({ id: "nodeCreate.nodeInfo" })}
            initialValues={{ nodeClusterId: searchParams.get("clusterId") ?? undefined }}
            onFinish={handleCreateNode}
          >
            <ProCard title={intl.formatMessage({ id: "nodeCreate.basicInfo" })} style={{ marginBottom: 16 }} size="small" variant="borderless">
              <Form.Item
                name="nodeClusterId"
                label={intl.formatMessage({ id: "nodeCreate.nodeCluster" })}
                rules={[{ required: true, message: intl.formatMessage({ id: "nodeCreate.chooseCluster" }) }]}
              >
                <ClusterSelector />
              </Form.Item>

              <ProFormText
                name="name"
                label={intl.formatMessage({ id: "cluster.nodeName" })}
                placeholder={intl.formatMessage({ id: "nodeCreate.namePlaceholder" })}
                rules={[{ required: true, message: intl.formatMessage({ id: "nodeCreate.enterName" }) }]}
                fieldProps={{ onBlur: handleNameBlur }}
              />

              <Form.Item name="nodeRegionId" label={intl.formatMessage({ id: "nodeCreate.nodeRegion" })}>
                <NodeRegionSelector />
              </Form.Item>

              <ProFormDependency name={["nodeClusterId"]}>
                {({ nodeClusterId }) => (
                  <Form.Item name="nodeGroupId" label={intl.formatMessage({ id: "nodeCreate.nodeGroup" })}>
                    <NodeGroupSelector nodeClusterId={nodeClusterId} />
                  </Form.Item>
                )}
              </ProFormDependency>

              <Form.Item
                name="ipAddresses"
                label={intl.formatMessage({ id: "cluster.ipAddress" })}
                rules={[{ required: true, message: intl.formatMessage({ id: "nodeCreate.enterIps" }) }]}
              >
                <NodeIPAddressesInput />
              </Form.Item>
            </ProCard>

            <ProCard title={intl.formatMessage({ id: "nodeCreate.installInfo" })} size="small" variant="borderless">
              <ProFormGroup>
                <ProFormText
                  name="sshHost"
                  label={intl.formatMessage({ id: "nodeCreate.sshHost" })}
                  placeholder={intl.formatMessage({ id: "nodeCreate.sshHostPlaceholder" })}
                  width="md"
                />

                <ProFormDigit
                  name="sshPort"
                  label={intl.formatMessage({ id: "nodeCreate.sshPort" })}
                  initialValue={22}
                  min={1}
                  max={65535}
                  width="sm"
                />
              </ProFormGroup>

              <Form.Item name="nodeGrantId" label={intl.formatMessage({ id: "nodeCreate.sshGrant" })}>
                <NodeGrantSelector />
              </Form.Item>
            </ProCard>
          </StepsForm.StepForm>

          {/* Step 2: 安装节点 */}
          <StepsForm.StepForm name="install" title={intl.formatMessage({ id: "nodeCreate.installNode" })}>
            <Flex vertical gap="large" style={{ width: "100%" }}>
              <ProCard title={intl.formatMessage({ id: "nodeCreate.remoteInstall" })} variant="borderless">
                <Flex vertical gap="large" style={{ width: "100%" }}>
                  <ProCard title={intl.formatMessage({ id: "nodeCreate.installInfo" })} variant="borderless">
                    <ProFormGroup>
                      <ProFormText name="installSshHost" label={intl.formatMessage({ id: "nodeCreate.sshHost" })} width="md" />
                      <ProFormDigit name="installSshPort" label={intl.formatMessage({ id: "nodeCreate.sshPort" })} min={1} max={65535} width="sm" />
                    </ProFormGroup>
                    <Form.Item name="installNodeGrantId" label={intl.formatMessage({ id: "nodeCreate.sshGrant" })}>
                      <NodeGrantSelector />
                    </Form.Item>

                    <Flex vertical gap="small" style={{ width: "100%" }}>
                      <Button
                        type="primary"
                        icon={<ReloadOutlined spin={installing} />}
                        onClick={handleInstall}
                        loading={installing}
                        disabled={installing}
                      >
                        {installing
                          ? intl.formatMessage({ id: "nodeCreate.installing" })
                          : intl.formatMessage({ id: "nodeCreate.remoteInstallButton" })}
                      </Button>

                      {installLogs.length > 0 && (
                        <Timeline
                          style={{ marginTop: 16 }}
                          items={installLogs.map((log, index) => ({
                            key: index,
                            children: log.error
                              ? `${intl.formatMessage({ id: log.messageId })}: ${log.error}`
                              : intl.formatMessage({ id: log.messageId }),
                            color: log.color,
                          }))}
                        />
                      )}

                      {installStatus?.isFinished && !installStatus.isOk && (
                        <Alert
                          type="error"
                          title={intl.formatMessage({ id: "nodeCreate.installFailed" })}
                          description={installStatus.error}
                          showIcon
                        />
                      )}

                      {installStatus?.isFinished && installStatus.isOk && (
                        <Alert type="success" title={intl.formatMessage({ id: "nodeCreate.installSuccess" })} showIcon />
                      )}
                    </Flex>
                  </ProCard>
                </Flex>
              </ProCard>

              <ProCard title={intl.formatMessage({ id: "nodeCreate.manualInstall" })} variant="borderless">
                <Flex vertical gap="small" style={{ width: "100%" }}>
                  <ProCard variant="borderless" size="small">
                    <Text strong>{intl.formatMessage({ id: "nodeCreate.configFile" })}</Text>
                    <Text code>configs/api_node.yaml</Text>
                  </ProCard>

                  <ProCard
                    title={intl.formatMessage({ id: "nodeCreate.configContent" })}
                    variant="borderless"
                    size="small"
                    extra={
                      <Button icon={<CopyOutlined />} onClick={handleCopyConfig}>
                        {intl.formatMessage({ id: "nodeCreate.copy" })}
                      </Button>
                    }
                  >
                    {nodeInfo ? (
                      <LazySyntaxHighlighter
                        language="yaml"
                        theme={syntaxTheme}
                        customStyle={syntaxCustomStyle}
                        codeTagProps={{ style: { background: "transparent" } }}
                      >
                        {generateYamlConfig(apiNodes, nodeInfo)}
                      </LazySyntaxHighlighter>
                    ) : (
                      <Text type="secondary">{intl.formatMessage({ id: "nodeCreate.loadingConfig" })}</Text>
                    )}
                  </ProCard>
                </Flex>
              </ProCard>
            </Flex>
          </StepsForm.StepForm>
        </StepsForm>
      </ProCard>
    </PageContainer>
  );
}
