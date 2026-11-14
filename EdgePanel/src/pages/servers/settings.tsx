import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl, useLocation, useNavigate, useParams } from "@umijs/max";
import { CheckCircleFilled, CopyOutlined, PauseCircleFilled } from "@ant-design/icons";
import { serverQueryKeys } from "@/queries/keys";
import { getServerSettings } from "@/services/servers";
import { CustomFormItemProps, formatErrorMessage, randomString } from "@/utils";
import {
  Button,
  Card,
  Alert,
  Checkbox,
  Divider,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  message,
} from "antd";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { FormInstance } from "antd/es/form";
import dayjs from "dayjs";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

import type { FindEnabledServerResponse } from "@/pb/service_server_pb";
import type { Server } from "@/pb/models/model_server_pb";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Origin } from "@/pb/models/model_origin_pb";
import type { TableProps } from "antd/lib";
import { MultiLineArrayTextArea } from "@/components/MultiLineArrayTextArea";
import OriginSettingsForm from "@/components/form/OriginSettingsForm";
import { MultiListenPortInput } from "@/components/MultiListenPortInput";
import { ServerGroupSelector } from "@/components/ServerGroupSelector";
import UAMFormInput from "@/components/UAMFormInput";
import CCFormInput from "@/components/CCFormInput";
import { FirewallPolicyFormInput, FirewallRefFormInput } from "@/components/WafFormInput";
import { CacheRefsInput } from "@/components/CacheRefsInput";
import { buildCacheSettingsValues } from "@/components/form/cacheSettings";
import { ContentOptimizationSettings } from "./_components/ContentOptimizationSettings";
import { buildContentOptimizationValues } from "./_shared/contentOptimization";
import { HostRedirectInput } from "@/components/HostRedirectInput";
import { RewriteRuleInput } from "@/components/RewriteRuleInput";
import { HeaderPolicyInput } from "@/components/HeaderPolicyInput";
import { RemoteAddrFormInput } from "@/components/RemoteAddrFormInput";
import { WebSocketFormInput } from "@/components/WebSocketFormInput";
import { getServerTabList } from "./_shared/serverTabList";
import { CertsSelector } from "@/components/CertsSelector";
import { OriginConnectionFields } from "@/components/form/OriginConnectionFields";
import { buildOriginValues, buildOriginSettingsValues } from "@/components/form/originSettings";
import { buildHTTPSFirstEnableDefaults } from "./_shared/httpsDefaults";

const cardStyles = {
  header: { borderBottom: 0 },
};

// 源站列表管理控制
const OriginsManager: React.FC<CustomFormItemProps<Origin[]>> = ({ value: origins, onChange }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm();
  const [showPopup, setShowPopup] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const originColumns: TableProps<Origin>["columns"] = [
    {
      title: text("serverSettings.originAddress"),
      key: "addr",
      render: (_, origin) => `${origin.addr?.protocol}://${origin.addr?.host}:${origin.addr?.portRange}`,
    },
    {
      title: text("serverSettings.weight"),
      dataIndex: "weight",
    },
    {
      title: text("common.status"),
      dataIndex: "isOn",
      render: (isOn) => (
        <Tag color={isOn ? "success" : "error"} variant="filled" icon={isOn ? <CheckCircleFilled /> : <PauseCircleFilled />}>
          {text(isOn ? "common.enabled" : "common.disabled")}
        </Tag>
      ),
    },
    {
      title: text("common.actions"),
      key: "action",
      render: (_, origin) => (
        <Space size="middle">
          <a onClick={() => createPopup(origin)}>{text("common.edit")}</a>
          <a
            style={{ color: origin.isOn ? "var(--ant-color-error)" : "var(--ant-color-success)" }}
            onClick={(e) => {
              return onChange
                ? onChange(
                    origins?.map((o) => {
                      if (o.id === origin.id) {
                        o.isOn = !origin.isOn;
                      }
                      return o;
                    }),
                  )
                : e.preventDefault();
            }}
          >
            {text(origin.isOn ? "serverSettings.stop" : "common.enable")}
          </a>
          <Popconfirm title={text("serverSettings.deleteConfirm")} onConfirm={() => onChange?.(origins?.filter((o) => o.id !== origin.id))}>
            <a>{text("common.delete")}</a>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 提交源站表单
  const handleOriginSave = () => {
    setConfirmLoading(true);
    form.submit();
  };
  const handleOriginSaveError = () => {
    setConfirmLoading(false);
  };
  // 保存源站到表单
  const handleSuccess = (saveResponse?: Origin) => {
    let isNew = true;
    const newOrigins = (origins ?? []).map((o) => {
      if (o.id === saveResponse?.id) {
        isNew = false;
        return saveResponse;
      }
      return o;
    });

    if (isNew && saveResponse) {
      newOrigins?.push(saveResponse);
    }

    if (onChange) onChange(newOrigins);
    setConfirmLoading(false);
    setShowPopup(false);
  };

  const createPopup = (origin?: Origin) => {
    form.resetFields();
    form.setFieldsValue(buildOriginValues(origin));
    setShowPopup(true);
  };

  return (
    <>
      <Space style={{ marginBottom: 10 }}>
        <Button onClick={() => createPopup()}>{text("serverSettings.addOrigin")}</Button>
      </Space>
      <Table<Origin> columns={originColumns} dataSource={origins} size="small" rowKey={(origin) => origin.id} pagination={false} />
      {showPopup ? (
        <Modal
          title={text(form.getFieldValue("id") ? "serverSettings.editOrigin" : "serverSettings.addOrigin")}
          open={true}
          onCancel={() => setShowPopup(false)}
          onOk={handleOriginSave}
          confirmLoading={confirmLoading}
          style={{ top: 24 }}
          styles={{ body: { maxHeight: "calc(100dvh - 200px)", overflowY: "auto", paddingInlineEnd: 8 } }}
          width={{
            xs: "90%",
            sm: "80%",
            md: "70%",
            lg: "60%",
            xl: "50%",
            xxl: "40%",
          }}
        >
          <OriginSettingsForm form={form} onError={handleOriginSaveError} onSuccess={handleSuccess} />
        </Modal>
      ) : null}
    </>
  );
};

const BasicSettings = ({ form }: { form: FormInstance<Server> }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isHTTPEnabled = Form.useWatch(["http", "isOn"], form);
  const isHTTPSEnabled = Form.useWatch(["https", "isOn"], form);
  const httpsValue = Form.useWatch("https", form);
  const groupUserId = Form.useWatch("userId", { form, preserve: true });
  const userId = Number(form.getFieldValue(["user", "id"]) || 0);
  const previousHTTPSEnabledRef = useRef(Boolean(isHTTPSEnabled));

  useEffect(() => {
    if (!isHTTPSEnabled) {
      previousHTTPSEnabledRef.current = false;
      return;
    }

    const wasHTTPSEnabled = previousHTTPSEnabledRef.current;
    previousHTTPSEnabledRef.current = true;
    if (wasHTTPSEnabled) {
      return;
    }

    const defaults = buildHTTPSFirstEnableDefaults(httpsValue);
    if (defaults) {
      form.setFieldsValue({ https: defaults });
    }
  }, [form, httpsValue, isHTTPSEnabled]);

  const copyCNAME = async () => {
    const cname = form.getFieldValue("cname") as string | undefined;
    if (!cname) {
      return;
    }

    try {
      await navigator.clipboard.writeText(cname);
      message.success(text("serverSettings.cnameCopied"));
    } catch (error) {
      message.error(formatErrorMessage(text("serverSettings.copyCnameFailed"), error));
    }
  };

  return (
    <>
      {userId > 0 ? (
        <Form.Item label={text("serverSettings.owner")}>
          <span>
            {form.getFieldValue(["user", "fullname"])}({form.getFieldValue(["user", "username"])})
          </span>
        </Form.Item>
      ) : null}

      <Card title={text("serverSettings.basic")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item<Server> label={text("common.websiteName")} name="name" required>
          <Input />
        </Form.Item>
        <Form.Item<Server> required label={text("entity.domain")} name="serverNames" help={text("serverSettings.domainHelp")}>
          <MultiLineArrayTextArea autoSize={{ minRows: 2, maxRows: 5 }} />
        </Form.Item>
        <Form.Item label={text("menu.servers.groups")} name="serverGroupIds" help={text("serverSettings.groupsHelp")}>
          <ServerGroupSelector mode="multiple" userId={String(groupUserId || 0)} />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.http")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("serverSettings.enableHttp")}
          name={["http", "isOn"]}
          valuePropName="checked"
          help={text("serverSettings.enableHttpHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("serverSettings.listenPorts")}
          dependencies={[["http", "isOn"]]}
          name={["http", "listen"]}
          hidden={!isHTTPEnabled}
          help={text("serverSettings.listenPortsHelp")}
        >
          <MultiListenPortInput protocol="http" />
        </Form.Item>
        <Form.Item
          label={text("serverSettings.redirectHttps")}
          name={["web", "redirectToHTTPS", "isOn"]}
          valuePropName="checked"
          hidden={!isHTTPEnabled}
        >
          <Switch />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.https")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("serverSettings.enableHttps")}
          name={["https", "isOn"]}
          valuePropName="checked"
          help={text("serverSettings.enableHttpsHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item name={["https", "sslPolicy", "id"]} hidden>
          <Input />
        </Form.Item>
        <Form.Item
          label={text("serverSettings.listenPorts")}
          name={["https", "listen"]}
          hidden={!isHTTPSEnabled}
          help={text("serverSettings.listenPortsHelp")}
        >
          <MultiListenPortInput protocol="https" />
        </Form.Item>
        <Form.Item label={text("serverSettings.certificate")} hidden={!isHTTPSEnabled} name={["https", "sslPolicy", "certs"]}>
          <CertsSelector />
        </Form.Item>
        <Form.Item label={text("serverSettings.httpsEnhancements")} hidden={!isHTTPSEnabled} help={text("serverSettings.enhancementsHelp")}>
          <Space size="large" wrap>
            <Space size="small">
              <span>{text("serverSettings.minTls")}</span>
              <Form.Item name={["https", "sslPolicy", "minVersion"]} noStyle>
                <Select
                  options={[{ value: "TLS 1.0" }, { value: "TLS 1.1" }, { value: "TLS 1.2" }, { value: "TLS 1.3" }]}
                  defaultActiveFirstOption={true}
                  style={{ width: 132 }}
                />
              </Form.Item>
            </Space>
            <Space size="small">
              <span>{text("serverSettings.enableHttp2")}</span>
              <Form.Item name={["https", "sslPolicy", "http2Enabled"]} valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
            </Space>
            <Space size="small">
              <span>OCSP Stapling</span>
              <Form.Item name={["https", "sslPolicy", "ocspIsOn"]} valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
            </Space>
          </Space>
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.origin")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["reverseProxy", "id"]} hidden>
          <Input />
        </Form.Item>
        <Form.Item label={text("serverSettings.primaryOrigin")} name={["reverseProxy", "primaryOrigins"]}>
          <OriginsManager />
        </Form.Item>
        <Form.Item label={text("serverSettings.backupOrigin")} name={["reverseProxy", "backupOrigins"]}>
          <OriginsManager />
        </Form.Item>
      </Card>

      <Divider />

      <Form.Item label={text("serverSettings.cname")} help={text("serverSettings.cnameHelp")}>
        <Space size="small">
          <span>{form.getFieldValue("cname")}</span>
          <Tooltip title={text("serverSettings.copyCname")}>
            <Button icon={<CopyOutlined />} type="text" onClick={() => void copyCNAME()} disabled={!form.getFieldValue("cname")} />
          </Tooltip>
        </Space>
      </Form.Item>
      <Form.Item label={text("common.createdAt")}>{dayjs.unix(form.getFieldValue("createdAt")).format("YYYY-MM-DD HH:mm:ss")}</Form.Item>
      <Form.Item label={text("serverSettings.enableSite")} name="isOn" valuePropName="checked" help={text("serverSettings.enableSiteHelp")}>
        <Switch />
      </Form.Item>
    </>
  );
};
const OriginSettings = ({ form }: { form: FormInstance<Server> }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isReverseProxyEnabled = Form.useWatch(["reverseProxy", "isOn"], form);
  const requestHostType = Form.useWatch(["reverseProxy", "requestHostType"], form);

  const proxyProtocolEnabled = Form.useWatch(["reverseProxy", "proxyProtocol", "isOn"], form);

  return (
    <>
      <Card title={text("serverSettings.basic")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("serverSettings.originEnable")}
          name={["reverseProxy", "isOn"]}
          valuePropName="checked"
          help={text("serverSettings.originEnableHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item label={text("serverSettings.algorithm")} name={["reverseProxy", "scheduling", "code"]}>
          <Radio.Group>
            <Radio value="random">{text("serverSettings.random")}</Radio>
            <Radio value="hash">{text("serverSettings.hash")}</Radio>
          </Radio.Group>
        </Form.Item>
        <Form.Item
          label={text("serverSettings.requestHost")}
          hidden={!isReverseProxyEnabled}
          name={["reverseProxy", "requestHostType"]}
          help={text("serverSettings.requestHostHelp")}
        >
          <Radio.Group>
            <Radio value={0}>{text("serverSettings.followDomain")}</Radio>
            <Radio value={1}>{text("serverSettings.followOrigin")}</Radio>
            <Radio value={2}>{text("serverSettings.custom")}</Radio>
          </Radio.Group>
        </Form.Item>
        <Form.Item
          label={text("serverSettings.customHost")}
          hidden={!isReverseProxyEnabled || requestHostType !== 2}
          name={["reverseProxy", "requestHost"]}
          help={text("serverSettings.customHostHelp")}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label={text("serverSettings.removePort")}
          hidden={!isReverseProxyEnabled}
          name={["reverseProxy", "requestHostExcludingPort"]}
          valuePropName="checked"
          help={text("serverSettings.removePortHelp")}
        >
          <Switch />
        </Form.Item>
      </Card>
      <div hidden={!isReverseProxyEnabled}>
        <Divider />
        <Card title={text("serverSettings.requestHandling")} variant="borderless" size="small" styles={cardStyles}>
          <Form.Item
            label={text("serverSettings.followRedirects")}
            name={["reverseProxy", "followRedirects"]}
            valuePropName="checked"
            help={text("serverSettings.followRedirectsHelp")}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={text("serverSettings.addHeaders")}
            hidden={!isReverseProxyEnabled}
            name={["reverseProxy", "addHeaders"]}
            help={text("serverSettings.addHeadersHelp")}
          >
            <Checkbox.Group>
              <Checkbox value="X-Real-IP">X-Real-IP</Checkbox>
              <Checkbox value="X-Forwarded-For">X-Forwarded-For</Checkbox>
              <Checkbox value="X-Forwarded-By">X-Forwarded-By</Checkbox>
              <Checkbox value="X-Forwarded-Host">X-Forwarded-Host</Checkbox>
              <Checkbox value="X-Forwarded-Proto">X-Forwarded-Proto</Checkbox>
            </Checkbox.Group>
          </Form.Item>
          <Form.Item
            label={text("serverSettings.requestUri")}
            hidden={!isReverseProxyEnabled}
            name={["reverseProxy", "requestURI"]}
            help={intl.formatMessage(
              { id: "serverSettings.requestUriHelp" },
              { uri: "${requestURI}", example: "${requestURI}?arg1=value1&arg2=value2" },
            )}
          >
            <Input placeholder="${requestURI}" />
          </Form.Item>
          <Form.Item
            label={text("serverSettings.stripPrefix")}
            hidden={!isReverseProxyEnabled}
            name={["reverseProxy", "stripPrefix"]}
            help={text("serverSettings.stripPrefixHelp")}
          >
            <Input placeholder="/PREFIX" />
          </Form.Item>
          <Form.Item
            label={text("serverSettings.autoFlush")}
            hidden={!isReverseProxyEnabled}
            name={["reverseProxy", "autoFlush"]}
            valuePropName="checked"
            help={text("serverSettings.autoFlushHelp")}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={text("serverSettings.retry50x")}
            hidden={!isReverseProxyEnabled}
            name={["reverseProxy", "retry50X"]}
            valuePropName="checked"
            help={text("serverSettings.retry50xHelp")}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={text("serverSettings.retry40x")}
            hidden={!isReverseProxyEnabled}
            name={["reverseProxy", "retry40X"]}
            valuePropName="checked"
            help={text("serverSettings.retry40xHelp")}
          >
            <Switch />
          </Form.Item>
        </Card>
        <Divider />
        <Card title={text("serverSettings.connection")} variant="borderless" size="small" styles={cardStyles}>
          <Form.Item
            label="PROXY Protocol"
            name={["reverseProxy", "proxyProtocol", "isOn"]}
            valuePropName="checked"
            help={text("serverSettings.proxyHelp")}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={text("serverSettings.proxyVersion")}
            name={["reverseProxy", "proxyProtocol", "version"]}
            hidden={!proxyProtocolEnabled}
            help={text("serverSettings.proxyVersionHelp")}
          >
            <Radio.Group
              options={[
                { value: 1, label: intl.formatMessage({ id: "serverSettings.version" }, { number: 1 }) },
                { value: 2, label: intl.formatMessage({ id: "serverSettings.version" }, { number: 2 }) },
              ]}
            />
          </Form.Item>
          <OriginConnectionFields prefix={["reverseProxy"]} />
        </Card>
      </div>
    </>
  );
};
const SecuritySettings = ({ form }: { form: FormInstance<Server> }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isWafEnabled = Form.useWatch(["web", "firewallRef", "isOn"], form);

  return (
    <>
      <Card title={text("serverSettings.uam")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "uam"]} noStyle>
          <UAMFormInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.cc")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "cc"]} noStyle>
          <CCFormInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.webWaf")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={text("serverSettings.globalWaf")} help={text("serverSettings.globalWafHelp")}>
          {intl.formatMessage({ id: "serverSettings.wafPolicy" }, { name: form.getFieldValue(["httpFirewallPolicy", "name"]) || "" })}
        </Form.Item>
        {/* WAF开关与配置 */}
        <Form.Item name={["web", "firewallRef"]} noStyle>
          <FirewallRefFormInput />
        </Form.Item>
        {/* WAF策略配置 */}
        <Form.Item name={["web", "firewallPolicy"]} noStyle hidden={!isWafEnabled}>
          <FirewallPolicyFormInput />
        </Form.Item>
      </Card>
    </>
  );
};
const CacheSettings = ({ form }: { form: FormInstance<Server> }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isCacheEnabled = Form.useWatch(["web", "cache", "isOn"], form);
  const isPurgeEnabled = Form.useWatch(["web", "cache", "purgeIsOn"], form);
  const purgeKeyValue = Form.useWatch(["web", "cache", "purgeKey"], form);

  const generatePurgeKey = () => {
    const randomPurgeKey = randomString(15);
    form.setFieldValue(["web", "cache", "purgeKey"], randomPurgeKey);
  };

  return (
    <>
      <Form.Item label={text("serverSettings.cacheEnable")} name={["web", "cache", "isOn"]} valuePropName="checked" help="">
        <Switch />
      </Form.Item>
      <Form.Item
        label={text("serverSettings.xCache")}
        hidden={!isCacheEnabled}
        name={["web", "cache", "addStatusHeader"]}
        valuePropName="checked"
        help={text("serverSettings.xCacheHelp")}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={text("serverSettings.age")}
        hidden={!isCacheEnabled}
        name={["web", "cache", "addAgeHeader"]}
        valuePropName="checked"
        help={text("serverSettings.ageHelp")}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={text("serverSettings.cacheControl")}
        hidden={!isCacheEnabled}
        name={["web", "cache", "enableCacheControl"]}
        valuePropName="checked"
        help={text("serverSettings.cacheControlHelp")}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={text("serverSettings.purge")}
        hidden={!isCacheEnabled}
        name={["web", "cache", "purgeIsOn"]}
        valuePropName="checked"
        help={text("serverSettings.purgeHelp")}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label="PURGE Key"
        hidden={!isCacheEnabled || !isPurgeEnabled}
        name={["web", "cache", "purgeKey"]}
        help={
          <>
            [<a onClick={generatePurgeKey}>{text("serverSettings.generate")}</a>]{" "}
            {intl.formatMessage({ id: "serverSettings.purgeKeyHelp" }, { header: `X-Edge-Purge-Key: ${purgeKeyValue || ""}` })}
          </>
        }
      >
        <Input />
      </Form.Item>

      <Form.Item
        label={text("serverSettings.disableGlobalCache")}
        hidden={!isCacheEnabled}
        name={["web", "cache", "disablePolicyRefs"]}
        valuePropName="checked"
        help={text("serverSettings.disableGlobalCacheHelp")}
      >
        <Switch />
      </Form.Item>

      <Divider />

      <Form.Item label={text("serverSettings.cacheConditions")} hidden={!isCacheEnabled} name={["web", "cache", "cacheRefs"]} help="">
        <CacheRefsInput />
      </Form.Item>
    </>
  );
};
const AdvancedSettings = ({ form }: { form: FormInstance<Server> }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isAccessLogEnabled = Form.useWatch(["web", "accessLog", "isOn"], form);

  const accessLogChanged = (checked: boolean) => {
    const accessLogFields = form.getFieldValue(["web", "accessLog", "fields"]);
    if ((!accessLogFields || (Array.isArray(accessLogFields) && accessLogFields.length <= 0)) && checked === true) {
      // 初始化 accessLog 配置
      form.setFieldValue(["web", "accessLog"], {
        isOn: true,
        fields: [1, 2, 6, 7],
        status1: true,
        status2: true,
        status3: true,
        status4: true,
        status5: true,

        firewallOnly: false,
        enableClientClosed: false,
      });
    }
  };

  return (
    <>
      <Card title="Websocket" variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "websocket"]} noStyle>
          <WebSocketFormInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("menu.servers.accessLogs")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={text("serverSettings.accessLogEnable")} name={["web", "accessLog", "isOn"]} valuePropName="checked">
          <Switch onChange={accessLogChanged} />
        </Form.Item>
        <Form.Item label={text("serverSettings.basicInfo")} hidden={!isAccessLogEnabled}>
          {text("serverSettings.basicInfoHelp")}
        </Form.Item>
        <Form.Item
          label={text("serverSettings.advancedInfo")}
          name={["web", "accessLog", "fields"]}
          hidden={!isAccessLogEnabled}
          help={text("serverSettings.advancedInfoHelp")}
        >
          <Checkbox.Group>
            <Checkbox value={1}>{text("serverSettings.requestHeaders")}</Checkbox>
            <Checkbox value={2}>{text("serverSettings.responseHeaders")}</Checkbox>
            <Checkbox value={3}>{text("serverSettings.parameters")}</Checkbox>
            <Checkbox value={4}>{text("serverSettings.cookies")}</Checkbox>
            <Checkbox value={5}>{text("serverSettings.locationBrowser")}</Checkbox>
            <Checkbox value={6}>{text("serverSettings.requestSource")}</Checkbox>
            <Checkbox value={7}>{text("serverSettings.deviceInfo")}</Checkbox>
            <Checkbox value={8}>{text("serverSettings.requestBody")}</Checkbox>
          </Checkbox.Group>
        </Form.Item>
        <Form.Item label={text("serverSettings.statusCodes")} hidden={!isAccessLogEnabled} help={text("serverSettings.statusCodesHelp")}>
          <Form.Item name={["web", "accessLog", "status1"]} valuePropName="checked" noStyle>
            <Checkbox>1xx</Checkbox>
          </Form.Item>
          <Form.Item name={["web", "accessLog", "status2"]} valuePropName="checked" noStyle>
            <Checkbox>2xx</Checkbox>
          </Form.Item>
          <Form.Item name={["web", "accessLog", "status3"]} valuePropName="checked" noStyle>
            <Checkbox>3xx</Checkbox>
          </Form.Item>
          <Form.Item name={["web", "accessLog", "status4"]} valuePropName="checked" noStyle>
            <Checkbox>4xx</Checkbox>
          </Form.Item>
          <Form.Item name={["web", "accessLog", "status5"]} valuePropName="checked" noStyle>
            <Checkbox>5xx</Checkbox>
          </Form.Item>
        </Form.Item>
        <Form.Item
          label={text("serverSettings.clientClosed")}
          name={["web", "accessLog", "enableClientClosed"]}
          valuePropName="checked"
          hidden={!isAccessLogEnabled}
          help={text("serverSettings.clientClosedHelp")}
        >
          <Switch />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.urlRedirect")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "hostRedirects"]} label={text("serverSettings.redirectRules")} help={text("serverSettings.ruleOrder")}>
          <HostRedirectInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.rewriteRules")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "rewriteRules"]} label={text("serverSettings.rewriteRules")} help={text("serverSettings.ruleOrder")}>
          <RewriteRuleInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.httpHeaders")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "responseHeaderPolicy"]} label={text("serverSettings.responseHeader")}>
          <HeaderPolicyInput isResponse={true} />
        </Form.Item>
        <Form.Item name={["web", "requestHeaderPolicy"]} label={text("serverSettings.requestHeader")}>
          <HeaderPolicyInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.visitorIp")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item name={["web", "remoteAddr"]} noStyle>
          <RemoteAddrFormInput />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("serverSettings.statistics")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={text("serverSettings.statisticsEnable")} initialValue={false} name={["web", "stat", "isOn"]} valuePropName="checked">
          <Switch />
        </Form.Item>
      </Card>
    </>
  );
};

const SimpleSettings = ({ form, serverType }: { form: FormInstance<Server>; serverType: string }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const tlsListen = Form.useWatch(["tls", "listen"], form);
  const groupUserId = Form.useWatch("userId", { form, preserve: true });
  const copyCNAME = async () => {
    const cname = form.getFieldValue("cname") as string | undefined;
    if (!cname) return;
    try {
      await navigator.clipboard.writeText(cname);
      message.success(text("serverSettings.cnameCopied"));
    } catch (error) {
      message.error(formatErrorMessage(text("serverSettings.copyCnameFailed"), error));
    }
  };

  return (
    <>
      <Card title={text("serverSettings.basic")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item<Server> label={text("common.websiteName")} name="name" required>
          <Input />
        </Form.Item>
        {serverType === "httpWeb" ? (
          <Form.Item<Server> label={text("entity.domain")} name="serverNames" required>
            <MultiLineArrayTextArea autoSize={{ minRows: 2, maxRows: 5 }} />
          </Form.Item>
        ) : null}
        <Form.Item label={text("menu.servers.groups")} name="serverGroupIds" help={text("serverSettings.groupsHelp")}>
          <ServerGroupSelector mode="multiple" userId={String(groupUserId || 0)} />
        </Form.Item>
        <Form.Item label={text("serverSettings.cname")}>
          <Space size="small">
            <span>{form.getFieldValue("cname") || "-"}</span>
            <Tooltip title={text("serverSettings.copyCname")}>
              <Button icon={<CopyOutlined />} type="text" onClick={() => void copyCNAME()} disabled={!form.getFieldValue("cname")} />
            </Tooltip>
          </Space>
        </Form.Item>
      </Card>
      <Divider />
      {serverType === "httpWeb" ? (
        <>
          <Card title={text("serverSettings.http")} variant="borderless" size="small" styles={cardStyles}>
            <Form.Item label={text("serverSettings.httpPort")} name={["http", "listen"]}>
              <MultiListenPortInput protocol="http" />
            </Form.Item>
            <Form.Item label={text("serverSettings.httpsPort")} name={["https", "listen"]}>
              <MultiListenPortInput protocol="https" />
            </Form.Item>
            <Form.Item label={text("serverSettings.httpsCert")} name={["https", "sslPolicy", "certs"]}>
              <CertsSelector />
            </Form.Item>
          </Card>
          <Divider />
          <Card title={text("serverSettings.webDirectory")} variant="borderless" size="small" styles={cardStyles}>
            <Form.Item label={text("serverSettings.resourceDirectory")} name={["web", "root", "dir"]}>
              <Input placeholder="/var/www/html" />
            </Form.Item>
          </Card>
        </>
      ) : null}
      {serverType === "tcpProxy" ? (
        <Card title={text("serverSettings.tcp")} variant="borderless" size="small" styles={cardStyles}>
          <Form.Item label={text("serverSettings.tcpPort")} name={["tcp", "listen"]}>
            <MultiListenPortInput protocol="tcp" />
          </Form.Item>
          <Form.Item label={text("serverSettings.tlsPort")} name={["tls", "listen"]}>
            <MultiListenPortInput protocol="tls" />
          </Form.Item>
          {tlsListen?.length ? (
            <Form.Item label={text("serverSettings.tlsCert")} name={["tls", "sslPolicy", "certs"]}>
              <CertsSelector />
            </Form.Item>
          ) : null}
        </Card>
      ) : null}
      {serverType === "udpProxy" ? (
        <Card title={text("serverSettings.udp")} variant="borderless" size="small" styles={cardStyles}>
          <Form.Item label={text("serverSettings.udpPort")} name={["udp", "listen"]}>
            <MultiListenPortInput protocol="udp" />
          </Form.Item>
        </Card>
      ) : null}
      {serverType !== "httpWeb" ? (
        <>
          <Divider />
          <Card title={text("serverSettings.origin")} variant="borderless" size="small" styles={cardStyles}>
            <Form.Item name={["reverseProxy", "id"]} hidden>
              <Input />
            </Form.Item>
            <Form.Item label={text("serverSettings.primaryOrigin")} name={["reverseProxy", "primaryOrigins"]}>
              <OriginsManager />
            </Form.Item>
            <Form.Item label={text("serverSettings.backupOrigin")} name={["reverseProxy", "backupOrigins"]}>
              <OriginsManager />
            </Form.Item>
          </Card>
        </>
      ) : null}
    </>
  );
};

export function buildServerUpdatePayload(server: Server): Partial<Server> {
  const payload = { ...server } as Partial<Server>;
  switch (server.type) {
    case "httpWeb":
      delete payload.reverseProxy;
      delete payload.tcp;
      delete payload.tls;
      delete payload.udp;
      break;
    case "tcpProxy":
      delete payload.http;
      delete payload.https;
      delete payload.udp;
      delete payload.web;
      break;
    case "udpProxy":
      delete payload.http;
      delete payload.https;
      delete payload.tcp;
      delete payload.tls;
      delete payload.web;
      break;
    default:
      break;
  }
  return payload;
}

function ServerSettings() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const { serverId } = useParams();
  const query = useQuery<FindEnabledServerResponse>({
    queryKey: serverQueryKeys.settings(serverId),
    queryFn: () => getServerSettings(serverId),
    enabled: Boolean(serverId),
  });
  const data = query.data;
  const initialValues = useMemo(
    () =>
      data?.server
        ? {
            ...buildCacheSettingsValues(buildOriginSettingsValues(buildContentOptimizationValues(data.server))),
            serverGroupIds: data.server.serverGroups?.groups.map((group) => String(group.id)) ?? [],
          }
        : undefined,
    [data?.server],
  );
  const pageContainerLoading = query.isPending && !query.data;
  //   const serverId = data?.server?.id;

  const [form] = Form.useForm();
  const initializedServerIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!serverId) return;
    initializedServerIdRef.current = undefined;
    form.resetFields();
  }, [form, serverId]);
  useEffect(() => {
    if (data?.server && String(data.server.id) === serverId && initializedServerIdRef.current !== serverId) {
      form.setFieldsValue(initialValues);
      initializedServerIdRef.current = serverId;
    }
  }, [data, form, serverId, initialValues]);

  const [submiting, setSubmiting] = useState(false);
  const submitingRef = useRef(false);
  const onFinish = async ({ serverGroupIds, ...server }: Server & { serverGroupIds?: string[] }) => {
    if (!serverId || query.isError || !data?.server || submitingRef.current) return;
    submitingRef.current = true;
    try {
      setSubmiting(true);
      const payload = server.type === "httpProxy" ? server : buildServerUpdatePayload(server);
      await request(`/api/server/${serverId}`, {
        method: "PUT",
        data: {
          server: {
            ...payload,
            serverGroups: { groups: (serverGroupIds ?? []).map((id) => ({ id })) },
          },
        },
      });
      await queryClient.invalidateQueries({ queryKey: serverQueryKeys.detailBase() });
      await queryClient.invalidateQueries({ queryKey: serverQueryKeys.listBase() });
      await queryClient.invalidateQueries({ queryKey: serverQueryKeys.groupsBase() });
      navigate(`/servers`);
    } catch (error) {
      message.error(formatErrorMessage(text("serverSettings.updateFailed"), error));
    } finally {
      submitingRef.current = false;
      setSubmiting(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: data?.server?.name,
        fallbackEntityLabel: text("entity.server"),
        tabList: getServerTabList(serverId!),
      })}
      header={{ title: data?.server?.name || text("page.serverSettings") }}
      loading={pageContainerLoading}
      tabList={getServerTabList(serverId!)}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
    >
      <Card style={{ marginBottom: "80px" }} key={serverId}>
        {query.isError ? <Alert type="error" showIcon message={text("serverSettings.loadFailed")} style={{ marginBottom: 16 }} /> : null}
        <Form form={form} name="serverSettings" initialValues={initialValues} onFinish={onFinish} labelCol={{ span: 4 }} wrapperCol={{ span: 14 }}>
          <Form.Item name="id" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="type" hidden>
            <Input />
          </Form.Item>
          <Form.Item name={["web", "id"]} hidden>
            <Input />
          </Form.Item>
          <Form.Item name={["web", "isOn"]} hidden>
            <Input />
          </Form.Item>
          {data?.server?.type === "httpProxy" ? (
            <Tabs
              defaultActiveKey="basic"
              items={[
                {
                  key: "basic",
                  label: text("serverSettings.basic"),
                  forceRender: true,
                  children: <BasicSettings form={form} />,
                },
                {
                  key: "origin",
                  label: text("serverSettings.originTab"),
                  forceRender: true,
                  children: <OriginSettings form={form} />,
                },
                {
                  key: "security",
                  label: text("page.securitySettings"),
                  forceRender: true,
                  children: <SecuritySettings form={form} />,
                },
                {
                  key: "cache",
                  label: text("clusterSettings.cache"),
                  forceRender: true,
                  children: <CacheSettings form={form} />,
                },
                {
                  key: "optimization",
                  label: text("serverSettings.optimization"),
                  forceRender: true,
                  children: <ContentOptimizationSettings clusterId={data.server.nodeCluster?.id ? String(data.server.nodeCluster.id) : undefined} />,
                },
                {
                  key: "advanced",
                  label: text("clusterSettings.advanced"),
                  forceRender: true,
                  children: <AdvancedSettings form={form} />,
                },
              ]}
            />
          ) : (
            <SimpleSettings form={form} serverType={data?.server?.type || "httpWeb"} />
          )}

          {/* 底部固定操作栏 */}
          <FooterToolbar>
            <Button
              onClick={() => {
                if (data?.server) {
                  form.resetFields();
                  form.setFieldsValue(initialValues);
                }
              }}
            >
              {text("waf.reset")}
            </Button>
            <Button type="primary" onClick={() => form.submit()} loading={submiting} disabled={query.isError || !data?.server}>
              {text("common.save")}
            </Button>
          </FooterToolbar>
        </Form>
      </Card>
    </PageContainer>
  );
}

export default ServerSettings;
