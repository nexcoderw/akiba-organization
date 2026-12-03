"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { Select } from "@/components/shared/select";
import { useToast } from "@/components/shared/toast";
import { postStock } from "@/lib/inventory/actions";
import {
  isStockKind,
  stockKinds,
  type StockKind,
} from "@/lib/inventory/contracts";
import styles from "./stock-movement-dialog.module.css";

const options = Object.entries(stockKinds).map(([value, label]) => ({
  value,
  label,
}));

export function StockMovementDialog({
  productId,
  unit,
  branches,
}: {
  productId: string;
  unit: string;
  branches: readonly { code: string; name: string }[];
}) {
  const [dialog, setDialog] = useState<{
    trigger: HTMLButtonElement;
    key: string;
  } | null>(null);
  const [kind, setKind] = useState<StockKind>("receipt");
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<FormData | null>(null);
  const id = useId();
  const router = useRouter();
  const toast = useToast();

  return (
    <>
      <Button
        aria-haspopup="dialog"
        icon={<Icon name="add" />}
        onClick={(event) =>
          setDialog({ trigger: event.currentTarget, key: crypto.randomUUID() })
        }
      >
        {retry ? "Confirm pending movement" : "Record movement"}
      </Button>
      {dialog && (
        <Dialog
          title="Record stock movement"
          returnFocus={dialog.trigger}
          onClose={() => setDialog(null)}
          dismissible={!pending}
          footer={
            <div className={styles.actions}>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => setDialog(null)}
              >
                Close
              </Button>
              <Button
                type="submit"
                form={id}
                pending={pending}
                icon={<Icon name="check" />}
              >
                {retry ? "Retry same movement" : "Post movement"}
              </Button>
            </div>
          }
        >
          <Form
            id={id}
            className={styles.form}
            onSubmitAction={async (data) => {
              const attempted = retry ?? data;
              setPending(true);
              try {
                const result = await postStock(attempted);
                if (result.kind === "success") {
                  setRetry(null);
                  setDialog(null);
                  setKind("receipt");
                  toast.success(result.message);
                  router.refresh();
                } else if (result.kind === "retry") {
                  setRetry(attempted);
                  toast.warning(result.message);
                } else {
                  toast.error(result.message);
                }
              } catch {
                setRetry(attempted);
                toast.warning(
                  "We couldn’t confirm the result. Retry this same movement.",
                );
              } finally {
                setPending(false);
              }
            }}
          >
            <input type="hidden" name="operationId" value={dialog.key} />
            <input type="hidden" name="productId" value={productId} />
            {retry ? (
              <p role="status">
                Retry the same movement to confirm whether it was recorded. If
                you leave this page, check movement history before submitting it
                again.
              </p>
            ) : (
              <>
                <Select
                  id={`${id}-kind`}
                  label="Movement"
                  name="kind"
                  options={options}
                  value={kind}
                  disabled={pending}
                  onValueChange={(value) => {
                    if (isStockKind(value)) setKind(value);
                  }}
                />
                <datalist id={`${id}-branches`}>
                  {branches.map(({ code, name }) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </datalist>
                {kind !== "receipt" && (
                  <Input
                    id={`${id}-source`}
                    name="source"
                    label="Source branch code"
                    list={`${id}-branches`}
                    placeholder="e.g. kimihurura"
                    maxLength={48}
                    required
                    disabled={pending}
                  />
                )}
                {(kind === "receipt" || kind === "transfer") && (
                  <Input
                    id={`${id}-destination`}
                    name="destination"
                    label="Destination branch code"
                    list={`${id}-branches`}
                    placeholder="e.g. remera"
                    maxLength={48}
                    required
                    disabled={pending}
                  />
                )}
                {(kind === "receipt" || kind === "waste") && (
                  <Input
                    key={kind}
                    id={`${id}-expiry`}
                    name="expiresOn"
                    type="date"
                    label="Expiry date"
                    hint={
                      kind === "waste"
                        ? "Enter the date shown under Expiry lots, or leave blank to remove undated stock."
                        : "Leave blank when the stock has no expiry date."
                    }
                    disabled={pending}
                  />
                )}
                <Input
                  id={`${id}-quantity`}
                  name="quantity"
                  label={`Quantity (${unit})`}
                  hint="Use up to three decimal places."
                  placeholder="0.000"
                  maxLength={19}
                  inputMode="decimal"
                  required
                  disabled={pending}
                />
                <Input
                  id={`${id}-reason`}
                  name="reason"
                  label="Reason"
                  placeholder={
                    kind === "waste"
                      ? "e.g. Damaged during handling"
                      : "e.g. Supplier delivery"
                  }
                  maxLength={160}
                  required
                  disabled={pending}
                />
              </>
            )}
          </Form>
        </Dialog>
      )}
    </>
  );
}
