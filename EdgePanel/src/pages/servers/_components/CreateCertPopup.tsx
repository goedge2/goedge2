import { App, Form, Input, Modal, Radio } from "antd";
import { request, useIntl } from "@umijs/max";
import { useState } from "react";

import type { CreateSSLCertRequest, CreateSSLCertResponse } from "@/pb/service_ssl_cert_pb";
import { MultiLineArrayTextArea } from "@/components/MultiLineArrayTextArea";
import { DnsProviderSelector } from "@/components/DnsProviderSelector";
import { getErrorMessage } from "@/utils";

type CreateCertPopupProps = {
  onCancel?: () => void;
  onOk?: (sslCertId?: bigint) => void;
  initialDnsNames?: string[];
};

export const CreateCertPopup = ({ onCancel, onOk, initialDnsNames }: CreateCertPopupProps) => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `cert.${id}` });
  const { modal } = App.useApp();

  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState<boolean>(false);

  const type = Form.useWatch("type", form);
  const authType = Form.useWatch("acmeAuthType", form);

  const onFinish = async (values: CreateSSLCertRequest) => {
    try {
      setConfirmLoading(true);
      const response = await request<CreateSSLCertResponse>("/api/cert", {
        method: "POST",
        data: values,
      });
      if (onOk) {
        onOk(response.sslCertId);
      }
    } catch (error) {
      console.error("创建证书失败:", error);
      modal.error({
        title: intl.formatMessage({ id: "common.createFailed" }),
        content: getErrorMessage(error, text("unknownError")),
      });
      return;
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <Modal
      open={true}
      title={text("uploadTitle")}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={confirmLoading}
      width={{
        xs: "90%",
        sm: "80%",
        md: "70%",
        lg: "60%",
        xl: "50%",
        xxl: "50%",
      }}
    >
      <Form form={form} layout="vertical" onFinish={onFinish} labelCol={{ span: 3 }} wrapperCol={{ span: 24 }}>
        <Form.Item
          label={text("type")}
          name="type"
          layout="horizontal"
          initialValue="automatic"
          help={type === "automatic" ? text("automaticHelp") : type === "acme" ? text("acmeHelp") : type === "upload" ? text("uploadHelp") : ""}
        >
          <Radio.Group>
            <Radio value="automatic">{text("automatic")}</Radio>
            <Radio value="acme">{text("acme")}</Radio>
            <Radio value="upload">{text("upload")}</Radio>
          </Radio.Group>
        </Form.Item>

        {(type === "automatic" || type === "acme") && (
          <Form.Item
            label={text("domains")}
            help={text("domainsHelpApply")}
            name="dnsNames"
            initialValue={initialDnsNames}
            rules={[{ required: true, message: text("domainsRequired") }]}
          >
            <MultiLineArrayTextArea autoSize={{ minRows: 4, maxRows: 6 }} spellCheck={false} placeholder={text("domainsPlaceholder")} />
          </Form.Item>
        )}

        {type === "acme" && (
          <>
            <Form.Item
              label={text("provider")}
              name="acmeProvider"
              layout="horizontal"
              initialValue="letsencrypt"
              rules={[{ required: true, message: text("providerRequired") }]}
            >
              <Radio.Group>
                <Radio value="letsencrypt">Let's Encrypt</Radio>
                <Radio value="zerossl">ZeroSSL</Radio>
                <Radio value="buypass">BuyPass</Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item
              label={text("authType")}
              name="acmeAuthType"
              layout="horizontal"
              initialValue="http"
              rules={[{ required: true, message: text("authTypeRequired") }]}
              help={authType === "http" ? text("httpHelp") : authType === "dns" ? text("dnsHelp") : ""}
            >
              <Radio.Group>
                <Radio value="http">{text("http")}</Radio>
                <Radio value="dns">{text("dns")}</Radio>
              </Radio.Group>
            </Form.Item>
            {authType === "dns" && (
              <Form.Item label={text("dnsProvider")} name="acmeDnsProviderId" rules={[{ required: true, message: text("dnsProviderRequired") }]}>
                <DnsProviderSelector />
              </Form.Item>
            )}
          </>
        )}

        {type === "upload" && (
          <>
            <Form.Item
              label={text("name")}
              name="name"
              layout="horizontal"
              initialValue="用户上传证书"
              rules={[{ required: true, message: text("nameRequired") }]}
            >
              <Input placeholder={text("namePlaceholder")} />
            </Form.Item>
            <Form.Item label={text("certContent")} name="certData" rules={[{ required: true, message: text("contentRequired") }]}>
              <Input.TextArea
                placeholder={"-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"}
                autoSize={{ minRows: 4, maxRows: 8 }}
                spellCheck={false}
              />
            </Form.Item>
            <Form.Item label={text("keyContent")} name="keyData" rules={[{ required: true, message: text("keyRequired") }]}>
              <Input.TextArea
                placeholder={"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"}
                autoSize={{ minRows: 4, maxRows: 8 }}
                spellCheck={false}
              />
            </Form.Item>
            <Form.Item label={text("description")} name="description">
              <Input.TextArea placeholder={text("descriptionPlaceholder")} autoSize={{ minRows: 2, maxRows: 6 }} />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  );
};
