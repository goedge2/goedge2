import { Form, Input, Select, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { HTTPRemoteAddr } from "../pb/models/model_http_web_pb";
import { CustomFormItemProps } from "../utils";

const remoteAddrDefaultConfig = {
  isOn: true,
  type: "default",
  value: "${rawRemoteAddr}",
} as HTTPRemoteAddr;

const defaultRemoteAddrValue = "${rawRemoteAddr}";

// 获取IP方式
const typeOptions = ["default", "proxy", "requestHeader", "variable"];

// 访客IP地址
export const RemoteAddrFormInput = ({ value, onChange }: CustomFormItemProps<HTTPRemoteAddr>) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `remoteAddr.${id}` });
  const [form] = Form.useForm();

  const isRemoteAddrEnabled = Form.useWatch("isOn", form);
  const remoteAddrType = Form.useWatch("type", form);

  const onFormChange = (_: string, { changedFields }: { changedFields: { name: (string | number)[] }[] }) => {
    if (value != null) {
      // 仅在初始化完成后通知更新，初始数据由下面的 isOnChanged 负责通知
      if (onChange) {
        const values = form.getFieldsValue() as HTTPRemoteAddr;
        const changedFieldNames = changedFields.map((field) => field.name[0]);
        if (changedFieldNames.includes("type") || (values.type === "requestHeader" && changedFieldNames.includes("requestHeaderName"))) {
          switch (values.type) {
            case "default":
            case "variable":
              values.value = defaultRemoteAddrValue;
              break;
            case "proxy":
              values.value = "${remoteAddr}";
              break;
            case "requestHeader": {
              const requestHeaderName = values.requestHeaderName.trim();
              values.value = requestHeaderName.length > 0 ? `\${header.${requestHeaderName}}` : "";
              break;
            }
          }
          form.setFieldValue("value", values.value);
        }
        onChange(values);
      }
    }
  };

  const isOnChanged = (checked: boolean) => {
    if (checked) {
      if (value == null) {
        form.setFieldsValue(remoteAddrDefaultConfig);
        if (onChange) {
          onChange(remoteAddrDefaultConfig);
        }
      }
    }
  };

  return (
    <Form.Provider onFormChange={onFormChange}>
      <Form form={form} name="remoteAddrForm" initialValues={value} labelCol={{ span: 4 }} component={false}>
        <Form.Item label={text("enable")} name="isOn" valuePropName="checked" help={text("enableHelp")}>
          <Switch onChange={isOnChanged} />
        </Form.Item>
        <Form.Item
          required
          label={text("type")}
          name="type"
          help={<>{typeOptions.includes(remoteAddrType) && text(`${remoteAddrType}Help`)}</>}
          hidden={!isRemoteAddrEnabled}
        >
          <Select options={typeOptions.map((type) => ({ value: type, label: text(type) }))} style={{ minWidth: 150 }} />
        </Form.Item>
        <Form.Item
          label={text("header")}
          name="requestHeaderName"
          help={text("headerHelp")}
          hidden={!isRemoteAddrEnabled || remoteAddrType !== "requestHeader"}
        >
          <Input placeholder="X-Real-IP" />
        </Form.Item>
        <Form.Item
          label={text("value")}
          name="value"
          help={intl.formatMessage({ id: "remoteAddr.valueHelp" }, { example: "${header.X-Forwarded-For}" })}
          hidden={!isRemoteAddrEnabled || remoteAddrType !== "variable"}
        >
          <Input placeholder="${rawRemoteAddr}" />
        </Form.Item>
      </Form>
    </Form.Provider>
  );
};
