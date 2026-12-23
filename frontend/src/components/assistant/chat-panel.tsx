import { Recommendations } from "./recommendations";
import { NotePreview } from "./note-preview";
import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { askQuestion, useChatStream } from "@/hooks/use-chat-stream";
import { useWorkspace } from "@/store/workspace-store";
import { stopChat, useAssistant } from "@/store/assistant-store";
import { listTurns, getAISettings } from "@/lib/api/methods/assistant";
import type { Settings } from "@/lib/api/assistant-types";
export function ChatPanel() {
  const { activeId: id, selection, draftRevision } = useWorkspace();
  const { turns, busy, error, answer, question, retryable } = useChatStream();
  const [settings, setSettings] = useState<Settings>(),
    [input, setInput] = useState(""),
    [notice, setNotice] = useState(""),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0);
  const generation = useRef(0);
  async function load(index: number) {
    const n = ++generation.current;
    setNotice("");
    try {
      const [s, p] = await Promise.all([getAISettings().send(), listTurns(id, index).send()]);
      if (generation.current !== n) return;
      setSettings(s);
      setPage(index);
      setTotal(p.total);
      useAssistant.setState({ turns: [...p.items].reverse() });
    } catch {
      if (generation.current === n) setNotice("读取失败，请重试");
    }
  }
  useEffect(() => {
    const refresh = () => void load(1);
    refresh();
    window.addEventListener("synapse:settings", refresh);
    return () => {
      generation.current++;
      window.removeEventListener("synapse:settings", refresh);
    };
  }, [id]);
  const invalid = selection === "invalid" || (!!selection && selection.revision !== draftRevision);
  const enabled = settings?.hasApiKey && settings.encryptionReady && !invalid && !busy;
  async function send(q: string) {
    if (!enabled || !q.trim()) return;
    const n = generation.current;
    if ((await askQuestion(q)) && n === generation.current) {
      setInput("");
      await load(1);
      if (generation.current === n + 1) useAssistant.setState({ question: "", answer: "" });
    }
  }
  return (
    <div className="grid min-w-0 gap-4 text-sm [overflow-wrap:anywhere]">
      {notice && (
        <Button variant="outline" onClick={() => void load(page)}>
          {notice}
        </Button>
      )}
      <div className="max-h-[40dvh] space-y-4 overflow-auto" role="log">
        {turns.length === 0 && <p className="text-muted-foreground">暂无完整对话</p>}
        {turns.map((turn) => (
          <div key={turn.turnId}>
            <strong>{turn.question.content}</strong>
            <p className="mt-2 whitespace-pre-wrap">{turn.answer.content}</p>
            <NotePreview
              turnId={turn.turnId}
              disabled={busy || !settings?.hasApiKey || !settings.encryptionReady}
            />
          </div>
        ))}
      </div>
      {total > 20 && (
        <div>
          <Button disabled={busy || page * 20 >= total} onClick={() => void load(page + 1)}>
            更早
          </Button>
          <Button disabled={busy || page === 1} onClick={() => void load(page - 1)}>
            更新
          </Button>
        </div>
      )}
      {question && (
        <div>
          <strong>{question}</strong>
          <p className="max-h-60 overflow-auto whitespace-pre-wrap">{answer}</p>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {error && retryable && (
        <Button disabled={!enabled} onClick={() => void send(question)}>
          重试提问
        </Button>
      )}
      {invalid && <p role="alert">请在源码中重新选择</p>}
      {selection && (
        <Button variant="outline" onClick={() => useWorkspace.setState({ selection: null })}>
          清除选区
        </Button>
      )}
      <p className="text-muted-foreground">
        {settings?.hasApiKey && settings.encryptionReady
          ? "点击发送即同意将问题和" +
            (selection ? "所选片段" : "本文全文及近期对话") +
            "发送至 " +
            new URL(settings.baseUrl).host +
            " · " +
            settings.modelName
          : "请先打开顶部 AI 设置，配置模型及密钥"}
      </p>
      <Textarea
        aria-label="学习问题"
        maxLength={2000}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="想深入了解什么？"
      />
      {busy ? (
        <Button onClick={() => stopChat()}>停止回答</Button>
      ) : (
        <Button disabled={!enabled || !input.trim()} onClick={() => void send(input)}>
          发送
        </Button>
      )}
      <Recommendations disabled={busy || !settings?.hasApiKey || !settings.encryptionReady} />
    </div>
  );
}
