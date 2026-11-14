import { Form, Input, Select, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { FormInstance } from "antd/es/form";
import type { CreateIPListRequest, UpdateIPListRequest } from "../../pb/service_ip_list_pb";

export interface IPListFormProps {
  form: FormInstance<Record<string, unknown>>;
  initialValues?: Partial<CreateIPListRequest | UpdateIPListRequest> & { type?: string };
  isEdit?: boolean;
}

export default function IPListForm({ form, initialValues, isEdit = false }: IPListFormProps) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `ipList.${id}` });
  return (
    <Form form={form} layout="vertical" initialValues={initialValues}>
      <Form.Item label={intl.formatMessage({ id: "common.name" })} name="name" rules={[{ required: true, message: text("listNameRequired") }]}>
        <Input placeholder={text("listNamePlaceholder")} maxLength={50} />
      </Form.Item>

      <Form.Item label={text("code")} name="code" help={text("codeHelp")}>
        <Input placeholder={text("codePlaceholder")} maxLength={50} />
      </Form.Item>

      <Form.Item
        label={text("type")}
        name="type"
        rules={[{ required: true, message: text("typeRequired") }]}
        help={form.getFieldValue("type") === "black" ? text("blackHelp") : form.getFieldValue("type") === "white" ? text("whiteHelp") : ""}
      >
        <Select disabled={isEdit}>
          <Select.Option value="black">{text("black")}</Select.Option>
          <Select.Option value="white">{text("white")}</Select.Option>
        </Select>
      </Form.Item>

      {!isEdit && (
        <Form.Item label={text("global")} name="isGlobal" valuePropName="checked" help={text("globalHelp")}>
          <Switch />
        </Form.Item>
      )}

      <Form.Item label={intl.formatMessage({ id: "common.description" })} name="description">
        <Input.TextArea placeholder={text("descriptionPlaceholder")} rows={3} maxLength={100} />
      </Form.Item>
    </Form>
  );
}
