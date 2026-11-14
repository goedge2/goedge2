import { Space, Tag, Button, TableProps, Popconfirm, message } from "antd";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Link, request, useIntl, useNavigate, useSearchParams } from "@umijs/max";
import { serverQueryKeys } from "@/queries/keys";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";
import { listWafPolicies } from "@/services/servers";
import { DeleteOutlined, FormOutlined } from "@ant-design/icons";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";

import type { HTTPFirewallPolicy } from "@/pb/models/model_http_firewall_pb";
import type { ListEnabledHTTPFirewallPoliciesResponse } from "@/pb/service_http_firewall_policy_pb";
import TableActionIcon from "@/components/TableActionIcon";

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
};

// 全局WAF策略
export default function WafPolicies() {
  const intl = useIntl();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };
  const query = useQuery<ListEnabledHTTPFirewallPoliciesResponse>({
    queryKey: serverQueryKeys.wafPolicies(effectiveSearchParams),
    queryFn: () => listWafPolicies(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const onDelete = async (policyId: string) => {
    try {
      await request(`/api/waf/policy/${policyId}`, { method: "DELETE", skipErrorHandler: true });
      void query.refetch();
    } catch (error) {
      console.error("删除WAF策略失败:", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "waf.deleteFailed" }), error));
    }
  };

  const onTableChange: TableProps<HTTPFirewallPolicy>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newSearchParams = new URLSearchParams({
      ...params,
      page: String(pagination.current || 1),
      size: String(pagination.pageSize || defaultPageSize),
    });

    if (s.order && s.columnKey) {
      newSearchParams.set("sortField", s.columnKey as string);
      newSearchParams.set("sortOrder", s.order);
    } else {
      newSearchParams.delete("sortField");
      newSearchParams.delete("sortOrder");
    }
    navigate(`?${newSearchParams.toString()}`);
  };

  const columns: ProColumns<HTTPFirewallPolicy>[] = [
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "waf.policyName" }),
      dataIndex: "name",
      render: (dom, policy) => <Link to={`/servers/waf/policy/${policy.id}`}>{dom}</Link>,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "waf.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
    },
    {
      title: intl.formatMessage({ id: "waf.inboundGroups" }),
      dataIndex: "countInboundGroups",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "waf.outboundGroups" }),
      dataIndex: "countOutboundGroups",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "waf.clusterCount" }),
      dataIndex: "countClusters",
      search: false,
      render: (_, policy) => <Link to={`/clusters?httpFirewallPolicyId=${policy.id ?? 0n}`}>{policy.countClusters ?? 0}</Link>,
    },
    {
      title: intl.formatMessage({ id: "waf.status" }),
      dataIndex: "mode",
      search: false,
      render: (_, policy) => {
        if (!policy.isOn) {
          return <Tag color="red">{intl.formatMessage({ id: "waf.disabled" })}</Tag>;
        }

        switch (policy.mode) {
          case "defend":
            return <Tag color="green">{intl.formatMessage({ id: "waf.defendMode" })}</Tag>;
          case "observe":
            return <Tag color="blue">{intl.formatMessage({ id: "waf.observeMode" })}</Tag>;
          case "bypass":
            return <Tag>{intl.formatMessage({ id: "waf.bypassMode" })}</Tag>;
          default:
            return <Tag>{policy.mode}</Tag>;
        }
      },
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      key: "action",
      width: 130,
      render: (_, policy) => (
        <Space size="small">
          <TableActionIcon
            tooltip={intl.formatMessage({ id: "common.edit" })}
            icon={<FormOutlined />}
            onClick={() => navigate(`/servers/waf/policy/${policy.id}`)}
          />
          <Popconfirm title={intl.formatMessage({ id: "waf.deleteConfirm" })} onConfirm={() => onDelete(policy.id ?? "0")}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "waf.policy" }) }}
      extra={[
        <Button
          key="create"
          type="primary"
          onClick={() => {
            /* TODO: 创建策略逻辑 */
          }}
        >
          {intl.formatMessage({ id: "waf.createPolicy" })}
        </Button>,
      ]}
    >
      <ProTable<HTTPFirewallPolicy>
        columns={columns}
        dataSource={data?.httpFirewallPolicies}
        loading={loading}
        rowKey="id"
        onChange={onTableChange}
        options={{
          density: true,
          fullScreen: true,
          reload: () => {
            void query.refetch();
          },
          setting: true,
        }}
        search={{
          labelWidth: "auto",
        }}
        form={{
          initialValues: {
            keyword: params.keyword,
          },
        }}
        onSubmit={(values) => {
          const newSearchParams = new URLSearchParams({
            ...params,
            page: "1",
            size: String(params.size),
            keyword: values.keyword ?? "",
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
          showSizeChanger: true,
          showQuickJumper: true,
          pageSize: Number(params.size),
          current: Number(params.page),
          total: Number(data?.total),
        }}
      />
    </PageContainer>
  );
}
