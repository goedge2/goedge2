import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

export const HuaweiDNSForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        name={["apiParams", "accessKeyId"]}
        label="Access Key ID"
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.huaweiHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "accessKeySecret"]}
        label="Access Key Secret"
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.huaweiHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "endpoint"]}
        label={intl.formatMessage({ id: "dns.endpoint" })}
        extra={
          <span>
            {intl.formatMessage({ id: "dns.huaweiEndpointBefore" })}
            <a href="https://developer.huaweicloud.com/endpoint?DNS" target="_blank">
              https://developer.huaweicloud.com/endpoint?DNS
            </a>
            {intl.formatMessage({ id: "dns.huaweiEndpointAfter" })}
          </span>
        }
      >
        <Input />
      </Form.Item>
    </>
  );
};

export const getHuaweiDNSDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "accessKeyId", label: "AccessKeyId", children: apiParams.accessKeyId },
    { key: "accessKeySecret", label: "AccessKeySecret", children: apiParams.accessKeySecret },
    apiParams.endpoint ? { key: "endpoint", label: formatPanelMessage("dns.endpoint"), children: apiParams.endpoint } : null,
  ].filter(Boolean) as DescriptionsProps["items"];
};
