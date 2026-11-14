import { Button, Form, Input, Modal, Popconfirm, Switch, message } from "antd";
import { PageContainer, DragSortTable, type ProColumns } from "@ant-design/pro-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl } from "@umijs/max";
import type { FormInstance } from "antd/es/form";
import type { NodeRegion } from "@/pb/models/model_node_region_pb";
import type { FindAllEnabledNodeRegionsResponse } from "@/pb/service_node_region_pb";
import { CheckOutlined, CloseOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useState, useEffect } from "react";
import TableActionIcon from "@/components/TableActionIcon";
import { clusterQueryKeys } from "@/queries/keys";
import { listNodeRegions } from "@/services/clusters";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";

// 提取可复用的表单组件
type RegionFormValues = {
  nodeRegionId?: bigint;
  name?: string;
  description?: string;
  isOn?: boolean;
};

const RegionForm = ({ form, isEdit }: { form: FormInstance<RegionFormValues>; isEdit?: boolean }) => {
  const intl = useIntl();
  return (
    <Form form={form} layout="vertical" labelCol={{ span: 6 }} wrapperCol={{ span: 18 }}>
      {isEdit && (
        <Form.Item name="nodeRegionId" hidden>
          <Input />
        </Form.Item>
      )}
      <Form.Item
        name="name"
        label={intl.formatMessage({ id: "region.name" })}
        rules={[{ required: true, message: intl.formatMessage({ id: "region.enterName" }) }]}
      >
        <Input placeholder={intl.formatMessage({ id: "region.enterName" })} />
      </Form.Item>
      <Form.Item name="description" label={intl.formatMessage({ id: "region.description" })}>
        <Input.TextArea placeholder={intl.formatMessage({ id: "region.enterDescription" })} rows={3} />
      </Form.Item>
      {isEdit && (
        <Form.Item name="isOn" label={intl.formatMessage({ id: "common.status" })} valuePropName="checked">
          <Switch checkedChildren={intl.formatMessage({ id: "common.enable" })} unCheckedChildren={intl.formatMessage({ id: "common.disable" })} />
        </Form.Item>
      )}
    </Form>
  );
};

const CreateRegionPopup = ({ onClose, onCreateSuccess }: { onClose: () => void; onCreateSuccess?: () => void }) => {
  const intl = useIntl();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const handleOk = () => {
    form.validateFields().then((values) => {
      setConfirmLoading(true);
      request("/api/node-regions", { method: "POST", data: values })
        .then(() => {
          onClose();
          if (onCreateSuccess) {
            onCreateSuccess();
          }
        })
        .catch((error) => {
          console.error("创建区域失败:", error);
          message.error(formatErrorMessage(intl.formatMessage({ id: "region.createFailed" }), error));
          setConfirmLoading(false);
        });
    });
  };

  return (
    <Modal
      title={intl.formatMessage({ id: "region.create" })}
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
      <RegionForm form={form} />
    </Modal>
  );
};

const EditRegionPopup = ({ region, onClose, onUpdateSuccess }: { region: NodeRegion; onClose: () => void; onUpdateSuccess?: () => void }) => {
  const intl = useIntl();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    form.setFieldsValue({
      nodeRegionId: region.id,
      name: region.name,
      description: region.description,
      isOn: region.isOn,
    });
  }, [region, form]);

  const handleOk = () => {
    form.validateFields().then((values) => {
      setConfirmLoading(true);
      request(`/api/node-regions/${region.id}`, { method: "PUT", data: values })
        .then(() => {
          onClose();
          if (onUpdateSuccess) {
            onUpdateSuccess();
          }
        })
        .catch((error) => {
          console.error("更新区域失败:", error);
          message.error(formatErrorMessage(intl.formatMessage({ id: "region.updateFailed" }), error));
          setConfirmLoading(false);
        });
    });
  };

  return (
    <Modal
      title={intl.formatMessage({ id: "region.edit" })}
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
      <RegionForm form={form} isEdit={true} />
    </Modal>
  );
};

function Regions() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const query = useQuery<FindAllEnabledNodeRegionsResponse>({
    queryKey: clusterQueryKeys.nodeRegions(),
    queryFn: listNodeRegions,
  });

  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const reload = () =>
    void queryClient.invalidateQueries({
      queryKey: clusterQueryKeys.nodeRegions(),
    });

  const [createPopup, setCreatePopup] = useState(false);
  const [editRegion, setEditRegion] = useState<NodeRegion | null>(null);

  const onDelete = (regionId: bigint) => {
    request(`/api/node-regions/${regionId}`, { method: "DELETE" })
      .then(() => {
        reload();
      })
      .catch((error) => {
        console.error("删除区域失败:", error);
        message.error(formatErrorMessage(intl.formatMessage({ id: "region.deleteFailed" }), error));
      });
  };

  const columns: ProColumns<NodeRegion>[] = [
    {
      title: intl.formatMessage({ id: "common.sort" }),
      dataIndex: "sort",
      fixed: "left",
      width: 60,
      className: "drag-visible",
    },
    {
      title: "ID",
      dataIndex: "id",
      fixed: "left",
      width: 80,
    },
    {
      title: intl.formatMessage({ id: "region.name" }),
      dataIndex: "name",
    },
    {
      title: intl.formatMessage({ id: "region.description" }),
      dataIndex: "description",
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      render: (_, region) => (region.isOn ? <CheckOutlined style={{ color: "green" }} /> : <CloseOutlined style={{ color: "red" }} />),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      valueType: "option",
      key: "option",
      fixed: "right",
      align: "center",
      width: 130,
      render: (_, region) => [
        <TableActionIcon
          key="edit"
          tooltip={intl.formatMessage({ id: "common.edit" })}
          icon={<EditOutlined />}
          onClick={() => setEditRegion(region)}
        />,
        <Popconfirm key="delete" title={intl.formatMessage({ id: "common.confirmDelete" })} onConfirm={() => onDelete(region.id)}>
          <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
        </Popconfirm>,
      ],
    },
  ];

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "menu.clusters.nodeRegions" }) }}
      extra={[
        <Button key="create" type="primary" icon={<PlusOutlined />} onClick={() => setCreatePopup(true)}>
          {intl.formatMessage({ id: "region.create" })}
        </Button>,
      ]}
    >
      <DragSortTable<NodeRegion>
        columns={columns}
        dataSource={data?.nodeRegions || []}
        loading={loading}
        rowKey="id"
        search={false}
        pagination={false}
        options={{
          reload,
        }}
        dragSortKey="sort"
        onDragSortEnd={async (_beforeIndex, _afterIndex, newDataSource) => {
          try {
            const nodeRegionIds = newDataSource.map((region) => region.id);
            await request("/api/node-regions/orders", { method: "PUT", data: { nodeRegionIds } });
            reload();
          } catch (error) {
            console.error("更新排序失败:", error);
            message.error(formatErrorMessage(intl.formatMessage({ id: "region.sortFailed" }), error));
          }
        }}
        scroll={{ x: "max-content" }}
      />

      {createPopup && <CreateRegionPopup onClose={() => setCreatePopup(false)} onCreateSuccess={reload} />}
      {editRegion && <EditRegionPopup region={editRegion} onClose={() => setEditRegion(null)} onUpdateSuccess={reload} />}
    </PageContainer>
  );
}

export default Regions;
