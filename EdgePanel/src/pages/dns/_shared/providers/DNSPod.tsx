import { Form, Input, Select, type DescriptionsProps } from "antd";
import { useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import type { ProviderApiParams } from "./types";

const { Option } = Select;

export const DNSPodForm = () => {
  const intl = useIntl();
  const apiType = Form.useWatch(["apiParams", "apiType"]);

  return (
    <>
      <Form.Item
        name={["apiParams", "apiType"]}
        label={intl.formatMessage({ id: "dns.keyType" })}
        rules={[{ required: true }]}
        initialValue="dnsPodToken"
      >
        <Select>
          <Option value="tencentDNS">{intl.formatMessage({ id: "dns.tencentKey" })}</Option>
          <Option value="dnsPodToken">DNSPod Token</Option>
        </Select>
      </Form.Item>
      {apiType === "tencentDNS" ? (
        <>
          <Form.Item
            name={["apiParams", "accessKeyId"]}
            label="SecretId"
            rules={[{ required: true, max: 100 }]}
            extra={intl.formatMessage({ id: "dns.dnspodKeyHelp" })}
          >
            <Input placeholder={intl.formatMessage({ id: "dns.enterSecretId" })} />
          </Form.Item>
          <Form.Item
            name={["apiParams", "accessKeySecret"]}
            label="SecretKey"
            rules={[{ required: true, max: 100 }]}
            extra={intl.formatMessage({ id: "dns.dnspodKeyHelp" })}
          >
            <Input placeholder={intl.formatMessage({ id: "dns.enterSecretKey" })} />
          </Form.Item>
          <Form.Item name={["apiParams", "region"]} label={intl.formatMessage({ id: "dns.region" })}>
            <Input />
          </Form.Item>
        </>
      ) : (
        <>
          <Form.Item
            name={["apiParams", "id"]}
            label={intl.formatMessage({ id: "dns.secretId" })}
            rules={[{ required: true, max: 100 }]}
            extra={intl.formatMessage({ id: "dns.dnspodTokenHelp" })}
          >
            <Input placeholder={intl.formatMessage({ id: "dns.enterTokenId" })} />
          </Form.Item>
          <Form.Item
            name={["apiParams", "token"]}
            label={intl.formatMessage({ id: "dns.secretToken" })}
            rules={[{ required: true, max: 100 }]}
            extra={intl.formatMessage({ id: "dns.dnspodTokenHelp" })}
          >
            <Input placeholder={intl.formatMessage({ id: "dns.enterToken" })} />
          </Form.Item>
          <Form.Item name={["apiParams", "region"]} label={intl.formatMessage({ id: "dns.region" })}>
            <Select>
              <Option value="">{intl.formatMessage({ id: "dns.chinaSite" })}</Option>
              <Option value="international">{intl.formatMessage({ id: "dns.internationalSite" })}</Option>
            </Select>
          </Form.Item>
        </>
      )}
    </>
  );
};

export const getDNSPodDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  if (apiParams.apiType === "tencentDNS") {
    return [
      { key: "apiType", label: formatPanelMessage("dns.keyType"), children: formatPanelMessage("dns.tencentKey") },
      { key: "accessKeyId", label: "SecretId", children: apiParams.accessKeyId },
      { key: "accessKeySecret", label: "SecretKey", children: apiParams.accessKeySecret },
      apiParams.region ? { key: "region", label: formatPanelMessage("dns.region"), children: apiParams.region } : null,
    ].filter(Boolean) as DescriptionsProps["items"];
  } else {
    return [
      { key: "apiType", label: formatPanelMessage("dns.keyType"), children: "DNSPod Token" },
      { key: "id", label: formatPanelMessage("dns.secretId"), children: apiParams.id },
      { key: "token", label: formatPanelMessage("dns.secretToken"), children: apiParams.token },
      apiParams.region
        ? {
            key: "region",
            label: formatPanelMessage("dns.region"),
            children: formatPanelMessage(apiParams.region === "international" ? "dns.internationalSite" : "dns.chinaSite"),
          }
        : null,
    ].filter(Boolean) as DescriptionsProps["items"];
  }
};
