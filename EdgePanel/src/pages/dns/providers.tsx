import { Space, Button, TableProps, Popconfirm, message } from "antd";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import { formatErrorMessage } from "@/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, request, useIntl, useSearchParams } from "@umijs/max";
import { useState } from "react";
import { DeleteOutlined, EyeOutlined, FormOutlined } from "@ant-design/icons";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";

import type { ListEnabledDNSProvidersResponse } from "@/pb/service_dns_provider_pb";
import type { DNSProvider } from "@/pb/models/model_dns_provider_pb";
import { ProviderForm } from "./_components/ProviderForm";
import { hasPanelMessage } from "@/runtime/i18n";
import TableActionIcon from "@/components/TableActionIcon";
import { dnsQueryKeys } from "@/queries/keys";
import { listDNSProviders } from "@/services/dns";
import { withDefaultPageSize } from "@/services/pagination";

// DNS 服务商列表
export default function DnsProviders() {
  const intl = useIntl();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const queryClient = useQueryClient();
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [currentProvider, setCurrentProvider] = useState<DNSProvider | undefined>(undefined);

  const query = useQuery<ListEnabledDNSProvidersResponse>({
    queryKey: dnsQueryKeys.providers(effectiveSearchParams),
    queryFn: () => listDNSProviders(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const page = Number(effectiveSearchParams.get("page")) || 1;
  const size = Number(effectiveSearchParams.get("size")) || defaultPageSize;
  const keyword = effectiveSearchParams.get("keyword") || "";

  const onTableChange: TableProps<DNSProvider>["onChange"] = (pagination, _filters, sorter) => {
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

  const onDelete = async (providerId: string) => {
    try {
      await request(`/api/dns/provider?dnsProviderId=${providerId}`, { method: "DELETE" });
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      void queryClient.invalidateQueries({ queryKey: dnsQueryKeys.providersBase() });
    } catch (error) {
      console.error("删除DNS服务商失败:", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.deleteFailed" }), error));
    }
  };

  const columns: ProColumns<DNSProvider>[] = [
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
    },
    {
      title: "ID",
      dataIndex: "id",
      fixed: "left",
      width: 80,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "dns.accountDescription" }),
      dataIndex: "name",
      render: (_, provider) => <Link to={`/dns/provider/${provider.id}/domains`}>{provider.name}</Link>,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "dns.provider" }),
      dataIndex: "typeName",
      render: (_, provider) =>
        hasPanelMessage(`dnsProviderType.${provider.type}`) ? intl.formatMessage({ id: `dnsProviderType.${provider.type}` }) : provider.typeName,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "dns.domainCount" }),
      dataIndex: "countDomains",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      fixed: "right",
      width: 180,
      render: (_, provider) => (
        <Space size="small">
          <Link to={`/dns/provider/${provider.id}/domains`}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.details" })} icon={<EyeOutlined />} />
          </Link>
          <TableActionIcon
            tooltip={intl.formatMessage({ id: "common.edit" })}
            icon={<FormOutlined />}
            onClick={() => {
              setCurrentProvider(provider);
              setShowProviderForm(true);
            }}
          />
          <Popconfirm
            title={intl.formatMessage({ id: "dns.deleteConfirm" })}
            description={intl.formatMessage({ id: "dns.deleteDescription" })}
            onConfirm={() => onDelete(provider.id)}
            okText={intl.formatMessage({ id: "common.confirm" })}
            cancelText={intl.formatMessage({ id: "common.cancel" })}
          >
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "entity.dnsProvider" }) }}
      extra={[
        <Button
          key="create"
          type="primary"
          onClick={() => {
            setCurrentProvider(undefined);
            setShowProviderForm(true);
          }}
        >
          {intl.formatMessage({ id: "dns.addProvider" })}
        </Button>,
      ]}
    >
      <ProTable<DNSProvider>
        headerTitle={intl.formatMessage({ id: "dns.providerList" })}
        columns={columns}
        rowKey="id"
        onChange={onTableChange}
        dataSource={data?.dnsProviders}
        loading={loading}
        options={{
          reload: () => {
            void queryClient.invalidateQueries({ queryKey: dnsQueryKeys.providersBase() });
          },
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
        scroll={{ x: "max-content" }}
      />

      {showProviderForm && (
        <ProviderForm
          provider={currentProvider}
          onCancel={() => {
            setShowProviderForm(false);
            setCurrentProvider(undefined);
          }}
          onOk={() => {
            setShowProviderForm(false);
            setCurrentProvider(undefined);
            void queryClient.invalidateQueries({ queryKey: dnsQueryKeys.providersBase() });
          }}
        />
      )}
    </PageContainer>
  );
}
