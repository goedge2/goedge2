import { Collapse, Form, FormInstance, FormProps, Input, Select, Switch } from "antd";
import type { HTTPRewriteRule } from "../../pb/models/model_http_web_pb";
import { useIntl } from "@umijs/max";
import { redirectStatusOptions } from "../../utils";

type RewriteRuleFormProps<T> = {
  form?: FormInstance;
  onSuccess?: (response?: T | undefined) => void;
  onError?: (error?: string | unknown | undefined) => void;
};

// 重写规则
export const RewriteRuleForm = ({ form, onSuccess, onError, ...props }: RewriteRuleFormProps<HTTPRewriteRule> & FormProps) => {
  const intl = useIntl();
  const modeType = Form.useWatch("mode", form);

  const onFinish = (values: HTTPRewriteRule) => {
    onSuccess?.(values);
  };

  return (
    <Form form={form} name="rewriteRuleForm" onFinish={onFinish} onFinishFailed={onError} labelWrap {...props}>
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>

      <Form.Item
        required
        label={intl.formatMessage({ id: "rewrite.pattern" })}
        name="pattern"
        help={intl.formatMessage({ id: "rewrite.patternHelp" })}
      >
        <Input placeholder={intl.formatMessage({ id: "rewrite.patternPlaceholder" })} />
      </Form.Item>
      <Form.Item
        required
        label={intl.formatMessage({ id: "rewrite.targetUrl" })}
        name="replace"
        help={intl.formatMessage({ id: "rewrite.targetHelp" }, { one: "${1}", two: "${2}" })}
      >
        <Input placeholder={intl.formatMessage({ id: "rewrite.targetPlaceholder" }, { one: "${1}" })} />
      </Form.Item>
      <Form.Item required label={intl.formatMessage({ id: "rewrite.mode" })} name="mode" help={intl.formatMessage({ id: "rewrite.modeHelp" })}>
        <Select
          options={[
            { label: intl.formatMessage({ id: "rewrite.redirect" }), value: "redirect" },
            { label: intl.formatMessage({ id: "rewrite.proxy" }), value: "proxy" },
          ]}
          style={{ width: 150 }}
        />
      </Form.Item>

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
                  label={intl.formatMessage({ id: "redirect.status" })}
                  name="redirectStatus"
                  hidden={modeType !== "redirect"}
                  help={intl.formatMessage({ id: "rewrite.statusHelp" })}
                >
                  <Select options={redirectStatusOptions} style={{ width: 200 }} />
                </Form.Item>
                <Form.Item
                  label={intl.formatMessage({ id: "rewrite.proxyHost" })}
                  name="proxyHost"
                  help={intl.formatMessage({ id: "rewrite.proxyHostHelp" })}
                  hidden={modeType !== "proxy"}
                >
                  <Input placeholder="example.com" />
                </Form.Item>

                <Form.Item
                  label={intl.formatMessage({ id: "redirect.keepArgs" })}
                  name="withQuery"
                  valuePropName="checked"
                  help={intl.formatMessage({ id: "rewrite.queryHelp" })}
                >
                  <Switch />
                </Form.Item>
                <Form.Item
                  label={intl.formatMessage({ id: "rewrite.stop" })}
                  name="isBreak"
                  valuePropName="checked"
                  help={intl.formatMessage({ id: "rewrite.stopHelp" })}
                >
                  <Switch />
                </Form.Item>
                <Form.Item label={intl.formatMessage({ id: "rewrite.enable" })} name="isOn" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </>
            ),
          },
        ]}
      />
    </Form>
  );
};
