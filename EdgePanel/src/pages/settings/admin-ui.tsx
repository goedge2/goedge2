import { useState, useEffect } from "react";
import { Card, Form, Input, InputNumber, Select, Switch, Button, message } from "antd";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl, useLocation, useNavigate } from "@umijs/max";
import { TimeZoneSelector } from "@/components/SharedInput";
import FileUploadInput from "@/components/FileUploadInput";
import { settingQueryKeys, shellQueryKeys } from "@/queries/keys";
import { readAdminUIConfig } from "@/services/settings";
import { useSettingTabs } from "./_shared/useSettingTabs";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const CODE = "adminUIConfig";

interface AdminUIConfigData {
  productName?: string;
  adminSystemName?: string;
  showOpenSourceInfo?: boolean;
  showVersion?: boolean;
  version?: string;
  showFinance?: boolean;
  faviconFileId?: number;
  logoFileId?: number;
  defaultPageSize?: number;
  timeZone?: string;
  dnsResolver?: {
    type?: string;
  };
}

const AdminUIConfig = () => {
  const intl = useIntl();
  const settingTabList = useSettingTabs();
  const [form] = Form.useForm<AdminUIConfigData>();
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery<{ valueJSON?: string }>({
    queryKey: settingQueryKeys.adminUI(),
    queryFn: readAdminUIConfig,
  });
  const data = query.data;
  const pageContainerLoading = query.isPending && !query.data;

  useEffect(() => {
    if (data?.valueJSON) {
      form.setFieldsValue(JSON.parse(data.valueJSON) as AdminUIConfigData);
    }
  }, [data, form]);

  const onFinish = async (values: AdminUIConfigData) => {
    setSubmitting(true);
    try {
      await request(`/api/sys/settings/${CODE}`, {
        method: "PUT",
        data: {
          code: CODE,
          valueJSON: JSON.stringify(values),
        },
      });
      await queryClient.invalidateQueries({ queryKey: shellQueryKeys.uiConfig() });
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
      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Card title={intl.formatMessage({ id: "settings.ui" })} style={{ marginBottom: 16 }}>
          <Form.Item
            name="productName"
            label={intl.formatMessage({ id: "settings.productName" })}
            help={intl.formatMessage({ id: "settings.productNameHelp" }, { productName: "${product.name}" })}
          >
            <Input maxLength={100} placeholder={intl.formatMessage({ id: "settings.enterProductName" })} />
          </Form.Item>

          <Form.Item
            name="adminSystemName"
            label={intl.formatMessage({ id: "settings.adminSystemName" })}
            help={intl.formatMessage({ id: "settings.adminSystemNameHelp" })}
          >
            <Input maxLength={100} placeholder={intl.formatMessage({ id: "settings.enterAdminSystemName" })} />
          </Form.Item>

          <Form.Item name="showOpenSourceInfo" hidden label={intl.formatMessage({ id: "settings.showOpenSource" })} valuePropName="checked">
            <Switch />
          </Form.Item>

          <Form.Item
            name="showVersion"
            hidden
            label={intl.formatMessage({ id: "settings.showVersion" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.showVersionHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="version"
            hidden
            label={intl.formatMessage({ id: "settings.customVersion" })}
            help={intl.formatMessage({ id: "settings.customVersionHelp" })}
          >
            <Input maxLength={100} placeholder={intl.formatMessage({ id: "settings.defaultVersion" })} />
          </Form.Item>

          <Form.Item
            name="showFinance"
            hidden
            label={intl.formatMessage({ id: "settings.showFinance" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.showFinanceHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item name="faviconFileId" label={intl.formatMessage({ id: "settings.favicon" })}>
            <FileUploadInput accept="image/x-icon,image/png,image/svg+xml,image/ico" hint={intl.formatMessage({ id: "settings.uploadIcon" })} />
          </Form.Item>

          <Form.Item name="logoFileId" label="Logo">
            <FileUploadInput accept="image/*" hint={intl.formatMessage({ id: "settings.uploadLogo" })} />
          </Form.Item>
        </Card>

        <Card title={intl.formatMessage({ id: "settings.other" })} style={{ marginBottom: 16 }}>
          <Form.Item
            name="defaultPageSize"
            label={intl.formatMessage({ id: "settings.pageSize" })}
            help={intl.formatMessage({ id: "settings.pageSizeHelp" })}
          >
            <InputNumber min={1} max={100} style={{ width: 120 }} placeholder={intl.formatMessage({ id: "settings.defaultPageSize" })} />
          </Form.Item>

          <Form.Item
            name="timeZone"
            label={intl.formatMessage({ id: "settings.timeZone" })}
            help={intl.formatMessage({ id: "settings.adminTimeZoneHelp" })}
          >
            <TimeZoneSelector />
          </Form.Item>

          <Form.Item
            name={["dnsResolver", "type"]}
            label={intl.formatMessage({ id: "settings.dnsResolver" })}
            help={intl.formatMessage({ id: "settings.adminDnsHelp" })}
          >
            <Select
              style={{ width: 160 }}
              options={[
                { label: intl.formatMessage({ id: "common.default" }), value: "default" },
                { label: "CGO", value: "cgo" },
                { label: intl.formatMessage({ id: "settings.goNative" }), value: "goNative" },
              ]}
            />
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

export default AdminUIConfig;
