import {
  Card,
  Empty,
  Input,
  Button,
  Spin,
  DatePicker,
  Select,
  Descriptions,
  Tag,
  Table,
  theme,
  Form,
  Space,
  message,
  Modal,
  Tabs,
  Typography,
  Listy,
} from "antd";
import {
  ClockCircleOutlined,
  ExportOutlined,
  NodeIndexOutlined,
  QuestionCircleOutlined,
  CloudServerOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { PageContainer } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { request, useIntl, useNavigate, useSearchParams } from "@umijs/max";
import { serverQueryKeys } from "@/queries/keys";
import { listAccessLogs } from "@/services/servers";
import dayjs, { Dayjs } from "dayjs";
import type { HTTPAccessLog } from "@/pb/models/model_http_access_log_pb";
import type { ListHTTPAccessLogsResponse } from "@/pb/service_http_access_log_pb";
import { formatBytesSimple, formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import "./accesslogs.css";

export const defaultPageParams = { day: dayjs().format("YYYYMMDD"), size: 50, domain: "", keyword: "", ip: "", hourFrom: "" };
const keywordHelpItems = [
  { label: "keywordStatus", value: "status:200" },
  { label: "keywordStatusRange", value: "status:500-504" },
  { label: "keywordIp", value: "ip:192.168.1.100" },
  { label: "keywordUrl", value: "https://cdn1.com/docs" },
  { label: "keywordPath", value: "requestPath:/hello/world" },
  { label: "keywordProto", value: "proto:HTTP/1.1" },
  { label: "keywordScheme", value: "scheme:http" },
  { label: "keywordMethod", value: "method:POST" },
  { label: "keywordReferer", value: "referer:example.com" },
];

interface SearchFormValues {
  domain?: string;
  keyword?: string;
  ip?: string;
  date?: Dayjs;
  hourFrom?: string;
}
const stringifyId = (value: bigint | number | string | undefined): string => (value == null ? "" : String(value));
const displayValue = (value: unknown, fallback = "-"): string => (value == null || String(value).trim() === "" ? fallback : String(value));
const statusColor = (status: number): string => (status < 300 ? "success" : status < 400 ? "processing" : status < 500 ? "warning" : "error");
const formatCost = (seconds: number): string => `${(Number(seconds || 0) * 1000).toFixed(3)} ms`;
const requestUrl = (log: HTTPAccessLog): string => {
  const host = log.host || log.hostname;
  return host ? `${log.scheme || "http"}://${host}${log.requestURI || log.requestPath || "/"}` : "";
};
const wafPolicyPath = (log: HTTPAccessLog): string => (log.firewallPolicyId > 0n ? `/#/servers/waf/policy/${log.firewallPolicyId}` : "");
const sortedHeaders = (
  headers: HTTPAccessLog["header"] | HTTPAccessLog["sentHeader"],
): Array<{ name: string; values: string[]; isGeneral: boolean }> =>
  Object.entries(headers || {})
    .map(([name, value]) => ({ name, values: value?.values || [], isGeneral: !name.toLowerCase().startsWith("x-") }))
    .sort((a, b) => a.name.localeCompare(b.name));
const sortedCookies = (cookies: HTTPAccessLog["cookie"]): Array<{ name: string; value: string }> =>
  Object.entries(cookies || {})
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => {
      const aPrivate = a.name.startsWith("_");
      const bPrivate = b.name.startsWith("_");
      if (aPrivate !== bPrivate) return aPrivate ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
const decodeBody = (body: Uint8Array, invalidBody: string): string => {
  if (!body?.length) return "";
  try {
    return new TextDecoder().decode(body);
  } catch {
    return invalidBody;
  }
};

const KeywordText = ({ value, keyword }: { value: string; keyword: string }): React.ReactNode => {
  if (!value || !keyword) return value;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return value;
  return value.split(new RegExp(`(${escaped})`, "ig")).map((piece, index) =>
    piece.toLowerCase() === keyword.toLowerCase() ? (
      <mark key={`${piece}-${index}`} className="access-log-keyword">
        {piece}
      </mark>
    ) : (
      <span key={`${piece}-${index}`}>{piece}</span>
    ),
  );
};

const ExternalLink = ({
  href,
  title,
  children,
  onClick,
}: {
  href: string;
  title: string;
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent) => void;
}): React.ReactNode =>
  href ? (
    <a href={href} target="_blank" rel="noreferrer" title={title} onClick={onClick}>
      {children}
    </a>
  ) : (
    children
  );

export const SearchForm = ({ onSearch }: { onSearch: () => void }): React.ReactNode => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `accessLog.${id}` });
  const { token } = theme.useToken();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form] = Form.useForm<SearchFormValues>();
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const initialValues: SearchFormValues = {
    domain: searchParams.get("domain") || "",
    keyword: searchParams.get("keyword") || "",
    ip: searchParams.get("ip") || "",
    date: searchParams.get("day") ? dayjs(searchParams.get("day"), "YYYYMMDD") : dayjs(),
    hourFrom: searchParams.get("hourFrom") || "",
  };
  const handleSearch = (values: SearchFormValues): void => {
    const params = new URLSearchParams({
      day: values.date?.format("YYYYMMDD") || dayjs().format("YYYYMMDD"),
      domain: values.domain || "",
      keyword: values.keyword || "",
      ip: values.ip || "",
      hourFrom: values.hourFrom || "",
      r: String(Date.now()),
    });
    navigate(`?${params.toString()}`);
    onSearch();
  };
  const handleReset = (): void => {
    form.resetFields();
    navigate("");
    onSearch();
  };
  return (
    <Card style={{ marginBottom: 16 }}>
      <Form form={form} layout="inline" onFinish={handleSearch} initialValues={initialValues}>
        <div className="access-log-search">
          <Form.Item name="keyword" label={intl.formatMessage({ id: "common.keyword" })} className="access-log-keyword-field">
            <Input
              placeholder={text("searchKeyword")}
              allowClear
              suffix={
                <QuestionCircleOutlined
                  title={text("help")}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setHelpModalOpen(true)}
                  style={{ color: token.colorTextTertiary, cursor: "pointer" }}
                />
              }
            />
          </Form.Item>
          <div className="access-log-search-row">
            <Form.Item name="domain" label={intl.formatMessage({ id: "entity.domain" })}>
              <Input placeholder={text("searchDomain")} allowClear />
            </Form.Item>
            <Form.Item name="ip" label={intl.formatMessage({ id: "common.ipAddress" })}>
              <Input placeholder={text("searchIp")} allowClear />
            </Form.Item>
            <Form.Item name="date" label={text("date")}>
              <DatePicker format="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item name="hourFrom" label={text("hour")}>
              <Select
                placeholder={text("selectHour")}
                allowClear
                style={{ width: 120 }}
                options={Array.from({ length: 24 }, (_, i) => ({ label: `${String(i).padStart(2, "0")}:00`, value: String(i).padStart(2, "0") }))}
              />
            </Form.Item>
            <Form.Item>
              <Space>
                <Button type="primary" htmlType="submit">
                  {text("search")}
                </Button>
                <Button onClick={handleReset}>{intl.formatMessage({ id: "waf.reset" })}</Button>
              </Space>
            </Form.Item>
          </div>
        </div>
      </Form>
      <Modal title={text("help")} open={helpModalOpen} footer={null} onCancel={() => setHelpModalOpen(false)} width={640} destroyOnHidden>
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <div style={{ color: token.colorTextSecondary }}>{text("specialKeywords")}</div>
          {keywordHelpItems.map((item) => (
            <div key={item.label} className="access-log-help-row">
              <span style={{ color: token.colorTextSecondary }}>{text(item.label)}</span>
              <code style={{ background: token.colorFillQuaternary, color: token.colorText }}>{item.value}</code>
            </div>
          ))}
        </Space>
      </Modal>
    </Card>
  );
};

const HeaderTable = ({
  headers,
  emptyText,
}: {
  headers: Array<{ name: string; values: string[]; isGeneral: boolean }>;
  emptyText: string;
}): React.ReactNode => {
  const intl = useIntl();
  return headers.length === 0 ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
  ) : (
    <Table
      size="small"
      pagination={false}
      rowKey={(record) => record.key}
      dataSource={headers.flatMap((header) => header.values.map((value, index) => ({ ...header, key: `${header.name}-${index}`, value })))}
      columns={[
        {
          title: "Header",
          dataIndex: "name",
          key: "name",
          width: "34%",
          render: (value: string, record) => <span style={{ fontStyle: record.isGeneral ? "normal" : "italic" }}>{value}</span>,
        },
        {
          title: intl.formatMessage({ id: "common.value" }),
          dataIndex: "value",
          key: "value",
          render: (value: string) => <Typography.Text className="access-log-breakable">{value}</Typography.Text>,
        },
      ]}
    />
  );
};

export const LogDetailModal = ({ log, open, onClose }: { log: HTTPAccessLog | null; open: boolean; onClose: () => void }): React.ReactNode => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `accessLog.${id}` });
  if (!log) return null;
  const cacheStatus = log.attrs?.["cache.status"] || "";
  const body = decodeBody(log.requestBody, text("invalidBody"));
  const nodeId = stringifyId(log.node?.id) || stringifyId(log.nodeId);
  const clusterId = stringifyId(log.node?.nodeCluster?.id);
  const nodePath = nodeId ? `/#/clusters/nodes/${nodeId}/details` : "";
  const clusterPath = clusterId ? `/#/clusters/${clusterId}/dashboard` : "";
  const wafPath = wafPolicyPath(log);
  const summary = (
    <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
      <Descriptions.Item label={text("requestSummary")} span={2}>
        {displayValue(log.request)}
      </Descriptions.Item>
      <Descriptions.Item label={text("requestId")}>{displayValue(log.requestId)}</Descriptions.Item>
      <Descriptions.Item label={text("isoTime")}>{displayValue(log.timeISO8601)}</Descriptions.Item>
      <Descriptions.Item label={text("localTime")}>{displayValue(log.timeLocal)}</Descriptions.Item>
      <Descriptions.Item label={text("cost")}>{formatCost(log.requestTime)}</Descriptions.Item>
      <Descriptions.Item label={text("requestMethod")}>
        <Tag>{displayValue(log.requestMethod)}</Tag>
      </Descriptions.Item>
      <Descriptions.Item label={intl.formatMessage({ id: "common.protocol" })}>{displayValue(log.proto || log.serverProtocol)}</Descriptions.Item>
      <Descriptions.Item label={text("requestUri")} span={2}>
        <Typography.Text className="access-log-breakable">{displayValue(log.requestURI || log.requestPath)}</Typography.Text>
      </Descriptions.Item>
      <Descriptions.Item label="Host" span={2}>
        {displayValue(log.host || log.hostname)}
      </Descriptions.Item>
      <Descriptions.Item label={text("requestUrl")} span={2}>
        <ExternalLink href={requestUrl(log)} title={text("openRequest")}>
          <Typography.Text className="access-log-breakable">{displayValue(requestUrl(log))}</Typography.Text>
        </ExternalLink>
      </Descriptions.Item>
      <Descriptions.Item label={text("clientAddress")}>
        {displayValue(log.remoteAddr)}:{log.remotePort || 0}
      </Descriptions.Item>
      <Descriptions.Item label={text("rawIp")}>{displayValue(log.rawRemoteAddr)}</Descriptions.Item>
      <Descriptions.Item label={text("user")}>{displayValue(log.remoteUser)}</Descriptions.Item>
      <Descriptions.Item label={text("referer")} span={2}>
        {displayValue(log.referer, text("notSet"))}
      </Descriptions.Item>
      <Descriptions.Item label="User-Agent" span={2}>
        <Typography.Text className="access-log-breakable">{displayValue(log.userAgent, text("notSet"))}</Typography.Text>
      </Descriptions.Item>
      <Descriptions.Item label={intl.formatMessage({ id: "common.status" })}>
        <Tag color={statusColor(log.status)}>
          {log.status} {log.statusMessage}
        </Tag>
      </Descriptions.Item>
      <Descriptions.Item label={text("originStatus")}>{log.originStatus > 0 ? log.originStatus : text("noOrigin")}</Descriptions.Item>
      <Descriptions.Item label={text("contentType")}>{displayValue(log.contentType)}</Descriptions.Item>
      <Descriptions.Item label={text("traffic")}>
        {formatBytesSimple(log.bytesSent)}（{log.bytesSent.toString()} Bytes）
      </Descriptions.Item>
      <Descriptions.Item label={text("bodyTraffic")}>
        {formatBytesSimple(log.bodyBytesSent)}（{log.bodyBytesSent.toString()} Bytes）
      </Descriptions.Item>
      <Descriptions.Item label={text("originAddress")} span={2}>
        {displayValue(log.originAddress, text("noOrigin"))}
      </Descriptions.Item>
      <Descriptions.Item label={text("cacheStatus")}>
        {cacheStatus ? <Tag color={cacheStatus === "HIT" ? "success" : cacheStatus === "STALE" ? "warning" : "default"}>{cacheStatus}</Tag> : "-"}
      </Descriptions.Item>
      <Descriptions.Item label={intl.formatMessage({ id: "entity.node" })}>
        {nodePath ? (
          <ExternalLink href={nodePath} title={text("nodeLink")}>
            {displayValue(log.node?.name || nodeId)}
          </ExternalLink>
        ) : (
          "-"
        )}
      </Descriptions.Item>
      <Descriptions.Item label={intl.formatMessage({ id: "entity.cluster" })}>
        {clusterPath ? (
          <ExternalLink href={clusterPath} title={text("clusterLink")}>
            {displayValue(log.node?.nodeCluster?.name || clusterId)}
          </ExternalLink>
        ) : (
          "-"
        )}
      </Descriptions.Item>
      <Descriptions.Item label={text("wafPolicy")}>
        {wafPath ? (
          <ExternalLink href={wafPath} title={text("wafLink")}>
            {displayValue(log.firewallPolicy?.name || stringifyId(log.firewallPolicyId))}
          </ExternalLink>
        ) : (
          "-"
        )}
      </Descriptions.Item>
      <Descriptions.Item label={text("wafGroup")}>
        {wafPath ? (
          <ExternalLink href={wafPath} title={text("wafLink")}>
            {displayValue(log.firewallRuleGroup?.name)}
          </ExternalLink>
        ) : (
          "-"
        )}
      </Descriptions.Item>
      <Descriptions.Item label={text("wafSet")}>
        {wafPath ? (
          <ExternalLink href={wafPath} title={text("wafLink")}>
            {displayValue(log.firewallRuleSet?.name)}
          </ExternalLink>
        ) : (
          "-"
        )}
      </Descriptions.Item>
      <Descriptions.Item label={text("wafAction")} span={2}>
        {log.firewallActions.length > 0
          ? log.firewallActions.map((action) => (
              <Tag key={action} color="error">
                {action}
              </Tag>
            ))
          : "-"}
      </Descriptions.Item>
      <Descriptions.Item label={text("tags")} span={2}>
        {log.tags.length > 0 ? log.tags.map((tag) => <Tag key={tag}>{tag}</Tag>) : "-"}
      </Descriptions.Item>
      <Descriptions.Item label={text("errors")} span={2}>
        {log.errors.length > 0 ? (
          <div className="access-log-error-list">
            {log.errors.map((error, index) => (
              <Typography.Text type="danger" key={`${error}-${index}`}>
                {error}
              </Typography.Text>
            ))}
          </div>
        ) : (
          "-"
        )}
      </Descriptions.Item>
    </Descriptions>
  );
  const cookies = sortedCookies(log.cookie);
  const tabs = [
    { key: "summary", label: text("summary"), children: summary },
    {
      key: "response",
      label: text("response"),
      children: (
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label="Status">
              {log.status} {log.statusMessage}
            </Descriptions.Item>
          </Descriptions>
          <HeaderTable headers={sortedHeaders(log.sentHeader)} emptyText={text("noResponseHeaders")} />
        </Space>
      ),
    },
    {
      key: "request",
      label: text("request"),
      children: (
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <HeaderTable headers={sortedHeaders(log.header)} emptyText={text("noRequestHeaders")} />
          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label={text("requestLength")}>{log.requestLength.toString()} Bytes</Descriptions.Item>
          </Descriptions>
          {body ? <pre className="access-log-body">{body}</pre> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text("noBody")} />}
        </Space>
      ),
    },
    {
      key: "cookie",
      label: "Cookie",
      children:
        cookies.length > 0 ? (
          <Table
            size="small"
            pagination={false}
            rowKey="name"
            dataSource={cookies}
            columns={[
              { title: intl.formatMessage({ id: "common.name" }), dataIndex: "name", key: "name", width: "34%" },
              {
                title: intl.formatMessage({ id: "common.value" }),
                dataIndex: "value",
                key: "value",
                render: (value: string) => <Typography.Text className="access-log-breakable">{value}</Typography.Text>,
              },
            ]}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text("noCookies")} />
        ),
    },
    {
      key: "client",
      label: text("client"),
      children: (
        <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
          <Descriptions.Item label="User-Agent" span={2}>
            <Typography.Text className="access-log-breakable">{displayValue(log.userAgent, text("notSet"))}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="IP">{displayValue(log.remoteAddr)}</Descriptions.Item>
          <Descriptions.Item label={text("rawIp")}>{displayValue(log.rawRemoteAddr)}</Descriptions.Item>
          <Descriptions.Item label={intl.formatMessage({ id: "common.port" })}>{log.remotePort || 0}</Descriptions.Item>
          <Descriptions.Item label={intl.formatMessage({ id: "common.region" })}>{displayValue(log.region)}</Descriptions.Item>
        </Descriptions>
      ),
    },
  ];
  return (
    <Modal
      title={intl.formatMessage({ id: "accessLog.details" }, { id: log.requestId })}
      open={open}
      onCancel={onClose}
      footer={null}
      width="min(1100px, calc(100vw - 32px))"
      destroyOnHidden
      styles={{ body: { maxHeight: "calc(100vh - 170px)", overflowY: "auto" } }}
    >
      <Tabs items={tabs} />
    </Modal>
  );
};

export const LogItem = ({
  log,
  keyword,
  onClick,
  striped = false,
}: {
  log: HTTPAccessLog;
  keyword: string;
  onClick: (log: HTTPAccessLog) => void;
  striped?: boolean;
}): React.ReactNode => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `accessLog.${id}` });
  const { token } = theme.useToken();
  const nodeId = stringifyId(log.node?.id) || stringifyId(log.nodeId);
  const clusterId = stringifyId(log.node?.nodeCluster?.id);
  const cacheStatus = log.attrs?.["cache.status"] || "";
  const uri = log.requestURI || log.requestPath || "/";
  const href = requestUrl(log);
  const openDetail = (): void => onClick(log);
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDetail();
    }
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: row contains independent links and cannot be a button
    <div
      className={`access-log-row${striped ? " access-log-row-striped" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={intl.formatMessage({ id: "accessLog.view" }, { id: log.requestId || intl.formatMessage({ id: "common.details" }) })}
      onClick={openDetail}
      onKeyDown={handleKeyDown}
      style={{
        borderInlineStartColor:
          log.status < 300 ? token.colorSuccess : log.status < 400 ? token.colorInfo : log.status < 500 ? token.colorWarning : token.colorError,
      }}
    >
      <div className="access-log-meta">
        <Tag color={statusColor(log.status)} className="access-log-status">
          <KeywordText value={String(log.status)} keyword={keyword} />
        </Tag>
        <span className="access-log-time">
          <ClockCircleOutlined /> {displayValue(log.timeLocal || log.timeISO8601)}
        </span>
        <span className="access-log-ip">
          <KeywordText value={log.remoteAddr || log.rawRemoteAddr} keyword={keyword} />
        </span>
        {log.region && <Tag bordered={false}>{log.region}</Tag>}
        {nodeId && (
          <ExternalLink href={`/#/clusters/nodes/${nodeId}/details`} title={text("nodeLink")} onClick={(event) => event.stopPropagation()}>
            <Tag icon={<CloudServerOutlined />} bordered={false}>
              {displayValue(log.node?.name, intl.formatMessage({ id: "accessLog.nodeFallback" }, { id: nodeId }))}
            </Tag>
          </ExternalLink>
        )}
        {clusterId && (
          <ExternalLink href={`/#/clusters/${clusterId}/dashboard`} title={text("clusterLink")} onClick={(event) => event.stopPropagation()}>
            <Tag icon={<NodeIndexOutlined />} bordered={false}>
              {displayValue(log.node?.nodeCluster?.name, intl.formatMessage({ id: "accessLog.clusterFallback" }, { id: clusterId }))}
            </Tag>
          </ExternalLink>
        )}
        {log.serverId > 0n && (
          <ExternalLink href={`/#/servers/${log.serverId}/accesslogs`} title={text("siteLink")} onClick={(event) => event.stopPropagation()}>
            <Tag icon={<ThunderboltOutlined />} bordered={false}>
              {displayValue(log.serverName, intl.formatMessage({ id: "entity.server" }))}
            </Tag>
          </ExternalLink>
        )}
        {log.originStatus > 0 && log.originStatus !== log.status && (
          <span className="access-log-origin-status">
            {text("origin")} {log.originStatus}
          </span>
        )}
        {cacheStatus && (
          <Tag color={cacheStatus === "HIT" ? "success" : cacheStatus === "STALE" ? "warning" : "default"} bordered={false}>
            {text("cache")} {cacheStatus.toLowerCase()}
          </Tag>
        )}
        {log.firewallActions.length > 0 && (
          <Tag color="error" bordered={false}>
            waf {log.firewallActions.join(", ")}
          </Tag>
        )}
        {log.firewallPolicyId > 0n && (
          <ExternalLink href={wafPolicyPath(log)} title={text("wafLink")} onClick={(event) => event.stopPropagation()}>
            <Tag bordered={false}>WAF{log.firewallRuleSet?.name ? ` · ${log.firewallRuleSet.name}` : ""}</Tag>
          </ExternalLink>
        )}
        {log.tags.length > 0 && (
          <span className="access-log-tags">
            {log.tags.map((tag) => (
              <Tag key={tag} bordered={false}>
                {tag}
              </Tag>
            ))}
          </span>
        )}
        <span className="access-log-cost">
          {text("cost")} {formatCost(log.requestTime)}
        </span>
      </div>
      <div className="access-log-request">
        <span className="access-log-request-text">
          <KeywordText
            value={`${log.requestMethod} ${log.scheme || "http"}://${log.host || log.hostname}${uri} ${log.proto || log.serverProtocol}`}
            keyword={keyword}
          />
        </span>
        {href && (
          <a
            className="access-log-external"
            href={href}
            target="_blank"
            rel="noreferrer"
            title={text("openRequest")}
            onClick={(event) => event.stopPropagation()}
          >
            <ExportOutlined />
          </a>
        )}
        {log.statusMessage && <span className="access-log-status-message">{log.statusMessage}</span>}
      </div>
    </div>
  );
};

interface AccessLogListProps {
  logs: HTTPAccessLog[];
  keyword: string;
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => Promise<void>;
  onLogClick: (log: HTTPAccessLog) => void;
}
export const AccessLogList = ({ logs, keyword, hasMore, loading, onLoadMore, onLogClick }: AccessLogListProps): React.ReactNode => {
  const intl = useIntl();
  const loadingRef = useRef(false);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState(400);
  useLayoutEffect(() => {
    const updateListHeight = (): void => {
      const element = listContainerRef.current;
      if (!element) return;
      setListHeight(Math.max(240, window.innerHeight - element.getBoundingClientRect().top - 64));
    };
    updateListHeight();
    window.addEventListener("resize", updateListHeight, { passive: true });
    return () => window.removeEventListener("resize", updateListHeight);
  }, []);
  const handleScroll: React.UIEventHandler<HTMLElement> = (event) => {
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
    if (scrollHeight - scrollTop - clientHeight > 200 || !hasMore || loading || loadingRef.current) return;
    loadingRef.current = true;
    onLoadMore().finally(() => {
      loadingRef.current = false;
    });
  };
  return (
    <div ref={listContainerRef} className="access-log-list">
      {logs.length === 0 ? (
        <Empty description={intl.formatMessage({ id: "common.noData" })} />
      ) : (
        <>
          <div className="access-log-list-viewport" style={{ height: listHeight }}>
            <Listy<HTTPAccessLog>
              virtual
              items={logs}
              rowKey="requestId"
              height={listHeight}
              itemRender={(log, index) => <LogItem log={log} keyword={keyword} striped={index % 2 === 1} onClick={onLogClick} />}
              onScroll={handleScroll}
              classNames={{ item: "access-log-listy-item" }}
              styles={{ item: { padding: 0, backgroundColor: "transparent" } }}
            />
            {loading && (
              <div className="access-log-loading">
                <Spin size="small" />
              </div>
            )}
          </div>
          <div className="access-log-list-footer">
            {!loading && !hasMore
              ? intl.formatMessage({ id: "accessLog.noMore" })
              : !loading
                ? intl.formatMessage({ id: "accessLog.scrollMore" })
                : ""}
          </div>
        </>
      )}
    </div>
  );
};

export const AccessLogs = (): React.ReactNode => {
  const intl = useIntl();
  const [searchParams] = useSearchParams();
  const params = { ...defaultPageParams, ...Object.fromEntries(searchParams.entries()), hourTo: searchParams.get("hourFrom") || "" };
  const query = useQuery<ListHTTPAccessLogsResponse>({
    queryKey: serverQueryKeys.accessLogs(searchParams),
    queryFn: () => listAccessLogs(searchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;
  const [selectedLog, setSelectedLog] = useState<HTTPAccessLog | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const baseRequestId = data?.requestId || "";
  const [loadedLogState, setLoadedLogState] = useState<{ baseRequestId: string; logs: HTTPAccessLog[]; requestId: string; hasMore: boolean }>();
  const isCurrent = loadedLogState?.baseRequestId === baseRequestId;
  const logs = isCurrent ? loadedLogState.logs : data?.httpAccessLogs || [];
  const currentRequestId = isCurrent ? loadedLogState.requestId : baseRequestId;
  const hasMore = isCurrent ? loadedLogState.hasMore : data?.hasMore || false;
  const handleLoadMore = async (): Promise<void> => {
    try {
      setLoadingMore(true);
      const response = await request<ListHTTPAccessLogsResponse>("/api/acccesslogs", { params: { ...params, requestId: currentRequestId } });
      if (response.httpAccessLogs)
        setLoadedLogState({
          baseRequestId,
          logs: [...logs, ...response.httpAccessLogs],
          requestId: response.requestId || "",
          hasMore: response.hasMore || false,
        });
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.loadMoreFailed" }), error));
    } finally {
      setLoadingMore(false);
    }
  };
  const closeModal = (): void => {
    setModalOpen(false);
    setSelectedLog(null);
  };
  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "menu.servers.accessLogs" }) }}
      loading={loading && !data}
    >
      <SearchForm onSearch={() => setLoadedLogState({ baseRequestId: "", logs: [], requestId: "", hasMore: false })} />
      <Card>
        <Spin spinning={loading && logs.length === 0}>
          <AccessLogList
            logs={logs}
            keyword={searchParams.get("keyword") || ""}
            hasMore={hasMore}
            loading={loadingMore}
            onLoadMore={handleLoadMore}
            onLogClick={(log) => {
              setSelectedLog(log);
              setModalOpen(true);
            }}
          />
        </Spin>
      </Card>
      <LogDetailModal log={selectedLog} open={modalOpen} onClose={closeModal} />
    </PageContainer>
  );
};

export default AccessLogs;
