import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useReview } from "@/store/review-store";
import { day, masteryLabels, type LogEntry, type Summary, type Page } from "@/lib/api/study-types";
import { listReviews } from "@/lib/api/methods/study";
export function ReviewHistory({ doc }: { doc: Summary }) {
  const zone = useReview((s) => s.timezone);
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    [result, setResult] = useState<Page<LogEntry>>(),
    [error, setError] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setResult(undefined);
    setError(false);
    listReviews(doc.id, page)
      .send()
      .then((p) => {
        if (active) setResult(p);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [open, page, doc.id, doc.reviewVersion]);
  return (
    <details
      className="mt-3 text-sm text-muted-foreground"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer">复习历史 · 下次 {day(doc.nextReviewAt, zone)}</summary>
      {error ? (
        "加载失败，请收起后重试"
      ) : !result ? (
        "加载中…"
      ) : !result.total ? (
        "尚未复习"
      ) : (
        <>
          {result.items.map((log) => (
            <p key={log.id} className="py-1">
              {log.reviewDay} · {masteryLabels[log.mastery]} · 间隔 {log.intervalDays} 天
            </p>
          ))}
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            上一页
          </Button>
          <Button
            disabled={page * result.pageSize >= result.total}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </Button>
        </>
      )}
    </details>
  );
}
