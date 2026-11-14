import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import type { ProviderApiParams } from "./types";

export const GoDaddyForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        name={["apiParams", "key"]}
        label="Key"
        rules={[{ required: true }]}
        extra={
          <span>
            {intl.formatMessage({ id: "dns.goDaddyBefore" })}
            <a href="https://developer.godaddy.com/keys" target="_blank">
              {intl.formatMessage({ id: "dns.goDaddyLink" })}
            </a>
            {intl.formatMessage({ id: "dns.goDaddyAfter" })}
          </span>
        }
      >
        <Input />
      </Form.Item>
      <Form.Item name={["apiParams", "secret"]} label="Secret" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
    </>
  );
};

export const getGoDaddyDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "key", label: "Key", children: apiParams.key },
    { key: "secret", label: "Secret", children: apiParams.secret },
  ].filter(Boolean) as DescriptionsProps["items"];
};
