import { Button, Card, Collapse, Form, FormInstance, FormItemProps, FormProps, Input, InputNumber, Select, Space, Switch } from "antd";
import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { HTTPFirewallAction, HTTPFirewallRule, HTTPFirewallRuleGroup, HTTPFirewallRuleSet } from "../../pb/models/model_http_firewall_pb";
import {
  ActionTypeDescription,
  ActionTypeName,
  ActionTypes,
  CustomFormItemProps,
  GetRuleParam,
  redirectStatusOptions,
  RuleOperatorDescription,
  RuleOperatorName,
  RuleOperators,
  RuleParams,
} from "../../utils";
import { ChangeEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { CloseOutlined, EditOutlined, HolderOutlined, PlusOutlined } from "@ant-design/icons";
import { JsonObject } from "@bufbuild/protobuf";
import { useIntl } from "@umijs/max";
import { MultiLineArrayTextArea } from "../MultiLineArrayTextArea";
import { MultiTagsInput } from "../MultiListenPortInput";
import { CompactField, MetricHttpKeysInput } from "../SharedInput";
import { buildFirewallRuleGroupDraft, getFirewallActionDefaultOptions, getFirewallActionSummary, parseFirewallRuleParam } from "./firewallRuleValues";
import "./FirewallRuleForm.css";

type RuleFormProps<T> = {
  form?: FormInstance;
  onSuccess?: (response?: T | undefined) => void;
  onError?: (error?: string | unknown | undefined) => void;
};

let tmpId = -1; // 新建数据临时ID

const JsonEditor = ({ value, onChange, name }: CustomFormItemProps<HTTPFirewallRuleSet> & FormItemProps) => {
  const intl = useIntl();
  const outForm = Form.useFormInstance();
  const [text, setText] = useState<string>();
  const [isValid, setIsValid] = useState<HTTPFirewallRuleSet | undefined>(value);

  // 初始化：将外部传入的 JSON 对象转为格式化字符串
  useEffect(() => {
    setText(JSON.stringify(value || {}, null, 2));
  }, [value]);

  // 处理文本变化
  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setText(newText);

    try {
      const validValue = JSON.parse(newText);
      setIsValid(validValue);
      outForm.setFields([{ name, errors: [], validated: true }]);
      // onChange?.(newText); // 有效时传对象
    } catch {
      setIsValid(undefined);
      outForm.setFields([{ name, errors: [intl.formatMessage({ id: "wafRules.invalidJson" })], validated: false }]);
    }
  };

  // 输入完成后再调用 onChange
  const handleBulr = () => {
    if (isValid) {
      onChange?.(isValid);
    }
  };

  return (
    <Input.TextArea
      value={text}
      placeholder={intl.formatMessage({ id: "wafRules.codePlaceholder" }, { open: "{", close: "}" })}
      onChange={handleChange}
      onBlur={handleBulr}
      autoSize={{ minRows: 10, maxRows: 20 }}
    />
  );
};

export function FirewallRuleGroupForm({ form, onSuccess, onError, ...props }: RuleFormProps<HTTPFirewallRuleGroup> & FormProps) {
  const intl = useIntl();
  const onFinish = (values: HTTPFirewallRuleGroup) => {
    onSuccess?.(buildFirewallRuleGroupDraft(values));
  };

  return (
    <Form form={form} name="firewallRuleGroupForm" onFinish={onFinish} onFinishFailed={onError} {...props}>
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.groupName" })}
        name="name"
        required
        help={intl.formatMessage({ id: "wafRules.groupNameHelp" })}
      >
        <Input />
      </Form.Item>

      {/* 高级选项 */}
      <Collapse
        size="small"
        bordered={false}
        items={[
          {
            key: "more",
            label: intl.formatMessage({ id: "wafRules.more" }),
            forceRender: true,
            children: (
              <>
                <Form.Item label={intl.formatMessage({ id: "wafRules.description" })} name="description">
                  <Input.TextArea />
                </Form.Item>
                <Form.Item label={intl.formatMessage({ id: "wafRules.enable" })} name="isOn" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </>
            ),
          },
        ]}
      />
    </Form>
  );
}

// 规则集代码输入
export function FirewallRuleSetCodeForm({ form, onSuccess, onError, ...props }: RuleFormProps<HTTPFirewallRuleSet> & FormProps) {
  const handleFinish = async (values?: { code?: HTTPFirewallRuleSet; group?: HTTPFirewallRuleGroup }) => {
    onSuccess?.(values?.code);
  };

  return (
    <Form form={form} name="firewallRuleSetCodeForm" onFinish={handleFinish} onFinishFailed={onError} {...props}>
      <Form.Item name="groupId" hidden>
        <Input />
      </Form.Item>
      <Form.Item name="ruleSet" rules={[{ required: true }]}>
        <JsonEditor name="code" />
      </Form.Item>
    </Form>
  );
}

// 规则之间的关系
export const FirewallRuleSetForm = ({ form, onSuccess, onError, ...props }: RuleFormProps<HTTPFirewallRuleSet> & FormProps) => {
  const intl = useIntl();
  const handleFinish = (values: HTTPFirewallRuleSet) => {
    if (!values.id) {
      values.id = String(tmpId--);
    }
    onSuccess?.(values);
  };

  return (
    <Form form={form} name="firewallRuleSetForm" onFinish={handleFinish} onFinishFailed={onError} layout="vertical" {...props}>
      <Form.Item name="id" hidden>
        <Input />
      </Form.Item>
      <Form.Item name="groupId" hidden>
        <Input />
      </Form.Item>
      <Form.Item name="isOn" hidden>
        <Input />
      </Form.Item>

      <Form.Item
        label={intl.formatMessage({ id: "wafRules.setName" })}
        name="name"
        rules={[{ required: true, whitespace: true, message: intl.formatMessage({ id: "wafRules.setNameRequired" }) }]}
        extra={intl.formatMessage({ id: "wafRules.setNameHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        label={<span className="firewall-rule-section-label">{intl.formatMessage({ id: "wafRules.rules" })}</span>}
        name="rules"
        rules={[{ type: "array", required: true, min: 1, message: intl.formatMessage({ id: "wafRules.ruleRequired" }) }]}
        layout="horizontal"
        labelCol={{ span: 24 }}
        wrapperCol={{ span: 24 }}
        extra={intl.formatMessage({ id: "wafRules.rulesHelp" })}
      >
        <FirewallRulesInput />
      </Form.Item>
      <Form.Item
        required
        label={intl.formatMessage({ id: "wafRules.relation" })}
        name="connector"
        help={intl.formatMessage({ id: "wafRules.relationHelp" })}
        layout="horizontal"
      >
        <Select
          options={[
            { value: "and", label: intl.formatMessage({ id: "wafRules.and" }) },
            { value: "or", label: intl.formatMessage({ id: "wafRules.or" }) },
          ]}
          style={{ width: 100 }}
        />
      </Form.Item>

      <Form.Item
        label={<span className="firewall-rule-section-label">{intl.formatMessage({ id: "wafRules.actions" })}</span>}
        name="actions"
        rules={[{ type: "array", required: true, min: 1, message: intl.formatMessage({ id: "wafRules.actionRequired" }) }]}
        layout="horizontal"
        labelCol={{ span: 24 }}
        wrapperCol={{ span: 24 }}
        extra={intl.formatMessage({ id: "wafRules.actionsHelp" })}
      >
        <FirewallActionsInput />
      </Form.Item>

      <Form.Item
        label={intl.formatMessage({ id: "wafRules.ignoreLocal" })}
        name="ignoreLocal"
        valuePropName="checked"
        help={intl.formatMessage({ id: "wafRules.ignoreLocalHelp" })}
        layout="horizontal"
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.ignoreSearch" })}
        name="ignoreSearchEngine"
        valuePropName="checked"
        help={intl.formatMessage({ id: "wafRules.ignoreSearchHelp" })}
        layout="horizontal"
      >
        <Switch />
      </Form.Item>
    </Form>
  );
};

type SortableFirewallTagProps = {
  id: string;
  label: string;
  editing: boolean;
  onEdit: () => void;
  onRemove: () => void;
  children: ReactNode;
};

function SortableFirewallTag({ id, label, editing, onEdit, onRemove, children }: SortableFirewallTagProps) {
  const intl = useIntl();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`firewall-item-tag${editing ? " is-editing" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 1 : undefined }}
    >
      <Button
        ref={setActivatorNodeRef}
        type="text"
        size="small"
        icon={<HolderOutlined />}
        style={{ cursor: isDragging ? "grabbing" : "grab", touchAction: "none", flexShrink: 0 }}
        {...attributes}
        {...listeners}
        aria-label={intl.formatMessage({ id: "wafRules.drag" }, { label })}
        title={intl.formatMessage({ id: "wafRules.dragTitle" })}
      />
      <div className="firewall-item-content">{children}</div>
      <div className="firewall-item-controls">
        <Button
          size="small"
          type="link"
          icon={<EditOutlined />}
          onClick={onEdit}
          aria-label={`${intl.formatMessage({ id: "wafRules.edit" })} ${label}`}
          title={intl.formatMessage({ id: "wafRules.edit" })}
        />
        <Button
          size="small"
          type="text"
          danger
          icon={<CloseOutlined />}
          onClick={onRemove}
          aria-label={`${intl.formatMessage({ id: "wafRules.delete" })} ${label}`}
          title={intl.formatMessage({ id: "wafRules.delete" })}
        />
      </div>
    </div>
  );
}

type FirewallItemsInputProps<T> = CustomFormItemProps<T[]> & {
  label: string;
  addLabel: string;
  editLabel: string;
  renderLabel: (item: T) => ReactNode;
  renderEditor: (value: T | undefined, onConfirm: (item?: T | null) => void, onCancel: () => void) => ReactNode;
};

function FirewallItemsInput<T extends object>({
  value,
  onChange,
  label,
  addLabel,
  editLabel,
  renderLabel,
  renderEditor,
}: FirewallItemsInputProps<T>) {
  const [editingIndex, setEditingIndex] = useState<number>();
  const [getItemId] = useState(() => {
    const ids = new WeakMap<T, string>();
    let nextId = 0;
    return (item: T) => {
      let id = ids.get(item);
      if (id === undefined) {
        id = String(nextId++);
        ids.set(item, id);
      }
      return id;
    };
  });
  const items = (value ?? []).map((item) => ({ id: getItemId(item), item }));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const closeEditor = () => setEditingIndex(undefined);
  const handleConfirm = (item?: T | null) => {
    if (item) {
      onChange?.(editingIndex === -1 ? [...(value ?? []), item] : (value ?? []).map((original, index) => (index === editingIndex ? item : original)));
    }
    closeEditor();
  };
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    if (from < 0 || to < 0) return;
    onChange?.(arrayMove(value ?? [], from, to));
  };

  return (
    <div className="firewall-items-input">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={closeEditor} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((item) => item.id)} strategy={rectSortingStrategy}>
          {items.length > 0 && (
            <div className="firewall-items-list">
              {items.map(({ id, item }, index) => (
                <SortableFirewallTag
                  key={id}
                  id={id}
                  label={`${label} ${index + 1}`}
                  editing={editingIndex === index}
                  onEdit={() => setEditingIndex(index)}
                  onRemove={() => {
                    closeEditor();
                    onChange?.((value ?? []).filter((_, itemIndex) => itemIndex !== index));
                  }}
                >
                  {renderLabel(item)}
                </SortableFirewallTag>
              ))}
            </div>
          )}
        </SortableContext>
      </DndContext>
      {editingIndex !== undefined ? (
        <Card className="firewall-item-editor" size="small" title={editingIndex === -1 ? addLabel : editLabel} key={editingIndex}>
          {renderEditor(editingIndex < 0 ? undefined : structuredClone(value?.[editingIndex]), handleConfirm, closeEditor)}
        </Card>
      ) : (
        <Button type="dashed" icon={<PlusOutlined />} onClick={() => setEditingIndex(-1)}>
          {addLabel}
        </Button>
      )}
    </div>
  );
}

// 规则列表输入控件
export const FirewallRulesInput = (props: CustomFormItemProps<HTTPFirewallRule[]>) => {
  const intl = useIntl();
  return (
    <FirewallItemsInput
      {...props}
      label={intl.formatMessage({ id: "wafRules.ruleLabel" })}
      addLabel={intl.formatMessage({ id: "wafRules.addRule" })}
      editLabel={intl.formatMessage({ id: "wafRules.editRule" })}
      renderLabel={(rule) => {
        const { paramPrefix } = parseFirewallRuleParam(rule.param);
        const param = GetRuleParam(paramPrefix);
        return (
          <>
            <span
              className="firewall-item-title"
              title={param ? intl.formatMessage({ id: `wafEnum.paramDescription.${param.prefix}`, defaultMessage: param.description }) : undefined}
            >
              {param ? intl.formatMessage({ id: `wafEnum.param.${param.prefix}`, defaultMessage: param.name }) : rule.param}
            </span>{" "}
            {param && <span className="firewall-item-detail">{rule.param} </span>}
            {rule.paramFilters?.map((filter, index) => (
              <span key={`${filter.code}-${index}`}> | {filter.code} </span>
            ))}
            {paramPrefix === "cc2" && (
              <span>{intl.formatMessage({ id: "wafRules.period" }, { period: String(rule.checkpointOptions?.period ?? 60) })} </span>
            )}
            {paramPrefix === "refererBlock" ? (
              <span className="firewall-item-detail">
                {Array.isArray(rule.checkpointOptions?.allowDomains) && rule.checkpointOptions.allowDomains.length > 0
                  ? `${intl.formatMessage({ id: "wafRules.allow" })} ${rule.checkpointOptions.allowDomains.join(", ")} `
                  : ""}
                {Array.isArray(rule.checkpointOptions?.denyDomains) && rule.checkpointOptions.denyDomains.length > 0
                  ? `${intl.formatMessage({ id: "wafRules.deny" })} ${rule.checkpointOptions.denyDomains.join(", ")}`
                  : ""}
              </span>
            ) : paramPrefix === "requestGeneralHeaderLength" ? (
              <span>{intl.formatMessage({ id: "wafRules.exceed" }, { length: String(rule.checkpointOptions?.length ?? 128) })}</span>
            ) : (
              <span
                title={`${RuleOperatorDescription(rule.operator) ?? ""}${rule.isCaseInsensitive ? intl.formatMessage({ id: "wafRules.caseInsensitive" }) : ""}`}
              >
                {RuleOperatorName(rule.operator)} {rule.value || intl.formatMessage({ id: "wafRules.empty" })}
              </span>
            )}
            {rule.description && <span className="firewall-item-detail">（{rule.description}）</span>}
          </>
        );
      }}
      renderEditor={(value, onConfirm, onCancel) => <FirewallRuleInput value={value} onChange={onConfirm} onCancel={onCancel} />}
    />
  );
};

// 规则参数选项
function getWafRuleParamOptions(intl: ReturnType<typeof useIntl>) {
  return [
    { label: intl.formatMessage({ id: "wafRules.chooseParam" }), value: "" },
    ...[true, false].map((isComposed) => ({
      label: intl.formatMessage({ id: isComposed ? "wafRules.specialParams" : "wafRules.generalParams" }),
      options: RuleParams.filter((param) => param.isComposed === isComposed).map((param) => ({
        label: `${intl.formatMessage({ id: `wafEnum.param.${param.prefix}`, defaultMessage: param.name })} - [${param.prefix}]`,
        value: param.prefix,
      })),
    })),
  ];
}

type FirewallHasCancelInputProps = {
  onCancel?: () => void;
};

// 单规则输入控件
export const FirewallRuleInput = ({ value: rule, onChange, onCancel }: CustomFormItemProps<HTTPFirewallRule> & FirewallHasCancelInputProps) => {
  const intl = useIntl();
  const [form] = Form.useForm<HTTPFirewallRule & { paramPrefix: string; paramSuffix: string }>();
  const initialParam = parseFirewallRuleParam(rule?.param);
  const ruleParamPrefix = Form.useWatch("paramPrefix", form) ?? initialParam.paramPrefix;
  const ruleOperator = Form.useWatch("operator", form);

  const ruleParam = useMemo(() => GetRuleParam(ruleParamPrefix), [ruleParamPrefix]);

  const handleConfirm = async () => {
    try {
      await form.validateFields();
    } catch {
      return;
    }
    const { paramPrefix, paramSuffix, ...values } = form.getFieldsValue(true);
    const newValues = { ...rule, ...values, param: `\${${paramPrefix}${paramSuffix ? `.${paramSuffix}` : ""}}` };
    if (!newValues.id) {
      newValues.id = String(tmpId--);
    }
    newValues.isOn = rule?.isOn ?? true;
    if (paramPrefix === "cc2") {
      newValues.operator = "gt";
      newValues.value = String(newValues.checkpointOptions?.threshold ?? 1000);
    }

    onChange?.(newValues);
  };

  return (
    <Form
      name="firewallRuleForm"
      form={form}
      layout="horizontal"
      component={false}
      initialValues={{ ...rule, ...initialParam }}
      labelCol={{ sm: { flex: "100px" } }}
      labelWrap
    >
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>

      <Form.Item
        label={intl.formatMessage({ id: "wafRules.chooseParam" })}
        name="paramPrefix"
        rules={[{ required: true, message: intl.formatMessage({ id: "wafRules.chooseParamRequired" }) }]}
        layout="horizontal"
        help={
          ruleParam ? intl.formatMessage({ id: `wafEnum.paramDescription.${ruleParam.prefix}`, defaultMessage: ruleParam.description }) : undefined
        }
      >
        <Select
          options={getWafRuleParamOptions(intl)}
          onChange={() => {
            form.setFieldValue("paramSuffix", "");
            form.setFieldValue("checkpointOptions", undefined);
          }}
        />
      </Form.Item>

      {/* 防盗链 */}
      {ruleParamPrefix === "requestGeneralHeaderLength" && (
        <>
          <Form.Item hidden name="operator">
            <Input />
          </Form.Item>
          <Form.Item hidden name="value">
            <Input />
          </Form.Item>

          <Form.Item noStyle name="checkpointOptions">
            <FirewallRequestGeneralHeaderLengthFormInput />
          </Form.Item>
        </>
      )}

      {/* CC2 统计 */}
      {ruleParamPrefix === "cc2" && (
        <>
          <Form.Item hidden name="operator">
            <Input />
          </Form.Item>
          <Form.Item hidden name="value">
            <Input />
          </Form.Item>

          <Form.Item noStyle name="checkpointOptions">
            <FirewallCC2FormInput />
          </Form.Item>
        </>
      )}

      {/* 防盗链 */}
      {ruleParamPrefix === "refererBlock" && (
        <>
          <Form.Item hidden name="operator">
            <Input />
          </Form.Item>
          <Form.Item hidden name="value">
            <Input />
          </Form.Item>

          <Form.Item noStyle name="checkpointOptions">
            <FirewallRefererBlockFormInput />
          </Form.Item>
        </>
      )}

      {!ruleParam?.isComposed && (
        <>
          {(ruleParam?.hasParams && ruleParam.params == null) || (!ruleParam && initialParam.paramSuffix) ? (
            <Form.Item
              label={intl.formatMessage({ id: "wafRules.paramName" })}
              name="paramSuffix"
              rules={[{ required: true, whitespace: true, message: intl.formatMessage({ id: "wafRules.paramRequired" }) }]}
              layout="horizontal"
            >
              <Input />
            </Form.Item>
          ) : null}

          <Form.Item
            label={intl.formatMessage({ id: "wafRules.operator" })}
            name="operator"
            rules={[{ required: true, message: intl.formatMessage({ id: "wafRules.operatorRequired" }) }]}
            layout="horizontal"
            help={RuleOperatorDescription(ruleOperator)}
          >
            <Select
              options={RuleOperators.map((operator) => ({
                value: operator.code,
                label: intl.formatMessage({ id: `wafEnum.operator.${operator.code}`, defaultMessage: operator.name }),
              }))}
            />
          </Form.Item>
          <Form.Item label={intl.formatMessage({ id: "wafRules.compareValue" })} name="value" layout="horizontal">
            <Input.TextArea />
          </Form.Item>
        </>
      )}

      <Form.Item label={intl.formatMessage({ id: "wafRules.note" })} name="description" layout="horizontal">
        <Input />
      </Form.Item>

      <Form.Item>
        <Space>
          <Button type="primary" onClick={handleConfirm}>
            {intl.formatMessage({ id: "wafRules.confirm" })}
          </Button>
          <Button onClick={onCancel}>{intl.formatMessage({ id: "wafRules.cancel" })}</Button>
        </Space>
      </Form.Item>
    </Form>
  );
};

// CC2 统计表单
export const FirewallCC2FormInput = ({ value, onChange }: CustomFormItemProps<JsonObject>) => {
  const intl = useIntl();
  const [form] = Form.useForm();

  useEffect(() => {
    if (value?.keys === undefined) {
      const newValue = {
        keys: ["${remoteAddr}", "${requestPath}"],
        period: 60,
        threshold: 1000,
        ignoreCommonFiles: true,
        enableFingerprint: true,
        ...value,
      };
      form.setFieldsValue(newValue);
      onChange?.(newValue);
    }
  }, [value, onChange, form]);

  const onFormChange = () => {
    const values = form.getFieldsValue(true);
    onChange?.(values);
  };

  return (
    <Form form={form} initialValues={value} component={false} layout="horizontal" labelCol={{ span: 3 }} onFieldsChange={onFormChange} labelWrap>
      <Form.Item required label={intl.formatMessage({ id: "wafRules.ccKeys" })} name="keys" layout="horizontal">
        <MetricHttpKeysInput />
      </Form.Item>
      <Form.Item required label={intl.formatMessage({ id: "wafRules.periodLabel" })} name="period" layout="horizontal">
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.seconds" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
      <Form.Item required label={intl.formatMessage({ id: "wafRules.threshold" })} name="threshold" layout="horizontal">
        <InputNumber />
      </Form.Item>
      <Form.Item
        required
        label={intl.formatMessage({ id: "wafRules.fingerprint" })}
        name="enableFingerprint"
        valuePropName="checked"
        help={intl.formatMessage({ id: "wafRules.fingerprintHelp" })}
        layout="horizontal"
      >
        <Switch />
      </Form.Item>
      <Form.Item
        required
        label={intl.formatMessage({ id: "wafRules.ignoreFiles" })}
        name="ignoreCommonFiles"
        valuePropName="checked"
        help={intl.formatMessage({ id: "wafRules.ignoreFilesHelp" })}
        layout="horizontal"
      >
        <Switch />
      </Form.Item>
    </Form>
  );
};

// refererBlock 防盗链
export const FirewallRefererBlockFormInput = ({ value, onChange }: CustomFormItemProps<JsonObject>) => {
  const intl = useIntl();
  const [form] = Form.useForm();

  useEffect(() => {
    if (value?.allowEmpty === undefined) {
      const newValue = {
        allowEmpty: true,
        allowSameDomain: true,
        allowDomains: [],
        denyDomains: [],
        checkOrigin: true,
        ...value,
      };
      form.setFieldsValue(newValue);
      onChange?.(newValue);
    }
  }, [value, onChange, form]);

  const onFormChange = () => {
    const values = form.getFieldsValue(true);
    onChange?.(values);
  };

  return (
    <Form form={form} initialValues={value} component={false} layout="horizontal" onFieldsChange={onFormChange} labelCol={{ span: 3 }} labelWrap>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.allowEmptyReferer" })}
        name="allowEmpty"
        valuePropName="checked"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.allowEmptyHelp" })}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.allowSameDomain" })}
        name="allowSameDomain"
        valuePropName="checked"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.allowSameHelp" })}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.allowDomains" })}
        name="allowDomains"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.allowDomainsHelp" })}
      >
        <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "wafRules.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.denyDomains" })}
        name="denyDomains"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.denyDomainsHelp" })}
      >
        <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "wafRules.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.originCheck" })}
        name="checkOrigin"
        valuePropName="checked"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.originHelp" })}
      >
        <Switch />
      </Form.Item>
    </Form>
  );
};

// requestGeneralHeaderLength 通用报头长度
export const FirewallRequestGeneralHeaderLengthFormInput = ({ value, onChange }: CustomFormItemProps<JsonObject>) => {
  const intl = useIntl();
  const [form] = Form.useForm();

  useEffect(() => {
    if (value?.headers === undefined) {
      const newValue = {
        headers: ["Cache-Control", "Connection", "Date", "Pragma", "Trailer", "Transfer-Encoding", "Upgrade", "Via", "Warning"],
        length: 128,
        ...value,
      };
      form.setFieldsValue(newValue);
      onChange?.(newValue);
    }
  }, [value, onChange, form]);

  const onFormChange = () => {
    const values = form.getFieldsValue(true);
    onChange?.(values);
  };

  return (
    <Form form={form} initialValues={value} component={false} layout="horizontal" onFieldsChange={onFormChange} labelCol={{ span: 3 }} labelWrap>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.headers" })}
        name="headers"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.headersHelp" })}
      >
        <MultiTagsInput addTag={intl.formatMessage({ id: "wafRules.addHeader" })} splitTags={/[, ]+/} />
      </Form.Item>

      <Form.Item
        label={intl.formatMessage({ id: "wafRules.headerLength" })}
        name="length"
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.headerLengthHelp" })}
      >
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.bytes" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
    </Form>
  );
};

// 执行动作输入控件
export const FirewallActionsInput = ({ value: actions, onChange }: CustomFormItemProps<HTTPFirewallAction[]>) => {
  const intl = useIntl();
  return (
    <FirewallItemsInput
      value={actions}
      onChange={onChange}
      label={intl.formatMessage({ id: "wafRules.actionLabel" })}
      addLabel={intl.formatMessage({ id: "wafRules.addAction" })}
      editLabel={intl.formatMessage({ id: "wafRules.editAction" })}
      renderLabel={(action) => {
        const summary = getFirewallActionSummary(action, (id, values) => intl.formatMessage({ id }, values));
        return (
          <>
            <span className="firewall-item-title" title={ActionTypeDescription(action.code) ?? undefined}>
              {ActionTypeName(action.code)}
            </span>
            {summary && <span className="firewall-item-detail"> · {summary}</span>}
          </>
        );
      }}
      renderEditor={(value, onConfirm, onCancel) => <FirewallActionInput value={value} onChange={onConfirm} onCancel={onCancel} />}
    />
  );
};

// 单个动作
export const FirewallActionInput = ({ value: action, onChange, onCancel }: CustomFormItemProps<HTTPFirewallAction> & FirewallHasCancelInputProps) => {
  const intl = useIntl();
  const [form] = Form.useForm<HTTPFirewallAction>();

  const actionCode = Form.useWatch("code", form);
  const actionDescription = ActionTypeDescription(actionCode);

  const handleConfirm = async () => {
    try {
      await form.validateFields();
    } catch {
      return;
    }
    const newValues = form.getFieldsValue(true);

    onChange?.(newValues);
  };

  return (
    <Form<HTTPFirewallAction>
      form={form}
      name="firewallActionForm"
      component={false}
      initialValues={action ?? { code: "page", options: getFirewallActionDefaultOptions("page") }}
      layout="horizontal"
      labelCol={{ sm: { flex: "100px" } }}
      labelWrap
    >
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.actionType" })}
        name="code"
        rules={[{ required: true, message: intl.formatMessage({ id: "wafRules.actionTypeRequired" }) }]}
        layout="horizontal"
        help={actionDescription}
      >
        <Select
          options={ActionTypes.map((action) => ({
            value: action.code,
            label: intl.formatMessage({ id: `wafEnum.action.${action.code}`, defaultMessage: action.name }),
          }))}
          onChange={(code) => form.setFieldValue("options", getFirewallActionDefaultOptions(code))}
        />
      </Form.Item>

      {/* 显示网页(PAGE) */}
      {actionCode === "page" && <FirewallActionPage />}
      {/* 阻止(BLOCK) */}
      {actionCode === "block" && <FirewallActionBlock />}
      {/* 人机识别(BLOCK) */}
      {(actionCode === "captcha" || actionCode == "js_cookie") && <FirewallActionCaptchaAndJsCookie />}
      {/* 跳转(REDIRECT) */}
      {actionCode === "redirect" && <FirewallActionRedirect />}
      {/* 标签(TAG) */}
      {actionCode === "tag" && <FirewallActionTag />}
      {/* POST_307 和 GET_302 */}
      {(actionCode === "post_307" || actionCode == "get_302") && <FirewallAction307And302 />}

      <Form.Item>
        <Space>
          <Button type="primary" onClick={handleConfirm}>
            {intl.formatMessage({ id: "wafRules.confirm" })}
          </Button>
          <Button onClick={onCancel}>{intl.formatMessage({ id: "wafRules.cancel" })}</Button>
        </Space>
      </Form.Item>
    </Form>
  );
};

// 显示网页(PAGE)
export const FirewallActionPage = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item label={intl.formatMessage({ id: "waf.httpStatus" })} name={["options", "status"]} layout="horizontal">
        <InputNumber />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "waf.pageContent" })} name={["options", "body"]} layout="horizontal">
        <Input.TextArea placeholder={intl.formatMessage({ id: "wafRules.pageDefault" })} />
      </Form.Item>
    </>
  );
};

// 阻止(BLOCK)
export const FirewallActionBlock = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item label={intl.formatMessage({ id: "wafRules.blockScope" })} name={["options", "blockScope"]} layout="horizontal">
        <Select
          options={[
            { label: intl.formatMessage({ id: "wafRules.allSites" }), value: "global" },
            { label: intl.formatMessage({ id: "wafRules.currentSite" }), value: "service" },
          ]}
        />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "wafRules.blockTime" })} name={["options", "timeout"]} layout="horizontal">
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.seconds" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.maxBlockTime" })}
        name={["options", "timeoutMax"]}
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.maxBlockHelp" })}
      >
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.seconds" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
    </>
  );
};

// Captcha人机识别(CAPTCHA) 和 JS Cookie验证(JS_COOKIE) 共享
export const FirewallActionCaptchaAndJsCookie = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.life" })}
        name={["options", "life"]}
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.lifeHelp" })}
      >
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.seconds" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "waf.maxFails" })}
        name={["options", "maxFails"]}
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.failHelp" })}
      >
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.times" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "wafRules.failBlock" })}
        name={["options", "failBlockTimeout"]}
        layout="horizontal"
        help={intl.formatMessage({ id: "wafRules.failBlockHelp" })}
      >
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.seconds" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
    </>
  );
};

// 跳转(REDIRECT)
export const FirewallActionRedirect = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item label={intl.formatMessage({ id: "waf.httpStatus" })} name={["options", "status"]} layout="horizontal">
        <Select options={redirectStatusOptions} />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "wafRules.redirectUrl" })} name={["options", "url"]} layout="horizontal">
        <Input />
      </Form.Item>
    </>
  );
};

// 标签(TAG)
export const FirewallActionTag = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item label={intl.formatMessage({ id: "wafRules.tags" })} name={["options", "tags"]} layout="horizontal">
        <MultiTagsInput addTag={intl.formatMessage({ id: "wafRules.addTag" })} />
      </Form.Item>
    </>
  );
};

// POST 307 和 GET 302
export const FirewallAction307And302 = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item label={intl.formatMessage({ id: "wafRules.life" })} name={["options", "life"]} layout="horizontal">
        <CompactField addonAfter={intl.formatMessage({ id: "wafRules.seconds" })}>
          <InputNumber />
        </CompactField>
      </Form.Item>
    </>
  );
};
