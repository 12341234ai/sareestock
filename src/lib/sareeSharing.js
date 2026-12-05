
function safeFileName(itemId) {
  return String(itemId || "saree").replace(/[^a-z0-9-_]/gi, "_");
}

function loadPhoto(photoUri) {
  return new Promise((resolve, reject) => {
    if (!photoUri) {
      reject(new Error("This saree has no saved photo."));
      return;
    }

    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the original saree photo."));

    image.src = photoUri;
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function getExtension(blob) {
  const type = String(blob.type || "").toLowerCase();

  if (type.includes("png")) return "png";
  if (type.includes("webp")) return "webp";
  if (type.includes("heic")) return "heic";
  if (type.includes("jpeg") || type.includes("jpg")) return "jpg";

  return "jpg";
}

/**
 * Creates a share image:
 * - Keeps the original photo dimensions and composition.
 * - Adds only a subtle Item ID watermark.
 * - Does not print the caption on the image.
 */
export async function createShareImageBlob(saree) {
  const image = await loadPhoto(saree.photo_uri);

  const width = image.naturalWidth;
  const height = image.naturalHeight;

  if (!width || !height) {
    throw new Error("The original photo has invalid dimensions.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not create the share image.");
  }

  // Preserve the original photo without cropping or resizing.
  context.drawImage(image, 0, 0, width, height);

  const itemId = String(saree.item_id || "").trim();

  if (itemId) {
    const fontSize = Math.max(26, Math.min(54, width * 0.045));
    const margin = Math.max(24, width * 0.035);

    context.save();
    context.font = `600 ${fontSize}px Arial, sans-serif`;
    context.textAlign = "right";
    context.textBaseline = "bottom";

    // Subtle transparent text watermark.
    context.globalAlpha = 0.82;
    context.fillStyle = "#ffffff";
    context.shadowColor = "rgba(0, 0, 0, 0.65)";
    context.shadowBlur = Math.max(3, fontSize * 0.12);
    context.shadowOffsetX = 1;
    context.shadowOffsetY = 2;

    context.fillText(itemId, width - margin, height - margin);

    context.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Could not generate the share image."));
      }
    }, "image/png");
  });
}

/**
 * Downloads the watermarked share image.
 * The caption is never printed on the image.
 */
export async function downloadShareImage(saree) {
  const blob = await createShareImageBlob(saree);
  const filename = `${safeFileName(saree.item_id)}-share.png`;

  downloadBlob(blob, filename);
}

/**
 * Downloads the exact original uploaded photo.
 * No Item ID or caption is added.
 */
export async function downloadOriginalPhoto(saree) {
  if (!saree.photo_uri) {
    throw new Error("This saree has no saved original photo.");
  }

  const response = await fetch(saree.photo_uri);

  if (!response.ok) {
    throw new Error("Could not download the original photo.");
  }

  const blob = await response.blob();
  const extension = getExtension(blob);
  const filename = `${safeFileName(saree.item_id)}-original.${extension}`;

  downloadBlob(blob, filename);
}

/**
 * Shares the watermarked image and caption as separate text.
 * If file sharing is unavailable, downloads the image and
 * copies only the caption.
 */
export async function shareSaree(saree) {
  const blob = await createShareImageBlob(saree);
  const filename = `${safeFileName(saree.item_id)}-share.png`;
  const caption = String(saree.caption || "").trim();

  if (typeof File !== "undefined" && navigator.share) {
    try {
      const file = new File([blob], filename, {
        type: "image/png",
      });

      const canShareFiles =
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        await navigator.share({
          title: String(saree.item_id || "Saree"),
          text: caption,
          files: [file],
        });

        return "shared";
      }
    } catch (error) {
      // Do not treat the user's cancellation as a sharing failure.
      if (error?.name === "AbortError") {
        throw error;
      }
    }
  }

  // Browser does not support sharing image files.
  downloadBlob(blob, filename);

  if (caption && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(caption);
      return "downloaded-and-copied";
    } catch {
      return "downloaded";
    }
  }

  return "downloaded";
}
