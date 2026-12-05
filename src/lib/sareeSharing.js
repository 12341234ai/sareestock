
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
    image.onerror = () => reject(new Error("Could not load the saree photo."));
    image.src = photoUri;
  });
}

function wrapText(context, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;

    if (context.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  }

  if (line) lines.push(line);
  return lines;
}

export async function createShareImageBlob(saree) {
  const image = await loadPhoto(saree.photo_uri);

  const width = 1080;
  const photoHeight = 1080;
  const padding = 64;
  const caption = String(saree.caption || "").trim();
  const itemId = String(saree.item_id || "Saree");

  const measuringCanvas = document.createElement("canvas");
  const measuringContext = measuringCanvas.getContext("2d");

  measuringContext.font = "36px Arial";

  const captionLines = caption
    ? wrapText(measuringContext, caption, width - padding * 2)
    : [];

  const lineHeight = 52;
  const footerHeight = Math.max(
    230,
    150 + captionLines.length * lineHeight + 35
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = photoHeight + footerHeight;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not create the share image.");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const scale = Math.max(
    width / image.naturalWidth,
    photoHeight / image.naturalHeight
  );

  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const offsetX = (width - drawWidth) / 2;
  const offsetY = (photoHeight - drawHeight) / 2;

  context.save();
  context.beginPath();
  context.rect(0, 0, width, photoHeight);
  context.clip();
  context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
  context.restore();

  let y = photoHeight + 78;

  context.fillStyle = "#292323";
  context.font = "bold 46px Arial";
  context.textBaseline = "top";
  context.fillText(itemId, padding, y);

  if (captionLines.length) {
    y += 82;
    context.fillStyle = "#555050";
    context.font = "36px Arial";

    for (const line of captionLines) {
      context.fillText(line, padding, y);
      y += lineHeight;
    }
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

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadShareImage(saree) {
  const blob = await createShareImageBlob(saree);

  downloadBlob(
    blob,
    `${safeFileName(saree.item_id)}-share.png`
  );
}

export async function downloadOriginalPhoto(saree) {
  if (!saree.photo_uri) {
    throw new Error("This saree has no saved photo.");
  }

  const response = await fetch(saree.photo_uri);

  if (!response.ok) {
    throw new Error("Could not download the original photo.");
  }

  const blob = await response.blob();
  const extension = blob.type.includes("png") ? "png" : "jpg";

  downloadBlob(
    blob,
    `${safeFileName(saree.item_id)}-original.${extension}`
  );
}

export async function shareSaree(saree) {
  const blob = await createShareImageBlob(saree);
  const filename = `${safeFileName(saree.item_id)}-share.png`;

  const file = new File([blob], filename, {
    type: "image/png",
  });

  if (
    navigator.share &&
    navigator.canShare &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title: String(saree.item_id || "Saree"),
      text: String(saree.caption || "").trim(),
      files: [file],
    });

    return "shared";
  }

  downloadBlob(blob, filename);

  const textToCopy = [
    saree.item_id || "",
    String(saree.caption || "").trim(),
  ]
    .filter(Boolean)
    .join("\n\n");

  if (navigator.clipboard?.writeText && textToCopy) {
    try {
      await navigator.clipboard.writeText(textToCopy);
      return "downloaded-and-copied";
    } catch {
      return "downloaded";
    }
  }

  return "downloaded";
}
