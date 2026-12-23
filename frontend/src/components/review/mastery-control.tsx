import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { day, masteryLabels, type Mastery, type Summary } from "@/lib/api/study-types";
import { useDue, updateReview } from "@/store/review-store";
export function MasteryControl({ doc }: { doc: Summary }) {
  const { pendingIds, timezone, today, error } = useDue();
  const busy = pendingIds.includes(doc.id);
  async function save(mastery: Mastery, complete: boolean) {
    try {
      const result = await updateReview(
        doc.id,
        { mastery, reviewVersion: doc.reviewVersion },
        complete
      );
      if (complete && result) toast.success("下次复习 " + day(result.nextReviewAt, timezone));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "保存失败");
    }
  }
  return (
    <div className="mastery flex flex-wrap items-center gap-2">
      <select
        className="rounded-md border bg-background px-2 py-2 text-sm"
        aria-label="掌握度"
        disabled={busy}
        value={doc.mastery}
        onChange={(e) => void save(e.target.value as Mastery, false)}
      >
        {Object.entries(masteryLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <Button
        variant="secondary"
        disabled={busy || !!error || !today || day(doc.nextReviewAt, timezone) > today}
        onClick={() => void save(doc.mastery, true)}
      >
        <CircleCheck />
        完成复习
      </Button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
