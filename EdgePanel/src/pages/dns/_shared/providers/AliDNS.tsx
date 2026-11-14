import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

export const AliDNSForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        name={["apiParams", "accessKeyId"]}
        label="AccessKey ID"
        rules={[{ required: true, max: 100 }]}
        extra={intl.formatMessage({ id: "dns.aliHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "accessKeySecret"]}
        label="AccessKey Secret"
        rules={[{ required: true, max: 100 }]}
        extra={intl.formatMessage({ id: "dns.aliHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "regionId"]}
        label={intl.formatMessage({ id: "dns.regionId" })}
        rules={[{ max: 100 }]}
        extra={intl.formatMessage({ id: "dns.aliRegionHelp" })}
      >
        <Input />
      </Form.Item>
    </>
  );
};

export const getAliDNSDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "accessKeyId", label: "AccessKeyId", children: apiParams.accessKeyId },
    { key: "accessKeySecret", label: "AccessKeySecret", children: apiParams.accessKeySecret },
    apiParams.regionId ? { key: "regionId", label: formatPanelMessage("dns.regionId"), children: apiParams.regionId } : null,
  ].filter(Boolean) as DescriptionsProps["items"];
};
