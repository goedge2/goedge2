import { Button, Popconfirm, Tag, Space, TableProps, message } from "antd";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import { formatErrorMessage } from "@/utils";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, request, useIntl, useNavigate, useSearchParams } from "@umijs/max";
import { EyeOutlined, SettingOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";

import type { ListEnabledNodeClustersResponse } from "@/pb/service_node_cluster_pb";
import type { NodeCluster } from "@/pb/models/model_node_cluster_pb";
import TableActionIcon from "@/components/TableActionIcon";
import { clusterQueryKeys } from "@/queries/keys";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";
import { listClusters } from "@/services/clusters";

function buildClusterNodesLink(clusterId: bigint, activeState?: string) {
  const searchParams = new URLSearchParams();
  if (activeState) {
    searchParams.set("activeState", activeState);
  }

  const query = searchParams.toString();
  return `/clusters/${clusterId}/nodes${query ? `?${query}` : ""}`;
}

function buildClusterServersLink(clusterId: bigint) {
  return `/servers?nodeClusterId=${clusterId}`;
}

export default function Clusters() {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);

  const query = useQuery<ListEnabledNodeClustersResponse>({
    queryKey: clusterQueryKeys.list(effectiveSearchParams),
    queryFn: () => listClusters(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const page = Number(effectiveSearchParams.get("page")) || 1;
  const size = Number(effectiveSearchParams.get("size")) || defaultPageSize;
  const keyword = effectiveSearchParams.get("keyword") || "";

  const onTableChange: TableProps<NodeCluster>["onChange"] = (pagination, _filters, sorter) => {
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

  const onDelete = async (clusterId: bigint) => {
    try {
      await request(`/api/cluster/${clusterId}`, { method: "DELETE" });
      void queryClient.invalidateQueries({ queryKey: clusterQueryKeys.listBase() });
    } catch (error) {
      console.error("删除集群失败:", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "cluster.deleteFailed" }), error));
    }
  };

  const columns: ProColumns<NodeCluster>[] = [
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
    },
    {
      title: "ID",
      dataIndex: "id",
      fixed: "left",
      search: false,
      width: 80,
    },
    {
      title: intl.formatMessage({ id: "cluster.name" }),
      dataIndex: "name",
      search: false,
      render: (_, cluster) => <Link to={`/clusters/${cluster.id ?? 0n}/dashboard`}>{cluster.name ?? "-"}</Link>,
    },
    {
      title: intl.formatMessage({ id: "cluster.nodeCount" }),
      dataIndex: "countAllNodes",
      search: false,
      render: (_, cluster) => <Link to={buildClusterNodesLink(cluster.id ?? 0n)}>{cluster.countAllNodes ?? 0}</Link>,
    },
    {
      title: intl.formatMessage({ id: "cluster.onlineNodeCount" }),
      dataIndex: "countActiveNodes",
      search: false,
      render: (_, cluster) => <Link to={buildClusterNodesLink(cluster.id ?? 0n, "1")}>{cluster.countActiveNodes ?? 0}</Link>,
    },
    {
      title: intl.formatMessage({ id: "cluster.websiteCount" }),
      dataIndex: "countServers",
      search: false,
      render: (_, cluster) => <Link to={buildClusterServersLink(cluster.id ?? 0n)}>{cluster.countServers ?? 0}</Link>,
    },
    {
      title: intl.formatMessage({ id: "cluster.dnsDomain" }),
      dataIndex: "dnsName",
      search: false,
      render: (_, cluster) =>
        cluster.dnsDomainName === ""
          ? `${cluster.dnsName ?? "-"}.${intl.formatMessage({ id: "cluster.primaryDomain" })}`
          : `${cluster.dnsName ?? "-"}.${cluster.dnsDomainName ?? "-"}`,
    },
    {
      title: intl.formatMessage({ id: "cluster.createdDate" }),
      dataIndex: "createdAt",
      search: false,
      render: (_, cluster) => dayjs.unix(Number((cluster.createdAt ?? 0).toString())).format("YYYY-MM-DD"),
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      search: false,
      render: (_, cluster) =>
        cluster.isOn ? (
          <Tag color="green">{intl.formatMessage({ id: "cluster.valid" })}</Tag>
        ) : (
          <Tag>{intl.formatMessage({ id: "common.disabled" })}</Tag>
        ),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      fixed: "right",
      width: 130,
      render: (_, cluster) => (
        <Space size="small">
          <TableActionIcon
            tooltip={intl.formatMessage({ id: "cluster.details" })}
            icon={<EyeOutlined />}
            onClick={() => navigate(`/clusters/${cluster.id ?? 0n}/dashboard`)}
          />
          <TableActionIcon
            tooltip={intl.formatMessage({ id: "cluster.settings" })}
            icon={<SettingOutlined />}
            onClick={() => navigate(`/clusters/${cluster.id ?? 0n}/settings`)}
          />
          <Popconfirm title={intl.formatMessage({ id: "cluster.deleteConfirm" })} onConfirm={() => onDelete(cluster.id ?? 0n)}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "cluster.manage" }) }}
      extra={[
        <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => navigate("/clusters/create")}>
          {intl.formatMessage({ id: "cluster.create" })}
        </Button>,
      ]}
    >
      <ProTable<NodeCluster>
        headerTitle={intl.formatMessage({ id: "cluster.list" })}
        columns={columns}
        dataSource={data?.nodeClusters}
        loading={loading}
        rowKey="id"
        onChange={onTableChange}
        scroll={{ x: "max-content" }}
        options={{
          reload: () => {
            void queryClient.invalidateQueries({ queryKey: clusterQueryKeys.listBase() });
          },
        }}
        search={{
          labelWidth: "auto",
        }}
        form={{
          initialValues: {
            keyword,
          },
        }}
        onSubmit={(values) => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("page", "1");
          newParams.set("keyword", values.keyword ?? "");
          setSearchParams(newParams);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("page", "1");
          newParams.set("keyword", "");
          setSearchParams(newParams);
        }}
        pagination={{
          current: page,
          pageSize: size,
          total: Number(data?.total),
          showSizeChanger: true,
          showQuickJumper: true,
        }}
      />
    </PageContainer>
  );
}
