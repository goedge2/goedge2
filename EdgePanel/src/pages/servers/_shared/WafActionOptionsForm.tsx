import { Button, Collapse, Form, Input, InputNumber, Select, Switch, type FormInstance } from "antd";
import { useIntl } from "@umijs/max";
import { defaultWafPageBody, validateWafCaptchaTemplate, wafCaptchaTypes } from "./wafPolicySettings";

const { TextArea } = Input;

function ChallengeOptions({ name, defaultLife, form }: { name: "captchaOptions" | "jsCookieOptions"; defaultLife: number; form: FormInstance }) {
  const intl = useIntl();
  const integerRules = [{ type: "integer" as const, min: 0, max: 2147483647, message: intl.formatMessage({ id: "wafActions.integer" }) }];
  const maxFails = Form.useWatch([name, "maxFails"], form);
  const isJSCookie = name === "jsCookieOptions";
  return (
    <>
      <Form.Item
        label={intl.formatMessage({ id: "waf.challengeLife" })}
        name={[name, "life"]}
        normalize={(value) => value ?? 0}
        rules={integerRules}
        extra={intl.formatMessage({ id: "waf.challengeLifeHelp" }, { seconds: defaultLife })}
      >
        <InputNumber
          min={0}
          max={2147483647}
          precision={0}
          placeholder={intl.formatMessage({ id: "wafActions.defaultValue" }, { value: defaultLife })}
        />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "waf.maxFails" })}
        name={[name, "maxFails"]}
        normalize={(value) => value ?? 0}
        rules={integerRules}
        extra={
          <>
            {maxFails > 0 && maxFails < 5 ? (
              <span style={{ color: "var(--ant-color-warning)" }}>{intl.formatMessage({ id: "wafActions.failWarning" })}</span>
            ) : null}
            {intl.formatMessage({ id: isJSCookie ? "wafActions.jsFails" : "wafActions.captchaFails" })}
          </>
        }
      >
        <InputNumber
          min={0}
          max={2147483647}
          precision={0}
          placeholder={intl.formatMessage({ id: isJSCookie ? "wafActions.defaultTen" : "wafActions.unlimited" })}
        />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "waf.failBlockTime" })}
        name={[name, "failBlockTimeout"]}
        normalize={(value) => value ?? 0}
        rules={integerRules}
        extra={intl.formatMessage({ id: isJSCookie ? "wafActions.jsTimeout" : "wafActions.captchaTimeout" })}
      >
        <InputNumber
          min={0}
          max={2147483647}
          precision={0}
          placeholder={intl.formatMessage({ id: isJSCookie ? "wafActions.default1800" : "wafActions.noBlock" })}
        />
      </Form.Item>
      <Form.Item
        label={intl.formatMessage({ id: "waf.globalBlock" })}
        name={[name, "failBlockScopeAll"]}
        valuePropName="checked"
        extra={intl.formatMessage({ id: "wafActions.globalHelp" })}
      >
        <Switch />
      </Form.Item>
    </>
  );
}

export default function WafActionOptionsForm({ form }: { form: FormInstance }) {
  const intl = useIntl();
  const integerRules = [{ type: "integer" as const, min: 0, max: 2147483647, message: intl.formatMessage({ id: "wafActions.integer" }) }];
  const statusRules = [{ type: "integer" as const, min: 100, max: 999, message: intl.formatMessage({ id: "wafActions.status" }) }];
  const captchaType = Form.useWatch(["captchaOptions", "captchaType"], form) || "default";
  const customUI = Form.useWatch(["captchaOptions", "uiIsOn"], form);
  const geeTestIsOn = Form.useWatch(["captchaOptions", "geeTestConfig", "isOn"], form);
  const hasCaptchaKey = Form.useWatch(["captchaOptions", "geeTestConfig", "hasCaptchaKey"], { form, preserve: true });
  const showCustomUI = captchaType === "default" && customUI;

  return (
    <Collapse
      ghost
      items={[
        {
          key: "block",
          label: intl.formatMessage({ id: "waf.actionBlock" }),
          forceRender: true,
          children: (
            <>
              <Form.Item
                label={intl.formatMessage({ id: "waf.httpStatus" })}
                name={["blockOptions", "statusCode"]}
                rules={statusRules}
                extra={intl.formatMessage({ id: "waf.blockStatusHelp" })}
              >
                <InputNumber min={100} max={999} precision={0} placeholder="403" />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.blockBody" })}
                name={["blockOptions", "body"]}
                extra={intl.formatMessage({ id: "waf.blockBodyHelp" })}
              >
                <TextArea rows={4} placeholder="Blocked By WAF" />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.blockUrl" })}
                name={["blockOptions", "url"]}
                extra={intl.formatMessage({ id: "waf.blockUrlHelp" })}
              >
                <Input placeholder="https://..." />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.blockDuration" })}
                name={["blockOptions", "timeout"]}
                normalize={(value) => value ?? 0}
                rules={integerRules}
                extra={intl.formatMessage({ id: "waf.blockDurationHelp" })}
              >
                <InputNumber min={0} max={2147483647} precision={0} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.maxBlockDuration" })}
                name={["blockOptions", "timeoutMax"]}
                normalize={(value) => value ?? 0}
                rules={integerRules}
                extra={intl.formatMessage({ id: "waf.maxBlockDurationHelp" })}
              >
                <InputNumber min={0} max={2147483647} precision={0} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.globalBlock" })}
                name={["blockOptions", "failBlockScopeAll"]}
                valuePropName="checked"
                extra={intl.formatMessage({ id: "wafActions.globalHelp" })}
              >
                <Switch />
              </Form.Item>
            </>
          ),
        },
        {
          key: "page",
          label: intl.formatMessage({ id: "waf.actionPage" }),
          forceRender: true,
          children: (
            <>
              <Form.Item
                label={intl.formatMessage({ id: "waf.httpStatus" })}
                name={["pageOptions", "status"]}
                rules={statusRules}
                extra={intl.formatMessage({ id: "wafActions.pageStatus" })}
              >
                <InputNumber min={100} max={999} precision={0} placeholder="403" />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.pageContent" })}
                name={["pageOptions", "body"]}
                extra={intl.formatMessage(
                  { id: "waf.pageContentHelp" },
                  { remoteAddr: "{remoteAddr}", serverAddr: "{serverAddr}", requestId: "{requestId}" },
                )}
              >
                <TextArea rows={8} spellCheck={false} />
              </Form.Item>
              <Form.Item label=" " colon={false}>
                <Button onClick={() => form.setFieldValue(["pageOptions", "body"], defaultWafPageBody)}>
                  {intl.formatMessage({ id: "waf.useTemplate" })}
                </Button>
              </Form.Item>
            </>
          ),
        },
        {
          key: "captcha",
          label: intl.formatMessage({ id: "waf.actionCaptcha" }),
          forceRender: true,
          children: (
            <>
              <Form.Item
                label={intl.formatMessage({ id: "waf.defaultChallenge" })}
                name={["captchaOptions", "captchaType"]}
                dependencies={[["captchaOptions", "geeTestConfig", "isOn"]]}
                rules={[
                  {
                    validator: async (_, value) => {
                      if (value === "geetest" && !geeTestIsOn) throw new Error(intl.formatMessage({ id: "wafActions.geetestRequired" }));
                    },
                  },
                ]}
                extra={
                  wafCaptchaTypes.some((item) => item.value === captchaType) ? intl.formatMessage({ id: `wafActions.${captchaType}Help` }) : undefined
                }
              >
                <Select options={wafCaptchaTypes.map(({ value }) => ({ value, label: intl.formatMessage({ id: `wafActions.${value}` }) }))} />
              </Form.Item>
              <ChallengeOptions name="captchaOptions" defaultLife={600} form={form} />
              <Form.Item
                label={intl.formatMessage({ id: "waf.countLetters" })}
                name={["captchaOptions", "countLetters"]}
                hidden={captchaType !== "default"}
                extra={intl.formatMessage({ id: "wafActions.digitsHelp" })}
              >
                <Select
                  options={Array.from({ length: 10 }, (_, index) => ({
                    label: intl.formatMessage({ id: "wafActions.digits" }, { count: index + 1 }),
                    value: index + 1,
                  }))}
                />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.customUi" })}
                name={["captchaOptions", "uiIsOn"]}
                valuePropName="checked"
                hidden={captchaType !== "default"}
                extra={intl.formatMessage({ id: "wafActions.customHelp" })}
              >
                <Switch />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.pageTitle" })}
                name={["captchaOptions", "uiTitle"]}
                hidden={!showCustomUI}
                extra={intl.formatMessage({ id: "wafActions.titleHelp" })}
              >
                <Input placeholder={intl.formatMessage({ id: "wafActions.defaultTitle" })} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.buttonTitle" })}
                name={["captchaOptions", "uiButtonTitle"]}
                hidden={!showCustomUI}
                extra={intl.formatMessage({ id: "wafActions.buttonHelp" })}
              >
                <Input placeholder={intl.formatMessage({ id: "wafActions.submit" })} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.showRequestId" })}
                name={["captchaOptions", "uiShowRequestId"]}
                valuePropName="checked"
                hidden={!showCustomUI}
                extra={intl.formatMessage({ id: "wafActions.requestIdHelp" })}
              >
                <Switch />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.css" })}
                name={["captchaOptions", "uiCss"]}
                hidden={!showCustomUI}
                extra={intl.formatMessage({ id: "wafActions.cssHelp" }, { tag: "<style>" })}
              >
                <TextArea rows={4} spellCheck={false} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.headerPrompt" })}
                name={["captchaOptions", "uiPrompt"]}
                hidden={!showCustomUI}
                extra={intl.formatMessage({ id: "wafActions.headerHelp" })}
              >
                <TextArea rows={3} spellCheck={false} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.footerPrompt" })}
                name={["captchaOptions", "uiFooter"]}
                hidden={!showCustomUI}
                extra={intl.formatMessage({ id: "wafActions.footerHelp" })}
              >
                <TextArea rows={3} spellCheck={false} />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.pageTemplate" })}
                name={["captchaOptions", "uiBody"]}
                messageVariables={{ body: "${body}" }}
                hidden={!showCustomUI}
                dependencies={[
                  ["captchaOptions", "uiIsOn"],
                  ["captchaOptions", "captchaType"],
                ]}
                rules={[
                  {
                    validator: async (_, value) => {
                      const error = showCustomUI ? validateWafCaptchaTemplate(value) : undefined;
                      if (error)
                        throw new Error(
                          intl.formatMessage(
                            { id: value?.includes("${body}") ? "wafActions.templateForm" : "wafActions.templateRequired" },
                            { body: "${body}", form: "<form></form>" },
                          ),
                        );
                    },
                  },
                ]}
                extra={intl.formatMessage({ id: "wafActions.templateHelp" }, { body: "${body}", form: "<form></form>" })}
              >
                <TextArea rows={6} spellCheck={false} placeholder="<main>${body}</main>" />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.allowGeeTest" })}
                name={["captchaOptions", "geeTestConfig", "isOn"]}
                valuePropName="checked"
                extra={intl.formatMessage({ id: "wafActions.geetestHelpText" })}
              >
                <Switch />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.geetestId" })}
                name={["captchaOptions", "geeTestConfig", "captchaId"]}
                hidden={!geeTestIsOn}
                rules={[{ required: geeTestIsOn, whitespace: true, message: intl.formatMessage({ id: "wafActions.enterId" }) }]}
                extra={intl.formatMessage({ id: "wafActions.consoleHelp" })}
              >
                <Input maxLength={100} spellCheck={false} autoComplete="off" />
              </Form.Item>
              <Form.Item
                label={intl.formatMessage({ id: "waf.geetestKey" })}
                name={["captchaOptions", "geeTestConfig", "captchaKey"]}
                hidden={!geeTestIsOn}
                rules={[{ required: geeTestIsOn && !hasCaptchaKey, whitespace: true, message: intl.formatMessage({ id: "wafActions.enterKey" }) }]}
                extra={intl.formatMessage({ id: hasCaptchaKey ? "wafActions.keySaved" : "wafActions.keyNew" })}
              >
                <Input.Password
                  maxLength={100}
                  autoComplete="new-password"
                  placeholder={intl.formatMessage({ id: hasCaptchaKey ? "wafActions.keyKeep" : "wafActions.keyInput" })}
                />
              </Form.Item>
            </>
          ),
        },
        {
          key: "jscookie",
          label: intl.formatMessage({ id: "waf.actionJsCookie" }),
          forceRender: true,
          children: <ChallengeOptions name="jsCookieOptions" defaultLife={3600} form={form} />,
        },
      ]}
    />
  );
}
