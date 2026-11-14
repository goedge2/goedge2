import { Collapse, Form, InputNumber, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { HTTPCC } from "../pb/models/model_http_web_pb";
import { CompactField } from "./SharedInput";

type CCFormInputProps = {
  value?: HTTPCC;
  onChange?: (value?: HTTPCC) => void;
};

const ccDefaultConfig = {
  isOn: true,
  useDefaultThresholds: true,
  ignoreCommonFiles: true,
  ignoreCommonAgents: true,
  enableGET302: true,
  minQPSPerIP: 0,
  enableFingerprint: true,
} as HTTPCC;

// 无感CC表单
function CCFormInput({ value, onChange }: CCFormInputProps) {
  const intl = useIntl();
  const [form] = Form.useForm();

  const isCCEnabled = Form.useWatch("isOn", form);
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
        form.setFieldsValue(ccDefaultConfig);
        if (onChange) {
          onChange(ccDefaultConfig);
        }
      }
    }
  };

  return (
    <Form.Provider onFormChange={onFormChange}>
      <Form form={form} name="CCForm" initialValues={value} labelCol={{ span: 4 }} component={false}>
        <Form.Item
          label={intl.formatMessage({ id: "forms.enableCc" })}
          name="isOn"
          valuePropName="checked"
          help={intl.formatMessage({ id: "forms.ccHelp" })}
        >
          <Switch onChange={isOnChanged} />
        </Form.Item>
        <Form.Item hidden={!isCCEnabled} label={null}>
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
                      label={intl.formatMessage({ id: "forms.ignoreFiles" })}
                      name={["ignoreCommonFiles"]}
                      valuePropName="checked"
                      help={intl.formatMessage({ id: "forms.ignoreFilesHelp" })}
                      labelCol={{ span: 3 }}
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      label={intl.formatMessage({ id: "forms.fingerprint" })}
                      name={["enableFingerprint"]}
                      valuePropName="checked"
                      help={intl.formatMessage({ id: "forms.fingerprintHelp" })}
                      labelCol={{ span: 3 }}
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      label={intl.formatMessage({ id: "forms.get302" })}
                      name={["enableGET302"]}
                      valuePropName="checked"
                      help={intl.formatMessage({ id: "forms.get302Help" })}
                      labelCol={{ span: 3 }}
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      label={intl.formatMessage({ id: "forms.minQps" })}
                      name={["minQPSPerIP"]}
                      help={intl.formatMessage({ id: "forms.ccQpsHelp" })}
                      labelCol={{ span: 3 }}
                    >
                      <CompactField addonAfter={intl.formatMessage({ id: "forms.requestsPerSecond" })}>
                        <InputNumber />
                      </CompactField>
                    </Form.Item>
                    {/* <Form.Item label="使用自定义拦截阈值"
                  name={['useDefaultThresholds']}
                  valuePropName="checked"
                  getValueProps={(value) => ({ checked: !value })}
                  getValueFromEvent={(checked) => !checked}
                  help="一般无需修改，此为专业选项，请在专家指导下进行修改。"
                  labelCol={{ span: 3 }}
                >
                  <Switch />
                </Form.Item> */}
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

export default CCFormInput;
