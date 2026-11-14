import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl, useNavigate, useParams } from "@umijs/max";
import { serverQueryKeys } from "@/queries/keys";
import { getWafPolicySettings } from "@/services/servers";
import type { FindEnabledHTTPFirewallPolicyResponse } from "@/pb/service_http_firewall_policy_pb";
import { App, Form, Input, Tabs, Card, Button, Switch, Collapse, InputNumber, Radio, type FormInstance } from "antd";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { FirewallGroupsInput } from "@/components/WafFormInput";
import WafRegionFormInput from "@/components/WafRegionFormInput";
import WafIPListsForm from "./_shared/WafIPListsForm";
import { useEffect, useState } from "react";
import type { HTTPFirewallPolicy } from "@/pb/models/model_http_firewall_pb";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import WafActionOptionsForm from "./_shared/WafActionOptionsForm";
import { buildWafPolicySettingsValues } from "./_shared/wafPolicySettings";

const { TextArea } = Input;
const { Panel } = Collapse;

function WafBasicInfoForm({ form }: { form: FormInstance }) {
  const intl = useIntl();
  const mode = Form.useWatch("mode", form);

  const modeHelp =
    {
      defend: intl.formatMessage({ id: "waf.defendHelp" }),
      observe: intl.formatMessage({ id: "waf.observeHelp" }),
      bypass: intl.formatMessage({ id: "waf.bypassHelp" }),
    }[mode as string] || "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* 1. Basic Settings (基础设置) */}
      <Card title={intl.formatMessage({ id: "waf.basicSettings" })} size="small" variant="borderless">
        <Form.Item
          label={intl.formatMessage({ id: "waf.policyName" })}
          name="name"
          rules={[{ required: true, message: intl.formatMessage({ id: "waf.enterPolicyName" }) }]}
        >
          <Input placeholder={intl.formatMessage({ id: "waf.policyPlaceholder" })} maxLength={100} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "waf.mode" })}
          name="mode"
          rules={[{ required: true, message: intl.formatMessage({ id: "waf.chooseMode" }) }]}
          help={modeHelp}
        >
          <Radio.Group>
            <Radio value="defend">{intl.formatMessage({ id: "waf.defend" })}</Radio>
            <Radio value="observe">{intl.formatMessage({ id: "waf.observe" })}</Radio>
            <Radio value="bypass">{intl.formatMessage({ id: "waf.bypass" })}</Radio>
          </Radio.Group>
        </Form.Item>
      </Card>

      {/* 2. Action Configuration (动作配置) */}
      <Card title={intl.formatMessage({ id: "waf.actionConfig" })} size="small" variant="borderless">
        <WafActionOptionsForm form={form} />
      </Card>

      {/* 3. Log Configuration (日志配置) */}
      <Card title={intl.formatMessage({ id: "waf.logConfig" })} size="small" variant="borderless">
        <Form.Item
          label={intl.formatMessage({ id: "waf.logAccess" })}
          name={["log", "isOn"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "waf.logAccessHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "waf.logBody" })}
          name={["log", "requestBody"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "waf.logBodyHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "waf.logRegion" })}
          name={["log", "regionDenying"]}
          valuePropName="checked"
          help={intl.formatMessage({ id: "waf.logRegionHelp" })}
        >
          <Switch />
        </Form.Item>
      </Card>

      {/* 4. Region Block Settings (区域封禁设置) */}
      <Card title={intl.formatMessage({ id: "waf.regionConfig" })} size="small" variant="borderless">
        <Form.Item
          label={intl.formatMessage({ id: "waf.countryBlockPage" })}
          name="denyCountryHTML"
          help={intl.formatMessage({ id: "waf.blockPageHelp" })}
        >
          <TextArea rows={4} placeholder="Default: Access Denied" />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "waf.provinceBlockPage" })}
          name="denyProvinceHTML"
          help={intl.formatMessage({ id: "waf.blockPageHelp" })}
        >
          <TextArea rows={4} placeholder="Default: Access Denied" />
        </Form.Item>
      </Card>

      {/* 5. General Configuration (基本配置) */}
      <Card title={intl.formatMessage({ id: "waf.generalConfig" })} size="small" variant="borderless">
        <Form.Item label={intl.formatMessage({ id: "waf.enablePolicy" })} name="isOn" valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "waf.localFirewall" })}
          name="useLocalFirewall"
          valuePropName="checked"
          help={intl.formatMessage({ id: "waf.localFirewallHelp" })}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "waf.maxBodySize" })}
          name="maxRequestBodySize"
          help={intl.formatMessage({ id: "waf.maxBodyHelp" })}
        >
          <InputNumber style={{ width: "100%" }} min={0} placeholder={intl.formatMessage({ id: "waf.defaultBodySize" })} />
        </Form.Item>
        <Form.Item label={intl.formatMessage({ id: "waf.description" })} name="description">
          <TextArea rows={2} />
        </Form.Item>

        <Collapse ghost>
          <Panel header={intl.formatMessage({ id: "waf.synFlood" })} key="synflood">
            <Form.Item label={intl.formatMessage({ id: "waf.enable" })} name={["synFlood", "isOn"]} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item label={intl.formatMessage({ id: "waf.minAttempts" })} name={["synFlood", "minAttempts"]} initialValue={10}>
              <InputNumber min={1} />
            </Form.Item>
            <Form.Item label={intl.formatMessage({ id: "waf.blockTimeout" })} name={["synFlood", "timeoutSeconds"]} initialValue={60}>
              <InputNumber min={1} />
            </Form.Item>
            <Form.Item label={intl.formatMessage({ id: "waf.ignoreLocalIp" })} name={["synFlood", "ignoreLocal"]} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Panel>
        </Collapse>
      </Card>
    </div>
  );
}

// WAF 策略
export default function WafPolicySettings() {
  const intl = useIntl();
  const { message } = App.useApp();
  const { policyId } = useParams<{ policyId: string }>();
  const query = useQuery<FindEnabledHTTPFirewallPolicyResponse>({
    queryKey: serverQueryKeys.wafPolicyDetail(policyId),
    queryFn: () => getWafPolicySettings(policyId),
    enabled: Boolean(policyId),
  });
  const data = query.data;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pageContainerLoading = query.isPending && !query.data;

  const [form] = Form.useForm();
  const [submiting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!data?.httpFirewallPolicy) return;

    form.resetFields();
    form.setFieldsValue(buildWafPolicySettingsValues(data.httpFirewallPolicy));
  }, [data, form]);

  const onFinish = async () => {
    try {
      setSubmitting(true);
      const wafPolicy: HTTPFirewallPolicy = form.getFieldsValue(true);
      await request(`/api/waf/policy/${policyId}`, { method: "PUT", data: { httpFirewallPolicy: wafPolicy }, skipErrorHandler: true });
      await queryClient.invalidateQueries({ queryKey: serverQueryKeys.wafPoliciesBase() });
      navigate("/servers/waf/policies"); // 保存成功后跳转回列表页
    } catch (error) {
      console.error("Failed to save WAF policy settings:", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "waf.saveFailed" }), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: getCurrentBreadcrumbPathname(),
        entityName: data?.httpFirewallPolicy?.name,
        fallbackEntityLabel: intl.formatMessage({ id: "waf.policy" }),
      })}
      header={{ title: data?.httpFirewallPolicy?.name || intl.formatMessage({ id: "waf.policySettings" }) }}
      loading={pageContainerLoading}
    >
      <Card>
        <Form
          form={form}
          name="wafPolicySettings"
          initialValues={data?.httpFirewallPolicy ? buildWafPolicySettingsValues(data.httpFirewallPolicy) : undefined}
          onFinish={onFinish}
          labelCol={{ span: 4 }}
          wrapperCol={{ span: 14 }}
        >
          <Form.Item name="id" hidden>
            <Input />
          </Form.Item>
          <Tabs
            items={[
              {
                key: "basic",
                label: intl.formatMessage({ id: "waf.basicInfo" }),
                forceRender: true,
                children: <WafBasicInfoForm form={form} />,
              },
              {
                key: "inbound",
                label: intl.formatMessage({ id: "waf.inbound" }),
                forceRender: true,
                children: (
                  <>
                    <Form.Item name={["inbound", "groups"]} noStyle>
                      <FirewallGroupsInput />
                    </Form.Item>
                  </>
                ),
              },
              {
                key: "outbound",
                label: intl.formatMessage({ id: "waf.outbound" }),
                forceRender: true,
                children: (
                  <>
                    <Form.Item name={["outbound", "groups"]} noStyle>
                      <FirewallGroupsInput />
                    </Form.Item>
                  </>
                ),
              },
              {
                key: "region",
                label: intl.formatMessage({ id: "waf.region" }),
                forceRender: true,
                children: (
                  <Form.Item name={["inbound", "region"]} noStyle>
                    <WafRegionFormInput />
                  </Form.Item>
                ),
              },
              {
                key: "allowList",
                label: intl.formatMessage({ id: "waf.allowList" }),
                forceRender: true,
                children: <WafIPListsForm type="white" form={form} lists={data?.publicIPLists ?? []} />,
              },
              {
                key: "denyList",
                label: intl.formatMessage({ id: "waf.denyList" }),
                forceRender: true,
                children: <WafIPListsForm type="black" form={form} lists={data?.publicIPLists ?? []} />,
              },
            ]}
          />

          {/* 底部固定操作栏 */}
          <FooterToolbar>
            <Button
              onClick={() => {
                form.resetFields();
                if (data?.httpFirewallPolicy) form.setFieldsValue(buildWafPolicySettingsValues(data.httpFirewallPolicy));
              }}
            >
              {intl.formatMessage({ id: "waf.reset" })}
            </Button>
            <Button type="primary" onClick={() => form.submit()} loading={submiting}>
              {intl.formatMessage({ id: "waf.save" })}
            </Button>
          </FooterToolbar>
        </Form>
      </Card>
    </PageContainer>
  );
}
