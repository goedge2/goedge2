import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Table, Button, Modal, Form, Input, Switch, Space, Tag, Popconfirm, message, Progress, Card, Alert, Typography, Flex, theme } from "antd";
import { ColumnsType } from "antd/es/table";
import { PageContainer } from "@ant-design/pro-components";
import { request, useIntl, useLocation, useNavigate } from "@umijs/max";
import { settingQueryKeys } from "@/queries/keys";
import { findApiNode, listApiNodes } from "@/services/settings";
import { FormOutlined, DeleteOutlined, PlusOutlined, CopyOutlined } from "@ant-design/icons";
import { useAdvancedSettingTabs } from "./_shared/useAdvancedSettingTabs";
import { MultiListenPortInput } from "@/components/MultiListenPortInput";
import { AccessAddrsInput } from "@/components/AccessAddrsInput";
import LazySyntaxHighlighter, { SyntaxThemeName } from "@/components/LazySyntaxHighlighter";
import type { NetworkAddress } from "@/pb/models/model_network_address_pb";
import useThemeStore from "@/stores/themeStore";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const { Paragraph } = Typography;

interface APINodeStatus {
  buildVersion?: string;
  cpuUsage?: number;
  memoryUsage?: number;
  isActive?: boolean;
}

interface APINode {
  id: number;
  name: string;
  description: string;
  isOn: boolean;
  isPrimary: boolean;
  accessAddrs: string[];
  status?: APINodeStatus;
  http?: { isOn: boolean; listen: NetworkAddress[] };
  https?: { isOn: boolean; listen: NetworkAddress[] };
  typedAccessAddrs?: NetworkAddress[];
}

interface ApiNodeFormValues {
  name: string;
  description?: string;
  isOn: boolean;
  isPrimary?: boolean;
  http: { isOn: boolean; listen: NetworkAddress[] };
  typedAccessAddrs: NetworkAddress[];
}

interface ApiNodeFormModalProps {
  open: boolean;
  node?: APINode;
  onCancel: () => void;
  onOk: () => void;
}

const ApiNodeFormModal = ({ open, node, onCancel, onOk }: ApiNodeFormModalProps) => {
  const intl = useIntl();
  const [form] = Form.useForm<ApiNodeFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const { token } = theme.useToken();
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const isEdit = !!node;
  const detailQuery = useQuery({
    queryKey: settingQueryKeys.apiNode(node?.id),
    queryFn: ({ signal }) => {
      if (!node) {
        throw new Error("未选择 API 节点");
      }
      return findApiNode(node.id, signal);
    },
    enabled: open && isEdit,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const detailNode = detailQuery.data?.apiNode;
  const detailLoading = isEdit && detailQuery.isPending;
  const detailUnavailable = isEdit && !detailNode;
  const hasApiCredentials = Boolean(detailNode?.uniqueId?.trim() && detailNode?.secret?.trim());
  const apiYaml = hasApiCredentials ? (detailQuery.data?.configYAML ?? "") : "";
  const databaseConfigIncluded = detailQuery.data?.databaseConfigIncluded ?? false;

  useEffect(() => {
    if (!open || (isEdit && !detailNode)) {
      return;
    }
    form.setFieldsValue({
      name: detailNode?.name ?? "",
      description: detailNode?.description ?? "",
      isOn: detailNode?.isOn ?? true,
      isPrimary: detailNode?.isPrimary ?? false,
      http: detailNode?.http ?? { isOn: true, listen: [] },
      typedAccessAddrs: detailNode?.typedAccessAddrs ?? [],
    });
  }, [form, open, isEdit, detailNode]);
  const syntaxTheme: SyntaxThemeName = isDarkMode ? "oneDark" : "oneLight";
  const syntaxCustomStyle = {
    backgroundColor: isDarkMode ? token.colorBgElevated : token.colorBgLayout,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: token.borderRadiusLG,
    fontSize: 14,
    margin: 0,
    padding: 16,
  };

  const handleCopyConfig = async () => {
    if (!apiYaml) {
      return;
    }

    try {
      await navigator.clipboard.writeText(apiYaml);
      message.success(intl.formatMessage({ id: "advanced.copiedConfig" }));
    } catch (error) {
      console.error("复制 goedge2.yaml 节点配置失败:", error);
      message.error(formatErrorMessage("复制失败", error));
    }
  };

  const onFinish = async (values: ApiNodeFormValues) => {
    try {
      setSubmitting(true);
      if (node) {
        if (!detailNode) {
          return;
        }
        await request(`/api/api-nodes/${node.id}`, {
          method: "PUT",
          data: {
            id: node.id,
            name: values.name,
            description: values.description,
            isOn: values.isOn,
            isPrimary: values.isPrimary,
            http: { ...values.http, isOn: true },
            typedAccessAddrs: values.typedAccessAddrs,
            https: detailNode.https,
          },
        });
        message.success(intl.formatMessage({ id: "common.updateSucceeded" }));
      } else {
        await request("/api/api-nodes", {
          method: "POST",
          data: {
            name: values.name,
            description: values.description,
            isOn: values.isOn,
            http: { ...values.http, isOn: true },
            typedAccessAddrs: values.typedAccessAddrs,
          },
        });
        message.success(intl.formatMessage({ id: "common.createSucceeded" }));
      }
      onOk();
    } catch (error) {
      console.error(isEdit ? "修改API节点失败:" : "创建API节点失败:", error);
      message.error(formatErrorMessage(isEdit ? "修改失败" : "创建失败", error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={intl.formatMessage({ id: isEdit ? "advanced.apiEdit" : "advanced.apiCreate" })}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      okButtonProps={{ disabled: detailUnavailable }}
      width={{ xs: "90%", sm: "80%", md: "70%", lg: "60%", xl: "50%", xxl: "40%" }}
      afterOpenChange={(visible) => {
        if (!visible) {
          form.resetFields();
        }
      }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        disabled={submitting || detailUnavailable}
        initialValues={{
          isOn: true,
        }}
      >
        <Form.Item
          name="name"
          label={intl.formatMessage({ id: "advanced.nodeName" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterNodeName" }) }]}
        >
          <Input placeholder={intl.formatMessage({ id: "advanced.enterNodeName" })} />
        </Form.Item>

        <Form.Item name="description" label={intl.formatMessage({ id: "advanced.description" })}>
          <Input.TextArea rows={3} placeholder={intl.formatMessage({ id: "advanced.enterDescription" })} />
        </Form.Item>

        <Form.Item name="isOn" label={intl.formatMessage({ id: "common.enable" })} valuePropName="checked">
          <Switch checkedChildren={intl.formatMessage({ id: "common.enable" })} unCheckedChildren={intl.formatMessage({ id: "common.disable" })} />
        </Form.Item>

        <Form.Item
          name={["http", "listen"]}
          label={intl.formatMessage({ id: "advanced.httpListen" })}
          help={intl.formatMessage({ id: "advanced.listenHelp" })}
        >
          <MultiListenPortInput />
        </Form.Item>

        {/* TODO: 后期实现 HTTPS 结构化编辑表单 */}

        <Form.Item
          name="typedAccessAddrs"
          label={intl.formatMessage({ id: "advanced.accessAddress" })}
          help={intl.formatMessage({ id: "advanced.accessAddressHelp" })}
        >
          <AccessAddrsInput />
        </Form.Item>

        {/* TODO: 后期实现 REST API 结构化编辑表单 */}

        {isEdit && (
          <Form.Item name="isPrimary" label={intl.formatMessage({ id: "advanced.primary" })} valuePropName="checked">
            <Switch checkedChildren={intl.formatMessage({ id: "common.yes" })} unCheckedChildren={intl.formatMessage({ id: "common.no" })} />
          </Form.Item>
        )}

        {isEdit && (
          <Card
            size="small"
            title="goedge2.yaml"
            loading={detailLoading}
            extra={
              <Button icon={<CopyOutlined />} onClick={handleCopyConfig} disabled={!apiYaml}>
                {intl.formatMessage({ id: "advanced.copyConfig" })}
              </Button>
            }
          >
            <Flex vertical gap="small" style={{ width: "100%" }}>
              <Paragraph style={{ marginBottom: 0 }}>
                {intl.formatMessage({ id: databaseConfigIncluded ? "advanced.saveConfig" : "advanced.saveIdentity" })}
              </Paragraph>

              {detailQuery.isError ? (
                <Alert
                  showIcon
                  type="error"
                  title={formatErrorMessage(intl.formatMessage({ id: "advanced.readDetailFailed" }), detailQuery.error)}
                  action={
                    <Button disabled={detailQuery.isFetching} onClick={() => void detailQuery.refetch()}>
                      {intl.formatMessage({ id: "common.retry" })}
                    </Button>
                  }
                />
              ) : detailUnavailable ? (
                <Alert showIcon type="warning" title={intl.formatMessage({ id: "advanced.nodeMissing" })} />
              ) : hasApiCredentials ? (
                <>
                  {!databaseConfigIncluded && <Alert showIcon type="warning" title={intl.formatMessage({ id: "advanced.databaseMissing" })} />}
                  <LazySyntaxHighlighter
                    language="yaml"
                    theme={syntaxTheme}
                    customStyle={syntaxCustomStyle}
                    codeTagProps={{ style: { background: "transparent" } }}
                  >
                    {apiYaml}
                  </LazySyntaxHighlighter>
                </>
              ) : (
                <Alert showIcon type="warning" title={intl.formatMessage({ id: "advanced.missingCredentials" })} />
              )}
            </Flex>
          </Card>
        )}
      </Form>
    </Modal>
  );
};

export default function ApiNodes() {
  const intl = useIntl();
  const advSettingTabList = useAdvancedSettingTabs();
  const query = useQuery<{ apiNodes: APINode[] }>({
    queryKey: settingQueryKeys.apiNodes(),
    queryFn: () => listApiNodes(),
  });
  const { apiNodes } = query.data ?? { apiNodes: [] };
  const loading = query.isPending || query.isFetching;
  const pageContainerLoading = loading && !apiNodes;
  const location = useLocation();
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = useState(false);
  const [currentNode, setCurrentNode] = useState<APINode | undefined>(undefined);

  const handleDelete = async (nodeId: number) => {
    try {
      await request(`/api/api-nodes/${nodeId}`, { method: "DELETE" });
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage("删除失败", error));
    }
  };

  const columns: ColumnsType<APINode> = [
    {
      title: intl.formatMessage({ id: "common.name" }),
      dataIndex: "name",
      render: (_, record) => (
        <Flex vertical align="flex-start" gap={4}>
          <span>{record.name}</span>
          {record.isPrimary ? <Tag color="blue">{intl.formatMessage({ id: "advanced.primary" })}</Tag> : null}
        </Flex>
      ),
    },
    {
      title: intl.formatMessage({ id: "advanced.address" }),
      dataIndex: "accessAddrs",
      render: (_: unknown, record: APINode) => {
        if (record.typedAccessAddrs?.length) {
          return record.typedAccessAddrs.map((addr: NetworkAddress) => `${addr.protocol}://${addr.host}:${addr.portRange}`).join(", ");
        }
        return record.accessAddrs?.join(", ") || "-";
      },
    },
    {
      title: intl.formatMessage({ id: "advanced.version" }),
      key: "buildVersion",
      render: (_, record) => record.status?.buildVersion || "-",
    },
    {
      title: "CPU",
      key: "cpuUsage",
      render: (_, record) => (record.status?.cpuUsage != null ? <Progress percent={Math.round(record.status.cpuUsage * 100)} size="small" /> : "-"),
    },
    {
      title: intl.formatMessage({ id: "dashboard.memory" }),
      key: "memoryUsage",
      render: (_, record) =>
        record.status?.memoryUsage != null ? <Progress percent={Math.round(record.status.memoryUsage * 100)} size="small" /> : "-",
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      render: (v: boolean) =>
        v ? (
          <Tag color="green">{intl.formatMessage({ id: "common.enabled" })}</Tag>
        ) : (
          <Tag color="red">{intl.formatMessage({ id: "common.disabled" })}</Tag>
        ),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button
            icon={<FormOutlined />}
            size="small"
            onClick={() => {
              setCurrentNode(record);
              setModalOpen(true);
            }}
          />
          <Popconfirm title={intl.formatMessage({ id: "common.confirmDelete" })} onConfirm={() => handleDelete(record.id)}>
            <Button danger icon={<DeleteOutlined />} size="small" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        tabList: advSettingTabList,
      })}
      header={{ title: intl.formatMessage({ id: "menu.settings.apiNodes" }) }}
      loading={pageContainerLoading}
      tabList={advSettingTabList}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
      extra={
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setCurrentNode(undefined);
            setModalOpen(true);
          }}
        >
          {intl.formatMessage({ id: "advanced.apiCreate" })}
        </Button>
      }
    >
      <Table<APINode> columns={columns} dataSource={apiNodes} rowKey={(record) => String(record.id)} pagination={false} loading={loading} />

      {modalOpen && (
        <ApiNodeFormModal
          key={currentNode?.id ?? "new"}
          open={modalOpen}
          node={currentNode}
          onCancel={() => setModalOpen(false)}
          onOk={() => {
            setModalOpen(false);
            void query.refetch();
          }}
        />
      )}
    </PageContainer>
  );
}
