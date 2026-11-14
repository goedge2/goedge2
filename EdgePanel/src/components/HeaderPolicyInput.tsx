import { Button, Form, InputNumber, Modal, Popconfirm, Space, Switch, Table, TableProps } from "antd";
import type { HTTPHeader, HTTPHeaderPolicy } from "../pb/models/model_http_web_pb";
import { CustomFormItemProps } from "../utils";
import { useState } from "react";
import { useIntl } from "@umijs/max";
import { HttpHeaderForm } from "./form/HttpHeaderForm";
import { MultiTagsInput } from "./MultiListenPortInput";
import { CompactField } from "./SharedInput";

let tmpId = -1; // 临时ID，供新建 header 使用

type HeaderPolicyInputProps = {
  isResponse?: boolean;
};

// HTTP 报头，Request Header 与 ResponseHeader
export const HeaderPolicyInput = ({ value: headerPolicy, onChange, isResponse }: HeaderPolicyInputProps & CustomFormItemProps<HTTPHeaderPolicy>) => {
  const intl = useIntl();
  const [popupForm] = Form.useForm();
  const [showPopup, setShowPopup] = useState(false);

  const headerColumns: TableProps<HTTPHeader>["columns"] = [
    {
      title: intl.formatMessage({ id: "common.name" }),
      dataIndex: "name",
    },
    {
      title: intl.formatMessage({ id: "common.value" }),
      dataIndex: "value",
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      key: "action",
      render: (_, header) => (
        <Space size="middle">
          <a onClick={() => createPopup(header)}>{intl.formatMessage({ id: "common.edit" })}</a>
          <Popconfirm
            title={intl.formatMessage({ id: "common.confirmDelete" })}
            onConfirm={() => {
              const newHeaders = headerPolicy?.setHeaders.filter((r) => r.id !== header.id) ?? [];
              onChange?.({ ...headerPolicy, setHeaders: newHeaders } as HTTPHeaderPolicy);
            }}
          >
            <a>{intl.formatMessage({ id: "common.delete" })}</a>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 提交表单
  const handleHeaderSave = () => {
    popupForm.submit();
  };

  const createPopup = (header?: HTTPHeader) => {
    if (!header) {
      header = {
        id: String(tmpId--),
        isOn: true,
      } as HTTPHeader;
    }

    popupForm.resetFields();
    popupForm.setFieldsValue(header);
    setShowPopup(true);
  };

  // 保存到表格
  const handleSuccess = (header?: HTTPHeader) => {
    if (!header) return;

    let isNew = true;
    const oldHeaders = headerPolicy?.setHeaders ?? [];
    const newHeaders = oldHeaders.map((r) => {
      if (r.id === header.id) {
        isNew = false;
        return header;
      }
      return r;
    });

    if (isNew) {
      newHeaders?.push(header);
    }
    const newHeaderPolicy = { ...headerPolicy, setHeaders: newHeaders } as HTTPHeaderPolicy;

    onChange?.(newHeaderPolicy);
    setShowPopup(false);
  };

  // 删除报头
  const handleDeleteHeader = (headers?: string[] | null) => {
    const newHeaderPolicy = { ...headerPolicy, deleteHeaders: headers } as HTTPHeaderPolicy;
    onChange?.(newHeaderPolicy);
  };

  // 非标报头
  const handleNonStanderHeader = (headers?: string[] | null) => {
    const newHeaderPolicy = { ...headerPolicy, nonStandardHeaders: headers } as HTTPHeaderPolicy;
    onChange?.(newHeaderPolicy);
  };

  return (
    <>
      <Space style={{ marginBottom: 10 }}>
        <Button onClick={() => createPopup()}>{intl.formatMessage({ id: "common.add" })}</Button>
      </Space>

      <Table<HTTPHeader> columns={headerColumns} dataSource={headerPolicy?.setHeaders} size="small" rowKey="id" pagination={false} />
      <Form.Item label={intl.formatMessage({ id: "header.delete" })} help={intl.formatMessage({ id: "header.deleteHelp" })}>
        <MultiTagsInput
          value={headerPolicy?.deleteHeaders}
          onChange={handleDeleteHeader}
          addTag={intl.formatMessage({ id: "common.add" })}
          splitTags={/[, ]+/}
        />
      </Form.Item>
      <Form.Item label={intl.formatMessage({ id: "header.nonStandard" })} help={intl.formatMessage({ id: "header.nonStandardHelp" })}>
        <MultiTagsInput
          value={headerPolicy?.nonStandardHeaders}
          onChange={handleNonStanderHeader}
          addTag={intl.formatMessage({ id: "common.add" })}
          splitTags={/[, ]+/}
        />
      </Form.Item>

      {isResponse && (
        <>
          <Form.Item label={intl.formatMessage({ id: "header.cors" })} help={intl.formatMessage({ id: "header.corsHelp" })}>
            <Switch
              value={headerPolicy?.cors?.isOn}
              onChange={(checked) => {
                const cors = { ...headerPolicy?.cors, isOn: checked };
                const newPolicy = { ...headerPolicy, cors: cors } as HTTPHeaderPolicy;
                onChange?.(newPolicy);
              }}
            />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "header.allowMethods" })}
            help={intl.formatMessage({ id: "header.allowMethodsHelp" })}
            hidden={!headerPolicy?.cors?.isOn}
          >
            <MultiTagsInput
              addTag={intl.formatMessage({ id: "common.add" })}
              splitTags={/[, ]+/}
              value={headerPolicy?.cors?.allowMethods}
              onChange={(value) => {
                const cors = { ...headerPolicy?.cors, allowMethods: value };
                const newPolicy = { ...headerPolicy, cors: cors } as HTTPHeaderPolicy;
                onChange?.(newPolicy);
              }}
            />
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "header.maxAge" })}
            help={intl.formatMessage({ id: "header.maxAgeHelp" })}
            hidden={!headerPolicy?.cors?.isOn}
          >
            <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })}>
              <InputNumber
                value={headerPolicy?.cors?.maxAge}
                onChange={(value) => {
                  const cors = { ...headerPolicy?.cors, maxAge: value };
                  const newPolicy = { ...headerPolicy, cors: cors } as HTTPHeaderPolicy;
                  onChange?.(newPolicy);
                }}
              />
            </CompactField>
          </Form.Item>
          <Form.Item
            label={intl.formatMessage({ id: "header.exposeHeaders" })}
            help={intl.formatMessage({ id: "header.exposeHeadersHelp" })}
            hidden={!headerPolicy?.cors?.isOn}
          >
            <MultiTagsInput
              addTag={intl.formatMessage({ id: "common.add" })}
              splitTags={/[, ]+/}
              value={headerPolicy?.cors?.exposeHeaders}
              onChange={(value) => {
                const cors = { ...headerPolicy?.cors, exposeHeaders: value };
                const newPolicy = { ...headerPolicy, cors: cors } as HTTPHeaderPolicy;
                onChange?.(newPolicy);
              }}
            />
          </Form.Item>
        </>
      )}

      {showPopup && (
        <Modal
          title={intl.formatMessage({ id: "header.title" })}
          open={true}
          onCancel={() => setShowPopup(false)}
          onOk={handleHeaderSave}
          width={{
            xs: "90%",
            sm: "80%",
            md: "70%",
            lg: "60%",
            xl: "60%",
            xxl: "50%",
          }}
        >
          <HttpHeaderForm form={popupForm} labelCol={{ span: 4 }} onSuccess={handleSuccess} />
        </Modal>
      )}
    </>
  );
};
