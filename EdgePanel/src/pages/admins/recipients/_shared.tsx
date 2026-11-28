import { DeleteOutlined, EditOutlined, MinusCircleOutlined, PlusOutlined, RedoOutlined, SendOutlined } from "@ant-design/icons";
import { PageContainer, ProTable, type ProColumns } from "@ant-design/pro-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Outlet, useIntl, useLocation, useNavigate, useSearchParams } from "@umijs/max";
import {
  Button,
  Form,
  type FormInstance,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Switch,
  TableProps,
  Tag,
  Typography,
  message,
} from "antd";
import { useMemo, useState } from "react";
import dayjs from "dayjs";

import TableActionIcon from "@/components/TableActionIcon";
import PasswordInput from "@/components/PasswordInput";
import { adminQueryKeys, messageQueryKeys } from "@/queries/keys";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import type { FindAllMessageMediasResponse } from "@/pb/service_message_media_pb";
import type { FindAllEnabledMessageRecipientGroupsResponse } from "@/pb/service_message_recipient_group_pb";
import type { ListEnabledMessageMediaInstancesResponse } from "@/pb/service_message_media_instance_pb";
import type { ListEnabledMessageRecipientsResponse } from "@/pb/service_message_recipient_pb";
import type { ListMessageTaskLogsResponse } from "@/pb/service_message_task_log_pb";
import type { ListMessageTasksWithStatusResponse } from "@/pb/service_message_task_pb";
import { listAdmins } from "@/services/admins";
import {
  createMessageMediaInstance,
  createMessageRecipient,
  createMessageRecipientGroup,
  deleteMessageMediaInstance,
  deleteMessageRecipient,
  deleteMessageReceiver,
  deleteMessageRecipientGroup,
  deleteMessageTask,
  listMessageMediaInstances,
  listMessageMedias,
  listMessageRecipientGroups,
  listMessageRecipients,
  listMessageRecipientReceivers,
  listMessageTaskLogs,
  listMessageTasks,
  sendMessageTask,
  testMessageMediaInstance,
  testMessageRecipient,
  updateMessageMediaInstance,
  updateMessageRecipient,
  updateMessageRecipientGroup,
} from "@/services/messageRecipients";
import { withDefaultPageSize } from "@/services/pagination";
import { formatErrorMessage } from "@/utils";

import {
  buildMessageMediaConfigPayload,
  buildMessageMediaDraftValues,
  buildMessageRatePayload,
  mediaTypeLabels,
  recipientTabList,
  taskStatusOptions,
  type MessageMediaDraftValues,
  type MessageMediaType,
  type RestMessageMediaConfig,
} from "./formValues";

type IdValue = bigint | number | string;

type AdminOptionRecord = {
  id: IdValue;
  fullname?: string;
  username?: string;
};

type MessageMediaRecord = {
  id: IdValue;
  type: MessageMediaType;
  name: string;
  description?: string;
  userDescription?: string;
  isOn?: boolean;
};

type MessageMediaInstanceRecord = {
  id: IdValue;
  isOn: boolean;
  name: string;
  description: string;
  hashLife?: number;
  messageMedia?: MessageMediaRecord;
  config?: RestMessageMediaConfig;
  rate?: {
    minutes?: number;
    count?: number;
  };
};

type RecipientGroupRecord = {
  id: IdValue;
  name: string;
  isOn: boolean;
};

type RecipientRecord = {
  id: IdValue;
  admin?: AdminOptionRecord;
  messageMediaInstance?: MessageMediaInstanceRecord;
  isOn: boolean;
  messageRecipientGroups: RecipientGroupRecord[];
  description: string;
  user: string;
  timeFrom: string;
  timeTo: string;
};

type MessageReceiverRecord = {
  id: IdValue;
  clusterId: IdValue;
  nodeId: IdValue;
  serverId: IdValue;
  role?: string;
  clusterName?: string;
  nodeName?: string;
  serverName?: string;
};

type TaskResultRecord = {
  isOk: boolean;
  error: string;
  response: string;
};

type TaskRecord = {
  id: IdValue;
  messageRecipient?: RecipientRecord;
  messageMediaInstance?: MessageMediaInstanceRecord;
  user: string;
  subject: string;
  body: string;
  createdAt: IdValue;
  status: number;
  sentAt: IdValue;
  result?: TaskResultRecord;
};

type TaskLogRecord = {
  id: IdValue;
  createdAt: IdValue;
  isOk: boolean;
  error: string;
  response: string;
  messageTask?: TaskRecord;
};

type SelectOption = {
  label: string;
  value: string;
};

type RecipientFormValues = {
  adminId?: string;
  messageMediaInstanceId?: string;
  messageRecipientGroupIds?: string[];
  description?: string;
  isOn?: boolean;
  user?: string;
  timeFrom?: string;
  timeTo?: string;
};

type MediaFormValues = {
  name?: string;
  mediaType?: MessageMediaType;
  description?: string;
  hashLife?: number;
  isOn?: boolean;
  rateMinutes?: number | string;
  rateCount?: number | string;
  configDrafts?: MessageMediaDraftValues;
};

type TestSendValues = {
  user?: string;
  subject?: string;
  body?: string;
};

type DirectSendValues = {
  messageMediaInstanceId?: string;
  user?: string;
  subject?: string;
  body?: string;
};

const modalWidth = {
  xs: "95%",
  sm: "88%",
  md: "78%",
  lg: "68%",
  xl: "60%",
  xxl: "54%",
} as const;

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
};

function stringifyId(value: IdValue | undefined): string {
  return value == null ? "" : String(value);
}

function boolStatusTag(isOn: boolean, intl: ReturnType<typeof useIntl>) {
  return isOn ? (
    <Tag color="success">{intl.formatMessage({ id: "common.enable" })}</Tag>
  ) : (
    <Tag color="default">{intl.formatMessage({ id: "common.disable" })}</Tag>
  );
}

function formatUnix(value?: IdValue): string {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return "-";
  }

  return dayjs.unix(numeric).format("YYYY-MM-DD HH:mm:ss");
}

function formatRate(rate: { minutes?: number; count?: number } | undefined, intl: ReturnType<typeof useIntl>): string {
  const minutes = Number(rate?.minutes ?? 0);
  const count = Number(rate?.count ?? 0);
  if (minutes <= 0 || count <= 0) {
    return "-";
  }

  return intl.formatMessage({ id: "notifications.rateValue" }, { minutes, count });
}

function renderText(value?: string, placeholder = "-") {
  const text = value?.trim();
  if (!text) {
    return placeholder;
  }

  return <Typography.Text ellipsis={{ tooltip: text }}>{text}</Typography.Text>;
}

function getStatusTag(status: number, intl: ReturnType<typeof useIntl>) {
  switch (status) {
    case 1:
      return <Tag color="processing">{intl.formatMessage({ id: "notifications.sending" })}</Tag>;
    case 2:
      return <Tag color="success">{intl.formatMessage({ id: "status.success" })}</Tag>;
    case 3:
      return <Tag color="error">{intl.formatMessage({ id: "status.failed" })}</Tag>;
    default:
      return <Tag>{intl.formatMessage({ id: "common.unknown" })}</Tag>;
  }
}

function buildAdminOptions(admins: AdminOptionRecord[] | undefined, intl: ReturnType<typeof useIntl>): SelectOption[] {
  return (admins ?? []).map((admin) => ({
    label:
      admin.fullname?.trim() || admin.username?.trim() || intl.formatMessage({ id: "notifications.adminFallback" }, { id: stringifyId(admin.id) }),
    value: stringifyId(admin.id),
  }));
}

function buildGroupOptions(groups?: RecipientGroupRecord[]): SelectOption[] {
  return (groups ?? []).map((group) => ({
    label: group.name,
    value: stringifyId(group.id),
  }));
}

function buildMediaInstanceOptions(instances: MessageMediaInstanceRecord[] | undefined, intl: ReturnType<typeof useIntl>): SelectOption[] {
  return (instances ?? [])
    .filter((instance) => instance.isOn)
    .map((instance) => ({
      label: instance.messageMedia?.type
        ? `${instance.name} (${intl.formatMessage({ id: `notifications.media.${instance.messageMedia.type}`, defaultMessage: instance.messageMedia.name || instance.messageMedia.type })})`
        : instance.messageMedia?.name
          ? `${instance.name} (${instance.messageMedia.name})`
          : instance.name,
      value: stringifyId(instance.id),
    }));
}

function buildMediaTypeOptions(medias: MessageMediaRecord[] | undefined, intl: ReturnType<typeof useIntl>): SelectOption[] {
  const enabledTypes = new Map<string, string>();
  for (const media of medias ?? []) {
    enabledTypes.set(media.type, media.name || mediaTypeLabels[media.type]);
  }

  return (Object.keys(mediaTypeLabels) as MessageMediaType[])
    .filter((type) => enabledTypes.has(type))
    .map((type) => ({
      label: intl.formatMessage({ id: `notifications.media.${type}`, defaultMessage: enabledTypes.get(type) || mediaTypeLabels[type] }),
      value: type,
    }));
}

function VariableListFields({
  name,
  addLabel,
  keyPlaceholder,
  valuePlaceholder,
}: {
  name: (string | number)[];
  addLabel: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
}) {
  return (
    <Form.List name={name}>
      {(fields, { add, remove }) => (
        <Space direction="vertical" style={{ width: "100%" }} size={8}>
          {fields.map((field) => (
            <Space key={field.key} align="baseline" style={{ display: "flex" }}>
              <Form.Item name={[field.name, "name"]} style={{ marginBottom: 0, width: 220 }}>
                <Input placeholder={keyPlaceholder} />
              </Form.Item>
              <Form.Item name={[field.name, "value"]} style={{ marginBottom: 0, flex: 1 }}>
                <Input placeholder={valuePlaceholder} />
              </Form.Item>
              <Button icon={<MinusCircleOutlined />} onClick={() => remove(field.name)} />
            </Space>
          ))}
          <Button type="dashed" onClick={() => add({ name: "", value: "" })} icon={<PlusOutlined />}>
            {addLabel}
          </Button>
        </Space>
      )}
    </Form.List>
  );
}

function MediaConfigFields({ mediaType, form }: { mediaType?: MessageMediaType; form: FormInstance<MediaFormValues> }) {
  const intl = useIntl();
  const text = (id: string, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const variableValues = { user: "${MessageUser}", subject: "${MessageSubject}", body: "${MessageBody}" };
  const scriptType = (Form.useWatch(["configDrafts", "script", "scriptType"], form) as string | undefined) || "path";

  if (!mediaType) {
    return null;
  }

  switch (mediaType) {
    case "email":
      return (
        <>
          <Form.Item
            name={["configDrafts", "email", "smtp"]}
            label="SMTP"
            extra={text("notifications.emailSslHelp")}
            rules={[{ required: true, message: text("notifications.smtpRequired") }]}
          >
            <Input placeholder="smtp.example.com:465" />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "email", "username"]}
            label={text("notifications.account")}
            extra={text("notifications.emailAccountHelp")}
            rules={[{ required: true, message: text("notifications.accountRequired") }]}
          >
            <Input placeholder={text("notifications.smtpAccount")} />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "email", "password"]}
            label={text("login.password")}
            extra={text("notifications.emailPasswordHelp")}
            rules={[{ required: true, message: text("login.passwordRequired") }]}
          >
            <PasswordInput placeholder={text("notifications.smtpPassword")} />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "email", "from"]}
            label={text("notifications.senderEmail")}
            extra={text("notifications.senderDefault")}
            rules={[{ required: true, message: text("notifications.senderAddress") }]}
          >
            <Input placeholder="ops@example.com" />
          </Form.Item>
          <Form.Item name={["configDrafts", "email", "fromName"]} label={text("notifications.senderName")}>
            <Input placeholder="GoEdge2" />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "email", "protocol"]}
            label={text("notifications.protocol")}
            rules={[{ required: true, message: text("notifications.selectProtocol") }]}
            initialValue="tls"
          >
            <Select
              options={[
                { label: "TLS", value: "tls" },
                { label: "STARTTLS", value: "starttls" },
                { label: "SSL", value: "ssl" },
              ]}
            />
          </Form.Item>
        </>
      );
    case "webHook":
      return (
        <>
          <Form.Item
            name={["configDrafts", "webHook", "url"]}
            label="URL"
            extra={text("notifications.urlVariables", variableValues)}
            rules={[{ required: true, message: text("notifications.webhookUrl") }]}
          >
            <Input placeholder="https://example.com/hook" />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "webHook", "method"]}
            label={text("notifications.requestMethod")}
            extra={text("notifications.postHelp")}
            initialValue="POST"
          >
            <Select
              options={[
                { label: "GET", value: "GET" },
                { label: "POST", value: "POST" },
                { label: "PUT", value: "PUT" },
              ]}
            />
          </Form.Item>
          <Form.Item name={["configDrafts", "webHook", "contentType"]} label={text("notifications.customContent")} initialValue="params">
            <Select
              options={[
                { label: text("notifications.parameterPairs"), value: "params" },
                { label: text("notifications.textContent"), value: "body" },
              ]}
            />
          </Form.Item>
          <Form.Item label={text("notifications.customHeaders")}>
            <VariableListFields
              name={["configDrafts", "webHook", "headers"]}
              addLabel={text("notifications.addHeader")}
              keyPlaceholder={text("notifications.headerName")}
              valuePlaceholder={text("notifications.headerValue")}
            />
          </Form.Item>
          <Form.Item label={text("notifications.parameterPairs")}>
            <VariableListFields
              name={["configDrafts", "webHook", "params"]}
              addLabel={text("notifications.addParameter")}
              keyPlaceholder={text("notifications.parameterName")}
              valuePlaceholder={text("notifications.parameterValue")}
            />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "webHook", "body"]}
            label={text("notifications.textContent")}
            extra={text("notifications.bodyVariables", variableValues)}
          >
            <Input.TextArea rows={4} placeholder='{"subject":"${MessageSubject}","body":"${MessageBody}"}' />
          </Form.Item>
        </>
      );
    case "script": {
      return (
        <>
          <Form.Item name={["configDrafts", "script", "scriptType"]} label={text("notifications.script")} initialValue="path">
            <Select
              options={[
                { label: text("notifications.scriptFile"), value: "path" },
                { label: text("notifications.scriptCode"), value: "code" },
              ]}
            />
          </Form.Item>
          <Form.Item name={["configDrafts", "script", "scriptLang"]} label={text("notifications.scriptLanguage")}>
            <Input placeholder="shell / python / powershell" />
          </Form.Item>
          {scriptType === "code" ? (
            <Form.Item
              name={["configDrafts", "script", "script"]}
              label={text("notifications.scriptCode")}
              extra={text("notifications.scriptHelp", { ...variableValues, shebang: "#!/bin/bash" })}
              rules={[{ required: true, message: text("notifications.scriptCodeRequired") }]}
            >
              <Input.TextArea rows={8} placeholder="#!/bin/sh" />
            </Form.Item>
          ) : (
            <Form.Item
              name={["configDrafts", "script", "path"]}
              label={text("notifications.scriptFile")}
              extra={text("notifications.scriptHelp", { ...variableValues, shebang: "#!/bin/bash" })}
              rules={[{ required: true, message: text("notifications.scriptPathRequired") }]}
            >
              <Input placeholder="/usr/local/bin/send-message.sh" />
            </Form.Item>
          )}
          <Form.Item name={["configDrafts", "script", "cwd"]} label={text("notifications.workingDirectory")}>
            <Input placeholder="/tmp" />
          </Form.Item>
          <Form.Item label={text("notifications.environment")}>
            <VariableListFields
              name={["configDrafts", "script", "env"]}
              addLabel={text("notifications.addEnvironment")}
              keyPlaceholder={text("notifications.parameterName")}
              valuePlaceholder={text("notifications.parameterValue")}
            />
          </Form.Item>
        </>
      );
    }
    case "dingTalk":
      return (
        <Form.Item
          name={["configDrafts", "dingTalk", "webHookURL"]}
          label={text("notifications.hookAddress")}
          extra={
            <>
              {text("notifications.customRobotHelp")}{" "}
              <a href="https://open.dingtalk.com/document/orgapp/custom-robot-access" target="_blank" rel="noreferrer">
                {text("notifications.getMethod")}
              </a>
            </>
          }
          rules={[{ required: true, message: text("notifications.webhookRequired") }]}
        >
          <Input placeholder="https://oapi.dingtalk.com/robot/send?access_token=..." />
        </Form.Item>
      );
    case "qyWeixin":
      return (
        <>
          <Form.Item
            name={["configDrafts", "qyWeixin", "corporateId"]}
            label={text("notifications.corporateId")}
            rules={[{ required: true, message: text("notifications.requiredValue", { name: "CorporateId" }) }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "qyWeixin", "agentId"]}
            label={text("notifications.agentId")}
            rules={[{ required: true, message: text("notifications.requiredValue", { name: "AgentId" }) }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "qyWeixin", "appSecret"]}
            label={text("notifications.appSecret")}
            rules={[{ required: true, message: text("notifications.requiredValue", { name: "AppSecret" }) }]}
          >
            <PasswordInput />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "qyWeixin", "textFormat"]}
            label={text("notifications.textFormat")}
            extra={
              <>
                {text("notifications.markdownHelp")}{" "}
                <a
                  href="https://work.weixin.qq.com/api/doc#90000/90135/90236/%E6%94%AF%E6%8C%81%E7%9A%84markdown%E8%AF%AD%E6%B3%95"
                  target="_blank"
                  rel="noreferrer"
                >
                  {text("notifications.learnMore")}
                </a>
              </>
            }
            initialValue="text"
          >
            <Select
              options={[
                { label: text("notifications.plainText"), value: "text" },
                { label: "Markdown", value: "markdown" },
              ]}
            />
          </Form.Item>
        </>
      );
    case "qyWeixinRobot":
      return (
        <>
          <Form.Item
            name={["configDrafts", "qyWeixinRobot", "webHookURL"]}
            label={text("notifications.hookAddress")}
            extra={
              <>
                {text("notifications.customRobotHelp")}{" "}
                <a href="https://open.work.weixin.qq.com/help2/pc/14931" target="_blank" rel="noreferrer">
                  {text("notifications.getMethod")}
                </a>
              </>
            }
            rules={[{ required: true, message: text("notifications.webhookRequired") }]}
          >
            <Input placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..." />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "qyWeixinRobot", "textFormat"]}
            label={text("notifications.textFormat")}
            extra={
              <>
                {text("notifications.markdownHelp")}{" "}
                <a href="https://work.weixin.qq.com/api/doc#90000/90135/91760/markdown%E7%B1%BB%E5%9E%8B" target="_blank" rel="noreferrer">
                  {text("notifications.learnMore")}
                </a>
              </>
            }
            initialValue="text"
          >
            <Select
              options={[
                { label: text("notifications.plainText"), value: "text" },
                { label: "Markdown", value: "markdown" },
              ]}
            />
          </Form.Item>
        </>
      );
    case "aliyunSms":
      return (
        <>
          <Form.Item
            name={["configDrafts", "aliyunSms", "sign"]}
            label={text("notifications.smsSign")}
            extra={text("notifications.smsSignHelp")}
            rules={[{ required: true, message: text("notifications.smsSignRequired") }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "aliyunSms", "templateCode"]}
            label={text("notifications.templateCode")}
            extra={text("notifications.templateHelp")}
            rules={[{ required: true, message: text("notifications.templateRequired") }]}
          >
            <Input placeholder={text("notifications.exampleTemplate")} />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "aliyunSms", "accessKeyId"]}
            label="AccessKey ID"
            extra={text("notifications.accessIdHelp")}
            rules={[{ required: true, message: text("notifications.requiredValue", { name: "AccessKeyId" }) }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "aliyunSms", "accessKeySecret"]}
            label="AccessKey Secret"
            extra={text("notifications.accessSecretHelp")}
            rules={[{ required: true, message: text("notifications.requiredValue", { name: "AccessKeySecret" }) }]}
          >
            <PasswordInput />
          </Form.Item>
          <Form.Item label={text("notifications.templateVariables")} extra={text("notifications.templateVariableHelp", variableValues)}>
            <VariableListFields
              name={["configDrafts", "aliyunSms", "variables"]}
              addLabel={text("notifications.addVariable")}
              keyPlaceholder={text("notifications.parameterName")}
              valuePlaceholder={text("notifications.parameterValue")}
            />
          </Form.Item>
        </>
      );
    case "telegram":
      return (
        <>
          <Form.Item
            name={["configDrafts", "telegram", "token"]}
            label={text("notifications.botToken")}
            extra={text("notifications.botTokenHelp", { example: "123456:AAAA-AAAAAAAAAAAAAAAAAAAA" })}
            rules={[{ required: true, message: text("notifications.telegramTokenRequired") }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name={["configDrafts", "telegram", "proxyUrl"]}
            label={text("notifications.proxy")}
            extra={`${text("notifications.proxyHelp")} ${text("notifications.proxyTestHelp", { direct: "curl https://api.telegram.org", proxy: 'curl -x "<proxy>" https://api.telegram.org' })}`}
          >
            <Input placeholder="socks5://127.0.0.1:7890" />
          </Form.Item>
        </>
      );
    default:
      return null;
  }
}

function RecipientModal({
  record,
  adminOptions,
  groupOptions,
  mediaInstanceOptions,
  mediaInstances,
  onClose,
  onSuccess,
}: {
  record?: RecipientRecord;
  adminOptions: SelectOption[];
  groupOptions: SelectOption[];
  mediaInstanceOptions: SelectOption[];
  mediaInstances: MessageMediaInstanceRecord[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<RecipientFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [removingReceiverId, setRemovingReceiverId] = useState<string>();
  const queryClient = useQueryClient();
  const selectedInstanceId = Form.useWatch("messageMediaInstanceId", form) as string | undefined;

  const receiversQuery = useQuery({
    queryKey: messageQueryKeys.recipientReceivers(record ? stringifyId(record.id) : undefined),
    queryFn: () => listMessageRecipientReceivers(stringifyId(record!.id)),
    enabled: !!record?.id,
  });

  const clusterReceivers = useMemo(() => {
    const receivers = (receiversQuery.data?.messageReceivers ?? []) as MessageReceiverRecord[];
    return receivers.filter((receiver) => {
      return (
        (receiver.role || "") === "node" &&
        Number(receiver.clusterId ?? 0) > 0 &&
        Number(receiver.nodeId ?? 0) === 0 &&
        Number(receiver.serverId ?? 0) === 0
      );
    });
  }, [receiversQuery.data?.messageReceivers]);

  const initialValues: RecipientFormValues = {
    adminId: stringifyId(record?.admin?.id),
    messageMediaInstanceId: stringifyId(record?.messageMediaInstance?.id),
    messageRecipientGroupIds: (record?.messageRecipientGroups ?? []).map((group) => stringifyId(group.id)),
    description: record?.description || "",
    isOn: record?.isOn ?? true,
    user: record?.user || "",
    timeFrom: record?.timeFrom || "",
    timeTo: record?.timeTo || "",
  };
  const activeInstanceId = selectedInstanceId || initialValues.messageMediaInstanceId;
  const activeInstance = mediaInstances.find((instance) => stringifyId(instance.id) === activeInstanceId);
  const userDescription = activeInstance?.messageMedia?.userDescription?.trim();

  const onFinish = async (values: RecipientFormValues) => {
    try {
      setSubmitting(true);
      const payload = {
        ...(record ? { messageRecipientId: stringifyId(record.id) } : null),
        adminId: values.adminId || "0",
        messageMediaInstanceId: values.messageMediaInstanceId || "0",
        messageRecipientGroupIds: values.messageRecipientGroupIds || [],
        description: values.description || "",
        isOn: values.isOn ?? true,
        user: values.user || "",
        timeFrom: values.timeFrom || "",
        timeTo: values.timeTo || "",
      };
      if (record) {
        await updateMessageRecipient(payload);
      } else {
        await createMessageRecipient(payload);
      }
      onSuccess();
    } catch (error) {
      message.error(formatErrorMessage(text(record ? "notifications.editRecipientFailed" : "notifications.createRecipientFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReceiver = async (receiverId: IdValue) => {
    if (!record?.id) {
      return;
    }

    const key = stringifyId(receiverId);
    try {
      setRemovingReceiverId(key);
      await deleteMessageReceiver({ messageReceiverId: key });
      await queryClient.invalidateQueries({ queryKey: messageQueryKeys.recipientReceivers(stringifyId(record.id)) });
      message.success(text("notifications.unlinked"));
    } catch (error) {
      message.error(formatErrorMessage(text("notifications.unlinkFailed"), error));
    } finally {
      setRemovingReceiverId(undefined);
    }
  };

  return (
    <Modal
      title={text(record ? "notifications.editRecipient" : "notifications.createRecipient")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
      width={modalWidth}
    >
      <Form form={form} layout="vertical" initialValues={initialValues} onFinish={onFinish}>
        <Form.Item
          name="adminId"
          label={text("notifications.systemUser")}
          extra={text("notifications.chooseSystemUser")}
          rules={[{ required: true, message: text("notifications.selectAdmin") }]}
        >
          <Select showSearch optionFilterProp="label" options={adminOptions} placeholder={text("notifications.selectAdmin")} />
        </Form.Item>
        <Form.Item name="messageMediaInstanceId" label={text("page.media")} rules={[{ required: true, message: text("notifications.selectMedia") }]}>
          <Select showSearch optionFilterProp="label" options={mediaInstanceOptions} placeholder={text("notifications.selectMedia")} />
        </Form.Item>
        <Form.Item name="messageRecipientGroupIds" label={text("notifications.group")} extra={text("notifications.chooseGroups")}>
          <Select mode="multiple" options={groupOptions} placeholder={text("notifications.selectGroup")} />
        </Form.Item>
        <Form.Item
          name="user"
          label={text("notifications.recipientId")}
          extra={userDescription || undefined}
          rules={[{ required: true, message: text("notifications.enterRecipient") }]}
        >
          <Input placeholder={text("notifications.recipientPlaceholder")} />
        </Form.Item>
        <Space style={{ display: "flex" }} size={16}>
          <Form.Item name="timeFrom" label={text("notifications.startTime")} style={{ flex: 1 }} extra=" ">
            <Input placeholder="09:00" />
          </Form.Item>
          <Form.Item name="timeTo" label={text("notifications.endTime")} extra={text("notifications.timeHelp")} style={{ flex: 1 }}>
            <Input placeholder="18:00" />
          </Form.Item>
        </Space>
        <Form.Item name="description" label={text("notifications.note")}>
          <Input.TextArea rows={3} placeholder={text("notifications.notePlaceholder")} />
        </Form.Item>
        <Form.Item name="isOn" label={text("notifications.enableRecipient")} valuePropName="checked">
          <Switch />
        </Form.Item>

        {record?.id ? (
          <div style={{ marginTop: 8 }}>
            <Typography.Title level={5} style={{ marginBottom: 8 }}>
              {text("notifications.linkedClusters")}
            </Typography.Title>
            {receiversQuery.isPending || receiversQuery.isFetching ? (
              <Typography.Text type="secondary">{text("common.loading")}</Typography.Text>
            ) : clusterReceivers.length === 0 ? (
              <Typography.Text type="secondary">{text("notifications.noClusters")}</Typography.Text>
            ) : (
              <div style={{ maxHeight: 240, overflowY: "auto", paddingRight: 4 }}>
                <Space direction="vertical" size={8} style={{ width: "100%" }}>
                  {clusterReceivers.map((receiver) => {
                    const clusterId = stringifyId(receiver.clusterId);
                    const receiverId = stringifyId(receiver.id);

                    return (
                      <Space
                        key={receiverId}
                        align="center"
                        style={{
                          width: "100%",
                          justifyContent: "space-between",
                          border: "1px solid var(--ant-color-border-secondary)",
                          borderRadius: 8,
                          padding: "8px 12px",
                        }}
                      >
                        <a href={`#/clusters/${clusterId}/settings`}>
                          {receiver.clusterName || intl.formatMessage({ id: "notifications.clusterFallback" }, { id: clusterId })}
                        </a>
                        <Popconfirm title={text("notifications.unlinkConfirm")} onConfirm={() => handleDeleteReceiver(receiver.id)}>
                          <Button type="link" danger loading={removingReceiverId === receiverId} style={{ paddingInline: 0 }}>
                            {text("common.cancel")}
                          </Button>
                        </Popconfirm>
                      </Space>
                    );
                  })}
                </Space>
              </div>
            )}
          </div>
        ) : null}
      </Form>
    </Modal>
  );
}

function RecipientTestModal({ record, onClose }: { record: RecipientRecord; onClose: () => void }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [initialValues] = useState(() => ({ subject: text("notifications.testSubject"), body: text("notifications.testBody") }));
  const [form] = Form.useForm<TestSendValues>();
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: TestSendValues) => {
    try {
      setSubmitting(true);
      const result = await testMessageRecipient({
        messageRecipientId: stringifyId(record.id),
        subject: values.subject || "",
        body: values.body || "",
      });
      if (result?.isOk === false) {
        Modal.error({ title: text("notifications.testFailed"), content: result.error || text("common.sendFailed") });
        return;
      }
      Modal.success({ title: text("notifications.testSuccess"), content: result?.response || text("notifications.testSent") });
      onClose();
    } catch (error) {
      message.error(formatErrorMessage(text("notifications.testFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text("notifications.testSend")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
      width={modalWidth}
    >
      <Form form={form} layout="vertical" initialValues={initialValues} onFinish={onFinish}>
        <Form.Item label={text("notifications.recipientId")} extra={record.messageMediaInstance?.messageMedia?.userDescription || undefined}>
          <Input value={record.user} disabled />
        </Form.Item>
        <Form.Item
          name="subject"
          label={text("notifications.notificationSubject")}
          rules={[{ required: true, message: text("notifications.enterSubject") }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="body" label={text("notifications.notificationBody")} rules={[{ required: true, message: text("notifications.enterBody") }]}>
          <Input.TextArea rows={4} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function RecipientGroupModal({ record, onClose, onSuccess }: { record?: RecipientGroupRecord; onClose: () => void; onSuccess: () => void }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<{ name?: string; isOn?: boolean }>();
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: { name?: string; isOn?: boolean }) => {
    try {
      setSubmitting(true);
      if (record) {
        await updateMessageRecipientGroup({
          messageRecipientGroupId: stringifyId(record.id),
          name: values.name || "",
          isOn: values.isOn ?? true,
        });
      } else {
        await createMessageRecipientGroup({
          name: values.name || "",
        });
      }
      onSuccess();
    } catch (error) {
      message.error(formatErrorMessage(text(record ? "notifications.editGroupFailed" : "notifications.createGroupFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text(record ? "notifications.editGroup" : "notifications.createGroupTitle")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
      width={modalWidth}
    >
      <Form form={form} layout="vertical" initialValues={{ name: record?.name || "", isOn: record?.isOn ?? true }} onFinish={onFinish}>
        <Form.Item name="name" label={text("common.groupName")} rules={[{ required: true, message: text("notifications.enterGroup") }]}>
          <Input />
        </Form.Item>
        {record ? (
          <Form.Item name="isOn" label={text("notifications.enableGroup")} valuePropName="checked">
            <Switch />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}

function MediaInstanceModal({
  record,
  mediaTypeOptions,
  onClose,
  onSuccess,
}: {
  record?: MessageMediaInstanceRecord;
  mediaTypeOptions: SelectOption[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<MediaFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const activeMediaType =
    (Form.useWatch("mediaType", form) as MessageMediaType | undefined) ||
    record?.messageMedia?.type ||
    (mediaTypeOptions[0]?.value as MessageMediaType | undefined);

  const initialMediaType = record?.messageMedia?.type || (mediaTypeOptions[0]?.value as MessageMediaType | undefined) || "email";
  const initialValues: MediaFormValues = {
    name: record?.name || "",
    mediaType: initialMediaType,
    description: record?.description || "",
    hashLife: record?.hashLife ?? 0,
    isOn: record?.isOn ?? true,
    rateMinutes: record?.rate?.minutes ?? "",
    rateCount: record?.rate?.count ?? "",
    configDrafts: buildMessageMediaDraftValues(initialMediaType, record?.config),
  };

  const onFinish = async (values: MediaFormValues) => {
    try {
      const mediaType = values.mediaType;
      if (!mediaType) {
        message.error(text("notifications.selectMediaType"));
        return;
      }

      setSubmitting(true);
      const payload = {
        ...(record ? { messageMediaInstanceId: stringifyId(record.id) } : null),
        name: values.name || "",
        mediaType,
        config: buildMessageMediaConfigPayload(mediaType, values.configDrafts || {}),
        description: values.description || "",
        isOn: values.isOn ?? true,
        hashLife: Number(values.hashLife || 0),
        rate: buildMessageRatePayload(values),
      };
      if (record) {
        await updateMessageMediaInstance(payload);
      } else {
        await createMessageMediaInstance(payload);
      }
      onSuccess();
    } catch (error) {
      message.error(formatErrorMessage(text(record ? "notifications.editMediaFailed" : "notifications.createMediaFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text(record ? "notifications.editMedia" : "notifications.createMediaTitle")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
      width={modalWidth}
    >
      <Form form={form} layout="vertical" initialValues={initialValues} onFinish={onFinish}>
        <Form.Item
          name="name"
          label={text("notifications.mediaName")}
          extra={text("notifications.mediaNameHelp")}
          rules={[{ required: true, message: text("cluster.enterName") }]}
        >
          <Input placeholder={text("notifications.mediaNameExample")} />
        </Form.Item>
        <Form.Item
          name="mediaType"
          label={text("notifications.mediaType")}
          rules={[{ required: true, message: text("notifications.selectMediaType") }]}
        >
          <Select options={mediaTypeOptions} />
        </Form.Item>
        <Form.Item name="description" label={text("notifications.note")}>
          <Input.TextArea rows={3} placeholder={text("notifications.mediaDescription")} />
        </Form.Item>
        <Space style={{ display: "flex" }} size={16}>
          <Form.Item name="rateCount" label={text("notifications.rateCount")} extra={text("notifications.rateCountHelp")} style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: "100%" }} placeholder="3" />
          </Form.Item>
          <Form.Item name="rateMinutes" label={text("notifications.rateMinutes")} extra={text("notifications.rateMinutesHelp")} style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: "100%" }} placeholder="15" />
          </Form.Item>
        </Space>
        <Form.Item name="hashLife" label={text("notifications.hashLife")} extra={text("notifications.hashLifeHelp")}>
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>
        <Form.Item name="isOn" label={text("notifications.enableMedia")} valuePropName="checked">
          <Switch />
        </Form.Item>
        <MediaConfigFields mediaType={activeMediaType} form={form} />
      </Form>
    </Modal>
  );
}

function MediaTestModal({ record, onClose }: { record: MessageMediaInstanceRecord; onClose: () => void }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [initialValues] = useState(() => ({ subject: text("notifications.testSubject"), body: text("notifications.testBody") }));
  const [form] = Form.useForm<TestSendValues>();
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: TestSendValues) => {
    try {
      const mediaType = record.messageMedia?.type;
      if (!mediaType) {
        message.error(text("notifications.mediaTypeMissing"));
        return;
      }

      setSubmitting(true);
      const result = await testMessageMediaInstance({
        mediaType,
        config: record.config || {},
        user: values.user || "",
        subject: values.subject || "",
        body: values.body || "",
      });
      if (result?.isOk === false) {
        Modal.error({ title: text("notifications.testFailed"), content: result.error || text("common.sendFailed") });
        return;
      }
      Modal.success({ title: text("notifications.testSuccess"), content: result?.response || text("notifications.testSent") });
      onClose();
    } catch (error) {
      message.error(formatErrorMessage(text("notifications.testFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text("notifications.testSend")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
      width={modalWidth}
    >
      <Form form={form} layout="vertical" initialValues={initialValues} onFinish={onFinish}>
        <Form.Item label={text("notifications.mediaInstance")}>
          <Input value={record.name} disabled />
        </Form.Item>
        <Form.Item name="user" label={text("notifications.recipientId")} extra={record.messageMedia?.userDescription || undefined}>
          <Input placeholder={text("notifications.recipientPlaceholder")} />
        </Form.Item>
        <Form.Item
          name="subject"
          label={text("notifications.notificationSubject")}
          rules={[{ required: true, message: text("notifications.enterSubject") }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="body" label={text("notifications.notificationBody")} rules={[{ required: true, message: text("notifications.enterBody") }]}>
          <Input.TextArea rows={4} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function DirectSendTaskModal({
  mediaInstanceOptions,
  initialValues,
  onClose,
  onSuccess,
}: {
  mediaInstanceOptions: SelectOption[];
  initialValues?: DirectSendValues;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [form] = Form.useForm<DirectSendValues>();
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: DirectSendValues) => {
    try {
      setSubmitting(true);
      const result = await sendMessageTask({
        messageMediaInstanceId: values.messageMediaInstanceId || "0",
        user: values.user || "",
        subject: values.subject || "",
        body: values.body || "",
      });
      if (result?.isOk === false) {
        Modal.error({ title: text("common.sendFailed"), content: result.error || text("common.sendFailed") });
        return;
      }
      Modal.success({ title: text("notifications.sendSuccess"), content: result?.response || text("notifications.messageSent") });
      onSuccess();
    } catch (error) {
      message.error(formatErrorMessage(text("notifications.sendMessageFailed"), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={text("notifications.directSendTitle")}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnHidden
      width={modalWidth}
    >
      <Form form={form} layout="vertical" initialValues={initialValues} onFinish={onFinish}>
        <Form.Item
          name="messageMediaInstanceId"
          label={text("notifications.mediaInstance")}
          rules={[{ required: true, message: text("notifications.selectMedia") }]}
        >
          <Select showSearch optionFilterProp="label" options={mediaInstanceOptions} placeholder={text("notifications.selectMedia")} />
        </Form.Item>
        <Form.Item name="user" label={text("notifications.recipientId")}>
          <Input placeholder={text("notifications.recipientPlaceholder")} />
        </Form.Item>
        <Form.Item
          name="subject"
          label={text("notifications.notificationSubject")}
          rules={[{ required: true, message: text("notifications.enterSubject") }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="body" label={text("notifications.notificationBody")} rules={[{ required: true, message: text("notifications.enterBody") }]}>
          <Input.TextArea rows={4} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function NotificationRecipientsLayout() {
  const intl = useIntl();
  const location = useLocation();
  const navigate = useNavigate();

  const activeKey =
    recipientTabList.find((item) => location.pathname === item.key)?.key ||
    recipientTabList.find((item) => location.pathname.startsWith(`${item.key}/`))?.key ||
    "/admins/recipients";

  const localizedTabs = recipientTabList.map((item, index) => ({
    ...item,
    tab: intl.formatMessage({ id: ["page.recipients", "page.recipientGroups", "page.media", "page.sendLogs", "page.taskQueue"][index] }),
  }));
  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        tabList: localizedTabs,
      })}
      header={{ title: intl.formatMessage({ id: "notifications.title" }) }}
      tabList={localizedTabs}
      tabActiveKey={activeKey}
      onTabChange={(key) => navigate(key)}
    >
      <Outlet />
    </PageContainer>
  );
}

export function NotificationRecipientsPage() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };
  const queryClient = useQueryClient();

  const [editingRecord, setEditingRecord] = useState<RecipientRecord | undefined>();
  const [testingRecord, setTestingRecord] = useState<RecipientRecord | undefined>();

  const recipientsQuery = useQuery<ListEnabledMessageRecipientsResponse>({
    queryKey: messageQueryKeys.recipients(effectiveSearchParams),
    queryFn: () => listMessageRecipients(effectiveSearchParams),
  });
  const groupsQuery = useQuery<FindAllEnabledMessageRecipientGroupsResponse>({
    queryKey: messageQueryKeys.recipientGroups(),
    queryFn: listMessageRecipientGroups,
  });
  const adminsQuery = useQuery({
    queryKey: adminQueryKeys.list(
      new URLSearchParams([
        ["page", "1"],
        ["size", "100"],
      ]),
    ),
    queryFn: () =>
      listAdmins(
        new URLSearchParams([
          ["page", "1"],
          ["size", "100"],
        ]),
      ),
  });
  const mediaInstancesQuery = useQuery<ListEnabledMessageMediaInstancesResponse>({
    queryKey: messageQueryKeys.mediaInstances(
      new URLSearchParams([
        ["page", "1"],
        ["size", "1000"],
      ]),
    ),
    queryFn: () =>
      listMessageMediaInstances(
        new URLSearchParams([
          ["page", "1"],
          ["size", "1000"],
        ]),
      ),
  });

  const adminOptions = useMemo(() => buildAdminOptions(adminsQuery.data?.admins as AdminOptionRecord[] | undefined, intl), [adminsQuery.data, intl]);
  const groupOptions = useMemo(
    () => buildGroupOptions(groupsQuery.data?.messageRecipientGroups as RecipientGroupRecord[] | undefined),
    [groupsQuery.data],
  );
  const mediaInstanceOptions = useMemo(
    () => buildMediaInstanceOptions(mediaInstancesQuery.data?.messageMediaInstances as MessageMediaInstanceRecord[] | undefined, intl),
    [mediaInstancesQuery.data, intl],
  );

  const reload = () => void queryClient.invalidateQueries({ queryKey: messageQueryKeys.recipientsBase() });

  const onTableChange: TableProps<RecipientRecord>["onChange"] = (pagination) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(pagination.current || 1));
    next.set("size", String(pagination.pageSize || defaultPageSize));
    setSearchParams(next);
  };

  const columns: ProColumns<RecipientRecord>[] = [
    {
      title: text("common.keyword"),
      dataIndex: "keyword",
      hideInTable: true,
      fieldProps: { placeholder: text("notifications.searchRecipient") },
    },
    {
      title: text("notifications.admin"),
      dataIndex: "adminId",
      hideInTable: true,
      valueType: "select",
      fieldProps: {
        allowClear: true,
        showSearch: true,
        optionFilterProp: "label",
        options: adminOptions,
        placeholder: text("notifications.filterAdmin"),
      },
    },
    {
      title: text("notifications.group"),
      dataIndex: "messageRecipientGroupId",
      hideInTable: true,
      valueType: "select",
      fieldProps: {
        allowClear: true,
        options: groupOptions,
        placeholder: text("notifications.filterGroup"),
      },
    },
    {
      title: text("notifications.admin"),
      key: "admin",
      search: false,
      render: (_, record) => record.admin?.fullname || record.admin?.username || "-",
    },
    {
      title: text("notifications.mediaInstance"),
      key: "messageMediaInstance",
      search: false,
      render: (_, record) => record.messageMediaInstance?.name || "-",
    },
    {
      title: text("notifications.recipientId"),
      dataIndex: "user",
      search: false,
      render: (_, record) => renderText(record.user),
    },
    {
      title: text("notifications.group"),
      key: "groups",
      search: false,
      render: (_, record) => (record.messageRecipientGroups?.length ? record.messageRecipientGroups.map((group) => group.name).join(", ") : "-"),
    },
    {
      title: text("common.timeRange"),
      key: "timeRange",
      search: false,
      render: (_, record) => (record.timeFrom || record.timeTo ? `${record.timeFrom || "--"} ~ ${record.timeTo || "--"}` : "-"),
    },
    {
      title: text("notifications.note"),
      dataIndex: "description",
      search: false,
      render: (_, record) => renderText(record.description),
    },
    {
      title: text("common.status"),
      dataIndex: "isOn",
      search: false,
      render: (_, record) => boolStatusTag(record.isOn, intl),
    },
    {
      title: text("common.actions"),
      key: "action",
      valueType: "option",
      fixed: "right",
      width: 140,
      render: (_, record) => (
        <Space size="small">
          <TableActionIcon tooltip={text("common.edit")} icon={<EditOutlined />} onClick={() => setEditingRecord(record)} />
          <TableActionIcon tooltip={text("notifications.testSend")} icon={<SendOutlined />} onClick={() => setTestingRecord(record)} />
          <Popconfirm
            title={text("notifications.deleteRecipient")}
            onConfirm={() =>
              deleteMessageRecipient(record.id)
                .then(reload)
                .catch((error) => message.error(formatErrorMessage(text("notifications.deleteRecipientFailed"), error)))
            }
          >
            <TableActionIcon tooltip={text("common.delete")} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <ProTable<RecipientRecord>
        cardBordered
        columns={columns}
        dataSource={recipientsQuery.data?.messageRecipients as RecipientRecord[] | undefined}
        loading={recipientsQuery.isPending || recipientsQuery.isFetching}
        rowKey={(record) => stringifyId(record.id)}
        search={{ labelWidth: "auto", defaultCollapsed: false }}
        options={{ reload, density: true, setting: true }}
        onChange={onTableChange}
        scroll={{ x: "max-content" }}
        headerTitle={text("page.recipients")}
        toolBarRender={() => [
          <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => setEditingRecord({} as RecipientRecord)}>
            {text("notifications.createRecipient")}
          </Button>,
        ]}
        form={{
          initialValues: {
            keyword: params.keyword,
            adminId: searchParams.get("adminId") || undefined,
            messageRecipientGroupId: searchParams.get("messageRecipientGroupId") || undefined,
          },
        }}
        onSubmit={(values) => {
          const next = new URLSearchParams(searchParams);
          const keyword = String(values.keyword || "");
          if (keyword) next.set("keyword", keyword);
          else next.delete("keyword");
          if (values.adminId) next.set("adminId", String(values.adminId));
          else next.delete("adminId");
          if (values.messageRecipientGroupId) next.set("messageRecipientGroupId", String(values.messageRecipientGroupId));
          else next.delete("messageRecipientGroupId");
          next.set("page", "1");
          setSearchParams(next);
        }}
        onReset={() => {
          const next = new URLSearchParams(searchParams);
          ["keyword", "adminId", "messageRecipientGroupId"].forEach((key) => next.delete(key));
          next.set("page", "1");
          setSearchParams(next);
        }}
        pagination={{
          showSizeChanger: true,
          showQuickJumper: true,
          current: Number(params.page),
          pageSize: Number(params.size),
          total: Number(recipientsQuery.data?.total || 0),
        }}
      />

      {editingRecord ? (
        <RecipientModal
          record={editingRecord.id ? editingRecord : undefined}
          adminOptions={adminOptions}
          groupOptions={groupOptions}
          mediaInstanceOptions={mediaInstanceOptions}
          mediaInstances={(mediaInstancesQuery.data?.messageMediaInstances as MessageMediaInstanceRecord[] | undefined) || []}
          onClose={() => setEditingRecord(undefined)}
          onSuccess={() => {
            setEditingRecord(undefined);
            reload();
          }}
        />
      ) : null}

      {testingRecord ? <RecipientTestModal record={testingRecord} onClose={() => setTestingRecord(undefined)} /> : null}
    </>
  );
}

export function NotificationRecipientGroupsPage() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const queryClient = useQueryClient();
  const [editingRecord, setEditingRecord] = useState<RecipientGroupRecord | undefined>();

  const groupsQuery = useQuery<FindAllEnabledMessageRecipientGroupsResponse>({
    queryKey: messageQueryKeys.recipientGroups(),
    queryFn: listMessageRecipientGroups,
  });

  const reload = () => void queryClient.invalidateQueries({ queryKey: messageQueryKeys.recipientGroups() });

  const columns: ProColumns<RecipientGroupRecord>[] = [
    { title: "ID", dataIndex: "id", width: 90, search: false, render: (_, record) => stringifyId(record.id) },
    { title: text("common.groupName"), dataIndex: "name", search: false },
    { title: text("common.status"), dataIndex: "isOn", search: false, render: (_, record) => boolStatusTag(record.isOn, intl) },
    {
      title: text("common.actions"),
      key: "action",
      search: false,
      width: 130,
      render: (_, record) => (
        <Space size="small">
          <TableActionIcon tooltip={text("common.edit")} icon={<EditOutlined />} onClick={() => setEditingRecord(record)} />
          <Popconfirm
            title={text("notifications.deleteGroup")}
            onConfirm={() =>
              deleteMessageRecipientGroup(record.id)
                .then(reload)
                .catch((error) => message.error(formatErrorMessage(text("notifications.deleteGroupFailed"), error)))
            }
          >
            <TableActionIcon tooltip={text("common.delete")} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <ProTable<RecipientGroupRecord>
        cardBordered
        search={false}
        options={{ reload, density: true, setting: true }}
        headerTitle={text("page.recipientGroups")}
        toolBarRender={() => [
          <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => setEditingRecord({} as RecipientGroupRecord)}>
            {text("notifications.createGroup")}
          </Button>,
        ]}
        rowKey={(record) => stringifyId(record.id)}
        columns={columns}
        dataSource={groupsQuery.data?.messageRecipientGroups as RecipientGroupRecord[] | undefined}
        loading={groupsQuery.isPending || groupsQuery.isFetching}
      />

      {editingRecord ? (
        <RecipientGroupModal
          record={editingRecord.id ? editingRecord : undefined}
          onClose={() => setEditingRecord(undefined)}
          onSuccess={() => {
            setEditingRecord(undefined);
            reload();
          }}
        />
      ) : null}
    </>
  );
}

export function NotificationMediaInstancesPage() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };
  const queryClient = useQueryClient();

  const [editingRecord, setEditingRecord] = useState<MessageMediaInstanceRecord | undefined>();
  const [testingRecord, setTestingRecord] = useState<MessageMediaInstanceRecord | undefined>();

  const instancesQuery = useQuery<ListEnabledMessageMediaInstancesResponse>({
    queryKey: messageQueryKeys.mediaInstances(effectiveSearchParams),
    queryFn: () => listMessageMediaInstances(effectiveSearchParams),
  });
  const mediasQuery = useQuery<FindAllMessageMediasResponse>({
    queryKey: messageQueryKeys.mediaDefinitions(),
    queryFn: listMessageMedias,
  });

  const mediaTypeOptions = useMemo(
    () => buildMediaTypeOptions(mediasQuery.data?.messageMedias as MessageMediaRecord[] | undefined, intl),
    [mediasQuery.data, intl],
  );
  const reload = () => void queryClient.invalidateQueries({ queryKey: messageQueryKeys.mediaInstancesBase() });

  const onTableChange: TableProps<MessageMediaInstanceRecord>["onChange"] = (pagination) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(pagination.current || 1));
    next.set("size", String(pagination.pageSize || defaultPageSize));
    setSearchParams(next);
  };

  const columns: ProColumns<MessageMediaInstanceRecord>[] = [
    {
      title: text("common.keyword"),
      dataIndex: "keyword",
      hideInTable: true,
      fieldProps: { placeholder: text("notifications.searchMedia") },
    },
    {
      title: text("notifications.mediaType"),
      dataIndex: "mediaType",
      hideInTable: true,
      valueType: "select",
      fieldProps: {
        allowClear: true,
        options: mediaTypeOptions,
        placeholder: text("notifications.filterMedia"),
      },
    },
    { title: text("common.name"), dataIndex: "name", search: false },
    {
      title: text("page.media"),
      key: "media",
      search: false,
      render: (_, record) =>
        record.messageMedia?.type
          ? intl.formatMessage({
              id: `notifications.media.${record.messageMedia.type}`,
              defaultMessage: record.messageMedia.name || record.messageMedia.type,
            })
          : record.messageMedia?.name || "-",
    },
    {
      title: text("common.description"),
      dataIndex: "description",
      search: false,
      render: (_, record) => renderText(record.description),
    },
    {
      title: text("notifications.rate"),
      key: "rate",
      search: false,
      render: (_, record) => formatRate(record.rate, intl),
    },
    {
      title: text("common.status"),
      dataIndex: "isOn",
      search: false,
      render: (_, record) => boolStatusTag(record.isOn, intl),
    },
    {
      title: text("common.actions"),
      key: "action",
      width: 140,
      search: false,
      render: (_, record) => (
        <Space size="small">
          <TableActionIcon tooltip={text("common.edit")} icon={<EditOutlined />} onClick={() => setEditingRecord(record)} />
          <TableActionIcon tooltip={text("notifications.testSend")} icon={<SendOutlined />} onClick={() => setTestingRecord(record)} />
          <Popconfirm
            title={text("notifications.deleteMedia")}
            onConfirm={() =>
              deleteMessageMediaInstance(record.id)
                .then(reload)
                .catch((error) => message.error(formatErrorMessage(text("notifications.deleteMediaFailed"), error)))
            }
          >
            <TableActionIcon tooltip={text("common.delete")} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <ProTable<MessageMediaInstanceRecord>
        cardBordered
        columns={columns}
        dataSource={instancesQuery.data?.messageMediaInstances as MessageMediaInstanceRecord[] | undefined}
        loading={instancesQuery.isPending || instancesQuery.isFetching}
        rowKey={(record) => stringifyId(record.id)}
        search={{ labelWidth: "auto", defaultCollapsed: false }}
        options={{ reload, density: true, setting: true }}
        onChange={onTableChange}
        scroll={{ x: "max-content" }}
        headerTitle={text("page.media")}
        toolBarRender={() => [
          <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => setEditingRecord({} as MessageMediaInstanceRecord)}>
            {text("notifications.createMedia")}
          </Button>,
        ]}
        form={{
          initialValues: {
            keyword: params.keyword,
            mediaType: searchParams.get("mediaType") || undefined,
          },
        }}
        onSubmit={(values) => {
          const next = new URLSearchParams(searchParams);
          if (values.keyword) next.set("keyword", String(values.keyword));
          else next.delete("keyword");
          if (values.mediaType) next.set("mediaType", String(values.mediaType));
          else next.delete("mediaType");
          next.set("page", "1");
          setSearchParams(next);
        }}
        onReset={() => {
          const next = new URLSearchParams(searchParams);
          next.delete("keyword");
          next.delete("mediaType");
          next.set("page", "1");
          setSearchParams(next);
        }}
        pagination={{
          showSizeChanger: true,
          showQuickJumper: true,
          current: Number(params.page),
          pageSize: Number(params.size),
          total: Number(instancesQuery.data?.total || 0),
        }}
      />

      {editingRecord ? (
        <MediaInstanceModal
          record={editingRecord.id ? editingRecord : undefined}
          mediaTypeOptions={mediaTypeOptions}
          onClose={() => setEditingRecord(undefined)}
          onSuccess={() => {
            setEditingRecord(undefined);
            reload();
          }}
        />
      ) : null}

      {testingRecord ? <MediaTestModal record={testingRecord} onClose={() => setTestingRecord(undefined)} /> : null}
    </>
  );
}

export function NotificationTaskLogsPage() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { page: 1, size: 20, ...Object.fromEntries(effectiveSearchParams.entries()) };

  const logsQuery = useQuery<ListMessageTaskLogsResponse>({
    queryKey: messageQueryKeys.taskLogs(effectiveSearchParams),
    queryFn: () => listMessageTaskLogs(effectiveSearchParams),
  });

  const onTableChange: TableProps<TaskLogRecord>["onChange"] = (pagination) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(pagination.current || 1));
    next.set("size", String(pagination.pageSize || defaultPageSize));
    setSearchParams(next);
  };

  const columns: ProColumns<TaskLogRecord>[] = [
    { title: text("common.time"), key: "createdAt", search: false, render: (_, record) => formatUnix(record.createdAt) },
    {
      title: text("notifications.result"),
      key: "isOk",
      search: false,
      render: (_, record) => (record.isOk ? <Tag color="success">{text("status.success")}</Tag> : <Tag color="error">{text("status.failed")}</Tag>),
    },
    { title: text("page.media"), key: "media", search: false, render: (_, record) => record.messageTask?.messageMediaInstance?.name || "-" },
    {
      title: text("page.recipients"),
      key: "user",
      search: false,
      render: (_, record) => record.messageTask?.user || record.messageTask?.messageRecipient?.user || "-",
    },
    { title: text("notifications.subject"), key: "subject", search: false, render: (_, record) => renderText(record.messageTask?.subject) },
    { title: text("status.error"), key: "error", search: false, render: (_, record) => renderText(record.error) },
    { title: text("notifications.response"), key: "response", search: false, render: (_, record) => renderText(record.response) },
  ];

  return (
    <ProTable<TaskLogRecord>
      cardBordered
      search={false}
      options={{ density: true, setting: true, reload: () => logsQuery.refetch() }}
      headerTitle={text("page.sendLogs")}
      columns={columns}
      rowKey={(record) => stringifyId(record.id)}
      dataSource={logsQuery.data?.messageTaskLogs as TaskLogRecord[] | undefined}
      loading={logsQuery.isPending || logsQuery.isFetching}
      onChange={onTableChange}
      pagination={{
        showSizeChanger: true,
        showQuickJumper: true,
        current: Number(params.page),
        pageSize: Number(params.size),
        total: Number(logsQuery.data?.total || 0),
      }}
      scroll={{ x: "max-content" }}
    />
  );
}

export function NotificationTasksPage() {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { page: 1, size: 20, status: "0", ...Object.fromEntries(effectiveSearchParams.entries()) };
  const queryClient = useQueryClient();

  const [sendingTask, setSendingTask] = useState<DirectSendValues | undefined>();

  const tasksQuery = useQuery<ListMessageTasksWithStatusResponse>({
    queryKey: messageQueryKeys.tasks(effectiveSearchParams),
    queryFn: () => listMessageTasks(effectiveSearchParams),
  });
  const mediaInstancesQuery = useQuery<ListEnabledMessageMediaInstancesResponse>({
    queryKey: messageQueryKeys.mediaInstances(
      new URLSearchParams([
        ["page", "1"],
        ["size", "1000"],
      ]),
    ),
    queryFn: () =>
      listMessageMediaInstances(
        new URLSearchParams([
          ["page", "1"],
          ["size", "1000"],
        ]),
      ),
  });
  const mediaInstanceOptions = useMemo(
    () => buildMediaInstanceOptions(mediaInstancesQuery.data?.messageMediaInstances as MessageMediaInstanceRecord[] | undefined, intl),
    [mediaInstancesQuery.data, intl],
  );

  const reload = () => void queryClient.invalidateQueries({ queryKey: messageQueryKeys.tasksBase() });
  const activeStatus = searchParams.get("status") || "0";

  const onTableChange: TableProps<TaskRecord>["onChange"] = (pagination) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(pagination.current || 1));
    next.set("size", String(pagination.pageSize || defaultPageSize));
    setSearchParams(next);
  };

  const columns: ProColumns<TaskRecord>[] = [
    { title: text("common.status"), key: "statusText", search: false, render: (_, record) => getStatusTag(Number(record.status), intl) },
    { title: text("common.createdAt"), key: "createdAt", search: false, render: (_, record) => formatUnix(record.createdAt) },
    { title: text("notifications.sentAt"), key: "sentAt", search: false, render: (_, record) => formatUnix(record.sentAt) },
    { title: text("page.media"), key: "media", search: false, render: (_, record) => record.messageMediaInstance?.name || "-" },
    { title: text("page.recipients"), key: "user", search: false, render: (_, record) => renderText(record.user || record.messageRecipient?.user) },
    { title: text("notifications.subject"), key: "subject", search: false, render: (_, record) => renderText(record.subject) },
    {
      title: text("notifications.result"),
      key: "result",
      search: false,
      render: (_, record) => {
        if (!record.result) {
          return "-";
        }

        if (record.result.isOk) {
          return <Tag color="success">{text("status.success")}</Tag>;
        }

        return renderText(record.result.error || record.result.response);
      },
    },
    {
      title: text("common.actions"),
      key: "action",
      search: false,
      width: 140,
      render: (_, record) => (
        <Space size="small">
          <TableActionIcon
            tooltip={text("notifications.resend")}
            icon={<RedoOutlined />}
            onClick={() =>
              setSendingTask({
                messageMediaInstanceId: stringifyId(record.messageMediaInstance?.id),
                user: record.user,
                subject: record.subject,
                body: record.body,
              })
            }
          />
          <Popconfirm
            title={text("notifications.deleteTask")}
            onConfirm={() =>
              deleteMessageTask(record.id)
                .then(reload)
                .catch((error) => message.error(formatErrorMessage(text("notifications.deleteTaskFailed"), error)))
            }
          >
            <TableActionIcon tooltip={text("common.delete")} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <ProTable<TaskRecord>
        cardBordered
        columns={columns}
        dataSource={tasksQuery.data?.messageTasks as TaskRecord[] | undefined}
        loading={tasksQuery.isPending || tasksQuery.isFetching}
        rowKey={(record) => stringifyId(record.id)}
        search={false}
        options={{ reload, density: true, setting: true }}
        onChange={onTableChange}
        scroll={{ x: "max-content" }}
        headerTitle={text("page.taskQueue")}
        toolBarRender={() => [
          <Segmented
            key="status"
            options={taskStatusOptions.map((option) => ({
              label: text(
                (
                  { "0": "notifications.pending", "1": "notifications.sending", "2": "status.success", "3": "status.failed" } as Record<
                    string,
                    string
                  >
                )[option.value],
              ),
              value: option.value,
            }))}
            value={activeStatus}
            onChange={(value) => {
              const next = new URLSearchParams(searchParams);
              next.set("status", String(value));
              next.set("page", "1");
              setSearchParams(next);
            }}
          />,
          <Button
            key="send"
            type="primary"
            icon={<SendOutlined />}
            onClick={() => setSendingTask({ messageMediaInstanceId: mediaInstanceOptions[0]?.value })}
          >
            {text("notifications.directSend")}
          </Button>,
        ]}
        pagination={{
          showSizeChanger: true,
          showQuickJumper: true,
          current: Number(params.page),
          pageSize: Number(params.size),
          total: Number(tasksQuery.data?.total || 0),
        }}
      />

      {sendingTask ? (
        <DirectSendTaskModal
          mediaInstanceOptions={mediaInstanceOptions}
          initialValues={sendingTask}
          onClose={() => setSendingTask(undefined)}
          onSuccess={() => {
            setSendingTask(undefined);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
