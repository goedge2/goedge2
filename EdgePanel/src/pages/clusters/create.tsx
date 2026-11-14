import { Button, Card, Form, Input, InputNumber, Space, Switch, App } from "antd";
import { PageContainer } from "@ant-design/pro-components";
import { request, useIntl, useNavigate } from "@umijs/max";
import { useMemo, useState } from "react";
import { NodeGrantSelector, CachePolicySelector, WafPolicySelector, DNSDomainSelector } from "@/components/BusinessSelectors";
import { CompactField } from "@/components/SharedInput";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { ClusterDNSNameField, generateClusterDNSName } from "./_shared/ClusterDNSNameField";

interface CreateClusterForm {
  name: string;
  dnsDomainId?: string;
  dnsName?: string;
  nodeGrantId?: string;
  installDir?: string;
  httpCachePolicyId?: string;
  httpFirewallPolicyId?: string;
  autoInstallNftables?: boolean;
  autoSystemTuning?: boolean;
  autoTrimDisks?: boolean;
  enableSystemdService?: boolean;
  globalServerConfig?: {
    httpAll?: {
      matchDomainStrictly?: boolean;
    };
  };
  clusterDNS?: {
    ttl?: number;
  };
}

const ClusterCreate = () => {
  const intl = useIntl();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [form] = Form.useForm<CreateClusterForm>();
  const [loading, setLoading] = useState(false);
  const [dnsDomainName, setDnsDomainName] = useState<string>();

  const initialDnsName = useMemo(() => generateClusterDNSName(), []);

  const onFinish = async (values: CreateClusterForm) => {
    try {
      setLoading(true);
      const payload = {
        nodeCluster: {
          ...values,
          dnsDomainId: values.dnsDomainId ? Number(values.dnsDomainId) : 0,
          nodeGrantId: values.nodeGrantId ? Number(values.nodeGrantId) : 0,
          httpCachePolicyId: values.httpCachePolicyId ? Number(values.httpCachePolicyId) : 0,
          httpFirewallPolicyId: values.httpFirewallPolicyId ? Number(values.httpFirewallPolicyId) : 0,
        },
      };
      await request("/api/cluster", { method: "POST", data: payload });
      message.success(intl.formatMessage({ id: "cluster.createSuccess" }));
      navigate("/clusters");
    } catch (error) {
      console.error("创建集群失败:", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "cluster.createFailed" }), error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "cluster.create" }) }}
    >
      <Card>
        <Form
          form={form}
          layout="horizontal"
          labelCol={{ span: 4 }}
          onFinish={onFinish}
          initialValues={{
            dnsName: initialDnsName,
            installDir: "",
            autoInstallNftables: true,
            autoSystemTuning: true,
            autoTrimDisks: false,
            enableSystemdService: true,
            clusterDNS: {
              ttl: 0,
            },
            globalServerConfig: {
              httpAll: {
                matchDomainStrictly: true,
              },
            },
          }}
        >
          <Card title={intl.formatMessage({ id: "cluster.basicSettings" })} size="small" style={{ marginBottom: 16 }}>
            <Form.Item
              name="name"
              label={intl.formatMessage({ id: "common.name" })}
              rules={[{ required: true, message: intl.formatMessage({ id: "cluster.enterName" }) }]}
            >
              <Input placeholder={intl.formatMessage({ id: "cluster.nameExample" })} />
            </Form.Item>

            <Form.Item
              name="httpCachePolicyId"
              label={intl.formatMessage({ id: "cluster.defaultCache" })}
              help={intl.formatMessage({ id: "cluster.optionalPolicyHelp" })}
            >
              <CachePolicySelector />
            </Form.Item>

            <Form.Item
              name="httpFirewallPolicyId"
              label={intl.formatMessage({ id: "cluster.defaultWaf" })}
              help={intl.formatMessage({ id: "cluster.optionalPolicyHelp" })}
            >
              <WafPolicySelector />
            </Form.Item>

            <Form.Item
              label={intl.formatMessage({ id: "cluster.boundDomainsOnly" })}
              name={["globalServerConfig", "httpAll", "matchDomainStrictly"]}
              valuePropName="checked"
              help={intl.formatMessage({ id: "cluster.boundDomainsHelp" })}
            >
              <Switch />
            </Form.Item>
          </Card>

          <Card title={intl.formatMessage({ id: "cluster.installOptions" })} size="small" style={{ marginBottom: 16 }}>
            <Form.Item
              name="nodeGrantId"
              label={intl.formatMessage({ id: "cluster.sshGrant" })}
              help={intl.formatMessage({ id: "cluster.sshGrantHelp" })}
            >
              <NodeGrantSelector />
            </Form.Item>

            <Form.Item
              name="installDir"
              label={intl.formatMessage({ id: "node.installDir" })}
              help={intl.formatMessage({ id: "cluster.installDirHelp" })}
            >
              <Input placeholder="~/goedge2-node/" />
            </Form.Item>

            <Form.Item
              name="autoInstallNftables"
              label={intl.formatMessage({ id: "cluster.autoNftables" })}
              valuePropName="checked"
              help={intl.formatMessage({ id: "cluster.autoNftablesHelp" })}
            >
              <Switch />
            </Form.Item>

            <Form.Item
              name="autoSystemTuning"
              label={intl.formatMessage({ id: "cluster.autoTuning" })}
              valuePropName="checked"
              help={intl.formatMessage({ id: "cluster.autoTuningHelp" })}
            >
              <Switch />
            </Form.Item>

            <Form.Item
              name="enableSystemdService"
              label={intl.formatMessage({ id: "cluster.systemd" })}
              valuePropName="checked"
              help={intl.formatMessage({ id: "cluster.systemdHelp" })}
            >
              <Switch />
            </Form.Item>

            {/* <Form.Item name="autoTrimDisks" label="TRIM 硬盘" valuePropName="checked"> */}
            {/*   <Switch /> */}
            {/* </Form.Item> */}
          </Card>

          <Card title={intl.formatMessage({ id: "cluster.dnsSettings" })} size="small" style={{ marginBottom: 16 }}>
            <Form.Item
              label={intl.formatMessage({ id: "cluster.primaryDomain" })}
              name="dnsDomainId"
              help={intl.formatMessage({ id: "cluster.primaryDomainHelp" })}
            >
              <DNSDomainSelector onDomainNameChange={setDnsDomainName} />
            </Form.Item>
            <ClusterDNSNameField domainName={dnsDomainName} />

            <Form.Item
              label={intl.formatMessage({ id: "cluster.ttl" })}
              name={["clusterDNS", "ttl"]}
              help={intl.formatMessage({ id: "cluster.ttlHelp" })}
            >
              <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
                <InputNumber min={0} />
              </CompactField>
            </Form.Item>
          </Card>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                {intl.formatMessage({ id: "cluster.createButton" })}
              </Button>
              <Button onClick={() => navigate("/clusters")}>{intl.formatMessage({ id: "common.cancel" })}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </PageContainer>
  );
};

export default ClusterCreate;
