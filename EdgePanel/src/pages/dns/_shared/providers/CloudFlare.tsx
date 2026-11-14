import { Form, Input, Select, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";
import { cloudFlareAPITypeAPIToken, cloudFlareAPITypeGlobalKey, getCloudFlareAPIType } from "./cloudFlareApiType";

export const CloudFlareForm = () => {
  const intl = useIntl();
  const apiType = getCloudFlareAPIType(Form.useWatch(["apiParams", "apiType"]));

  return (
    <>
      <Form.Item name={["apiParams", "apiType"]} label={intl.formatMessage({ id: "dns.authMethod" })} rules={[{ required: true }]}>
        <Select
          options={[
            { label: intl.formatMessage({ id: "dns.recommendedToken" }), value: cloudFlareAPITypeAPIToken },
            { label: "Global API Key", value: cloudFlareAPITypeGlobalKey },
          ]}
        />
      </Form.Item>
      {apiType === cloudFlareAPITypeAPIToken ? (
        <Form.Item
          name={["apiParams", "apiToken"]}
          label="API Token"
          rules={[{ required: true }]}
          extra={intl.formatMessage({ id: "dns.cloudflareTokenHelp" })}
        >
          <Input />
        </Form.Item>
      ) : (
        <>
          <Form.Item
            name={["apiParams", "apiKey"]}
            label="Global API Key"
            rules={[{ required: true }]}
            extra={intl.formatMessage({ id: "dns.cloudflareKeyHelp" })}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name={["apiParams", "email"]}
            label={intl.formatMessage({ id: "dns.apiEmail" })}
            rules={[{ required: true }]}
            extra={intl.formatMessage({ id: "dns.emailHelp" })}
          >
            <Input />
          </Form.Item>
        </>
      )}
    </>
  );
};

export const getCloudFlareDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  const apiType = getCloudFlareAPIType(apiParams.apiType);

  if (apiType === cloudFlareAPITypeAPIToken) {
    return [
      { key: "apiType", label: formatPanelMessage("dns.authMethod"), children: "API Token" },
      { key: "apiToken", label: "API Token", children: apiParams.apiToken },
    ].filter(Boolean) as DescriptionsProps["items"];
  }

  return [
    { key: "apiType", label: formatPanelMessage("dns.authMethod"), children: "Global API Key" },
    { key: "email", label: formatPanelMessage("dns.apiEmail"), children: apiParams.email },
    { key: "apiKey", label: "Global API Key", children: apiParams.apiKey },
  ].filter(Boolean) as DescriptionsProps["items"];
};
