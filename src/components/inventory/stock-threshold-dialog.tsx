"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Form } from "@/components/shared/form";
import { Input } from "@/components/shared/input";
import { useToast } from "@/components/shared/toast";
import { saveStockThreshold } from "@/lib/inventory/actions";
import styles from "./stock-threshold-dialog.module.css";

export function StockThresholdDialog({
  productId,
  branch,
  unit,
}: {
  productId: string;
  branch: { code: string; name: string; threshold: string | null };
  unit: string;
}) {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const [pending, setPending] = useState(false);
  const id = useId();
  const toast = useToast();
  const router = useRouter();

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-haspopup="dialog"
        aria-label={`Edit low-stock threshold for ${branch.name}`}
        onClick={(event) => setTrigger(event.currentTarget)}
      >
        {branch.threshold === null ? "Set threshold" : "Edit threshold"}
      </Button>
      {trigger && (
        <Dialog
          title={`Low-stock threshold · ${branch.name}`}
          returnFocus={trigger}
          dismissible={!pending}
          onClose={() => setTrigger(null)}
          footer={
            <div className={styles.actions}>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => setTrigger(null)}
              >
                Cancel
              </Button>
              <Button type="submit" form={id} pending={pending}>
                Save threshold
              </Button>
            </div>
          }
        >
          <Form
            id={id}
            onSubmitAction={async (data) => {
              setPending(true);
              try {
                const error = await saveStockThreshold(data);
                if (error) {
                  toast.error(error);
                  return;
                }
                toast.success("Low-stock threshold saved.");
                setTrigger(null);
                router.refresh();
              } catch {
                toast.warning(
                  "We couldn’t confirm the threshold. Check the branch balance before retrying.",
                );
              } finally {
                setPending(false);
              }
            }}
          >
            <input type="hidden" name="productId" value={productId} />
            <input type="hidden" name="branch" value={branch.code} />
            <Input
              id={`${id}-threshold`}
              name="threshold"
              label={`Threshold (${unit})`}
              hint="An alert appears when usable stock is at or below this amount. Leave blank to turn it off."
              defaultValue={branch.threshold ?? ""}
              placeholder="e.g. 10.000"
              inputMode="decimal"
              maxLength={19}
              disabled={pending}
            />
          </Form>
        </Dialog>
      )}
    </>
  );
}
