import { Form, Input, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

export const AzureDNSForm = () => {
  const intl = useIntl();
  return (
    <>
      <Form.Item
        name={["apiParams", "subscriptionId"]}
        label={intl.formatMessage({ id: "dns.subscriptionId" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.azureSubscriptionHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "tenantId"]}
        label={intl.formatMessage({ id: "dns.tenantId" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.azureTenantHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "clientId"]}
        label={intl.formatMessage({ id: "dns.clientId" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.azureClientHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "clientSecret"]}
        label={intl.formatMessage({ id: "dns.clientSecret" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.azureSecretHelp" })}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name={["apiParams", "resourceGroupName"]}
        label={intl.formatMessage({ id: "dns.resourceGroup" })}
        rules={[{ required: true }]}
        extra={intl.formatMessage({ id: "dns.azureGroupHelp" })}
      >
        <Input />
      </Form.Item>
    </>
  );
};

export const getAzureDNSDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [
    { key: "subscriptionId", label: formatPanelMessage("dns.subscriptionId"), children: apiParams.subscriptionId },
    { key: "tenantId", label: formatPanelMessage("dns.tenantId"), children: apiParams.tenantId },
    { key: "clientId", label: formatPanelMessage("dns.clientId"), children: apiParams.clientId },
    { key: "clientSecret", label: formatPanelMessage("dns.clientSecret"), children: apiParams.clientSecret },
    { key: "resourceGroupName", label: formatPanelMessage("dns.resourceGroup"), children: apiParams.resourceGroupName },
  ].filter(Boolean) as DescriptionsProps["items"];
};
