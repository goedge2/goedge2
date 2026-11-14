import { Form, Input, Select, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

const { Option } = Select;

export const EdgeDNSAPIForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item name={["apiParams", "host"]} label={intl.formatMessage({ id: "dns.apiAddress" })} rules={[{ required: true }]}>
        <Input placeholder="http://192.168.1.100:8001" />
      </Form.Item>
      <Form.Item name={["apiParams", "role"]} label={intl.formatMessage({ id: "dns.accessKeyType" })} rules={[{ required: true }]}>
        <Select>
          <Option value="user">{intl.formatMessage({ id: "dns.platformUser" })} (user)</Option>
          <Option value="admin">{intl.formatMessage({ id: "dns.administrator" })} (admin)</Option>
        </Select>
      </Form.Item>
      <Form.Item name={["apiParams", "accessKeyId"]} label="AccessKey ID" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
      <Form.Item name={["apiParams", "accessKeySecret"]} label={intl.formatMessage({ id: "dns.accessKeySecret" })} rules={[{ required: true }]}>
        <Input />
      </Form.Item>
    </>
  );
};

export const getEdgeDNSAPIDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "host", label: formatPanelMessage("dns.apiAddress"), children: apiParams.host },
    {
      key: "role",
      label: formatPanelMessage("dns.accessKeyType"),
      children: formatPanelMessage(apiParams.role === "admin" ? "dns.administrator" : "dns.platformUser"),
    },
    { key: "accessKeyId", label: "AccessKey ID", children: apiParams.accessKeyId },
    { key: "accessKeySecret", label: formatPanelMessage("dns.accessKeySecret"), children: apiParams.accessKeySecret },
  ].filter(Boolean) as DescriptionsProps["items"];
};
