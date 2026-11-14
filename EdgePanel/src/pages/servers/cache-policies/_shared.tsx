import { Button, Card, Form, FormInstance, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, TableProps, message } from "antd";
import { PageContainer, ProTable, ProColumns } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Link, request, useIntl, useNavigate, useParams, useSearchParams } from "@umijs/max";
import { serverQueryKeys } from "@/queries/keys";
import { getCachePolicyDetail, listCachePolicies } from "@/services/servers";
import type { HTTPCachePolicy } from "@/pb/models/model_http_cache_policy_pb";
import type { ListEnabledHTTPCachePoliciesResponse } from "@/pb/service_http_cache_policy_pb";
import { CheckOutlined, CloseOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons";
import { useState } from "react";
import { SizeCapacityInput, TimeDurationInput } from "@/components/SharedInput";
import type { SizeCapacity } from "@/pb/models/model_config_shared_pb";
import { CacheRefsInput } from "@/components/CacheRefsInput";
import TableActionIcon from "@/components/TableActionIcon";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";

// 缓存策略默认值
const cachePolicyDefaultConfig = {
  isOn: true,
  type: "file",
  syncCompressionCache: false,
  capacity: { count: 128, unit: "gb" },
  maxSize: { count: 256, unit: "mb" },
  fetchTimeout: { count: 20, unit: "minute" },
};

const policyTypeOptions = [
  { label: "文件缓存", value: "file" },
  { label: "内存缓存", value: "memory" },
];

const CachePolicyFormItems = ({ form }: { form: FormInstance<HTTPCachePolicy> }) => {
  const policyType = Form.useWatch("type", form);
  const intl = useIntl();

  return (
    <>
      <Form.Item
        name="name"
        label={intl.formatMessage({ id: "legacy.policyName" })}
        rules={[{ required: true, message: intl.formatMessage({ id: "cachePolicy.enterName" }) }]}
      >
        <Input placeholder={intl.formatMessage({ id: "cachePolicy.enterName" })} />
      </Form.Item>

      <Form.Item name="description" label={intl.formatMessage({ id: "common.description" })}>
        <Input.TextArea placeholder={intl.formatMessage({ id: "cachePolicy.enterDescription" })} rows={3} />
      </Form.Item>

      <Form.Item
        name="type"
        label={intl.formatMessage({ id: "legacy.policyType" })}
        rules={[{ required: true, message: intl.formatMessage({ id: "cachePolicy.chooseType" }) }]}
      >
        <Select
          options={policyTypeOptions.map((option) => ({
            ...option,
            label: intl.formatMessage({ id: option.value === "file" ? "legacy.fileCache" : "legacy.memoryCache" }),
          }))}
        />
      </Form.Item>

      {policyType === "file" && (
        <>
          <Form.Item
            name={["options", "dir"]}
            label={intl.formatMessage({ id: "legacy.cacheDirectory" })}
            rules={[{ required: true, message: intl.formatMessage({ id: "cachePolicy.enterDirectory" }) }]}
            help={intl.formatMessage({ id: "cachePolicy.directoryHelp" })}
          >
            <Input placeholder="/var/cache" />
          </Form.Item>

          <Form.Item
            name={["options", "openFileCache"]}
            label={intl.formatMessage({ id: "legacy.cacheFileHandle" })}
            help={intl.formatMessage({ id: "cachePolicy.fileHandleHelp" })}
          >
            <InputNumber min={0} placeholder="0" />
          </Form.Item>

          <Form.Item
            name={["options", "enableSendfile"]}
            label={intl.formatMessage({ id: "cachePolicy.sendfile" })}
            valuePropName="checked"
            help={intl.formatMessage({ id: "cachePolicy.sendfileHelp" })}
          >
            <Switch />
          </Form.Item>
        </>
      )}

      {policyType === "memory" && (
        <Form.Item
          name={["options", "capacity"]}
          label={intl.formatMessage({ id: "legacy.memoryCapacity" })}
          help={intl.formatMessage({ id: "cachePolicy.memoryHelp" })}
        >
          <SizeCapacityInput />
        </Form.Item>
      )}

      <Form.Item name="isOn" label={intl.formatMessage({ id: "legacy.enable" })} valuePropName="checked">
        <Switch />
      </Form.Item>

      <Form.Item name="capacity" label={intl.formatMessage({ id: "legacy.diskCapacity" })} help={intl.formatMessage({ id: "cachePolicy.diskHelp" })}>
        <SizeCapacityInput />
      </Form.Item>

      <Form.Item
        name="fetchTimeout"
        label={intl.formatMessage({ id: "legacy.warmupTimeout" })}
        help={intl.formatMessage({ id: "cachePolicy.warmupHelp" })}
      >
        <TimeDurationInput minUnit="second" />
      </Form.Item>

      <Form.Item
        name="syncCompressionCache"
        label={intl.formatMessage({ id: "legacy.syncCompression" })}
        valuePropName="checked"
        help={intl.formatMessage({ id: "cachePolicy.syncCompressionHelp" })}
      >
        <Switch />
      </Form.Item>
    </>
  );
};

const CreateCachePolicyPopup = ({ onClose, onCreateSuccess }: { onClose: () => void; onCreateSuccess?: () => void }) => {
  const intl = useIntl();
  const [form] = Form.useForm<HTTPCachePolicy>();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const handleOk = () => {
    setConfirmLoading(true);
    form.submit();
  };

  const onSuccess = () => {
    onClose();
    if (onCreateSuccess) {
      onCreateSuccess();
    }
  };

  const onError = (error?: unknown) => {
    setConfirmLoading(false);
    if (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "cachePolicy.createFailed" }), error));
    }
  };

  const onFinish = async (values: HTTPCachePolicy) => {
    try {
      const payload = {
        httpCachePolicy: {
          name: values.name,
          description: values.description || "",
          isOn: values.isOn,
          type: values.type,
          capacity: values.capacity,
          options: values.options,
          fetchTimeout: values.fetchTimeout,
          syncCompressionCache: values.syncCompressionCache || false,
        },
      };
      await request("/api/cache/policy", {
        method: "POST",
        data: payload,
      });
      onSuccess();
    } catch (error) {
      console.error("创建缓存策略失败:", error);
      onError(error);
    }
  };

  return (
    <Modal
      title={intl.formatMessage({ id: "legacy.createCachePolicy" })}
      open={true}
      onCancel={onClose}
      afterClose={onClose}
      onOk={handleOk}
      confirmLoading={confirmLoading}
      width={{
        xs: "90%",
        sm: "80%",
        md: "70%",
        lg: "60%",
        xl: "50%",
        xxl: "40%",
      }}
    >
      <Form form={form} layout="vertical" onFinish={onFinish} initialValues={cachePolicyDefaultConfig}>
        <CachePolicyFormItems form={form} />
      </Form>
    </Modal>
  );
};

export const EditCachePolicyPage = () => {
  const intl = useIntl();
  const { id } = useParams();
  const navigate = useNavigate();
  const [form] = Form.useForm<HTTPCachePolicy>();
  const query = useQuery<{ httpCachePolicy: HTTPCachePolicy }>({
    queryKey: serverQueryKeys.cachePolicyDetail(id),
    queryFn: () => getCachePolicyDetail(id),
    enabled: Boolean(id),
  });
  const pageContainerLoading = query.isPending && !query.data;

  const data = query.data;

  const [confirmLoading, setConfirmLoading] = useState(false);

  const onFinish = async (values: HTTPCachePolicy) => {
    setConfirmLoading(true);
    try {
      const payload = {
        httpCachePolicyId: id,
        httpCachePolicy: {
          name: values.name,
          description: values.description || "",
          isOn: values.isOn,
          type: values.type,
          capacity: values.capacity,
          options: values.options,
          fetchTimeout: values.fetchTimeout,
          syncCompressionCache: values.syncCompressionCache || false,
          cacheRefs: values.cacheRefs,
        },
      };
      await request(`/api/cache/policy/${id}`, {
        method: "PUT",
        data: payload,
      });
      navigate("/servers/cache-policies");
    } catch (error) {
      console.error("更新缓存策略失败:", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "cachePolicy.updateFailed" }), error));
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: getCurrentBreadcrumbPathname(),
        entityName: data?.httpCachePolicy?.name,
        fallbackEntityLabel: intl.formatMessage({ id: "legacy.cachePolicy" }),
      })}
      header={{ title: data?.httpCachePolicy?.name || intl.formatMessage({ id: "legacy.editCachePolicy" }) }}
      loading={pageContainerLoading}
    >
      <Form
        form={form}
        labelCol={{ span: 4 }}
        layout="horizontal"
        onFinish={onFinish}
        initialValues={
          data?.httpCachePolicy
            ? {
                ...data.httpCachePolicy,
                type: data.httpCachePolicy.type as "file" | "memory",
              }
            : undefined
        }
      >
        <Space orientation="vertical" style={{ width: "100%" }} size="large">
          <Card>
            <CachePolicyFormItems form={form} />
          </Card>

          <Card title={intl.formatMessage({ id: "legacy.defaultCacheCondition" })}>
            <Form.Item name="cacheRefs">
              <CacheRefsInput />
            </Form.Item>
          </Card>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={confirmLoading}>
              {intl.formatMessage({ id: "common.save" })}
            </Button>
          </Form.Item>
        </Space>
      </Form>
    </PageContainer>
  );
};

function CachePolicies() {
  const intl = useIntl();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const [createPopup, setCreatePopup] = useState<boolean>(false);
  const query = useQuery<ListEnabledHTTPCachePoliciesResponse>({
    queryKey: serverQueryKeys.cachePolicies(effectiveSearchParams),
    queryFn: () => listCachePolicies(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const page = Number(effectiveSearchParams.get("page")) || 1;
  const size = Number(effectiveSearchParams.get("size")) || defaultPageSize;
  const keyword = effectiveSearchParams.get("keyword") || "";

  const onTableChange: TableProps<HTTPCachePolicy>["onChange"] = (pagination, _filters, sorter) => {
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

  const onDelete = async (policyId: string) => {
    try {
      await request(`/api/cache/policy/${policyId}`, { method: "DELETE", skipErrorHandler: true });
      void query.refetch();
    } catch (error) {
      console.error("Delete error: ", error);
      message.error(formatErrorMessage(intl.formatMessage({ id: "cachePolicy.deleteFailed" }), error));
    }
  };

  const renderPolicyType = (type: string): string => {
    switch (type) {
      case "file":
        return intl.formatMessage({ id: "legacy.fileCache" });
      case "memory":
        return intl.formatMessage({ id: "legacy.memoryCache" });
      default:
        return type;
    }
  };

  const renderCapacity = (capacity: SizeCapacity | undefined): string => {
    if (!capacity || !capacity.count) {
      return "-";
    }
    return `${capacity.count}${capacity.unit ? capacity.unit.toUpperCase() : ""}`;
  };

  const columns: ProColumns<HTTPCachePolicy>[] = [
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
    },
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "legacy.policyName" }),
      dataIndex: "name",
      render: (dom, entity) => <Link to={`/servers/cache-policies/${entity.id}`}>{dom}</Link>,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "legacy.policyType" }),
      dataIndex: "type",
      width: 100,
      render: (_, entity) => renderPolicyType(entity.type),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "cachePolicy.clusterCount" }),
      dataIndex: "countClusters",
      width: 100,
      render: (_, entity) => <Link to={`/clusters?httpCachePolicyId=${entity.id}`}>{entity.countClusters ?? 0}</Link>,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "cachePolicy.capacityLimit" }),
      dataIndex: "capacity",
      width: 120,
      render: (_, entity) => renderCapacity(entity.capacity),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      width: 80,
      render: (_, entity) => (entity.isOn ? <CheckOutlined style={{ color: "green" }} /> : <CloseOutlined style={{ color: "red" }} />),
      search: false,
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      width: 130,
      fixed: "right",
      align: "center",
      render: (_, entity) => (
        <Space size="small">
          <TableActionIcon
            tooltip={intl.formatMessage({ id: "common.edit" })}
            icon={<EditOutlined />}
            onClick={() => navigate(`/servers/cache-policies/${entity.id}`)}
          />
          <Popconfirm title={intl.formatMessage({ id: "common.confirmDelete" })} onConfirm={() => onDelete(entity.id)}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "legacy.cachePolicy" }) }}
      extra={[
        <Button key="create" type="primary" onClick={() => setCreatePopup(true)}>
          {intl.formatMessage({ id: "legacy.createPolicy" })}
        </Button>,
      ]}
    >
      <ProTable<HTTPCachePolicy>
        headerTitle={intl.formatMessage({ id: "legacy.policyList" })}
        columns={columns}
        rowKey="id"
        onChange={onTableChange}
        dataSource={data?.httpCachePolicies}
        loading={loading}
        options={{
          reload: () => {
            void query.refetch();
          },
        }}
        form={{
          initialValues: {
            keyword,
          },
        }}
        onSubmit={(values) => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("page", "1");
          newParams.set("keyword", values.keyword ?? "");
          setSearchParams(newParams);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("page", "1");
          newParams.set("keyword", "");
          setSearchParams(newParams);
        }}
        pagination={{
          current: page,
          pageSize: size,
          total: Number(data?.total),
          showSizeChanger: true,
          showQuickJumper: true,
        }}
      />

      {createPopup && (
        <CreateCachePolicyPopup
          onClose={() => setCreatePopup(false)}
          onCreateSuccess={() => {
            void query.refetch();
          }}
        />
      )}
    </PageContainer>
  );
}

export default CachePolicies;
