import React from "react";

/* ============================================================================
 * 页面标题区 —— 全站唯一来源
 *
 * 骨架里各页标题各自定义（有的 text-2xl、有的没有任何 H1），
 * 这是"不整齐"的直接来源。统一为：
 *   eyebrow（可选小标签） → h1 30px → desc 15px
 * 且与首页 Hero 的左对齐方式一致。
 * ==========================================================================*/

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
}) => (
  <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
    <div className="max-w-2xl">
      {eyebrow && (
        <span className="mb-3 inline-flex items-center rounded-full border border-sky-200/80 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          {eyebrow}
        </span>
      )}
      <h1 className="text-[26px] font-bold tracking-tight text-slate-900 sm:text-[30px]">
        {title}
      </h1>
      {description && (
        <p className="mt-2 text-[15px] leading-relaxed text-slate-500">{description}</p>
      )}
    </div>
    {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
  </header>
);
