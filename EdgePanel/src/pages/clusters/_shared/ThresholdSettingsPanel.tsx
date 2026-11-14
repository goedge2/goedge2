import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "@umijs/max";
import { Button, Card, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Spin, Switch, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";

import type { Node } from "@/pb/models/model_node_pb";
import type { NodeThresholdItemDefinition, NodeThresholdOperatorDefinition } from "@/pb/service_node_threshold_pb";
import { clusterQueryKeys } from "@/queries/keys";
import {
  createNodeThreshold,
  deleteNodeThreshold,
  getNodeThreshold,
  getNodeThresholdDefinitions,
  listNodeThresholds,
  type NodeThresholdDraft,
  type NodeThresholdRecord,
  type ThresholdListParams,
  updateNodeThreshold,
} from "@/services/clusterSettings";
import { formatErrorMessage } from "@/utils";
import { hasPanelMessage } from "@/runtime/i18n";

import { decodeThresholdValue, encodeThresholdValue } from "../settingsHelpers";

type ThresholdSettingsPanelProps = ThresholdListParams;

type ThresholdTableRecord = NodeThresholdRecord & {
  key: string;
};

type ThresholdFormValues = NodeThresholdDraft;

function stringifyId(value?: bigint | number | string | null) {
  return value == null ? "" : String(value);
}

function findItemDefinition(items: NodeThresholdItemDefinition[], itemCode?: string) {
  return items.find((item) => item.code === itemCode);
}

function findOperatorDefinition(operators: NodeThresholdOperatorDefinition[], operatorCode?: string) {
  return operators.find((operator) => operator.code === operatorCode);
}

function thresholdDefinitionText(
  intl: ReturnType<typeof useIntl>,
  kind: "item" | "param" | "operator" | "itemHelp" | "paramHelp",
  code: string | undefined,
  fallback?: string,
) {
  const id = `thresholdEnum.${kind}.${code}`;
  return code && hasPanelMessage(id) ? intl.formatMessage({ id }) : fallback || "";
}

export function ThresholdSettingsPanel(props: ThresholdSettingsPanelProps) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<ThresholdFormValues>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingThresholdId, setEditingThresholdId] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const targetId = props.scope === "node" ? props.nodeId : props.clusterId;
  const thresholdsQuery = useQuery({
    queryKey: clusterQueryKeys.thresholds(props.scope, targetId),
    queryFn: () => listNodeThresholds(props),
  });
  const definitionsQuery = useQuery({
    queryKey: clusterQueryKeys.thresholdDefinitions(),
    queryFn: getNodeThresholdDefinitions,
  });
  const thresholdDetailQuery = useQuery({
    queryKey: [...clusterQueryKeys.thresholds(props.scope, targetId), "detail", editingThresholdId],
    queryFn: () => getNodeThreshold(editingThresholdId!),
    enabled: modalOpen && !!editingThresholdId,
  });

  const itemDefinitions = useMemo(() => definitionsQuery.data?.items ?? [], [definitionsQuery.data?.items]);
  const operatorDefinitions = useMemo(() => definitionsQuery.data?.operators ?? [], [definitionsQuery.data?.operators]);
  const currentItemCode = Form.useWatch("item", form);
  const currentParamCode = Form.useWatch("param", form);
  const currentOperatorCode = Form.useWatch("operator", form);
  const currentItem = findItemDefinition(itemDefinitions, currentItemCode);
  const currentParam = currentItem?.params.find((param) => param.code === currentParamCode);
  const currentOperator = findOperatorDefinition(operatorDefinitions, currentOperatorCode);

  useEffect(() => {
    if (!modalOpen || !!editingThresholdId || itemDefinitions.length === 0 || operatorDefinitions.length === 0) {
      return;
    }

    const firstItem = itemDefinitions[0];
    form.setFieldsValue({
      item: firstItem.code,
      param: firstItem.params[0]?.code ?? "",
      operator: operatorDefinitions[0]?.code ?? "",
      value: "",
      duration: 5,
      message: "",
      notifyDuration: 10,
      isOn: true,
    });
  }, [editingThresholdId, form, itemDefinitions, modalOpen, operatorDefinitions]);

  useEffect(() => {
    if (!thresholdDetailQuery.data?.nodeThreshold || !modalOpen || !editingThresholdId) {
      return;
    }

    const threshold = thresholdDetailQuery.data.nodeThreshold;
    form.setFieldsValue({
      item: threshold.item,
      param: threshold.param,
      operator: threshold.operator,
      value: decodeThresholdValue(threshold.valueJSON),
      duration: threshold.duration,
      message: threshold.message,
      notifyDuration: threshold.notifyDuration,
      isOn: threshold.isOn,
    });
  }, [editingThresholdId, form, modalOpen, thresholdDetailQuery.data]);

  const openCreateModal = () => {
    setEditingThresholdId(undefined);
    form.resetFields();
    setModalOpen(true);
  };

  const openEditModal = (record: ThresholdTableRecord) => {
    setEditingThresholdId(stringifyId(record.id));
    form.resetFields();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingThresholdId(undefined);
    form.resetFields();
  };

  const reloadThresholds = async () => {
    await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.thresholds(props.scope, targetId) });
  };

  const handleDelete = async (record: ThresholdTableRecord) => {
    try {
      await deleteNodeThreshold(stringifyId(record.id));
      message.success(text("threshold.deleted"));
      await reloadThresholds();
    } catch (error) {
      message.error(formatErrorMessage(text("threshold.deleteFailed"), error));
    }
  };

  const handleSubmit = async (values: ThresholdFormValues) => {
    try {
      setSubmitting(true);
      const valueJSON = encodeThresholdValue(values.value ?? "");
      if (editingThresholdId) {
        await updateNodeThreshold(editingThresholdId, values, valueJSON);
        message.success(text("threshold.saved"));
      } else {
        await createNodeThreshold(props, values, valueJSON);
        message.success(text("threshold.created"));
      }
      closeModal();
      await reloadThresholds();
    } catch (error) {
      message.error(formatErrorMessage(text(editingThresholdId ? "threshold.saveFailed" : "threshold.createFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<ThresholdTableRecord> = [
    {
      title: text("threshold.item"),
      key: "item",
      render: (_, record) => {
        const item = findItemDefinition(itemDefinitions, record.item);
        const recordNode = record.node as Node | undefined;
        return (
          <Space direction="vertical" size={4}>
            <span>{thresholdDefinitionText(intl, "item", record.item, item?.name || record.item) || "-"}</span>
            {props.scope === "cluster" && recordNode?.id ? (
              <Tag color="processing">{intl.formatMessage({ id: "threshold.nodeSpecific" }, { name: recordNode.name })}</Tag>
            ) : null}
          </Space>
        );
      },
    },
    {
      title: text("threshold.param"),
      key: "param",
      render: (_, record) => {
        const item = findItemDefinition(itemDefinitions, record.item);
        const param = item?.params.find((candidate) => candidate.code === record.param);
        return thresholdDefinitionText(intl, "param", `${record.item}.${record.param}`, param?.name || record.param) || "-";
      },
    },
    {
      title: text("threshold.operator"),
      key: "operator",
      width: 120,
      render: (_, record) =>
        thresholdDefinitionText(
          intl,
          "operator",
          record.operator,
          findOperatorDefinition(operatorDefinitions, record.operator)?.name || record.operator,
        ) || "-",
    },
    {
      title: text("threshold.value"),
      key: "value",
      width: 140,
      render: (_, record) => {
        const item = findItemDefinition(itemDefinitions, record.item);
        const param = item?.params.find((candidate) => candidate.code === record.param);
        const value = decodeThresholdValue(record.valueJSON);
        return `${value}${param?.isPercent ? "%" : ""}`;
      },
    },
    {
      title: text("threshold.duration"),
      key: "duration",
      width: 140,
      render: (_, record) => intl.formatMessage({ id: "threshold.minutes" }, { count: record.duration }),
    },
    {
      title: text("common.status"),
      key: "isOn",
      width: 100,
      render: (_, record) => (record.isOn ? <Tag color="success">{text("common.enable")}</Tag> : <Tag>{text("common.disable")}</Tag>),
    },
    {
      title: text("common.actions"),
      key: "action",
      width: 180,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" onClick={() => openEditModal(record)}>
            {text("common.edit")}
          </Button>
          <Popconfirm title={text("threshold.confirmDelete")} onConfirm={() => handleDelete(record)}>
            <Button type="link" danger>
              {text("common.delete")}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const tableData = (thresholdsQuery.data?.nodeThresholds ?? []).map((record) => ({
    ...record,
    key: stringifyId(record.id),
  }));

  return (
    <>
      <Card
        title={text("clusterSettings.threshold")}
        extra={
          <Button type="primary" onClick={openCreateModal}>
            {text("threshold.add")}
          </Button>
        }
      >
        {thresholdsQuery.isPending || definitionsQuery.isPending ? (
          <Spin />
        ) : tableData.length === 0 ? (
          <Empty description={text("threshold.empty")} />
        ) : (
          <Table columns={columns} dataSource={tableData} pagination={false} scroll={{ x: 900 }} />
        )}
      </Card>

      <Modal
        title={text(editingThresholdId ? "threshold.edit" : "threshold.add")}
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        destroyOnHidden
      >
        {editingThresholdId && thresholdDetailQuery.isPending ? (
          <Spin />
        ) : (
          <Form form={form} layout="vertical" onFinish={handleSubmit}>
            <Form.Item name="item" label={text("threshold.item")} rules={[{ required: true, message: text("threshold.selectItem") }]}>
              <Select
                options={itemDefinitions.map((item) => ({ label: thresholdDefinitionText(intl, "item", item.code, item.name), value: item.code }))}
                onChange={(value) => {
                  const selectedItem = findItemDefinition(itemDefinitions, value);
                  form.setFieldValue("param", selectedItem?.params[0]?.code ?? "");
                }}
              />
            </Form.Item>
            <Typography.Text type="secondary">
              {thresholdDefinitionText(intl, "itemHelp", currentItem?.code, currentItem?.description) || text("threshold.selectItemHelp")}
            </Typography.Text>

            <Form.Item
              name="param"
              label={text("threshold.param")}
              rules={[{ required: true, message: text("threshold.selectParam") }]}
              style={{ marginTop: 16 }}
            >
              <Select
                options={(currentItem?.params ?? []).map((param) => ({
                  label: thresholdDefinitionText(intl, "param", `${currentItem?.code}.${param.code}`, param.name),
                  value: param.code,
                }))}
              />
            </Form.Item>
            <Typography.Text type="secondary">
              {thresholdDefinitionText(intl, "paramHelp", `${currentItem?.code}.${currentParam?.code}`, currentParam?.description) ||
                text("threshold.selectParamHelp")}
            </Typography.Text>

            <Form.Item
              name="operator"
              label={text("threshold.operator")}
              rules={[{ required: true, message: text("threshold.selectOperator") }]}
              style={{ marginTop: 16 }}
            >
              <Select
                options={operatorDefinitions.map((operator) => ({
                  label: thresholdDefinitionText(intl, "operator", operator.code, operator.name),
                  value: operator.code,
                }))}
              />
            </Form.Item>
            {currentOperator ? (
              <Typography.Text type="secondary">
                {intl.formatMessage(
                  { id: "threshold.currentOperator" },
                  { name: thresholdDefinitionText(intl, "operator", currentOperator.code, currentOperator.name) },
                )}
              </Typography.Text>
            ) : null}

            <Form.Item
              name="value"
              label={text("threshold.value")}
              rules={[{ required: true, message: text("threshold.enterValue") }]}
              style={{ marginTop: 16 }}
            >
              <Input addonAfter={currentParam?.isPercent ? "%" : undefined} maxLength={10} />
            </Form.Item>

            <Form.Item
              name="duration"
              label={text("threshold.duration")}
              extra={text("threshold.durationHelp")}
              rules={[{ required: true, message: text("threshold.enterDuration") }]}
            >
              <InputNumber min={1} style={{ width: "100%" }} />
            </Form.Item>

            <Form.Item name="message" label={text("threshold.message")} extra={text("threshold.messageHelp")}>
              <Input.TextArea rows={2} maxLength={100} />
            </Form.Item>

            <Form.Item
              name="notifyDuration"
              label={text("threshold.notifyDuration")}
              extra={text("threshold.notifyDurationHelp")}
              rules={[{ required: true, message: text("threshold.enterNotifyDuration") }]}
            >
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>

            <Form.Item name="isOn" label={text("threshold.enable")} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </>
  );
}
