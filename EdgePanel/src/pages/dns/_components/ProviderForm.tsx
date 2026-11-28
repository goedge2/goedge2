import { Modal, Form, Input, Select, InputNumber, Collapse, App } from "antd";
import { request, useIntl } from "@umijs/max";
import { useState, useEffect, useRef } from "react";
import type { DNSProvider } from "@/pb/models/model_dns_provider_pb";
import type { DNSProviderType } from "@/pb/service_dns_provider_pb";
import { ProviderForms } from "@/pages/dns/_shared/providers";
import { CompactField } from "@/components/SharedInput";
import { getErrorMessage } from "@/utils";
import { cloudFlareDefaultAPIType } from "../_shared/providers/cloudFlareApiType";
import { isRegistrarType, registrarEditParams } from "../_shared/providers/registrarFields";
import { RegistrarForm } from "../_shared/providers/Registrar";
import { hasPanelMessage } from "@/runtime/i18n";

const { Option } = Select;

interface ProviderFormProps {
  provider?: DNSProvider;
  onCancel: () => void;
  onOk: () => void;
}

type ProviderFormValues = {
  name: string;
  type: string;
  minTTL?: number;
  apiParams?: Record<string, unknown>;
};

export const ProviderForm = ({ provider, onCancel, onOk }: ProviderFormProps) => {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const { modal } = App.useApp();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [providerTypes, setProviderTypes] = useState<DNSProviderType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(false);

  const isEdit = !!provider;
  const selectedType = Form.useWatch("type", form);

  useEffect(() => {
    // Fetch provider types
    const fetchTypes = async () => {
      try {
        setLoadingTypes(true);
        const data = await request<{ providerTypes?: DNSProviderType[] }>("/api/dns/provider/types");
        if (data?.providerTypes) {
          setProviderTypes(data.providerTypes);
        }
      } catch (err) {
        console.error("Failed to load provider types", err);
        modal.error({
          title: intlRef.current.formatMessage({ id: "dns.loadTypesFailed" }),
          content: getErrorMessage(err, intlRef.current.formatMessage({ id: "login.requestFailed" })),
        });
      } finally {
        setLoadingTypes(false);
      }
    };

    fetchTypes();

    // If edit mode, load provider details
    if (isEdit && provider?.id) {
      const fetchProvider = async () => {
        try {
          const data = await request<{ dnsProvider?: DNSProvider }>(`/api/dns/provider/${provider.id}`);
          if (data?.dnsProvider) {
            const p = data.dnsProvider;
            const apiParams = registrarEditParams(p.type, p.apiParams || {});

            // For DNSPod, determine apiType based on fields present if missing
            // Ideally apiType is already in apiParams, but if legacy data is missing it:
            if (p.type === "dnspod" && !apiParams.apiType) {
              if (apiParams.id && apiParams.token) apiParams.apiType = "dnsPodToken";
              else if (apiParams.accessKeyId && apiParams.accessKeySecret) apiParams.apiType = "tencentDNS";
            }

            form.setFieldsValue({
              name: p.name,
              type: p.type,
              minTTL: p.minTTL,
              apiParams: apiParams,
            });
          }
        } catch (err) {
          console.error("Failed to load provider details", err);
          modal.error({
            title: intlRef.current.formatMessage({ id: "dns.loadProviderFailed" }),
            content: getErrorMessage(err, intlRef.current.formatMessage({ id: "login.requestFailed" })),
          });
        }
      };
      fetchProvider();
    } else {
      // Create mode defaults
      form.setFieldsValue({
        minTTL: 0,
        apiParams: {
          apiType: "dnsPodToken", // Default for DNSPod if selected
        },
      });
    }
  }, [isEdit, provider, modal, form]);

  const handleTypeChange = (type: string) => {
    // Clear apiParams when switching types to avoid pollution
    form.setFieldValue("apiParams", type === "cloudFlare" ? { apiType: cloudFlareDefaultAPIType } : {});
  };

  const onFinish = async (values: ProviderFormValues) => {
    try {
      setConfirmLoading(true);

      const { name, type, minTTL = 0, apiParams } = values;

      if (isEdit && provider) {
        await request(`/api/dns/provider/${provider.id}`, {
          method: "PUT",
          data: {
            dnsProviderId: provider.id,
            name,
            apiParams: apiParams ?? (isRegistrarType(type) ? {} : undefined),
            minTTL: Number(minTTL) || 0,
          },
        });
      } else {
        await request("/api/dns/provider", {
          method: "POST",
          data: {
            name,
            type,
            apiParams,
            minTTL: Number(minTTL) || 0,
          },
        });
      }

      if (onOk) onOk();
    } catch (error) {
      console.error(isEdit ? "修改DNS服务商失败:" : "创建DNS服务商失败:", error);
      modal.error({
        title: isEdit ? intl.formatMessage({ id: "dns.editFailed" }) : intl.formatMessage({ id: "dns.createFailed" }),
        content: getErrorMessage(error, intl.formatMessage({ id: "common.unknown" })),
      });
    } finally {
      setConfirmLoading(false);
    }
  };

  const ProviderFormComponent = selectedType ? ProviderForms[selectedType] : null;

  return (
    <Modal
      open={true}
      title={isEdit ? intl.formatMessage({ id: "dns.editProvider" }) : intl.formatMessage({ id: "dns.addProviderTitle" })}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={confirmLoading}
      width={{ xs: "90%", sm: "80%", md: "70%", lg: "60%", xl: "50%", xxl: "40%" }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={{
          minTTL: 0,
        }}
      >
        <Form.Item
          name="name"
          label={intl.formatMessage({ id: "dns.accountDescription" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "dns.enterAccountDescription" }) }, { max: 50 }]}
          extra={intl.formatMessage({ id: "dns.accountDescriptionHelp" })}
        >
          <Input placeholder={intl.formatMessage({ id: "dns.accountPlaceholder" })} />
        </Form.Item>

        <Form.Item
          name="type"
          label={intl.formatMessage({ id: "dns.providerType" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "dns.chooseProviderType" }) }]}
        >
          {isEdit ? (
            <Select disabled>
              {providerTypes.map((t) => (
                <Option key={t.code} value={t.code}>
                  {hasPanelMessage(`dnsProviderType.${t.code}`) ? intl.formatMessage({ id: `dnsProviderType.${t.code}` }) : t.name}
                </Option>
              ))}
            </Select>
          ) : (
            <Select placeholder={intl.formatMessage({ id: "dns.chooseProvider" })} loading={loadingTypes} onChange={handleTypeChange}>
              {providerTypes.map((t) => (
                <Option key={t.code} value={t.code}>
                  {hasPanelMessage(`dnsProviderType.${t.code}`) ? intl.formatMessage({ id: `dnsProviderType.${t.code}` }) : t.name}
                </Option>
              ))}
            </Select>
          )}
        </Form.Item>

        {selectedType && isRegistrarType(selectedType) ? (
          <RegistrarForm key={selectedType} type={selectedType} isEdit={isEdit} />
        ) : (
          ProviderFormComponent && <ProviderFormComponent />
        )}

        <Collapse
          ghost
          items={[
            {
              key: "more",
              label: intl.formatMessage({ id: "settings.more" }),
              children: (
                <Form.Item name="minTTL" label={intl.formatMessage({ id: "dns.minTTL" })} extra={intl.formatMessage({ id: "dns.minTTLHelp" })}>
                  <CompactField addonAfter={intl.formatMessage({ id: "shared.seconds" })} block>
                    <InputNumber style={{ width: "100%" }} min={0} />
                  </CompactField>
                </Form.Item>
              ),
            },
          ]}
        />
      </Form>
    </Modal>
  );
};
