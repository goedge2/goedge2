import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import type { ProviderApiParams } from "./types";

export const DNSComForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item name={["apiParams", "key"]} label="API Key" rules={[{ required: true }]} extra={intl.formatMessage({ id: "dns.dnsComHelp" })}>
        <Input />
      </Form.Item>
      <Form.Item name={["apiParams", "secret"]} label="API Secret" rules={[{ required: true }]} extra={intl.formatMessage({ id: "dns.dnsComHelp" })}>
        <Input />
      </Form.Item>
    </>
  );
};

export const getDNSComDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "key", label: "API Key", children: apiParams.key },
    { key: "secret", label: "API Secret", children: apiParams.secret },
  ].filter(Boolean) as DescriptionsProps["items"];
};
