import { DatePicker, Form, Input, Select, Space, Button, Radio } from "antd";
import type { FormInstance } from "antd/es/form";
import dayjs from "dayjs";
import { useState } from "react";
import { useIntl } from "@umijs/max";
import { FirewallEventLevels } from "../../utils";
import type { UpdateIPItemRequest } from "../../pb/service_ip_item_pb";

export interface IPItemFormProps {
  form: FormInstance<Record<string, unknown>>;
  initialValues?: Partial<UpdateIPItemRequest> & { value?: string; expiredAt?: number | string };
  isEdit?: boolean;
}

export default function IPItemForm({ form, initialValues, isEdit = false }: IPItemFormProps) {
  const intl = useIntl();
  const text = (id: string, values?: Record<string, string | number>) => intl.formatMessage({ id: `ipList.${id}` }, values);
  const [isBatch, setIsBatch] = useState(false);

  const setExpiration = (amount: number, unit: dayjs.ManipulateType) => {
    const date = dayjs().add(amount, unit);
    form.setFieldsValue({
      expiredAt: date,
    });
  };

  const expirationPresets = [
    { amount: 1, unit: "hour", label: "1h" },
    { amount: 1, unit: "day", label: "1d" },
    { amount: 3, unit: "day", label: "3d" },
    { amount: 1, unit: "week", label: "1w" },
    { amount: 30, unit: "day", label: "30d" },
    { amount: 1, unit: "year", label: "1y" },
  ];

  const levelOptions = FirewallEventLevels.map((level) => ({
    label: `${text(`level.${level.code}`)} (${level.code})`,
    value: level.code,
  }));

  return (
    <Form form={form} layout="vertical" initialValues={initialValues}>
      {!isEdit && (
        <Form.Item label={text("inputMode")} style={{ marginBottom: 12 }}>
          <Radio.Group
            value={isBatch ? "batch" : "single"}
            onChange={(e) => setIsBatch(e.target.value === "batch")}
            optionType="button"
            buttonStyle="solid"
          >
            <Radio.Button value="single">{text("single")}</Radio.Button>
            <Radio.Button value="batch">{text("batch")}</Radio.Button>
          </Radio.Group>
        </Form.Item>
      )}

      <Form.Item
        label={text("address")}
        name="value"
        rules={[{ required: true, message: text("addressRequired") }]}
        help={isBatch ? text("batchHelp") : text("singleHelp")}
      >
        {isBatch ? <Input.TextArea placeholder="x.x.x.x&#10;x.x.x.x" rows={5} /> : <Input placeholder="x.x.x.x" />}
      </Form.Item>

      <Form.Item label={text("expiration")} name="expiredAt" help={text("expirationHelp")}>
        <DatePicker
          showTime
          style={{ width: "100%" }}
          placeholder={text("selectExpiration")}
          renderExtraFooter={() => (
            <Space size="small" wrap style={{ padding: 8 }}>
              {expirationPresets.map((preset) => (
                <Button key={preset.label} size="small" type="link" onClick={() => setExpiration(preset.amount, preset.unit as dayjs.ManipulateType)}>
                  {text(`preset.${preset.unit}`, { count: preset.amount })}
                </Button>
              ))}
              <Button size="small" type="link" onClick={() => form.setFieldValue("expiredAt", undefined)}>
                {text("permanent")}
              </Button>
            </Space>
          )}
        />
      </Form.Item>

      <Form.Item label={intl.formatMessage({ id: "common.level" })} name="eventLevel" initialValue="critical">
        <Select options={levelOptions} />
      </Form.Item>

      <Form.Item label={text("note")} name="reason">
        <Input.TextArea placeholder={text("notePlaceholder")} rows={3} />
      </Form.Item>
    </Form>
  );
}
