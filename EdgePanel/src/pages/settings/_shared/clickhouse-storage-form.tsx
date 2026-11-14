import { Alert, Form, Input, InputNumber, Switch } from "antd";
import { useIntl } from "@umijs/max";
import PasswordInput from "@/components/PasswordInput";
import type { ClickHouseAccessLogStorageSettings } from "@/pb/service_sys_setting_pb";

export interface ClickHouseStorageFormValues {
  endpoint: string;
  database: string;
  table: string;
  username: string;
  password: string;
  timeoutSeconds: number;
  caPEM: string;
  clearPassword: boolean;
}

export function clickHouseStorageFormValues(settings?: ClickHouseAccessLogStorageSettings): ClickHouseStorageFormValues {
  return {
    endpoint: settings?.endpoint ?? "",
    database: settings?.database || "default",
    table: settings?.table || "edge_http_accesslogs",
    username: settings?.username || "default",
    password: "",
    timeoutSeconds: settings?.timeoutSeconds || 10,
    caPEM: settings?.caPEM ?? "",
    clearPassword: false,
  };
}

export function ClickHouseStorageFields({ settings }: { settings?: ClickHouseAccessLogStorageSettings }) {
  const intl = useIntl();
  const clearPassword = Form.useWatch<boolean>("clearPassword");
  return (
    <>
      <Alert
        type="info"
        showIcon
        title={intl.formatMessage({ id: "storage.clickhouseInfo" })}
        description={intl.formatMessage({ id: "storage.clickhouseHelp" })}
        style={{ marginBottom: 24 }}
      />
      <Form.Item
        name="endpoint"
        label={intl.formatMessage({ id: "advanced.connectAddress" })}
        rules={[
          { required: true, message: intl.formatMessage({ id: "storage.enterHttp" }) },
          {
            validator: async (_, value: string) => {
              if (!value) return;
              try {
                const endpoint = new URL(value);
                if (
                  ["http:", "https:"].includes(endpoint.protocol) &&
                  endpoint.hostname &&
                  !endpoint.username &&
                  !endpoint.password &&
                  !endpoint.search &&
                  !endpoint.hash
                )
                  return;
              } catch {}
              throw new Error(intl.formatMessage({ id: "storage.cleanUrl" }));
            },
          },
        ]}
      >
        <Input placeholder="https://clickhouse.example.com:8443" autoComplete="off" />
      </Form.Item>
      <Form.Item
        name="database"
        label={intl.formatMessage({ id: "advanced.database" })}
        rules={[{ required: true }, { pattern: /^[A-Za-z_][A-Za-z0-9_]{0,63}$/, message: intl.formatMessage({ id: "storage.identifierRule" }) }]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="table"
        label={intl.formatMessage({ id: "storage.table" })}
        rules={[{ required: true }, { pattern: /^[A-Za-z_][A-Za-z0-9_]{0,63}$/, message: intl.formatMessage({ id: "storage.identifierRule" }) }]}
      >
        <Input />
      </Form.Item>
      <Form.Item name="timeoutSeconds" label={intl.formatMessage({ id: "storage.timeout" })} rules={[{ required: true }]}>
        <InputNumber min={1} max={120} />
      </Form.Item>
      <Form.Item name="username" label={intl.formatMessage({ id: "advanced.username" })} rules={[{ required: true }]}>
        <Input autoComplete="off" />
      </Form.Item>
      <Form.Item
        name="password"
        label={intl.formatMessage({ id: "advanced.password" })}
        extra={intl.formatMessage({ id: settings?.hasPassword ? "storage.keepOrClear" : "storage.optionalPasswordHelp" })}
      >
        <PasswordInput
          disabled={clearPassword}
          placeholder={intl.formatMessage({ id: settings?.hasPassword ? "advanced.keepPassword" : "storage.optionalPassword" })}
        />
      </Form.Item>
      {settings?.hasPassword && (
        <Form.Item name="clearPassword" label={intl.formatMessage({ id: "storage.clearPassword" })} valuePropName="checked">
          <Switch />
        </Form.Item>
      )}
      <Form.Item name="caPEM" label={intl.formatMessage({ id: "storage.ca" })} extra={intl.formatMessage({ id: "storage.caHelp" })}>
        <Input.TextArea rows={4} placeholder="-----BEGIN CERTIFICATE-----" />
      </Form.Item>
    </>
  );
}
