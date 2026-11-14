import { Descriptions, Space, TableProps, Button, message, Spin, Popconfirm, theme } from "antd";
import { PageContainer, ProTable, type ProColumns } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { request, useIntl, useParams, useSearchParams } from "@umijs/max";
import { useState } from "react";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";

import type { DNSDomain } from "@/pb/models/model_dns_domain_pb";
import type { DNSProvider } from "@/pb/models/model_dns_provider_pb";
import type { ListDNSDomainsWithDNSProviderIdResponse } from "@/pb/service_dns_domain_pb";
import { dnsQueryKeys } from "@/queries/keys";
import { listDNSDomains } from "@/services/dns";
import { ProviderForm } from "./_components/ProviderForm";
import { ProviderDescriptions } from "./_shared/providers";
import type { ProviderApiParams } from "./_shared/providers/types";
import dayjs from "dayjs";
import { DeleteOutlined, SyncOutlined } from "@ant-design/icons";
import TableActionIcon from "@/components/TableActionIcon";
import { formatErrorMessage, getErrorMessage } from "@/utils";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";
import { hasPanelMessage } from "@/runtime/i18n";

type DomainsPageData = ListDNSDomainsWithDNSProviderIdResponse & {
  dnsProvider?: DNSProvider;
};

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
};

export default function DnsDomains() {
  const intl = useIntl();
  const { token } = theme.useToken();
  const { providerId } = useParams<{ providerId: string }>();
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [syncingDomains, setSyncingDomains] = useState(false);
  const [syncingDomainIds, setSyncingDomainIds] = useState<Set<string>>(new Set());
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });

  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const queryParams = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };
  const query = useQuery<DomainsPageData>({
    queryKey: dnsQueryKeys.domains(providerId, effectiveSearchParams),
    queryFn: () => listDNSDomains(providerId, effectiveSearchParams),
    enabled: Boolean(providerId),
  });
  const data = query.data;
  const dnsProvider = data?.dnsProvider;
  const loading = query.isPending || query.isFetching;

  const handleSyncDomains = async () => {
    if (!dnsProvider) return;
    setSyncingDomains(true);
    try {
      await request(`/api/dns/provider/${dnsProvider.id}/sync-domains`, { method: "POST" });
      message.success(intl.formatMessage({ id: "dns.syncSucceeded" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.syncFailed" }), error));
    } finally {
      setSyncingDomains(false);
    }
  };

  const handleSyncDomain = async (domainId: string) => {
    setSyncingDomainIds((prev) => {
      const next = new Set(prev);
      next.add(domainId);
      return next;
    });
    try {
      const response = await request<{ isOk?: boolean; error?: string }>(`/api/dns/domain/${domainId}/sync-data`, { method: "POST" });
      if (response.isOk) {
        message.success(intl.formatMessage({ id: "dns.syncSucceeded" }));
      } else {
        message.error(response.error || intl.formatMessage({ id: "common.syncFailed" }));
      }
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.syncFailed" }), error));
    } finally {
      setSyncingDomainIds((prev) => {
        const next = new Set(prev);
        next.delete(domainId);
        return next;
      });
    }
  };

  const onBatchSync = async () => {
    if (selectedRowKeys.length === 0) return;
    setBatchLoading(true);
    setBatchProgress({ current: 0, total: selectedRowKeys.length });

    let success = 0;
    let fail = 0;
    let firstErrorMessage = "";

    for (let i = 0; i < selectedRowKeys.length; i++) {
      const id = String(selectedRowKeys[i]);

      setSyncingDomainIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });

      try {
        const response = await request<{ isOk?: boolean }>(`/api/dns/domain/${id}/sync-data`, { method: "POST" });
        if (response.isOk) success++;
        else fail++;
      } catch (error) {
        fail++;
        if (firstErrorMessage === "") {
          firstErrorMessage = getErrorMessage(error, intl.formatMessage({ id: "common.unknown" }));
        }
      } finally {
        setSyncingDomainIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
      setBatchProgress({ current: i + 1, total: selectedRowKeys.length });
    }

    setBatchLoading(false);
    setBatchProgress({ current: 0, total: 0 });
    setSelectedRowKeys([]);

    if (fail > 0) {
      message.warning(
        firstErrorMessage
          ? intl.formatMessage({ id: "dns.syncCompletedError" }, { success, failed: fail, error: firstErrorMessage })
          : intl.formatMessage({ id: "dns.syncCompleted" }, { success, failed: fail }),
      );
    } else {
      message.success(intl.formatMessage({ id: "dns.syncCompletedSuccess" }, { success }));
    }
    void query.refetch();
  };

  const getProviderDescriptionItems = (provider?: DNSProvider) => {
    if (!provider) return [];

    const baseItems = [
      {
        key: "name",
        label: intl.formatMessage({ id: "dns.accountDescription" }),
        children: provider.name,
      },
      {
        key: "providerType",
        label: intl.formatMessage({ id: "dns.provider" }),
        children: hasPanelMessage(`dnsProviderType.${provider.type}`)
          ? intl.formatMessage({ id: `dnsProviderType.${provider.type}` })
          : provider.typeName,
      },
    ];

    const typeSpecificItems =
      (ProviderDescriptions[provider.type] ? ProviderDescriptions[provider.type]((provider.apiParams || {}) as ProviderApiParams) : []) || [];

    return [...baseItems, ...typeSpecificItems];
  };

  const onTableChange: TableProps<DNSDomain>["onChange"] = (pagination, _filters, sorter) => {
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

  const columns: ProColumns<DNSDomain>[] = [
    {
      title: intl.formatMessage({ id: "common.domain" }),
      dataIndex: "name",
    },
    {
      title: intl.formatMessage({ id: "dns.route" }),
      dataIndex: "routes",
      render: (routes) => (Array.isArray(routes) ? routes.length : 0),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "entity.cluster" }),
      dataIndex: "countNodeClusters",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "dns.nodeDomains" }),
      dataIndex: "countAllNodes",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "dns.websiteDomains" }),
      dataIndex: "countAllServers",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "dns.updatedAt" }),
      dataIndex: "dataUpdatedAt",
      render: (_, record) =>
        Number(record.dataUpdatedAt) === 0 ? (
          <span style={{ color: token.colorTextQuaternary }}>{intl.formatMessage({ id: "dns.notUpdated" })}</span>
        ) : (
          dayjs.unix(Number(record.dataUpdatedAt)).format("YYYY-MM-DD HH:mm:ss")
        ),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      fixed: "right",
      width: 130,
      render: (_, record) => {
        const isSyncing = syncingDomainIds.has(record.id.toString());
        return [
          isSyncing ? (
            <TableActionIcon key="sync" tooltip={intl.formatMessage({ id: "status.syncing" })} icon={<SyncOutlined />} loading disabled />
          ) : (
            <TableActionIcon
              key="sync"
              tooltip={intl.formatMessage({ id: "dns.sync" })}
              icon={<SyncOutlined />}
              onClick={() => handleSyncDomain(record.id.toString())}
            />
          ),
          <TableActionIcon key="delete" tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />,
        ];
      },
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: getCurrentBreadcrumbPathname(),
        entityName: dnsProvider?.name,
        fallbackEntityLabel: intl.formatMessage({ id: "entity.dnsProvider" }),
      })}
      header={{ title: intl.formatMessage({ id: "page.dnsDomainManagement" }) }}
    >
      <Space orientation="vertical" style={{ width: "100%" }} size="large">
        <Descriptions
          title={intl.formatMessage({ id: "dns.accountInfo" })}
          column={1}
          size="small"
          extra={<a onClick={() => setShowProviderForm(true)}>{intl.formatMessage({ id: "common.edit" })}</a>}
          items={getProviderDescriptionItems(dnsProvider)}
        />

        <ProTable<DNSDomain>
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          tableAlertRender={false}
          columns={columns}
          dataSource={data?.dnsDomains}
          loading={loading}
          rowKey={(cluster) => cluster.id}
          scroll={{ x: "max-content" }}
          search={false}
          onChange={onTableChange}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            pageSize: Number(queryParams.size),
            current: Number(queryParams.page),
            total: Number(data?.total),
          }}
          options={{
            reload: () => {
              void query.refetch();
            },
          }}
          toolBarRender={() => [
            selectedRowKeys.length > 0 && (
              <Space key="batch-actions" wrap>
                <span style={{ marginRight: 8 }}>{intl.formatMessage({ id: "common.selected" }, { count: selectedRowKeys.length })}</span>
                {batchLoading && (
                  <span style={{ marginRight: 8 }}>
                    <Spin size="small" />{" "}
                    {intl.formatMessage({ id: "common.progress" }, { current: batchProgress.current, total: batchProgress.total })}
                  </span>
                )}
                <Popconfirm
                  title={intl.formatMessage({ id: "dns.confirmBatchSync" }, { count: selectedRowKeys.length })}
                  onConfirm={onBatchSync}
                  disabled={batchLoading}
                >
                  <Button type="link" disabled={batchLoading} style={{ padding: "4px 8px" }}>
                    {intl.formatMessage({ id: "dns.batchSync" })}
                  </Button>
                </Popconfirm>
                <Button type="link" onClick={() => setSelectedRowKeys([])} style={{ padding: "4px 8px" }} disabled={batchLoading}>
                  {intl.formatMessage({ id: "common.cancel" })}
                </Button>
              </Space>
            ),
            <Button key="sync" loading={syncingDomains} onClick={handleSyncDomains}>
              {intl.formatMessage({ id: "dns.refreshDomains" })}
            </Button>,
          ]}
        />
      </Space>

      {showProviderForm && dnsProvider && (
        <ProviderForm
          provider={dnsProvider}
          onCancel={() => setShowProviderForm(false)}
          onOk={() => {
            setShowProviderForm(false);
            void query.refetch();
          }}
        />
      )}
    </PageContainer>
  );
}
