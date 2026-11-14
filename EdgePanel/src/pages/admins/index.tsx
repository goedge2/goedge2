import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request, useIntl, useSearchParams } from "@umijs/max";
import type { ListEnabledAdminsResponse } from "@/pb/service_admin_pb";
import { Button, Input, Space, Modal, Form, Switch, App, Popconfirm, TableProps, message, Spin } from "antd";
import { PageContainer, ProTable, type ProColumns } from "@ant-design/pro-components";
import type { Admin } from "@/pb/models/model_admin_pb";
import { useState } from "react";
import { DeleteOutlined, FormOutlined } from "@ant-design/icons";
import TableActionIcon from "@/components/TableActionIcon";
import PasswordInput from "@/components/PasswordInput";
import { adminQueryKeys } from "@/queries/keys";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { withDefaultPageSize } from "@/services/pagination";
import { listAdmins } from "@/services/admins";
import { getErrorMessage } from "@/utils";
import { buildPageBreadcrumb, getCurrentBreadcrumbPathname } from "@/runtime/breadcrumbs";

const defaultPageParams = {
  page: 1,
  size: 20,
  keyword: "",
};

export default function Admins() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [createAdminPopup, setCreateAdminPopup] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<Admin | undefined>(undefined);

  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = useDefaultPageSize();
  const effectiveSearchParams = withDefaultPageSize(searchParams, defaultPageSize);
  const params = { ...defaultPageParams, ...Object.fromEntries(effectiveSearchParams.entries()) };

  const query = useQuery<ListEnabledAdminsResponse>({
    queryKey: adminQueryKeys.list(effectiveSearchParams),
    queryFn: () => listAdmins(effectiveSearchParams),
  });
  const data = query.data;
  const loading = query.isPending || query.isFetching;

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });

  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.listBase() });
  };

  const onTableChange: TableProps<Admin>["onChange"] = (pagination, _filters, sorter) => {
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

  const columns: ProColumns<Admin>[] = [
    {
      title: intl.formatMessage({ id: "common.keyword" }),
      dataIndex: "keyword",
      hideInTable: true,
      fieldProps: { placeholder: intl.formatMessage({ id: "admins.search" }) },
    },
    {
      title: "ID",
      dataIndex: "id",
      fixed: "left",
      width: 80,
      search: false,
    },
    {
      title: intl.formatMessage({ id: "login.username" }),
      dataIndex: "username",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "admins.fullName" }),
      dataIndex: "fullname",
      search: false,
    },
    {
      title: intl.formatMessage({ id: "admins.canLogin" }),
      dataIndex: "canLogin",
      search: false,
      valueType: "select",
      valueEnum: {
        true: { text: intl.formatMessage({ id: "common.yes" }), status: "Success" },
        false: { text: intl.formatMessage({ id: "common.no" }), status: "Error" },
      },
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      search: false,
      valueType: "select",
      valueEnum: {
        true: { text: intl.formatMessage({ id: "common.enable" }), status: "Success" },
        false: { text: intl.formatMessage({ id: "common.disable" }), status: "Error" },
      },
    },
    {
      title: "OTP",
      key: "otp",
      search: false,
      render: (_, admin) => (
        <span style={{ color: admin.otpLogin?.isOn ? "#1677ff" : "#888" }}>
          {admin.otpLogin?.isOn ? intl.formatMessage({ id: "admins.otpEnabled" }) : intl.formatMessage({ id: "admins.otpDisabled" })}
        </span>
      ),
    },
    {
      title: intl.formatMessage({ id: "common.actions" }),
      key: "action",
      fixed: "right",
      width: 130,
      valueType: "option",
      render: (_, admin) => (
        <Space size="small">
          <TableActionIcon
            tooltip={intl.formatMessage({ id: "common.edit" })}
            icon={<FormOutlined />}
            onClick={() => {
              setCurrentAdmin(admin);
              setCreateAdminPopup(true);
            }}
          />
          <Popconfirm title={intl.formatMessage({ id: "common.confirmDelete" })} onConfirm={() => onDelete([String(admin.id)])}>
            <TableActionIcon tooltip={intl.formatMessage({ id: "common.delete" })} icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const onDelete = async (adminIds: string[]) => {
    setBatchLoading(true);
    setBatchProgress({ current: 0, total: adminIds.length });
    let successCount = 0;
    let failCount = 0;
    let firstErrorMessage = "";

    for (let i = 0; i < adminIds.length; i++) {
      try {
        await request(`/api/admin?adminId=${adminIds[i]}`, { method: "DELETE" });
        successCount++;
      } catch (error) {
        console.error(`删除系统用户失败 ${adminIds[i]}:`, error);
        failCount++;
        if (firstErrorMessage === "") {
          firstErrorMessage = getErrorMessage(error, intl.formatMessage({ id: "common.unknown" }));
        }
      }
      setBatchProgress({ current: i + 1, total: adminIds.length });
    }

    setBatchLoading(false);
    setBatchProgress({ current: 0, total: 0 });

    if (failCount > 0) {
      message.warning(
        firstErrorMessage
          ? intl.formatMessage({ id: "admins.completedWithError" }, { success: successCount, failed: failCount, error: firstErrorMessage })
          : intl.formatMessage({ id: "admins.completed" }, { success: successCount, failed: failCount }),
      );
    } else {
      message.success(intl.formatMessage({ id: "admins.deleted" }, { count: successCount }));
    }
    reload();
    setSelectedRowKeys([]);
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: getCurrentBreadcrumbPathname() })}
      header={{ title: intl.formatMessage({ id: "menu.admins.root" }) }}
      extra={[
        <Button
          key="create"
          type="primary"
          onClick={() => {
            setCurrentAdmin(undefined);
            setCreateAdminPopup(true);
          }}
        >
          {intl.formatMessage({ id: "admins.create" })}
        </Button>,
      ]}
    >
      <ProTable<Admin>
        columns={columns}
        dataSource={data?.admins}
        loading={loading}
        rowKey={(admin) => String(admin.id)}
        scroll={{ x: "max-content" }}
        onChange={onTableChange}
        options={{
          reload: () => reload(),
          density: true,
          setting: true,
        }}
        search={{
          labelWidth: "auto",
          defaultCollapsed: false,
        }}
        form={{
          initialValues: {
            keyword: params.keyword,
          },
        }}
        onSubmit={(formParams) => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("keyword", formParams.keyword || "");
          newParams.set("page", "1");
          setSearchParams(newParams);
        }}
        onReset={() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.set("keyword", "");
          newParams.set("page", "1");
          setSearchParams(newParams);
        }}
        pagination={{
          showSizeChanger: true,
          showQuickJumper: true,
          pageSize: Number(params.size),
          current: Number(params.page),
          total: Number(data?.total),
        }}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys),
        }}
        tableAlertRender={false}
        toolBarRender={() => [
          selectedRowKeys.length > 0 && (
            <Space key="batch-actions" wrap>
              <span style={{ marginRight: 8 }}>{intl.formatMessage({ id: "admins.selected" }, { count: selectedRowKeys.length })}</span>
              {batchLoading && (
                <span style={{ marginRight: 8 }}>
                  <Spin size="small" />{" "}
                  {intl.formatMessage({ id: "admins.progress" }, { current: batchProgress.current, total: batchProgress.total })}
                </span>
              )}
              <Popconfirm
                title={intl.formatMessage({ id: "admins.confirmBatchDelete" }, { count: selectedRowKeys.length })}
                onConfirm={() => {
                  onDelete(selectedRowKeys as string[]);
                }}
                disabled={batchLoading}
              >
                <Button type="link" danger disabled={batchLoading} style={{ padding: "4px 8px" }}>
                  {intl.formatMessage({ id: "admins.batchDelete" })}
                </Button>
              </Popconfirm>
              <Button type="link" onClick={() => setSelectedRowKeys([])} style={{ padding: "4px 8px" }}>
                {intl.formatMessage({ id: "common.cancel" })}
              </Button>
            </Space>
          ),
        ]}
      />
      {createAdminPopup && (
        <AdminFormPopup
          admin={currentAdmin}
          onCancel={() => setCreateAdminPopup(false)}
          onOk={() => {
            reload();
            setCreateAdminPopup(false);
          }}
        />
      )}
    </PageContainer>
  );
}

export const AdminFormPopup = ({ onCancel, onOk, admin }: { onCancel?: () => void; onOk?: () => void; admin?: Admin }) => {
  const intl = useIntl();
  const { modal } = App.useApp();
  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  const isEdit = !!admin;

  interface AdminFormValues {
    fullname: string;
    username: string;
    password?: string;
    canLogin: boolean;
    isSuper: boolean;
    isOn?: boolean;
    otpOn?: boolean;
    resetOTP?: boolean;
  }

  const onFinish = async (values: AdminFormValues) => {
    try {
      setConfirmLoading(true);
      if (isEdit && admin) {
        const payload = {
          adminId: admin.id,
          fullname: values.fullname,
          username: admin.username,
          password: values.password || "",
          canLogin: !!values.canLogin,
          isSuper: !!values.isSuper,
          isOn: !!values.isOn,
          otpOn: !!values.otpOn,
          resetOTP: !!values.resetOTP,
        };
        await request("/api/admin", {
          method: "PUT",
          data: payload,
        });
      } else {
        const payload = {
          fullname: values.fullname,
          username: values.username,
          password: values.password,
          canLogin: !!values.canLogin,
          isSuper: !!values.isSuper,
          otpOn: !!values.otpOn,
        };
        await request("/api/admin", {
          method: "POST",
          data: payload,
        });
      }

      if (onOk) onOk();
    } catch (error) {
      console.error(isEdit ? "修改系统用户失败:" : "创建系统用户失败:", error);
      modal.error({
        title: intl.formatMessage({ id: isEdit ? "admins.editFailed" : "admins.createFailed" }),
        content: getErrorMessage(error, intl.formatMessage({ id: "login.unknownError" })),
      });
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <Modal
      open={true}
      title={intl.formatMessage({ id: isEdit ? "admins.edit" : "admins.create" })}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={confirmLoading}
      width={{ xs: "90%", sm: "80%", md: "70%", lg: "60%", xl: "50%", xxl: "40%" }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 24 }}
        initialValues={{
          canLogin: admin ? admin.canLogin : true,
          isSuper: admin ? admin.isSuper : false,
          fullname: admin?.fullname,
          username: admin?.username,
          isOn: admin ? admin.isOn : true,
          otpOn: admin?.otpLogin?.isOn ?? false,
        }}
      >
        <Form.Item
          name="fullname"
          label={intl.formatMessage({ id: "admins.name" })}
          rules={[{ required: true, message: intl.formatMessage({ id: "admins.enterName" }) }]}
        >
          <Input placeholder={intl.formatMessage({ id: "admins.enterFullName" })} />
        </Form.Item>
        <Form.Item
          name="username"
          label={intl.formatMessage({ id: "login.username" })}
          validateTrigger={["onBlur"]}
          rules={[
            { required: true, message: intl.formatMessage({ id: "login.usernameRequired" }) },
            {
              validator: async (_, value) => {
                if (!value || isEdit) return Promise.resolve();
                try {
                  const resp = await request<{ exists?: boolean }>("/api/admin/exists", {
                    params: { username: value },
                    skipErrorHandler: true,
                  });
                  if (resp?.exists) {
                    return Promise.reject(new Error(intl.formatMessage({ id: "admins.usernameExists" })));
                  }
                  return Promise.resolve();
                } catch {
                  return Promise.reject(new Error(intl.formatMessage({ id: "admins.checkUsernameFailed" })));
                }
              },
            },
          ]}
        >
          <Input placeholder={intl.formatMessage({ id: "admins.enterUsername" })} disabled={isEdit} />
        </Form.Item>
        <Form.Item
          name="password"
          label={isEdit ? intl.formatMessage({ id: "admins.passwordUnchanged" }) : intl.formatMessage({ id: "login.password" })}
          rules={[
            { required: !isEdit, message: intl.formatMessage({ id: "login.passwordRequired" }) },
            { min: 8, message: intl.formatMessage({ id: "admins.passwordMin" }) },
            { pattern: /(?=.*[A-Za-z])(?=.*\d)/, message: intl.formatMessage({ id: "admins.passwordFormat" }) },
          ]}
          hasFeedback
        >
          <PasswordInput
            placeholder={isEdit ? intl.formatMessage({ id: "admins.keepPassword" }) : intl.formatMessage({ id: "login.passwordRequired" })}
          />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={intl.formatMessage({ id: "admins.confirmPassword" })}
          dependencies={["password"]}
          hasFeedback
          rules={[
            { required: !isEdit, message: intl.formatMessage({ id: "admins.confirmPasswordRequired" }) },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value && isEdit && !getFieldValue("password")) {
                  return Promise.resolve();
                }
                if (!value || getFieldValue("password") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(intl.formatMessage({ id: "admins.passwordMismatch" })));
              },
            }),
          ]}
        >
          <PasswordInput placeholder={intl.formatMessage({ id: "admins.reenterPassword" })} />
        </Form.Item>

        <Form.Item name="canLogin" label={intl.formatMessage({ id: "admins.canLogin" })} valuePropName="checked">
          <Switch />
        </Form.Item>

        <Form.Item name="isSuper" label={intl.formatMessage({ id: "admins.super" })} valuePropName="checked">
          <Switch />
        </Form.Item>

        {isEdit && (
          <Form.Item name="isOn" label={intl.formatMessage({ id: "admins.enableState" })} valuePropName="checked">
            <Switch checkedChildren={intl.formatMessage({ id: "common.enable" })} unCheckedChildren={intl.formatMessage({ id: "common.disable" })} />
          </Form.Item>
        )}

        <Form.Item name="otpOn" label={intl.formatMessage({ id: "admins.otp" })} valuePropName="checked">
          <Switch />
        </Form.Item>

        {isEdit && admin?.otpLogin?.isOn && (
          <Form.Item label=" " colon={false}>
            <Popconfirm
              title={intl.formatMessage({ id: "admins.resetOtpConfirm" })}
              description={intl.formatMessage({ id: "admins.resetOtpDescription" })}
              onConfirm={async () => {
                try {
                  await request("/api/admin", {
                    method: "PUT",
                    data: {
                      adminId: admin.id,
                      username: admin.username,
                      fullname: form.getFieldValue("fullname") || admin.fullname,
                      canLogin: form.getFieldValue("canLogin") ?? admin.canLogin,
                      isSuper: form.getFieldValue("isSuper") ?? admin.isSuper,
                      isOn: form.getFieldValue("isOn") ?? admin.isOn,
                      otpOn: form.getFieldValue("otpOn") ?? admin.otpLogin?.isOn,
                      resetOTP: true,
                    },
                  });
                  message.success(intl.formatMessage({ id: "admins.resetOtpSuccess" }));
                  if (onOk) onOk();
                } catch (error) {
                  console.error("重置OTP失败:", error);
                  modal.error({
                    title: intl.formatMessage({ id: "admins.resetOtpFailed" }),
                    content: getErrorMessage(error, intl.formatMessage({ id: "login.unknownError" })),
                  });
                }
              }}
            >
              <Button danger>{intl.formatMessage({ id: "admins.resetOtp" })}</Button>
            </Popconfirm>
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};
