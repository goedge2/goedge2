import { App, Button, Card, Checkbox, Form, Input, Menu, Space, Switch } from "antd";
import { PageContainer } from "@ant-design/pro-components";
import { useIntl, useNavigate } from "@umijs/max";
import { useState } from "react";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { ClusterSelector } from "@/components/ClusterSelector";
import { MultiLineArrayTextArea } from "@/components/MultiLineArrayTextArea";
import { MultiListenPortInput } from "@/components/MultiListenPortInput";
import { createServer } from "@/services/servers";
import { formatErrorMessage } from "@/utils";
import { CertsSelector } from "@/components/CertsSelector";
import {
  type CreateServerFormValues,
  type ServerCreateType,
  SERVER_CREATE_TYPES,
  DEFAULT_ENABLE_CONFIG_OPTIONS,
  defaultPorts,
  usesOrigins,
  buildCreateServerPayloadFromForm,
  validateCreateServerForm,
  ServerCreateValidationError,
} from "./createForm";

const ServerCreate = () => {
  const intl = useIntl();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [form] = Form.useForm<CreateServerFormValues>();
  const [serverType, setServerType] = useState<ServerCreateType>("httpProxy");
  const [loading, setLoading] = useState(false);
  const tlsListen = Form.useWatch("tlsListen", form);
  const automaticCert = Form.useWatch("automaticCert", form);

  const changeServerType = (nextType: ServerCreateType) => {
    setServerType(nextType);
    form.resetFields([
      "domains",
      "originAddrs",
      "webRoot",
      "httpListen",
      "httpsListen",
      "tcpListen",
      "tlsListen",
      "udpListen",
      "httpsCerts",
      "automaticCert",
      "tlsCerts",
      "defaultEnableKeys",
    ]);
    form.setFieldsValue(defaultPorts[nextType]);
  };

  const onFinish = async (values: CreateServerFormValues) => {
    try {
      validateCreateServerForm(serverType, values);
      setLoading(true);
      const response = await createServer(buildCreateServerPayloadFromForm(serverType, values), { skipErrorHandler: true });
      const serverId = response.serverId == null ? "" : String(response.serverId);
      if (serverId.length === 0 || serverId === "0") {
        throw new Error(intl.formatMessage({ id: "serverCreate.noId" }));
      }
      navigate(`/servers/${serverId}/settings`);
    } catch (error) {
      const detail = error instanceof ServerCreateValidationError ? intl.formatMessage({ id: error.messageId }, error.values) : error;
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.createFailed" }), detail));
    } finally {
      setLoading(false);
    }
  };

  const selectedDescription = intl.formatMessage({ id: `serverCreate.${serverType}Help` });
  const httpType = serverType === "httpProxy" || serverType === "httpWeb";
  const tlsEnabled = Boolean(tlsListen?.length);

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "page.createServer" }) }}
    >
      <Card>
        <Menu
          mode="horizontal"
          selectedKeys={[serverType]}
          items={SERVER_CREATE_TYPES.map(({ key }) => ({ key, label: intl.formatMessage({ id: `serverCreate.${key}` }) }))}
          onClick={({ key }) => changeServerType(key as ServerCreateType)}
          style={{ marginBottom: 24 }}
        />
        <p style={{ color: "#666", marginBottom: 24 }}>{selectedDescription}</p>
        <Form<CreateServerFormValues>
          form={form}
          layout="horizontal"
          labelCol={{ span: 4 }}
          initialValues={defaultPorts.httpProxy}
          onFinish={onFinish}
        >
          <Form.Item
            required
            label={intl.formatMessage({ id: "entity.cluster" })}
            name="nodeClusterId"
            rules={[{ required: true, message: intl.formatMessage({ id: "serverCreate.clusterRequired" }) }]}
          >
            <ClusterSelector />
          </Form.Item>
          <Form.Item label={intl.formatMessage({ id: "common.websiteName" })} name="name">
            <Input placeholder={intl.formatMessage({ id: "serverCreate.nameHelp" })} />
          </Form.Item>
          {httpType ? (
            <Form.Item
              required
              label={intl.formatMessage({ id: "entity.domain" })}
              name="domains"
              rules={[{ required: true, message: intl.formatMessage({ id: "serverCreate.domainRequired" }) }]}
            >
              <MultiLineArrayTextArea autoSize={{ minRows: 2, maxRows: 5 }} placeholder={"example.com\n*.example.com"} />
            </Form.Item>
          ) : null}
          {serverType === "httpWeb" ? (
            <Form.Item
              label={intl.formatMessage({ id: "serverCreate.webRoot" })}
              name="webRoot"
              help={intl.formatMessage({ id: "serverCreate.webRootHelp" })}
            >
              <Input placeholder="/var/www/html" />
            </Form.Item>
          ) : null}
          {httpType ? (
            <>
              <Form.Item required label={intl.formatMessage({ id: "serverCreate.httpPort" })} name="httpListen">
                <MultiListenPortInput protocol="http" />
              </Form.Item>
              <Form.Item required label={intl.formatMessage({ id: "serverCreate.httpsPort" })} name="httpsListen">
                <MultiListenPortInput protocol="https" />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "serverCreate.autoCert" })}
                name="automaticCert"
                valuePropName="checked"
                help={intl.formatMessage({ id: "serverCreate.autoCertHelp" })}
              >
                <Switch />
              </Form.Item>
              {automaticCert ? null : (
                <Form.Item label={intl.formatMessage({ id: "serverCreate.httpsCert" })} name="httpsCerts">
                  <CertsSelector />
                </Form.Item>
              )}
            </>
          ) : null}
          {serverType === "tcpProxy" ? (
            <>
              <Form.Item label={intl.formatMessage({ id: "serverCreate.tcpPort" })} name="tcpListen">
                <MultiListenPortInput protocol="tcp" />
              </Form.Item>
              <Form.Item label={intl.formatMessage({ id: "serverCreate.tlsPort" })} name="tlsListen">
                <MultiListenPortInput protocol="tls" />
              </Form.Item>
              {tlsEnabled ? (
                <Form.Item required label={intl.formatMessage({ id: "serverCreate.tlsCert" })} name="tlsCerts">
                  <CertsSelector />
                </Form.Item>
              ) : null}
            </>
          ) : null}
          {serverType === "udpProxy" ? (
            <Form.Item required label={intl.formatMessage({ id: "serverCreate.udpPort" })} name="udpListen">
              <MultiListenPortInput protocol="udp" />
            </Form.Item>
          ) : null}
          {usesOrigins(serverType) ? (
            <Form.Item
              required
              label={intl.formatMessage({ id: "serverCreate.origin" })}
              name="originAddrs"
              help={intl.formatMessage({ id: "serverCreate.originHelp" })}
            >
              <MultiLineArrayTextArea
                autoSize={{ minRows: 2, maxRows: 5 }}
                placeholder={serverType === "udpProxy" ? "udp://1.1.1.1:53" : "http://1.1.1.1:80"}
              />
            </Form.Item>
          ) : null}
          {serverType === "httpProxy" ? (
            <Form.Item label={intl.formatMessage({ id: "serverCreate.defaults" })} name="defaultEnableKeys">
              <Checkbox.Group
                options={DEFAULT_ENABLE_CONFIG_OPTIONS.map(({ value }) => ({ value, label: intl.formatMessage({ id: `serverCreate.${value}` }) }))}
              />
            </Form.Item>
          ) : null}
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                {intl.formatMessage({ id: "serverCreate.submit" })}
              </Button>
              <Button onClick={() => navigate("/servers")}>{intl.formatMessage({ id: "common.cancel" })}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </PageContainer>
  );
};

export default ServerCreate;
