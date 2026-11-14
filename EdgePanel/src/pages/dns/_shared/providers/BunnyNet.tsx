import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import type { ProviderApiParams } from "./types";

export const BunnyNetForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item name={["apiParams", "apiKey"]} label="API Key" rules={[{ required: true }]} extra={intl.formatMessage({ id: "dns.bunnyHelp" })}>
        <Input />
      </Form.Item>
    </>
  );
};

export const getBunnyNetDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [{ key: "apiKey", label: "API Key", children: apiParams.apiKey }].filter(Boolean) as DescriptionsProps["items"];
};
