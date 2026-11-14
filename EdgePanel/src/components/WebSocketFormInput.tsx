import { Form, Input, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { HTTPWebSocket } from "../pb/models/model_http_web_pb";
import { CustomFormItemProps } from "../utils";
import { MultiLineArrayTextArea } from "./MultiLineArrayTextArea";

const websocketDefaultConfig = {
  isOn: true,
  allowAllOrigins: true,
  requestSameOrigin: true,
} as HTTPWebSocket;

// WebSocket
export const WebSocketFormInput = ({ value, onChange }: CustomFormItemProps<HTTPWebSocket>) => {
  const intl = useIntl();
  const [form] = Form.useForm();

  const isWebSocketEnabled = Form.useWatch("isOn", form);
  const isAllowAllOrigins = Form.useWatch("allowAllOrigins", form);
  const isRequestSameOrigin = Form.useWatch("requestSameOrigin", form);

  const onFormChange = () => {
    if (value != null) {
      // 仅在初始化完成后通知更新，初始数据由下面的 isOnChanged 负责通知
      if (onChange) {
        const values = form.getFieldsValue();
        onChange(values);
      }
    }
  };

  const isOnChanged = (checked: boolean) => {
    if (checked) {
      if (value === null || value?.id === null || value?.id === "0") {
        form.setFieldsValue(websocketDefaultConfig);
        if (onChange) {
          onChange(websocketDefaultConfig);
        }
      }
    }
  };

  return (
    <Form.Provider onFormChange={onFormChange}>
      <Form form={form} name="websocketForm" initialValues={value} labelCol={{ span: 4 }} component={false}>
        <Form.Item hidden name="id">
          <Input />
        </Form.Item>
        <Form.Item label={intl.formatMessage({ id: "forms.enableWebsocket" })} name="isOn" valuePropName="checked">
          <Switch onChange={isOnChanged} />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "forms.allOrigins" })}
          name="allowAllOrigins"
          valuePropName="checked"
          help={intl.formatMessage({ id: "forms.allOriginsHelp" })}
          hidden={!isWebSocketEnabled}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "forms.allowedOrigins" })}
          name="allowedOrigins"
          help={intl.formatMessage({ id: "forms.allowedOriginsHelp" })}
          hidden={!isWebSocketEnabled || isAllowAllOrigins}
        >
          <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "forms.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
        </Form.Item>

        <Form.Item
          label={intl.formatMessage({ id: "forms.forwardOrigin" })}
          name="requestSameOrigin"
          valuePropName="checked"
          help={intl.formatMessage({ id: "forms.forwardOriginHelp" })}
          hidden={!isWebSocketEnabled}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          label={intl.formatMessage({ id: "forms.customOrigin" })}
          name="requestOrigin"
          help={intl.formatMessage({ id: "forms.customOriginHelp" })}
          hidden={!isWebSocketEnabled || isRequestSameOrigin}
        >
          <Input />
        </Form.Item>
      </Form>
    </Form.Provider>
  );
};
