import { useState, useEffect } from "react";
import { Card, Form, Input, Select, Switch, Button, message } from "antd";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { request, useIntl, useLocation, useNavigate } from "@umijs/max";
import { TimeZoneSelector } from "@/components/SharedInput";
import FileUploadInput from "@/components/FileUploadInput";
import { settingQueryKeys } from "@/queries/keys";
import { readUserUIConfig } from "@/services/settings";
import { useSettingTabs } from "./_shared/useSettingTabs";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const CODE = "userUIConfig";

interface UserUIConfigData {
  productName?: string;
  userSystemName?: string;
  showVersion?: boolean;
  version?: string;
  faviconFileId?: number;
  logoFileId?: number;
  theme?: {
    backgroundColor?: string;
  };
  showPageFooter?: boolean;
  pageFooterHTML?: string;
  showFinance?: boolean;
  server?: {
    checkCNAME?: boolean;
  };
  showTrafficCharts?: boolean;
  showCacheInfoInTrafficCharts?: boolean;
  showBandwidthCharts?: boolean;
  portal?: {
    isOn?: boolean;
  };
  timeZone?: string;
  dnsResolver?: {
    type?: string;
  };
  clientIPHeaderNames?: string;
  uniqueKey?: string;
}

const UserUIConfig = () => {
  const intl = useIntl();
  const settingTabList = useSettingTabs();
  const [form] = Form.useForm<UserUIConfigData>();
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery<{ valueJSON?: string }>({
    queryKey: settingQueryKeys.userUI(),
    queryFn: readUserUIConfig,
  });
  const data = query.data;
  const pageContainerLoading = query.isPending && !query.data;

  // const showVersion = Form.useWatch("showVersion", form);
  // const showPageFooter = Form.useWatch("showPageFooter", form);
  const clientIPHeaderNames = Form.useWatch("clientIPHeaderNames", form);

  useEffect(() => {
    if (data?.valueJSON) {
      form.setFieldsValue(JSON.parse(data.valueJSON) as UserUIConfigData);
    }
  }, [data, form]);

  const onFinish = async (values: UserUIConfigData) => {
    setSubmitting(true);
    try {
      await request(`/api/sys/settings/${CODE}`, {
        method: "PUT",
        data: {
          code: CODE,
          valueJSON: JSON.stringify(values),
        },
      });
      message.success(intl.formatMessage({ id: "settings.userSaveSucceeded" }));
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
        {/* 用户系统设置 */}
        <Card title={intl.formatMessage({ id: "settings.userUi" })} style={{ marginBottom: 16 }}>
          <Form.Item name="productName" label={intl.formatMessage({ id: "settings.productName" })}>
            <Input maxLength={100} placeholder={intl.formatMessage({ id: "settings.enterProductName" })} />
          </Form.Item>

          <Form.Item name="userSystemName" label={intl.formatMessage({ id: "settings.userSystemName" })}>
            <Input maxLength={100} placeholder={intl.formatMessage({ id: "settings.enterUserSystemName" })} />
          </Form.Item>

          <Form.Item name="faviconFileId" label={intl.formatMessage({ id: "settings.favicon" })}>
            <FileUploadInput accept="image/x-icon,image/png,image/svg+xml,image/ico" hint={intl.formatMessage({ id: "settings.uploadIcon" })} />
          </Form.Item>

          <Form.Item name="logoFileId" label="Logo">
            <FileUploadInput accept="image/*" hint={intl.formatMessage({ id: "settings.uploadLogo" })} />
          </Form.Item>

          {/*<Form.Item name="showVersion" label="显示版本号" valuePropName="checked" help="选中后，表示在系统名称后面加入版本号。">
            <Switch />
          </Form.Item>

          {showVersion && (
            <Form.Item name="version" label="定制版本号" help="定制自己的版本号，留空表示使用系统自带的版本号。">
              <Input maxLength={100} placeholder="留空使用系统自带版本号" />
            </Form.Item>
          )}

          <Form.Item
            name={["theme", "backgroundColor"]}
            label="页面背景颜色"
            help="整个页面框架的背景颜色，留空表示使用默认颜色。填写16进制色值，例如：276AC6"
          >
            <Input maxLength={7} placeholder="16进制色值，例如：276AC6" addonBefore="#" style={{ width: 240 }} />
          </Form.Item>

          <Form.Item name="showPageFooter" label="显示页脚" valuePropName="checked">
            <Switch />
          </Form.Item>

          {showPageFooter && (
            <Form.Item
              name="pageFooterHTML"
              label="自定义页脚HTML"
              help={
                <>
                  类似于：
                  <code>{`<a class="item">内容1</a><a class="item">内容2</a>`}</code>
                </>
              }
            >
              <Input.TextArea rows={3} placeholder="请输入页脚HTML" />
            </Form.Item>
          )}

          <Form.Item name="showFinance" hidden label="显示财务相关功能" valuePropName="checked" help="选中后，表示在菜单中显示财务管理功能。">
            <Switch />
          </Form.Item>*/}
        </Card>

        {/* 网站相关设置 */}
        <Card title={intl.formatMessage({ id: "settings.siteSettings" })} style={{ marginBottom: 16, display: "none" }}>
          <Form.Item
            name={["server", "checkCNAME"]}
            label={intl.formatMessage({ id: "settings.checkCname" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.checkCnameHelp" })}
          >
            <Switch />
          </Form.Item>
        </Card>

        {/* 数据看板设置 */}
        <Card title={intl.formatMessage({ id: "settings.dashboardSettings" })} style={{ marginBottom: 16, display: "none" }}>
          <Form.Item name="showTrafficCharts" label={intl.formatMessage({ id: "settings.showTrafficCharts" })} valuePropName="checked">
            <Switch />
          </Form.Item>

          <Form.Item
            name="showCacheInfoInTrafficCharts"
            label={intl.formatMessage({ id: "settings.showCacheInfo" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "settings.showCacheInfoHelp" })}
          >
            <Switch />
          </Form.Item>

          <Form.Item name="showBandwidthCharts" label={intl.formatMessage({ id: "settings.showBandwidthCharts" })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Card>

        {/* 其他设置 */}
        <Card title={intl.formatMessage({ id: "settings.other" })} style={{ marginBottom: 16 }}>
          <Form.Item
            name="timeZone"
            label={intl.formatMessage({ id: "settings.timeZone" })}
            help={intl.formatMessage({ id: "settings.userTimeZoneHelp" })}
          >
            <TimeZoneSelector />
          </Form.Item>

          <Form.Item
            name={["dnsResolver", "type"]}
            label={intl.formatMessage({ id: "settings.dnsResolver" })}
            help={intl.formatMessage({ id: "settings.userDnsHelp" })}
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

          <Form.Item
            name="clientIPHeaderNames"
            label={intl.formatMessage({ id: "settings.clientIPHeaders" })}
            help={intl.formatMessage({ id: "settings.clientIPHeadersUserHelp" })}
          >
            <Input placeholder={intl.formatMessage({ id: "settings.clientIPHeadersShortPlaceholder" })} />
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

export default UserUIConfig;
