import { Collapse, Form, InputNumber, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { HTTPUAM } from "../pb/models/model_http_web_pb";
import { CompactField } from "./SharedInput";

type UAMFormInputProps = {
  value?: HTTPUAM;
  onChange?: (value?: HTTPUAM) => void;
};

const uamDefaultConfig = {
  isOn: true,
  addToWhiteList: true,
  minQPSPerIP: 0,
  keyLife: 0,
} as HTTPUAM;

// 5秒盾表单
function UAMFormInput({ value, onChange }: UAMFormInputProps) {
  const intl = useIntl();
  const [form] = Form.useForm();

  const isUAMEnabled = Form.useWatch("isOn", form);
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
      if (value == null) {
        form.setFieldsValue(uamDefaultConfig);
        if (onChange) {
          onChange(uamDefaultConfig);
        }
      }
    }
  };

  return (
    <Form.Provider onFormChange={onFormChange}>
      <Form form={form} name="uamForm" initialValues={value} labelCol={{ span: 4 }} component={false}>
        <Form.Item
          label={intl.formatMessage({ id: "forms.enableUam" })}
          name="isOn"
          valuePropName="checked"
          help={intl.formatMessage({ id: "forms.uamHelp" })}
        >
          <Switch onChange={isOnChanged} />
        </Form.Item>
        <Form.Item hidden={!isUAMEnabled} label={null}>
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
                    <Form.Item
                      label={intl.formatMessage({ id: "forms.addWhitelist" })}
                      name="addToWhiteList"
                      valuePropName="checked"
                      help={intl.formatMessage({ id: "forms.addWhitelistHelp" })}
                      labelCol={{ span: 3 }}
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      label={intl.formatMessage({ id: "forms.validity" })}
                      name="keyLife"
                      help={intl.formatMessage({ id: "forms.validityHelp" })}
                      labelCol={{ span: 3 }}
                    >
                      <CompactField addonAfter={intl.formatMessage({ id: "forms.seconds" })}>
                        <InputNumber />
                      </CompactField>
                    </Form.Item>
                    <Form.Item
                      label={intl.formatMessage({ id: "forms.minQps" })}
                      name="minQPSPerIP"
                      help={intl.formatMessage({ id: "forms.uamQpsHelp" })}
                      labelCol={{ span: 3 }}
                    >
                      <CompactField addonAfter={intl.formatMessage({ id: "forms.requestsPerSecond" })}>
                        <InputNumber />
                      </CompactField>
                    </Form.Item>
                  </>
                ),
              },
            ]}
          />
        </Form.Item>
      </Form>
    </Form.Provider>
  );
}

export default UAMFormInput;
