import { Collapse, Form, FormInstance, FormProps, Input, InputNumber, Select, Switch } from "antd";
import type { HTTPHostRedirect } from "../../pb/models/model_http_web_pb";
import { useIntl } from "@umijs/max";
import { MultiLineArrayTextArea } from "../MultiLineArrayTextArea";
import { MultiTagsInput } from "../MultiListenPortInput";

type HostRedirectFormProps<T> = {
  form?: FormInstance;
  onSuccess?: (response?: T | undefined) => void;
  onError?: (error?: string | unknown | undefined) => void;
};

// 跳转状态码
const statusOptions = [
  { value: 0, label: "默认" },
  { value: 301, label: "301 Moved Permanently" },
  { value: 308, label: "308 Permanent Redirect" },
  { value: 302, label: "302 Found" },
  { value: 303, label: "303 See Other" },
  { value: 307, label: "307 Temporary Redirect" },
];

// URL跳转
export const HostRedirectForm = ({ form, onSuccess, onError, ...props }: HostRedirectFormProps<HTTPHostRedirect> & FormProps) => {
  const intl = useIntl();
  const redirectType = Form.useWatch("type", form);
  const domainsAll = Form.useWatch("domainsAll", form);
  const portsAll = Form.useWatch("portsAll", form);
  const urlMode = Form.useWatch("mode", form);

  const onFinish = (values: HTTPHostRedirect) => {
    if (redirectType === "url") {
      switch (urlMode) {
        case "matchPrefix":
          values.matchPrefix = true;
          values.matchRegexp = false;
          break;
        case "matchRegexp":
          values.matchPrefix = false;
          values.matchRegexp = true;
          break;
        default:
          values.matchPrefix = false;
          values.matchRegexp = false;
      }
    }
    onSuccess?.(values);
  };

  const typeOptions = [
    { label: intl.formatMessage({ id: "redirect.urlType" }), value: "url" },
    { label: intl.formatMessage({ id: "redirect.domainType" }), value: "domain" },
    { label: intl.formatMessage({ id: "redirect.portType" }), value: "port" },
  ];
  const modeOptions = [
    { label: intl.formatMessage({ id: "redirect.equal" }), value: "equal" },
    { label: intl.formatMessage({ id: "redirect.prefix" }), value: "matchPrefix" },
    { label: intl.formatMessage({ id: "redirect.regexp" }), value: "matchRegexp" },
  ];
  const schemeOptions = [
    { label: intl.formatMessage({ id: "redirect.keep" }), value: "" },
    { label: "https", value: "HTTPS" },
    { label: "http", value: "HTTP" },
  ];
  return (
    <Form form={form} name="hostRedirectForm" onFinish={onFinish} onFinishFailed={onError} labelWrap {...props}>
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>{" "}
      {/* 临时ID */}
      <Form.Item required label={intl.formatMessage({ id: "redirect.type" })} name={["type"]}>
        <Select options={typeOptions} style={{ width: 150 }} />
      </Form.Item>
      {/* URL跳转 */}
      {redirectType === "url" && (
        <>
          <Form.Item
            required
            label={intl.formatMessage({ id: "redirect.beforeUrl" })}
            name="beforeURL"
            help={intl.formatMessage({ id: "redirect.fullUrlHelp" })}
          >
            <Input placeholder="http://example.com" />
          </Form.Item>
          <Form.Item
            required
            label={intl.formatMessage({ id: "redirect.matchMode" })}
            name="mode"
            help={
              <>
                {urlMode == "equal" && intl.formatMessage({ id: "redirect.equalHelp" })}
                {urlMode == "matchPrefix" && intl.formatMessage({ id: "redirect.prefixHelp" })}
                {urlMode == "matchRegexp" && intl.formatMessage({ id: "redirect.regexpHelp" }, { one: "${1}", two: "${2}" })}
              </>
            }
          >
            <Select options={modeOptions} style={{ width: 150 }} />
          </Form.Item>
          <Form.Item
            required
            label={intl.formatMessage({ id: "redirect.afterUrl" })}
            name="afterURL"
            help={intl.formatMessage({ id: "redirect.fullUrlHelp" })}
          >
            <Input placeholder="http://example.com" />
          </Form.Item>

          {urlMode == "matchPrefix" ? (
            <Form.Item
              label={intl.formatMessage({ id: "redirect.keepPath" })}
              name="keepRequestURI"
              valuePropName="checked"
              help={intl.formatMessage({ id: "redirect.keepPathHelp" })}
            >
              <Switch />
            </Form.Item>
          ) : (
            <Form.Item
              label={intl.formatMessage({ id: "redirect.keepArgs" })}
              name="keepArgs"
              valuePropName="checked"
              help={intl.formatMessage({ id: "redirect.keepArgsHelp" })}
            >
              <Switch />
            </Form.Item>
          )}
        </>
      )}
      {/* 域名跳转 */}
      {redirectType === "domain" && (
        <>
          <Form.Item
            label={intl.formatMessage({ id: "redirect.allDomainsSwitch" })}
            name="domainsAll"
            valuePropName="checked"
            help={intl.formatMessage({ id: "redirect.allDomainsHelp" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            required
            label={intl.formatMessage({ id: "redirect.beforeDomains" })}
            name="domainsBefore"
            hidden={domainsAll}
            help={intl.formatMessage({ id: "redirect.beforeDomainsHelp" })}
          >
            <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "forms.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
          </Form.Item>
          <Form.Item
            required
            label={intl.formatMessage({ id: "redirect.afterDomain" })}
            name="domainAfter"
            help={intl.formatMessage({ id: "redirect.afterDomainHelp" })}
          >
            <Input placeholder="example.com" />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "redirect.ignorePorts" })}
            name="domainBeforeIgnorePorts"
            valuePropName="checked"
            help={intl.formatMessage({ id: "redirect.ignorePortsHelp" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "redirect.scheme" })}
            name="domainAfterScheme"
            help={intl.formatMessage({ id: "redirect.schemeHelp" })}
          >
            <Select options={schemeOptions} style={{ width: 100 }} />
          </Form.Item>
        </>
      )}
      {/* 端口跳转 */}
      {redirectType === "port" && (
        <>
          <Form.Item
            label={intl.formatMessage({ id: "redirect.allPortsSwitch" })}
            name="portsAll"
            valuePropName="checked"
            help={intl.formatMessage({ id: "redirect.allPortsHelp" })}
          >
            <Switch />
          </Form.Item>
          <Form.Item required label={intl.formatMessage({ id: "redirect.beforePorts" })} name="portsBefore" hidden={portsAll}>
            <MultiTagsInput addTag={intl.formatMessage({ id: "redirect.addPort" })} splitTags={/[, ]+/} />
          </Form.Item>
          <Form.Item required label={intl.formatMessage({ id: "redirect.afterPort" })} name="portAfter" help="">
            <InputNumber placeholder="example.com" />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "redirect.scheme" })}
            name="portAfterScheme"
            help={intl.formatMessage({ id: "redirect.schemeHelp" })}
          >
            <Select options={schemeOptions} style={{ width: 100 }} />
          </Form.Item>
        </>
      )}
      <Form.Item label={intl.formatMessage({ id: "redirect.status" })} name="status">
        <Select
          options={statusOptions.map((option) => (option.value === 0 ? { ...option, label: intl.formatMessage({ id: "common.default" }) } : option))}
          style={{ width: 200 }}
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
                  label={intl.formatMessage({ id: "redirect.exceptDomains" })}
                  name="exceptDomains"
                  help={intl.formatMessage({ id: "redirect.exceptHelp" })}
                >
                  <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "forms.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
                </Form.Item>
                <Form.Item
                  label={intl.formatMessage({ id: "redirect.onlyDomains" })}
                  name="onlyDomains"
                  help={intl.formatMessage({ id: "redirect.onlyHelp" })}
                >
                  <MultiLineArrayTextArea placeholder={intl.formatMessage({ id: "forms.domainPlaceholder" })} autoSize={{ minRows: 3, maxRows: 5 }} />
                </Form.Item>
                <Form.Item label={intl.formatMessage({ id: "redirect.enable" })} name="isOn" valuePropName="checked">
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
