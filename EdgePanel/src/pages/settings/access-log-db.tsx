import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Select, Button, Modal, Form, Input, InputNumber, Switch, Space, Tag, Popconfirm, message } from "antd";
import { PageContainer, ProTable, type ProColumns } from "@ant-design/pro-components";
import { request, useIntl, useLocation, useNavigate } from "@umijs/max";
import { settingQueryKeys } from "@/queries/keys";
import {
  listAccessLogDBNodes,
  readAccessLogStorage,
  saveAccessLogStorage,
  type AccessLogEngine,
  type AccessLogStorageInput,
} from "@/services/settings";
import type { ReadAccessLogStorageResponse } from "@/pb/service_sys_setting_pb";
import { BleveStorageFields, SearchStorageFields, searchStorageFormValues, type SearchStorageFormValues } from "./_shared/access-log-storage-forms";
import { ClickHouseStorageFields, clickHouseStorageFormValues, type ClickHouseStorageFormValues } from "./_shared/clickhouse-storage-form";
import { FormOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useAdvancedSettingTabs } from "./_shared/useAdvancedSettingTabs";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";
import PasswordInput from "@/components/PasswordInput";

interface DBNodeStatus {
  isOk?: boolean;
  error?: string;
  version?: string;
  size?: number; // bytes
}

interface DBNode {
  id: number;
  name: string;
  description: string;
  isOn: boolean;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  charset: string;
  status?: DBNodeStatus;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

interface DBNodeFormValues {
  name: string;
  description?: string;
  isOn: boolean;
  host: string;
  port: number;
  database: string;
  username: string;
  password?: string;
  charset?: string;
}

interface DBNodeFormModalProps {
  open: boolean;
  node?: DBNode;
  onCancel: () => void;
  onOk: () => void;
}

const DBNodeFormModal = ({ open, node, onCancel, onOk }: DBNodeFormModalProps) => {
  const intl = useIntl();
  const [form] = Form.useForm<DBNodeFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = !!node;

  const onFinish = async (values: DBNodeFormValues) => {
    try {
      setSubmitting(true);
      if (isEdit && node) {
        await request(`/api/db-nodes/${node.id}`, {
          method: "PUT",
          data: { ...values, dbNodeId: node.id },
        });
        message.success(intl.formatMessage({ id: "common.updateSucceeded" }));
      } else {
        await request("/api/db-nodes", {
          method: "POST",
          data: values,
        });
        message.success(intl.formatMessage({ id: "common.createSucceeded" }));
      }
      onOk();
    } catch (error) {
      console.error(isEdit ? "修改日志数据库失败:" : "创建日志数据库失败:", error);
      message.error(formatErrorMessage(isEdit ? "修改失败" : "创建失败", error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={intl.formatMessage({ id: isEdit ? "advanced.logEdit" : "advanced.logCreate" })}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      width={{ xs: "90%", sm: "80%", md: "70%", lg: "60%", xl: "50%", xxl: "40%" }}
      afterOpenChange={(visible) => {
        if (visible) {
          form.setFieldsValue({
            name: node?.name ?? "",
            description: node?.description ?? "",
            isOn: node ? node.isOn : true,
            host: node?.host ?? "",
            port: node?.port ?? 3306,
            database: node?.database ?? "",
            username: node?.username ?? "",
            password: "",
            charset: node?.charset ?? "utf8mb4",
          });
        } else {
          form.resetFields();
        }
      }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={{
          isOn: true,
          port: 3306,
          charset: "utf8mb4",
        }}
      >
        <Form.Item
          name="name"
          label={intl.formatMessage({ id: "common.name" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterName" }) }]}
        >
          <Input placeholder={intl.formatMessage({ id: "advanced.enterName" })} />
        </Form.Item>

        <Form.Item name="description" label={intl.formatMessage({ id: "common.description" })}>
          <Input.TextArea rows={3} placeholder={intl.formatMessage({ id: "advanced.enterDescription" })} />
        </Form.Item>

        <Form.Item name="isOn" label={intl.formatMessage({ id: "common.enable" })} valuePropName="checked">
          <Switch checkedChildren={intl.formatMessage({ id: "common.enable" })} unCheckedChildren={intl.formatMessage({ id: "common.disable" })} />
        </Form.Item>

        <Form.Item
          name="host"
          label={intl.formatMessage({ id: "advanced.host" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterHost" }) }]}
        >
          <Input placeholder="127.0.0.1" />
        </Form.Item>

        <Form.Item
          name="port"
          label={intl.formatMessage({ id: "advanced.port" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterPort" }) }]}
        >
          <InputNumber min={1} max={65535} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item
          name="database"
          label={intl.formatMessage({ id: "advanced.database" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterDatabase" }) }]}
        >
          <Input placeholder={intl.formatMessage({ id: "advanced.enterDatabase" })} />
        </Form.Item>

        <Form.Item
          name="username"
          label={intl.formatMessage({ id: "advanced.username" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "advanced.enterUsername" }) }]}
        >
          <Input placeholder={intl.formatMessage({ id: "advanced.enterUsername" })} />
        </Form.Item>

        <Form.Item
          name="password"
          label={intl.formatMessage({ id: "advanced.password" })}
          rules={isEdit ? [] : [{ required: true, message: intl.formatMessage({ id: "advanced.enterPassword" }) }]}
        >
          <PasswordInput placeholder={intl.formatMessage({ id: isEdit ? "advanced.keepPassword" : "advanced.enterPassword" })} />
        </Form.Item>

        <Form.Item name="charset" label={intl.formatMessage({ id: "advanced.charset" })}>
          <Input placeholder="utf8mb4" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

function MySQLStorageTable({ hasPrimaryMySQL }: { hasPrimaryMySQL: boolean }) {
  const intl = useIntl();
  const query = useQuery<{ dbNodes: DBNode[]; total: number }>({
    queryKey: settingQueryKeys.accessLogDB(),
    queryFn: () => listAccessLogDBNodes(),
  });
  const { dbNodes } = query.data ?? { dbNodes: [], total: 0 };
  const loading = query.isPending || query.isFetching;

  const [modalOpen, setModalOpen] = useState(false);
  const [currentNode, setCurrentNode] = useState<DBNode | undefined>(undefined);

  const handleDelete = async (nodeId: number) => {
    try {
      await request(`/api/db-nodes/${nodeId}`, { method: "DELETE" });
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage("删除失败", error));
    }
  };

  const columns: ProColumns<DBNode>[] = [
    {
      title: intl.formatMessage({ id: "common.name" }),
      dataIndex: "name",
    },
    {
      title: intl.formatMessage({ id: "advanced.connectAddress" }),
      key: "hostPort",
      render: (_, record) => `${record.host}:${record.port}`,
    },
    {
      title: intl.formatMessage({ id: "advanced.database" }),
      dataIndex: "database",
    },
    {
      title: intl.formatMessage({ id: "update.version" }),
      key: "version",
      render: (_, record) => record.status?.version || "-",
    },
    {
      title: intl.formatMessage({ id: "advanced.usage" }),
      key: "size",
      render: (_, record) => (record.status?.size != null ? formatBytes(record.status.size) : "-"),
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      key: "status",
      render: (_, record) =>
        record.status?.isOk ? (
          <Tag color="green">{intl.formatMessage({ id: "advanced.normal" })}</Tag>
        ) : (
          <Tag color="red">{intl.formatMessage({ id: "advanced.abnormal" })}</Tag>
        ),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button
            icon={<FormOutlined />}
            size="small"
            onClick={() => {
              setCurrentNode(record);
              setModalOpen(true);
            }}
          />
          <Popconfirm title={intl.formatMessage({ id: "common.confirmDelete" })} onConfirm={() => handleDelete(record.id)}>
            <Button danger icon={<DeleteOutlined />} size="small" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      {query.isError && (
        <Alert
          type="error"
          title={intl.formatMessage({ id: "advanced.logReadFailed" })}
          description={formatErrorMessage(intl.formatMessage({ id: "advanced.readFailed" }), query.error)}
          showIcon
        />
      )}
      <ProTable<DBNode>
        headerTitle={intl.formatMessage({ id: "advanced.mysqlLog" })}
        columns={columns}
        dataSource={dbNodes}
        rowKey="id"
        search={false}
        pagination={false}
        loading={loading}
        options={{
          reload: () => {
            void query.refetch();
          },
        }}
        toolBarRender={() => [
          <Button
            key="create"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setCurrentNode(undefined);
              setModalOpen(true);
            }}
          >
            {intl.formatMessage({ id: "advanced.createLog" })}
          </Button>,
        ]}
      />
      {!loading && dbNodes.length === 0 && (
        <Alert
          showIcon
          type={hasPrimaryMySQL ? "info" : "warning"}
          title={intl.formatMessage({ id: hasPrimaryMySQL ? "advanced.primaryMysql" : "advanced.mysqlRequired" })}
        />
      )}

      <DBNodeFormModal
        open={modalOpen}
        node={currentNode}
        onCancel={() => setModalOpen(false)}
        onOk={() => {
          setModalOpen(false);
          void query.refetch();
        }}
      />
    </>
  );
}

const engineOptions = [
  { label: "MySQL", value: "mysql" },
  { label: "Bleve", value: "bleve" },
  { label: "Elasticsearch", value: "elasticsearch" },
  { label: "OpenSearch", value: "opensearch" },
  { label: "ClickHouse", value: "clickhouse" },
];

function StorageSettingsForm({
  engine,
  config,
  onSaved,
}: {
  engine: AccessLogEngine;
  config: ReadAccessLogStorageResponse;
  onSaved: () => Promise<unknown>;
}) {
  const intl = useIntl();
  const [form] = Form.useForm<SearchStorageFormValues & ClickHouseStorageFormValues & { bleveDirectory: string }>();
  const [submitting, setSubmitting] = useState<"test" | "save" | undefined>();
  const settings = engine === "elasticsearch" ? config.elasticsearch : engine === "opensearch" ? config.opensearch : undefined;
  const submit = async (test: boolean) => {
    try {
      const values = await form.validateFields();
      setSubmitting(test ? "test" : "save");
      const input: AccessLogStorageInput = { engine };
      if (engine === "bleve") input.bleveDirectory = values.bleveDirectory;
      if (engine === "clickhouse") {
        input.clickhouse = {
          endpoint: values.endpoint,
          database: values.database,
          table: values.table,
          username: values.username,
          password: values.password,
          timeoutSeconds: values.timeoutSeconds,
          caPEM: values.caPEM,
          clearPassword: values.clearPassword,
        };
      }
      if (engine === "elasticsearch" || engine === "opensearch") {
        input[engine] = {
          endpoints: values.endpointsText.split(/\s+/).filter(Boolean),
          indexPrefix: values.indexPrefix,
          timeoutSeconds: values.timeoutSeconds,
          authType: values.authType,
          username: values.username,
          password: values.password,
          apiKey: values.apiKey,
          clearPassword: values.clearPassword,
          clearApiKey: values.clearApiKey,
          caPEM: values.caPEM,
        };
      }
      await saveAccessLogStorage(input, test);
      if (test) message.success(intl.formatMessage({ id: "advanced.connectionSuccess" }));
      else {
        await onSaved();
        form.setFieldsValue({ password: "", apiKey: "", clearPassword: false, clearApiKey: false });
        message.success(intl.formatMessage({ id: "advanced.storageEnabled" }));
      }
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) return;
      message.error(formatErrorMessage(test ? "测试失败" : "保存失败", error));
    } finally {
      setSubmitting(undefined);
    }
  };
  return (
    <Card
      title={intl.formatMessage(
        { id: "advanced.storageSettings" },
        { engine: engineOptions.find((option) => option.value === engine)?.label ?? engine },
      )}
      style={{ marginTop: 16 }}
    >
      {engine === "mysql" && <MySQLStorageTable hasPrimaryMySQL={config.hasPrimaryMySQL} />}
      {engine === "bleve" && (
        <Alert
          type="warning"
          showIcon
          title={intl.formatMessage(
            { id: "advanced.blevePrimary" },
            { node: config.primaryApiNodeName || intl.formatMessage({ id: "entity.node" }) },
          )}
          description={
            <>
              <p>{intl.formatMessage({ id: "advanced.bleveAdvice" })}</p>
              <p style={{ marginBottom: 0 }}>{intl.formatMessage({ id: "advanced.bleveMigration" })}</p>
            </>
          }
          style={{ marginBottom: 24 }}
        />
      )}
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          ...(engine === "clickhouse" ? clickHouseStorageFormValues(config.clickhouse) : searchStorageFormValues(settings)),
          bleveDirectory: config.bleveDirectory,
        }}
        style={{ maxWidth: engine === "mysql" ? undefined : 720 }}
      >
        {engine === "bleve" && <BleveStorageFields />}
        {engine === "clickhouse" && <ClickHouseStorageFields settings={config.clickhouse} />}
        {(engine === "elasticsearch" || engine === "opensearch") && <SearchStorageFields settings={settings} />}
        <Space style={{ marginTop: 16 }}>
          <Button disabled={!!submitting} loading={submitting === "test"} onClick={() => void submit(true)}>
            {intl.formatMessage({ id: "advanced.testConnection" })}
          </Button>
          <Button type="primary" disabled={!!submitting} loading={submitting === "save"} onClick={() => void submit(false)}>
            {intl.formatMessage({ id: "advanced.saveEnable" })}
          </Button>
        </Space>
      </Form>
    </Card>
  );
}

export default function AccessLogDB() {
  const intl = useIntl();
  const advSettingTabList = useAdvancedSettingTabs();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: settingQueryKeys.accessLogStorage(), queryFn: readAccessLogStorage });
  const [selectedEngine, setSelectedEngine] = useState<AccessLogEngine>();
  const config = query.data;
  const engine = selectedEngine ?? (config?.engine as AccessLogEngine | undefined) ?? "mysql";
  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: location.pathname, tabList: advSettingTabList })}
      header={{ title: intl.formatMessage({ id: "menu.settings.apiNodes" }) }}
      tabList={advSettingTabList}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
      loading={query.isPending}
    >
      {query.isError && (
        <Alert
          showIcon
          type="error"
          title={intl.formatMessage({ id: "advanced.storageReadFailed" })}
          description={formatErrorMessage(intl.formatMessage({ id: "advanced.readFailed" }), query.error)}
          action={<Button onClick={() => void query.refetch()}>{intl.formatMessage({ id: "common.retry" })}</Button>}
        />
      )}
      {config && (
        <>
          <Card>
            <Space wrap>
              <span>
                {intl.formatMessage({ id: "advanced.currentEngine" })}
                <Tag>{engineOptions.find((option) => option.value === config.engine)?.label ?? config.engine}</Tag>
              </span>
              <Select
                aria-label={intl.formatMessage({ id: "advanced.storageEngine" })}
                value={engine}
                options={engineOptions}
                style={{ width: 180 }}
                onChange={setSelectedEngine}
              />
            </Space>
            <Alert style={{ marginTop: 16 }} type="info" showIcon title={intl.formatMessage({ id: "advanced.engineAria" })} />
            {!config.isAvailable && (
              <Alert
                style={{ marginTop: 16 }}
                type="warning"
                showIcon
                title={intl.formatMessage({ id: "advanced.unavailable" })}
                description={config.error}
              />
            )}
          </Card>
          <StorageSettingsForm
            key={engine}
            engine={engine}
            config={config}
            onSaved={async () => {
              await query.refetch({ throwOnError: true });
            }}
          />
        </>
      )}
    </PageContainer>
  );
}
