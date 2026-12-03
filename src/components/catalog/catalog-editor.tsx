"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { Select } from "@/components/shared/select";
import { useToast } from "@/components/shared/toast";
import { saveCatalogItem } from "@/lib/catalog/actions";
import type { CatalogItem } from "@/lib/catalog/contracts";
import styles from "./catalog-editor.module.css";

type EditorProps =
  | { action: "create"; item?: never }
  | { action: "edit" | "archive"; item: CatalogItem };

const kinds = [
  { value: "product", label: "Product" },
  { value: "service", label: "Service" },
];

export function CatalogEditor({ action, item }: EditorProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const archive = action === "archive";

  return (
    <>
      <Button
        ref={trigger}
        size="sm"
        variant={action === "create" ? "primary" : "ghost"}
        icon={
          <Icon
            name={action === "create" ? "add" : archive ? "inventory" : "edit"}
          />
        }
        aria-haspopup="dialog"
        aria-label={
          item ? `${archive ? "Archive" : "Edit"} ${item.name}` : undefined
        }
        onClick={() => setOpen(true)}
      >
        {action === "create" ? "Add item" : archive ? "Archive" : "Edit"}
      </Button>
      {open && (
        <Dialog
          title={
            action === "create"
              ? "Add catalog item"
              : archive
                ? "Archive catalog item"
                : "Edit catalog item"
          }
          returnFocus={trigger.current}
          dismissible={!pending}
          onClose={() => setOpen(false)}
          footer={
            <div className={styles.actions}>
              <Button
                variant="secondary"
                icon={<Icon name="close" />}
                disabled={pending}
                onClick={() => setOpen(false)}
                data-autofocus={archive || undefined}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form={id}
                variant={archive ? "danger" : "primary"}
                pending={pending}
                icon={<Icon name="check" />}
              >
                {archive ? "Archive item" : "Save item"}
              </Button>
            </div>
          }
        >
          <Form
            id={id}
            className={styles.form}
            onSubmitAction={async (form) => {
              setPending(true);
              try {
                const result = await saveCatalogItem(form);
                if (result.kind === "error") toast.error(result.message);
                else {
                  if (result.kind === "success") toast.success(result.message);
                  else toast.warning(result.message);
                  setOpen(false);
                  router.refresh();
                }
              } catch {
                toast.warning(
                  "We couldn’t confirm the change. Review the catalog before trying again.",
                );
                setOpen(false);
                router.refresh();
              } finally {
                setPending(false);
              }
            }}
          >
            <input type="hidden" name="action" value={action} />
            {item && (
              <>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="version" value={item.version} />
              </>
            )}
            {archive ? (
              <p>
                Archive <strong>{item?.name}</strong>? Its details and audit
                history will remain available.
              </p>
            ) : (
              <>
                <Input
                  id={`${id}-name`}
                  name="name"
                  label="Item name"
                  placeholder="e.g. Installation service"
                  maxLength={160}
                  defaultValue={item?.name}
                  required
                  disabled={pending}
                  data-autofocus
                />
                <div className={styles.fields}>
                  <Select
                    id={`${id}-kind`}
                    name="kind"
                    label="Type"
                    options={kinds}
                    defaultValue={item?.kind ?? "product"}
                    required
                    disabled={pending}
                  />
                  <Input
                    id={`${id}-unit`}
                    name="unit"
                    label="Unit of measure"
                    placeholder="e.g. each or hour"
                    maxLength={32}
                    defaultValue={item?.unit}
                    required
                    disabled={pending}
                  />
                  <Input
                    id={`${id}-sku`}
                    name="sku"
                    label="SKU (optional)"
                    placeholder="e.g. INSTALL-01"
                    maxLength={48}
                    defaultValue={item?.sku ?? ""}
                    disabled={pending}
                  />
                  <Input
                    id={`${id}-price`}
                    name="price"
                    label="Selling price"
                    inputMode="decimal"
                    placeholder="0.00"
                    maxLength={16}
                    defaultValue={item?.price}
                    required
                    disabled={pending}
                  />
                  <Input
                    id={`${id}-currency`}
                    name="currency"
                    label="Currency"
                    placeholder="e.g. RWF"
                    maxLength={3}
                    defaultValue={item?.currency}
                    required
                    disabled={pending}
                  />
                </div>
              </>
            )}
          </Form>
        </Dialog>
      )}
    </>
  );
}
