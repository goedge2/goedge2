import { Button, Card, Form, Input, Modal, Popconfirm, Radio, Space, TableProps } from "antd";
import { Outlet, request, useIntl, useLocation, useNavigate, useSearchParams } from "@umijs/max";
import { useQuery } from "@tanstack/react-query";
import { serverQueryKeys } from "@/queries/keys";
import { listCacheTasks } from "@/services/servers";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import type { HTTPCacheTask } from "@/pb/models/model_http_cache_task_pb";
import type { ListHTTPCacheTasksResponse } from "@/pb/service_http_cache_task_pb";
import { DeleteOutlined, InfoOutlined } from "@ant-design/icons";
import { useState } from "react";
import { MultiLineArrayTextArea } from "@/components/MultiLineArrayTextArea";
import dayjs from "dayjs";
import TableActionIcon from "@/components/TableActionIcon";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";

export const CacheTasksLayout = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `cacheTask.${id}` });
  const location = useLocation();
  const navigate = useNavigate();

  const tabList = [
    { key: "/servers/cache-task", tab: text("purge") },
    { key: "/servers/cache-task/fetch", tab: text("fetch") },
    { key: "/servers/cache-task/all", tab: text("all") },
  ];

  const activeKey =
    tabList.find((t) => location.pathname === t.key)?.key ||
    tabList.find((t) => location.pathname.startsWith(t.key + "/"))?.key ||
    "/servers/cache-task";

  const handleTabChange = (key: string) => {
    navigate(key);
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        tabList,
      })}
      header={{ title: text("title") }}
      tabActiveKey={activeKey}
      onTabChange={handleTabChange}
      tabList={tabList}
    >
      <Card>
        <Outlet />
      </Card>
    </PageContainer>
  );
};

export const PurgeCacheTask = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `cacheTask.${id}` });
  const [form] = Form.useForm<{ type: string; keyType: string; keys: string[] }>();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values: { type: string; keyType: string; keys: string[] }) => {
    try {
      setLoading(true);
      const keys = (values.keys || []).filter((k: string) => k.trim());
      if (keys.length === 0) {
        Modal.error({ title: text("error"), content: text("enterData") });
        setLoading(false);
        return;
      }

      const payload = {
        type: "purge",
        keyType: values.keyType || "key",
        keys: keys,
      };

      await request("/api/cache/task", {
        method: "POST",
        data: payload,
      });
      Modal.success({
        title: text("success"),
        content: text("purgeCreated"),
        onOk: () => form.resetFields(),
      });
    } catch (error) {
      console.error("创建刷新缓存任务失败:", error);
      Modal.error({ title: text("error"), content: formatErrorMessage(text("createFailed"), error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "600px" }}>
      <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ keyType: "key" }}>
        <Form.Item name="type" hidden initialValue="purge">
          <Input />
        </Form.Item>

        <Form.Item name="keyType" label={text("selectType")} rules={[{ required: true, message: text("typeRequired") }]}>
          <Radio.Group>
            <Radio value="key">URL</Radio>
            <Radio value="prefix">{text("directory")}</Radio>
          </Radio.Group>
        </Form.Item>

        <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.keyType !== currentValues.keyType}>
          {({ getFieldValue }) => {
            const keyType = getFieldValue("keyType");
            return (
              <Form.Item
                name="keys"
                label={text(keyType === "key" ? "purgeUrls" : "purgeDirectories")}
                rules={[{ required: true, message: text("enterData") }]}
              >
                <MultiLineArrayTextArea
                  placeholder={keyType === "key" ? "https://example.com/hello/world.html" : text("directoryPlaceholder")}
                  autoSize={{ minRows: 5, maxRows: 10 }}
                />
              </Form.Item>
            );
          }}
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>
            {text("create")}
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
};

export const FetchCacheTask = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `cacheTask.${id}` });
  const [form] = Form.useForm<{ type: string; keyType: string; keys: string[] }>();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values: { type: string; keyType: string; keys: string[] }) => {
    try {
      setLoading(true);
      const keys = (values.keys || []).filter((k: string) => k.trim());
      if (keys.length === 0) {
        Modal.error({ title: text("error"), content: text("enterData") });
        setLoading(false);
        return;
      }

      const payload = {
        type: "fetch",
        keyType: "key",
        keys: keys,
      };

      await request("/api/cache/task", {
        method: "POST",
        data: payload,
      });
      Modal.success({
        title: text("success"),
        content: text("fetchCreated"),
        onOk: () => form.resetFields(),
      });
    } catch (error) {
      console.error("创建预热缓存任务失败:", error);
      Modal.error({ title: text("error"), content: formatErrorMessage(text("createFailed"), error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "600px" }}>
      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item name="type" hidden initialValue="fetch">
          <Input />
        </Form.Item>

        <Form.Item name="keyType" hidden initialValue="key">
          <Input />
        </Form.Item>

        <Form.Item name="keys" label={text("fetchUrls")} rules={[{ required: true, message: text("enterData") }]}>
          <MultiLineArrayTextArea placeholder="https://example.com/hello/world.html" autoSize={{ minRows: 5, maxRows: 10 }} />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>
            {text("create")}
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
};

export const AllCacheTasks = () => {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `cacheTask.${id}` });
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const query = useQuery<ListHTTPCacheTasksResponse>({
    queryKey: serverQueryKeys.cacheTasks(effectiveSearchParams),
    queryFn: () => listCacheTasks(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const page = Number(effectiveSearchParams.get("page")) || 1;
  const size = Number(effectiveSearchParams.get("size")) || defaultPageSize;

  const onTableChange: TableProps<HTTPCacheTask>["onChange"] = (pagination, _filters, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const newParams = new URLSearchParams(searchParams);

    if (pagination.current) {
      newParams.set("page", String(pagination.current));
    } else {
      newParams.delete("page");
    }
    if (pagination.pageSize) {
      newParams.set("size", String(pagination.pageSize));
    }

    if (s.order && s.columnKey) {
      newParams.set("sortField", s.columnKey as string);
      newParams.set("sortOrder", s.order);
    } else {
      newParams.delete("sortField");
      newParams.delete("sortOrder");
    }
    setSearchParams(newParams);
  };

  const onDelete = (taskId: string) => {
    request(`/api/cache/task/${taskId}`, { method: "DELETE" })
      .then(() => {
        navigate(0);
      })
      .catch((error) => {
        console.log("delete error: ", error);
        Modal.error({ title: text("error"), content: formatErrorMessage(text("deleteFailed"), error) });
      });
  };

  const renderTaskType = (type: string): string => {
    switch (type) {
      case "purge":
        return text("purge");
      case "fetch":
        return text("fetch");
      default:
        return type;
    }
  };

  const renderKeyType = (keyType: string): string => {
    switch (keyType) {
      case "key":
        return "URL";
      case "prefix":
        return text("directory");
      default:
        return keyType;
    }
  };

  const columns: ProColumns<HTTPCacheTask>[] = [
    {
      title: text("id"),
      dataIndex: "id",
      width: 80,
      render: (dom) => String(dom),
      search: false,
    },
    {
      title: text("type"),
      dataIndex: "type",
      width: 100,
      render: (_, entity) => renderTaskType(entity.type),
      search: false,
    },
    {
      title: text("urlType"),
      dataIndex: "keyType",
      width: 100,
      render: (_, entity) => renderKeyType(entity.keyType),
      search: false,
    },
    {
      title: text("created"),
      dataIndex: "createdAt",
      width: 180,
      render: (_, entity) => dayjs(Number(entity.createdAt) * 1000).format("YYYY-MM-DD HH:mm:ss"),
      search: false,
    },
    {
      title: text("user"),
      dataIndex: ["user", "username"],
      width: 120,
      search: false,
    },
    {
      title: text("status"),
      dataIndex: "isDone",
      width: 100,
      render: (_, entity) => text(entity.isDone ? "done" : "queued"),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      width: 130,
      render: (_, record) => (
        <Space size="small">
          <TableActionIcon
            tooltip={text("details")}
            icon={<InfoOutlined />}
            onClick={() =>
              Modal.info({ title: text("details"), content: intl.formatMessage({ id: "cacheTask.idDetail" }, { id: String(record.id) }) })
            }
          />
          <Popconfirm title={text("deleteConfirm")} onConfirm={() => onDelete(String(record.id))}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <ProTable<HTTPCacheTask>
      headerTitle={text("list")}
      columns={columns}
      dataSource={data?.httpCacheTasks || []}
      loading={loading}
      rowKey={(record) => String(record.id)}
      onChange={onTableChange}
      search={false}
      options={false}
      pagination={{
        current: page,
        pageSize: size,
        total: Number(data?.total || 0),
        showSizeChanger: true,
        showQuickJumper: true,
      }}
    />
  );
};
