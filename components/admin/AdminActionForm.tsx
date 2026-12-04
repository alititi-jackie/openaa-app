"use client";

import type { FormEvent, ReactNode } from "react";
import { useActionState, useEffect, useRef, useState } from "react";
import { AdminConfirmDialog } from "@/components/admin/AdminConfirmDialog";
import type { AdminHomeActionState } from "@/features/admin-home/types";

const initialState: AdminHomeActionState = { ok: true, message: "" };

export type AdminActionConfirmConfig = {
  title: string;
  description?: string;
  confirmLabel?: string;
};

export function AdminActionForm({
  action,
  children,
  submitLabel = "保存",
  className = "space-y-3",
  submitClassName = "inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-4 py-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60",
  footerClassName = "flex flex-wrap items-center gap-3",
  footerStart,
  onSuccess,
  confirm,
}: {
  action: (state: AdminHomeActionState, formData: FormData) => Promise<AdminHomeActionState>;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
  submitClassName?: string;
  footerClassName?: string;
  footerStart?: ReactNode;
  onSuccess?: () => void;
  confirm?: AdminActionConfirmConfig;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const pendingFormDataRef = useRef<FormData | null>(null);

  useEffect(() => {
    if (state.ok && state.message) {
      onSuccess?.();
    }
  }, [onSuccess, state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!confirm) return;
    event.preventDefault();
    pendingFormDataRef.current = new FormData(event.currentTarget);
    setConfirmOpen(true);
  }

  function handleConfirm() {
    const formData = pendingFormDataRef.current;
    pendingFormDataRef.current = null;
    setConfirmOpen(false);
    if (formData) formAction(formData);
  }

  function handleCancel() {
    pendingFormDataRef.current = null;
    setConfirmOpen(false);
  }

  return (
    <>
      <form action={formAction} onSubmit={handleSubmit} className={className}>
        {children}
        <div className={footerClassName}>
          {footerStart}
          {submitLabel ? (
            <button
              type="submit"
              disabled={pending}
              className={submitClassName}
            >
              {pending ? "保存中..." : submitLabel}
            </button>
          ) : null}
          {state.message ? (
            <p className={state.ok ? "text-sm font-semibold text-emerald-700" : "text-sm font-semibold text-red-600"}>{state.message}</p>
          ) : null}
        </div>
      </form>
      {confirm ? (
        <AdminConfirmDialog
          open={confirmOpen}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel ?? "确认删除"}
          tone="danger"
          pending={pending}
          onCancel={handleCancel}
          onConfirm={handleConfirm}
        />
      ) : null}
    </>
  );
}

export function AdminTextInput({
  label,
  name,
  defaultValue,
  type = "text",
  placeholder,
  required,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-bold text-slate-700">
      <span>
        {label} {required ? <span className="text-red-600">*</span> : null}
      </span>
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        className="min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
      />
    </label>
  );
}

export function AdminTextarea({ label, name, defaultValue, rows = 5 }: { label: string; name: string; defaultValue?: string | null; rows?: number }) {
  return (
    <label className="grid gap-1.5 text-sm font-bold text-slate-700">
      <span>{label}</span>
      <textarea
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ""}
        className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs leading-5 text-slate-900 outline-none focus:border-blue-500"
      />
    </label>
  );
}

export function AdminCheckbox({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
      <input name={name} type="checkbox" defaultChecked={defaultChecked} className="h-4 w-4 rounded border-slate-300" />
      <span>{label}</span>
    </label>
  );
}

export function AdminSelect({
  label,
  name,
  defaultValue,
  options,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-bold text-slate-700">
      <span>{label}</span>
      <select name={name} defaultValue={defaultValue ?? options[0]?.value} className="min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
