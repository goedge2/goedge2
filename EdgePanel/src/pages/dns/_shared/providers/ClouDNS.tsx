import { Form, Input, type DescriptionsProps } from "antd";
import PasswordInput from "@/components/PasswordInput";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

export const ClouDNSForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        label={intl.formatMessage({ id: "dns.authId" })}
        style={{ marginBottom: 0 }}
        required
        extra={intl.formatMessage({ id: "dns.clouAuthHelp" })}
      >
        <Form.Item name={["apiParams", "authId"]} style={{ display: "inline-block", width: "calc(50% - 8px)" }}>
          <Input placeholder={intl.formatMessage({ id: "dns.userAuthId" })} />
        </Form.Item>
        <Form.Item name={["apiParams", "subAuthId"]} style={{ display: "inline-block", width: "calc(50% - 8px)", margin: "0 0 0 16px" }}>
          <Input placeholder={intl.formatMessage({ id: "dns.subAuthId" })} />
        </Form.Item>
      </Form.Item>
      <Form.Item
        name={["apiParams", "authPassword"]}
        label={intl.formatMessage({ id: "dns.authPassword" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.clouPasswordHelp" })}
      >
        <PasswordInput />
      </Form.Item>
    </>
  );
};

export const getClouDNSDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    apiParams.authId ? { key: "authId", label: formatPanelMessage("dns.authId"), children: apiParams.authId } : null,
    apiParams.subAuthId ? { key: "subAuthId", label: formatPanelMessage("dns.subAuthId"), children: apiParams.subAuthId } : null,
    { key: "authPassword", label: formatPanelMessage("dns.authPassword"), children: apiParams.authPassword },
  ].filter(Boolean) as DescriptionsProps["items"];
};
