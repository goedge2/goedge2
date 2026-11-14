import { Form, InputNumber, Select } from "antd";
import { useIntl } from "@umijs/max";
import type { TimeDuration } from "@/pb/models/model_config_shared_pb";
import type { CustomFormItemProps } from "@/utils";
import { CompactField } from "../SharedInput";

const timeUnits = ["ms", "second", "minute", "hour", "day", "week"];

const TimeoutInput = ({ id, value, onChange }: CustomFormItemProps<TimeDuration> & { id?: string }) => {
  const intl = useIntl();
  return (
    <CompactField
      addonAfter={
        <Select
          value={value?.unit || "second"}
          options={timeUnits.map((unit) => ({ value: unit, label: intl.formatMessage({ id: `origin.unit.${unit}` }) }))}
          style={{ width: 90 }}
          onChange={(unit) => onChange?.({ count: "0", ...value, unit } as TimeDuration)}
        />
      }
    >
      <InputNumber
        id={id}
        stringMode
        min="0"
        precision={0}
        value={value?.count ?? "0"}
        style={{ width: 160 }}
        onChange={(count) => onChange?.({ unit: "second", ...value, count: count ?? "0" } as TimeDuration)}
      />
    </CompactField>
  );
};

export function OriginConnectionFields({ prefix = [] }: { prefix?: string[] }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `origin.${id}` });
  return (
    <>
      <Form.Item label={text("connTimeout")} name={[...prefix, "connTimeout"]} help={text("connTimeoutHelp")}>
        <TimeoutInput />
      </Form.Item>
      <Form.Item label={text("readTimeout")} name={[...prefix, "readTimeout"]} help={text("readTimeoutHelp")}>
        <TimeoutInput />
      </Form.Item>
      <Form.Item label={text("maxConns")} name={[...prefix, "maxConns"]} help={text("maxConnsHelp")}>
        <InputNumber min={0} max={2147483647} precision={0} placeholder="0" style={{ width: 160 }} />
      </Form.Item>
      <Form.Item label={text("maxIdleConns")} name={[...prefix, "maxIdleConns"]} help={text("maxIdleConnsHelp")}>
        <InputNumber min={0} max={2147483647} precision={0} placeholder="0" style={{ width: 160 }} />
      </Form.Item>
      <Form.Item label={text("idleTimeout")} name={[...prefix, "idleTimeout"]} help={text("idleTimeoutHelp")}>
        <TimeoutInput />
      </Form.Item>
    </>
  );
}
