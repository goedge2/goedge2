import { Modal, Button, message, Space, Tag, Badge, Typography } from "antd";
import { ProTable, ProColumns, ActionType } from "@ant-design/pro-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link, request, useIntl } from "@umijs/max";
import { useRef, useState } from "react";
import {
  CheckCircleOutlined,
  CheckOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import type { NodeTask } from "../pb/models/model_node_task_pb";
import type { DNSTask } from "../pb/models/model_dns_task_pb";
import type { Message } from "../pb/models/model_message_pb";
import { shellQueryKeys } from "../queries/keys";
import { EMPTY_GLOBAL_TASK_SUMMARY, type GlobalTaskSummary } from "../services/shell";
import { useDefaultPageSize } from "../runtime/shellQueries";
import TableActionIcon from "./TableActionIcon";
import { decodeMessageParams, getHealthCheckFailures, getMessageParameterID, getMessagePresentation } from "./messagePresentation";
import { getNodeTaskStatus, getNodeTaskTypeLabel } from "./nodeTaskPresentation";
import { getDNSTaskPresentation, getDNSTaskStatus } from "./dnsTaskPresentation";

interface ClusterTask {
  clusterId: string;
  clusterName: string;
  nodeTasks: NodeTask[];
}

type NodeTaskRow = NodeTask & {
  clusterId: string;
  clusterName?: string;
};

function NodeTaskTarget({ record, onNavigate }: { record: NodeTaskRow; onNavigate: () => void }) {
  const intl = useIntl();
  const nodeId = record.node?.id;
  const hasNode = nodeId !== undefined && nodeId > 0n;
  const hasCluster = Number(record.clusterId) > 0;
  const nodeName =
    record.node?.name ||
    (hasNode ? intl.formatMessage({ id: "tasks.nodeWithId" }, { id: String(nodeId) }) : intl.formatMessage({ id: "tasks.unknownNode" }));
  const clusterName =
    record.clusterName ||
    (hasCluster ? intl.formatMessage({ id: "tasks.clusterWithId" }, { id: record.clusterId }) : intl.formatMessage({ id: "tasks.unknownCluster" }));

  return (
    <div style={{ display: "grid", gap: 4, overflowWrap: "anywhere" }}>
      {hasNode ? (
        <Link
          onClick={onNavigate}
          to={`/clusters/nodes/${nodeId}/details`}
          title={intl.formatMessage({ id: "tasks.nodeId" }, { id: String(nodeId) })}
        >
          {nodeName}
        </Link>
      ) : (
        <span>{nodeName}</span>
      )}
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {intl.formatMessage({ id: "entity.cluster" })}:
        {hasCluster ? (
          <Link onClick={onNavigate} to={`/clusters/${record.clusterId}/dashboard`}>
            {clusterName}
          </Link>
        ) : (
          clusterName
        )}
      </Typography.Text>
    </div>
  );
}

function TaskStatus({ status }: { status: ReturnType<typeof getNodeTaskStatus> }) {
  return (
    <div style={{ display: "grid", justifyItems: "start", gap: 4 }}>
      <Tag color={status.color}>{status.text}</Tag>
      {status.error && (
        <Typography.Text type="danger" style={{ fontSize: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {status.error}
        </Typography.Text>
      )}
    </div>
  );
}

function updateTaskSummaryCache(queryClient: ReturnType<typeof useQueryClient>, updater: (summary: GlobalTaskSummary) => GlobalTaskSummary) {
  queryClient.setQueryData<GlobalTaskSummary>(shellQueryKeys.taskSummary(), (current) => {
    return updater(current ?? EMPTY_GLOBAL_TASK_SUMMARY);
  });
}

export function NodeTaskModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const intl = useIntl();
  const actionRef = useRef<ActionType>(null);
  const defaultPageSize = useDefaultPageSize();
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const handleDelete = async (ids: string[]) => {
    try {
      await Promise.all(ids.map((id) => request(`/api/node-tasks/${id}`, { method: "DELETE" })));
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      actionRef.current?.reload();
      setSelectedRowKeys([]);
    } catch {
      message.error(intl.formatMessage({ id: "common.deleteFailed" }));
    }
  };

  const handleDeleteAll = async () => {
    try {
      await request("/api/node-tasks", { method: "DELETE" });
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      actionRef.current?.reload();
      updateTaskSummaryCache(queryClient, (summary) => ({
        ...summary,
        hasNodeTasks: false,
        nodeTaskError: false,
      }));
    } catch {
      message.error(intl.formatMessage({ id: "common.deleteFailed" }));
    }
  };

  const columns: ProColumns<NodeTaskRow>[] = [
    {
      title: intl.formatMessage({ id: "tasks.nodeCluster" }),
      dataIndex: ["node", "name"],
      width: 220,
      render: (_, record) => <NodeTaskTarget record={record} onNavigate={onClose} />,
    },
    {
      title: intl.formatMessage({ id: "common.type" }),
      dataIndex: "type",
      width: 140,
      renderText: getNodeTaskTypeLabel,
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isDone",
      render: (_, record) => <TaskStatus status={getNodeTaskStatus(record)} />,
    },
    {
      title: intl.formatMessage({ id: "common.triggeredAt" }),
      dataIndex: "updatedAt",
      width: 120,
      valueType: "fromNow",
      renderText: (text) => (text ? Number(text) * 1000 : 0),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      width: 64,
      render: (_, record) => [
        <TableActionIcon
          key="delete"
          tooltip={intl.formatMessage({ id: "common.delete" })}
          icon={<DeleteOutlined />}
          danger
          onClick={() => handleDelete([String(record.id)])}
        />,
      ],
    },
  ];

  return (
    <Modal
      title={intl.formatMessage({ id: "tasks.nodeSync" })}
      open={open}
      onCancel={onClose}
      width={1000}
      footer={[
        <Button key="close" onClick={onClose}>
          {intl.formatMessage({ id: "common.close" })}
        </Button>,
      ]}
    >
      <ProTable<NodeTaskRow>
        headerTitle={
          <Space>
            <Button danger disabled={selectedRowKeys.length === 0} onClick={() => handleDelete(selectedRowKeys.map(String))}>
              {intl.formatMessage({ id: "tasks.batchDelete" })}
            </Button>
            <Button danger type="primary" onClick={handleDeleteAll}>
              {intl.formatMessage({ id: "tasks.deleteAll" })}
            </Button>
          </Space>
        }
        actionRef={actionRef}
        rowKey="id"
        tableLayout="fixed"
        scroll={{ x: 760 }}
        search={false}
        options={{
          reload: () => actionRef.current?.reload(),
        }}
        pagination={{ pageSize: defaultPageSize }}
        rowSelection={{
          selectedRowKeys,
          onChange: setSelectedRowKeys,
        }}
        request={async () => {
          try {
            const data = await request<{ clusterTasks: ClusterTask[] }>("/api/node-cluster-tasks");
            // Flatten the structure
            const allTasks: NodeTaskRow[] = [];
            data.clusterTasks?.forEach((cluster) => {
              cluster.nodeTasks?.forEach((task) => {
                allTasks.push({ ...task, clusterId: cluster.clusterId, clusterName: cluster.clusterName });
              });
            });
            return {
              data: allTasks,
              success: true,
              total: allTasks.length,
            };
          } catch {
            return { success: false };
          }
        }}
        columns={columns}
      />
    </Modal>
  );
}

function DNSTaskTarget({ record, onNavigate }: { record: DNSTask; onNavigate: () => void }) {
  const presentation = getDNSTaskPresentation(record);
  return (
    <div style={{ display: "grid", gap: 4, overflowWrap: "anywhere" }}>
      {presentation.targetLink ? (
        <Link onClick={onNavigate} to={presentation.targetLink}>
          {presentation.targetName}
        </Link>
      ) : (
        <span>{presentation.targetName}</span>
      )}
      {presentation.action && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {presentation.action}
        </Typography.Text>
      )}
    </div>
  );
}

export function DNSTaskModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const intl = useIntl();
  const actionRef = useRef<ActionType>(null);
  const defaultPageSize = useDefaultPageSize();
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const handleDelete = async (ids: string[]) => {
    try {
      await Promise.all(ids.map((id) => request(`/api/dns-tasks/${id}`, { method: "DELETE" })));
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      actionRef.current?.reload();
      setSelectedRowKeys([]);
    } catch {
      message.error(intl.formatMessage({ id: "common.deleteFailed" }));
    }
  };

  const handleDeleteAll = async () => {
    try {
      await request("/api/dns-tasks", { method: "DELETE" });
      message.success(intl.formatMessage({ id: "common.deleteSucceeded" }));
      actionRef.current?.reload();
      updateTaskSummaryCache(queryClient, (summary) => ({
        ...summary,
        hasDNSTasks: false,
        dnsTaskError: false,
      }));
    } catch {
      message.error(intl.formatMessage({ id: "common.deleteFailed" }));
    }
  };

  const columns: ProColumns<DNSTask>[] = [
    {
      title: intl.formatMessage({ id: "tasks.target" }),
      key: "target",
      width: 260,
      render: (_, record) => <DNSTaskTarget record={record} onNavigate={onClose} />,
    },
    {
      title: intl.formatMessage({ id: "common.type" }),
      dataIndex: "type",
      width: 100,
      render: (_, record) => getDNSTaskPresentation(record).typeLabel,
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isDone",
      render: (_, record) => <TaskStatus status={getDNSTaskStatus(record)} />,
    },
    {
      title: intl.formatMessage({ id: "common.triggeredAt" }),
      dataIndex: "updatedAt",
      width: 120,
      valueType: "fromNow",
      renderText: (text) => (text ? Number(text) * 1000 : 0),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      width: 64,
      render: (_, record) => [
        <TableActionIcon
          key="delete"
          tooltip={intl.formatMessage({ id: "common.delete" })}
          icon={<DeleteOutlined />}
          danger
          onClick={() => handleDelete([String(record.id)])}
        />,
      ],
    },
  ];

  return (
    <Modal
      title={intl.formatMessage({ id: "tasks.dnsSync" })}
      open={open}
      onCancel={onClose}
      width={1000}
      footer={[
        <Button key="close" onClick={onClose}>
          {intl.formatMessage({ id: "common.close" })}
        </Button>,
      ]}
    >
      <ProTable<DNSTask>
        headerTitle={
          <Space>
            <Button danger disabled={selectedRowKeys.length === 0} onClick={() => handleDelete(selectedRowKeys.map(String))}>
              {intl.formatMessage({ id: "tasks.batchDelete" })}
            </Button>
            <Button danger type="primary" onClick={handleDeleteAll}>
              {intl.formatMessage({ id: "tasks.deleteAll" })}
            </Button>
          </Space>
        }
        actionRef={actionRef}
        rowKey="id"
        tableLayout="fixed"
        scroll={{ x: 760 }}
        search={false}
        options={{
          reload: () => actionRef.current?.reload(),
        }}
        pagination={{ pageSize: defaultPageSize }}
        rowSelection={{
          selectedRowKeys,
          onChange: setSelectedRowKeys,
        }}
        request={async () => {
          try {
            const data = await request<{ dnsTasks: DNSTask[] }>("/api/dns-tasks/doing");
            return {
              data: data.dnsTasks,
              success: true,
              total: data.dnsTasks?.length || 0,
            };
          } catch {
            return { success: false };
          }
        }}
        columns={columns}
      />
    </Modal>
  );
}

function MessageLevelIcon({ level }: { level: "error" | "warning" | "success" | "info" }) {
  const iconStyle = { fontSize: 16 };
  switch (level) {
    case "error":
      return <CloseCircleOutlined style={{ ...iconStyle, color: "#ff4d4f" }} />;
    case "warning":
      return <ExclamationCircleOutlined style={{ ...iconStyle, color: "#faad14" }} />;
    case "success":
      return <CheckCircleOutlined style={{ ...iconStyle, color: "#52c41a" }} />;
    default:
      return <InfoCircleOutlined style={{ ...iconStyle, color: "#1677ff" }} />;
  }
}

function messageLevelBadgeStatus(level: "error" | "warning" | "success" | "info") {
  return level === "info" ? "processing" : level;
}

function messageLevelTagColor(level: "error" | "warning" | "success" | "info") {
  return level === "info" ? "blue" : level;
}

function messageTime(createdAt: bigint, locale: string, unknownTime: string) {
  const timestamp = Number(createdAt);
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return unknownTime;
  }
  return new Date(timestamp * 1000).toLocaleString(locale, { hour12: false });
}

function MessageRow({ record, onNavigate }: { record: Message; onNavigate: () => void }) {
  const intl = useIntl();
  const presentation = getMessagePresentation(record.type, record.level, record.body);
  const params = decodeMessageParams(record.paramsJSON as Uint8Array | string | undefined);
  const healthCheckFailures = record.type === "HealthCheckFailed" ? getHealthCheckFailures(params) : [];
  const clusterID = record.nodeCluster?.id;
  const nodeID = record.node?.id;
  const clusterLink = clusterID && clusterID > 0n ? `/clusters/${clusterID}/dashboard` : undefined;
  const nodeLink = nodeID && nodeID > 0n ? `/clusters/nodes/${nodeID}/details` : undefined;
  const serverID = getMessageParameterID(params, "serverId");
  const isCertificateMessage = ["SSLCertExpiring", "SSLCertACMETaskFailed", "SSLCertACMETaskSuccess"].includes(record.type);

  return (
    <div style={{ display: "grid", gap: 10, padding: "4px 0" }}>
      <Space wrap size={[8, 4]}>
        <MessageLevelIcon level={presentation.levelStatus} />
        <strong>{presentation.title}</strong>
        <Tag color={messageLevelTagColor(presentation.levelStatus)}>{presentation.typeLabel}</Tag>
        <Badge status={messageLevelBadgeStatus(presentation.levelStatus)} text={presentation.levelLabel} />
        <span style={{ color: "#8c8c8c" }}>{messageTime(record.createdAt, intl.locale, intl.formatMessage({ id: "tasks.unknownTime" }))}</span>
        {record.isRead ? (
          <Tag>{intl.formatMessage({ id: "common.read" })}</Tag>
        ) : (
          <Tag color="processing">{intl.formatMessage({ id: "common.unread" })}</Tag>
        )}
      </Space>

      {(clusterLink || nodeLink) && (
        <Space wrap size={[12, 4]}>
          {clusterLink && (
            <Link onClick={onNavigate} to={clusterLink}>
              {intl.formatMessage({ id: "tasks.clusterLabel" }, { name: record.nodeCluster?.name })}
            </Link>
          )}
          {nodeLink && (
            <Link onClick={onNavigate} to={nodeLink}>
              {intl.formatMessage({ id: "tasks.nodeLabel" }, { name: record.node?.name })}
            </Link>
          )}
        </Space>
      )}

      {record.body.trim() !== presentation.title && (
        <div style={{ color: "#595959", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {record.body || intl.formatMessage({ id: "tasks.noDetails" })}
        </div>
      )}

      {healthCheckFailures.length > 0 && (
        <Space orientation="vertical" size={4} style={{ alignItems: "flex-start" }}>
          {healthCheckFailures.map((failure) => (
            <Link key={`${failure.nodeId}-${failure.nodeAddr}`} onClick={onNavigate} to={`/clusters/nodes/${failure.nodeId}/details`}>
              {`${failure.nodeName}${failure.nodeAddr ? ` · ${failure.nodeAddr}` : ""}${failure.error ? ` · ${failure.error}` : ""}`}
            </Link>
          ))}
        </Space>
      )}

      <Space wrap size={[12, 4]}>
        {record.type === "ClusterDNSSyncFailed" && clusterLink && (
          <Link onClick={onNavigate} to={`/clusters/${clusterID}/settings`}>
            {intl.formatMessage({ id: "tasks.checkDns" })}
          </Link>
        )}
        {isCertificateMessage && (
          <Link onClick={onNavigate} to="/servers/certs">
            {intl.formatMessage({ id: "tasks.viewCerts" })}
          </Link>
        )}
        {record.type === "serverNamesRequireAuditing" && serverID && (
          <Link onClick={onNavigate} to={`/servers/${serverID}/settings`}>
            {intl.formatMessage({ id: "tasks.viewWebsite" })}
          </Link>
        )}
      </Space>
    </div>
  );
}

export function MessageModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const intl = useIntl();
  const actionRef = useRef<ActionType>(null);
  const defaultPageSize = useDefaultPageSize();
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const handleRead = async (ids: string[]) => {
    try {
      await request("/api/messages/read/batch", {
        method: "POST",
        data: {
          messageIds: ids.map(Number),
          isRead: true,
        },
      });
      message.success(intl.formatMessage({ id: "tasks.markReadSucceeded" }));
      actionRef.current?.reload();
      setSelectedRowKeys([]);
    } catch {
      message.error(intl.formatMessage({ id: "common.operationFailed" }));
    }
  };

  const handleReadAll = async () => {
    try {
      await request("/api/messages/read/all", { method: "POST" });
      message.success(intl.formatMessage({ id: "tasks.markAllReadSucceeded" }));
      actionRef.current?.reload();
      updateTaskSummaryCache(queryClient, (summary) => ({
        ...summary,
        unreadMessageCount: 0,
      }));
    } catch {
      message.error(intl.formatMessage({ id: "common.operationFailed" }));
    }
  };

  const columns: ProColumns<Message>[] = [
    {
      title: intl.formatMessage({ id: "shell.messages" }),
      dataIndex: "body",
      render: (_, record) => <MessageRow record={record} onNavigate={onClose} />,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      width: 90,
      render: (_, record) => [
        record.isRead ? (
          <TableActionIcon key="read" tooltip={intl.formatMessage({ id: "common.read" })} icon={<CheckOutlined />} disabled />
        ) : (
          <TableActionIcon
            key="read"
            tooltip={intl.formatMessage({ id: "tasks.markRead" })}
            icon={<CheckOutlined />}
            onClick={() => handleRead([String(record.id)])}
          />
        ),
      ],
    },
  ];

  return (
    <Modal
      title={intl.formatMessage({ id: "tasks.messages" })}
      open={open}
      onCancel={onClose}
      width={1000}
      footer={[
        <Button key="close" onClick={onClose}>
          {intl.formatMessage({ id: "common.close" })}
        </Button>,
      ]}
    >
      <ProTable<Message>
        headerTitle={
          <Space>
            <Button disabled={selectedRowKeys.length === 0} onClick={() => handleRead(selectedRowKeys.map(String))}>
              {intl.formatMessage({ id: "tasks.batchRead" })}
            </Button>
            <Button type="primary" onClick={handleReadAll}>
              {intl.formatMessage({ id: "tasks.readAll" })}
            </Button>
          </Space>
        }
        actionRef={actionRef}
        rowKey="id"
        search={false}
        options={{
          reload: () => actionRef.current?.reload(),
        }}
        pagination={{ pageSize: defaultPageSize }}
        rowSelection={{
          selectedRowKeys,
          onChange: setSelectedRowKeys,
        }}
        request={async (params) => {
          try {
            const { current = 1, pageSize = defaultPageSize } = params;
            const offset = (current - 1) * pageSize;
            const data = await request<{
              messages: Message[];
              total: string;
            }>("/api/messages/unread", {
              params: { offset, size: pageSize },
            });
            return {
              data: data.messages,
              success: true,
              total: Number(data.total),
            };
          } catch {
            return { success: false };
          }
        }}
        columns={columns}
      />
    </Modal>
  );
}
