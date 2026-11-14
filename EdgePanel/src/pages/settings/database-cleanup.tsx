import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Table, Button, Form, InputNumber, Space, Popconfirm, message, Card, Tabs } from "antd";
import type { ColumnsType } from "antd/es/table";
import { PageContainer, FooterToolbar } from "@ant-design/pro-components";
import { request, useIntl, useLocation, useNavigate } from "@umijs/max";
import { settingQueryKeys } from "@/queries/keys";
import { readDatabaseCleanupData } from "@/services/settings";
import type { DatabaseCleanupData } from "@/services/settings";
import { useAdvancedSettingTabs } from "./_shared/useAdvancedSettingTabs";
import { CompactField } from "@/components/SharedInput";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

interface DBTable {
  name: string;
  schema: string;
  type: string;
  engine: string;
  rows: number;
  dataLength: number;
  indexLength: number;
  comment: string;
  collation: string;
  isBaseTable: boolean;
  canClean: boolean;
  canDelete: boolean;
}

interface DatabaseCleanConfig {
  serverAccessLog?: { clean?: { days?: number } };
  serverBandwidthStat?: { clean?: { days?: number } };
  serverDailyStat?: { clean?: { days?: number } };
  serverDomainHourlyStat?: { clean?: { days?: number } };
  trafficDailyStat?: { clean?: { days?: number } };
  trafficHourlyStat?: { clean?: { days?: number } };
  nodeClusterTrafficDailyStat?: { clean?: { days?: number } };
  nodeTrafficDailyStat?: { clean?: { days?: number } };
  nodeTrafficHourlyStat?: { clean?: { days?: number } };
  httpCacheTask?: { clean?: { days?: number } };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export default function DatabaseCleanup() {
  const intl = useIntl();
  const advSettingTabList = useAdvancedSettingTabs();
  const query = useQuery<DatabaseCleanupData>({
    queryKey: settingQueryKeys.databaseCleanup(),
    queryFn: () => readDatabaseCleanupData(),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;
  const pageContainerLoading = loading && !data;
  const location = useLocation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("manual");
  const [moreSettings, setMoreSettings] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<DatabaseCleanConfig>();

  useEffect(() => {
    if (data?.databaseConfig?.valueJSON) {
      try {
        form.setFieldsValue(JSON.parse(data.databaseConfig.valueJSON));
      } catch {
        // ignore parse error
      }
    }
  }, [data, form]);

  const handleTruncate = async (tableName: string) => {
    try {
      await request(`/api/db/tables/${tableName}/truncate`, { method: "POST" });
      message.success(intl.formatMessage({ id: "advanced.clearSuccess" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "advanced.clearFailed" }), error));
    }
  };

  const handleDelete = async (tableName: string) => {
    try {
      await request(`/api/db/tables/${tableName}`, { method: "DELETE" });
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage("删除失败", error));
    }
  };

  const onFinish = async (values: DatabaseCleanConfig) => {
    setSubmitting(true);
    try {
      await request("/api/sys/settings/databaseConfig", {
        method: "PUT",
        data: {
          code: "databaseConfig",
          valueJSON: JSON.stringify(values),
        },
      });
      message.success(intl.formatMessage({ id: "common.saveSucceeded" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage("保存失败", error));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<DBTable> = [
    {
      title: intl.formatMessage({ id: "advanced.tableName" }),
      dataIndex: "name",
    },
    {
      title: intl.formatMessage({ id: "advanced.space" }),
      key: "size",
      render: (_, r) => formatBytes(r.dataLength + r.indexLength),
    },
    {
      title: intl.formatMessage({ id: "advanced.rows" }),
      key: "rows",
      render: (_, r) => r.rows.toLocaleString(),
    },
    {
      title: intl.formatMessage({ id: "advanced.purpose" }),
      dataIndex: "comment",
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      key: "action",
      render: (_, record) => (
        <Space>
          {record.canClean && (
            <Popconfirm
              title={intl.formatMessage({ id: "advanced.clearConfirm" }, { name: record.name })}
              onConfirm={() => handleTruncate(record.name)}
            >
              <Button size="small" danger>
                {intl.formatMessage({ id: "advanced.clear" })}
              </Button>
            </Popconfirm>
          )}
          {record.canDelete && (
            <Popconfirm
              title={intl.formatMessage({ id: "advanced.deleteTableConfirm" }, { name: record.name })}
              onConfirm={() => handleDelete(record.name)}
            >
              <Button size="small" danger type="primary">
                {intl.formatMessage({ id: "common.delete" })}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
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
      >
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: "manual",
              label: intl.formatMessage({ id: "advanced.cleanupManual" }),
              children: <Table<DBTable> columns={columns} dataSource={data?.dbTables ?? []} rowKey="name" pagination={false} loading={loading} />,
            },
            {
              key: "auto",
              label: intl.formatMessage({ id: "advanced.cleanupAuto" }),
              children: (
                <Form form={form} layout="vertical" onFinish={onFinish}>
                  <Card title={intl.formatMessage({ id: "advanced.siteAccessLog" })} style={{ marginBottom: 16 }}>
                    <Form.Item
                      name={["serverAccessLog", "clean", "days"]}
                      label={intl.formatMessage({ id: "advanced.dataDays" })}
                      help={intl.formatMessage({ id: "advanced.daysHelp" })}
                    >
                      <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                        <InputNumber min={0} style={{ width: 120 }} />
                      </CompactField>
                    </Form.Item>
                  </Card>

                  <div style={{ marginBottom: 16 }}>
                    <Button type="link" onClick={() => setMoreSettings(!moreSettings)}>
                      {intl.formatMessage({ id: moreSettings ? "advanced.collapseSettings" : "advanced.moreSettings" })}
                    </Button>
                  </div>

                  <div style={{ display: moreSettings ? "block" : "none" }}>
                    <Card title={intl.formatMessage({ id: "advanced.siteBandwidth" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["serverBandwidthStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.siteTraffic" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["serverDailyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.siteHourlyDomain" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["serverDomainHourlyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.systemDailyTraffic" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["trafficDailyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.systemHourlyTraffic" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["trafficHourlyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.clusterDailyTraffic" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["nodeClusterTrafficDailyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.nodeDailyTraffic" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["nodeTrafficDailyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.nodeHourlyTraffic" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["nodeTrafficHourlyStat", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                    <Card title={intl.formatMessage({ id: "advanced.cacheTask" })} style={{ marginBottom: 16 }}>
                      <Form.Item name={["httpCacheTask", "clean", "days"]} label={intl.formatMessage({ id: "advanced.dataDays" })}>
                        <CompactField addonAfter={intl.formatMessage({ id: "advanced.days" })}>
                          <InputNumber min={0} style={{ width: 120 }} />
                        </CompactField>
                      </Form.Item>
                    </Card>
                  </div>
                </Form>
              ),
            },
          ]}
        />
      </PageContainer>
      {activeTab === "auto" && (
        <FooterToolbar>
          <Button type="primary" onClick={() => form.submit()} loading={submitting}>
            {intl.formatMessage({ id: "common.save" })}
          </Button>
        </FooterToolbar>
      )}
    </>
  );
}
