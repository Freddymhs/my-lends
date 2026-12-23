import React, { useRef, useState } from "react";
import { Modal, Form, Input, InputNumber, Select } from "antd";
import dayjs from "../../utils/dayjs";
import { auth } from "../../firebase-config";
import { isMobile } from "react-device-detect";
import { PlusOutlined } from "@ant-design/icons";
import { Button } from "antd";

const { Option } = Select;

const AddLoanModal = ({
  open,
  onCreate,
  setOpen,
  users,
  actualCompanyIs,
  company,
}) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  // El botón se bloquea un render después del toque: sin este candado, un doble
  // toque en un teléfono lento crea el préstamo dos veces.
  const isSubmitting = useRef(false);

  const initialValues = {
    from: auth.currentUser?.uid,
    fromCompany: actualCompanyIs,
    name: "",
    quantity: 1,
    to: "",
    toCompany: "",
  };

  const filteredUsers = users.filter(
    ({ uid }) => uid !== auth?.currentUser?.uid
  );
  const filteredUsersByCompany = filteredUsers.filter(
    ({ company }) => company !== actualCompanyIs
  );

  const handleOk = async () => {
    if (isSubmitting.current) return;
    isSubmitting.current = true;
    setSaving(true);
    try {
      const values = await form.validateFields();
      await onCreate({ ...values, date: dayjs() });
      setOpen(false);
      form.resetFields();
    } catch {
      // Validación: antd ya muestra el error en el campo. Escritura: helpers.js
      // ya avisó. En ambos casos el formulario queda abierto para reintentar.
    } finally {
      isSubmitting.current = false;
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setOpen(false);
    form.resetFields();
  };

  return (
    <>
      <div
        className={
          isMobile
            ? "floating-button-container-mobile"
            : "floating-button-container"
        }
      >
        <Button
          disabled={company === "null"}
          className={isMobile ? "floating-button-mobile" : "floating-button"}
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setOpen(!open)}
        />
      </div>
      <Modal
        open={open}
        title="Crear Préstamo"
        okText="Agregar"
        cancelText="Cancelar"
        onCancel={handleCancel}
        onOk={handleOk}
        confirmLoading={saving}
        cancelButtonProps={{ disabled: saving }}
        closable={!saving}
        maskClosable={!saving}
        keyboard={!saving}
      >
        <Form form={form} layout="vertical" initialValues={initialValues}>
          <Form.Item name="fromCompany" label="FROM COMPANY" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="toCompany" label="TO COMPANY" hidden>
            <Input />
          </Form.Item>
          <Form.Item
            name="from"
            label="From (tu ID)"
            hidden
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="name"
            label="Nombre del artículo"
            rules={[
              {
                required: true,
                message: "Por favor ingresa el nombre del artículo",
              },
            ]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="quantity"
            label="Cantidad"
            rules={[
              { required: true, message: "Por favor ingresa la cantidad" },
              {
                type: "number",
                min: 1,
                message: "La cantidad debe ser al menos 1",
              },
            ]}
          >
            <InputNumber style={{ width: "100%" }} type="number" />
          </Form.Item>

          <Form.Item
            name="to"
            label="Para (Usuario que recibirá el préstamo)"
            rules={[
              {
                required: true,
                message: "Por favor selecciona el destinatario",
              },
            ]}
          >
            <Select
              placeholder="Selecciona el destinatario"
              onChange={(_, args) => {
                form.setFieldsValue({ toCompany: args?.toCompany });
              }}
            >
              {filteredUsersByCompany.map(({ uid, displayName, company }) => (
                <Option
                  key={uid}
                  value={uid}
                  toCompany={company}
                  disabled={company === "null"}
                >
                  {displayName} - {company}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default AddLoanModal;
