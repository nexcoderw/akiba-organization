import Image from "next/image";
import { useId, useState } from "react";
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
  pending,
  onPendingChange,
  onSaved,
  onStale,
}: {
  member: TeamMember;
  pending: boolean;
  onPendingChange: (pending: boolean) => void;
  onSaved: () => void;
  onStale: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const [photo, setPhoto] = useState<Awaited<ReturnType<typeof squarePhoto>>>();
  const [removePhoto, setRemovePhoto] = useState(false);
  const [cropping, setCropping] = useState(false);

  return (
    <Form
      className={styles.form}
      onSubmitAction={async (data) => {
        if (cropping) return;
        onPendingChange(true);
        try {
          data.set("id", member.id);
          data.set("version", String(member.version));
          if (removePhoto) data.set("removePhoto", "true");
          if (photo) data.set("photo", photo.blob, "photo.jpg");
          const result = await updateTeamMemberProfile(data);
          if (result.kind === "success") {
            toast.success(result.message);
            onSaved();
          } else if (result.kind === "stale") {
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
        } finally {
          onPendingChange(false);
        }
      }}
    >
      <h3>Edit profile</h3>
      <Input
        id={`${id}-name`}
        label="Full name"
        name="displayName"
        maxLength={160}
        defaultValue={member.displayName}
        disabled={pending}
        required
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
        placeholder="+2507XXXXXXXX"
        hint="Use international format, starting with +."
        defaultValue={member.phoneNumber ?? ""}
        disabled={pending}
      />
      <div className={styles.photo}>
        {photo && (
          <Image
            src={photo.preview}
            alt="Square photo preview"
            width={64}
            height={64}
            unoptimized
            className={styles.preview}
          />
        )}
        <div className={styles.file}>
          <label htmlFor={`${id}-photo`}>Profile photo (optional)</label>
          <input
            id={`${id}-photo`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-describedby={`${id}-hint`}
            disabled={pending || cropping}
            onChange={async (event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              setCropping(true);
              try {
                setPhoto(await squarePhoto(file));
                setRemovePhoto(false);
              } catch {
                toast.error(
                  "Choose a JPEG, PNG, or WebP photo under 6 MB and 20 megapixels.",
                );
              } finally {
                setCropping(false);
              }
            }}
          />
          <p id={`${id}-hint`} className={styles.hint}>
            Photos are cropped to a square from the center.
          </p>
        </div>
      </div>
      {(photo || member.hasPhoto) && (
        <div className={styles.actions}>
          {photo && (
            <Button
              variant="ghost"
              size="sm"
              disabled={pending || cropping}
              onClick={() => setPhoto(undefined)}
            >
              Clear selection
            </Button>
          )}
          {member.hasPhoto && !photo && (
            <Button
              variant="secondary"
              size="sm"
              disabled={pending || cropping}
              onClick={() => setRemovePhoto((current) => !current)}
            >
              {removePhoto ? "Keep current photo" : "Remove current photo"}
            </Button>
          )}
        </div>
      )}
      {removePhoto && (
        <p className={styles.hint}>
          The current photo will be removed when you save.
        </p>
      )}
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        icon={<Icon name="check" />}
        className={styles.save}
        disabled={pending || cropping}
        loadingLabel="Saving profile"
      >
        Save profile
      </Button>
    </Form>
  );
}
