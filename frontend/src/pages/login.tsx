import { GlassSurface } from "@/components/layout/glass-surface";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { register as createAccount } from "@/lib/api/methods/user";
import { useSession } from "@/store/session-store";
const schema = z.object({
  username: z.string().trim().min(1, "请输入用户名").max(64, "用户名最多 64 字符"),
  password: z.string().min(6, "密码至少 6 字符").max(72, "密码最多 72 字符"),
});
export function returnPath(from: unknown) {
  return typeof from === "string" && /^\/(?![/\\])/.test(from) && !/\s/.test(from) ? from : "/";
}
export default function Login() {
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  const submit = handleSubmit(async (credentials) => {
    setNotice("");
    try {
      if (creating) {
        await createAccount(credentials).send();
        reset({ username: credentials.username, password: "" });
        setCreating(false);
        setNotice("注册成功，请登录");
        return;
      }
      await useSession.getState().signIn(credentials);
      if (useSession.getState().status !== "ready") {
        setNotice("账户信息加载失败，请重试");
        return;
      }
      navigate(returnPath(location.state?.from), { replace: true });
    } catch (error) {
      setNotice(error instanceof ApiError ? error.problem.detail : "无法连接服务，请稍后重试");
    }
  });
  return (
    <main className="synapse-login grid min-h-svh place-items-center px-5">
      <form className="relative isolate w-full max-w-sm space-y-5 p-8" onSubmit={submit}>
        <GlassSurface variant="login" />
        <p className="synapse-brand">
          <img src="/synapse.svg" alt="" />
          Synapse
        </p>
        <h1 className="text-2xl font-semibold">{creating ? "创建账户" : "登录个人知识库"}</h1>
        <label className="grid gap-2 text-sm">
          用户名
          <Input autoComplete="username" {...register("username")} />
        </label>
        <label className="grid gap-2 text-sm">
          密码
          <Input
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            {...register("password")}
          />
        </label>
        <div role="status" className="text-sm">
          {errors.username?.message || errors.password?.message || notice}
        </div>
        <Button className="w-full" disabled={isSubmitting}>
          {creating ? "注册" : "登录"}
        </Button>
        <Button
          type="button"
          variant="link"
          className="w-full"
          disabled={isSubmitting}
          onClick={() => {
            setCreating(!creating);
            setNotice("");
            reset();
          }}
        >
          {creating ? "已有账户，去登录" : "注册新账户"}
        </Button>
      </form>
    </main>
  );
}
