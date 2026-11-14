import { useState, useEffect } from "react";
import { Alert, Card, Form, Input, Select, Switch, Button, message } from "antd";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { request, useIntl, useLocation, useNavigate } from "@umijs/max";
import { MultiLineArrayTextArea } from "@/components/MultiLineArrayTextArea";
import { CountryIdsInput, ProvinceIdsInput } from "@/components/WafRegionFormInput";
import { settingQueryKeys } from "@/queries/keys";
import { readAdminSecurityConfig } from "@/services/settings";
import { useSettingTabs } from "./_shared/useSettingTabs";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const CODE = "adminSecurityConfig";

interface SecurityConfigData {
  frame?: string;
  allowIPs?: string[];
  allowLocal?: boolean;
  allowRememberLogin?: boolean;
  clientIPHeaderNames?: string;
  clientIPHeaderOnly?: boolean;
  denySearchEngines?: boolean;
  denySpiders?: boolean;
  allowDomains?: string[];
  checkClientFingerprint?: boolean;
  checkClientRegion?: boolean;
  allowCountryIds?: number[];
  allowProvinceIds?: number[];
}

const SecurityConfig = () => {
  const intl = useIntl();
  const settingTabList = useSettingTabs();
  const [form] = Form.useForm<SecurityConfigData>();
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery<{ valueJSON?: string }>({
    queryKey: settingQueryKeys.security(),
    queryFn: readAdminSecurityConfig,
  });
  const data = query.data;
  const pageContainerLoading = query.isPending && !query.data;

  const clientIPHeaderNames = Form.useWatch("clientIPHeaderNames", form);

  useEffect(() => {
    if (data?.valueJSON) {
      form.setFieldsValue(JSON.parse(data.valueJSON) as SecurityConfigData);
    }
  }, [data, form]);

  const onFinish = async (values: SecurityConfigData) => {
    setSubmitting(true);
    try {
      await request(`/api/sys/settings/${CODE}`, {
        method: "PUT",
        data: {
          code: CODE,
          valueJSON: JSON.stringify(values),
        },
      });
      message.success(intl.formatMessage({ id: "common.saveSucceeded" }));
    } catch (err) {
      console.error("保存失败:", err);
      message.error(formatErrorMessage("保存失败", err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        tabList: settingTabList,
      })}
      header={{ title: intl.formatMessage({ id: "settings.system" }) }}
      loading={pageContainerLoading}
      tabList={settingTabList}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
    >
      <Alert title={intl.formatMessage({ id: "settings.securityScope" })} type="info" showIcon style={{ marginBottom: 16 }} />

      <Form form={form} layout="vertical" onFinish={onFinish}>
        {/* 安全设置 */}
        <Card title={intl.formatMessage({ id: "settings.security" })} style={{ marginBottom: 16 }}>
          <Form.Item name="frame" label={intl.formatMessage({ id: "settings.frame" })} help={intl.formatMessage({ id: "settings.frameHelp" })}>
            <Select
              style={{ width: 200 }}
              options={[
                { label: intl.formatMessage({ id: "settings.unrestricted" }), value: "" },
                { label: intl.formatMessage({ id: "settings.sameOrigin" }), value: "SAMEORIGIN" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="allowCountryIds"
            label={intl.formatMessage({ id: "settings.allowedCountries" })}
            help={intl.formatMessage({ id: "settings.allowedCountriesHelp" })}
          >
            <CountryIdsInput />
          </Form.Item>

          <Form.Item
            name="allowProvinceIds"
            label={intl.formatMessage({ id: "settings.allowedProvinces" })}
            help={intl.formatMessage({ id: "settings.allowedProvincesHelp" })}
          >
            <ProvinceIdsInput />
          </Form.Item>

          <Form.Item
            name="allowIPs"
            label={intl.formatMessage({ id: "settings.allowedIPs" })}
            help={intl.formatMessage({ id: "settings.allowedIPsHelp" })}
          >
            <MultiLineArrayTextArea rows={4} placeholder={intl.formatMessage({ id: "settings.allowedIPsPlaceholder" })} />
          </Form.Item>

          <Form.Item
            name="allowLocal"
            label={intl.formatMessage({ id: "settings.allowLocal" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.allowLocalHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="allowRememberLogin"
            label={intl.formatMessage({ id: "settings.allowRememberLogin" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.allowRememberLoginHelp" })}
          >
            <Switch />
          </Form.Item>
        </Card>

        {/* 更多选项 */}
        <Card title={intl.formatMessage({ id: "settings.more" })} style={{ marginBottom: 16 }}>
          <Form.Item
            name="clientIPHeaderNames"
            label={intl.formatMessage({ id: "settings.clientIPHeaders" })}
            help={intl.formatMessage({ id: "settings.clientIPHeadersHelp" })}
          >
            <Input placeholder={intl.formatMessage({ id: "settings.clientIPHeadersPlaceholder" })} />
          </Form.Item>

          {clientIPHeaderNames && (
            <Form.Item
              name="clientIPHeaderOnly"
              label={intl.formatMessage({ id: "settings.clientIPHeadersOnly" })}
              valuePropName="checked"
              help={intl.formatMessage({ id: "settings.clientIPHeadersOnlyHelp" })}
            >
              <Switch />
            </Form.Item>
          )}

          <Form.Item
            name="denySearchEngines"
            label={intl.formatMessage({ id: "settings.denySearchEngines" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.denySearchEnginesHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="denySpiders"
            label={intl.formatMessage({ id: "settings.denySpiders" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.denySpidersHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="allowDomains"
            label={intl.formatMessage({ id: "settings.allowedDomains" })}
            help={intl.formatMessage({ id: "settings.allowedDomainsHelp" })}
          >
            <MultiLineArrayTextArea rows={4} placeholder={intl.formatMessage({ id: "settings.allowedDomainsPlaceholder" })} />
          </Form.Item>

          <Form.Item
            name="checkClientFingerprint"
            label={intl.formatMessage({ id: "settings.checkFingerprint" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.checkFingerprintHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="checkClientRegion"
            label={intl.formatMessage({ id: "settings.checkRegion" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.checkRegionHelp" })}
          >
            <Switch />
          </Form.Item>
        </Card>

        <FooterToolbar>
          <Button type="primary" onClick={() => form.submit()} loading={submitting}>
            {intl.formatMessage({ id: "common.save" })}
          </Button>
        </FooterToolbar>
      </Form>
    </PageContainer>
  );
};

export default SecurityConfig;
