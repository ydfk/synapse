import { Check, BookOpenText } from "lucide-react";
import { GlassSurface } from "@/components/layout/glass-surface";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { day, masteryLabels, type Due } from "@/lib/api/study-types";
import { useReview, updateReview } from "@/store/review-store";
export function ReviewCard({ item, index }: { item: Due["items"][number]; index: number }) {
  const { timezone, pendingIds } = useReview();
  async function complete() {
    try {
      const result = await updateReview(
        item.id,
        { reviewVersion: item.reviewVersion, mastery: item.mastery },
        true
      );
      if (result) toast.success("下次复习 " + day(result.nextReviewAt, timezone));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "复习失败");
    }
  }
  return (
    <article data-index={index} className="review-row">
      <GlassSurface variant="review" active={index < 3} />
      <span className="subject-icon" data-subject={item.tags?.[0]?.name}>
        <BookOpenText size={20} />
      </span>
      <div className="min-w-0">
        <Link to={"/documents/" + item.id} className="review-title">
          {item.title}
        </Link>
        <p className="review-meta">
          <span data-mastery={item.mastery}>{masteryLabels[item.mastery]}</span>
          {item.overdue && <span className="overdue">已逾期</span>}
          {item.lastReviewAt ? "上次复习 " + day(item.lastReviewAt, timezone) : "尚未复习"}
        </p>
      </div>
      <Button
        variant="ghost"
        title="完成复习"
        aria-label="完成复习"
        disabled={pendingIds.includes(item.id)}
        onClick={() => void complete()}
      >
        <Check size={16} />
        <span>完成复习</span>
      </Button>
    </article>
  );
}
