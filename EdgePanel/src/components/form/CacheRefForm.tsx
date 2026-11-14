import { Collapse, Form, FormInstance, FormProps, Input, Select, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { HTTPCacheRef } from "../../pb/models/model_http_cache_policy_pb";
import { SizeCapacityInput, TimeDurationInput } from "../SharedInput";
import { CondUrlAll, CondUrlEq, CondUrlEqIndex, CondUrlExtension, CondUrlPrefix, CondUrlRegexp, CondUrlWildcardMatch } from "../CondDefinitions";
import { MultiTagsInput } from "../MultiListenPortInput";

type CacheRefFormProps<T> = {
  form?: FormInstance;
  onSuccess?: (response?: T | undefined) => void;
  onError?: (error?: string | unknown | undefined) => void;
};

const simpleCondTypes = ["url-extension", "url-eq-index", "url-all", "url-prefix", "url-eq", "url-wildcard-match", "url-regexp"];

// 缓存条件
function CacheRefForm({ form, onSuccess, onError, ...props }: CacheRefFormProps<HTTPCacheRef> & FormProps) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `cacheRef.${id}` });
  const simpleCondType = Form.useWatch(["simpleCond", "type"], form);
  const isReverse = Form.useWatch("isReverse", form);

  const renderSimpleCondComponent = () => {
    switch (simpleCondType) {
      case "url-extension":
        return <CondUrlExtension />;
      case "url-eq-index":
        return <CondUrlEqIndex />;
      case "url-all":
        return <CondUrlAll />;
      case "url-prefix":
        return <CondUrlPrefix />;
      case "url-eq":
        return <CondUrlEq />;
      case "url-wildcard-match":
        return <CondUrlWildcardMatch />;
      case "url-regexp":
        return <CondUrlRegexp />;
      // TODO 参数匹配
      default:
        return text("unsupportedType");
    }
  };

  const onFinish = (values: HTTPCacheRef) => {
    onSuccess?.(form?.getFieldsValue(true) ?? values);
  };

  return (
    <Form form={form} name="cacheRefForm" onFinish={onFinish} onFinishFailed={onError} labelWrap {...props}>
      <Form.Item hidden name="id">
        <Input />
      </Form.Item>{" "}
      {/* 临时ID */}
      <Form.Item hidden name="isReverse">
        <Input />
      </Form.Item>{" "}
      {/* 反向条件，即不缓存 */}
      <Form.Item required label={text("target")} name={["simpleCond", "type"]} help={text("complexUnsupported")}>
        <Select options={simpleCondTypes.map((value) => ({ value, label: intl.formatMessage({ id: `conditionType.${value}` }) }))} />
      </Form.Item>
      <Form.Item required name={["simpleCond"]} noStyle>
        {renderSimpleCondComponent()}
      </Form.Item>
      {isReverse ? null : (
        <>
          <Form.Item label={text("ignoreCase")} name={["simpleCond", "isCaseInsensitive"]} valuePropName="checked" help={text("ignoreCaseHelp")}>
            <Switch />
          </Form.Item>

          <Form.Item required label={text("life")} name="life" help={text("lifeHelp")}>
            <TimeDurationInput minUnit="minute" />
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
                    <Form.Item label={text("key")} name="key">
                      <Input />
                    </Form.Item>
                    {/* TODO 请求方法限制 */}
                    {/* TODO 客户端过期时间 */}
                    <Form.Item label={text("maxSize")} name="maxSize" help={text("maxSizeHelp")}>
                      <SizeCapacityInput />
                    </Form.Item>
                    <Form.Item label={text("minSize")} name="minSize" help={text("minSizeHelp")}>
                      <SizeCapacityInput />
                    </Form.Item>
                    <Form.Item label={text("partial")} name="allowPartialContent" valuePropName="checked" help={text("partialHelp")}>
                      <Switch />
                    </Form.Item>
                    <Form.Item label={text("forcePartial")} name="forcePartialContent" valuePropName="checked" help={text("forcePartialHelp")}>
                      <Switch />
                    </Form.Item>
                    <Form.Item label={text("forwardRange")} name="alwaysForwardRangeRequest" valuePropName="checked" help={text("forwardRangeHelp")}>
                      <Switch />
                    </Form.Item>
                    {/* TODO 状态码 */}
                    <Form.Item label={text("status")} name="status" help={text("statusHelp")}>
                      <MultiTagsInput addTag={text("addStatus")} splitTags={/[, ]+/} />
                    </Form.Item>
                    <Form.Item label={text("skipDirectives")} name="skipCacheControlValues" help={text("skipDirectivesHelp")}>
                      <MultiTagsInput addTag={text("addDirective")} splitTags={/[, ]+/} />
                    </Form.Item>
                    <Form.Item label={text("skipCookie")} name="skipSetCookie" valuePropName="checked" help={text("skipCookieHelp")}>
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      label={text("requestNoCache")}
                      name="enableRequestCachePragma"
                      valuePropName="checked"
                      help={text("requestNoCacheHelp")}
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item label={text("ifNoneMatch")} name="enableIfNoneMatch" valuePropName="checked" help={text("conditionalHelp")}>
                      <Switch />
                    </Form.Item>
                    <Form.Item label={text("ifModifiedSince")} name="enableIfModifiedSince" valuePropName="checked" help={text("conditionalHelp")}>
                      <Switch />
                    </Form.Item>
                    <Form.Item label={text("async")} name="enableReadingOriginAsync" valuePropName="checked" help={text("asyncHelp")}>
                      <Switch />
                    </Form.Item>
                    <Form.Item label={text("chunked")} name="allowChunkedEncoding" valuePropName="checked" help={text("chunkedHelp")}>
                      <Switch />
                    </Form.Item>
                  </>
                ),
              },
            ]}
          />
        </>
      )}
    </Form>
  );
}

export default CacheRefForm;
