import { FooterToolbar, PageContainer, ProColumns, ProTable } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Link, request, useIntl, useNavigate, useParams, useSearchParams } from "@umijs/max";
import { App, Button, Card, Form, Input, InputNumber, List, Modal, Popconfirm, Select, Space, Switch, TableProps, Tag, theme } from "antd";
import { BarChartOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MetricChart } from "@/pb/models/model_metric_chart_pb";
import type { MetricItem } from "@/pb/models/model_metric_item_pb";
import type { FindEnabledMetricItemResponse, ListEnabledMetricItemsResponse } from "@/pb/service_metric_item_pb";
import type { ListEnabledMetricChartsResponse } from "@/pb/service_metric_chart_pb";
import { MetricHttpKeysInput } from "@/components/SharedInput";
import { HttpKeyName, formatErrorMessage } from "@/utils";
import { serverQueryKeys } from "@/queries/keys";
import TableActionIcon from "@/components/TableActionIcon";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";
import { getMetricDetail, listMetrics } from "@/services/servers";
import { decodeMetricChartParams, encodeMetricChartParams } from "./metricsHelpers";

const metricValueOptions = [
  { id: "requestCount", value: "${countRequest}" },
  { id: "connectionCount", value: "${countConnection}" },
  { id: "trafficOut", value: "${countTrafficOut}" },
  { id: "trafficIn", value: "${countTrafficIn}" },
];

const metricPeriodUnits = ["minute", "hour", "day", "week", "month"];

const metricChartTypes = ["bar", "pie", "timeBar", "timeLine", "table"];

function useMetricText() {
  const intl = useIntl();
  const text = (id: string, values?: Record<string, string | number>) => intl.formatMessage({ id: `metric.${id}` }, values);
  return {
    text,
    intl,
    valueOptions: metricValueOptions.map(({ id, value }) => ({ label: text(id), value })),
    periodOptions: metricPeriodUnits.map((value) => ({ label: text(value), value })),
    chartOptions: metricChartTypes.map((value) => ({ label: text(value), value, description: text(`${value}Help`) })),
  };
}

type MetricPeriodValue = { period: number; periodUnit: string };

type MetricFormValues = {
  name: string;
  keys: string[];
  value: string;
  periodConfig: MetricPeriodValue;
  expiresPeriod: number;
  isOn: boolean;
  isPublic: boolean;
};

type ChartFormValues = {
  name: string;
  type: string;
  isOn: boolean;
  maxItems: number;
  ignoreEmptyKeys: boolean;
  ignoredKeys: string[];
};

const MetricPeriodInput = ({ value, onChange }: { value?: MetricPeriodValue; onChange?: (value: MetricPeriodValue) => void }) => {
  const { periodOptions } = useMetricText();
  const currentValue = value || { period: 1, periodUnit: "day" };
  return (
    <Space.Compact>
      <InputNumber min={1} max={9999} value={currentValue.period} onChange={(period) => onChange?.({ ...currentValue, period: period || 1 })} />
      <Select
        style={{ width: 100 }}
        value={currentValue.periodUnit}
        options={periodOptions}
        onChange={(periodUnit) => onChange?.({ ...currentValue, periodUnit })}
      />
    </Space.Compact>
  );
};

const metricInitialValues: MetricFormValues = {
  name: "",
  keys: [],
  value: "${countRequest}",
  periodConfig: { period: 1, periodUnit: "day" },
  expiresPeriod: 0,
  isOn: true,
  isPublic: true,
};

const buildMetricPayload = (values: MetricFormValues, metricItemId?: bigint) => ({
  ...(metricItemId ? { metricItemId: String(metricItemId) } : { category: "http" }),
  name: values.name,
  keys: values.keys || [],
  period: values.periodConfig.period,
  periodUnit: values.periodConfig.periodUnit,
  expiresPeriod: values.expiresPeriod || 0,
  value: values.value,
  ...(metricItemId ? { isOn: values.isOn, isPublic: values.isPublic } : { isPublic: values.isPublic }),
});

const getMetricPeriod = (metric: MetricItem): MetricPeriodValue => ({ period: metric.period || 1, periodUnit: metric.periodUnit || "day" });

export default function Metrics() {
  const { text, intl, valueOptions } = useMetricText();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const [createPopup, setCreatePopup] = useState(false);
  const { message: messageApi } = App.useApp();
  const query = useQuery<ListEnabledMetricItemsResponse>({
    queryKey: serverQueryKeys.metrics(effectiveSearchParams),
    queryFn: () => listMetrics(effectiveSearchParams),
  });

  const onTableChange: TableProps<MetricItem>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const nextParams = { ...Object.fromEntries(searchParams.entries()) };
    if (pagination.current) nextParams.page = String(pagination.current);
    if (pagination.pageSize) nextParams.size = String(pagination.pageSize);
    if (s.order && s.columnKey) {
      nextParams.sortField = s.columnKey as string;
      nextParams.sortOrder = s.order;
    } else {
      delete nextParams.sortField;
      delete nextParams.sortOrder;
    }
    setSearchParams(nextParams);
  };

  const onDelete = async (id: bigint) => {
    try {
      await request(`/api/metrics/${id}`, { method: "DELETE" });
      messageApi.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      void query.refetch();
    } catch (error) {
      messageApi.error(formatErrorMessage(text("deleteFailed"), error));
    }
  };

  const columns: ProColumns<MetricItem>[] = [
    { title: "ID", dataIndex: "id", valueType: "digit", width: 100 },
    {
      title: text("name"),
      dataIndex: "name",
      render: (_, entity) => (
        <div>
          <Link to={`/servers/metrics/${entity.id}`}>{entity.name}</Link>
          <div style={{ marginTop: 4 }}>
            {entity.isPublic && <Tag color="blue">{text("public")}</Tag>}
            {entity.code && <Tag color="orange">{text("builtIn")}</Tag>}
          </div>
        </div>
      ),
    },
    {
      title: text("keys"),
      dataIndex: "keys",
      render: (_, entity) => (entity.keys?.length ? entity.keys.map((key) => <Tag key={key}>{HttpKeyName(key)}</Tag>) : "-"),
    },
    {
      title: text("value"),
      dataIndex: "value",
      render: (_, entity) => valueOptions.find((option) => option.value === entity.value)?.label || entity.value,
    },
    {
      title: text("period"),
      render: (_, entity) =>
        `${entity.period || 1} ${metricPeriodUnits.includes(entity.periodUnit) ? text(entity.periodUnit) : entity.periodUnit || text("day")}`,
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      render: (_, entity) => <Tag color={entity.isOn ? "green" : "default"}>{text(entity.isOn ? "enabled" : "disabled")}</Tag>,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      render: (_, entity) => (
        <Space size="small">
          <Link to={`/servers/metrics/${entity.id}`}>
            <TableActionIcon tooltip={text("edit")} icon={<EditOutlined />} />
          </Link>
          <Popconfirm title={text("deleteConfirm")} onConfirm={() => onDelete(entity.id)}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      title={text("pageTitle")}
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreatePopup(true)}>
          {text("create")}
        </Button>
      }
    >
      <ProTable<MetricItem>
        columns={columns}
        dataSource={query.data?.metricItems || []}
        loading={query.isPending || query.isFetching}
        rowKey="id"
        onChange={onTableChange}
        search={false}
        options={{ reload: () => void query.refetch() }}
        pagination={{
          current: Number(effectiveSearchParams.get("page") || 1),
          pageSize: Number(effectiveSearchParams.get("size") || defaultPageSize),
        }}
      />
      {createPopup && <MetricFormModal open onClose={() => setCreatePopup(false)} onSuccess={() => void query.refetch()} />}
    </PageContainer>
  );
}

const MetricFormModal = ({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) => {
  const { text, valueOptions } = useMetricText();
  const [form] = Form.useForm<MetricFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const { message: messageApi } = App.useApp();
  const onFinish = async (values: MetricFormValues) => {
    setSubmitting(true);
    try {
      await request("/api/metrics", { method: "POST", data: buildMetricPayload(values) });
      messageApi.success(text("created"));
      onSuccess();
      onClose();
    } catch (error) {
      messageApi.error(formatErrorMessage(text("createFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Modal
      title={text("createTitle")}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      width={720}
      destroyOnHidden
    >
      <Form form={form} layout="horizontal" labelCol={{ span: 5 }} wrapperCol={{ span: 18 }} initialValues={metricInitialValues} onFinish={onFinish}>
        <Form.Item label={text("name")} name="name" rules={[{ required: true, message: text("nameRequired") }]}>
          <Input maxLength={100} placeholder={text("nameRequired")} />
        </Form.Item>
        <Form.Item label={text("keys")} name="keys" rules={[{ required: true, message: text("keysRequired") }]}>
          <MetricHttpKeysInput />
        </Form.Item>
        <Form.Item label={text("period")} name="periodConfig" help={text("periodHelp")} rules={[{ required: true, message: text("periodRequired") }]}>
          <MetricPeriodInput />
        </Form.Item>
        <Form.Item label={text("value")} name="value" rules={[{ required: true, message: text("valueRequired") }]}>
          <Select options={valueOptions} />
        </Form.Item>
        <Form.Item label={text("retention")} name="expiresPeriod" help={text("retentionHelp")}>
          <InputNumber min={0} max={9999} />
        </Form.Item>
        <Form.Item label={text("public")} name="isPublic" valuePropName="checked" help={text("publicHelp")}>
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export const EditMetricPage = () => {
  const { text, intl, valueOptions, chartOptions } = useMetricText();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const query = useQuery<FindEnabledMetricItemResponse>({
    queryKey: serverQueryKeys.metricDetail(id),
    queryFn: () => getMetricDetail(id),
    enabled: Boolean(id),
  });
  const metric = query.data?.metricItem;
  const [form] = Form.useForm<MetricFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [charts, setCharts] = useState<MetricChart[]>([]);
  const [loadingCharts, setLoadingCharts] = useState(false);
  const [chartModal, setChartModal] = useState<MetricChart | "create" | null>(null);
  const { token } = theme.useToken();
  const { message: messageApi } = App.useApp();

  const loadCharts = useCallback(async () => {
    if (!metric?.id) return;
    setLoadingCharts(true);
    try {
      const response = await request<ListEnabledMetricChartsResponse>(`/api/metrics/${metric.id}/charts`, { params: { size: 50 } });
      setCharts(response.metricCharts || []);
    } catch (error) {
      messageApi.error(formatErrorMessage(intlRef.current.formatMessage({ id: "metric.loadChartsFailed" }), error));
    } finally {
      setLoadingCharts(false);
    }
  }, [metric?.id, messageApi]);

  useEffect(() => {
    if (!metric) return;
    form.setFieldsValue({
      name: metric.name,
      keys: metric.keys || [],
      periodConfig: getMetricPeriod(metric),
      value: metric.value,
      expiresPeriod: metric.expiresPeriod,
      isOn: metric.isOn,
      isPublic: metric.isPublic,
    });
    void loadCharts();
  }, [metric, form, loadCharts]);

  const onFinish = async (values: MetricFormValues) => {
    if (!metric) return;
    setSubmitting(true);
    try {
      await request(`/api/metrics/${metric.id}`, { method: "PUT", data: buildMetricPayload(values, metric.id) });
      messageApi.success(text("saved"));
      navigate("/servers/metrics");
    } catch (error) {
      messageApi.error(formatErrorMessage(text("updateFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  const onDeleteChart = async (chartId: bigint) => {
    try {
      await request(`/api/metrics/charts/${chartId}`, { method: "DELETE" });
      messageApi.success(text("chartDeleted"));
      await loadCharts();
    } catch (error) {
      messageApi.error(formatErrorMessage(text("chartDeleteFailed"), error));
    }
  };

  if (!metric) return <Card loading={query.isPending} />;

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: getCurrentBreadcrumbPathname(),
        entityName: metric.name,
        fallbackEntityLabel: text("metricFallback"),
      })}
      title={text("modify", { name: metric.name })}
      onBack={() => navigate(-1)}
      loading={query.isPending && !query.data}
    >
      <Card style={{ marginBottom: 80 }}>
        <div style={{ marginBottom: 16 }}>
          <Tag color="warning">{text("resetWarning")}</Tag>
        </div>
        <Form
          form={form}
          layout="horizontal"
          labelCol={{ span: 4 }}
          wrapperCol={{ span: 14 }}
          onFinish={onFinish}
          initialValues={{ ...metric, periodConfig: getMetricPeriod(metric), keys: metric.keys || [] }}
        >
          <Form.Item label={text("name")} name="name" rules={[{ required: true, message: text("nameRequired") }]}>
            <Input maxLength={100} placeholder={text("nameRequired")} />
          </Form.Item>
          {metric.code && (
            <Form.Item label={text("code")}>
              <span style={{ color: token.colorTextSecondary }}>{metric.code}</span>
            </Form.Item>
          )}
          <Form.Item label={text("keys")} name="keys" rules={[{ required: true, message: text("keysRequired") }]}>
            <MetricHttpKeysInput />
          </Form.Item>
          <Form.Item
            label={text("period")}
            name="periodConfig"
            help={text("periodHelp")}
            rules={[{ required: true, message: text("periodRequired") }]}
          >
            <MetricPeriodInput />
          </Form.Item>
          <Form.Item label={text("value")} name="value" rules={[{ required: true, message: text("valueRequired") }]}>
            <Select options={valueOptions} />
          </Form.Item>
          <Form.Item label={text("retention")} name="expiresPeriod" help={text("retentionHelp")}>
            <InputNumber min={0} max={9999} />
          </Form.Item>
          <Form.Item label={intl.formatMessage({ id: "common.enable" })} name="isOn" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item label={text("public")} name="isPublic" valuePropName="checked" help={text("publicHelp")}>
            <Switch />
          </Form.Item>
          <FooterToolbar>
            <Button onClick={() => form.resetFields()}>{text("reset")}</Button>
            <Button type="primary" onClick={() => form.submit()} loading={submitting}>
              {text("save")}
            </Button>
          </FooterToolbar>
        </Form>
      </Card>
      <Card
        title={text("chart")}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setChartModal("create")}>
            {text("createChart")}
          </Button>
        }
      >
        <List
          loading={loadingCharts}
          locale={{ emptyText: text("emptyCharts") }}
          dataSource={charts}
          renderItem={(chart) => (
            <List.Item
              actions={[
                <Button key="edit" type="link" icon={<EditOutlined />} onClick={() => setChartModal(chart)}>
                  {text("edit")}
                </Button>,
                <Popconfirm key="delete" title={text("deleteChartConfirm")} onConfirm={() => onDeleteChart(chart.id)}>
                  <Button type="link" danger icon={<DeleteOutlined />}>
                    {intl.formatMessage({ id: "common.delete" })}
                  </Button>
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                avatar={<BarChartOutlined style={{ color: token.colorPrimary, fontSize: 20 }} />}
                title={
                  <Space>
                    {chart.name}
                    {!chart.isOn && <Tag>{text("disabled")}</Tag>}
                  </Space>
                }
                description={
                  <Space>
                    <Tag>{chartOptions.find((option) => option.value === chart.type)?.label ?? chart.type}</Tag>
                    <span>{text("maxItemsSummary", { count: chart.maxItems > 0 ? chart.maxItems : text("unlimited") })}</span>
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      </Card>
      {chartModal && (
        <MetricChartModal
          metricItemId={metric.id}
          chart={chartModal === "create" ? undefined : chartModal}
          onClose={() => setChartModal(null)}
          onSuccess={loadCharts}
        />
      )}
    </PageContainer>
  );
};

const MetricChartModal = ({
  metricItemId,
  chart,
  onClose,
  onSuccess,
}: {
  metricItemId: bigint;
  chart?: MetricChart;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}) => {
  const { text, chartOptions } = useMetricText();
  const [form] = Form.useForm<ChartFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const { message: messageApi } = App.useApp();
  const selectedType = Form.useWatch("type", form) || "bar";
  const typeDefinition = chartOptions.find((option) => option.value === selectedType);

  useEffect(() => {
    const params = decodeMetricChartParams(chart?.paramsJSON);
    form.setFieldsValue({
      name: chart?.name || "",
      type: chart?.type || "bar",
      isOn: chart?.isOn ?? true,
      maxItems: chart?.maxItems || 0,
      ignoreEmptyKeys: chart?.ignoreEmptyKeys ?? true,
      ignoredKeys:
        chart?.ignoredKeys ||
        (Array.isArray(params.ignoredKeys) ? params.ignoredKeys.filter((value): value is string => typeof value === "string") : []),
    });
  }, [chart, form]);

  const onFinish = async (values: ChartFormValues) => {
    setSubmitting(true);
    const data = {
      metricItemId: String(metricItemId),
      metricChartId: chart ? String(chart.id) : undefined,
      name: values.name,
      type: values.type,
      widthDiv: chart?.widthDiv || 0,
      paramsJSON: encodeMetricChartParams({}),
      isOn: values.isOn,
      maxItems: values.maxItems || 0,
      ignoreEmptyKeys: values.ignoreEmptyKeys,
      ignoredKeys: values.ignoredKeys || [],
    };
    try {
      await request(chart ? `/api/metrics/charts/${chart.id}` : "/api/metrics/charts", { method: chart ? "PUT" : "POST", data });
      messageApi.success(text(chart ? "chartSave" : "chartCreated"));
      await onSuccess();
      onClose();
    } catch (error) {
      messageApi.error(formatErrorMessage(text(chart ? "chartUpdateFailed" : "chartCreateFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text(chart ? "editChart" : "createChart")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      width={720}
      destroyOnHidden
    >
      <Form form={form} layout="horizontal" labelCol={{ span: 5 }} wrapperCol={{ span: 18 }} onFinish={onFinish}>
        <Form.Item
          label={text("chartName")}
          name="name"
          rules={[{ required: true, message: text("chartNameRequired") }]}
          help={text("chartNameHelp")}
        >
          <Input maxLength={100} placeholder={text("chartNameRequired")} />
        </Form.Item>
        <Form.Item
          label={text("chartType")}
          name="type"
          rules={[{ required: true, message: text("chartTypeRequired") }]}
          extra={typeDefinition?.description}
        >
          <Select options={chartOptions} />
        </Form.Item>
        {chart && (
          <Form.Item label={text("enableChart")} name="isOn" valuePropName="checked">
            <Switch />
          </Form.Item>
        )}
        <Form.Item label={text("maxItems")} name="maxItems" help={text("maxItemsHelp")}>
          <InputNumber min={0} max={99} />
        </Form.Item>
        <Form.Item label={text("ignoreEmpty")} name="ignoreEmptyKeys" valuePropName="checked" help={text("ignoreEmptyHelp")}>
          <Switch />
        </Form.Item>
        <Form.Item label={text("ignoreOther")} name="ignoredKeys" help={text("ignoreOtherHelp")}>
          <Select mode="tags" tokenSeparators={[",", " "]} placeholder={text("ignorePlaceholder")} />
        </Form.Item>
      </Form>
    </Modal>
  );
};
