"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/**
 * 通用密码输入框：右侧眼睛按钮切换明文/密文。
 * 调用方传入的 className 原样用于 input（自动补 pr-11 给眼睛留位）；
 * 其中的 mt-/my- 间距类移到外层 wrapper，保证眼睛垂直居中对齐输入框。
 */
export function PasswordInput({ className, disabled, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const classes = (className ?? "").split(/\s+/).filter(Boolean);
  const wrapperClasses = classes.filter((c) => /^(mt|my)-/.test(c));
  const inputClasses = classes.filter((c) => !/^(mt|my)-/.test(c));

  return (
    <span className={["relative block", ...wrapperClasses].join(" ")}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled}
        className={[...inputClasses, "pr-11"].join(" ")}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "隐藏密码" : "显示密码"}
        aria-pressed={visible}
        title={visible ? "隐藏密码" : "显示密码"}
        className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {visible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
    </span>
  );
}
