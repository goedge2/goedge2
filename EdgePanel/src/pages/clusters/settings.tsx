import { useState, useEffect, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { request, useIntl, useLocation, useNavigate, useParams } from "@umijs/max";
import { App, Button, Card, Divider, Form, Input, InputNumber, Radio, Select, Spin, Switch, Tabs, Tag } from "antd";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { FormInstance } from "antd/es/form";
import type { FindEnabledNodeClusterResponse } from "@/pb/service_node_cluster_pb";
import type { HealthCheckConfig, NodeCluster } from "@/pb/models/model_node_cluster_pb";
import { clusterQueryKeys } from "@/queries/keys";
import { getClusterSettings } from "@/services/clusters";
import { NodeGrantSelector, DNSDomainSelector, CachePolicySelector, WafPolicySelector } from "@/components/BusinessSelectors";
import { CompactField, SizeCapacityInput, TimeDurationInput, TimeZoneSelector } from "@/components/SharedInput";
import { getClusterTabList } from "./_shared/clusterTabList";
import { ClusterMessageSettingsPanel } from "./_shared/ClusterMessageSettingsPanel";
import { ClusterDNSNameField } from "./_shared/ClusterDNSNameField";
import { ScheduleSettingsPanel } from "./_shared/ScheduleSettingsPanel";
import { ThresholdSettingsPanel } from "./_shared/ThresholdSettingsPanel";
import { findSettingsTabByKey, normalizeEmptyRootObjectsForSubmit, shouldForceRenderSettingsTab } from "./settingsHelpers";
import { clusterSettingsTabItems } from "./settingsTabItems";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const cardStyles = {
  header: { borderBottom: 0 },
};

const healthCheckDefaultConfig = {
  isOn: true,
  url: "http://${host}/",
  interval: { count: "60", unit: "second" },
  statusCodes: [200],
  timeout: { count: "10", unit: "second" },
  countTries: "3",
  tryDelay: { count: "100", unit: "ms" },
  autoDown: true,
  countUp: 1,
  countDown: 3,
  userAgent: "",
  onlyBasicRequest: true,
  accessLogIsOn: true,
} as HealthCheckConfig;

const BasicSettings = () => {
  const intl = useIntl();
  return (
    <Card title={intl.formatMessage({ id: "clusterSettings.basic" })} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={intl.formatMessage({ id: "common.clusterName" })}
        name="name"
        rules={[{ required: true, message: intl.formatMessage({ id: "clusterSettings.nameRequired" }) }]}
      >
        <Input placeholder={intl.formatMessage({ id: "clusterSettings.nameExample" })} />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.installDir" })}
        name="installDir"
        help={intl.formatMessage({ id: "clusterSettings.installDirHelp" })}
      >
        <Input placeholder="$HOME/goedge2-node" />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.sshAuth" })}
        name="nodeGrantId"
        help={intl.formatMessage({ id: "clusterSettings.sshAuthHelp" })}
      >
        <NodeGrantSelector />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "settings.timeZone" })}
        name="timeZone"
        help={intl.formatMessage({ id: "clusterSettings.timeZoneHelp" })}
      >
        <TimeZoneSelector />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.maxThreads" })}
        name="nodeMaxThreads"
        help={intl.formatMessage({ id: "clusterSettings.autoDetect" })}
      >
        <InputNumber min={0} />
      </Form.Item>

      <Divider />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 400px))", columnGap: 24 }}>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.autoPorts" })}
          name="autoOpenPorts"
          valuePropName="checked"
          labelCol={{ span: 10 }}
          wrapperCol={{ span: 14 }}
          help={intl.formatMessage({ id: "clusterSettings.autoPortsHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.autoStart" })}
          name="autoRemoteStart"
          valuePropName="checked"
          labelCol={{ span: 10 }}
          wrapperCol={{ span: 14 }}
          help={intl.formatMessage({ id: "clusterSettings.autoStartHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.autoNftables" })}
          name="autoInstallNftables"
          valuePropName="checked"
          labelCol={{ span: 10 }}
          wrapperCol={{ span: 14 }}
          help={intl.formatMessage({ id: "clusterSettings.autoNftablesHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.autoTuning" })}
          name="autoSystemTuning"
          valuePropName="checked"
          labelCol={{ span: 10 }}
          wrapperCol={{ span: 14 }}
          help={intl.formatMessage({ id: "clusterSettings.autoTuningHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.autoTrim" })}
          name="autoTrimDisks"
          valuePropName="checked"
          labelCol={{ span: 10 }}
          wrapperCol={{ span: 14 }}
          help={intl.formatMessage({ id: "clusterSettings.autoTrimHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.systemd" })}
          name="enableSystemdService"
          valuePropName="checked"
          labelCol={{ span: 10 }}
          wrapperCol={{ span: 14 }}
          help={intl.formatMessage({ id: "clusterSettings.systemdHelp" })}
        >
          <Switch />
        </Form.Item>
      </div>

      <Divider />

      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.maxReads" })}
        name="maxConcurrentReads"
        help={intl.formatMessage({ id: "clusterSettings.ioHelp" })}
      >
        <InputNumber min={0} />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.maxWrites" })}
        name="maxConcurrentWrites"
        help={intl.formatMessage({ id: "clusterSettings.ioHelp" })}
      >
        <InputNumber min={0} />
      </Form.Item>

      <Divider />

      <Card title={intl.formatMessage({ id: "clusterSettings.clock" })} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={intl.formatMessage({ id: "clusterSettings.autoSync" })} name={["clock", "autoSync"]} valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.ntp" })}
          name={["clock", "server"]}
          help={intl.formatMessage({ id: "clusterSettings.ntpHelp" })}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.chrony" })}
          name={["clock", "checkChrony"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "clusterSettings.chronyHelp" })}
        >
          <Switch />
        </Form.Item>
      </Card>
    </Card>
  );
};

const DNSSettings = ({ data }: { data?: FindEnabledNodeClusterResponse }) => {
  const intl = useIntl();
  const [dnsDomainName, setDnsDomainName] = useState<string | undefined>(() => data?.nodeCluster?.dnsDomainName);

  return (
    <Card title={intl.formatMessage({ id: "clusterSettings.dns" })} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.mainDomain" })}
        name="dnsDomainId"
        help={intl.formatMessage({ id: "clusterSettings.mainDomainHelp" })}
      >
        <DNSDomainSelector onDomainNameChange={setDnsDomainName} />
      </Form.Item>
      <ClusterDNSNameField domainName={dnsDomainName} isEditing />

      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.cnameRecords" })}
        name={["clusterDNS", "cnameRecords"]}
        help={intl.formatMessage({ id: "clusterSettings.cnameRecordsHelp" })}
      >
        <Select mode="tags" placeholder={intl.formatMessage({ id: "clusterSettings.enterRecord" })} tokenSeparators={[",", " ", "\n"]} />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.cnameAccess" })}
        name={["clusterDNS", "cnameAsDomain"]}
        valuePropName="checked"
        help={intl.formatMessage({ id: "clusterSettings.cnameAccessHelp" })}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.includeL2" })}
        name={["clusterDNS", "includingLnNodes"]}
        valuePropName="checked"
        help={intl.formatMessage({ id: "clusterSettings.includeL2Help" })}
      >
        <Switch />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.ttl" })}
        name={["clusterDNS", "ttl"]}
        help={intl.formatMessage({ id: "clusterSettings.ttlHelp" })}
      >
        <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
          <InputNumber min={0} />
        </CompactField>
      </Form.Item>

      <Form.Item label={intl.formatMessage({ id: "clusterSettings.syncNodeDns" })} name={["clusterDNS", "nodesAutoSync"]} valuePropName="checked">
        <Switch />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.syncWebsiteDns" })}
        name={["clusterDNS", "serversAutoSync"]}
        valuePropName="checked"
      >
        <Switch />
      </Form.Item>
    </Card>
  );
};

const HealthCheckSettings = ({ form, healthCheck }: { form: FormInstance; healthCheck?: HealthCheckConfig }) => {
  const intl = useIntl();
  const isOn = Form.useWatch(["healthCheck", "isOn"], form);
  const fieldsetStyle: CSSProperties = {
    opacity: isOn ? 1 : 0.5,
    pointerEvents: isOn ? "auto" : "none",
    transition: "opacity 0.2s ease",
  };
  const onHealthCheckChange = (checked: boolean) => {
    if (checked && healthCheck == null) {
      form.setFieldsValue({ healthCheck: healthCheckDefaultConfig });
    }
  };

  return (
    <Card title={intl.formatMessage({ id: "clusterSettings.health" })} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={intl.formatMessage({ id: "clusterSettings.healthEnable" })}
        name={["healthCheck", "isOn"]}
        valuePropName="checked"
        help={intl.formatMessage({ id: "clusterSettings.healthHelp" })}
      >
        <Switch onChange={onHealthCheckChange} />
      </Form.Item>

      <div aria-disabled={!isOn} style={fieldsetStyle}>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.checkUrl" })}
          name={["healthCheck", "url"]}
          rules={isOn ? [{ required: true }] : []}
          help={intl.formatMessage({ id: "clusterSettings.checkUrlHelp" }, { example: "http://${host}/health", host: "${host}" })}
        >
          <Input disabled={!isOn} placeholder="http://${host}/" />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.interval" })}
          name={["healthCheck", "interval"]}
          help={intl.formatMessage({ id: "clusterSettings.intervalHelp" })}
        >
          <TimeDurationInput disabled={!isOn} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.timeout" })}
          name={["healthCheck", "timeout"]}
          help={intl.formatMessage({ id: "clusterSettings.timeoutHelp" })}
        >
          <TimeDurationInput disabled={!isOn} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.statusCodes" })}
          name={["healthCheck", "statusCodes"]}
          help={intl.formatMessage({ id: "clusterSettings.statusCodesHelp" })}
        >
          <Select disabled={!isOn} mode="tags" tokenSeparators={[",", " "]} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.attempts" })}
          name={["healthCheck", "countTries"]}
          help={intl.formatMessage({ id: "clusterSettings.attemptsHelp" })}
        >
          <InputNumber disabled={!isOn} min={1} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.retryDelay" })}
          name={["healthCheck", "tryDelay"]}
          help={intl.formatMessage({ id: "clusterSettings.retryDelayHelp" })}
        >
          <TimeDurationInput disabled={!isOn} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.autoDown" })}
          name={["healthCheck", "autoDown"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "clusterSettings.autoDownHelp" })}
        >
          <Switch disabled={!isOn} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.upThreshold" })}
          name={["healthCheck", "countUp"]}
          help={intl.formatMessage({ id: "clusterSettings.upThresholdHelp" })}
        >
          <InputNumber disabled={!isOn} min={1} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.downThreshold" })}
          name={["healthCheck", "countDown"]}
          help={intl.formatMessage({ id: "clusterSettings.downThresholdHelp" })}
        >
          <InputNumber disabled={!isOn} min={1} />
        </Form.Item>
        <Form.Item label="User-Agent" name={["healthCheck", "userAgent"]} help={intl.formatMessage({ id: "clusterSettings.userAgentHelp" })}>
          <Input disabled={!isOn} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.basicRequest" })}
          name={["healthCheck", "onlyBasicRequest"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "clusterSettings.basicRequestHelp" })}
        >
          <Switch disabled={!isOn} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterSettings.accessLog" })}
          name={["healthCheck", "accessLogIsOn"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "clusterSettings.accessLogHelp" })}
        >
          <Switch disabled={!isOn} />
        </Form.Item>
      </div>
    </Card>
  );
};

const GlobalServerSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `global.${id}` });
  const matchDomainStrictly = Form.useWatch(["globalServerConfig", "httpAll", "matchDomainStrictly"], form);
  const allowNodeIP = Form.useWatch(["globalServerConfig", "httpAll", "allowNodeIP"], form);
  const nodeIPShowPage = Form.useWatch(["globalServerConfig", "httpAll", "nodeIPShowPage"], form);
  const domainMismatchActionCode = Form.useWatch(["globalServerConfig", "httpAll", "domainMismatchAction", "code"], form) ?? "page";
  const lnRequestSchedulingMethod = Form.useWatch(["globalServerConfig", "httpAll", "lnRequestSchedulingMethod"], form);

  return (
    <Card title={text("title")} variant="borderless" size="small" styles={cardStyles}>
      <Card title={text("domainBinding")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("strict")}
          name={["globalServerConfig", "httpAll", "matchDomainStrictly"]}
          valuePropName="checked"
          help={text("strictHelp")}
        >
          <Switch />
        </Form.Item>

        <div hidden={!matchDomainStrictly}>
          <Form.Item
            label={text("mismatchAction")}
            name={["globalServerConfig", "httpAll", "domainMismatchAction", "code"]}
            initialValue="page"
            help={
              domainMismatchActionCode === "page"
                ? text("pageHelp")
                : domainMismatchActionCode === "redirect"
                  ? text("redirectHelp")
                  : text("closeHelp")
            }
          >
            <Radio.Group
              options={[
                { label: text("page"), value: "page" },
                { label: text("redirect"), value: "redirect" },
                { label: text("close"), value: "close" },
              ]}
            />
          </Form.Item>

          <div hidden={domainMismatchActionCode !== "page"}>
            <Form.Item
              label={text("statusCode")}
              name={["globalServerConfig", "httpAll", "domainMismatchAction", "options", "statusCode"]}
              help={text("statusCodeHelp")}
            >
              <InputNumber min={100} max={999} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item
              label={text("pageContent")}
              name={["globalServerConfig", "httpAll", "domainMismatchAction", "options", "contentHTML"]}
              help={text("pageContentHelp")}
            >
              <Input.TextArea rows={3} />
            </Form.Item>
          </div>

          <Form.Item
            hidden={domainMismatchActionCode !== "redirect"}
            label={text("redirectUrl")}
            name={["globalServerConfig", "httpAll", "domainMismatchAction", "options", "url"]}
            help={text("redirectUrlHelp")}
          >
            <Input placeholder="https://..." />
          </Form.Item>

          <Form.Item
            label={text("exceptionDomains")}
            name={["globalServerConfig", "httpAll", "allowMismatchDomains"]}
            help={text("exceptionDomainsHelp")}
          >
            <Select mode="tags" placeholder={text("enterDomain")} tokenSeparators={[",", " ", "\n"]} />
          </Form.Item>
          <Form.Item label={text("defaultDomain")} name={["globalServerConfig", "httpAll", "defaultDomain"]} help={text("defaultDomainHelp")}>
            <Input />
          </Form.Item>
          <Form.Item
            label={text("allowNodeIp")}
            name={["globalServerConfig", "httpAll", "allowNodeIP"]}
            valuePropName="checked"
            help={text("allowNodeIpHelp")}
          >
            <Switch />
          </Form.Item>

          <div hidden={!allowNodeIP}>
            <Form.Item
              label={text("nodeIpPage")}
              name={["globalServerConfig", "httpAll", "nodeIPShowPage"]}
              valuePropName="checked"
              help={text("nodeIpPageHelp")}
            >
              <Switch />
            </Form.Item>

            <Form.Item
              hidden={!nodeIPShowPage}
              label={text("nodeIpContent")}
              name={["globalServerConfig", "httpAll", "nodeIPPageHTML"]}
              help={text("nodeIpContentHelp")}
            >
              <Input.TextArea rows={3} placeholder={text("nodeIpContentPlaceholder")} />
            </Form.Item>
          </div>
        </div>
      </Card>

      <Divider />

      <Card title={text("ln")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("forceLn")}
          name={["globalServerConfig", "httpAll", "forceLnRequest"]}
          valuePropName="checked"
          help={text("forceLnHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("lnScheduling")}
          name={["globalServerConfig", "httpAll", "lnRequestSchedulingMethod"]}
          help={lnRequestSchedulingMethod === "random" ? text("lnRandomHelp") : text("lnMappingHelp")}
        >
          <Select
            options={[
              { label: text("urlMapping"), value: "urlMapping" },
              { label: text("random"), value: "random" },
            ]}
          />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("tcpUdp")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={text("portRange")} style={{ marginBottom: 0 }} help={text("portRangeHelp")}>
          <Form.Item name={["globalServerConfig", "tcpAll", "portRangeMin"]} style={{ display: "inline-block", width: "calc(50% - 12px)" }}>
            <InputNumber min={1024} max={65534} style={{ width: "100%" }} />
          </Form.Item>
          <span style={{ display: "inline-block", width: "24px", lineHeight: "32px", textAlign: "center" }}>-</span>
          <Form.Item name={["globalServerConfig", "tcpAll", "portRangeMax"]} style={{ display: "inline-block", width: "calc(50% - 12px)" }}>
            <InputNumber min={1024} max={65534} style={{ width: "100%" }} />
          </Form.Item>
        </Form.Item>
        <Form.Item label={text("denyPorts")} name={["globalServerConfig", "tcpAll", "denyPorts"]} help={text("denyPortsHelp")}>
          <Select mode="tags" placeholder={text("enterPort")} tokenSeparators={[",", " "]} />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("accessLog")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("accessLogEnable")}
          name={["globalServerConfig", "httpAccessLog", "isOn"]}
          valuePropName="checked"
          help={text("accessLogEnableHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("requestHeaders")}
          name={["globalServerConfig", "httpAccessLog", "enableRequestHeaders"]}
          valuePropName="checked"
          help={text("requestHeadersHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("commonHeaders")}
          name={["globalServerConfig", "httpAccessLog", "commonRequestHeadersOnly"]}
          valuePropName="checked"
          help={text("commonHeadersHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("responseHeaders")}
          name={["globalServerConfig", "httpAccessLog", "enableResponseHeaders"]}
          valuePropName="checked"
          help={text("responseHeadersHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("cookies")}
          name={["globalServerConfig", "httpAccessLog", "enableCookies"]}
          valuePropName="checked"
          help={text("cookiesHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("notFoundLog")}
          name={["globalServerConfig", "httpAccessLog", "enableServerNotFound"]}
          valuePropName="checked"
          help={text("notFoundLogHelp")}
        >
          <Switch />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("runtimeLog")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("serverError")}
          name={["globalServerConfig", "log", "recordServerError"]}
          valuePropName="checked"
          help={text("serverErrorHelp")}
        >
          <Switch />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("performance")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item
          label={text("readTimeout")}
          name={["globalServerConfig", "performance", "autoReadTimeout"]}
          valuePropName="checked"
          help={text("readTimeoutHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("writeTimeout")}
          name={["globalServerConfig", "performance", "autoWriteTimeout"]}
          valuePropName="checked"
          help={text("writeTimeoutHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item label={text("debug")} name={["globalServerConfig", "performance", "debug"]} valuePropName="checked" help={text("debugHelp")}>
          <Switch />
        </Form.Item>
      </Card>

      <Divider />

      <Card title={text("other")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={text("serverFlag")} name={["globalServerConfig", "httpAll", "serverName"]} help={<div>{text("serverFlagHelp")}</div>}>
          <Input />
        </Form.Item>
        <Form.Item
          label={text("lowHttp")}
          name={["globalServerConfig", "httpAll", "supportsLowVersionHTTP"]}
          valuePropName="checked"
          help={<div>{text("lowHttpHelp")}</div>}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("matchCert")}
          name={["globalServerConfig", "httpAll", "matchCertFromAllServers"]}
          valuePropName="checked"
          help={text("matchCertHelp")}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "global.serverAddr" }, { variable: "${serverAddr}" })}
          name={["globalServerConfig", "httpAll", "enableServerAddrVariable"]}
          valuePropName="checked"
          help={<div>{intl.formatMessage({ id: "global.serverAddrHelp" }, { variable: <Tag>{"${serverAddr}"}</Tag> })}</div>}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={text("gzip")}
          name={["globalServerConfig", "httpAll", "requestOriginsWithEncodings"]}
          valuePropName="checked"
          help={<div>{text("gzipHelp")}</div>}
        >
          <Switch />
        </Form.Item>
        <Form.Item label={text("xff")} name={["globalServerConfig", "httpAll", "xffMaxAddresses"]} help={<div>{text("xffHelp")}</div>}>
          <InputNumber min={0} />
        </Form.Item>
      </Card>
    </Card>
  );
};

const CacheAndWafSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  return (
    <Card title={intl.formatMessage({ id: "clusterSettings.cacheWaf" })} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item label={intl.formatMessage({ id: "clusterFeatures.httpCachePolicy" })} name="httpCachePolicyId">
        <CachePolicySelector />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "clusterFeatures.httpFirewallPolicy" })} name="httpFirewallPolicyId">
        <WafPolicySelector />
      </Form.Item>

      <Divider />
      <UAMSettings form={form} />
      <Divider />
      <CCSettings form={form} />
      <Divider />
      <DDoSSettings form={form} />
    </Card>
  );
};

// const WafActionsSettings = () => <div style={{ padding: 20 }}>TODO: WAF动作设置</div>;

const WebPSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const isOn = Form.useWatch(["webpPolicy", "isOn"], form);
  return (
    <Card title={intl.formatMessage({ id: "clusterFeatures.webp" })} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={intl.formatMessage({ id: "clusterFeatures.webpEnable" })}
        name={["webpPolicy", "isOn"]}
        valuePropName="checked"
        help={intl.formatMessage({ id: "clusterFeatures.webpEnableHelp" })}
      >
        <Switch />
      </Form.Item>
      <div hidden={!isOn}>
        <Form.Item
          label={intl.formatMessage({ id: "clusterFeatures.quality" })}
          name={["webpPolicy", "quality"]}
          help={intl.formatMessage({ id: "clusterFeatures.qualityHelp" })}
        >
          <CompactField addonAfter="%">
            <InputNumber min={0} max={100} />
          </CompactField>
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterFeatures.requireCache" })}
          name={["webpPolicy", "requireCache"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "clusterFeatures.requireCacheHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterFeatures.minSize" })}
          name={["webpPolicy", "minLength"]}
          help={intl.formatMessage({ id: "clusterFeatures.minSizeHelp" })}
        >
          <SizeCapacityInput />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterFeatures.maxSize" })}
          name={["webpPolicy", "maxLength"]}
          help={intl.formatMessage({ id: "clusterFeatures.maxSizeHelp" })}
        >
          <SizeCapacityInput />
        </Form.Item>
      </div>
    </Card>
  );
};

const UAMSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `clusterProtection.${id}` });
  const isOn = Form.useWatch(["uamPolicy", "isOn"], form);
  return (
    <Card title={text("uam")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item label={text("uamEnable")} name={["uamPolicy", "isOn"]} valuePropName="checked" help={text("uamEnableHelp")}>
        <Switch />
      </Form.Item>
      <div hidden={!isOn}>
        <Form.Item label={text("keyLife")} name={["uamPolicy", "keyLife"]} help={text("keyLifeHelp")}>
          <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
            <InputNumber min={0} />
          </CompactField>
        </Form.Item>
        <Form.Item label={text("blockTime")} name={["uamPolicy", "blockSeconds"]} help={text("blockTimeHelp")}>
          <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
            <InputNumber min={0} />
          </CompactField>
        </Form.Item>
        <Form.Item label={text("maxFails")} name={["uamPolicy", "maxFails"]} help={text("maxFailsHelp")}>
          <CompactField addonAfter={text("times")}>
            <InputNumber min={0} />
          </CompactField>
        </Form.Item>
        <Form.Item label={text("pageTitle")} name={["uamPolicy", "uiTitle"]} help={text("pageTitleHelp")}>
          <Input />
        </Form.Item>
        <Form.Item
          label={text("pageBody")}
          name={["uamPolicy", "uiBody"]}
          help={
            <span>
              {intl.formatMessage(
                { id: "clusterProtection.pageBodyHelp" },
                {
                  host: <code>{"${host}"}</code>,
                  product: <code>{"${product.name}"}</code>,
                  counter: <code>{'<span class="ui-counter">5</span>'}</code>,
                },
              )}
            </span>
          }
        >
          <Input.TextArea rows={8} />
        </Form.Item>
        <Form.Item label={text("searchEngines")} name={["uamPolicy", "allowSearchEngines"]} valuePropName="checked" help={text("searchEnginesHelp")}>
          <Switch />
        </Form.Item>
        <Form.Item label={text("spiders")} name={["uamPolicy", "denySpiders"]} valuePropName="checked" help={text("spidersHelp")}>
          <Switch />
        </Form.Item>
        <Form.Item label={text("subdomains")} name={["uamPolicy", "includeSubdomains"]} valuePropName="checked" help={text("subdomainsHelp")}>
          <Switch />
        </Form.Item>
        <Form.Item label={text("scope")} name={["uamPolicy", "firewall", "scope"]} help={<div>{text("scopeHelp")}</div>}>
          <Select
            options={[
              { label: text("allSites"), value: "global" },
              { label: text("currentSite"), value: "service" },
            ]}
          />
        </Form.Item>
      </div>
    </Card>
  );
};

const CCSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `clusterProtection.${id}` });
  const isOn = Form.useWatch(["httpCCPolicy", "isOn"], form);
  return (
    <Card title={text("cc")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item label={text("ccEnable")} name={["httpCCPolicy", "isOn"]} valuePropName="checked" help={text("ccEnableHelp")}>
        <Switch />
      </Form.Item>
      <div hidden={!isOn}>
        <Form.List name={["httpCCPolicy", "thresholds"]}>
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...restField }, index) => (
                <Card
                  size="small"
                  variant="borderless"
                  styles={cardStyles}
                  title={intl.formatMessage({ id: "clusterProtection.numberedThreshold" }, { number: index + 1 })}
                  key={key}
                  style={{ marginBottom: 16 }}
                  extra={
                    <Button danger size="small" onClick={() => remove(name)}>
                      {intl.formatMessage({ id: "common.delete" })}
                    </Button>
                  }
                >
                  <Form.Item {...restField} label={text("period")} name={[name, "periodSeconds"]} help={text("defaultZero")}>
                    <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
                      <InputNumber min={0} />
                    </CompactField>
                  </Form.Item>
                  <Form.Item {...restField} label={text("maxRequests")} name={[name, "maxRequests"]} help={text("defaultZero")}>
                    <InputNumber min={0} />
                  </Form.Item>
                  <Form.Item {...restField} label={text("blockTime")} name={[name, "blockSeconds"]} help={text("defaultZero")}>
                    <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
                      <InputNumber min={0} />
                    </CompactField>
                  </Form.Item>
                </Card>
              ))}
              <Form.Item label={text("threshold")}>
                <Button type="dashed" onClick={() => add()} block>
                  {text("addThreshold")}
                </Button>
              </Form.Item>
            </>
          )}
        </Form.List>

        <Form.Item label={text("ipConnections")} name={["httpCCPolicy", "maxConnectionsPerIP"]} help={text("defaultZero")}>
          <InputNumber min={0} />
        </Form.Item>

        <Card variant="borderless" size="small" styles={cardStyles} title={text("redirectCheck")} style={{ marginBottom: 16 }}>
          <Form.Item label={text("redirectPath")} name={["httpCCPolicy", "redirectsChecking", "validatePath"]} help={text("redirectPathHelp")}>
            <Input />
          </Form.Item>
          <Form.Item label={text("redirectPeriod")} name={["httpCCPolicy", "redirectsChecking", "durationSeconds"]} help={text("defaultZero")}>
            <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
              <InputNumber min={0} />
            </CompactField>
          </Form.Item>
          <Form.Item label={text("redirectMax")} name={["httpCCPolicy", "redirectsChecking", "maxRedirects"]} help={text("defaultZero")}>
            <InputNumber min={0} />
          </Form.Item>
          <Form.Item label={text("redirectBlock")} name={["httpCCPolicy", "redirectsChecking", "blockSeconds"]} help={text("defaultZero")}>
            <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
              <InputNumber min={0} />
            </CompactField>
          </Form.Item>
        </Card>

        <Form.Item label={text("scope")} name={["httpCCPolicy", "firewall", "scope"]} help={<div>{text("scopeHelp")}</div>}>
          <Select
            options={[
              { label: text("allSites"), value: "global" },
              { label: text("currentSite"), value: "service" },
            ]}
          />
        </Form.Item>
      </div>
    </Card>
  );
};

// const HTTPPagesSettings = () => {
//   return (
//     <Card title="自定义页面" variant="borderless" size="small" styles={cardStyles}>
//       <Form.Item label="启用" name={["httpPagesPolicy", "isOn"]} valuePropName="checked">
//         <Switch />
//       </Form.Item>
//       <div style={{ color: "#999" }}>页面列表配置待实现</div>
//     </Card>
//   );
// };

const HTTP3Settings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const isOn = Form.useWatch(["http3Policy", "isOn"], form);
  return (
    <Card title="HTTP/3" variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={intl.formatMessage({ id: "clusterFeatures.http3Enable" })}
        name={["http3Policy", "isOn"]}
        valuePropName="checked"
        help={intl.formatMessage({ id: "clusterFeatures.http3EnableHelp" })}
      >
        <Switch />
      </Form.Item>
      <div hidden={!isOn}>
        <Form.Item
          label={intl.formatMessage({ id: "clusterFeatures.udpPort" })}
          name={["http3Policy", "port"]}
          help={intl.formatMessage({ id: "clusterFeatures.udpPortHelp" })}
        >
          <InputNumber min={1} max={1024} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "clusterFeatures.mobile" })}
          name={["http3Policy", "supportMobileBrowsers"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "clusterFeatures.mobileHelp" })}
        >
          <Switch />
        </Form.Item>
      </div>
    </Card>
  );
};

const WebPAndHTTP3Settings = ({ form }: { form: FormInstance }) => {
  return (
    <>
      <WebPSettings form={form} />
      <Divider />
      <HTTP3Settings form={form} />
    </>
  );
};

// const MetricItemsSettings = () => <div style={{ padding: 20 }}>TODO: 统计指标设置</div>;

const DDoSSettings = ({ form }: { form: FormInstance }) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const isOn = Form.useWatch(["ddosProtection", "tcp", "isOn"], form);
  return (
    <Card title={text("clusterSettings.ddos")} variant="borderless" size="small" styles={cardStyles}>
      <div style={{ color: "#999", marginBottom: 16 }}>{text("clusterFeatures.ddosNotice")}</div>
      <Card title={text("clusterFeatures.tcpSettings")} variant="borderless" size="small" styles={cardStyles}>
        <Form.Item label={text("clusterFeatures.ddosEnable")} name={["ddosProtection", "tcp", "isOn"]} valuePropName="checked">
          <Switch />
        </Form.Item>
        <div hidden={!isOn}>
          <Form.Item
            label={text("clusterFeatures.nodeConnections")}
            name={["ddosProtection", "tcp", "maxConnections"]}
            help={text("clusterFeatures.nodeConnectionsHelp")}
          >
            <InputNumber min={0} />
          </Form.Item>
          <Form.Item
            label={text("clusterFeatures.ipConnections")}
            name={["ddosProtection", "tcp", "maxConnectionsPerIP"]}
            help={text("clusterFeatures.ipConnectionsHelp")}
          >
            <InputNumber min={0} />
          </Form.Item>

          <Form.Item label={text("clusterFeatures.minuteRate")} style={{ marginBottom: 0 }}>
            <Form.Item
              name={["ddosProtection", "tcp", "newConnectionsMinutelyRate"]}
              style={{ display: "inline-block", width: "calc(50% - 12px)" }}
              help={text("clusterFeatures.minuteRateHelp")}
            >
              <CompactField addonAfter={text("clusterFeatures.connectionsPerMinute")} block>
                <InputNumber min={0} style={{ width: "100%" }} />
              </CompactField>
            </Form.Item>
            <span style={{ display: "inline-block", width: "24px", lineHeight: "32px", textAlign: "center" }}>{text("clusterFeatures.block")}</span>
            <Form.Item
              name={["ddosProtection", "tcp", "newConnectionsMinutelyRateBlockTimeout"]}
              style={{ display: "inline-block", width: "calc(50% - 12px)" }}
              help={text("clusterFeatures.blockTime")}
            >
              <CompactField addonAfter={text("shared.seconds")} block>
                <InputNumber min={0} style={{ width: "100%" }} />
              </CompactField>
            </Form.Item>
          </Form.Item>

          <Form.Item label={text("clusterFeatures.secondRate")} style={{ marginBottom: 0 }}>
            <Form.Item
              name={["ddosProtection", "tcp", "newConnectionsSecondlyRate"]}
              style={{ display: "inline-block", width: "calc(50% - 12px)" }}
              help={text("clusterFeatures.secondRateHelp")}
            >
              <CompactField addonAfter={text("clusterFeatures.connectionsPerSecond")} block>
                <InputNumber min={0} style={{ width: "100%" }} />
              </CompactField>
            </Form.Item>
            <span style={{ display: "inline-block", width: "24px", lineHeight: "32px", textAlign: "center" }}>{text("clusterFeatures.block")}</span>
            <Form.Item
              name={["ddosProtection", "tcp", "newConnectionsSecondlyRateBlockTimeout"]}
              style={{ display: "inline-block", width: "calc(50% - 12px)" }}
              help={text("clusterFeatures.blockTime")}
            >
              <CompactField addonAfter={text("shared.seconds")} block>
                <InputNumber min={0} style={{ width: "100%" }} />
              </CompactField>
            </Form.Item>
          </Form.Item>
        </div>
      </Card>
    </Card>
  );
};

// const ThresholdSettings = () => <div style={{ padding: 20 }}>TODO: 阈值设置</div>;

// const MessageSettings = () => <div style={{ padding: 20 }}>TODO: 消息通知设置</div>;

// const TOASettings = ({ form }: { form: FormInstance }) => {
//   const isOn = Form.useWatch(['toa', 'isOn'], form);
//   return (
//     <Card title="TOA设置" variant="borderless" size="small" styles={cardStyles}>
//       <Form.Item label="启用TOA" name={['toa', 'isOn']} valuePropName="checked">
//         <Switch />
//       </Form.Item>
//       {isOn && (
//         <>
//           <Form.Item label="调试模式" name={['toa', 'debug']} valuePropName="checked">
//             <Switch />
//           </Form.Item>
//           <Form.Item label="自动配置" name={['toa', 'autoSetup']} valuePropName="checked">
//             <Switch />
//           </Form.Item>
//           <Form.Item label="本地端口范围" style={{ marginBottom: 0 }}>
//             <Form.Item name={['toa', 'minLocalPort']} style={{ display: 'inline-block', width: 'calc(50% - 8px)' }}>
//               <InputNumber placeholder="Min" style={{ width: '100%' }} />
//             </Form.Item>
//             <span style={{ display: 'inline-block', width: '16px', textAlign: 'center' }}>-</span>
//             <Form.Item name={['toa', 'maxLocalPort']} style={{ display: 'inline-block', width: 'calc(50% - 8px)' }}>
//               <InputNumber placeholder="Max" style={{ width: '100%' }} />
//             </Form.Item>
//           </Form.Item>
//         </>
//       )}
//     </Card>
//   );
// };

export default function ClusterSettings() {
  const intl = useIntl();
  const navigate = useNavigate();
  const { clusterId } = useParams();
  const location = useLocation();

  const query = useQuery<FindEnabledNodeClusterResponse>({
    queryKey: clusterQueryKeys.settings(clusterId),
    queryFn: () => getClusterSettings(clusterId),
    enabled: Boolean(clusterId),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;
  const pageContainerLoading = loading && !data;
  const [form] = Form.useForm();
  const { message: messageApi } = App.useApp();

  const [activeTab, setActiveTab] = useState("basic");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (data) {
      form.resetFields();
    }
  }, [data, form]);

  const handleSave = async (values: NodeCluster) => {
    const nodeCluster = normalizeEmptyRootObjectsForSubmit(values);

    setSubmitting(true);
    try {
      await request(`/api/cluster/${data?.nodeCluster?.id}`, {
        method: "PUT",
        data: {
          nodeCluster,
        },
      });
      messageApi.success(intl.formatMessage({ id: "common.saveSucceeded" }));
      navigate("/clusters");
    } catch (error) {
      console.error(error);
      messageApi.error(formatErrorMessage("保存失败", error));
    } finally {
      setSubmitting(false);
    }
  };

  if (!data) {
    return <Card loading />;
  }

  const itemChildren = {
    basic: <BasicSettings />,
    dns: <DNSSettings data={data} />,
    health: <HealthCheckSettings form={form} healthCheck={data.nodeCluster?.healthCheck} />,
    global: <GlobalServerSettings form={form} />,
    "cache-waf": <CacheAndWafSettings form={form} />,
    "webp-http3": <WebPAndHTTP3Settings form={form} />,
    schedule: <ScheduleSettingsPanel scope="cluster" clusterId={clusterId!} />,
    threshold: <ThresholdSettingsPanel scope="cluster" clusterId={clusterId!} />,
    msg: <ClusterMessageSettingsPanel clusterId={clusterId!} />,
  } as const;
  const activeTabConfig = findSettingsTabByKey(clusterSettingsTabItems, activeTab);
  const items = clusterSettingsTabItems.map((item) => ({
    key: item.key,
    label: intl.formatMessage({
      id: (
        {
          basic: "clusterSettings.basic",
          dns: "clusterSettings.dns",
          health: "clusterSettings.health",
          global: "clusterSettings.global",
          "cache-waf": "clusterSettings.cacheWaf",
          "webp-http3": "clusterSettings.advanced",
          schedule: "clusterSettings.schedule",
          threshold: "clusterSettings.threshold",
          msg: "clusterSettings.messages",
        } as Record<string, string>
      )[item.key],
      defaultMessage: item.label,
    }),
    forceRender: shouldForceRenderSettingsTab(item),
    children: itemChildren[item.key as keyof typeof itemChildren],
  }));

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: data?.nodeCluster?.name,
        fallbackEntityLabel: intl.formatMessage({ id: "entity.cluster" }),
        tabList: getClusterTabList(clusterId!),
      })}
      header={{ title: data?.nodeCluster?.name || intl.formatMessage({ id: "page.clusterSettings" }) }}
      tabList={getClusterTabList(clusterId!)}
      tabActiveKey={location.pathname}
      loading={pageContainerLoading}
      onTabChange={(key) => navigate(key)}
    >
      <Card style={{ marginBottom: "80px" }}>
        {loading ? (
          <Spin size="large" />
        ) : (
          <Form
            form={form}
            name="clusterSettings"
            initialValues={data?.nodeCluster}
            onFinish={handleSave}
            labelCol={{ span: 4 }}
            wrapperCol={{ span: 14 }}
            layout="horizontal"
          >
            <Form.Item name="id" hidden>
              <Input />
            </Form.Item>

            <Tabs activeKey={activeTab} onChange={setActiveTab} items={items} tabPlacement="top" />

            {!activeTabConfig?.independent ? (
              <FooterToolbar>
                <Button onClick={() => form.resetFields()}>{intl.formatMessage({ id: "waf.reset" })}</Button>
                <Button type="primary" onClick={() => form.submit()} loading={submitting}>
                  {intl.formatMessage({ id: "common.save" })}
                </Button>
              </FooterToolbar>
            ) : null}
          </Form>
        )}
      </Card>
    </PageContainer>
  );
}
