import { Collapse, Form, FormInstance, FormProps, Grid, Input, InputNumber, Select, Switch } from "antd";
import { request, useIntl } from "@umijs/max";
import { MultiLineArrayTextArea } from "../MultiLineArrayTextArea";
import type { NetworkAddress } from "../../pb/models/model_network_address_pb";
import { ChangeEvent } from "react";
import type { CreateOriginResponse } from "../../pb/service_origin_pb";
import type { Origin } from "../../pb/models/model_origin_pb";
import { CustomFormItemProps } from "../../utils";
import { CompactField } from "../SharedInput";
import { CertsSelector } from "../CertsSelector";
import type { SSLCert } from "@/pb/models/model_ssl_cert_pb";
import { OriginConnectionFields } from "./OriginConnectionFields";

type OriginSettingsFormProps = {
  form?: FormInstance;
  onSuccess?: (response?: Origin | undefined) => void;
  onError?: (error?: string | unknown | undefined) => void;
};

const protocolOptions = [
  { value: "http", label: "http://" },
  { value: "https", label: "https://" },
];

const AddrInput = ({ id, value, onChange }: CustomFormItemProps<NetworkAddress> & { id?: string }) => {
  const intl = useIntl();
  const onProtocolChange = (protocol?: string) => {
    let portRange = value?.portRange;
    if (protocol === "https" && value?.portRange === "80") {
      portRange = "443";
    } else if (protocol === "http" && value?.portRange === "443") {
      portRange = "80";
    }

    const newValue = { ...value, protocol: protocol, portRange: portRange } as NetworkAddress;
    onChange?.(newValue);
  };
  const onHostChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newHost = e.target.value;
    const newValue = { ...value, host: newHost } as NetworkAddress;
    onChange?.(newValue);
  };
  const onPortChange = (port?: string | null) => {
    const newValue = { ...value, portRange: port } as NetworkAddress;
    onChange?.(newValue);
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <Select
        aria-label={intl.formatMessage({ id: "origin.protocol" })}
        size="large"
        onChange={onProtocolChange}
        options={protocolOptions}
        value={value?.protocol}
        style={{ width: 106 }}
      />
      <CompactField
        addonAfter={
          <InputNumber
            aria-label={intl.formatMessage({ id: "origin.port" })}
            size="large"
            value={value?.portRange}
            onChange={onPortChange}
            placeholder={intl.formatMessage({ id: "origin.portPlaceholder" })}
            stringMode
            min="1"
            max="65535"
            precision={0}
            style={{ width: 90 }}
          />
        }
        block
        style={{ flex: "1 1 240px", minWidth: 0 }}
      >
        <Input
          id={id}
          size="large"
          onChange={onHostChange}
          value={value?.host}
          placeholder={intl.formatMessage({ id: "origin.hostPlaceholder" })}
          style={{ minWidth: 0, flex: 1 }}
        />
      </CompactField>
    </div>
  );
};

const OriginCertInput = ({ value, onChange }: CustomFormItemProps<Origin["certRef"]>) => {
  const intl = useIntl();
  const form = Form.useFormInstance();
  const cert = Form.useWatch("cert", { form, preserve: true }) as SSLCert | undefined;
  const selected = value?.certId && value.certId !== "0";
  const certificate =
    cert ||
    ({
      id: value?.certId,
      name: intl.formatMessage({ id: "origin.certificateFallback" }, { id: value?.certId }),
      dnsNames: [],
    } as unknown as SSLCert);

  return (
    <CertsSelector
      single
      value={selected ? [certificate] : []}
      onChange={(certs) => {
        const selectedCert = certs?.[0];
        form.setFieldValue("cert", selectedCert);
        onChange?.({ isOn: Boolean(selectedCert), certId: String(selectedCert?.id ?? "0") } as Origin["certRef"]);
      }}
    />
  );
};

function OriginSettingsForm({ form, onSuccess, onError, ...props }: OriginSettingsFormProps & FormProps) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `origin.${id}` });
  const screens = Grid.useBreakpoint();
  const [originForm] = Form.useForm(form);
  const protocol = Form.useWatch(["addr", "protocol"], originForm);
  const onFinish = async (values?: Origin) => {
    // Keep certificate metadata in the local list; the API only needs its reference.
    const savedOrigin = { ...values, cert: originForm.getFieldValue("cert") } as Origin;
    if (values?.id) {
      try {
        await request(`/api/origin/${values.id}`, {
          method: "PUT",
          data: values,
        });
        if (onSuccess) onSuccess(savedOrigin);
      } catch (error) {
        if (onError) onError(error);
      }
    } else {
      try {
        const data = await request<CreateOriginResponse>("/api/origin", {
          method: "POST",
          data: values,
        });
        const origin = { ...savedOrigin, id: data.originId } as Origin;
        if (onSuccess) onSuccess(origin);
      } catch (error) {
        if (onError) onError(error);
      }
    }
  };

  return (
    <Form
      form={originForm}
      name="originSettingsForm"
      onFinish={onFinish}
      onFinishFailed={onError}
      layout={screens.sm ? "horizontal" : "vertical"}
      labelCol={screens.sm ? { flex: "156px" } : undefined}
      wrapperCol={screens.sm ? { flex: "1 1 0" } : undefined}
      labelWrap
      {...props}
    >
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>
      <Form.Item
        label={text("address")}
        name="addr"
        required
        extra={text("addressHelp")}
        rules={[
          {
            validator: (_, addr?: NetworkAddress) => {
              if (!addr?.host?.trim()) return Promise.reject(new Error(text("hostRequired")));
              if (/\s|:\/\/|[/?#]/.test(addr.host)) return Promise.reject(new Error(text("hostInvalid")));
              const port = Number(addr.portRange);
              if (!Number.isInteger(port) || port < 1 || port > 65535) return Promise.reject(new Error(text("portInvalid")));
              return Promise.resolve();
            },
          },
        ]}
      >
        <AddrInput />
      </Form.Item>
      <Form.Item label={text("requestHost")} name="requestHost" help={text("requestHostHelp")}>
        <Input placeholder="example.com" maxLength={100} />
      </Form.Item>

      {/* 高级选项 */}
      <Collapse
        size="small"
        bordered={false}
        items={[
          {
            key: "more",
            label: intl.formatMessage({ id: "forms.more" }),
            forceRender: true,
            children: (
              <>
                <Form.Item label={text("clientCert")} name="certRef" hidden={protocol !== "https"} help={text("clientCertHelp")}>
                  <OriginCertInput />
                </Form.Item>
                <Form.Item label={text("domains")} name="domains" help={text("domainsHelp")}>
                  <MultiLineArrayTextArea autoSize={{ minRows: 2, maxRows: 5 }} placeholder={"example.com\nwww.example.com"} />
                </Form.Item>
                <Form.Item label={text("followPort")} name="followPort" valuePropName="checked" help={text("followPortHelp")}>
                  <Switch />
                </Form.Item>
                <Form.Item label={text("http2")} name="http2Enabled" hidden={protocol !== "https"} valuePropName="checked" help={text("http2Help")}>
                  <Switch />
                </Form.Item>
                <Form.Item label={text("weight")} name="weight" help={text("weightHelp")}>
                  <InputNumber min={0} max={9999} precision={0} placeholder="10" />
                </Form.Item>
                <Form.Item label={text("name")} name="name" help={text("nameHelp")}>
                  <Input maxLength={100} />
                </Form.Item>
                <OriginConnectionFields />
                <Form.Item label={text("description")} name="description">
                  <Input.TextArea rows={3} maxLength={100} showCount />
                </Form.Item>
                <Form.Item label={text("enabled")} name="isOn" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </>
            ),
          },
        ]}
      />
    </Form>
  );
}

export default OriginSettingsForm;
