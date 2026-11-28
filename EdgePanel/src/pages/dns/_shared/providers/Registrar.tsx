import { useIntl } from "@umijs/max";
import { Checkbox, type DescriptionsProps, Form, Input } from "antd";
import { registrarCredentialFields, type RegistrarType } from "./registrarFields";
import type { ProviderApiParams } from "./types";

export function RegistrarForm({ type, isEdit }: { type: RegistrarType; isEdit: boolean }) {
  const intl = useIntl();
  return (
    <>
      {registrarCredentialFields(type).map((field) => (
        <Form.Item
          key={field.name}
          name={["apiParams", field.name]}
          label={intl.formatMessage({ id: field.label })}
          valuePropName={field.checkbox ? "checked" : "value"}
          rules={field.optional || (isEdit && field.secret) ? [] : [{ required: true, whitespace: true }]}
          extra={
            field.secret ? (
              <>
                {intl.formatMessage({ id: `dns.registrarHelp.${type}` })}
                {isEdit && <> {intl.formatMessage({ id: "dns.registrarKeepSecret" })}</>}
              </>
            ) : field.name === "apiUser" ? (
              intl.formatMessage({ id: "dns.registrarApiUserHelp" })
            ) : undefined
          }
        >
          {field.checkbox ? <Checkbox /> : field.secret ? <Input.Password autoComplete="new-password" /> : <Input />}
        </Form.Item>
      ))}
    </>
  );
}

export function makeRegistrarDescription(type: RegistrarType) {
  return (apiParams: ProviderApiParams, formatLabel?: (id: string) => string): DescriptionsProps["items"] =>
    registrarCredentialFields(type).flatMap((field) => {
      const value = apiParams[field.name];
      if (value == null || value === "") return [];
      const children = field.checkbox ? (formatLabel?.(value ? "common.yes" : "common.no") ?? String(value)) : String(value);
      return [{ key: field.name, label: formatLabel?.(field.label) ?? field.label, children }];
    });
}
