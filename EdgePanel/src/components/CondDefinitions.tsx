import { Form, Input } from "antd";
import { useIntl } from "@umijs/max";
import { useEffect, useMemo, useState } from "react";
import { CustomFormItemProps } from "../utils";
import type { HTTPRequestCond } from "../pb/models/model_config_shared_pb";
import { MultiTagsInput } from "./MultiListenPortInput";
import { isEqual } from "lodash-es";

// 条件定义

// URL 扩展名条件
export const CondUrlExtension = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  const exts = useMemo(() => {
    if (value && value.value) {
      try {
        const parsed = JSON.parse(value.value);
        return Array.isArray(parsed) ? (parsed as string[]) : [];
      } catch {
        // 忽略 JSON 解析错误，默认值为空数组
      }
    }
    return [];
  }, [value]);

  const handleChange = (exts?: string[] | null) => {
    try {
      const extsJSON = JSON.stringify(exts);
      const cond = {
        ...value,
        isRequest: true,
        param: "${requestPathLowerExtension}",
        operator: "in",
        value: extsJSON,
      } as HTTPRequestCond;
      onChange?.(cond);
    } catch {
      // 忽略JSON序列化错误
    }
  };

  return (
    <Form.Item required label={intl.formatMessage({ id: "condition.extensionList" })} help={intl.formatMessage({ id: "condition.extensionHelp" })}>
      <MultiTagsInput value={exts} addTag={intl.formatMessage({ id: "condition.addExtension" })} splitTags={/[, ]+/} onChange={handleChange} />
    </Form.Item>
  );
};

// 首页
export const CondUrlEqIndex = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  useEffect(() => {
    const cond = {
      ...value,
      isRequest: true,
      param: "${requestPath}",
      operator: "eq",
      value: "/",
    } as HTTPRequestCond;
    if (!isEqual(value, cond)) {
      onChange?.(cond);
    }
  }, [onChange, value]);

  return (
    <Form.Item required label={intl.formatMessage({ id: "condition.urlPath" })} help={intl.formatMessage({ id: "condition.urlIndexHelp" })}>
      <Input value="/" disabled />
    </Form.Item>
  );
};

// 全站
export const CondUrlAll = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  useEffect(() => {
    const cond = {
      ...value,
      isRequest: true,
      param: "${requestPath}",
      operator: "prefix",
      value: "/",
    } as HTTPRequestCond;
    if (!isEqual(value, cond)) {
      onChange?.(cond);
    }
  }, [onChange, value]);

  return (
    <Form.Item required label={intl.formatMessage({ id: "condition.urlPath" })} help={intl.formatMessage({ id: "condition.urlAllHelp" })}>
      <Input value="/" disabled />
    </Form.Item>
  );
};

// URL目录前缀
export const CondUrlPrefix = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  const [prefix, setPrefix] = useState(value?.value);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPrefix(e.target.value);
  };

  const handleInputConfirm = () => {
    const cond = {
      ...value,
      isRequest: true,
      param: "${requestPath}",
      operator: "prefix",
      value: prefix,
    } as HTTPRequestCond;
    if (!isEqual(value, cond)) {
      onChange?.(cond);
    }
  };

  return (
    <Form.Item required label={intl.formatMessage({ id: "condition.urlPrefix" })} help={intl.formatMessage({ id: "condition.urlPrefixHelp" })}>
      <Input value={prefix} onChange={handleInputChange} onBlur={handleInputConfirm} onPressEnter={handleInputConfirm} />
    </Form.Item>
  );
};

// URL完整路径
export const CondUrlEq = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  const [prefix, setPrefix] = useState(value?.value);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPrefix(e.target.value);
  };

  const handleInputConfirm = () => {
    const cond = {
      ...value,
      isRequest: true,
      param: "${requestPath}",
      operator: "eq",
      value: prefix,
    } as HTTPRequestCond;
    if (!isEqual(value, cond)) {
      onChange?.(cond);
    }
  };

  return (
    <Form.Item required label={intl.formatMessage({ id: "condition.urlPath" })} help={intl.formatMessage({ id: "condition.urlEqHelp" })}>
      <Input value={prefix} onChange={handleInputChange} onBlur={handleInputConfirm} onPressEnter={handleInputConfirm} />
    </Form.Item>
  );
};

// URL通配符
export const CondUrlWildcardMatch = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  const [prefix, setPrefix] = useState(value?.value);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPrefix(e.target.value);
  };

  const handleInputConfirm = () => {
    const cond = {
      ...value,
      isRequest: true,
      param: "${requestPath}",
      operator: "wildcard match",
      value: prefix,
    } as HTTPRequestCond;
    if (!isEqual(value, cond)) {
      onChange?.(cond);
    }
  };

  return (
    <Form.Item required label={intl.formatMessage({ id: "condition.wildcard" })} help={intl.formatMessage({ id: "condition.wildcardHelp" })}>
      <Input value={prefix} onChange={handleInputChange} onBlur={handleInputConfirm} onPressEnter={handleInputConfirm} />
    </Form.Item>
  );
};

// URL正则表达式
export const CondUrlRegexp = ({ value, onChange }: CustomFormItemProps<HTTPRequestCond>) => {
  const intl = useIntl();
  const [prefix, setPrefix] = useState(value?.value);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPrefix(e.target.value);
  };

  const handleInputConfirm = () => {
    const cond = {
      ...value,
      isRequest: true,
      param: "${requestPath}",
      operator: "regexp",
      value: prefix,
    } as HTTPRequestCond;
    if (!isEqual(value, cond)) {
      onChange?.(cond);
    }
  };

  return (
    <Form.Item required label={intl.formatMessage({ id: "shared.regexp" })} help={intl.formatMessage({ id: "condition.regexpHelp" })}>
      <Input value={prefix} onChange={handleInputChange} onBlur={handleInputConfirm} onPressEnter={handleInputConfirm} />
    </Form.Item>
  );
};
