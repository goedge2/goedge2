import { CheckCircleOutlined, DeleteOutlined, EyeOutlined, PlusOutlined } from "@ant-design/icons";
import { PageContainer, type ProColumns, ProTable } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { NavLink, request, useIntl, useNavigate, useParams, useSearchParams } from "@umijs/max";
import { Alert, Button, Card, Form, Input, Modal, Popconfirm, Select, Space, TableProps, Tabs, type TabsProps, Tag } from "antd";
import { useEffect, useState } from "react";
import TableActionIcon from "@/components/TableActionIcon";
import PasswordInput from "@/components/PasswordInput";
import type { NodeCluster } from "@/pb/models/model_node_cluster_pb";
import type { NodeGrant } from "@/pb/models/model_node_grant_pb";
import type { Node } from "@/pb/models/model_node_pb";
import type { ListEnabledNodeGrantsResponse } from "@/pb/service_node_grant_pb";
import { clusterQueryKeys } from "@/queries/keys";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { getNodeGrantDetail, listNodeGrants } from "@/services/clusters";
import { withDefaultPageSize } from "@/services/pagination";
import { formatErrorMessage, getErrorMessage } from "@/utils";

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
};

// 认证列表组件
const NodeGrantList = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };
  const query = useQuery<ListEnabledNodeGrantsResponse>({
    queryKey: clusterQueryKeys.nodeGrants(effectiveSearchParams),
    queryFn: () => listNodeGrants(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const onTableChange: TableProps<NodeGrant>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newParams = new URLSearchParams(searchParams);

    if (pagination.current) {
      newParams.set("page", String(pagination.current));
    } else {
      newParams.delete("page");
    }
    if (pagination.pageSize) {
      newParams.set("size", String(pagination.pageSize));
    }

    if (s.order && s.columnKey) {
      newParams.set("sortField", s.columnKey as string);
      newParams.set("sortOrder", s.order);
    } else {
      newParams.delete("sortField");
      newParams.delete("sortOrder");
    }

    setSearchParams(newParams);
  };

  const onDelete = (grantId: string) => {
    request(`/api/node-grants/${grantId}`, { method: "DELETE" })
      .then(() => {
        void query.refetch();
      })
      .catch((error) => {
        console.log("delete error: ", error);
        Modal.error({ title: text("status.error"), content: formatErrorMessage(text("nodeGrant.deleteFailed"), error) });
      });
  };

  const renderMethod = (method: string): React.ReactNode => {
    switch (method) {
      case "user":
        return <Tag color="blue">{text("nodeGrant.passwordMethod")}</Tag>;
      case "privateKey":
        return <Tag color="green">{text("nodeGrant.privateKey")}</Tag>;
      default:
        return <Tag>{method}</Tag>;
    }
  };

  const columns: ProColumns<NodeGrant>[] = [
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
      fixed: "left",
      render: (id) => String(id),
      search: false,
    },
    {
      title: text("common.keyword"),
      dataIndex: "keyword",
      hideInTable: true,
      fieldProps: { placeholder: text("nodeGrant.search") },
    },
    {
      title: text("common.name"),
      dataIndex: "name",
      render: (name, record) => <NavLink to={`/clusters/node-grants/${record.id}`}>{name}</NavLink>,
      search: false,
    },
    {
      title: text("common.type"),
      dataIndex: "method",
      render: (_, record) => renderMethod(record.method),
      search: false,
    },
    {
      title: text("login.username"),
      dataIndex: "username",
      search: false,
    },
    {
      title: text("common.actions"),
      valueType: "option",
      width: 130,
      fixed: "right",
      render: (_, record) => [
        <TableActionIcon
          key="view"
          tooltip={text("common.details")}
          icon={<EyeOutlined />}
          onClick={() => navigate(`/clusters/node-grants/${record.id}`)}
        />,
        <Popconfirm
          key="delete"
          title={text("nodeGrant.delete")}
          description={text("nodeGrant.deleteConfirm")}
          onConfirm={() => onDelete(String(record.id))}
          okText={text("common.confirm")}
          cancelText={text("common.cancel")}
        >
          <TableActionIcon tooltip={text("common.delete")} icon={<DeleteOutlined />} danger />
        </Popconfirm>,
      ],
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: text("nodeGrant.manage") }}
      extra={[
        <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => navigate("/clusters/node-grants/create")}>
          {text("nodeGrant.create")}
        </Button>,
      ]}
    >
      <ProTable<NodeGrant>
        columns={columns}
        dataSource={data?.nodeGrants || []}
        loading={loading}
        rowKey={(record) => String(record.id)}
        onChange={onTableChange}
        options={{
          reload: () => {
            void query.refetch();
          },
        }}
        search={{
          labelWidth: "auto",
          defaultCollapsed: false,
        }}
        form={{
          initialValues: { keyword: params.keyword },
        }}
        onSubmit={(values) => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("keyword", values.keyword || "");
          newParams.set("page", "1");
          setSearchParams(newParams);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("keyword", "");
          newParams.set("page", "1");
          setSearchParams(newParams);
        }}
        pagination={{
          current: Number(params.page),
          pageSize: Number(params.size),
          total: Number(data?.total || 0),
        }}
      />
    </PageContainer>
  );
};

// 创建认证组件
const CreateNodeGrant = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const navigate = useNavigate();
  const [form] = Form.useForm<NodeGrant & { method: string }>();
  const [loading, setLoading] = useState(false);
  const method = Form.useWatch("method", form);

  const onFinish = async (values: NodeGrant & { method: string }) => {
    try {
      setLoading(true);
      const payload = {
        name: values.name,
        method: values.method,
        username: values.username,
        password: values.password || "",
        privateKey: values.privateKey || "",
        passphrase: values.passphrase || "",
        description: values.description || "",
      };

      await request("/api/node-grants", {
        method: "POST",
        data: payload,
      });
      Modal.success({
        title: text("status.success"),
        content: text("nodeGrant.created"),
        onOk: () => navigate("/clusters/node-grants"),
      });
    } catch (error) {
      console.error("创建认证失败:", error);
      Modal.error({ title: text("status.error"), content: formatErrorMessage(text("nodeGrant.createFailed"), error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })} header={{ title: text("page.createSSHGrant") }}>
      <Card>
        <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ method: "user" }}>
          <Form.Item name="name" label={text("common.name")} rules={[{ required: true, message: text("nodeGrant.enterName") }]}>
            <Input placeholder={text("nodeGrant.enterName")} />
          </Form.Item>

          <Form.Item name="method" label={text("nodeGrant.method")} rules={[{ required: true, message: text("nodeGrant.selectMethod") }]}>
            <Select
              options={[
                { label: text("nodeGrant.passwordMethod"), value: "user" },
                { label: text("nodeGrant.privateKey"), value: "privateKey" },
              ]}
            />
          </Form.Item>

          <Form.Item name="username" label={text("login.username")} rules={[{ required: true, message: text("login.usernameRequired") }]}>
            <Input placeholder={text("login.usernameRequired")} />
          </Form.Item>

          {method === "user" && (
            <Form.Item name="password" label={text("login.password")} rules={[{ required: true, message: text("login.passwordRequired") }]}>
              <PasswordInput placeholder={text("login.passwordRequired")} />
            </Form.Item>
          )}

          {method === "privateKey" && (
            <>
              <Form.Item
                name="privateKey"
                label={text("nodeGrant.privateKey")}
                rules={[{ required: true, message: text("nodeGrant.enterPrivateKey") }]}
              >
                <Input.TextArea placeholder={text("nodeGrant.enterPrivateKey")} rows={6} />
              </Form.Item>

              <Form.Item name="passphrase" label={text("nodeGrant.optionalPassphrase")}>
                <PasswordInput placeholder={text("nodeGrant.enterPassphrase")} />
              </Form.Item>
            </>
          )}

          <Form.Item name="description" label={text("nodeGrant.optionalDescription")}>
            <Input.TextArea placeholder={text("nodeGrant.enterDescription")} rows={3} />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                {text("cluster.createButton")}
              </Button>
              <Button onClick={() => navigate("/clusters/node-grants")}>{text("common.cancel")}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </PageContainer>
  );
};

// 认证详情组件
const NodeGrantDetail = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const query = useQuery<{
    nodeGrant: NodeGrant;
    nodeClusters: NodeCluster[];
    nodes: Node[];
  }>({
    queryKey: clusterQueryKeys.nodeGrantDetail(id),
    queryFn: () => getNodeGrantDetail(id),
    enabled: Boolean(id),
  });
  const [form] = Form.useForm<NodeGrant & { method: string }>();
  const [editLoading, setEditLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ isOk: boolean; error: string } | null>(null);
  const method = Form.useWatch("method", form);
  const pageContainerLoading = query.isPending && !query.data;

  const {
    nodeGrant: grant,
    nodeClusters: clustersData,
    nodes: nodesData,
  } = query.data ??
  ({
    nodeGrant: undefined,
    nodeClusters: undefined,
    nodes: undefined,
  } as {
    nodeGrant: NodeGrant | undefined;
    nodeClusters: NodeCluster[] | undefined;
    nodes: Node[] | undefined;
  });

  useEffect(() => {
    if (!grant) {
      return;
    }
    form.setFieldsValue({
      name: grant.name,
      method: grant.method,
      username: grant.username,
      description: grant.description,
      password: "",
      privateKey: "",
      passphrase: "",
    });
  }, [form, grant]);

  const onEditFinish = async (values: NodeGrant & { method: string }) => {
    try {
      setEditLoading(true);
      const payload: Record<string, unknown> = {
        name: values.name,
        method: values.method,
        username: values.username,
        description: values.description || "",
      };
      if (values.password) payload.password = values.password;
      if (values.privateKey) payload.privateKey = values.privateKey;
      if (values.passphrase) payload.passphrase = values.passphrase;

      await request(`/api/node-grants/${id}`, {
        method: "PUT",
        data: payload,
      });
      Modal.success({
        title: text("status.success"),
        content: text("nodeGrant.updated"),
      });
    } catch (error) {
      console.error("更新认证失败:", error);
      Modal.error({ title: text("status.error"), content: formatErrorMessage(text("nodeGrant.updateFailed"), error) });
    } finally {
      setEditLoading(false);
    }
  };

  const onTest = async (testValues: { host: string; port: number }) => {
    try {
      setTestLoading(true);
      const response = await request<{ isOk?: boolean; error?: string }>(`/api/node-grants/${id}/test-connection`, {
        method: "POST",
        data: {
          host: testValues.host,
          port: testValues.port,
        },
      });
      setTestResult({
        isOk: !!response.isOk,
        error: response.error || "",
      });
    } catch (error) {
      console.error("测试连接失败:", error);
      setTestResult({
        isOk: false,
        error: getErrorMessage(error, text("nodeGrant.testRequestFailed")),
      });
    } finally {
      setTestLoading(false);
    }
  };

  const tabItems: TabsProps["items"] = [
    {
      key: "detail",
      label: grant ? `${grant.name} - ${text("common.details")}` : text("common.details"),
      children: (
        <>
          <Card title={text("nodeGrant.basicInfo")} style={{ marginBottom: "16px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <div style={{ color: "#666", fontSize: "12px" }}>ID</div>
                <div>{grant?.id}</div>
              </div>
              <div>
                <div style={{ color: "#666", fontSize: "12px" }}>{text("common.name")}</div>
                <div>{grant?.name}</div>
              </div>
              <div>
                <div style={{ color: "#666", fontSize: "12px" }}>{text("nodeGrant.method")}</div>
                <div>{text(grant?.method === "user" ? "nodeGrant.passwordMethod" : "nodeGrant.privateKey")}</div>
              </div>
              <div>
                <div style={{ color: "#666", fontSize: "12px" }}>{text("login.username")}</div>
                <div>{grant?.username}</div>
              </div>
              {grant?.method === "user" && (
                <div>
                  <div style={{ color: "#666", fontSize: "12px" }}>{text("login.password")}</div>
                  <div>{grant.hasPassword ? grant.passwordMask : text("common.notSet")}</div>
                </div>
              )}
              {grant?.method === "privateKey" && (
                <>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <div style={{ color: "#666", fontSize: "12px" }}>{text("nodeGrant.privateKey")}</div>
                    <div>{grant.hasPrivateKey ? grant.privateKeyMask : text("common.notSet")}</div>
                  </div>
                  {grant?.hasPassphrase && (
                    <div style={{ gridColumn: "1 / -1" }}>
                      <div style={{ color: "#666", fontSize: "12px" }}>{text("nodeGrant.passphrase")}</div>
                      <div>{grant.passphraseMask}</div>
                    </div>
                  )}
                </>
              )}
              {grant?.description && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <div style={{ color: "#666", fontSize: "12px" }}>{text("common.description")}</div>
                  <div>{grant.description}</div>
                </div>
              )}
            </div>
          </Card>
          <Card title={text("nodeGrant.clustersUsing")} style={{ marginBottom: "16px" }}>
            {clustersData && clustersData.length > 0 ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {clustersData.map((cluster: NodeCluster) => (
                  <Tag key={String(cluster.id)}>{cluster.name}</Tag>
                ))}
              </div>
            ) : (
              <div style={{ color: "#999" }}>{text("nodeGrant.unused")}</div>
            )}
          </Card>
          <Card title={text("nodeGrant.nodesUsing")} style={{ marginBottom: "16px" }}>
            {nodesData && nodesData.length > 0 ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {nodesData.map((node: Node) => (
                  <Tag key={String(node.id)}>{node.name}</Tag>
                ))}
              </div>
            ) : (
              <div style={{ color: "#999" }}>{text("nodeGrant.unused")}</div>
            )}
          </Card>
        </>
      ),
    },
    {
      key: "test",
      label: text("nodeGrant.test"),
      children: (
        <Card>
          <Form layout="vertical" onFinish={onTest}>
            <Form.Item name="host" label={text("common.ipAddress")} rules={[{ required: true, message: text("nodeIp.required") }]}>
              <Input placeholder={text("nodeGrant.serverIp")} />
            </Form.Item>

            <Form.Item
              name="port"
              label={text("common.port")}
              initialValue="22"
              rules={[
                { required: true, message: text("nodeGrant.enterPort") },
                { pattern: /^\d+$/, message: text("nodeGrant.numericPort") },
              ]}
            >
              <Input placeholder={text("nodeGrant.portPlaceholder")} />
            </Form.Item>

            <Form.Item>
              <Button type="primary" htmlType="submit" loading={testLoading}>
                {text("nodeSettings.testConnection")}
              </Button>
            </Form.Item>

            {testResult && (
              <Alert
                title={text(testResult.isOk ? "nodeGrant.connectionSuccess" : "nodeGrant.connectionFailed")}
                description={testResult.error || ""}
                type={testResult.isOk ? "success" : "error"}
                closable={{ onClose: () => setTestResult(null) }}
              />
            )}
          </Form>
        </Card>
      ),
    },
    {
      key: "edit",
      label: text("common.edit"),
      children: (
        <Card>
          <Form form={form} layout="vertical" onFinish={onEditFinish}>
            <Form.Item name="name" label={text("common.name")} rules={[{ required: true, message: text("nodeGrant.enterName") }]}>
              <Input placeholder={text("nodeGrant.enterName")} />
            </Form.Item>

            <Form.Item name="method" label={text("nodeGrant.method")} rules={[{ required: true, message: text("nodeGrant.selectMethod") }]}>
              <Select
                options={[
                  { label: text("nodeGrant.passwordMethod"), value: "user" },
                  { label: text("nodeGrant.privateKey"), value: "privateKey" },
                ]}
              />
            </Form.Item>

            <Form.Item name="username" label={text("login.username")} rules={[{ required: true, message: text("login.usernameRequired") }]}>
              <Input placeholder={text("login.usernameRequired")} />
            </Form.Item>

            {method === "user" && (
              <Form.Item
                name="password"
                label={text("login.password")}
                extra={
                  grant?.hasPassword ? (
                    <Space size={8}>
                      <CheckCircleOutlined style={{ color: "#52c41a" }} />
                      {intl.formatMessage({ id: "nodeGrant.savedPassword" }, { mask: grant.passwordMask })}
                    </Space>
                  ) : (
                    text("login.passwordRequired")
                  )
                }
                rules={[{ required: !grant?.hasPassword, message: text("login.passwordRequired") }]}
              >
                <PasswordInput placeholder={text(grant?.hasPassword ? "nodeGrant.keepPassword" : "login.passwordRequired")} />
              </Form.Item>
            )}

            {method === "privateKey" && (
              <>
                <Form.Item
                  name="privateKey"
                  label={text("nodeGrant.privateKey")}
                  extra={
                    grant?.hasPrivateKey ? (
                      <Space size={8}>
                        <CheckCircleOutlined style={{ color: "#52c41a" }} />
                        {intl.formatMessage({ id: "nodeGrant.savedPrivateKey" }, { mask: grant.privateKeyMask })}
                      </Space>
                    ) : (
                      text("nodeGrant.enterPrivateKey")
                    )
                  }
                  rules={[{ required: !grant?.hasPrivateKey, message: text("nodeGrant.enterPrivateKey") }]}
                >
                  <Input.TextArea placeholder={text(grant?.hasPrivateKey ? "nodeGrant.keepPrivateKey" : "nodeGrant.enterPrivateKey")} rows={6} />
                </Form.Item>

                <Form.Item
                  name="passphrase"
                  label={text("nodeGrant.optionalPassphrase")}
                  extra={
                    grant?.hasPassphrase
                      ? intl.formatMessage({ id: "nodeGrant.savedPassphrase" }, { mask: grant.passphraseMask })
                      : text("nodeGrant.noPassphrase")
                  }
                >
                  <PasswordInput placeholder={text(grant?.hasPassphrase ? "nodeGrant.keepPassphrase" : "nodeGrant.enterPassphrase")} />
                </Form.Item>
              </>
            )}

            <Form.Item name="description" label={text("nodeGrant.optionalDescription")}>
              <Input.TextArea placeholder={text("nodeGrant.enterDescription")} rows={3} />
            </Form.Item>

            <Form.Item>
              <Space>
                <Button type="primary" htmlType="submit" loading={editLoading}>
                  {text("common.save")}
                </Button>
                <Button onClick={() => navigate("/clusters/node-grants")}>{text("common.back")}</Button>
              </Space>
            </Form.Item>
          </Form>
        </Card>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: getCurrentBreadcrumbPathname(),
        entityName: grant?.name,
        fallbackEntityLabel: text("cluster.sshGrant"),
      })}
      header={{ title: grant?.name || text("page.sshGrantDetails") }}
      loading={pageContainerLoading}
    >
      <Tabs items={tabItems} />
    </PageContainer>
  );
};

export { CreateNodeGrant, NodeGrantDetail, NodeGrantList };
