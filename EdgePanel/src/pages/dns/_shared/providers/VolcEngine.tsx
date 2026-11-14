import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import type { ProviderApiParams } from "./types";

export const VolcEngineForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        name={["apiParams", "accessKeyId"]}
        label="AccessKey ID"
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.volcHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item name={["apiParams", "accessKeySecret"]} label="AccessKey Secret" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
    </>
  );
};

export const getVolcEngineDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "accessKeyId", label: "AccessKey ID", children: apiParams.accessKeyId },
    { key: "accessKeySecret", label: "AccessKey Secret", children: apiParams.accessKeySecret },
  ].filter(Boolean) as DescriptionsProps["items"];
};
