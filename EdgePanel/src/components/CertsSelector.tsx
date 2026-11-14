import React, { useEffect, useRef, useState } from "react";
import { request, useIntl } from "@umijs/max";
import { Button, Form, Input, Modal, Space, Table, Tag, message } from "antd";
import type { TableProps } from "antd";
import dayjs from "dayjs";
import type { SSLCert } from "@/pb/models/model_ssl_cert_pb";
import type { FindEnabledSSLCertConfigResponse } from "@/pb/service_ssl_cert_pb";
import { CustomFormItemProps, formatErrorMessage } from "@/utils";
import { useDefaultPageSize } from "@/runtime/shellQueries";
import { CreateCertPopup } from "@/pages/servers/_components/CreateCertPopup";

// 证书选择控件
export const CertsSelector: React.FC<CustomFormItemProps<SSLCert[]> & { single?: boolean }> = ({ value: certs, onChange, single = false }) => {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const form = Form.useFormInstance();
  const defaultPageSize = useDefaultPageSize();
  const [showPopup, setShowPopup] = useState(false);
  const [showCreatePopup, setShowCreatePopup] = useState(false);
  const [data, setData] = useState<{ certs: SSLCert[]; total: number }>({ certs: [], total: 0 });
  const [loading, setLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchDomains, setSearchDomains] = useState<string[] | undefined>(undefined);

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [selectedRows, setSelectedRows] = useState<SSLCert[]>([]);

  useEffect(() => {
    if (!showPopup) {
      return;
    }

    let cancelled = false;

    const loadCerts = async () => {
      setLoading(true);

      const params: { offset: number; size: number; keyword: string; domains?: string[] } = {
        offset: (page - 1) * pageSize,
        size: pageSize,
        keyword: searchKeyword,
      };
      if (searchDomains && searchDomains.length > 0) {
        params.domains = searchDomains;
      }

      try {
        const res = await request<{ certs: SSLCert[]; total: number }>("/api/certs", { params });
        if (!cancelled) {
          setData(res);
        }
      } catch (error) {
        if (!cancelled) {
          setData({ certs: [], total: 0 });
          message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "inputs.loadCertsFailed" }), error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadCerts();

    return () => {
      cancelled = true;
    };
  }, [showPopup, page, pageSize, searchKeyword, searchDomains]);

  const openModal = () => {
    const serverNames = form.getFieldValue("serverNames") || [];
    setSearchDomains(serverNames.length > 0 ? serverNames : undefined);
    setPage(1);
    setPageSize(defaultPageSize);
    setSearchKeyword("");

    if (certs) {
      setSelectedRowKeys(certs.flatMap((cert) => (cert.id == null ? [] : [cert.id])));
      setSelectedRows([...certs]);
    } else {
      setSelectedRowKeys([]);
      setSelectedRows([]);
    }

    setShowPopup(true);
  };

  const handleOk = () => {
    const merged = [...(certs || []), ...selectedRows];
    const uniqueCerts = Array.from(new Map(merged.map((c) => [c.id, c])).values());
    const finalCerts = uniqueCerts.filter((cert) => cert.id != null && selectedRowKeys.includes(cert.id));

    onChange?.(single ? finalCerts.slice(-1) : finalCerts);
    setShowPopup(false);
  };

  const handleCancel = () => {
    setShowPopup(false);
    setSearchKeyword("");
    setSearchDomains(undefined);
    setPage(1);
    setSelectedRowKeys([]);
    setSelectedRows([]);
  };

  const handleCreateOk = async (sslCertId?: bigint) => {
    setShowCreatePopup(false);
    if (!sslCertId) return;

    try {
      const res = await request<FindEnabledSSLCertConfigResponse>(`/api/cert/${sslCertId}`);
      if (res?.cert) {
        const newCert = res.cert;
        const merged = [...(certs || []), newCert];
        const uniqueCerts = Array.from(new Map(merged.map((c) => [c.id, c])).values());
        onChange?.(single ? [newCert] : uniqueCerts);
      } else {
        message.warning(intl.formatMessage({ id: "inputs.certFetchFailed" }));
      }
    } catch {
      message.warning(intl.formatMessage({ id: "inputs.certFetchFailed" }));
    }
  };

  const columns: TableProps<SSLCert>["columns"] = [
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
    },
    {
      title: intl.formatMessage({ id: "inputs.certName" }),
      dataIndex: "name",
      render: (_, cert) => (
        <Space size="small" orientation="vertical">
          <span>{cert.name}</span>
          {cert.isACME && <Tag color="blue">ACME</Tag>}
        </Space>
      ),
    },
    {
      title: intl.formatMessage({ id: "entity.domain" }),
      dataIndex: "dnsNames",
      render: (_, cert) => (
        <Space size="small" orientation="vertical" wrap>
          {cert.dnsNames.map((domain) => (
            <Tag key={domain}>{domain}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: intl.formatMessage({ id: "inputs.certStart" }),
      dataIndex: "timeBeginAt",
      render: (_, cert) => dayjs.unix(Number(cert.timeBeginAt)).format("YYYY-MM-DD"),
    },
    {
      title: intl.formatMessage({ id: "inputs.certEnd" }),
      dataIndex: "timeEndAt",
      render: (_, cert) => dayjs.unix(Number(cert.timeEndAt)).format("YYYY-MM-DD"),
    },
    {
      title: intl.formatMessage({ id: "common.status" }),
      dataIndex: "isOn",
      render: (_, cert) => {
        if (cert?.errorMessage && cert.errorMessage.length > 0) {
          return <Tag color="magenta">{intl.formatMessage({ id: "inputs.certTaskFailed" })}</Tag>;
        }
        if (dayjs.unix(Number(cert.timeEndAt)).isBefore(dayjs())) {
          return <Tag color="red">{intl.formatMessage({ id: "inputs.certExpired" })}</Tag>;
        }
        if (cert.issuerName === "SelfSigned") {
          return <Tag color="orange">{intl.formatMessage({ id: "inputs.certSelfSigned" })}</Tag>;
        }
        return cert.isOn ? (
          <Tag color="green">{intl.formatMessage({ id: "inputs.certValid" })}</Tag>
        ) : (
          <Tag color="blue">{intl.formatMessage({ id: "inputs.certDisabled" })}</Tag>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: certs && certs.length > 0 ? 10 : 0 }}>
        {certs?.map((cert: SSLCert) => {
          const isExpired = dayjs.unix(Number(cert.timeEndAt)).isBefore(dayjs());
          return (
            <Tag key={cert.id} closeIcon onClose={() => onChange?.(certs.filter((c) => c.id !== cert.id))} style={{ marginBottom: 4 }}>
              [
              {cert.dnsNames.length > 3
                ? intl.formatMessage({ id: "inputs.certDomains" }, { domains: cert.dnsNames.slice(0, 3).join(" "), count: cert.dnsNames.length })
                : cert.dnsNames.join(" ") || cert.name}
              ]
              {cert.timeEndAt ? (
                <span style={isExpired ? { color: "red" } : {}}>
                  {" "}
                  / {intl.formatMessage({ id: "inputs.certValidUntil" }, { date: dayjs.unix(Number(cert.timeEndAt)).format("YYYY-MM-DD") })}
                </span>
              ) : null}
            </Tag>
          );
        })}
      </div>
      <Space>
        <Button onClick={openModal}>{intl.formatMessage({ id: "inputs.selectCert" })}</Button>
        <Button onClick={() => setShowCreatePopup(true)}>{intl.formatMessage({ id: "inputs.createCert" })}</Button>
      </Space>
      {showPopup && (
        <Modal
          title={intl.formatMessage({ id: "inputs.selectCert" })}
          open={true}
          onCancel={handleCancel}
          onOk={handleOk}
          width={{
            xs: "90%",
            sm: "80%",
            md: "70%",
            lg: "60%",
            xl: "50%",
            xxl: "40%",
          }}
        >
          <Space orientation="vertical" style={{ width: "100%", marginBottom: 16 }}>
            <Space>
              <Input.Search
                placeholder={intl.formatMessage({ id: "inputs.searchCert" })}
                allowClear
                onSearch={(value) => {
                  setSearchKeyword(value);
                  setPage(1);
                }}
                style={{ width: 300 }}
              />
            </Space>
            {searchDomains && searchDomains.length > 0 && (
              <Space wrap style={{ marginTop: 8 }}>
                <span style={{ color: "#888" }}>{intl.formatMessage({ id: "inputs.filterDomains" })}</span>
                {searchDomains.map((d) => (
                  <Tag key={d}>{d}</Tag>
                ))}
                <Button
                  type="link"
                  size="small"
                  onClick={() => {
                    setSearchDomains(undefined);
                    setPage(1);
                  }}
                >
                  {intl.formatMessage({ id: "inputs.clearFilter" })}
                </Button>
              </Space>
            )}
          </Space>
          <Table<SSLCert>
            rowKey="id"
            columns={columns}
            dataSource={data?.certs}
            loading={loading}
            size="small"
            scroll={{ x: "max-content" }}
            rowSelection={{
              type: single ? "radio" : "checkbox",
              selectedRowKeys,
              preserveSelectedRowKeys: !single,
              onChange: (newSelectedRowKeys, newSelectedRows) => {
                setSelectedRowKeys(newSelectedRowKeys);
                const rowMap = new Map(selectedRows.map((r) => [r.id, r]));
                newSelectedRows.forEach((r) => r && rowMap.set(r.id, r));
                setSelectedRows(Array.from(rowMap.values()));
              },
            }}
            pagination={{
              current: page,
              pageSize: pageSize,
              total: Number(data?.total) || 0,
              showSizeChanger: true,
              onChange: (newPage, newPageSize) => {
                setPage(newPage);
                setPageSize(newPageSize);
              },
            }}
          />
        </Modal>
      )}
      {showCreatePopup && (
        <CreateCertPopup initialDnsNames={form.getFieldValue("serverNames") || []} onCancel={() => setShowCreatePopup(false)} onOk={handleCreateOk} />
      )}
    </div>
  );
};
