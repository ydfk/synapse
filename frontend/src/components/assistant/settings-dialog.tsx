import { SlidersHorizontal } from "lucide-react";
import { GlassSurface, motionEnabled, setGlassMotion } from "@/components/layout/glass-surface";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Settings } from "@/lib/api/assistant-types";
import { getAISettings, saveAISettings } from "@/lib/api/methods/assistant";
export function SettingsDialog() {
  const [params, setParams] = useSearchParams();
  const open = params.get("panel") === "settings";
  function change(value: boolean) {
    const next = new URLSearchParams(params);
    if (value) next.set("panel", "settings");
    else next.delete("panel");
    setParams(next, { replace: true });
  }
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="ghost" title="AI 设置" aria-label="AI 设置">
          <SlidersHorizontal />
          AI 设置
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] isolate overflow-auto">
        <GlassSurface variant="dialog" />
        <DialogTitle>AI 伴学设置</DialogTitle>
        <DialogDescription>
          仅可使用后端 ai.allowed_base_urls 中已审核的兼容地址。
        </DialogDescription>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            defaultChecked={motionEnabled()}
            onChange={(e) => setGlassMotion(e.target.checked)}
          />
          启用玻璃动效
        </label>
        {open && <SettingsForm />}
      </DialogContent>
    </Dialog>
  );
}
function SettingsForm() {
  const [current, setCurrent] = useState<Settings>(),
    [base, setBase] = useState(""),
    [model, setModel] = useState(""),
    [key, setKey] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  function load(s: Settings) {
    setCurrent(s);
    setBase(s.baseUrl || s.allowedBaseUrls[0] || "");
    setModel(s.modelName);
  }
  useEffect(() => {
    let active = true;
    getAISettings()
      .send()
      .then((s) => {
        if (active) load(s);
      })
      .catch(() => {
        if (active) setStatus("无法读取配置，请重新打开");
      });
    return () => {
      active = false;
    };
  }, []);
  async function save(clear = false) {
    if (!current || busy) return;
    if (clear && !window.confirm("确认删除已保存的 API Key？")) return;
    if (!clear && !key.trim() && (!current.hasApiKey || base !== current.baseUrl)) {
      setStatus("首次配置或更换地址必须输入新的 Key");
      return;
    }
    setBusy(true);
    setStatus("");
    setKey("");
    try {
      load(
        await saveAISettings({
          version: current.version,
          baseUrl: clear ? current.baseUrl : base,
          modelName: clear ? current.modelName : model.trim(),
          keyAction: clear ? "clear" : key ? "replace" : "keep",
          ...(!clear && key ? { apiKey: key } : {}),
        })
      );
      setStatus(clear ? "已清除" : "已保存");
      window.dispatchEvent(new Event("synapse:settings"));
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="grid gap-4"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {current && (
        <>
          {!current.encryptionReady && (
            <p role="alert">
              请在后端 config/config.local.yaml 设置 ai.master_key（32 随机字节的
              Base64），然后重启服务。
            </p>
          )}
          <label>
            Base URL
            <Input
              required
              list="gateways"
              value={base}
              onChange={(e) => setBase(e.target.value)}
            />
          </label>
          <datalist id="gateways">
            {current.allowedBaseUrls.map((url) => (
              <option key={url} value={url} />
            ))}
          </datalist>
          <label>
            模型名称
            <Input
              required
              value={model}
              maxLength={128}
              onChange={(e) => setModel(e.target.value)}
            />
          </label>
          <label>
            API Key
            <Input
              type="password"
              autoComplete="new-password"
              maxLength={4096}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <p>{current.hasApiKey ? "已配置 Key" : "未配置 Key"}</p>
          <Button
            disabled={busy || !current.encryptionReady || !current.allowedBaseUrls.includes(base)}
          >
            保存配置
          </Button>
          {current.hasApiKey && (
            <Button type="button" disabled={busy} variant="outline" onClick={() => void save(true)}>
              清除 Key
            </Button>
          )}
        </>
      )}
      <p role="status">{status}</p>
    </form>
  );
}
