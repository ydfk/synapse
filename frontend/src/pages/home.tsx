import { GlassSurface } from "@/components/layout/glass-surface";
import { ArrowUpRight, History, CalendarDays } from "lucide-react";
import { DueList } from "@/components/review/due-list";
import { DocumentDialog } from "@/components/library/document-dialog";
import { Results } from "./search";
import { Link } from "react-router-dom";
import { useSession } from "@/store/session-store";
export default function Home() {
  const profile = useSession((s) => s.profile);
  const date = new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date());
  return (
    <section className="workspace-body home-space">
      <header className="home-intro">
        <p>
          <CalendarDays size={16} />
          {date}
        </p>
        <h1>你好，{profile?.username}</h1>
        <DocumentDialog />
      </header>
      <div className="study-grid">
        <DueList />
        <section className="recent-panel">
          <GlassSurface variant="collection" />
          <header>
            <h2>
              <History />
              最近更新
            </h2>
            <Link to="/search">
              全部文档
              <ArrowUpRight size={15} />
            </Link>
          </header>
          <Results recent />
        </section>
      </div>
    </section>
  );
}
