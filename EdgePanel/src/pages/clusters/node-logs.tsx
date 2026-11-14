import { App, Button, Space, Tag, Tooltip, TableProps, theme } from "antd";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Link, request, useIntl, useSearchParams } from "@umijs/max";
import type { NodeLog as NodeLogModel } from "@/pb/models/model_node_log_pb";
import type { ListNodeLogsResponse } from "@/pb/service_node_log_pb";
import { clusterQueryKeys } from "@/queries/keys";
import { listNodeLogs } from "@/services/clusters";
import { CheckOutlined, EyeOutlined, EyeInvisibleOutlined } from "@ant-design/icons";
import { useState } from "react";
import dayjs from "dayjs";
import TableActionIcon from "@/components/TableActionIcon";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
  level: "",
  dayFrom: "",
  dayTo: "",
  isUnread: "false",
  fixedState: "0",
};

const levelPresentation: Record<string, { color: string; label: string }> = {
  error: { color: "red", label: "status.error" },
  warn: { color: "orange", label: "status.warning" },
  warning: { color: "orange", label: "status.warning" },
  info: { color: "blue", label: "status.info" },
  debug: { color: "default", label: "logs.debug" },
};

// 节点日志列表组件
const NodeLog = () => {
  const intl = useIntl();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const { message: messageApi, modal } = App.useApp();
  const { token } = theme.useToken();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const query = useQuery<ListNodeLogsResponse>({
    queryKey: clusterQueryKeys.nodeLogs(effectiveSearchParams),
    queryFn: () => listNodeLogs(effectiveSearchParams),
  });

  const refreshPage = () => {
    void query.refetch();
  };

  // 从 URL 查询参数构建 QueryParams
  const params = {
    ...defaultPageParams,
    ...Object.fromEntries(effectiveSearchParams.entries()),
  };

  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const logs = data?.nodeLogs || [];
  const total = data?.total || 0;

  const onTableChange: TableProps<NodeLogModel>["onChange"] = (pagination, _filters, sorter) => {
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
    setSearchParams(newSearchParams);
  };

  const onMarkAsRead = async (logIds: string[]) => {
    setBatchLoading(true);
    try {
      await request("/api/node-logs/read", {
        method: "PUT",
        data: {
          nodeLogIds: logIds,
        },
      });
      messageApi.success(intl.formatMessage({ id: "logs.readSuccess" }));
      refreshPage();
      setSelectedRowKeys([]);
    } catch (error) {
      modal.error({
        title: intl.formatMessage({ id: "status.error" }),
        content: formatErrorMessage(intl.formatMessage({ id: "logs.readFailed" }), error),
      });
    } finally {
      setBatchLoading(false);
    }
  };

  const onMarkAllAsRead = async () => {
    try {
      await request("/api/node-logs/read-all", { method: "PUT" });
      messageApi.success(intl.formatMessage({ id: "logs.allReadSuccess" }));
      refreshPage();
    } catch (error) {
      modal.error({
        title: intl.formatMessage({ id: "status.error" }),
        content: formatErrorMessage(intl.formatMessage({ id: "logs.allReadFailed" }), error),
      });
    }
  };

  const renderLevel = (level: string): React.ReactNode => {
    const presentation = levelPresentation[level];
    return (
      <Tag color={presentation?.color || "default"}>
        {presentation ? intl.formatMessage({ id: presentation.label }) : level || intl.formatMessage({ id: "common.unknown" })}
      </Tag>
    );
  };

  const columns: ProColumns<NodeLogModel>[] = [
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
    },
    {
      title: intl.formatMessage({ id: "common.level" }),
      dataIndex: "level",
      valueType: "select",
      valueEnum: {
        error: { text: "ERROR", status: "Error" },
        warn: { text: "WARN", status: "Warning" },
        warning: { text: "WARNING", status: "Warning" },
        info: { text: "INFO", status: "Processing" },
        debug: { text: "DEBUG", status: "Default" },
      },
      width: 80,
      hideInTable: true,
    },
    {
      title: intl.formatMessage({ id: "common.timeRange" }),
      dataIndex: "dayRange",
      valueType: "dateRange",
      hideInTable: true,
      search: {
        transform: (value) => {
          return {
            dayFrom: value[0],
            dayTo: value[1],
          };
        },
      },
    },
    {
      title: intl.formatMessage({ id: "logs.readStatus" }),
      dataIndex: "isUnread",
      valueType: "select",
      valueEnum: {
        true: { text: intl.formatMessage({ id: "common.unread" }) },
        false: { text: intl.formatMessage({ id: "common.read" }) },
      },
      hideInTable: true,
    },
    {
      title: intl.formatMessage({ id: "logs.content" }),
      dataIndex: "description",
      search: false,
      render: (_, record) => {
        const nodeId = String(record.node?.id ?? record.nodeId ?? "0");
        const clusterId = String(record.nodeCluster?.id ?? "0");
        const nodeName = record.node?.name || (nodeId !== "0" ? intl.formatMessage({ id: "logs.nodeFallback" }, { id: nodeId }) : "-");
        const clusterName =
          record.nodeCluster?.name || (clusterId !== "0" ? intl.formatMessage({ id: "logs.clusterFallback" }, { id: clusterId }) : "-");
        const content = record.tag ? `[${record.tag}] ${record.description}` : record.description;
        const readIcon = record.isRead ? (
          <Tooltip title={intl.formatMessage({ id: "common.read" })}>
            <EyeOutlined aria-label={intl.formatMessage({ id: "common.read" })} style={{ color: "#52c41a", marginTop: 3 }} />
          </Tooltip>
        ) : (
          <Tooltip title={intl.formatMessage({ id: "common.unread" })}>
            <EyeInvisibleOutlined aria-label={intl.formatMessage({ id: "common.unread" })} style={{ color: "#faad14", marginTop: 3 }} />
          </Tooltip>
        );

        return (
          <Space orientation="vertical" size={4} style={{ width: "100%" }}>
            <Space size={8} wrap style={{ color: token.colorTextTertiary, fontSize: 12 }}>
              <span>{dayjs.unix(Number(record.createdAt)).format("YYYY-MM-DD HH:mm:ss")}</span>
              <span>·</span>
              {nodeId !== "0" ? <Link to={`/clusters/nodes/${nodeId}/details`}>{nodeName}</Link> : <span>{nodeName}</span>}
              <span>·</span>
              {clusterId !== "0" ? <Link to={`/clusters/${clusterId}/dashboard`}>{clusterName}</Link> : <span>{clusterName}</span>}
            </Space>
            <Space size={6} align="start" style={{ width: "100%" }}>
              {readIcon}
              {renderLevel(record.level)}
              <span style={{ flex: 1, minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.6 }}>{content || "-"}</span>
            </Space>
          </Space>
        );
      },
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      width: 130,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          {record.isRead ? (
            <TableActionIcon
              tooltip={intl.formatMessage({ id: "common.read" })}
              aria-label={intl.formatMessage({ id: "common.read" })}
              icon={<CheckOutlined />}
              disabled
            />
          ) : (
            <TableActionIcon
              tooltip={intl.formatMessage({ id: "logs.markRead" })}
              aria-label={intl.formatMessage({ id: "logs.markRead" })}
              icon={<CheckOutlined />}
              onClick={() => onMarkAsRead([String(record.id)])}
            />
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "logs.node" }) }}
      extra={[
        <Button key="markAllRead" onClick={onMarkAllAsRead} disabled={logs.filter((log) => !log.isRead).length === 0}>
          {intl.formatMessage({ id: "logs.markAllRead" })}
        </Button>,
      ]}
    >
      <ProTable<NodeLogModel>
        headerTitle={intl.formatMessage({ id: "logs.list" })}
        rowKey="id"
        onChange={onTableChange}
        options={{
          reload: () => {
            void query.refetch();
          },
        }}
        search={{
          labelWidth: "auto",
        }}
        rowSelection={{
          selectedRowKeys,
          onChange: (selectedKeys) => setSelectedRowKeys(selectedKeys),
        }}
        tableAlertRender={false}
        toolBarRender={() =>
          selectedRowKeys.length > 0
            ? [
                <Space key="batch-actions" wrap>
                  <span>{intl.formatMessage({ id: "logs.selected" }, { count: selectedRowKeys.length })}</span>
                  <Button
                    type="link"
                    loading={batchLoading}
                    disabled={batchLoading}
                    onClick={() => onMarkAsRead(selectedRowKeys.map((key) => String(key)))}
                  >
                    {intl.formatMessage({ id: "logs.batchRead" })}
                  </Button>
                  <Button type="link" disabled={batchLoading} onClick={() => setSelectedRowKeys([])}>
                    {intl.formatMessage({ id: "logs.clearSelection" })}
                  </Button>
                </Space>,
              ]
            : []
        }
        columns={columns}
        dataSource={logs}
        loading={loading}
        form={{
          initialValues: {
            keyword: params.keyword,
            level: params.level,
            isUnread: params.isUnread === "true" ? "true" : params.isUnread === "false" ? "false" : undefined,
            dayRange: params.dayFrom && params.dayTo ? [dayjs(params.dayFrom), dayjs(params.dayTo)] : undefined,
          },
        }}
        onSubmit={(values) => {
          const newSearchParams = new URLSearchParams(searchParams);
          newSearchParams.set("keyword", values.keyword || "");
          newSearchParams.set("level", values.level || "");

          if (values.dayRange && values.dayRange[0] && values.dayRange[1]) {
            const start = dayjs(values.dayRange[0]).format("YYYY-MM-DD");
            const end = dayjs(values.dayRange[1]).format("YYYY-MM-DD");
            newSearchParams.set("dayFrom", start);
            newSearchParams.set("dayTo", end);
          } else {
            newSearchParams.set("dayFrom", "");
            newSearchParams.set("dayTo", "");
          }

          newSearchParams.set("isUnread", values.isUnread || "");
          newSearchParams.set("page", "1");
          setSearchParams(newSearchParams);
        }}
        onReset={() => {
          const newSearchParams = new URLSearchParams();
          newSearchParams.set("page", "1");
          newSearchParams.set("size", String(params.size));
          setSearchParams(newSearchParams);
        }}
        pagination={{
          current: Number(params.page),
          pageSize: Number(params.size),
          total: Number(total),
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total, range) => intl.formatMessage({ id: "logs.total" }, { start: range[0], end: range[1], total }),
        }}
      />
    </PageContainer>
  );
};

export default NodeLog;
