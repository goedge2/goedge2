import { Button, Popconfirm, Space, Spin, TableProps, Tag, Tooltip, message } from "antd";
import { PageContainer, ProTable } from "@ant-design/pro-components";
import { ProColumns, ProFormInstance } from "@ant-design/pro-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, request, useIntl, useSearchParams } from "@umijs/max";
import { serverQueryKeys } from "@/queries/keys";
import { listServers } from "@/services/servers";
import type { Server } from "@/pb/models/model_server_pb";
import type { ListEnabledServersMatchResponse } from "@/pb/service_server_pb";
import { CheckOutlined, CloseOutlined, CopyOutlined, DeleteOutlined, EyeOutlined, SettingOutlined } from "@ant-design/icons";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import dayjs from "dayjs";
import { useEffect, useRef, useState } from "react";
import { ClusterSelector } from "@/components/ClusterSelector";
import { ServerGroupSelector } from "@/components/ServerGroupSelector";
import { formatBytesSimple, formatErrorMessage, getErrorMessage } from "@/utils";
import TableActionIcon from "@/components/TableActionIcon";
import { DomainPreviewCell } from "./_components/DomainPreviewCell";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";

type SortField = "trafficOut" | "requests";
type SortOrder = "ascend" | "descend" | null;

function getListenPorts(server: Server) {
  const ports = [];
  if (server.http != null && server.http.isOn) {
    for (const listen of server.http.listen) {
      ports.push({
        protocol: listen.protocol,
        port: listen.portRange,
      });
    }
  }

  if (server.https != null && server.https.isOn) {
    for (const listen of server.https.listen) {
      ports.push({
        protocol: listen.protocol,
        port: listen.portRange,
      });
    }
  }

  if (server.tcp != null && server.tcp.isOn) {
    for (const listen of server.tcp.listen) {
      ports.push({
        protocol: listen.protocol,
        port: listen.portRange,
      });
    }
  }

  if (server.tls != null && server.tls.isOn) {
    for (const listen of server.tls.listen) {
      ports.push({
        protocol: listen.protocol,
        port: listen.portRange,
      });
    }
  }

  if (server.udp != null && server.udp.isOn) {
    for (const listen of server.udp.listen) {
      ports.push({
        protocol: listen.protocol,
        port: listen.portRange,
      });
    }
  }

  return ports;
}

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
  sortField: undefined as SortField | undefined,
  sortOrder: undefined as SortOrder | undefined,
};

type ServerSearchFormValues = {
  keyword?: string;
  nodeClusterId?: string;
  serverGroupId?: string;
};

const CNAMECell = ({ cname }: { cname?: string }) => {
  const intl = useIntl();
  const [hovered, setHovered] = useState(false);

  const copyCNAME = async () => {
    if (!cname) {
      return;
    }

    try {
      await navigator.clipboard.writeText(cname);
      message.success(intl.formatMessage({ id: "serverList.copiedCname" }));
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "serverList.copyCnameFailed" }), error));
    }
  };

  if (!cname) {
    return "-";
  }

  return (
    <Space size={0} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <span>{cname}</span>
      <Tooltip title={intl.formatMessage({ id: "serverList.copyCname" })}>
        <Button
          icon={<CopyOutlined />}
          type="text"
          size="small"
          onClick={() => void copyCNAME()}
          style={{ opacity: hovered ? 1 : 0, pointerEvents: hovered ? "auto" : "none" }}
        />
      </Tooltip>
    </Space>
  );
};

function Servers() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const searchParamsWithoutUser = new URLSearchParams(searchParams);
  searchParamsWithoutUser.delete("userId");
  const effectiveSearchParams = withDefaultPageSize(searchParamsWithoutUser, defaultPageSize);
  const searchFormRef = useRef<ProFormInstance<ServerSearchFormValues> | undefined>(undefined);
  const query = useQuery<ListEnabledServersMatchResponse>({
    queryKey: serverQueryKeys.list(effectiveSearchParams),
    queryFn: () => listServers(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const params = {
    ...defaultPageParams,
    ...Object.fromEntries(effectiveSearchParams.entries()),
    sortField: (effectiveSearchParams.get("sortField") as SortField) || undefined,
    sortOrder: (effectiveSearchParams.get("sortOrder") as SortOrder) || undefined,
  };

  // Convert URL search params to numbers for pagination
  const currentPage = Number(params.page);
  const currentSize = Number(params.size);
  const nodeClusterId = effectiveSearchParams.get("nodeClusterId") || undefined;
  const serverGroupId = effectiveSearchParams.get("serverGroupId") || undefined;

  useEffect(() => {
    searchFormRef.current?.setFieldsValue({
      keyword: params.keyword,
      nodeClusterId,
      serverGroupId,
    });
  }, [nodeClusterId, params.keyword, serverGroupId]);

  const getSortOrder = (field: SortField): SortOrder => {
    return params.sortField === field ? (params.sortOrder ?? null) : null;
  };

  const onTableChange: TableProps<Server>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newParams = new URLSearchParams(searchParamsWithoutUser);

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

  const onDelete = (serverIds: string[] | bigint[]) => {
    const deleteParams = new URLSearchParams();
    serverIds.forEach((serverId) => deleteParams.append("serverIds", String(serverId)));

    request(`/api/server?${deleteParams.toString()}`, { method: "DELETE" })
      .then(() => {
        void query.refetch();
        void queryClient.invalidateQueries({ queryKey: serverQueryKeys.groupsBase() });
      })
      .catch((error) => {
        console.log("delete error: ", error);
        message.error(formatErrorMessage(intl.formatMessage({ id: "serverList.deleteFailed" }), error));
      });
  };

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });

  const onToggleIsOn = async (serverIds: (string | bigint)[], isOn: boolean) => {
    const total = serverIds.length;
    setBatchLoading(true);
    setBatchProgress({ current: 0, total });

    let successCount = 0;
    let failCount = 0;
    let firstErrorMessage = "";

    for (let i = 0; i < serverIds.length; i++) {
      try {
        await request(`/api/server/${serverIds[i]}/is-on/${isOn}`, {
          method: "PATCH",
        });
        successCount++;
      } catch (error) {
        console.error(`toggle isOn error for ${serverIds[i]}:`, error);
        failCount++;
        if (firstErrorMessage === "") {
          firstErrorMessage = getErrorMessage(error, intl.formatMessage({ id: "common.unknown" }));
        }
      }
      setBatchProgress({ current: i + 1, total });
    }

    setBatchLoading(false);
    setBatchProgress({ current: 0, total: 0 });

    if (failCount > 0) {
      message.warning(
        firstErrorMessage
          ? intl.formatMessage({ id: "serverList.batchResultError" }, { success: successCount, failed: failCount, error: firstErrorMessage })
          : intl.formatMessage({ id: "serverList.batchResult" }, { success: successCount, failed: failCount }),
      );
    } else {
      message.success(intl.formatMessage({ id: isOn ? "serverList.enabledCount" : "serverList.disabledCount" }, { count: successCount }));
    }

    void query.refetch();
  };
  const columns: ProColumns<Server>[] = [
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
      colSize: 2,
      order: 3,
      fieldProps: { placeholder: intl.formatMessage({ id: "serverList.searchPlaceholder" }) },
    },
    {
      title: intl.formatMessage({ id: "entity.cluster" }),
      dataIndex: "nodeClusterId",
      hideInTable: true,
      order: 2,
      formItemRender: () => <ClusterSelector />,
    },
    {
      title: intl.formatMessage({ id: "menu.servers.groups" }),
      dataIndex: "serverGroupId",
      hideInTable: true,
      order: 1,
      formItemRender: () => <ServerGroupSelector includeUngrouped />,
    },
    {
      title: "ID",
      dataIndex: "id",
      fixed: "left",
      width: 80,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.websiteName" }),
      dataIndex: "name",
      render: (_, server) => (
        <Space orientation="vertical" size={0}>
          <Link to={`/servers/${server.id}/dashboard`}>{server.name}</Link>
          <div style={{ marginTop: 4 }}>
            {(() => {
              switch (server.type) {
                case "httpProxy":
                  return (
                    <Tag variant="filled" style={{ fontSize: "10px", lineHeight: "16px" }}>
                      {intl.formatMessage({ id: "serverCreate.httpProxy" })}
                    </Tag>
                  );
                case "tcpProxy":
                  return (
                    <Tag variant="filled" style={{ fontSize: "10px", lineHeight: "16px" }}>
                      {intl.formatMessage({ id: "serverCreate.tcpProxy" })}
                    </Tag>
                  );
                case "udpProxy":
                  return (
                    <Tag variant="filled" style={{ fontSize: "10px", lineHeight: "16px" }}>
                      {intl.formatMessage({ id: "serverCreate.udpProxy" })}
                    </Tag>
                  );
                default:
                  return (
                    <Tag variant="filled" style={{ fontSize: "10px", lineHeight: "16px" }}>
                      {intl.formatMessage({ id: "serverList.otherService" })}
                    </Tag>
                  );
              }
            })()}
          </div>
        </Space>
      ),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "serverList.deployedCluster" }),
      dataIndex: ["nodeCluster", "name"],
      search: false,
    },
    {
      title: intl.formatMessage({ id: "entity.domain" }),
      dataIndex: "firstServerName",
      render: (_, server) => <DomainPreviewCell domains={server.serverNames} previewCount={1} />,
      search: false,
    },
    {
      title: "CNAME",
      dataIndex: "cname",
      render: (_, server) => <CNAMECell cname={server.cname} />,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.port" }),
      key: "listenPorts",
      render: (_, server) => (
        <Space size="small" orientation="vertical">
          {getListenPorts(server).map((port) => (
            <Tag key={`${port.port}-${port.protocol}`}>
              {port.port} ({port.protocol})
            </Tag>
          ))}
        </Space>
      ),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "serverList.bandwidth" }),
      dataIndex: "bandwidthBytes",
      key: "trafficOut",
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("trafficOut"),
      render: (_, server) => (String(server.bandwidthBytes) === "0" ? "-" : formatBytesSimple(Number(server.bandwidthBytes))),
      search: false,
    },
    {
      title: "QPS",
      dataIndex: "countRequests",
      key: "requests",
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("requests"),
      render: (_, server) => (String(server.countRequests) === "0" ? "-" : String(server.countRequests)),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      render: (_, server) => (server.isOn ? <CheckOutlined style={{ color: "green" }} /> : <CloseOutlined style={{ color: "red" }} />),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.createdAt" }),
      dataIndex: "createdAt",
      render: (_, server) => dayjs.unix(Number(server.createdAt)).format("YYYY-MM-DD HH:mm:ss"),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      key: "action",
      fixed: "right",
      align: "center",
      width: 130,
      render: (_, server) => (
        <Space size="small">
          <Link to={`/servers/${server.id}/dashboard`}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.details" })} icon={<EyeOutlined />} />
          </Link>
          <Link to={`/servers/${server.id}/settings`}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "serverList.settings" })} icon={<SettingOutlined />} />
          </Link>
          <Popconfirm title={intl.formatMessage({ id: "serverList.deleteConfirm" })} onConfirm={() => onDelete([server.id!])}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
      search: false,
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{
        title: intl.formatMessage({ id: "menu.servers.list" }),
        extra: [
          <Link key="create" to="/servers/create">
            <Button type="primary">{intl.formatMessage({ id: "page.createServer" })}</Button>
          </Link>,
        ],
      }}
    >
      <ProTable<Server>
        columns={columns}
        dataSource={data?.servers}
        loading={loading}
        rowKey={(server) => String(server.id)}
        scroll={{ x: "max-content" }}
        onChange={onTableChange}
        options={{
          reload: () => {
            void query.refetch();
          },
          density: true,
          setting: true,
        }}
        search={{
          labelWidth: "auto",
          defaultCollapsed: true,
          defaultColsNumber: 1,
          span: {
            xs: 24,
            sm: 24,
            md: 12,
            lg: 12,
            xl: 12,
            xxl: 12,
          },
        }}
        formRef={searchFormRef}
        form={{
          initialValues: {
            keyword: params.keyword,
            nodeClusterId,
            serverGroupId,
          },
        }}
        onSubmit={(formParams: ServerSearchFormValues) => {
          const values = formParams;

          const newParams = new URLSearchParams(searchParamsWithoutUser);

          newParams.set("keyword", values.keyword || "");

          if (values.nodeClusterId) {
            newParams.set("nodeClusterId", values.nodeClusterId);
          } else {
            newParams.delete("nodeClusterId");
          }

          if (values.serverGroupId) {
            newParams.set("serverGroupId", values.serverGroupId);
          } else {
            newParams.delete("serverGroupId");
          }

          newParams.set("page", "1");
          setSearchParams(newParams);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParamsWithoutUser);
          newParams.set("keyword", "");
          newParams.delete("nodeClusterId");
          newParams.delete("serverGroupId");
          newParams.set("page", "1");
          setSearchParams(newParams);
        }}
        columnsState={{
          defaultValue: {
            createdAt: { show: false },
          },
          persistenceKey: "servers-table-columns",
          persistenceType: "localStorage",
        }}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys),
        }}
        tableAlertRender={false}
        toolBarRender={() => [
          selectedRowKeys.length > 0 && (
            <Space key="batch-actions" wrap>
              <span style={{ marginRight: 8 }}>{intl.formatMessage({ id: "serverList.selected" }, { count: selectedRowKeys.length })}</span>
              {batchLoading && (
                <span style={{ marginRight: 8 }}>
                  <Spin size="small" />{" "}
                  {intl.formatMessage({ id: "serverList.processing" }, { current: batchProgress.current, total: batchProgress.total })}
                </span>
              )}
              <Popconfirm
                title={intl.formatMessage({ id: "serverList.confirmEnable" }, { count: selectedRowKeys.length })}
                onConfirm={async () => {
                  await onToggleIsOn(selectedRowKeys as string[], true);
                  setSelectedRowKeys([]);
                }}
                disabled={batchLoading}
              >
                <Button type="link" disabled={batchLoading} style={{ padding: "4px 8px" }}>
                  {intl.formatMessage({ id: "serverList.batchEnable" })}
                </Button>
              </Popconfirm>
              <Popconfirm
                title={intl.formatMessage({ id: "serverList.confirmDisable" }, { count: selectedRowKeys.length })}
                onConfirm={async () => {
                  await onToggleIsOn(selectedRowKeys as string[], false);
                  setSelectedRowKeys([]);
                }}
                disabled={batchLoading}
              >
                <Button type="link" disabled={batchLoading} style={{ padding: "4px 8px" }}>
                  {intl.formatMessage({ id: "serverList.batchDisable" })}
                </Button>
              </Popconfirm>
              <Popconfirm
                title={intl.formatMessage({ id: "serverList.confirmDelete" }, { count: selectedRowKeys.length })}
                onConfirm={() => {
                  onDelete(selectedRowKeys as string[]);
                  setSelectedRowKeys([]);
                }}
                disabled={batchLoading}
              >
                <Button type="link" danger disabled={batchLoading} style={{ padding: "4px 8px" }}>
                  {intl.formatMessage({ id: "serverList.batchDelete" })}
                </Button>
              </Popconfirm>
              <Button type="link" onClick={() => setSelectedRowKeys([])} style={{ padding: "4px 8px" }}>
                {intl.formatMessage({ id: "common.cancel" })}
              </Button>
            </Space>
          ),
        ]}
        pagination={{
          showSizeChanger: true,
          showQuickJumper: true,
          pageSize: currentSize,
          current: currentPage,
          total: Number(data?.total),
        }}
      />
    </PageContainer>
  );
}

export default Servers;
