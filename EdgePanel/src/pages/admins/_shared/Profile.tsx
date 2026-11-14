import { App as AntApp, Button, Form, Input, Modal, Switch, Typography } from "antd";
import { request, useIntl } from "@umijs/max";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PasswordInput from "@/components/PasswordInput";
import { formatErrorMessage, getErrorMessage } from "@/utils";

type AdminProfile = {
  id: number;
  fullname: string;
  username: string;
  otpOn: boolean;
  otpBound: boolean;
};

type ProfileFormValues = {
  fullname: string;
  currentPassword?: string;
  password?: string;
  confirmPassword?: string;
  otpOn: boolean;
};

type ProfileProps = {
  open: boolean;
  onClose: () => void;
  onDisplayNameChange?: (displayName: string) => void;
};

const formatProfile = (data: unknown): AdminProfile | null => {
  if (typeof data !== "object" || data === null) {
    return null;
  }

  const responseLike = data as {
    admin?: unknown;
    otpOn?: unknown;
    otpBound?: unknown;
  };

  if (typeof responseLike.admin !== "object" || responseLike.admin === null) {
    return null;
  }

  const profileLike = responseLike.admin as {
    id?: unknown;
    fullname?: unknown;
    username?: unknown;
  };

  return {
    id: Number(profileLike.id ?? 0),
    fullname: typeof profileLike.fullname === "string" ? profileLike.fullname : "",
    username: typeof profileLike.username === "string" ? profileLike.username : "",
    otpOn: !!responseLike.otpOn,
    otpBound: !!responseLike.otpBound,
  };
};

const getProfileDisplayName = (profile: AdminProfile | null): string => {
  const fullname = profile?.fullname?.trim();
  if (fullname) {
    return fullname;
  }

  const username = profile?.username?.trim();
  if (username) {
    return username;
  }

  return "Profile";
};

const getOTPSuccessMessageId = (profile: AdminProfile | null, values: ProfileFormValues, resetOTP: boolean): string => {
  if (resetOTP) {
    return "profile.otpReset";
  }

  if (profile && profile.otpOn && !values.otpOn) {
    return "profile.otpOff";
  }

  if (profile && !profile.otpOn && values.otpOn) {
    return "profile.otpOn";
  }

  return "profile.updated";
};

function Profile(props: ProfileProps) {
  const { open, onClose, onDisplayNameChange } = props;
  const { message, modal } = AntApp.useApp();
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;

  const [form] = Form.useForm<ProfileFormValues>();
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetOTPRequested, setResetOTPRequested] = useState(false);

  const profileDisplayName = useMemo(() => getProfileDisplayName(profile), [profile]);
  const passwordValue = Form.useWatch("password", form);
  const otpOnValue = Form.useWatch("otpOn", form);
  const currentOTPOff = otpOnValue ?? profile?.otpOn ?? false;
  const willDisableOTP = !!profile?.otpOn && !currentOTPOff;
  const requiresCurrentPassword = Boolean(passwordValue) || willDisableOTP || resetOTPRequested;
  const otpStatusText = intl.formatMessage({
    id: !currentOTPOff ? "admins.otpDisabled" : resetOTPRequested || !profile?.otpBound ? "profile.otpUnbound" : "profile.otpBound",
  });

  const setProfileFormValues = useCallback(
    (nextProfile: AdminProfile | null) => {
      form.setFieldsValue({
        fullname: nextProfile?.fullname ?? "",
        currentPassword: "",
        password: "",
        confirmPassword: "",
        otpOn: nextProfile?.otpOn ?? false,
      });
    },
    [form],
  );

  const fetchProfile = useCallback(async () => {
    try {
      const response = await request("/api/admin/profile");
      const nextProfile = formatProfile(response);
      setProfile(nextProfile);
      if (open) {
        setProfileFormValues(nextProfile);
      }
    } catch (error) {
      console.error("加载个人资料失败:", error);
      message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "profile.loadFailed" }), error));
      setProfile(null);
    }
  }, [message, open, setProfileFormValues]);

  const resetFormState = useCallback(() => {
    setResetOTPRequested(false);
    form.resetFields();
  }, [form]);

  const handleCancel = useCallback(() => {
    resetFormState();
    onClose();
  }, [onClose, resetFormState]);

  const handleSubmit = useCallback(
    async (values: ProfileFormValues) => {
      try {
        setSaving(true);
        await request("/api/admin/profile", {
          method: "PUT",
          data: {
            fullname: values.fullname || "",
            currentPassword: values.currentPassword || "",
            password: values.password || "",
            otpOn: !!values.otpOn,
            resetOTP: resetOTPRequested,
          },
        });

        message.success(intlRef.current.formatMessage({ id: getOTPSuccessMessageId(profile, values, resetOTPRequested) }));
        await fetchProfile();
        setResetOTPRequested(false);
        handleCancel();
      } catch (error) {
        modal.error({
          title: intlRef.current.formatMessage({ id: "profile.updateFailed" }),
          content: getErrorMessage(error, intlRef.current.formatMessage({ id: "login.requestFailed" })),
        });
      } finally {
        setSaving(false);
      }
    },
    [fetchProfile, handleCancel, message, modal, profile, resetOTPRequested],
  );

  useEffect(() => {
    let ignore = false;

    const loadProfile = async () => {
      try {
        const response = await request("/api/admin/profile");
        if (ignore) {
          return;
        }
        const nextProfile = formatProfile(response);
        setProfile(nextProfile);
        if (open) {
          setProfileFormValues(nextProfile);
        }
      } catch (error) {
        if (ignore) {
          return;
        }
        console.error("加载个人资料失败:", error);
        message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "profile.loadFailed" }), error));
        setProfile(null);
      }
    };

    void loadProfile();

    return () => {
      ignore = true;
    };
  }, [message, open, setProfileFormValues]);

  useEffect(() => {
    if (profile === null) {
      return;
    }

    onDisplayNameChange?.(profileDisplayName);
  }, [onDisplayNameChange, profile, profileDisplayName]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Revalidate when password and OTP requirements change.
  useEffect(() => {
    void form.validateFields(["currentPassword"]);
  }, [form, requiresCurrentPassword, resetOTPRequested]);

  return (
    <Modal
      open={open}
      title={intl.formatMessage({ id: "shell.profile" })}
      onCancel={handleCancel}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
      afterOpenChange={(visible) => {
        if (visible) {
          setResetOTPRequested(false);
          setProfileFormValues(profile);
        }
      }}
    >
      <Form<ProfileFormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item label={intl.formatMessage({ id: "login.username" })}>
          <Input value={profile?.username ?? ""} disabled />
        </Form.Item>
        <Form.Item name="fullname" label={intl.formatMessage({ id: "admins.fullName" })}>
          <Input tabIndex={0} placeholder={intl.formatMessage({ id: "profile.fullNamePlaceholder" })} />
        </Form.Item>
        <Form.Item
          name="currentPassword"
          label={intl.formatMessage({ id: "profile.currentPassword" })}
          dependencies={["password", "otpOn"]}
          hasFeedback
          rules={[
            () => ({
              validator(_, value) {
                if (!requiresCurrentPassword && !value) {
                  return Promise.resolve();
                }
                if (typeof value === "string" && value.length > 0) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(intl.formatMessage({ id: "profile.currentPasswordRequired" })));
              },
            }),
          ]}
        >
          <PasswordInput tabIndex={0} placeholder={intl.formatMessage({ id: "profile.currentPasswordPlaceholder" })} />
        </Form.Item>
        <Form.Item
          name="password"
          label={intl.formatMessage({ id: "profile.newPassword" })}
          hasFeedback
          rules={[
            () => ({
              validator(_, value) {
                if (!value) {
                  return Promise.resolve();
                }
                if (typeof value !== "string" || value.length === 0) {
                  return Promise.reject(new Error(intl.formatMessage({ id: "profile.enterNewPassword" })));
                }
                if (value.length < 8) {
                  return Promise.reject(new Error(intl.formatMessage({ id: "admins.passwordMin" })));
                }
                if (!/(?=.*[A-Za-z])(?=.*\d)/.test(value)) {
                  return Promise.reject(new Error(intl.formatMessage({ id: "admins.passwordFormat" })));
                }
                return Promise.resolve();
              },
            }),
          ]}
        >
          <PasswordInput tabIndex={0} placeholder={intl.formatMessage({ id: "admins.keepPassword" })} />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={intl.formatMessage({ id: "profile.confirmNewPassword" })}
          dependencies={["password"]}
          hasFeedback
          rules={[
            ({ getFieldValue }) => ({
              validator(_, value) {
                const password = getFieldValue("password");
                if (!password && !value) {
                  return Promise.resolve();
                }
                if (value === password) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(intl.formatMessage({ id: "admins.passwordMismatch" })));
              },
            }),
          ]}
        >
          <PasswordInput tabIndex={0} placeholder={intl.formatMessage({ id: "profile.reenterNewPassword" })} />
        </Form.Item>
        <Form.Item label="OTP">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <Typography.Text type={currentOTPOff ? "success" : "secondary"}>
              {intl.formatMessage({ id: "profile.otpStatus" }, { status: otpStatusText })}
            </Typography.Text>
            <Form.Item name="otpOn" valuePropName="checked" noStyle>
              <Switch
                tabIndex={0}
                checkedChildren={intl.formatMessage({ id: "common.enable" })}
                unCheckedChildren={intl.formatMessage({ id: "common.close" })}
                onChange={(checked) => {
                  if (!checked) {
                    setResetOTPRequested(false);
                  }
                }}
              />
            </Form.Item>
          </div>
        </Form.Item>
        {currentOTPOff && profile?.otpBound && (
          <Form.Item label={intl.formatMessage({ id: "profile.otpActions" })}>
            <Button
              danger={!resetOTPRequested}
              type={resetOTPRequested ? "default" : "primary"}
              onClick={() => {
                setResetOTPRequested((current) => !current);
              }}
            >
              {intl.formatMessage({ id: resetOTPRequested ? "profile.cancelReset" : "admins.resetOtp" })}
            </Button>
            <Typography.Text type="secondary" style={{ display: "block", marginTop: 8 }}>
              {intl.formatMessage({ id: resetOTPRequested ? "profile.resetPending" : "profile.resetHelp" })}
            </Typography.Text>
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

export default Profile;
