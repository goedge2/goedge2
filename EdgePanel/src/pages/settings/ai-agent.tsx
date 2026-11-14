import { ApiOutlined, CheckCircleOutlined, DeleteOutlined, KeyOutlined, RobotOutlined } from "@ant-design/icons";
import { FooterToolbar, PageContainer } from "@ant-design/pro-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Card, Col, Form, Input, InputNumber, Row, Select, Space, Switch, Tag, Typography } from "antd";
import { useEffect, useState } from "react";
import { useIntl, useLocation, useNavigate } from "@umijs/max";

import type { AIAgentAPIProtocol, AIAgentConfigForm, AIAgentProvider } from "@/components/AIAgent/model";
import { buildConfigInput, defaultContextWindowTokens, getProviderPreset } from "@/components/AIAgent/model";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";
import { aiAgentQueryKeys, readAIAgentConfig, testAIAgentConfig, updateAIAgentConfig } from "@/services/aiAgent";
import { formatErrorMessage } from "@/utils";
import PasswordInput from "@/components/PasswordInput";

import { useAdvancedSettingTabs } from "./_shared/useAdvancedSettingTabs";

const defaultValues: AIAgentConfigForm = {
  enabled: false,
  provider: "openaiCompatible",
  apiProtocol: "chatCompletions",
  endpoint: getProviderPreset("openaiCompatible").endpoint,
  apiKey: "",
  model: getProviderPreset("openaiCompatible").model,
  contextWindowTokens: defaultContextWindowTokens,
  maxOutputTokens: 4096,
  telegramEnabled: false,
  telegramToken: "",
  telegramProxyURL: "",
};

export default function AIAgentSettings() {
  const intl = useIntl();
  const advSettingTabList = useAdvancedSettingTabs();
  const [form] = Form.useForm<AIAgentConfigForm>();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [clearApiKey, setClearApiKey] = useState(false);
  const [clearTelegramToken, setClearTelegramToken] = useState(false);
  const { message } = App.useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: aiAgentQueryKeys.config, queryFn: readAIAgentConfig });
  const provider = Form.useWatch("provider", form);
  const enabled = Form.useWatch("enabled", form);

  useEffect(() => {
    if (!query.data) {
      return;
    }
    form.setFieldsValue({
      enabled: query.data.enabled,
      provider: (query.data.provider === "openai" ? "openaiCompatible" : query.data.provider || "openaiCompatible") as AIAgentProvider,
      apiProtocol: (query.data.apiProtocol || "chatCompletions") as AIAgentAPIProtocol,
      endpoint: query.data.endpoint,
      apiKey: "",
      model: query.data.model,
      contextWindowTokens: Number(query.data.contextWindowTokens || defaultContextWindowTokens),
      maxOutputTokens: Number(query.data.maxOutputTokens || 4096),
      telegramEnabled: query.data.telegramEnabled,
      telegramToken: "",
      telegramProxyURL: query.data.telegramProxyURL || "",
    });
    setClearApiKey(false);
    setClearTelegramToken(false);
  }, [form, query.data]);

  const buildCurrentInput = async () => {
    const values = await form.validateFields();
    return buildConfigInput(values, Boolean(query.data?.hasApiKey), clearApiKey, Boolean(query.data?.hasTelegramToken), clearTelegramToken);
  };

  const handleProviderChange = (nextProvider: AIAgentProvider) => {
    const preset = getProviderPreset(nextProvider);
    form.setFieldsValue({ ...preset, apiProtocol: nextProvider === "openaiCompatible" ? form.getFieldValue("apiProtocol") : "chatCompletions" });
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await testAIAgentConfig(await buildCurrentInput());
      message.success(intl.formatMessage({ id: "aiSettings.connectSuccess" }));
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "aiSettings.connectFailed" }), error));
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateAIAgentConfig(await buildCurrentInput());
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.config });
      message.success(intl.formatMessage({ id: "aiSettings.saved" }));
      setClearApiKey(false);
      setClearTelegramToken(false);
      form.setFieldValue("apiKey", "");
    } catch (error) {
      message.error(formatErrorMessage("保存失败", error));
    } finally {
      setSaving(false);
    }
  };

  const hasStoredKey = Boolean(query.data?.hasApiKey) && !clearApiKey;
  const hasStoredTelegramToken = Boolean(query.data?.hasTelegramToken) && !clearTelegramToken;

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: location.pathname, tabList: advSettingTabList })}
      header={{ title: intl.formatMessage({ id: "settings.system" }) }}
      loading={query.isPending && !query.data}
      tabList={advSettingTabList}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
    >
      <Form form={form} layout="vertical" initialValues={defaultValues} requiredMark="optional">
        <Card
          title={
            <Space>
              <RobotOutlined />
              {intl.formatMessage({ id: "aiSettings.builtIn" })}
            </Space>
          }
          extra={<Tag color={enabled ? "success" : "default"}>{intl.formatMessage({ id: enabled ? "common.enabled" : "aiSettings.disabled" })}</Tag>}
        >
          <Typography.Paragraph type="secondary">{intl.formatMessage({ id: "aiSettings.description" })}</Typography.Paragraph>
          <Form.Item name="enabled" label={intl.formatMessage({ id: "aiSettings.enable" })} valuePropName="checked">
            <Switch checkedChildren={intl.formatMessage({ id: "common.enable" })} unCheckedChildren={intl.formatMessage({ id: "common.disable" })} />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item name="provider" label={intl.formatMessage({ id: "aiSettings.provider" })} rules={[{ required: true }]}>
                <Select
                  options={[
                    { label: intl.formatMessage({ id: "aiSettings.providerCompatible" }), value: "openaiCompatible" },
                    { label: "Anthropic Claude", value: "claude" },
                    { label: "Google Gemini", value: "gemini" },
                    { label: intl.formatMessage({ id: "aiSettings.providerArk" }), value: "ark" },
                    { label: intl.formatMessage({ id: "aiSettings.providerQwen" }), value: "qwen" },
                  ]}
                  onChange={handleProviderChange}
                />
              </Form.Item>
            </Col>
            {provider === "openaiCompatible" ? (
              <Col xs={24} md={8}>
                <Form.Item
                  name="apiProtocol"
                  label={intl.formatMessage({ id: "aiSettings.protocol" })}
                  rules={[{ required: true }]}
                  extra={intl.formatMessage({ id: "aiSettings.protocolHelp" })}
                >
                  <Select
                    options={[
                      { label: intl.formatMessage({ id: "aiSettings.chatDefault" }), value: "chatCompletions" },
                      { label: "Responses API", value: "responses" },
                    ]}
                  />
                </Form.Item>
              </Col>
            ) : null}
            <Col xs={24} md={16}>
              <Form.Item
                name="endpoint"
                label="Endpoint"
                rules={[{ required: true }, { type: "url", message: intl.formatMessage({ id: "aiSettings.validUrl" }) }]}
              >
                <Input prefix={<ApiOutlined />} placeholder="https://api.example.com/v1" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="apiKey"
                label="API Key"
                extra={
                  hasStoredKey ? (
                    <Space size={8}>
                      <CheckCircleOutlined style={{ color: "#52c41a" }} />
                      {intl.formatMessage({ id: "aiSettings.savedKey" }, { mask: query.data?.apiKeyMask ?? "" })}
                      <Button type="link" danger size="small" icon={<DeleteOutlined />} onClick={() => setClearApiKey(true)}>
                        {intl.formatMessage({ id: "aiSettings.clear" })}
                      </Button>
                    </Space>
                  ) : clearApiKey ? (
                    intl.formatMessage({ id: "aiSettings.clearKeyHelp" })
                  ) : (
                    intl.formatMessage({ id: "aiSettings.keyHelp" })
                  )
                }
              >
                <PasswordInput
                  prefix={<KeyOutlined />}
                  autoComplete="new-password"
                  placeholder={intl.formatMessage({ id: hasStoredKey ? "aiSettings.keepKey" : "aiSettings.enterKey" })}
                  onChange={(event) => {
                    if (event.target.value) {
                      setClearApiKey(false);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="model"
                label={intl.formatMessage({ id: "aiSettings.model" })}
                rules={[{ required: true }]}
                extra={provider === "ark" ? intl.formatMessage({ id: "aiSettings.arkHelp" }) : undefined}
              >
                <Input placeholder={intl.formatMessage({ id: "aiSettings.enterModel" })} />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card title={intl.formatMessage({ id: "aiSettings.context" })} style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="contextWindowTokens"
                label={intl.formatMessage({ id: "aiSettings.contextWindow" })}
                rules={[{ required: true, message: intl.formatMessage({ id: "aiSettings.enterContext" }) }]}
                extra={intl.formatMessage({ id: "aiSettings.contextHelp" })}
              >
                <InputNumber<number>
                  min={8192}
                  max={4_000_000}
                  step={8192}
                  style={{ width: "100%" }}
                  placeholder="200,000"
                  formatter={(value, info) => (info.userTyping ? info.input : value ? Number(value).toLocaleString("en-US") : "")}
                  parser={(value) => Number(value?.replace(/,/g, "") || 0)}
                  suffix="tokens"
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="maxOutputTokens" label={intl.formatMessage({ id: "aiSettings.output" })} rules={[{ required: true }]}>
                <InputNumber min={256} max={131072} step={256} style={{ width: "100%" }} suffix="tokens" />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card title="Telegram BOT" style={{ marginTop: 16 }}>
          <Typography.Paragraph type="secondary">{intl.formatMessage({ id: "aiSettings.telegramHelp" })}</Typography.Paragraph>
          <Form.Item name="telegramEnabled" label={intl.formatMessage({ id: "aiSettings.enableTelegram" })} valuePropName="checked">
            <Switch checkedChildren={intl.formatMessage({ id: "common.enable" })} unCheckedChildren={intl.formatMessage({ id: "common.disable" })} />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="telegramToken"
                label="BOT Token"
                extra={
                  hasStoredTelegramToken ? (
                    <Space size={8}>
                      <CheckCircleOutlined style={{ color: "#52c41a" }} />
                      {intl.formatMessage({ id: "aiSettings.savedToken" }, { mask: query.data?.telegramTokenMask ?? "" })}
                      <Button type="link" danger size="small" icon={<DeleteOutlined />} onClick={() => setClearTelegramToken(true)}>
                        {intl.formatMessage({ id: "aiSettings.clear" })}
                      </Button>
                    </Space>
                  ) : clearTelegramToken ? (
                    intl.formatMessage({ id: "aiSettings.clearTokenHelp" })
                  ) : (
                    intl.formatMessage({ id: "aiSettings.tokenHelp" })
                  )
                }
              >
                <PasswordInput
                  autoComplete="new-password"
                  placeholder={intl.formatMessage({ id: hasStoredTelegramToken ? "aiSettings.keepToken" : "aiSettings.enterToken" })}
                  onChange={(event) => {
                    if (event.target.value) setClearTelegramToken(false);
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="telegramProxyURL"
                label={intl.formatMessage({ id: "aiSettings.proxy" })}
                rules={[{ type: "url", message: intl.formatMessage({ id: "aiSettings.validProxy" }) }]}
                extra={intl.formatMessage({ id: "aiSettings.proxyHelp" })}
              >
                <Input placeholder="socks5://127.0.0.1:1080" />
              </Form.Item>
            </Col>
          </Row>
          {query.data?.telegramBotUsername ? <Typography.Text type="secondary">Bot：@{query.data.telegramBotUsername}</Typography.Text> : null}
        </Card>

        <FooterToolbar>
          <Space>
            <Button onClick={() => void handleTest()} loading={testing} disabled={saving}>
              {intl.formatMessage({ id: "advanced.testConnection" })}
            </Button>
            <Button type="primary" onClick={() => void handleSave()} loading={saving} disabled={testing}>
              {intl.formatMessage({ id: "common.save" })}
            </Button>
          </Space>
        </FooterToolbar>
      </Form>
    </PageContainer>
  );
}
