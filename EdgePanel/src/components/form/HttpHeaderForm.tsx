import { Collapse, Form, FormInstance, FormProps, Input, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { HTTPHeader } from "../../pb/models/model_http_web_pb";
import { MultiTagsInput } from "../MultiListenPortInput";
import { MultiLineArrayTextArea } from "../MultiLineArrayTextArea";

type HttpHeaderFormProps<T> = {
  form?: FormInstance;
  onSuccess?: (response?: T | undefined) => void;
  onError?: (error?: string | unknown | undefined) => void;
};

// Http Header 报头表单
export const HttpHeaderForm = ({ form, onSuccess, onError, ...props }: HttpHeaderFormProps<HTTPHeader> & FormProps) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `headerForm.${id}` });
  // const modeType = Form.useWatch('mode', form);

  const onFinish = (values: HTTPHeader) => {
    onSuccess?.(values);
  };

  return (
    <Form form={form} name="httpHeaderForm" onFinish={onFinish} onFinishFailed={onError} labelWrap {...props}>
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>

      <Form.Item required label={text("name")} name="name" help={text("nameHelp")}>
        <Input placeholder={text("namePlaceholder")} />
      </Form.Item>
      <Form.Item required label={text("value")} name="value" help={text("valueHelp")}>
        <Input />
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
                <Form.Item label={text("status")} name="status" help={text("statusHelp")}>
                  <MultiTagsInput addTag={text("addStatus")} splitTags={/[, ]+/} />
                </Form.Item>
                <Form.Item label={text("methods")} name="methods" help={text("methodsHelp")}>
                  <MultiTagsInput addTag={text("addMethod")} splitTags={/[, ]+/} />
                </Form.Item>
                <Form.Item label={text("domains")} name="domains" help={text("domainsHelp")}>
                  <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "forms.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
                </Form.Item>
                <Form.Item label={text("append")} name="shouldAppend" valuePropName="checked" help={text("appendHelp")}>
                  <Switch />
                </Form.Item>
                <Form.Item label={text("disableRedirect")} name="disableRedirect" valuePropName="checked" help={text("disableRedirectHelp")}>
                  <Switch />
                </Form.Item>

                <Form.Item label={intl.formatMessage({ id: "common.enable" })} name="isOn" valuePropName="checked">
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
