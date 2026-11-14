import { App, Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Switch, Tag } from "antd";
import { useState } from "react";
import { useIntl } from "@umijs/max";
import type { HTTPRequestCond, HTTPRequestCondGroup, HTTPRequestCondsConfig } from "@/pb/models/model_config_shared_pb";
import type { CustomFormItemProps } from "@/utils";
import { CondTypeName, CondTypes, RuleParams } from "@/utils/waf";
import { CondUrlAll, CondUrlEq, CondUrlEqIndex, CondUrlExtension, CondUrlPrefix, CondUrlRegexp, CondUrlWildcardMatch } from "./CondDefinitions";
import { createRequestCondition, createRequestConditionGroup, requestConditionOperators } from "./requestConditions";

function conditionOperatorLabel(intl: ReturnType<typeof useIntl>, code: string): string {
  const operator = requestConditionOperators.find((item) => item.value === code);
  if (!operator) return code;
  return intl.formatMessage({
    id: operator.sourceCode ? `wafEnum.operator.${operator.sourceCode}` : `conditionOperator.${operator.value}`,
    defaultMessage: operator.label,
  });
}

function ConditionInput({ value, onChange }: { value: HTTPRequestCond; onChange: (value: HTTPRequestCond) => void }) {
  const intl = useIntl();
  const conditionTypes = CondTypes.map((type) => ({
    label: intl.formatMessage({ id: `conditionType.${type.type}`, defaultMessage: type.name }),
    value: type.type,
  }));
  const parameterOptions = RuleParams.filter((param) => !param.isComposed).map((param) => ({
    label: intl.formatMessage({ id: `wafEnum.param.${param.prefix}`, defaultMessage: param.name }),
    value: `\${${param.prefix}${param.hasParams ? ".参数名" : ""}}`,
  }));
  const selectedType = CondTypes.find((type) => type.type === value.type);
  const selectedOperator = requestConditionOperators.find((operator) => operator.value === value.operator);
  const update = (next: Partial<HTTPRequestCond>) => onChange({ ...value, ...next });
  const presetProps = { value, onChange: (next?: HTTPRequestCond) => next && onChange(next) };
  const preset = (() => {
    switch (value.type) {
      case "url-extension":
        return <CondUrlExtension {...presetProps} />;
      case "url-eq-index":
        return <CondUrlEqIndex {...presetProps} />;
      case "url-all":
        return <CondUrlAll {...presetProps} />;
      case "url-prefix":
        return <CondUrlPrefix {...presetProps} />;
      case "url-eq":
        return <CondUrlEq {...presetProps} />;
      case "url-regexp":
        return <CondUrlRegexp {...presetProps} />;
      case "url-wildcard-match":
        return <CondUrlWildcardMatch {...presetProps} />;
      default:
        return null;
    }
  })();
  return (
    <>
      <Form.Item
        label={intl.formatMessage({ id: "condition.chooseType" })}
        help={
          selectedType ? intl.formatMessage({ id: `conditionTypeHelp.${selectedType.type}`, defaultMessage: selectedType.description }) : undefined
        }
      >
        <Select
          value={value.type}
          options={
            conditionTypes.some((type) => type.value === value.type)
              ? conditionTypes
              : [...conditionTypes, { label: value.type || intl.formatMessage({ id: "conditionType.params" }), value: value.type }]
          }
          onChange={(type) => onChange(createRequestCondition(type))}
        />
      </Form.Item>
      {preset ?? (
        <>
          <Form.Item label={intl.formatMessage({ id: "condition.chooseParameter" })}>
            <Select
              placeholder={intl.formatMessage({ id: "condition.commonParameter" })}
              value={undefined}
              options={parameterOptions}
              onChange={(param) => update({ param })}
              showSearch={{ optionFilterProp: "label" }}
            />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "condition.parameter" })}
            required
            help={intl.formatMessage({ id: "condition.parameterHelp" }, { argument: "${arg.name}", requestPath: "${requestPath}" })}
          >
            <Input value={value.param} onChange={(event) => update({ param: event.target.value })} />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "condition.operator" })}
            required
            help={
              selectedOperator?.sourceCode
                ? intl.formatMessage({
                    id: `wafEnum.operatorDescription.${selectedOperator.sourceCode}`,
                    defaultMessage: selectedOperator.description,
                  })
                : selectedOperator?.description
                  ? intl.formatMessage({ id: "forms.jsonListHelp" }, { example: '[".jpg", ".png"]' })
                  : undefined
            }
          >
            <Select
              value={value.operator}
              options={requestConditionOperators.map((operator) => ({ value: operator.value, label: conditionOperatorLabel(intl, operator.value) }))}
              onChange={(operator) => update({ operator })}
            />
          </Form.Item>
          <Form.Item label={intl.formatMessage({ id: "condition.compareValue" })}>
            <Input.TextArea value={value.value} onChange={(event) => update({ value: event.target.value })} />
          </Form.Item>
        </>
      )}
      <Form.Item label={intl.formatMessage({ id: "condition.request" })} help={intl.formatMessage({ id: "condition.requestHelp" })}>
        <Switch checked={value.isRequest} onChange={(checked) => update({ isRequest: checked })} />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "condition.reverse" })}>
        <Switch checked={value.isReverse} onChange={(checked) => update({ isReverse: checked })} />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "condition.caseInsensitive" })} help={intl.formatMessage({ id: "condition.caseInsensitiveHelp" })}>
        <Switch checked={value.isCaseInsensitive} onChange={(checked) => update({ isCaseInsensitive: checked })} />
      </Form.Item>
    </>
  );
}

export function RequestConditionsInput({ value, onChange }: CustomFormItemProps<HTTPRequestCondsConfig>) {
  const intl = useIntl();
  const connectors = [
    { label: intl.formatMessage({ id: "condition.and" }), value: "and" },
    { label: intl.formatMessage({ id: "condition.or" }), value: "or" },
  ];
  const { message } = App.useApp();
  const config = value ?? ({ isOn: true, connector: "or", groups: [] } as unknown as HTTPRequestCondsConfig);
  const groups = config.groups ?? [];
  const [editing, setEditing] = useState<{ group: number; condition?: number }>();
  const [draft, setDraft] = useState<HTTPRequestCond>(createRequestCondition);
  const [editKey, setEditKey] = useState(0);
  const update = (next: Partial<HTTPRequestCondsConfig>) => onChange?.({ ...config, ...next });
  const updateGroup = (index: number, next: Partial<HTTPRequestCondGroup>) =>
    update({ groups: groups.map((group, groupIndex) => (groupIndex === index ? { ...group, ...next } : group)) });
  const openCondition = (group: number, condition?: number) => {
    setDraft(condition === undefined ? createRequestCondition() : structuredClone(groups[group].conds[condition]));
    setEditing({ group, condition });
    setEditKey((key) => key + 1);
  };
  const saveCondition = () => {
    if (!editing) return;
    if (!draft.param.trim() || !draft.operator) {
      message.error(intl.formatMessage({ id: "validation.conditionRequired" }));
      return;
    }
    const conditions = [...groups[editing.group].conds];
    if (editing.condition === undefined) conditions.push(draft);
    else conditions[editing.condition] = draft;
    updateGroup(editing.group, { conds: conditions });
    setEditing(undefined);
  };
  return (
    <Space orientation="vertical" style={{ width: "100%" }} size="middle">
      {groups.length > 0 ? (
        <>
          <Space>
            <span>{intl.formatMessage({ id: "condition.enabled" })}</span>
            <Switch checked={config.isOn} onChange={(checked) => update({ isOn: checked })} />
          </Space>
          {groups.map((group, index) => (
            <Card
              key={index}
              size="small"
              title={intl.formatMessage({ id: "condition.groupNumber" }, { number: index + 1 })}
              extra={
                <Popconfirm
                  title={intl.formatMessage({ id: "condition.deleteGroupConfirm" })}
                  onConfirm={() => update({ groups: groups.filter((_, groupIndex) => groupIndex !== index) })}
                >
                  <Button type="link" danger>
                    {intl.formatMessage({ id: "condition.deleteGroup" })}
                  </Button>
                </Popconfirm>
              }
            >
              <Form.Item label={intl.formatMessage({ id: "condition.childList" })}>
                <Space orientation="vertical" style={{ width: "100%" }}>
                  {(group.conds ?? []).map((condition, conditionIndex) => (
                    <Space key={conditionIndex} wrap>
                      <Tag>
                        {CondTypeName(condition.type)}：{condition.param} {conditionOperatorLabel(intl, condition.operator)} {condition.value}
                      </Tag>
                      <Button type="link" onClick={() => openCondition(index, conditionIndex)}>
                        {intl.formatMessage({ id: "condition.edit" })}
                      </Button>
                      <Button
                        type="link"
                        danger
                        onClick={() => updateGroup(index, { conds: group.conds.filter((_, current) => current !== conditionIndex) })}
                      >
                        {intl.formatMessage({ id: "condition.delete" })}
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => openCondition(index)}>
                    {intl.formatMessage({ id: "condition.addChild" })}
                  </Button>
                </Space>
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "condition.relation" })}
                help={intl.formatMessage({ id: group.connector === "and" ? "condition.allHelp" : "condition.anyHelp" })}
              >
                <Select value={group.connector} options={connectors} onChange={(connector) => updateGroup(index, { connector })} />
              </Form.Item>
              <Form.Item label={intl.formatMessage({ id: "condition.note" })}>
                <Input.TextArea
                  maxLength={100}
                  value={group.description}
                  onChange={(event) => updateGroup(index, { description: event.target.value })}
                />
              </Form.Item>
              <Form.Item label={intl.formatMessage({ id: "condition.enableGroup" })}>
                <Switch checked={group.isOn} onChange={(checked) => updateGroup(index, { isOn: checked })} />
              </Form.Item>
              <Form.Item label={intl.formatMessage({ id: "condition.reverse" })}>
                <Switch checked={group.isReverse} onChange={(checked) => updateGroup(index, { isReverse: checked })} />
              </Form.Item>
            </Card>
          ))}
          {groups.length > 1 ? (
            <Form.Item
              label={intl.formatMessage({ id: "condition.groupRelation" })}
              help={intl.formatMessage({ id: config.connector === "or" ? "condition.groupAnyHelp" : "condition.groupAllHelp" })}
            >
              <Select value={config.connector} options={connectors} onChange={(connector) => update({ connector })} />
            </Form.Item>
          ) : null}
        </>
      ) : null}
      <Button type="dashed" onClick={() => update({ groups: [...groups, createRequestConditionGroup()] })}>
        {intl.formatMessage({ id: "condition.addGroup" })}
      </Button>
      <Modal
        title={intl.formatMessage({ id: editing?.condition === undefined ? "condition.addTitle" : "condition.editTitle" })}
        open={Boolean(editing)}
        onCancel={() => setEditing(undefined)}
        onOk={saveCondition}
        destroyOnHidden
        width={760}
      >
        <ConditionInput key={editKey} value={draft} onChange={setDraft} />
      </Modal>
    </Space>
  );
}
