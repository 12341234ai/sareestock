
import { useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import SareeImage from "./SareeImage";
import { formatDate, formatINR } from "@/lib/sareeUtils";
import {
  downloadShareImage,
  shareSaree,
} from "@/lib/sareeSharing";

export default function SareeCard({ saree, onOpen }) {
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  async function handleShare(event) {
    event.stopPropagation();
    if (sharing) return;

    setSharing(true);

    try {
      const result = await shareSaree(saree);

      if (result === "downloaded-and-copied") {
        window.alert(
          "Share image downloaded. Item ID and caption copied."
        );
      } else if (result === "downloaded") {
        window.alert("Share image downloaded.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        window.alert(error.message || "Could not share this saree.");
      }
    } finally {
      setSharing(false);
    }
  }

  async function handleDownload(event) {
    event.stopPropagation();
    if (downloading) return;

    setDownloading(true);

    try {
      await downloadShareImage(saree);
    } catch (error) {
      window.alert(error.message || "Could not download the share image.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="surface group overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(59,27,41,0.10)]">
      <button
        type="button"
        onClick={() => onOpen(saree)}
        className="block w-full text-left"
      >
        <div className="relative">
          <SareeImage
            fileUri={saree.photo_uri}
            alt={`Saree ${saree.item_id}`}
            className="aspect-[3/4] w-full"
            imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </div>

        <div className="space-y-1.5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium tracking-wide text-[hsl(var(--plum))]">
              {saree.item_id}
            </span>

            <span className="shrink-0 text-[13px] font-semibold text-[hsl(var(--plum))]">
              {formatINR(saree.selling_price)}
            </span>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Bought at {formatINR(saree.purchase_price)}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="truncate text-[11px] text-foreground/60">
              {saree.group_name || "Unassigned"}
            </span>

            <span className="shrink-0 text-[11px] text-muted-foreground">
              {formatDate(saree.upload_date)}
            </span>
          </div>
        </div>
      </button>

      <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-full text-xs"
          onClick={handleShare}
          disabled={sharing}
        >
          <Share2 className="mr-1.5 h-3.5 w-3.5" />
          {sharing ? "Preparing..." : "Share"}
        </Button>

        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-full text-xs"
          onClick={handleDownload}
          disabled={downloading}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          {downloading ? "Saving..." : "Download"}
        </Button>
      </div>
    </div>
  );
}
