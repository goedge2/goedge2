import { Form, Input, type DescriptionsProps } from "antd";
import { useEffect } from "react";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import { randomString } from "@/utils";
import type { ProviderApiParams } from "./types";

export const CustomHTTPForm = () => {
  const intl = useIntl();
  const form = Form.useFormInstance();
  const secret = Form.useWatch(["apiParams", "secret"], form);

  useEffect(() => {
    // Only set if not present (create mode) or empty
    if (!secret) {
      form.setFieldValue(["apiParams", "secret"], randomString(64));
    }
  }, [form, secret]);

  return (
    <>
      <Form.Item
        name={["apiParams", "url"]}
        label="HTTP URL"
        rules={[{ required: true }, { pattern: /^https?:\/\//, message: intl.formatMessage({ id: "dns.invalidUrl" }) }]}
        extra={intl.formatMessage({ id: "dns.customUrlHelp" })}
      >
        <Input placeholder="http://..." />
      </Form.Item>
      <Form.Item
        name={["apiParams", "secret"]}
        label={intl.formatMessage({ id: "dns.privateKey" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.privateKeyHelp" })}
      >
        <Input />
      </Form.Item>
    </>
  );
};

export const getCustomHTTPDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "url", label: "HTTP URL", children: apiParams.url },
    { key: "secret", label: formatPanelMessage("dns.privateKey"), children: apiParams.secret },
  ].filter(Boolean) as DescriptionsProps["items"];
};
