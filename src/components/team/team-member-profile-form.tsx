import Image from "next/image";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/shared/button";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { useToast } from "@/components/shared/toast";
import { updateTeamMemberProfile } from "@/lib/team/actions";
import type { TeamMember } from "@/lib/team/contracts";
import styles from "./team-member-profile-form.module.css";

async function squarePhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 6 * 1024 * 1024
  )
    throw new Error("Unsupported photo");

  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 20_000_000)
      throw new Error("Photo dimensions exceed the limit");
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 384;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo cropping unavailable");

    const side = Math.min(image.width, image.height);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      384,
      384,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob || blob.size > 256 * 1024) throw new Error("Photo is too large");
    return { blob, preview: canvas.toDataURL("image/jpeg", 0.85) };
  } finally {
    image.close();
  }
}

export function TeamMemberProfileForm({
  member,
  formId,
  version,
  pending,
  onPendingChange,
  onDirtyChange,
  onPhotoSaved,
  onSaved,
  onStale,
}: {
  member: TeamMember;
  formId: string;
  version: number;
  pending: boolean;
  onPendingChange: (pending: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
  onPhotoSaved: () => void;
  onSaved: () => void;
  onStale: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);
  const [preview, setPreview] = useState(
    member.hasPhoto ? `/api/organization/team-photo/${member.id}` : null,
  );
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const phoneNumber = member.phoneNumber ?? "";

  function updateDirty(form: HTMLFormElement | null) {
    if (!form) return;
    const data = new FormData(form);
    onDirtyChange(
      data.get("displayName") !== member.displayName ||
        data.get("phoneNumber") !== phoneNumber,
    );
  }

  async function persist(data: FormData) {
    data.set("id", member.id);
    data.set("version", String(version));
    try {
      const result = await updateTeamMemberProfile(data);
      if (result.kind === "success") return true;
      if (result.kind === "stale") {
        toast.warning(result.message);
        onStale();
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.warning(
        "We couldn’t confirm the update. Check the current profile.",
      );
      onStale();
    }
    return false;
  }

  async function changePhoto(file?: File) {
    if (pending || locked.current) return;
    locked.current = true;
    onPendingChange(true);
    setUpdatingPhoto(true);
    try {
      const data = new FormData();
      data.set("displayName", member.displayName);
      data.set("phoneNumber", phoneNumber);
      let nextPreview: string | null = null;
      if (file) {
        try {
          const cropped = await squarePhoto(file);
          data.set("photo", cropped.blob, "photo.jpg");
          nextPreview = cropped.preview;
        } catch {
          toast.error(
            "Choose a JPEG, PNG, or WebP photo under 6 MB and 20 megapixels.",
          );
          return;
        }
      } else {
        data.set("removePhoto", "true");
      }
      if (await persist(data)) {
        setPreview(nextPreview);
        setPreviewUnavailable(false);
        onPhotoSaved();
        toast.success(
          file ? "Profile photo updated." : "Profile photo removed.",
        );
      }
    } finally {
      locked.current = false;
      setUpdatingPhoto(false);
      onPendingChange(false);
    }
  }

  return (
    <Form
      id={formId}
      className={styles.form}
      onSubmitAction={async (data) => {
        if (
          pending ||
          locked.current ||
          (data.get("displayName") === member.displayName &&
            data.get("phoneNumber") === phoneNumber)
        )
          return;
        locked.current = true;
        onPendingChange(true);
        try {
          if (await persist(data)) {
            toast.success("Team profile updated.");
            onSaved();
          }
        } finally {
          locked.current = false;
          onPendingChange(false);
        }
      }}
    >
      <Input
        id={`${id}-name`}
        label="Full name"
        name="displayName"
        maxLength={160}
        defaultValue={member.displayName}
        onChange={(event) => updateDirty(event.currentTarget.form)}
        disabled={pending}
        required
        data-autofocus
      />
      <Input
        id={`${id}-email`}
        label="Email address"
        type="email"
        value={member.email}
        readOnly
      />
      <Input
        id={`${id}-phone`}
        label="Phone number"
        type="tel"
        name="phoneNumber"
        autoComplete="off"
        maxLength={16}
        pattern="[+][1-9][0-9]{6,14}"
        placeholder="+250788123456"
        hint="Use international format, starting with +."
        defaultValue={phoneNumber}
        onChange={(event) => updateDirty(event.currentTarget.form)}
        disabled={pending}
      />
      <div className={styles.photo}>
        <div className={styles.photoHeader}>
          <span className={styles.photoLabel}>Profile photo</span>
          {preview && (
            <Button
              variant="ghost"
              size="sm"
              icon={<Icon name="delete" />}
              disabled={pending}
              onClick={() => changePhoto()}
            >
              Remove photo
            </Button>
          )}
        </div>
        <input
          ref={picker}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose a profile photo"
          hidden
          disabled={pending}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void changePhoto(file);
          }}
        />
        <button
          type="button"
          className={styles.dropzone}
          aria-label={
            preview
              ? "Browse to replace profile photo"
              : "Browse for a profile photo"
          }
          aria-describedby={`${id}-photo-hint`}
          aria-disabled={pending}
          aria-busy={updatingPhoto}
          data-dragging={dragging || undefined}
          onClick={() => {
            if (!pending && !locked.current) picker.current?.click();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            const acceptsFile =
              !pending && event.dataTransfer.types.includes("Files");
            event.dataTransfer.dropEffect = acceptsFile ? "copy" : "none";
            setDragging(acceptsFile);
          }}
          onDragLeave={(event) => {
            if (
              !(event.relatedTarget instanceof Node) ||
              !event.currentTarget.contains(event.relatedTarget)
            )
              setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (pending || locked.current) return;
            const { files } = event.dataTransfer;
            const file = files.item(0);
            if (files.length === 1 && file) void changePhoto(file);
            else if (files.length > 1) toast.error("Drop one photo at a time.");
          }}
        >
          <span className={styles.photoTile} aria-hidden="true">
            {preview && !previewUnavailable ? (
              <Image
                src={preview}
                alt=""
                width={64}
                height={64}
                unoptimized
                className={styles.preview}
                onError={() => setPreviewUnavailable(true)}
              />
            ) : (
              <Icon name="user" />
            )}
          </span>
          <span className={styles.dropCopy}>
            <strong>
              {updatingPhoto
                ? "Updating photo…"
                : dragging
                  ? "Release to upload"
                  : preview
                    ? "Drop a replacement photo"
                    : "Drop a profile photo"}
            </strong>
            <span id={`${id}-photo-hint`}>
              Or browse files. JPEG, PNG or WebP up to 6 MB. Photos save
              automatically as a square.
            </span>
          </span>
          <span className={styles.browse} aria-hidden="true">
            <Icon name="add" />
            Browse
          </span>
        </button>
      </div>
    </Form>
  );
}
