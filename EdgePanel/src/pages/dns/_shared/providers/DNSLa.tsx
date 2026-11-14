import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

export const DNSLaForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item name={["apiParams", "apiId"]} label="API ID" rules={[{ required: true }]} extra={intl.formatMessage({ id: "dns.dnsLaHelp" })}>
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "secret"]}
        label={intl.formatMessage({ id: "dns.apiKey" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.dnsLaHelp" })}
      >
        <Input />
      </Form.Item>
    </>
  );
};

export const getDNSLaDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "apiId", label: "API ID", children: apiParams.apiId },
    { key: "secret", label: formatPanelMessage("dns.apiKey"), children: apiParams.secret },
  ].filter(Boolean) as DescriptionsProps["items"];
};
