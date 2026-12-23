import { GlassSurface } from "@/components/layout/glass-surface";
import { BookOpenCheck } from "lucide-react";
import { ReviewCard } from "./review-card";
import { Button } from "@/components/ui/button";
import { useDue, loadDue } from "@/store/review-store";
export function DueList() {
  const { items, total, overdueCount, loading, error, page, pageSize, today, timezone } = useDue();
  return (
    <section className="today-list" aria-busy={loading}>
      <header title={today + " · " + timezone}>
        <GlassSurface variant="summary" />
        <h2>
          <BookOpenCheck />
          今日待复习知识点 <span>{total}</span>
        </h2>
        {overdueCount > 0 && <span className="overdue">已逾期 {overdueCount} 篇</span>}
      </header>
      {error ? (
        <Button variant="outline" onClick={() => void loadDue()}>
          {error}，重试
        </Button>
      ) : loading ? (
        <p role="status">正在更新复习队列…</p>
      ) : (
        !total && <p>今天没有待复习的文档。</p>
      )}
      <div className="grid gap-2.5">
        {items.map((item, index) => (
          <ReviewCard key={item.id} item={item} index={index} />
        ))}
      </div>
      {total > pageSize && (
        <div className="flex items-center gap-3">
          <Button disabled={loading || page === 1} onClick={() => void loadDue(page - 1)}>
            上一页
          </Button>
          {page} / {Math.ceil(total / pageSize)}
          <Button
            disabled={loading || page * pageSize >= total}
            onClick={() => void loadDue(page + 1)}
          >
            下一页
          </Button>
        </div>
      )}
    </section>
  );
}
