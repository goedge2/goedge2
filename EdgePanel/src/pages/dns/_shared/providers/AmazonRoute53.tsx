import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

export const AmazonRoute53Form = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item name={["apiParams", "accessKeyId"]} label="AccessKey ID" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
      <Form.Item name={["apiParams", "accessKeySecret"]} label="AccessKey Secret" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "region"]}
        label={intl.formatMessage({ id: "dns.region" })}
        extra={intl.formatMessage({ id: "dns.optionalRegion" })}
      >
        <Input />
      </Form.Item>
    </>
  );
};

export const getAmazonRoute53DescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "accessKeyId", label: "Access Key ID", children: apiParams.accessKeyId },
    { key: "accessKeySecret", label: "Access Key Secret", children: apiParams.accessKeySecret },
    apiParams.region ? { key: "region", label: formatPanelMessage("dns.region"), children: apiParams.region } : null,
  ].filter(Boolean) as DescriptionsProps["items"];
};
