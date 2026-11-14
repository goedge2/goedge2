import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl, useNavigate } from "@umijs/max";
import {
  Button,
  Card,
  Descriptions,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { arrayMove, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";

import type { TimeDuration } from "@/pb/models/model_config_shared_pb";
import type { NodeAction } from "@/pb/models/model_node_action_pb";
import type { FindAllNodeScheduleInfoWithNodeClusterIdResponse_ScheduleInfo } from "@/pb/service_node_pb";
import { DragHandle, DragRow } from "@/components/DnDHelper";
import { clusterQueryKeys } from "@/queries/keys";
import {
  copyNodeScheduleActionsToCluster,
  copyNodeScheduleActionsToGroup,
  createNodeScheduleAction,
  deleteNodeScheduleAction,
  getNodeSchedule,
  getNodeScheduleAction,
  joinBackupIPs,
  listClusterScheduleNodes,
  listNodeScheduleActions,
  reorderNodeScheduleActions,
  resetNodeScheduleActionStatus,
  updateNodeSchedule,
  updateNodeScheduleAction,
  type NodeScheduleFormValues,
} from "@/services/clusterSchedule";
import { formatErrorMessage } from "@/utils";

import { decodeScheduleDate, decodeScheduleJSON, encodeScheduleJSON } from "../settingsHelpers";

type ScheduleSettingsPanelProps =
  | {
      scope: "cluster";
      clusterId: string;
    }
  | {
      scope: "node";
      clusterId: string;
      nodeId: string;
    };

type ActionDefinition = {
  code: string;
  name: string;
  description: string;
};

type ActionParamDefinition = {
  code: string;
  name: string;
  description: string;
  valueName?: string;
  valueType?: string;
  hasDuration?: boolean;
  operators?: string[];
};

type ActionOperatorDefinition = {
  code: string;
  name: string;
};

type ActionStatus = {
  actionId?: number;
  conds?: { conds?: Array<{ param?: string; operator?: string; value?: unknown }>; connector?: string };
  action?: { code?: string; params?: { url?: string } };
  expiresAt?: number;
};

type ActionRecord = NodeAction & {
  key: string;
  condsConfig?: { conds?: Array<{ param?: string; operator?: string; value?: unknown }>; connector?: string };
  actionConfig?: { code?: string; params?: { url?: string } };
  durationConfig?: TimeDuration;
};

type ActionFormValues = {
  param: string;
  operator: string;
  value: string;
  valueUnit?: string;
  connector: string;
  actionCode: string;
  webhookURL?: string;
  durationCount: number;
  durationUnit: string;
  isOn: boolean;
};

type ScheduleBaseInfo = {
  offlineDay: string;
  isBackupForCluster: boolean;
  isBackupForGroup: boolean;
  backupIPs: string[];
  nodeClusterName?: string;
  nodeGroupName?: string;
  actionStatusJSON?: Uint8Array;
};

function isActionRecord(record: ActionRecord | ActionStatus): record is ActionRecord {
  return "condsConfig" in record;
}

const actionDefinitions: ActionDefinition[] = [
  { code: "up", name: "上线当前节点", description: "将当前节点状态设置为在线。" },
  { code: "down", name: "下线当前节点", description: "将当前节点状态设置为离线。" },
  { code: "switchToBackupNodesInCluster", name: "切换到集群备用节点", description: "下线当前节点并启用节点所在集群备用节点。" },
  { code: "switchToBackupNodesInGroup", name: "切换到分组备用节点", description: "下线当前节点并启用节点所在分组备用节点。" },
  { code: "switchToBackupIP", name: "切换到备用IP", description: "将当前节点的IP切换到当前节点配置的备用IP。" },
  { code: "enableBackupNodesInCluster", name: "启用集群备用节点", description: "保持当前节点并启用节点所在集群备用节点。" },
  { code: "enableBackupNodesInGroup", name: "启用分组备用节点", description: "保持当前节点并启用节点所在分组备用节点。" },
  { code: "enableBackupIP", name: "启用备用IP", description: "保持当前节点的IP并启用当前节点配置的备用IP。" },
  { code: "webHook", name: "WebHook", description: "通过WebHook发送通知到URL。" },
];

const actionOperatorDefinitions: ActionOperatorDefinition[] = [
  { code: "gt", name: "大于(＞)" },
  { code: "gte", name: "大于等于(≥)" },
  { code: "lt", name: "小于(＜)" },
  { code: "lte", name: "小于等于(≤)" },
  { code: "eq", name: "等于(=)" },
];

const actionParamDefinitions: ActionParamDefinition[] = [
  {
    code: "bandwidthOut",
    name: "节点出口带宽",
    description: "当前节点当前时间点的出口发送平均带宽（从节点发送到客户端）。",
    valueName: "对比带宽",
    valueType: "bandwidth",
    hasDuration: true,
  },
  {
    code: "bandwidthIn",
    name: "节点入口带宽",
    description: "当前节点当前时间点的入口接收平均带宽（从客户端发送到节点）。",
    valueName: "对比带宽",
    valueType: "bandwidth",
    hasDuration: true,
  },
  {
    code: "monthlyTrafficOut",
    name: "节点当月流量",
    description: "当前节点在当月的出口发送流量。",
    valueName: "对比流量",
    valueType: "traffic",
    hasDuration: false,
  },
  {
    code: "dailyTrafficOut",
    name: "节点当日流量",
    description: "当前节点在当天的出口发送流量。",
    valueName: "对比流量",
    valueType: "traffic",
    hasDuration: false,
  },
  {
    code: "cpuUsage",
    name: "节点CPU利用率",
    description: "节点当前CPU利用率，取值范围为0-100。",
    valueName: "CPU利用率",
    valueType: "cpu",
    hasDuration: true,
  },
  {
    code: "memoryUsage",
    name: "节点内存利用率",
    description: "节点当前内存利用率，取值范围为0-100。",
    valueName: "内存利用率",
    valueType: "memory",
    hasDuration: true,
  },
  {
    code: "load",
    name: "节点负载",
    description: "节点当前负载，取值范围为0-∞，通常超过10表示系统负载较重。",
    valueName: "系统负载",
    valueType: "load",
    hasDuration: true,
  },
  {
    code: "heathCheckFailure",
    name: "节点健康检查失败",
    description: "当前节点任一IP健康检查失败，此功能需要当前集群开启健康检查。",
    hasDuration: true,
  },
  {
    code: "udpDPSOut",
    name: "节点UDP数据报发送速率",
    description: "当前节点当前时间点的UDP数据报发送速率。",
    valueName: "对比速率",
    valueType: "rate",
    hasDuration: true,
  },
  {
    code: "udpDPSIn",
    name: "节点UDP数据报接收速率",
    description: "当前节点当前时间点的UDP数据报接收速率。",
    valueName: "对比速率",
    valueType: "rate",
    hasDuration: true,
  },
];

const cardStyles = {
  header: { borderBottom: 0 },
};

function stringifyId(value?: bigint | number | string | null) {
  return value == null ? "" : String(value);
}

function parseActionRecord(action: NodeAction): ActionRecord {
  return {
    ...action,
    key: stringifyId(action.id),
    condsConfig: decodeScheduleJSON<{ conds?: Array<{ param?: string; operator?: string; value?: unknown }>; connector?: string }>(action.condsJSON),
    actionConfig: decodeScheduleJSON<{ code?: string; params?: { url?: string } }>(action.actionJSON),
    durationConfig: decodeScheduleJSON<TimeDuration>(action.durationJSON),
  };
}

function parseActionStatus(schedule?: ScheduleBaseInfo): ActionStatus | undefined {
  return decodeScheduleJSON<ActionStatus>(schedule?.actionStatusJSON);
}

function formatActionName(actionCode: string | undefined, intl: ReturnType<typeof useIntl>) {
  const action = actionDefinitions.find((item) => item.code === actionCode);
  return action
    ? intl.formatMessage({ id: `schedule.action.${action.code}`, defaultMessage: action.name })
    : actionCode || intl.formatMessage({ id: "schedule.notTriggered" });
}

function formatParamName(paramCode: string | undefined, intl: ReturnType<typeof useIntl>) {
  const param = actionParamDefinitions.find((item) => item.code === paramCode);
  return param ? intl.formatMessage({ id: `schedule.param.${param.code}`, defaultMessage: param.name }) : paramCode || "-";
}

function formatOperatorName(operatorCode: string | undefined, intl: ReturnType<typeof useIntl>) {
  const operator = actionOperatorDefinitions.find((item) => item.code === operatorCode);
  return operator ? intl.formatMessage({ id: `schedule.operator.${operator.code}`, defaultMessage: operator.name }) : operatorCode || "-";
}

function formatActionCondition(record: ActionRecord | ActionStatus | undefined, intl: ReturnType<typeof useIntl>) {
  let conds: Array<{ param?: string; operator?: string; value?: unknown }> | undefined;
  if (record) {
    if (isActionRecord(record)) {
      conds = record.condsConfig?.conds;
    } else {
      conds = record.conds?.conds;
    }
  }
  if (!conds || conds.length === 0) {
    return intl.formatMessage({ id: "schedule.noCondition" });
  }

  return conds
    .map((cond: { param?: string; operator?: string; value?: unknown }) => {
      return `${formatParamName(cond.param, intl)} ${formatOperatorName(cond.operator, intl)} ${formatCondValue(cond.param, cond.value)}`;
    })
    .join(` ${intl.formatMessage({ id: "schedule.and" })} `);
}

function formatCondValue(paramCode: string | undefined, value: unknown) {
  const param = actionParamDefinitions.find((item) => item.code === paramCode);
  if (value && typeof value === "object" && "count" in (value as Record<string, unknown>)) {
    const count = String((value as { count?: string }).count ?? "");
    const unit = String((value as { unit?: string }).unit ?? "");
    return `${count}${unit}`;
  }
  if (param?.valueType === "cpu" || param?.valueType === "memory") {
    return `${String(value ?? "")}%`;
  }
  return String(value ?? "");
}

function formatDurationLabel(duration: TimeDuration | undefined, intl: ReturnType<typeof useIntl>) {
  if (!duration?.count) {
    return "-";
  }
  const unitMap: Record<string, string> = {
    minute: intl.formatMessage({ id: "schedule.minute" }),
    hour: intl.formatMessage({ id: "schedule.hour" }),
    day: intl.formatMessage({ id: "schedule.day" }),
  };
  return `${duration.count}${unitMap[duration.unit] ?? duration.unit}`;
}

function formatActionStatusTag(status: ActionStatus | undefined, intl: ReturnType<typeof useIntl>) {
  if (status?.actionId && status.actionId > 0) {
    return <Tag color="error">{intl.formatMessage({ id: "schedule.triggered" })}</Tag>;
  }
  return <Tag>{intl.formatMessage({ id: "schedule.notTriggered" })}</Tag>;
}

function formatActionExpiresAt(status: ActionStatus | undefined, locale: string) {
  if (!status?.expiresAt) {
    return "";
  }

  return new Date(status.expiresAt * 1000).toLocaleString(locale, { hour12: false });
}

function buildActionDraftPayload(values: ActionFormValues): Record<string, unknown> {
  const paramDef = actionParamDefinitions.find((item) => item.code === values.param);
  const condValue =
    paramDef?.valueType === "bandwidth" || paramDef?.valueType === "traffic"
      ? {
          count: values.value,
          unit: values.valueUnit || "mb",
        }
      : values.value;

  const conds = {
    connector: values.connector,
    conds: [
      {
        param: values.param,
        operator: values.operator,
        value: condValue,
      },
    ],
  };

  const action = {
    code: values.actionCode,
    params: values.actionCode === "webHook" ? { url: values.webhookURL || "" } : null,
  };

  const duration = {
    count: String(values.durationCount),
    unit: values.durationUnit,
  };

  return {
    condsJSON: encodeScheduleJSON(conds),
    actionJSON: encodeScheduleJSON(action),
    durationJSON: encodeScheduleJSON(duration),
    isOn: values.isOn,
  };
}

function buildActionInitialValues(action?: ActionRecord): ActionFormValues {
  const cond = action?.condsConfig?.conds?.[0];
  const value = cond?.value;
  const structuredValue =
    value && typeof value === "object" && "count" in (value as Record<string, unknown>) ? (value as { count?: string; unit?: string }) : undefined;

  return {
    param: cond?.param || actionParamDefinitions[0].code,
    operator: cond?.operator || "gt",
    value: structuredValue?.count || String(value ?? ""),
    valueUnit: structuredValue?.unit || "mb",
    connector: action?.condsConfig?.connector || "and",
    actionCode: action?.actionConfig?.code || actionDefinitions[0].code,
    webhookURL: action?.actionConfig?.params?.url || "",
    durationCount: Number(action?.durationConfig?.count || "5"),
    durationUnit: action?.durationConfig?.unit || "minute",
    isOn: action?.isOn ?? true,
  };
}

function ScheduleBaseSettings({
  initialValues,
  onSubmit,
  submitting,
  loading,
  nodeClusterName,
  nodeGroupName,
}: {
  initialValues: NodeScheduleFormValues;
  onSubmit: (values: NodeScheduleFormValues) => Promise<boolean>;
  submitting: boolean;
  loading: boolean;
  nodeClusterName?: string;
  nodeGroupName?: string;
}) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<NodeScheduleFormValues>();
  const [editing, setEditing] = useState(false);

  return (
    <>
      <Card
        title={text("clusterSettings.basic")}
        variant="borderless"
        size="small"
        styles={cardStyles}
        loading={loading}
        extra={
          <Button
            onClick={() => {
              form.setFieldsValue(initialValues);
              setEditing(true);
            }}
            disabled={loading}
          >
            {text("common.edit")}
          </Button>
        }
      >
        <Descriptions
          column={1}
          items={[
            { key: "offlineDay", label: text("schedule.offlineDay"), children: initialValues.offlineDay || text("common.notConfigured") },
            {
              key: "isBackupForCluster",
              label: text("schedule.clusterBackup"),
              children: text(initialValues.isBackupForCluster ? "common.yes" : "common.no"),
            },
            {
              key: "isBackupForGroup",
              label: text("schedule.groupBackup"),
              children: text(initialValues.isBackupForGroup ? "common.yes" : "common.no"),
            },
            {
              key: "backupIPs",
              label: text("schedule.backupIPs"),
              children: initialValues.backupIPsText ? (
                <Typography.Text style={{ whiteSpace: "pre-line" }}>{initialValues.backupIPsText}</Typography.Text>
              ) : (
                text("common.notConfigured")
              ),
            },
          ]}
        />
      </Card>
      <Modal
        title={text("schedule.editBasic")}
        open={editing}
        onCancel={() => setEditing(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        destroyOnHidden
        width={680}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values) => {
            if (await onSubmit(values)) setEditing(false);
          }}
        >
          <Form.Item label={text("schedule.offlineDayLabel")} name="offlineDay" help={text("schedule.offlineDayHelp")}>
            <Input type="date" />
          </Form.Item>
          <Form.Item
            label={text("schedule.clusterBackupLabel")}
            name="isBackupForCluster"
            valuePropName="checked"
            help={intl.formatMessage({ id: "schedule.clusterBackupHelp" }, { context: nodeClusterName ? ` (${nodeClusterName})` : "" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={text("schedule.groupBackupLabel")}
            name="isBackupForGroup"
            valuePropName="checked"
            help={intl.formatMessage({ id: "schedule.groupBackupHelp" }, { context: nodeGroupName ? ` (${nodeGroupName})` : "" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item label={text("schedule.backupIPsLabel")} name="backupIPsText" help={text("schedule.backupIPsHelp")}>
            <Input.TextArea rows={4} placeholder={text("schedule.oneIpPerLine")} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

function NodeActionEditor({
  nodeId,
  open,
  actionId,
  onClose,
  onSuccess,
}: {
  nodeId: string;
  open: boolean;
  actionId?: string;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<ActionFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const detailQuery = useQuery({
    queryKey: [...clusterQueryKeys.nodeScheduleActions(nodeId), "detail", actionId],
    queryFn: async () => {
      const result = await getNodeScheduleAction(actionId!);
      return result.nodeAction ? parseActionRecord(result.nodeAction) : undefined;
    },
    enabled: open && !!actionId,
  });
  const selectedParam = Form.useWatch("param", form);
  const selectedActionCode = Form.useWatch("actionCode", form);
  const currentParam = actionParamDefinitions.find((item) => item.code === selectedParam) || actionParamDefinitions[0];

  useEffect(() => {
    if (!open) {
      return;
    }

    if (actionId) {
      if (detailQuery.data) {
        form.setFieldsValue(buildActionInitialValues(detailQuery.data));
      }
      return;
    }

    form.setFieldsValue(buildActionInitialValues());
  }, [actionId, detailQuery.data, form, open]);

  const handleSubmit = async (values: ActionFormValues) => {
    try {
      setSubmitting(true);
      const payload = buildActionDraftPayload(values);
      if (actionId) {
        await updateNodeScheduleAction(actionId, payload);
        message.success(text("schedule.actionSaved"));
      } else {
        await createNodeScheduleAction(nodeId, payload);
        message.success(text("schedule.actionCreated"));
      }
      await onSuccess();
      onClose();
    } catch (error) {
      message.error(formatErrorMessage(text(actionId ? "schedule.actionSaveFailed" : "schedule.actionCreateFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text(actionId ? "schedule.editAction" : "schedule.addAction")}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      width={720}
    >
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item label={text("schedule.conditionParam")} name="param" rules={[{ required: true, message: text("schedule.selectConditionParam") }]}>
          <Select
            options={actionParamDefinitions.map((item) => ({
              label: intl.formatMessage({ id: `schedule.param.${item.code}`, defaultMessage: item.name }),
              value: item.code,
            }))}
          />
        </Form.Item>
        <Form.Item label={text("threshold.operator")} name="operator" rules={[{ required: true, message: text("threshold.selectOperator") }]}>
          <Select
            options={actionOperatorDefinitions.map((item) => ({
              label: intl.formatMessage({ id: `schedule.operator.${item.code}`, defaultMessage: item.name }),
              value: item.code,
            }))}
          />
        </Form.Item>
        <Form.Item
          label={
            currentParam.valueName && currentParam.valueType
              ? intl.formatMessage({ id: `schedule.value.${currentParam.valueType}`, defaultMessage: currentParam.valueName })
              : text("threshold.value")
          }
          name="value"
          rules={currentParam.code === "heathCheckFailure" ? [] : [{ required: true, message: text("threshold.enterValue") }]}
        >
          <Input disabled={currentParam.code === "heathCheckFailure"} />
        </Form.Item>
        {currentParam.valueType === "bandwidth" || currentParam.valueType === "traffic" ? (
          <Form.Item label={text("schedule.unit")} name="valueUnit" rules={[{ required: true, message: text("schedule.selectUnit") }]}>
            <Select
              options={[
                { label: "KB", value: "kb" },
                { label: "MB", value: "mb" },
                { label: "GB", value: "gb" },
                { label: "TB", value: "tb" },
              ]}
            />
          </Form.Item>
        ) : null}
        <Form.Item label={text("schedule.connector")} name="connector">
          <Select
            options={[
              { label: text("schedule.andOption"), value: "and" },
              { label: text("schedule.orOption"), value: "or" },
            ]}
          />
        </Form.Item>
        <Divider />
        <Form.Item label={text("schedule.action")} name="actionCode" rules={[{ required: true, message: text("schedule.selectAction") }]}>
          <Select
            options={actionDefinitions.map((item) => ({
              label: intl.formatMessage({ id: `schedule.action.${item.code}`, defaultMessage: item.name }),
              value: item.code,
            }))}
          />
        </Form.Item>
        {selectedActionCode === "webHook" ? (
          <Form.Item label="WebHook URL" name="webhookURL" rules={[{ required: true, message: text("schedule.enterWebhook") }]}>
            <Input placeholder="https://..." />
          </Form.Item>
        ) : null}
        <Form.Item label={text("schedule.duration")} required style={{ marginBottom: 0 }}>
          <Space.Compact block>
            <Form.Item name="durationCount" noStyle rules={[{ required: true, message: text("schedule.enterDuration") }]}>
              <InputNumber min={1} style={{ width: "40%" }} />
            </Form.Item>
            <Form.Item name="durationUnit" noStyle rules={[{ required: true, message: text("schedule.selectUnit") }]}>
              <Select
                style={{ width: "60%" }}
                options={[
                  { label: text("schedule.minute"), value: "minute" },
                  { label: text("schedule.hour"), value: "hour" },
                  { label: text("schedule.day"), value: "day" },
                ]}
              />
            </Form.Item>
          </Space.Compact>
        </Form.Item>
        <Form.Item label={text("common.enable")} name="isOn" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function NodeActionManager({ nodeId }: { nodeId: string }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingActionId, setEditingActionId] = useState<string>();
  const queryClient = useQueryClient();
  const actionsQuery = useQuery({
    queryKey: clusterQueryKeys.nodeScheduleActions(nodeId),
    queryFn: async () => {
      const response = await listNodeScheduleActions(nodeId);
      return response.nodeActions.map(parseActionRecord);
    },
  });

  const reloadActions = async () => {
    await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeScheduleActions(nodeId) });
    await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeSchedule(nodeId) });
  };

  const handleDelete = async (nodeActionId: string) => {
    try {
      await deleteNodeScheduleAction(nodeActionId);
      message.success(text("schedule.actionDeleted"));
      await reloadActions();
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.deleteFailed"), error));
    }
  };

  const handleToggle = async (record: ActionRecord) => {
    try {
      const payload = buildActionDraftPayload({
        ...buildActionInitialValues(record),
        isOn: !record.isOn,
      });
      await updateNodeScheduleAction(stringifyId(record.id), payload);
      message.success(text(record.isOn ? "schedule.actionDisabled" : "schedule.actionEnabled"));
      await reloadActions();
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.toggleFailed"), error));
    }
  };

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !actionsQuery.data) {
      return;
    }

    const current = actionsQuery.data;
    const activeIndex = current.findIndex((item) => item.key === active.id);
    const overIndex = current.findIndex((item) => item.key === over.id);
    if (activeIndex < 0 || overIndex < 0) {
      return;
    }

    const sorted = arrayMove(current, activeIndex, overIndex);
    try {
      await reorderNodeScheduleActions(sorted.map((item) => stringifyId(item.id)));
      message.success(text("schedule.orderSaved"));
      await reloadActions();
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.orderFailed"), error));
    }
  };

  const handleResetStatus = async () => {
    try {
      await resetNodeScheduleActionStatus(nodeId);
      message.success(text("schedule.resetSuccess"));
      await reloadActions();
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.resetFailed"), error));
    }
  };

  const handleCopyToGroup = async () => {
    try {
      await copyNodeScheduleActionsToGroup(nodeId);
      message.success(text("schedule.copiedGroup"));
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.copyGroupFailed"), error));
    }
  };

  const handleCopyToCluster = async () => {
    try {
      await copyNodeScheduleActionsToCluster(nodeId);
      message.success(text("schedule.copiedCluster"));
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.copyClusterFailed"), error));
    }
  };

  const columns: ColumnsType<ActionRecord> = [
    {
      key: "sort",
      width: 56,
      align: "center",
      render: () => <DragHandle />,
    },
    {
      title: text("schedule.condition"),
      key: "conds",
      render: (_, record) => formatActionCondition(record, intl),
    },
    {
      title: text("schedule.actionName"),
      key: "action",
      width: 200,
      render: (_, record) => formatActionName(record.actionConfig?.code, intl),
    },
    {
      title: text("schedule.duration"),
      key: "duration",
      width: 120,
      render: (_, record) => formatDurationLabel(record.durationConfig, intl),
    },
    {
      title: text("common.status"),
      key: "status",
      width: 100,
      render: (_, record) => (record.isOn ? <Tag color="success">{text("common.enable")}</Tag> : <Tag>{text("serverSettings.stop")}</Tag>),
    },
    {
      title: text("common.actions"),
      key: "actionButtons",
      width: 240,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button
            type="link"
            onClick={() => {
              setEditingActionId(stringifyId(record.id));
              setModalOpen(true);
            }}
          >
            {text("common.edit")}
          </Button>
          <Button type="link" onClick={() => void handleToggle(record)}>
            {text(record.isOn ? "serverSettings.stop" : "common.enable")}
          </Button>
          <Popconfirm title={text("schedule.deleteConfirm")} onConfirm={() => void handleDelete(stringifyId(record.id))}>
            <Button type="link" danger>
              {text("common.delete")}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={text("schedule.action")}
      extra={
        <Space wrap>
          <Button onClick={() => void handleCopyToGroup()}>{text("schedule.copyGroup")}</Button>
          <Button onClick={() => void handleCopyToCluster()}>{text("schedule.copyCluster")}</Button>
          <Button onClick={() => void handleResetStatus()}>{text("schedule.resetTrigger")}</Button>
          <Button
            type="primary"
            onClick={() => {
              setEditingActionId(undefined);
              setModalOpen(true);
            }}
          >
            {text("common.add")}
          </Button>
        </Space>
      }
    >
      {actionsQuery.isPending ? (
        <Spin />
      ) : (
        <DndContext modifiers={[restrictToVerticalAxis]} onDragEnd={(event) => void handleDragEnd(event)}>
          <SortableContext items={(actionsQuery.data ?? []).map((item) => item.key)} strategy={verticalListSortingStrategy}>
            <Table<ActionRecord>
              size="small"
              rowKey="key"
              pagination={false}
              columns={columns}
              dataSource={actionsQuery.data ?? []}
              components={{ body: { row: DragRow } }}
            />
          </SortableContext>
        </DndContext>
      )}
      <NodeActionEditor
        nodeId={nodeId}
        open={modalOpen}
        actionId={editingActionId}
        onClose={() => {
          setModalOpen(false);
          setEditingActionId(undefined);
        }}
        onSuccess={reloadActions}
      />
    </Card>
  );
}

function NodeSchedulePanel({ nodeId }: { nodeId: string }) {
  const intl = useIntl();
  const [submitting, setSubmitting] = useState(false);
  const scheduleQuery = useQuery({
    queryKey: clusterQueryKeys.nodeSchedule(nodeId),
    queryFn: () => getNodeSchedule(nodeId),
  });
  const queryClient = useQueryClient();

  const schedule = scheduleQuery.data?.scheduleInfo;
  const status = parseActionStatus(schedule as ScheduleBaseInfo | undefined);
  const initialValues = useMemo<NodeScheduleFormValues>(
    () => ({
      offlineDay: decodeScheduleDate(schedule?.offlineDay),
      isBackupForCluster: schedule?.isBackupForCluster,
      isBackupForGroup: schedule?.isBackupForGroup,
      backupIPsText: joinBackupIPs(schedule?.backupIPs),
    }),
    [schedule],
  );

  const handleSubmit = async (values: NodeScheduleFormValues) => {
    try {
      setSubmitting(true);
      await updateNodeSchedule(nodeId, values);
      message.success(intl.formatMessage({ id: "schedule.saved" }));
      await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeSchedule(nodeId) });
      await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeSettings(nodeId) });
      return true;
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "schedule.saveFailed" }), error));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card title={intl.formatMessage({ id: "schedule.triggerStatus" })}>
        {scheduleQuery.isPending ? (
          <Spin />
        ) : (
          <Space direction="vertical" size={8}>
            <Typography.Text>
              {intl.formatMessage({ id: "schedule.currentStatus" })}: {formatActionStatusTag(status, intl)}
            </Typography.Text>
            <Typography.Text>
              {intl.formatMessage({ id: "schedule.currentAction" })}: {formatActionName(status?.action?.code, intl)}
            </Typography.Text>
            <Typography.Text>
              {intl.formatMessage({ id: "schedule.triggerCondition" })}: {formatActionCondition(status, intl)}
            </Typography.Text>
            {status?.expiresAt ? (
              <Typography.Text>
                {intl.formatMessage({ id: "schedule.expiresAt" })}: {formatActionExpiresAt(status, intl.locale)}
              </Typography.Text>
            ) : null}
          </Space>
        )}
      </Card>
      <ScheduleBaseSettings
        loading={scheduleQuery.isPending}
        initialValues={initialValues}
        onSubmit={handleSubmit}
        submitting={submitting}
        nodeClusterName={schedule?.nodeClusterName}
        nodeGroupName={schedule?.nodeGroupName}
      />
      <NodeActionManager nodeId={nodeId} />
    </Space>
  );
}

function ClusterSchedulePanel({ clusterId }: { clusterId: string }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [editingRecord, setEditingRecord] = useState<FindAllNodeScheduleInfoWithNodeClusterIdResponse_ScheduleInfo>();
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [form] = Form.useForm<NodeScheduleFormValues>();

  const scheduleQuery = useQuery({
    queryKey: clusterQueryKeys.schedule(clusterId),
    queryFn: () => listClusterScheduleNodes(clusterId),
  });

  useEffect(() => {
    if (!editingRecord) {
      return;
    }

    form.setFieldsValue({
      offlineDay: decodeScheduleDate(editingRecord.offlineDay),
      isBackupForCluster: editingRecord.isBackupForCluster,
      isBackupForGroup: editingRecord.isBackupForGroup,
      backupIPsText: joinBackupIPs(editingRecord.backupIPs),
    });
  }, [editingRecord, form]);

  const reloadClusterSchedule = async () => {
    await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.schedule(clusterId) });
  };

  const handleSave = async (values: NodeScheduleFormValues) => {
    if (!editingRecord?.nodeId) {
      return;
    }

    try {
      setSubmitting(true);
      await updateNodeSchedule(stringifyId(editingRecord.nodeId), values);
      message.success(text("schedule.saved"));
      setEditingRecord(undefined);
      form.resetFields();
      await reloadClusterSchedule();
    } catch (error) {
      message.error(formatErrorMessage(text("schedule.saveFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<FindAllNodeScheduleInfoWithNodeClusterIdResponse_ScheduleInfo> = [
    {
      title: text("entity.node"),
      key: "nodeName",
      render: (_, record) => record.nodeName || intl.formatMessage({ id: "schedule.nodeFallback" }, { id: String(record.nodeId) }),
    },
    {
      title: text("schedule.offlineDay"),
      key: "offlineDay",
      render: (_, record) => {
        if (!record.offlineDay) {
          return <Typography.Text type="secondary">{text("common.notConfigured")}</Typography.Text>;
        }

        return decodeScheduleDate(record.offlineDay);
      },
    },
    {
      title: text("nodeSettings.group"),
      key: "nodeGroupName",
      render: (_, record) => record.nodeGroupName || <Typography.Text type="secondary">{text("common.notConfigured")}</Typography.Text>,
    },
    {
      title: text("schedule.clusterBackup"),
      key: "isBackupForCluster",
      render: (_, record) => (record.isBackupForCluster ? <Tag color="success">{text("schedule.backup")}</Tag> : <Tag>{text("common.no")}</Tag>),
    },
    {
      title: text("schedule.groupBackup"),
      key: "isBackupForGroup",
      render: (_, record) => (record.isBackupForGroup ? <Tag color="success">{text("schedule.backup")}</Tag> : <Tag>{text("common.no")}</Tag>),
    },
    {
      title: text("schedule.currentStatus"),
      key: "actionStatus",
      render: (_, record) => formatActionStatusTag(parseActionStatus(record as ScheduleBaseInfo), intl),
    },
    {
      title: text("common.actions"),
      key: "actions",
      width: 220,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button type="link" onClick={() => setEditingRecord(record)}>
            {text("schedule.quickEdit")}
          </Button>
          <Button
            type="link"
            onClick={() => {
              navigate(`/clusters/nodes/${stringifyId(record.nodeId)}/settings?tab=schedule`);
            }}
          >
            {text("schedule.action")}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card title={text("schedule.overview")}>
        {scheduleQuery.isPending ? (
          <Spin />
        ) : (
          <Table
            rowKey={(record) => stringifyId(record.nodeId)}
            size="small"
            pagination={false}
            columns={columns}
            dataSource={scheduleQuery.data?.nodes ?? []}
          />
        )}
      </Card>
      <Modal
        title={text("schedule.quickEditTitle")}
        open={!!editingRecord}
        onCancel={() => setEditingRecord(undefined)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        width={680}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item label={text("schedule.offlineDayLabel")} name="offlineDay" help={text("schedule.offlineDayHelp")}>
            <Input type="date" />
          </Form.Item>
          <Form.Item
            label={text("schedule.clusterBackupLabel")}
            name="isBackupForCluster"
            valuePropName="checked"
            help={intl.formatMessage({ id: "schedule.clusterBackupHelp" }, { context: "" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={text("schedule.groupBackupLabel")}
            name="isBackupForGroup"
            valuePropName="checked"
            help={intl.formatMessage({ id: "schedule.groupBackupHelp" }, { context: "" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item label={text("schedule.backupIPsLabel")} name="backupIPsText" help={text("schedule.backupIPsHelp")}>
            <Input.TextArea rows={4} placeholder={text("schedule.oneIpPerLine")} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export function ScheduleSettingsPanel(props: ScheduleSettingsPanelProps) {
  if (props.scope === "cluster") {
    return <ClusterSchedulePanel clusterId={props.clusterId} />;
  }

  return <NodeSchedulePanel nodeId={props.nodeId} />;
}
