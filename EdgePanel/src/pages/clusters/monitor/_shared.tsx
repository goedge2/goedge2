import {
  Button,
  Card,
  Form,
  FormInstance,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tag,
  Tabs,
  Switch,
  TableProps,
  message,
} from "antd";
import { Outlet, request, useIntl, useLocation, useNavigate, useParams, useSearchParams } from "@umijs/max";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { clusterQueryKeys } from "@/queries/keys";
import { getMonitorNodeDetail, getMonitorSettings, listMonitorGroups, listMonitorNodes } from "@/services/clusters";
import type { ReportNode } from "@/pb/models/model_report_node_pb";
import type { ReportNodeGroup } from "@/pb/models/model_report_node_group_pb";
import type { ReportResult } from "@/pb/models/model_report_result_pb";
import type { NodeLog } from "@/pb/models/model_node_log_pb";
import type { ListEnabledReportNodesResponse, FindEnabledReportNodeResponse, ReadReportNodeGlobalSettingResponse } from "@/pb/service_report_node_pb";
import type { FindAllEnabledReportNodeGroupsResponse, FindEnabledReportNodeGroupResponse } from "@/pb/service_report_node_group_pb";
import type { ListReportResultsResponse } from "@/pb/service_report_result_pb";
import type { ListNodeLogsResponse } from "@/pb/service_node_log_pb";
import { formatErrorMessage, useFetchData } from "@/utils";
import { DeleteOutlined, EditOutlined, EyeOutlined, PlusOutlined } from "@ant-design/icons";
import { useState, useEffect } from "react";
import dayjs from "dayjs";
import { MultiLineArrayTextArea } from "@/components/MultiLineArrayTextArea";
import TableActionIcon from "@/components/TableActionIcon";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
};

type MonitorText = (id: string, values?: Record<string, string | number>) => string;

function useMonitorText() {
  const intl = useIntl();
  const text: MonitorText = (id, values) => intl.formatMessage({ id: `monitor.${id}` }, values);
  return { intl, text };
}

export const MonitorLayout = () => {
  const { text } = useMonitorText();
  const location = useLocation();
  const navigate = useNavigate();

  const tabList = [
    { key: "/clusters/monitor", tab: text("nodes") },
    { key: "/clusters/monitor/groups", tab: text("groups") },
    { key: "/clusters/monitor/settings", tab: text("settings") },
  ];

  const activeKey = tabList.find((t) => location.pathname === t.key)?.key || "/clusters/monitor";

  const handleTabChange = (key: string) => {
    navigate(key);
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        tabList,
      })}
      header={{ title: text("title") }}
      tabActiveKey={activeKey}
      onTabChange={handleTabChange}
      tabList={tabList}
    >
      <Card>
        <Outlet />
      </Card>
    </PageContainer>
  );
};

interface NodeFormUIProps {
  groups: ReportNodeGroup[];
}

const NodeFormUI = ({ groups }: NodeFormUIProps) => {
  const { text } = useMonitorText();
  return (
    <>
      <Form.Item name="name" label={text("nodeName")} rules={[{ required: true, message: text("nodeNameRequired") }]}>
        <Input placeholder={text("nodeNameRequired")} />
      </Form.Item>

      <Form.Item name="location" label={text("location")}>
        <Input placeholder={text("locationPlaceholder")} />
      </Form.Item>

      <Form.Item name="isp" label={text("isp")}>
        <Input placeholder={text("ispPlaceholder")} />
      </Form.Item>

      <Form.Item name="isOn" label={text("enabledQuestion")} valuePropName="checked">
        <Switch />
      </Form.Item>

      <Form.Item name="reportNodeGroupIds" label={text("groupsLabel")}>
        <Select
          mode="multiple"
          placeholder={text("selectGroup")}
          options={groups.map((g) => ({
            label: g.name,
            value: g.id,
          }))}
        />
      </Form.Item>

      <Form.Item name="allowIPs" label={text("allowedIps")} rules={[{ validator: (_, value) => validateIPs(_, value, text) }]}>
        <MultiLineArrayTextArea placeholder={text("allowedIpPlaceholder")} />
      </Form.Item>
    </>
  );
};

interface NodeFormProps {
  nodeId: string;
  groups: ReportNodeGroup[];
  form?: FormInstance;
}

const NodeForm = ({ nodeId, groups, form: externalForm }: NodeFormProps) => {
  const [form] = Form.useForm(externalForm);
  const { data: nodeData } = useFetchData<FindEnabledReportNodeResponse>(nodeId ? `/api/monitor/node/${nodeId}` : "", "get");

  useEffect(() => {
    if (nodeData?.reportNode) {
      form.setFieldsValue({
        name: nodeData.reportNode.name,
        location: nodeData.reportNode.location,
        isp: nodeData.reportNode.isp,
        allowIPs: nodeData.reportNode.allowIPs,
        isOn: nodeData.reportNode.isOn,
        reportNodeGroupIds: nodeData.reportNode.reportNodeGroups.map((g: ReportNodeGroup) => g.id),
      });
    }
  }, [nodeData, form]);

  return (
    <Form form={form} layout="vertical">
      <NodeFormUI groups={groups} />
    </Form>
  );
};

interface NodeModalProps {
  nodeId?: string;
  groups: ReportNodeGroup[];
  onClose: () => void;
  onSuccess: () => void;
}

const NodeModal = ({ nodeId, groups, onClose, onSuccess }: NodeModalProps) => {
  const { text } = useMonitorText();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const { data: nodeData } = useFetchData<FindEnabledReportNodeResponse>(nodeId ? `/api/monitor/node/${nodeId}` : "", "get");

  useEffect(() => {
    if (nodeData?.reportNode) {
      form.setFieldsValue({
        name: nodeData.reportNode.name,
        location: nodeData.reportNode.location,
        isp: nodeData.reportNode.isp,
        allowIPs: nodeData.reportNode.allowIPs,
        isOn: nodeData.reportNode.isOn,
        reportNodeGroupIds: nodeData.reportNode.reportNodeGroups.map((g: ReportNodeGroup) => g.id),
      });
    } else if (!nodeId && groups.length > 0) {
      form.setFieldsValue({
        isOn: true,
        reportNodeGroupIds: groups.map((g) => g.id),
      });
    }
  }, [nodeData, nodeId, form, groups]);

  const onFinish = async (values: {
    name: string;
    location: string;
    isp: string;
    allowIPs: string[];
    reportNodeGroupIds: string[];
    isOn: boolean;
  }) => {
    try {
      if (nodeId) {
        await request(`/api/monitor/node/${nodeId}`, {
          method: "PUT",
          data: {
            name: values.name,
            location: values.location,
            isp: values.isp,
            allowIPs: values.allowIPs || [],
            isOn: values.isOn,
            reportNodeGroupIds: values.reportNodeGroupIds || [],
          },
        });
      } else {
        await request("/api/monitor/node", {
          method: "POST",
          data: {
            name: values.name,
            location: values.location,
            isp: values.isp,
            allowIPs: values.allowIPs || [],
            isOn: values.isOn,
            reportNodeGroupIds: values.reportNodeGroupIds || [],
          },
        });
      }
      onClose();
      onSuccess();
    } catch (error) {
      console.error("操作失败:", error);
      message.error(formatErrorMessage(text(nodeId ? "updateNodeFailed" : "createNodeFailed"), error));
      setConfirmLoading(false);
    }
  };

  const handleOk = () => {
    setConfirmLoading(true);
    form.submit();
  };

  return (
    <Modal
      title={text(nodeId ? "editNode" : "createNode")}
      open={true}
      onCancel={onClose}
      afterClose={onClose}
      onOk={handleOk}
      confirmLoading={confirmLoading}
      width={{
        xs: "90%",
        sm: "80%",
        md: "70%",
        lg: "60%",
        xl: "50%",
        xxl: "40%",
      }}
    >
      <Form form={form} layout="vertical" onFinish={onFinish}>
        <NodeFormUI groups={groups} />
      </Form>
    </Modal>
  );
};

interface GroupModalProps {
  groupId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const GroupModal = ({ groupId, onClose, onSuccess }: GroupModalProps) => {
  const { text } = useMonitorText();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const { data: groupData } = useFetchData<FindEnabledReportNodeGroupResponse>(groupId ? `/api/monitor/node-group/${groupId}` : "", "get");

  useEffect(() => {
    if (groupData?.reportNodeGroup) {
      form.setFieldsValue({
        name: groupData.reportNodeGroup.name,
      });
    }
  }, [groupData, form]);

  const handleOk = () => {
    setConfirmLoading(true);
    form.submit();
  };

  const onFinish = async (values: { name: string }) => {
    try {
      if (groupId) {
        await request(`/api/monitor/node-group/${groupId}`, {
          method: "PUT",
          data: values,
        });
      } else {
        await request("/api/monitor/node-group", {
          method: "POST",
          data: values,
        });
      }
      onClose();
      onSuccess();
    } catch (error) {
      console.error("操作失败:", error);
      message.error(formatErrorMessage(text(groupId ? "updateGroupFailed" : "createGroupFailed"), error));
      setConfirmLoading(false);
    }
  };

  return (
    <Modal
      title={text(groupId ? "editGroup" : "createGroup")}
      open={true}
      onCancel={onClose}
      afterClose={onClose}
      onOk={handleOk}
      confirmLoading={confirmLoading}
      width={{
        xs: "90%",
        sm: "80%",
        md: "70%",
        lg: "60%",
        xl: "50%",
        xxl: "40%",
      }}
    >
      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item name="name" label={text("groupName")} rules={[{ required: true, message: text("groupNameRequired") }]}>
          <Input placeholder={text("groupNameRequired")} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

function validateIPs(_: unknown, value: string[] | undefined, text: MonitorText) {
  if (!value || value.length === 0) {
    return Promise.resolve();
  }
  const ipRegex = /^(\d{1,3}\.){3}\d{1,3}(\/\d+)?$/;
  for (const ip of value) {
    if (ip && !ipRegex.test(ip)) {
      return Promise.reject(new Error(text("nodeIpInvalid", { ip })));
    }
  }
  return Promise.resolve();
}

function getStatusTag(node: ReportNode, text: MonitorText) {
  if (!node.isOn) {
    return <Tag color="default">{text("disabled")}</Tag>;
  }

  const now = dayjs();
  const updatedAt = dayjs.unix(Number(node.status?.updatedAt || 0));
  const isRecentlyUpdated = now.diff(updatedAt, "minute") <= 5;

  if (node.isActive && isRecentlyUpdated) {
    return <Tag color="green">{text("online")}</Tag>;
  }

  return <Tag color="orange">{text("offline")}</Tag>;
}

export const MonitorNodesPage = () => {
  const { text } = useMonitorText();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };
  const query = useQuery<ListEnabledReportNodesResponse & { reportNodeGroups: ReportNodeGroup[] }>({
    queryKey: clusterQueryKeys.monitorNodes(effectiveSearchParams),
    queryFn: () => listMonitorNodes(effectiveSearchParams),
  });
  const { reportNodes, total, reportNodeGroups } = query.data ?? ({} as ListEnabledReportNodesResponse & { reportNodeGroups: ReportNodeGroup[] });
  const loading = query.isPending || query.isFetching;

  const [popupCreateNode, setPopupCreateNode] = useState(false);

  const onTableChange: TableProps<ReportNode>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newSearchParams = new URLSearchParams(searchParams);

    if (pagination.current) {
      newSearchParams.set("page", String(pagination.current));
    } else {
      newSearchParams.delete("page");
    }
    if (pagination.pageSize) {
      newSearchParams.set("size", String(pagination.pageSize));
    }

    if (s.order && s.columnKey) {
      newSearchParams.set("sortField", s.columnKey as string);
      newSearchParams.set("sortOrder", s.order);
    } else {
      newSearchParams.delete("sortField");
      newSearchParams.delete("sortOrder");
    }
    navigate(`?${newSearchParams.toString()}`);
  };

  const columns: ProColumns<ReportNode>[] = [
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
      search: false,
    },
    {
      title: text("name"),
      dataIndex: "name",
      render: (dom, node) => (
        <Space size="small" orientation="vertical">
          <a onClick={() => navigate(`/clusters/monitor/nodes/${node.id}`)}>{dom}</a>
          {node.reportNodeGroups.length > 0 && (
            <div>
              {node.reportNodeGroups.map((group: ReportNodeGroup) => (
                <Tag key={group.id}>{group.name}</Tag>
              ))}
            </div>
          )}
        </Space>
      ),
    },
    {
      title: text("location"),
      dataIndex: "location",
      render: (dom, node) => dom || node.status?.location || "-",
      search: false,
    },
    {
      title: text("isp"),
      dataIndex: "isp",
      render: (dom, node) => dom || node.status?.isp || "-",
      search: false,
    },
    {
      title: text("status"),
      dataIndex: "isOn",
      render: (_, node) => getStatusTag(node, text),
      width: 100,
      search: false,
    },
    {
      title: text("lastUpdated"),
      dataIndex: "status",
      render: (_, node) => {
        if (!node.status?.updatedAt) return "-";
        return dayjs.unix(Number(node.status.updatedAt)).format("YYYY-MM-DD HH:mm:ss");
      },
      search: false,
    },
    {
      title: text("actions"),
      valueType: "option",
      width: 130,
      render: (_, node) => (
        <Space size="small">
          <TableActionIcon tooltip={text("details")} icon={<EyeOutlined />} onClick={() => navigate(`/clusters/monitor/nodes/${node.id}`)} />
          <Popconfirm title={text("deleteConfirm")} onConfirm={() => onDelete(node.id)}>
            <TableActionIcon tooltip={text("delete")} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const onDelete = async (nodeId: string) => {
    try {
      await request(`/api/monitor/node/${nodeId}`, { method: "DELETE" });
      void query.refetch();
    } catch (error) {
      console.error("删除失败:", error);
      message.error(formatErrorMessage(text("deleteNodeFailed"), error));
    }
  };

  return (
    <div>
      <ProTable<ReportNode>
        columns={columns}
        dataSource={reportNodes || []}
        loading={loading}
        rowKey="id"
        onChange={onTableChange}
        search={{
          labelWidth: "auto",
        }}
        options={{
          reload: () => {
            void query.refetch();
          },
        }}
        form={{
          initialValues: {
            name: params.keyword,
          },
        }}
        onSubmit={(values) => {
          const newSearchParams = new URLSearchParams({
            ...params,
            page: "1",
            size: String(params.size),
            keyword: values.name || "",
          });
          navigate(`?${newSearchParams.toString()}`);
        }}
        onReset={() => {
          const newSearchParams = new URLSearchParams({
            ...params,
            page: "1",
            size: String(params.size),
            keyword: "",
          });
          navigate(`?${newSearchParams.toString()}`);
        }}
        pagination={{
          total: Number(total || 0),
          current: Number(params.page),
          pageSize: Number(params.size),
        }}
        toolBarRender={() => [
          <Button key="add" type="primary" icon={<PlusOutlined />} onClick={() => setPopupCreateNode(true)}>
            {text("addNode")}
          </Button>,
        ]}
      />

      {popupCreateNode && (
        <NodeModal
          groups={reportNodeGroups || []}
          onClose={() => setPopupCreateNode(false)}
          onSuccess={() => {
            setPopupCreateNode(false);
            void query.refetch();
          }}
        />
      )}
    </div>
  );
};

export const MonitorNodeDetailPage = () => {
  const { text } = useMonitorText();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const nodeId = id || "0";
  const query = useQuery<{ reportNode: ReportNode; reportNodeGroups: ReportNodeGroup[] }>({
    queryKey: clusterQueryKeys.monitorNodeDetail(id),
    queryFn: () => getMonitorNodeDetail(id),
    enabled: Boolean(id),
  });
  const [editForm] = Form.useForm();
  const [editLoading, setEditLoading] = useState(false);
  const { reportNode: node, reportNodeGroups: groups } = query.data ?? ({} as { reportNode: ReportNode; reportNodeGroups: ReportNodeGroup[] });

  if (!node) {
    return null;
  }

  const onEditSubmit = async () => {
    try {
      setEditLoading(true);
      const values = await editForm.validateFields();
      await request(`/api/monitor/node/${nodeId}`, {
        method: "PUT",
        data: {
          name: values.name,
          location: values.location,
          isp: values.isp,
          allowIPs: values.allowIPs || [],
          isOn: values.isOn,
          reportNodeGroupIds: values.reportNodeGroupIds || [],
        },
      });
      await query.refetch();
    } catch (error) {
      console.error("保存失败:", error);
      message.error(formatErrorMessage(text("saveFailed"), error));
    } finally {
      setEditLoading(false);
    }
  };

  const items = [
    {
      key: "1",
      label: `${node.name} - ${text("details")}`,
      children: (
        <div>
          <Card title={text("basicInfo")} style={{ marginBottom: "16px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "16px" }}>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("name")}</div>
                <div>{node.name}</div>
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("status")}</div>
                <div>{getStatusTag(node, text)}</div>
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("groupsLabel")}</div>
                <div>{node.reportNodeGroups.map((g: ReportNodeGroup) => g.name).join(", ") || "-"}</div>
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("location")}</div>
                <div>{node.location || node.status?.location || "-"}</div>
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("isp")}</div>
                <div>{node.isp || node.status?.isp || "-"}</div>
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("version")}</div>
                <div>{node.status?.buildVersion || "-"}</div>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("allowedIps")}</div>
                <div>{node.allowIPs.length > 0 ? node.allowIPs.map((ip: string, idx: number) => <Tag key={idx}>{ip}</Tag>) : <span>-</span>}</div>
              </div>
            </div>
          </Card>
          <Card title={text("installInfo")}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "16px" }}>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("nodeId")}</div>
                <div style={{ wordBreak: "break-all" }}>{node.uniqueId}</div>
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("nodeSecret")}</div>
                <div style={{ wordBreak: "break-all", fontFamily: "monospace" }}>{node.secret}</div>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <div style={{ fontSize: "12px", color: "#666" }}>{text("configFile")}</div>
                <div>configs/api_reporter.yaml</div>
              </div>
            </div>
          </Card>
        </div>
      ),
    },
    {
      key: "2",
      label: text("results"),
      children: <MonitorResultsTab nodeId={nodeId} />,
    },
    {
      key: "3",
      label: text("logs"),
      children: <RunLogsTab nodeId={nodeId} />,
    },
    {
      key: "4",
      label: text("modify"),
      children: (
        <div>
          <NodeForm nodeId={nodeId} groups={groups} form={editForm} />
          <Form.Item style={{ marginTop: "16px" }}>
            <Button type="primary" onClick={onEditSubmit} loading={editLoading}>
              {text("save")}
            </Button>
          </Form.Item>
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: getCurrentBreadcrumbPathname(),
        entityName: node?.name,
        fallbackEntityLabel: text("nodes"),
      })}
      header={{ title: text("nodeDetails") }}
      extra={[
        <Button key="back" onClick={() => navigate("/clusters/monitor")}>
          {text("back")}
        </Button>,
      ]}
    >
      <Tabs items={items} />
    </PageContainer>
  );
};

const MonitorResultsTab = ({ nodeId }: { nodeId: string }) => {
  const { text } = useMonitorText();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const defaultPageSize = useDefaultPageSize();
  const params = {
    page: searchParams.get("resultsPage") || "1",
    size: String(defaultPageSize),
    level: searchParams.get("resultsLevel") || "",
  };
  const offset = (Number(params.page) - 1) * Number(params.size);

  const { data, loading, refetch } = useFetchData<ListReportResultsResponse>(`/api/monitor/${nodeId}/report-results`, "get", {
    offset,
    size: params.size,
    level: params.level,
  });

  const onTableChange: TableProps<ReportResult>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newParams = new URLSearchParams(searchParams);

    if (pagination.current) {
      newParams.set("resultsPage", String(pagination.current));
    } else {
      newParams.delete("resultsPage");
    }

    // Note: ProTable might not pass pageSize back if it wasn't changed via size changer,
    // but here we are using a shared URL param for size or maybe specific one?
    // The previous code didn't seem to update size for results tab specifically, using global size.
    // Let's keep it simple and just update page.

    if (s.order && s.columnKey) {
      newParams.set("sortField", s.columnKey as string);
      newParams.set("sortOrder", s.order);
    }
    navigate(`?${newParams.toString()}`);
  };

  const columns: ProColumns<ReportResult>[] = [
    {
      title: text("type"),
      dataIndex: "type",
      render: (_, entity) => (entity.type === "ipAddr" ? text("ipAddress") : entity.type),
      width: 100,
      search: false,
    },
    {
      title: text("object"),
      dataIndex: "targetDesc",
      search: false,
    },
    {
      title: text("level"),
      dataIndex: "level",
      valueType: "select",
      valueEnum: {
        error: { text: text("result.error"), status: "Error" },
        warning: { text: text("result.warning"), status: "Warning" },
        info: { text: text("result.info"), status: "Processing" },
        success: { text: text("result.success"), status: "Success" },
      },
      render: (_, entity) => {
        const colors: { [key: string]: string } = {
          error: "red",
          warning: "orange",
          info: "blue",
          success: "green",
        };
        return <Tag color={colors[entity.level] || "default"}>{colors[entity.level] ? text(`result.${entity.level}`) : entity.level}</Tag>;
      },
    },
    {
      title: text("duration"),
      dataIndex: "costMs",
      width: 100,
      search: false,
    },
    {
      title: text("error"),
      dataIndex: "error",
      search: false,
    },
    {
      title: text("checkTime"),
      dataIndex: "updatedAt",
      render: (_, entity) => dayjs.unix(Number(entity.updatedAt)).format("YYYY-MM-DD HH:mm:ss"),
      search: false,
    },
  ];

  return (
    <div>
      <ProTable<ReportResult>
        columns={columns}
        dataSource={data?.reportResults || []}
        loading={loading}
        rowKey="id"
        onChange={onTableChange}
        search={{
          labelWidth: "auto",
        }}
        form={{
          initialValues: {
            level: params.level,
          },
        }}
        onSubmit={(values) => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("resultsPage", "1");
          newParams.set("resultsLevel", values.level || "");
          navigate(`?${newParams.toString()}`);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("resultsPage", "1");
          newParams.set("resultsLevel", "");
          navigate(`?${newParams.toString()}`);
        }}
        pagination={{
          total: Number(data?.total || 0),
          current: Number(params.page),
          pageSize: Number(params.size),
        }}
        options={{
          reload: () => {
            void refetch();
          },
        }}
      />
    </div>
  );
};

const RunLogsTab = ({ nodeId }: { nodeId: string }) => {
  const { intl, text } = useMonitorText();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const defaultPageSize = useDefaultPageSize();
  const params = {
    page: searchParams.get("logsPage") || "1",
    size: String(defaultPageSize),
    keyword: searchParams.get("keyword") || "",
    level: searchParams.get("logsLevel") || "",
  };
  const offset = (Number(params.page) - 1) * Number(params.size);

  const { data, loading, refetch } = useFetchData<ListNodeLogsResponse>(`/api/node-logs`, "get", {
    role: "report",
    targetId: nodeId,
    offset,
    size: params.size,
    keyword: params.keyword,
    level: params.level,
  });

  const onTableChange: TableProps<NodeLog>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newParams = new URLSearchParams(searchParams);

    if (pagination.current) {
      newParams.set("logsPage", String(pagination.current));
    } else {
      newParams.delete("logsPage");
    }

    if (s.order && s.columnKey) {
      newParams.set("sortField", s.columnKey as string);
      newParams.set("sortOrder", s.order);
    }
    navigate(`?${newParams.toString()}`);
  };

  const getLevelColor = (level: string) => {
    const colors: { [key: string]: string } = {
      错误: "#ff4d4f",
      警告: "#faad14",
      信息: "#1890ff",
      成功: "#52c41a",
    };
    return colors[level] || "inherit";
  };

  const columns: ProColumns<NodeLog>[] = [
    {
      title: intl.formatMessage({ id: "common.time" }),
      dataIndex: "createdAt",
      render: (_, entity) => dayjs.unix(Number(entity.createdAt)).format("YYYY-MM-DD HH:mm:ss"),
      width: 180,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
    },
    {
      title: text("level"),
      dataIndex: "level",
      valueType: "select",
      valueEnum: {
        错误: { text: text("log.error"), status: "Error" },
        警告: { text: text("log.warning"), status: "Warning" },
        信息: { text: text("log.info"), status: "Processing" },
        成功: { text: text("log.success"), status: "Success" },
      },
      render: (_, record) => {
        const levelIds: Record<string, string> = { 错误: "error", 警告: "warning", 信息: "info", 成功: "success" };
        return (
          <span style={{ color: getLevelColor(record.level), fontWeight: "bold" }}>
            {levelIds[record.level] ? text(`log.${levelIds[record.level]}`) : record.level}
          </span>
        );
      },
      width: 80,
    },
    {
      title: text("content"),
      dataIndex: "description",
      render: (_, record) => <span style={{ color: getLevelColor(record.level) }}>{record.description}</span>,
      search: false,
    },
  ];

  return (
    <div>
      <ProTable<NodeLog>
        columns={columns}
        dataSource={data?.nodeLogs || []}
        loading={loading}
        rowKey="id"
        onChange={onTableChange}
        search={{
          labelWidth: "auto",
        }}
        form={{
          initialValues: {
            keyword: params.keyword,
            level: params.level,
          },
        }}
        onSubmit={(values) => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("logsPage", "1");
          newParams.set("keyword", values.keyword || "");
          newParams.set("logsLevel", values.level || "");
          navigate(`?${newParams.toString()}`);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("logsPage", "1");
          newParams.set("keyword", "");
          newParams.set("logsLevel", "");
          navigate(`?${newParams.toString()}`);
        }}
        pagination={{
          total: Number(data?.total || 0),
          current: Number(params.page),
          pageSize: Number(params.size),
        }}
        options={{
          reload: () => {
            void refetch();
          },
        }}
      />
    </div>
  );
};

export const MonitorGroupsPage = () => {
  const { text } = useMonitorText();
  const query = useQuery<FindAllEnabledReportNodeGroupsResponse>({
    queryKey: clusterQueryKeys.monitorGroups(),
    queryFn: () => listMonitorGroups(),
  });
  const { reportNodeGroups } = query.data ?? { reportNodeGroups: [] };
  const loading = query.isPending || query.isFetching;

  const [popupEditGroupId, setPopupEditGroupId] = useState<string | undefined>();
  const [popupCreateGroup, setPopupCreateGroup] = useState(false);

  const refresh = () => {
    void query.refetch();
  };

  const columns: ProColumns<ReportNodeGroup>[] = [
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
      search: false,
    },
    {
      title: text("groupName"),
      dataIndex: "name",
      search: false,
    },
    {
      title: text("actions"),
      valueType: "option",
      width: 130,
      render: (_, group) => (
        <Space size="small">
          <TableActionIcon tooltip={text("edit")} icon={<EditOutlined />} onClick={() => setPopupEditGroupId(group.id)} />
          <Popconfirm title={text("deleteConfirm")} onConfirm={() => onDelete(group.id)}>
            <TableActionIcon tooltip={text("delete")} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const onDelete = async (groupId: string) => {
    try {
      await request(`/api/monitor/node-group/${groupId}`, { method: "DELETE" });
      refresh();
    } catch (error) {
      console.error("删除失败:", error);
      message.error(formatErrorMessage(text("deleteGroupFailed"), error));
    }
  };

  return (
    <div>
      <ProTable<ReportNodeGroup>
        columns={columns}
        dataSource={reportNodeGroups || []}
        loading={loading}
        rowKey="id"
        options={{
          reload: () => {
            refresh();
          },
        }}
        search={false}
        pagination={false}
        toolBarRender={() => [
          <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => setPopupCreateGroup(true)}>
            {text("createGroupAction")}
          </Button>,
        ]}
      />

      {popupCreateGroup && (
        <GroupModal
          onClose={() => setPopupCreateGroup(false)}
          onSuccess={() => {
            setPopupCreateGroup(false);
            refresh();
          }}
        />
      )}

      {popupEditGroupId && (
        <GroupModal
          groupId={popupEditGroupId}
          onClose={() => setPopupEditGroupId(undefined)}
          onSuccess={() => {
            setPopupEditGroupId(undefined);
            refresh();
          }}
        />
      )}
    </div>
  );
};

export const MonitorSettingsPage = () => {
  const { text } = useMonitorText();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const query = useQuery<ReadReportNodeGlobalSettingResponse>({
    queryKey: clusterQueryKeys.monitorSettings(),
    queryFn: () => getMonitorSettings(),
  });
  const pageLoading = query.isPending && !query.data;
  const data = query.data;

  useEffect(() => {
    if (data) {
      form.setFieldsValue({
        minNotifyConnectivity: data.minNotifyConnectivity,
        notifyWebHookURL: data.notifyWebHookURL,
      });
    }
  }, [data, form]);

  const onFinish = async (values: { minNotifyConnectivity: number; notifyWebHookURL: string }) => {
    setLoading(true);
    try {
      await request("/api/monitor/node-setting", {
        method: "PUT",
        data: {
          minNotifyConnectivity: values.minNotifyConnectivity,
          notifyWebHookURL: values.notifyWebHookURL,
        },
      });
      message.success(text("settingsSaved"));
    } catch (error) {
      console.error("保存失败:", error);
      message.error(formatErrorMessage(text("saveFailed"), error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title={text("globalSettings")}>
      <Spin spinning={pageLoading}>
        <Form form={form} layout="vertical" onFinish={onFinish} style={{ maxWidth: "400px" }}>
          <Form.Item
            name="minNotifyConnectivity"
            label={text("minConnectivity")}
            rules={[{ required: true, message: text("minConnectivityRequired") }]}
          >
            <InputNumber min={0} max={100} step={1} placeholder={text("minConnectivityPlaceholder")} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item name="notifyWebHookURL" label={text("webhook")} rules={[{ required: false, message: text("webhookRequired") }]}>
            <Input placeholder="https://example.com/webhook" type="url" />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading}>
              {text("saveSettings")}
            </Button>
          </Form.Item>
        </Form>
      </Spin>
    </Card>
  );
};
