import { Form, Input, InputNumber, Select, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { SearchAccessLogStorageSettings } from "@/pb/service_sys_setting_pb";
import type { SearchLogStorageInput } from "@/services/settings";
import PasswordInput from "@/components/PasswordInput";

export type SearchStorageFormValues = Omit<SearchLogStorageInput, "endpoints"> & { endpointsText: string };

export function searchStorageFormValues(settings?: SearchAccessLogStorageSettings): SearchStorageFormValues {
  return {
    endpointsText: settings?.endpoints.join("\n") ?? "",
    indexPrefix: settings?.indexPrefix || "edge-http-accesslogs",
    timeoutSeconds: settings?.timeoutSeconds || 10,
    authType: settings?.authType || "none",
    username: settings?.username ?? "",
    password: "",
    apiKey: "",
    caPEM: settings?.caPEM ?? "",
    clearPassword: false,
    clearApiKey: false,
  };
}

export function BleveStorageFields() {
  const intl = useIntl();
  return (
    <Form.Item
      name="bleveDirectory"
      label={intl.formatMessage({ id: "storage.indexDirectory" })}
      rules={[
        { required: true, message: intl.formatMessage({ id: "storage.absolutePath" }) },
        { pattern: /^\//, message: intl.formatMessage({ id: "storage.absolutePath" }) },
      ]}
      extra={intl.formatMessage({ id: "storage.directoryHelp" })}
    >
      <Input />
    </Form.Item>
  );
}

export function SearchStorageFields({ settings }: { settings?: SearchAccessLogStorageSettings }) {
  const intl = useIntl();
  const form = Form.useFormInstance();
  const authType = Form.useWatch("authType", form);
  const clearPassword = Form.useWatch("clearPassword", form);
  const clearApiKey = Form.useWatch("clearApiKey", form);
  return (
    <>
      <Form.Item
        name="endpointsText"
        label={intl.formatMessage({ id: "advanced.connectAddress" })}
        extra={intl.formatMessage({ id: "storage.endpointsHelp" })}
        rules={[
          { required: true, message: intl.formatMessage({ id: "storage.enterAddress" }) },
          {
            validator: async (_, value: string) => {
              const endpoints = (value || "").split(/\s+/).filter(Boolean);
              for (const endpoint of endpoints) {
                let parsed: URL;
                try {
                  parsed = new URL(endpoint);
                } catch {
                  throw new Error(intl.formatMessage({ id: "storage.invalidAddress" }));
                }
                if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash)
                  throw new Error(intl.formatMessage({ id: "storage.noCredentials" }));
              }
            },
          },
        ]}
      >
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item
        name="indexPrefix"
        label={intl.formatMessage({ id: "storage.indexPrefix" })}
        rules={[{ required: true }, { pattern: /^[a-z0-9][a-z0-9_-]{0,99}$/, message: intl.formatMessage({ id: "storage.prefixRule" }) }]}
      >
        <Input />
      </Form.Item>
      <Form.Item name="timeoutSeconds" label={intl.formatMessage({ id: "storage.timeout" })} rules={[{ required: true }]}>
        <InputNumber min={1} max={120} />
      </Form.Item>
      <Form.Item name="authType" label={intl.formatMessage({ id: "storage.auth" })}>
        <Select
          options={[
            { label: intl.formatMessage({ id: "storage.noAuth" }), value: "none" },
            { label: intl.formatMessage({ id: "storage.basicAuth" }), value: "basic" },
            { label: "API Key", value: "apiKey" },
          ]}
        />
      </Form.Item>
      {authType === "basic" && (
        <>
          <Form.Item
            name="username"
            label={intl.formatMessage({ id: "advanced.username" })}
            rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterUsername" }) }]}
          >
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="password"
            label={intl.formatMessage({ id: "advanced.password" })}
            rules={[{ required: !settings?.hasPassword || clearPassword, message: intl.formatMessage({ id: "advanced.enterPassword" }) }]}
            extra={settings?.hasPassword ? intl.formatMessage({ id: "storage.passwordSaved" }) : undefined}
          >
            <PasswordInput placeholder={intl.formatMessage({ id: settings?.hasPassword ? "advanced.keepPassword" : "advanced.enterPassword" })} />
          </Form.Item>
        </>
      )}
      {authType === "apiKey" && (
        <Form.Item
          name="apiKey"
          label="API Key"
          rules={[{ required: !settings?.hasApiKey || clearApiKey, message: intl.formatMessage({ id: "storage.enterApiKey" }) }]}
          extra={intl.formatMessage({ id: "storage.apiKeyHelp" })}
        >
          <PasswordInput placeholder={intl.formatMessage({ id: settings?.hasApiKey ? "storage.apiKeySaved" : "storage.enterApiKey" })} />
        </Form.Item>
      )}
      {settings?.hasPassword && authType !== "basic" && (
        <Form.Item name="clearPassword" label={intl.formatMessage({ id: "storage.clearPassword" })} valuePropName="checked">
          <Switch />
        </Form.Item>
      )}
      {settings?.hasApiKey && authType !== "apiKey" && (
        <Form.Item name="clearApiKey" label={intl.formatMessage({ id: "storage.clearApiKey" })} valuePropName="checked">
          <Switch />
        </Form.Item>
      )}
      <Form.Item name="caPEM" label={intl.formatMessage({ id: "storage.ca" })} extra={intl.formatMessage({ id: "storage.caHelp" })}>
        <Input.TextArea rows={4} placeholder="-----BEGIN CERTIFICATE-----" />
      </Form.Item>
    </>
  );
}
