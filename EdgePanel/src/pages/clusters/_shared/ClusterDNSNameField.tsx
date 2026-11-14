import { Button, Form, Input } from "antd";
import { useIntl } from "@umijs/max";
import { CompactField } from "@/components/SharedInput";

export const generateClusterDNSName = () => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let random = "";
  for (let i = 0; i < 6; i++) {
    random += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `g${random}.cdn`;
};

export const ClusterDNSNameField = ({ domainName, isEditing = false }: { domainName?: string; isEditing?: boolean }) => {
  const intl = useIntl();
  const form = Form.useFormInstance();

  return (
    <Form.Item
      label={intl.formatMessage({ id: "cluster.subdomain" })}
      name="dnsName"
      help={
        <>
          {intl.formatMessage({ id: isEditing ? "cluster.subdomainEditHelp" : "cluster.subdomainHelp" })}{" "}
          <Button
            type="link"
            size="small"
            htmlType="button"
            style={{ padding: 0, height: "auto", fontSize: "inherit", verticalAlign: "baseline" }}
            onClick={() => form.setFieldValue("dnsName", generateClusterDNSName())}
          >
            {intl.formatMessage({ id: "cluster.generateRandom" })}
          </Button>
        </>
      }
    >
      <CompactField addonAfter={`.${domainName || intl.formatMessage({ id: "cluster.primaryDomain" })}`} style={{ width: 360, maxWidth: "100%" }}>
        <Input placeholder={intl.formatMessage({ id: "cluster.subdomainExample" })} maxLength={64} style={{ minWidth: 0 }} />
      </CompactField>
    </Form.Item>
  );
};
